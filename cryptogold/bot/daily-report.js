/**
 * Crypto & Gold Analysis — daily market-open report bot (Google Apps Script)
 *
 * Every morning it reads live market data, analyses Bitcoin, Ethereum, gold and the day's trending coins
 * (trend on several timeframes, RSI, SuperTrend, support and resistance), then publishes one SEO-friendly
 * report on the blog with live charts, tables and a risk warning.
 *
 * Setup (once):
 *  1. script.google.com → New project → paste this file.
 *  2. Project settings → tick "Show appsscript.json" → paste appsscript.json from this folder into it.
 *  3. (Blogger is reached through its REST API with the script's own authorization.)
 *  4. Run testReport() once and allow access → it creates a DRAFT so you can check it on Blogger.
 *  5. Run setupDailyTrigger() once → a report is published every day at 06:00 UTC.
 */
var CFG = {
  BLOG_ID: '7283317745722506751',
  SITE: 'https://cryptogoldanalysis.blogspot.com',
  HOUR_UTC: 6,
  LABELS: ['Analysis', 'Bitcoin', 'Ethereum', 'Gold', 'Market News'],
  COVER: 'https://cdn.jsdelivr.net/gh/momed19/howtoai-assets@main/cryptogold/covers/daily-market-report.png',
  BINANCE: 'https://data-api.binance.vision/api/v3'
};

/* ---------- trading sessions: each report is published at a market open, in that market's own time zone (summer time handled) ---------- */
var SESSIONS = {
  asia: { name: 'Asian Session', tz: 'Asia/Tokyo', hour: 9, weekdays: true, label: 'Asian session open',
    intro: 'Tokyo, Hong Kong and Shanghai are opening', markets: [['^N225', 'Nikkei 225'], ['^HSI', 'Hang Seng'], ['000001.SS', 'Shanghai Composite'], ['JPY=X', 'USD/JPY'], ['AUDUSD=X', 'AUD/USD']] },
  london: { name: 'London Session', tz: 'Europe/London', hour: 8, weekdays: true, label: 'London and European session open',
    intro: 'London, Frankfurt and Paris are opening', markets: [['^FTSE', 'FTSE 100'], ['^GDAXI', 'DAX'], ['^FCHI', 'CAC 40'], ['EURUSD=X', 'EUR/USD'], ['GBPUSD=X', 'GBP/USD']] },
  newyork: { name: 'New York Session', tz: 'America/New_York', hour: 9, weekdays: true, label: 'New York session open',
    intro: 'Wall Street opens in 30 minutes', markets: [['ES=F', 'S&P 500 futures'], ['NQ=F', 'Nasdaq 100 futures'], ['YM=F', 'Dow futures'], ['DX-Y.NYB', 'US Dollar Index'], ['^TNX', 'US 10-year yield'], ['CL=F', 'WTI crude oil']] },
  weekend: { name: 'Weekend', tz: 'Etc/UTC', hour: 10, weekdays: false, label: 'weekend crypto session',
    intro: 'stock and gold markets are closed but crypto trades 24/7', markets: [] }
};
function sessionNow_() {
  var now = new Date();
  for (var k in SESSIONS) {
    var s = SESSIONS[k], h = +Utilities.formatDate(now, s.tz, 'H'), dow = +Utilities.formatDate(now, s.tz, 'u');
    if (h === s.hour && (s.weekdays ? dow <= 5 : dow >= 6)) { return k; }
  }
  return null;
}
function runSession_(forced, draft) {
  var k = forced || sessionNow_();
  if (!k && draft) { var dow = +Utilities.formatDate(new Date(), 'Etc/UTC', 'u'), h = +Utilities.formatDate(new Date(), 'Etc/UTC', 'H'); k = dow >= 6 ? 'weekend' : h < 7 ? 'asia' : h < 13 ? 'london' : 'newyork'; }
  if (!k) { Logger.log('No session opens at this hour: nothing to publish'); return; }
  publishReport_(draft, k);
}
function dailyReport() { runSession_(null, false); }
function testReport() { runSession_(null, true); }
function setupTriggers_() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('signalsTick').timeBased().everyMinutes(15).create();
  ScriptApp.newTrigger('traderTick').timeBased().everyMinutes(5).create();
  for (var k in SESSIONS) { var s = SESSIONS[k]; ScriptApp.newTrigger('dailyReport').timeBased().everyDays(1).atHour(s.hour).nearMinute(0).inTimezone(s.tz).create(); }
  Logger.log('Reports scheduled: Asia 9:00 Tokyo, London 8:00 London, New York 9:00 New York (weekdays), crypto weekend 10:00 UTC (Sat-Sun)');
}
function setupDailyTrigger() { setupTriggers_(); }

/* Blogger REST API with the script's own authorization (scopes are listed in appsscript.json) */
function blogger_(method, path, body) {
  var res = UrlFetchApp.fetch('https://www.googleapis.com/blogger/v3/blogs/' + CFG.BLOG_ID + path, {
    method: method, contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    payload: body ? JSON.stringify(body) : null
  });
  if (res.getResponseCode() >= 300) { throw new Error('Blogger ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 300)); }
  return JSON.parse(res.getContentText() || '{}');
}

function publishReport_(draft, k) {
  var today = Utilities.formatDate(new Date(), 'Etc/UTC', 'yyyy-MM-dd');
  var props = PropertiesService.getScriptProperties();
  if (!draft && props.getProperty('last-' + k) === today) { Logger.log('Already published this session today'); return; }
  var r = buildReport_(k);
  var slugTitle = 'crypto gold ' + SESSIONS[k].name.toLowerCase() + ' report ' + Utilities.formatDate(new Date(), 'Etc/UTC', 'MMMM d yyyy').toLowerCase();
  var post = blogger_('post', '/posts?isDraft=true', { title: slugTitle, content: r.html, labels: CFG.LABELS });
  blogger_('patch', '/posts/' + post.id, { title: r.title });
  if (!draft) { blogger_('post', '/posts/' + post.id + '/publish'); props.setProperty('last-' + k, today); }
  Logger.log((draft ? 'Draft created: ' : 'Published: ') + r.title);
  if (!draft) { try { var live = blogger_('get', '/posts/' + post.id + '?fields=url'); notifyReport_(r.title, live.url); } catch (e) { Logger.log('push: ' + e); } }
}

/* ---------- data ---------- */
function getJSON_(url) {
  for (var i = 0; i < 3; i++) {
    try {
      var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; MarketReportBot/1.0)' } });
      if (res.getResponseCode() === 200) { return JSON.parse(res.getContentText()); }
    } catch (e) { /* retry */ }
    Utilities.sleep(1500 * (i + 1));
  }
  return null;
}
function binance_(sym, tf, n) {
  var k = getJSON_(CFG.BINANCE + '/klines?symbol=' + sym + '&interval=' + tf + '&limit=' + (n || 300));
  return (k || []).map(function (x) { return { t: x[0] / 1000, o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[5], b: +x[9] }; });
}
function yahoo_(sym, interval, range) {
  var j = getJSON_('https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(sym) + '?interval=' + interval + '&range=' + range);
  var r = j && j.chart && j.chart.result && j.chart.result[0]; if (!r) { return { meta: null, c: [] }; }
  var q = r.indicators.quote[0], out = [];
  (r.timestamp || []).forEach(function (t, i) { if (q.close[i] != null && q.open[i] != null) { out.push({ t: t, o: q.open[i], h: q.high[i], l: q.low[i], c: q.close[i], v: q.volume[i] || 0 }); } });
  return { meta: r.meta, c: out };
}
function group_(c, n) { var o = []; for (var i = 0; i + n <= c.length; i += n) { var s = c.slice(i, i + n); o.push({ t: s[0].t, o: s[0].o, h: Math.max.apply(null, s.map(function (x) { return x.h; })), l: Math.min.apply(null, s.map(function (x) { return x.l; })), c: s[n - 1].c, v: s.reduce(function (a, x) { return a + x.v; }, 0) }); } return o; }

/* ---------- indicators ---------- */
function ema_(a, n) { var k = 2 / (n + 1), o = [], p = 0; for (var i = 0; i < a.length; i++) { p = i ? a[i] * k + p * (1 - k) : a[i]; o.push(p); } return o; }
function rsi_(c, n) { n = n || 14; var o = [50], g = 0, l = 0; for (var i = 1; i < c.length; i++) { var d = c[i] - c[i - 1], u = Math.max(d, 0), w = Math.max(-d, 0); if (i <= n) { g += u / n; l += w / n; } else { g = (g * (n - 1) + u) / n; l = (l * (n - 1) + w) / n; } o.push(l === 0 ? 100 : 100 - 100 / (1 + g / l)); } return o; }
function atr_(c, n) { return ema_(c.map(function (x, i) { var pc = i ? c[i - 1].c : x.c; return Math.max(x.h - x.l, Math.abs(x.h - pc), Math.abs(x.l - pc)); }), n || 14); }
function supertrend_(c) {
  var A = atr_(c, 10), up = [], dn = [], dir = [];
  for (var i = 0; i < c.length; i++) {
    var m = (c[i].h + c[i].l) / 2, bu = m - 3 * A[i], bd = m + 3 * A[i];
    up[i] = i && c[i - 1].c > up[i - 1] ? Math.max(bu, up[i - 1]) : bu;
    dn[i] = i && c[i - 1].c < dn[i - 1] ? Math.min(bd, dn[i - 1]) : bd;
    dir[i] = !i ? 1 : dir[i - 1] === -1 && c[i].c > dn[i - 1] ? 1 : dir[i - 1] === 1 && c[i].c < up[i - 1] ? -1 : dir[i - 1];
  }
  var n = c.length - 1; return { dir: dir[n], line: dir[n] === 1 ? up[n] : dn[n] };
}
function pivots_(c, L) { var hi = [], lo = []; for (var i = L; i < c.length - L; i++) { var h = true, l = true; for (var j = 1; j <= L; j++) { if (c[i - j].h > c[i].h || c[i + j].h >= c[i].h) { h = false; } if (c[i - j].l < c[i].l || c[i + j].l <= c[i].l) { l = false; } } if (h) { hi.push(c[i].h); } if (l) { lo.push(c[i].l); } } return { hi: hi, lo: lo }; }
function levels_(c) {
  var a = atr_(c)[c.length - 1], pv = pivots_(c, 3), pts = pv.hi.concat(pv.lo).sort(function (x, y) { return x - y; }), Z = [];
  pts.forEach(function (p) { var z = Z[Z.length - 1]; if (z && p - z.hi <= a * 0.5) { z.hi = Math.max(z.hi, p); z.n++; z.s += p; } else { Z.push({ lo: p, hi: p, n: 1, s: p }); } });
  var px = c[c.length - 1].c; Z.forEach(function (z) { z.m = z.s / z.n; });
  return { sup: Z.filter(function (z) { return z.hi < px; }).sort(function (x, y) { return y.m - x.m; }).slice(0, 3).map(function (z) { return z.m; }), res: Z.filter(function (z) { return z.lo > px; }).sort(function (x, y) { return x.m - y.m; }).slice(0, 3).map(function (z) { return z.m; }), atr: a };
}
function trend_(c) {
  if (c.length < 60) { return 0; }
  var cl = c.map(function (x) { return x.c; }), n = cl.length - 1, e20 = ema_(cl, 20), e50 = ema_(cl, 50), st = supertrend_(c), pv = pivots_(c, 3), s = 0;
  var H = pv.hi.slice(-2), L = pv.lo.slice(-2); if (H.length === 2 && L.length === 2) { if (H[1] > H[0] && L[1] > L[0]) { s = 1; } else if (H[1] < H[0] && L[1] < L[0]) { s = -1; } }
  var sc = st.dir + (e20[n] > e50[n] ? 1 : -1) + (cl[n] > e20[n] ? 1 : -1) + s; return sc >= 2 ? 1 : sc <= -2 ? -1 : 0;
}

/* ---------- formatting ---------- */
function fp_(p) { var d = p >= 1000 ? 2 : p >= 10 ? 2 : p >= 1 ? 3 : p >= 0.01 ? 4 : 6; return '$' + Number(p).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
function pc_(x) { return (x >= 0 ? '+' : '') + x.toFixed(2) + '%'; }
function tw_(d) { return d > 0 ? 'bullish' : d < 0 ? 'bearish' : 'neutral'; }
function pick_(arr, seed) { return arr[Math.abs(seed) % arr.length]; }
function esc_(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function spark_(c, label) {
  var pts = c.slice(-48).map(function (x) { return +x.c.toPrecision(6); });
  var cfg = { type: 'line', data: { labels: pts.map(function () { return ''; }), datasets: [{ data: pts, borderColor: pts[pts.length - 1] >= pts[0] ? '#0ECB81' : '#F6465D', borderWidth: 3, pointRadius: 0, fill: false }] }, options: { legend: { display: false }, title: { display: true, text: label }, scales: { xAxes: [{ display: false }] } } };
  return 'https://quickchart.io/chart?w=800&h=360&bkg=white&c=' + encodeURIComponent(JSON.stringify(cfg));
}

/* ---------- one asset ---------- */
function asset_(name, sym, c1h, c4h, c1d, seed) {
  var px = c1h[c1h.length - 1].c, d24 = c1h.length > 24 ? (px - c1h[c1h.length - 25].c) / c1h[c1h.length - 25].c * 100 : 0;
  var tH = trend_(c1h), t4 = trend_(c4h), tD = trend_(c1d), r = rsi_(c4h.map(function (x) { return x.c; }))[c4h.length - 1], st = supertrend_(c4h), lv = levels_(c4h);
  var bias = tH + t4 + tD, word = bias >= 2 ? 'bullish' : bias <= -2 ? 'bearish' : 'mixed';
  var s1 = lv.sup[0], r1 = lv.res[0];
  var open = pick_([name + ' starts the session at ' + fp_(px) + ', ' + pc_(d24) + ' over the last 24 hours.', name + ' is trading near ' + fp_(px) + ' this morning (' + pc_(d24) + ' in 24 hours).', 'At the open, ' + name + ' changes hands around ' + fp_(px) + ', a ' + pc_(d24) + ' move over the past day.'], seed);
  var tr = 'The trend reads <strong>' + tw_(tH) + '</strong> on the 1-hour chart, <strong>' + tw_(t4) + '</strong> on the 4-hour chart and <strong>' + tw_(tD) + '</strong> on the daily chart, so the overall picture is <strong>' + word + '</strong>.';
  var mom = 'On the 4-hour chart, RSI(14) is at ' + r.toFixed(1) + (r > 70 ? ', in overbought territory, which often slows rallies' : r < 30 ? ', in oversold territory, where sellers often run out of steam' : ', a neutral reading') + ', and SuperTrend (10, 3) is ' + (st.dir > 0 ? 'green below price at ' : 'red above price at ') + fp_(st.line) + (st.dir > 0 ? ', acting as trailing support.' : ', acting as overhead resistance.');
  var bull = r1 ? 'A 4-hour close above ' + fp_(r1) + ' would open the way toward ' + (lv.res[1] ? fp_(lv.res[1]) : fp_(r1 + 2 * lv.atr)) + '.' : 'Price is near the top of its recent range; a fresh high would confirm momentum.';
  var bear = s1 ? 'A break below ' + fp_(s1) + ' would expose ' + (lv.sup[1] ? fp_(lv.sup[1]) : fp_(s1 - 2 * lv.atr)) + '.' : 'There is little nearby support below; a pullback could be fast.';
  var d8 = c1h.length > 8 ? (px - c1h[c1h.length - 9].c) / c1h[c1h.length - 9].c * 100 : null;
  return { name: name, sym: sym, px: px, d24: d24, d8: d8, word: word, tH: tH, t4: t4, tD: tD, rsi: r, lv: lv, html:
    '<p>' + open + ' ' + tr + '</p>\n<p>' + mom + '</p>\n' +
    '<div data-cg="chart" data-s="' + sym + '" data-tf="4h"></div>\n' +
    '<figure class="cg-fig"><img src="' + esc_(spark_(c1h, name + ' — last 48 hours')) + '" alt="' + esc_(name) + ' price chart, last 48 hours" width="800" height="360" loading="lazy"/><figcaption>' + esc_(name) + ': hourly closing prices over the last 48 hours.</figcaption></figure>\n' +
    '<table><thead><tr><th>Level</th><th>Price</th></tr></thead><tbody>' +
    lv.res.slice(0, 2).reverse().map(function (x, i, a) { return '<tr><td>Resistance ' + (a.length - i) + '</td><td>' + fp_(x) + '</td></tr>'; }).join('') +
    '<tr><td><strong>Price now</strong></td><td><strong>' + fp_(px) + '</strong></td></tr>' +
    lv.sup.slice(0, 2).map(function (x, i) { return '<tr><td>Support ' + (i + 1) + '</td><td>' + fp_(x) + '</td></tr>'; }).join('') + '</tbody></table>\n' +
    '<ul><li><strong>Bullish scenario:</strong> ' + bull + '</li><li><strong>Bearish scenario:</strong> ' + bear + '</li></ul>\n' };
}

/* ---------- the report ---------- */
function buildReport_(k) {
  var S = SESSIONS[k || 'london'];
  var now = new Date(), day = Utilities.formatDate(now, 'Etc/UTC', 'MMMM d, yyyy'), seed = Math.floor(now.getTime() / 864e5) + Object.keys(SESSIONS).indexOf(k) * 7;
  var btc = asset_('Bitcoin', 'BTCUSDT', binance_('BTCUSDT', '1h', 300), binance_('BTCUSDT', '4h', 300), binance_('BTCUSDT', '1d', 300), seed);
  var eth = asset_('Ethereum', 'ETHUSDT', binance_('ETHUSDT', '1h', 300), binance_('ETHUSDT', '4h', 300), binance_('ETHUSDT', '1d', 300), seed + 1);
  var g1 = yahoo_('GC=F', '60m', '1mo'), gd = yahoo_('GC=F', '1d', '1y'), gold;
  if (k === 'weekend') { g1 = { c: [] }; }
  if (g1.c.length > 80 && gd.c.length > 60) {
    var spot = getJSON_('https://api.gold-api.com/price/XAU');
    gold = asset_('Gold', 'XAUUSDT', g1.c, group_(g1.c, 4), gd.c, seed + 2);
    if (spot && spot.price) { gold.note = 'Spot gold (XAU/USD) is quoted at ' + fp_(spot.price) + '; the levels below come from COMEX gold futures, which trade slightly above spot.'; }
  } else { gold = asset_('Gold', 'PAXGUSDT', binance_('PAXGUSDT', '1h', 300), binance_('PAXGUSDT', '4h', 300), binance_('PAXGUSDT', '1d', 300), seed + 2); gold.note = 'Gold levels are measured with PAXG, a token backed by one troy ounce of gold.'; }

  /* trending coins */
  var tr = getJSON_('https://api.coingecko.com/api/v3/search/trending'), coins = [];
  ((tr && tr.coins) || []).slice(0, 10).forEach(function (x) {
    if (coins.length >= 5) { return; }
    var base = String(x.item.symbol || '').toUpperCase();
    if (/^(BTC|ETH|USDT|USDC|FDUSD|DAI|USDE|WBTC|STETH)$/.test(base)) { return; }
    var s = base + 'USDT', c = binance_(s, '1h', 200);
    if (c.length < 60) { return; }
    var d = binance_(s, '1d', 120), px = c[c.length - 1].c, d24 = (px - c[Math.max(0, c.length - 25)].c) / c[Math.max(0, c.length - 25)].c * 100;
    coins.push({ name: x.item.name, sym: s, px: px, d24: d24, t1: trend_(c), tD: trend_(d), rsi: rsi_(c.map(function (k) { return k.c; }))[c.length - 1], rank: x.item.market_cap_rank });
  });

  /* market open: indices, dollar and yields */
  var mk = S.markets.map(function (q) {
    var y = yahoo_(q[0], '1d', '5d'); if (!y.meta || !y.c.length) { return null; }
    var last = y.c[y.c.length - 1].c, prev = y.c.length > 1 ? y.c[y.c.length - 2].c : last; return { n: q[1], v: last, d: (last - prev) / prev * 100 };
  }).filter(Boolean);

  var mood = btc.word === 'bullish' && eth.word !== 'bearish' ? 'risk-on' : btc.word === 'bearish' ? 'cautious' : 'mixed';
  var title = k === 'weekend' ? 'Crypto Weekend Report (' + day + '): Bitcoin, Ethereum Levels and Trending Coins' : S.name + ' Open (' + day + '): Bitcoin, Gold and Crypto Analysis Today';
  var moved = function (a) { return a.d8 != null ? ', ' + pc_(a.d8) + ' since the previous session' : ''; };
  var h = '';
  h += '<p>' + S.intro.charAt(0).toUpperCase() + S.intro.slice(1) + '. Here is our ' + S.label + ' report for ' + day + ': where Bitcoin, Ethereum and gold are trading, the trend on every timeframe, the key support and resistance levels, and the trending coins to watch. The mood this morning is <strong>' + mood + '</strong>.</p>\n';
  h += '<p class="ha-upd-line"><em>Published ' + day + ', ' + Utilities.formatDate(now, 'Etc/UTC', 'HH:mm') + ' UTC · updated automatically from live market data</em></p>\n';
  h += '<figure><img src="' + CFG.COVER + '" alt="Crypto and gold market report today" title="Crypto and gold market report today" width="1200" height="675"/></figure>\n';
  h += '<div class="note"><p><strong>In short:</strong></p><ul><li>Bitcoin ' + fp_(btc.px) + ' (' + pc_(btc.d24) + ' in 24h' + moved(btc) + '), trend ' + btc.word + '.</li><li>Ethereum ' + fp_(eth.px) + ' (' + pc_(eth.d24) + ' in 24h' + moved(eth) + '), trend ' + eth.word + '.</li><li>Gold ' + fp_(gold.px) + ' (' + pc_(gold.d24) + ' in 24h' + moved(gold) + '), trend ' + gold.word + '.</li></ul></div>\n';
  if (mk.length) {
    h += '<h2>' + S.name + ' snapshot</h2>\n<p>As ' + S.intro + ', here is where the key markets of this session stand. A stronger dollar and higher yields often weigh on gold and crypto; a firm stock market usually supports risk appetite.</p>\n';
    h += '<table><thead><tr><th>Market</th><th>Last</th><th>Change</th></tr></thead><tbody>' + mk.map(function (x) { return '<tr><td>' + x.n + '</td><td>' + (x.n.indexOf('yield') > -1 ? x.v.toFixed(2) + '%' : Number(x.v).toLocaleString('en-US', { maximumFractionDigits: 2 })) + '</td><td>' + pc_(x.d) + '</td></tr>'; }).join('') + '</tbody></table>\n';
  }
  h += '<h2>Bitcoin price analysis today</h2>\n' + btc.html;
  h += '<h2>Ethereum price analysis today</h2>\n' + eth.html;
  h += '<h2>Gold price analysis today (XAU/USD)</h2>\n' + (gold.note ? '<p>' + gold.note + '</p>\n' : '') + gold.html;
  if (coins.length) {
    h += '<h2>Trending coins today</h2>\n<p>These coins are among the most searched on CoinGecko this morning. Trending does not mean safe: small coins move fast in both directions.</p>\n';
    h += '<table><thead><tr><th>Coin</th><th>Price</th><th>24h</th><th>1H trend</th><th>Daily trend</th><th>RSI 1H</th></tr></thead><tbody>' + coins.map(function (c) { return '<tr><td><a href="' + CFG.SITE + '/p/live-terminal.html?s=' + c.sym + '">' + esc_(c.name) + '</a></td><td>' + fp_(c.px) + '</td><td>' + pc_(c.d24) + '</td><td>' + tw_(c.t1) + '</td><td>' + tw_(c.tD) + '</td><td>' + c.rsi.toFixed(0) + '</td></tr>'; }).join('') + '</tbody></table>\n';
  }
  h += '<h2>What to watch today</h2>\n<ul><li>Bitcoin: ' + (btc.lv.res[0] ? fp_(btc.lv.res[0]) : 'the recent high') + ' above and ' + (btc.lv.sup[0] ? fp_(btc.lv.sup[0]) : 'the recent low') + ' below.</li><li>Gold: ' + (gold.lv.res[0] ? fp_(gold.lv.res[0]) : 'the recent high') + ' above and ' + (gold.lv.sup[0] ? fp_(gold.lv.sup[0]) : 'the recent low') + ' below.</li><li>US economic data and central-bank comments can move all three markets quickly; check the calendar before trading.</li></ul>\n';
  h += '<p>Follow every move live on our <a href="' + CFG.SITE + '/p/live-terminal.html">Live Terminal</a>, with SuperTrend, supply and demand zones and the analyst bots. New to trading? Start with our guide to <a href="' + CFG.SITE + '/2026/12/how-to-read-candlestick-charts.html">reading candlestick charts</a> and <a href="' + CFG.SITE + '/2026/12/risk-management-for-beginners.html">risk management</a>.</p>\n';
  h += '<div class="cg-reg"><a class="cg-reg-b bn" href="https://www.binance.com/referral/earn-together/refer2earn-usdc/claim?hl=en&amp;ref=GRO_28502_617QC&amp;utm_source=referral_entrance" rel="sponsored noopener" target="_blank"><b>Binance</b><span>Buy and trade Bitcoin, Ethereum and 300+ coins</span><em>Register now →</em></a><a class="cg-reg-b ex" href="https://one.exnessonelink.com/a/93f46bv67z" rel="sponsored noopener" target="_blank"><b>Exness</b><span>Trade gold (XAU/USD), forex and stocks</span><em>Open an account →</em></a></div>\n';
  h += '<div class="warn"><p><strong>Risk warning:</strong> this report is generated automatically from public market data at the time of publication and is for information and education only. It is not financial advice. Prices move quickly; always use a stop loss and only risk money you can afford to lose.</p></div>\n';
  h += '<h2>FAQ</h2>\n<details><summary>When is this report published?</summary><p>At every major market open on weekdays: the Asian session (9:00 Tokyo time), the London session (8:00 London time) and the New York session (9:00 New York time), plus a crypto report at 10:00 UTC on weekends.</p></details>\n<details><summary>Where does the data come from?</summary><p>Crypto prices come from Binance public market data, trending coins from CoinGecko, and gold and index prices from public market feeds.</p></details>\n';
  return { title: title, html: h };
}

/* ================= app alerts: device registration and Liquidity Flow signals (every 15 minutes) ================= */
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
/** app → server: { token, subs: { markets: [...], tfs: [...], reports: bool } } */
function handlePost_(e) {
  try {
    var b = JSON.parse(e.postData.contents), props = PropertiesService.getScriptProperties();
    if (b.bot) { return botPost_(b); }
    if (b.gold) { return goldPost_(b); }
    if (!b.token || !/^Expo(nent)?PushToken\[/.test(b.token)) { return out_({ ok: false }); }
    var s = b.subs || {}, has = (s.markets && s.markets.length && s.tfs && s.tfs.length) || s.reports;
    if (has) { props.setProperty('u:' + b.token, JSON.stringify({ m: (s.markets || []).slice(0, 12), t: (s.tfs || []).slice(0, 3), r: !!s.reports, at: Date.now() })); }
    else { props.deleteProperty('u:' + b.token); }
    return out_({ ok: true });
  } catch (err) { return out_({ ok: false }); }
}
function users_() {
  var all = PropertiesService.getScriptProperties().getProperties(), u = [];
  Object.keys(all).forEach(function (k) { if (k.indexOf('u:') === 0) { try { var x = JSON.parse(all[k]); x.token = k.slice(2); u.push(x); } catch (e) { /* skip */ } } });
  return u;
}
function sendPush_(msgs) {
  for (var i = 0; i < msgs.length; i += 100) {
    var res = UrlFetchApp.fetch('https://exp.host/--/api/v2/push/send', { method: 'post', contentType: 'application/json', payload: JSON.stringify(msgs.slice(i, i + 100)), muteHttpExceptions: true });
    try { /* forget devices that uninstalled the app */
      var d = JSON.parse(res.getContentText()).data || [], props = PropertiesService.getScriptProperties();
      d.forEach(function (x, j) { if (x.status === 'error' && x.details && x.details.error === 'DeviceNotRegistered') { props.deleteProperty('u:' + msgs[i + j].to); } });
    } catch (e) { /* ignore */ }
  }
}
function notifyReport_(title, url) {
  var msgs = users_().filter(function (u) { return u.r; }).map(function (u) { return { to: u.token, title: '📰 New report', body: title, data: { url: url }, sound: 'default', channelId: 'signals' }; });
  if (msgs.length) { sendPush_(msgs); }
}
/** the same rule as the website's Liquidity Flow: a volume spike pushing aggressive buying or selling in the trend's direction */
function liqSignal_(c) {
  var n = c.length; if (n < 40) { return null; }
  var vol = c.map(function (x) { return x.v; }), delta = c.map(function (x) { return x.b - (x.v - x.b); });
  var dE = ema_(delta, 9), cl = c.map(function (x) { return x.c; }), e20 = ema_(cl, 20), R = rsi_(cl, 14), i = n - 2; /* last closed candle */
  var avg = 0; for (var k = i - 20; k < i; k++) { avg += vol[k] / 20; }
  var spike = vol[i] > avg * 1.6, x = c[i];
  if (spike && delta[i] > 0 && x.c > x.o && dE[i] > 0 && (dE[i - 1] <= 0 || x.c > e20[i]) && R[i] < 72) { return { side: 'BUY', t: x.t, p: x.c, f: vol[i] / avg }; }
  if (spike && delta[i] < 0 && x.c < x.o && dE[i] < 0 && (dE[i - 1] >= 0 || x.c < e20[i]) && R[i] > 28) { return { side: 'SELL', t: x.t, p: x.c, f: vol[i] / avg }; }
  return null;
}
var NAMES_ = { BTCUSDT: 'Bitcoin', ETHUSDT: 'Ethereum', PAXGUSDT: 'Gold', SOLUSDT: 'Solana', XRPUSDT: 'XRP', BNBUSDT: 'BNB', DOGEUSDT: 'Dogecoin' };
function runSignals_() {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(5000)) { return; }
  try {
    var users = users_(); if (!users.length) { return; }
    var props = PropertiesService.getScriptProperties(), pairs = {}, msgs = [];
    users.forEach(function (u) { (u.m || []).forEach(function (m) { (u.t || []).forEach(function (tf) { pairs[m + '|' + tf] = 1; }); }); });
    Object.keys(pairs).forEach(function (key) {
      var p = key.split('|'), m = p[0], tf = p[1];
      if (!/^[A-Z0-9]{2,15}USDT$/.test(m) || !/^(15m|1h|4h)$/.test(tf)) { return; }
      var sig = liqSignal_(binance_(m, tf, 80)); if (!sig) { return; }
      var seen = props.getProperty('s:' + key); if (seen && +seen >= sig.t) { return; }
      props.setProperty('s:' + key, String(sig.t));
      var name = NAMES_[m] || m.replace('USDT', '');
      users.forEach(function (u) {
        if ((u.m || []).indexOf(m) < 0 || (u.t || []).indexOf(tf) < 0) { return; }
        msgs.push({ to: u.token, title: (sig.side === 'BUY' ? '🟢 BUY signal · ' : '🔴 SELL signal · ') + name + ' ' + tf, body: 'Liquidity ' + (sig.side === 'BUY' ? 'entering, buyers in control' : 'leaving, sellers in control') + ' at ' + fp_(sig.p) + ' (volume ×' + sig.f.toFixed(1) + '). Not financial advice.', data: { s: m }, sound: 'default', channelId: 'signals', priority: 'high' });
      });
    });
    if (msgs.length) { sendPush_(msgs); }
  } finally { lock.releaseLock(); }
}

/* =====================================================================================
 * CryptoGold auto-trader (DEMO account) through MetaApi -> MetaTrader 5 (Exness)
 * Script properties (Project settings -> Script properties): META_TOKEN, META_ACCOUNT, BOT_PIN
 * Strategies (chosen from backtests, both halves of the data profitable):
 *   LB  Gold London breakout: Asian range 00-07 UTC, one stop order on the nearer side, TP 1.5x range, flat at 20:00 UTC
 *   PB  Gold trend pullback: 1h candle rejects EMA20 in the 4h EMA50/200 trend, TP 3R
 *   DC  Bitcoin Donchian: 4h close beyond the 20-bar channel, stop 2 ATR, trail 3 ATR, exit on 10-bar opposite break
 * Every order has a stop loss at the broker. Daily loss limit closes everything for the day.
 * ===================================================================================== */
/* minLotCap > 0: when the risk % gives less than the minimum lot, trade the minimum lot anyway if its loss at the stop is <= minLotCap (account money) */
var BOT_DEF_ = { on: false, risk: 0.5, dailyLoss: 3, lb: true, pb: true, dc: true, minLotCap: 0, maxOpen: 3 };
var BOT_NAMES_ = { LB: 'Gold London breakout', PB: 'Gold trend pullback', DC: 'Bitcoin trend (Donchian)' };
function botP_() { return PropertiesService.getScriptProperties(); }
function botGet_(k, d) { try { var v = botP_().getProperty('bot:' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
function botSet_(k, v) { botP_().setProperty('bot:' + k, JSON.stringify(v)); }
function botSettings_() { var s = botGet_('settings', {}), o = {}; for (var k in BOT_DEF_) { o[k] = s[k] === undefined ? BOT_DEF_[k] : s[k]; } return o; }
function botLog_(msg, push) {
  var l = botGet_('log', []); l.unshift({ t: Date.now(), m: msg }); botSet_('log', l.slice(0, 40));
  var owner = botP_().getProperty('bot:owner');
  if (push && owner) { sendPush_([{ to: owner, title: '🤖 CryptoGold bot (demo)', body: msg, sound: 'default', channelId: 'signals', priority: 'high' }]); }
}

/* ---------- MetaApi REST ---------- */
function metaRegion_() {
  var p = botP_(), key = 'region:' + p.getProperty('META_ACCOUNT'), r = p.getProperty(key); if (r) { return r; }
  var res = UrlFetchApp.fetch('https://mt-provisioning-api-v1.agiliumtrade.agiliumtrade.ai/users/current/accounts/' + p.getProperty('META_ACCOUNT'), { headers: { 'auth-token': p.getProperty('META_TOKEN') }, muteHttpExceptions: true });
  var a = {}; try { a = JSON.parse(res.getContentText()); } catch (e) { /* */ }
  r = a.region || 'new-york'; p.setProperty(key, r); return r;
}
function meta_(method, path, body, market) {
  var p = botP_(), host = 'https://' + (market ? 'mt-market-data-client-api-v1.' : 'mt-client-api-v1.') + metaRegion_() + '.agiliumtrade.ai';
  var res = UrlFetchApp.fetch(host + '/users/current/accounts/' + p.getProperty('META_ACCOUNT') + path, {
    method: method, contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'auth-token': p.getProperty('META_TOKEN') }, payload: body ? JSON.stringify(body) : null
  });
  var code = res.getResponseCode(), txt = res.getContentText(), j = null;
  try { j = JSON.parse(txt); } catch (e) { /* */ }
  if (code >= 300) { throw new Error('MetaApi ' + code + ': ' + ((j && j.message) || txt).toString().slice(0, 200)); }
  return j;
}
function metaCandles_(sym, tf, n) {
  var c = meta_('get', '/historical-market-data/symbols/' + encodeURIComponent(sym) + '/timeframes/' + tf + '/candles?limit=' + n, null, true) || [];
  return c.map(function (x) { return { t: Date.parse(x.time), o: x.open, h: x.high, l: x.low, c: x.close }; }).sort(function (a, b) { return a.t - b.t; });
}
var TFMS_ = { '15m': 9e5, '1h': 36e5, '4h': 144e5, '1d': 864e5 };
function closedOnly_(c, tf) { var now = Date.now(); return c.filter(function (x) { return x.t + TFMS_[tf] <= now; }); }
function trade_(body) {
  var r = meta_('post', '/trade', body);
  if (!r || (r.numericCode !== 10009 && r.numericCode !== 10008 && r.stringCode !== 'TRADE_RETCODE_DONE' && r.stringCode !== 'TRADE_RETCODE_PLACED')) { throw new Error('Trade refused: ' + (r && (r.message || r.stringCode))); }
  return r;
}

/* ---------- symbols and sizes ---------- */
function botSymbols_() {
  var acc = botP_().getProperty('META_ACCOUNT'), s = botGet_('sym', null); if (s && s.acc === acc && (s.gold || s.btc)) { return s; }
  var list = meta_('get', '/symbols') || [];
  function pick(re) { var m = list.filter(function (x) { return re.test(x); }); m.sort(function (a, b) { return a.length - b.length; }); return m[0]; }
  s = { acc: acc, gold: pick(/^XAUUSD/), btc: pick(/^BTCUSD(?!T)/) }; s.spec = {};
  [s.gold, s.btc].forEach(function (x) { if (x) { s.spec[x] = meta_('get', '/symbols/' + encodeURIComponent(x) + '/specification'); } });
  botSet_('sym', s); return s;
}
function lots_(spec, riskMoney, dist, px, cap) {
  var cs = spec.contractSize || 1, step = spec.volumeStep || 0.01, mn = spec.minVolume || 0.01, mx = spec.maxVolume || 100;
  var perLot = px && px.lossTickValue && spec.tickSize ? dist / spec.tickSize * px.lossTickValue : dist * cs * ((px && px.accountCurrencyExchangeRate) || 1);
  if (!(perLot > 0)) { return 0; }
  var v = Math.floor(riskMoney / perLot / step) * step;
  if (v < mn) { if (mn * perLot > Math.max(riskMoney * 1.5, cap || 0)) { return 0; } v = mn; }
  return +Math.min(v, mx).toFixed(Math.max(0, Math.round(-Math.log(step) / Math.LN10)));
}
function rnd_(spec, p) { var d = spec.digits === undefined ? 2 : spec.digits; return +p.toFixed(d); }

/* ---------- indicators (same as the backtest) ---------- */
function bEma_(c, n) { var k = 2 / (n + 1), o = [], e = null; c.forEach(function (x, i) { e = e === null ? x.c : x.c * k + e * (1 - k); o.push(i >= n - 1 ? e : null); }); return o; }
function bAtr_(c, n) { var o = [], a = null; c.forEach(function (x, i) { var tr = i ? Math.max(x.h - x.l, Math.abs(x.h - c[i - 1].c), Math.abs(x.l - c[i - 1].c)) : x.h - x.l; a = a === null ? tr : (a * (n - 1) + tr) / n; o.push(i >= n ? a : null); }); return o; }
function bHH_(c, n, i) { var m = -Infinity; for (var k = i - n + 1; k <= i; k++) { m = Math.max(m, c[k].h); } return m; }
function bLL_(c, n, i) { var m = Infinity; for (var k = i - n + 1; k <= i; k++) { m = Math.min(m, c[k].l); } return m; }

/* ---------- main tick, every 5 minutes ---------- */
function runTrader_() {
  var p = botP_(); if (!p.getProperty('META_TOKEN') || !p.getProperty('META_ACCOUNT')) { return; }
  try { gvCheckAlerts_(); } catch (e) { /* alerts must never stop the trader */ }
  var lock = LockService.getScriptLock(); if (!lock.tryLock(10000)) { return; }
  try {
    var set = botSettings_(), st = botGet_('state', {}), now = new Date(), today = now.toISOString().slice(0, 10), h = now.getUTCHours();
    var acc = meta_('get', '/account-information');
    var day = botGet_('day', {});
    if (day.d !== today) { day = { d: today, start: acc.balance, halted: false }; botSet_('day', day); }
    var positions = meta_('get', '/positions') || [], orders = meta_('get', '/orders') || [];
    var mine = function (list, tag) { return list.filter(function (x) { return (x.comment || '').indexOf('CG-' + tag) === 0 || (st[tag] && (st[tag].pos === x.id || st[tag].order === x.id)); }); };

    /* trades closed by the broker since the last tick */
    ['LB', 'PB', 'DC'].forEach(function (tag) {
      var s = st[tag]; if (!s || !s.pos) { return; }
      var still = mine(positions, tag); if (still.length) { s.pos = still[0].id; return; }
      var pnl = null; try { var deals = meta_('get', '/history-deals/position/' + s.pos) || []; pnl = deals.reduce(function (a, d) { return a + (d.profit || 0) + (d.commission || 0) + (d.swap || 0); }, 0); } catch (e) { /* */ }
      botLog_((pnl === null ? '' : (pnl >= 0 ? '✅ +' : '❌ ') + pnl.toFixed(2) + ' ' + (acc.currency || 'USD') + ' · ') + BOT_NAMES_[tag] + ' trade closed', true);
      s.pos = null;
    });

    /* daily loss limit */
    if (!day.halted && acc.equity <= day.start * (1 - set.dailyLoss / 100)) {
      ['LB', 'PB', 'DC'].forEach(function (tag) {
        mine(positions, tag).forEach(function (x) { try { trade_({ actionType: 'POSITION_CLOSE_ID', positionId: x.id }); } catch (e) { /* */ } });
        mine(orders, tag).forEach(function (x) { try { trade_({ actionType: 'ORDER_CANCEL', orderId: x.id }); } catch (e) { /* */ } });
      });
      day.halted = true; botSet_('day', day);
      botLog_('⛔ Daily loss limit (' + set.dailyLoss + '%) reached: all bot trades closed, paused until tomorrow', true);
    }
    var openNow = positions.concat(orders).filter(function (x) { return /^CG-/.test(x.comment || ''); }).length;
    var canOpen = set.on && !day.halted && openNow < Math.max(1, set.maxOpen || 3);
    var sym = botSymbols_(), risk = acc.balance * Math.min(Math.max(set.risk, 0.1), 3) / 100;

    /* ---- LB: gold London breakout ---- */
    if (sym.gold) {
      var s1 = st.LB || (st.LB = {}), lbPos = mine(positions, 'LB'), lbOrd = mine(orders, 'LB');
      if (lbOrd.length && h >= 12) { lbOrd.forEach(function (x) { try { trade_({ actionType: 'ORDER_CANCEL', orderId: x.id }); } catch (e) { /* */ } }); botLog_('Gold breakout: no break before 12:00 UTC, order cancelled'); }
      if (lbPos.length && h >= 20) { lbPos.forEach(function (x) { try { trade_({ actionType: 'POSITION_CLOSE_ID', positionId: x.id }); } catch (e) { /* */ } }); }
      lbPos.forEach(function (x) { s1.pos = x.id; });
      if (canOpen && set.lb && h === 7 && s1.day !== today && !lbPos.length && !lbOrd.length && now.getUTCDay() >= 1 && now.getUTCDay() <= 5) {
        s1.day = today;
        var c15 = closedOnly_(metaCandles_(sym.gold, '15m', 40), '15m'), d0 = Date.parse(today + 'T00:00:00Z');
        var asia = c15.filter(function (x) { return x.t >= d0 && x.t < d0 + 7 * 36e5; });
        var dd = closedOnly_(metaCandles_(sym.gold, '1d', 30), '1d'), A = bAtr_(dd, 14), atrD = A[A.length - 1];
        if (asia.length >= 20 && atrD) {
          var hi = Math.max.apply(null, asia.map(function (x) { return x.h; })), lo = Math.min.apply(null, asia.map(function (x) { return x.l; })), rg = hi - lo;
          var last = asia[asia.length - 1].c, spec = sym.spec[sym.gold], px = meta_('get', '/symbols/' + encodeURIComponent(sym.gold) + '/current-price');
          if (rg < atrD * 0.15 || rg > atrD * 0.8) { botLog_('Gold breakout: Asian range ' + rg.toFixed(2) + ' outside the allowed size, no trade today'); }
          else {
            var dir = (last - lo) > (hi - last) ? 1 : -1, entry = dir > 0 ? hi : lo, sl = dir > 0 ? lo : hi, tp = entry + dir * 1.5 * rg;
            var spread = px.ask - px.bid, vol = lots_(spec, risk, rg + spread, px, set.minLotCap);
            if ((dir > 0 && px.ask >= entry) || (dir < 0 && px.bid <= entry)) { botLog_('Gold breakout: price already beyond the range, no trade today'); }
            else if (!vol) { botLog_('Gold breakout: balance too small for the minimum lot'); }
            else {
              var r = trade_({ actionType: dir > 0 ? 'ORDER_TYPE_BUY_STOP' : 'ORDER_TYPE_SELL_STOP', symbol: sym.gold, volume: vol, openPrice: rnd_(spec, entry), stopLoss: rnd_(spec, sl), takeProfit: rnd_(spec, tp), comment: 'CG-LB' });
              s1.order = r.orderId;
              botLog_('📌 Gold breakout: ' + (dir > 0 ? 'BUY' : 'SELL') + ' STOP ' + vol + ' lot at ' + rnd_(spec, entry) + ' · SL ' + rnd_(spec, sl) + ' · TP ' + rnd_(spec, tp), true);
            }
          }
        }
      }
    }

    /* ---- PB: gold pullback to EMA20 on 1h in the 4h trend ---- */
    if (sym.gold) {
      var s2 = st.PB || (st.PB = {}), pbPos = mine(positions, 'PB'), lastH = Math.floor(Date.now() / 36e5) * 36e5 - 36e5;
      pbPos.forEach(function (x) { s2.pos = x.id; });
      if (canOpen && set.pb && !pbPos.length && s2.last !== lastH) {
        s2.last = lastH;
        var E = closedOnly_(metaCandles_(sym.gold, '1h', 80), '1h'), H = closedOnly_(metaCandles_(sym.gold, '4h', 260), '4h');
        var i = E.length - 1, j = H.length - 1, e20 = bEma_(E, 20), AT = bAtr_(E, 14), f = bEma_(H, 50), sl2 = bEma_(H, 200);
        if (i > 25 && j > 200 && e20[i] && AT[i] && f[j] && sl2[j]) {
          var b = E[i], up = f[j] > sl2[j] && H[j].c > f[j], dn = f[j] < sl2[j] && H[j].c < f[j], d2 = 0, stop = 0;
          if (up && b.l <= e20[i] && b.c > e20[i] && b.c > b.o) { d2 = 1; stop = Math.min(bLL_(E, 5, i), b.c - AT[i]); }
          if (dn && b.h >= e20[i] && b.c < e20[i] && b.c < b.o) { d2 = -1; stop = Math.max(bHH_(E, 5, i), b.c + AT[i]); }
          if (d2) {
            var spec2 = sym.spec[sym.gold], q = meta_('get', '/symbols/' + encodeURIComponent(sym.gold) + '/current-price'), en = d2 > 0 ? q.ask : q.bid;
            var dist = Math.abs(en - stop), v2 = lots_(spec2, risk, dist, q, set.minLotCap);
            if (dist > 0 && v2 && ((d2 > 0 && stop < en) || (d2 < 0 && stop > en))) {
              var r2 = trade_({ actionType: d2 > 0 ? 'ORDER_TYPE_BUY' : 'ORDER_TYPE_SELL', symbol: sym.gold, volume: v2, stopLoss: rnd_(spec2, stop), takeProfit: rnd_(spec2, en + d2 * 3 * dist), comment: 'CG-PB' });
              s2.pos = r2.positionId || r2.orderId;
              botLog_('🚀 Gold pullback: ' + (d2 > 0 ? 'BUY ' : 'SELL ') + v2 + ' lot at ' + rnd_(spec2, en) + ' · SL ' + rnd_(spec2, stop) + ' · TP ' + rnd_(spec2, en + d2 * 3 * dist), true);
            }
          }
        }
      }
    }

    /* ---- DC: bitcoin Donchian on 4h ---- */
    if (sym.btc) {
      var s3 = st.DC || (st.DC = {}), dcPos = mine(positions, 'DC'), last4 = Math.floor(Date.now() / 144e5) * 144e5 - 144e5;
      dcPos.forEach(function (x) { s3.pos = x.id; });
      if (s3.last !== last4 && (dcPos.length || (canOpen && set.dc))) {
        s3.last = last4;
        var C = closedOnly_(metaCandles_(sym.btc, '4h', 80), '4h'), k = C.length - 1, A3 = bAtr_(C, 20), spec3 = sym.spec[sym.btc];
        if (k > 25 && A3[k]) {
          var cb = C[k];
          dcPos.forEach(function (x) {
            var isBuy = x.type === 'POSITION_TYPE_BUY';
            if ((isBuy && cb.c < bLL_(C, 10, k - 1)) || (!isBuy && cb.c > bHH_(C, 10, k - 1))) { trade_({ actionType: 'POSITION_CLOSE_ID', positionId: x.id }); return; }
            var ns = isBuy ? cb.c - 3 * A3[k] : cb.c + 3 * A3[k];
            if ((isBuy && ns > (x.stopLoss || 0)) || (!isBuy && (!x.stopLoss || ns < x.stopLoss))) { try { trade_({ actionType: 'POSITION_MODIFY', positionId: x.id, stopLoss: rnd_(spec3, ns) }); } catch (e) { /* */ } }
          });
          if (canOpen && set.dc && !dcPos.length) {
            var d3 = cb.c > bHH_(C, 20, k - 1) ? 1 : cb.c < bLL_(C, 20, k - 1) ? -1 : 0;
            if (d3) {
              var q3 = meta_('get', '/symbols/' + encodeURIComponent(sym.btc) + '/current-price'), en3 = d3 > 0 ? q3.ask : q3.bid, st3 = en3 - d3 * 2 * A3[k], v3 = lots_(spec3, risk, 2 * A3[k], q3, set.minLotCap);
              if (v3) {
                var r3 = trade_({ actionType: d3 > 0 ? 'ORDER_TYPE_BUY' : 'ORDER_TYPE_SELL', symbol: sym.btc, volume: v3, stopLoss: rnd_(spec3, st3), comment: 'CG-DC' });
                s3.pos = r3.positionId || r3.orderId;
                botLog_('🚀 Bitcoin trend: ' + (d3 > 0 ? 'BUY ' : 'SELL ') + v3 + ' lot at ' + rnd_(spec3, en3) + ' · SL ' + rnd_(spec3, st3) + ' (trailing)', true);
              } else { botLog_('Bitcoin trend: balance too small for the minimum lot'); }
            }
          }
        }
      }
    }
    botSet_('state', st);
  } catch (err) {
    botLog_('⚠️ ' + String(err.message || err).slice(0, 180));
  } finally { lock.releaseLock(); }
}

/* ---------- app control: { bot: 'status' | 'set' | 'close', pin, settings?, push?, positionId? } ---------- */
function botPost_(b) {
  var p = botP_(), pin = p.getProperty('BOT_PIN');
  if (!pin || String(b.pin || '') !== pin) { Utilities.sleep(1500); return out_({ ok: false, error: 'pin' }); }
  if (!p.getProperty('META_TOKEN') || !p.getProperty('META_ACCOUNT')) { return out_({ ok: false, error: 'setup' }); }
  if (b.push && /^Expo(nent)?PushToken\[/.test(b.push)) { p.setProperty('bot:owner', b.push); }
  if (b.bot === 'set' && b.settings) {
    var s = botSettings_(), n = b.settings;
    if (n.on !== undefined) { s.on = !!n.on; botLog_(s.on ? '▶️ Bot turned ON' : '⏸ Bot turned OFF'); }
    if (n.risk !== undefined) { s.risk = Math.min(Math.max(+n.risk || 0.5, 0.1), 3); }
    if (n.dailyLoss !== undefined) { s.dailyLoss = Math.min(Math.max(+n.dailyLoss || 3, 1), 60); }
    if (n.minLotCap !== undefined) { s.minLotCap = Math.min(Math.max(+n.minLotCap || 0, 0), 100000); }
    if (n.maxOpen !== undefined) { s.maxOpen = Math.min(Math.max(Math.round(+n.maxOpen) || 1, 1), 3); }
    ['lb', 'pb', 'dc'].forEach(function (k) { if (n[k] !== undefined) { s[k] = !!n[k]; } });
    botSet_('settings', s);
  }
  if (b.bot === 'close' && b.positionId) {
    try { trade_({ actionType: 'POSITION_CLOSE_ID', positionId: String(b.positionId) }); botLog_('Trade closed from the app'); } catch (e) { return out_({ ok: false, error: String(e.message || e) }); }
  }
  try {
    var acc = meta_('get', '/account-information'), pos = meta_('get', '/positions') || [], ord = meta_('get', '/orders') || [], day = botGet_('day', {});
    return out_({
      ok: true, settings: botSettings_(), day: day, names: BOT_NAMES_,
      account: { name: acc.name, login: acc.login, server: acc.server, currency: acc.currency, balance: acc.balance, equity: acc.equity, type: acc.type },
      positions: pos.map(function (x) { return { id: x.id, symbol: x.symbol, type: x.type, volume: x.volume, open: x.openPrice, price: x.currentPrice, sl: x.stopLoss, tp: x.takeProfit, profit: x.profit, comment: x.comment, time: x.time }; }),
      orders: ord.map(function (x) { return { id: x.id, symbol: x.symbol, type: x.type, volume: x.volume, open: x.openPrice, sl: x.stopLoss, tp: x.takeProfit, comment: x.comment }; }),
      log: botGet_('log', [])
    });
  } catch (e) { return out_({ ok: false, error: String(e.message || e), settings: botSettings_(), log: botGet_('log', []) }); }
}
function testTrader() { runTrader_(); Logger.log(JSON.stringify(botGet_('log', []).slice(0, 5))); }

/* =====================================================================================
 * GOLD VISION PRO data API (owner only, PIN): real Exness XAU/USD prices through MetaApi,
 * cached so the page can poll often without hitting MetaApi on every request.
 *   { gold: 'snap', pin }                 -> bid/ask, day open/high/low, previous close, symbol spec, server time
 *   { gold: 'candles', pin, tf, n }       -> [[t,o,h,l,c,v], ...] for 1m 5m 15m 30m 1h 4h 1d 1w
 *   { gold: 'calendar', pin }             -> this week's USD economic events (Forex Factory feed)
 *   { gold: 'macro', pin }                -> US Dollar Index and US 10-year yield (Yahoo Finance)
 * ===================================================================================== */
var GOLD_TTL_ = { '1m': 15, '5m': 25, '15m': 40, '30m': 60, '1h': 90, '4h': 180, '1d': 600, '1w': 1800 };
function goldCache_(key, ttl, fn) {
  var cache = CacheService.getScriptCache(), hit = cache.get(key);
  if (hit) { try { return JSON.parse(hit); } catch (e) { /* refetch */ } }
  var v = fn(); try { cache.put(key, JSON.stringify(v), ttl); } catch (e) { /* too big to cache */ } return v;
}
function goldPost_(b) {
  var p = botP_(), pin = p.getProperty('BOT_PIN');
  if (!pin || String(b.pin || '') !== pin) { Utilities.sleep(1500); return out_({ ok: false, error: 'pin' }); }
  try {
    if (b.gold === 'quotes') { return out_(gvQuotes_(b.symbols)); }
    if (b.gold === 'register') { return out_(gvRegister_(b)); }
    if (b.gold === 'alerts') { return out_(gvAlerts_(b)); }
    if (b.gold === 'testpush') { return out_(gvTestPush_()); }
    if (b.gold === 'bundle') { return out_(gvBundle_(b)); }
    var sym = b.symbol ? gvBroker_(b.symbol) : botSymbols_().gold; if (!sym) { return out_({ ok: false, error: 'symbol not available: ' + (b.symbol || 'gold') }); }
    var now = Date.now(), ck = sym + ':';
    if (b.gold === 'snap') {
      var q = goldCache_('g:px:' + ck, 4, function () { return meta_('get', '/symbols/' + encodeURIComponent(sym) + '/current-price'); });
      var d = goldCache_('g:d1:' + ck, 60, function () { return metaCandles_(sym, '1d', 3); });
      var today = d[d.length - 1] || {}, prev = d[d.length - 2] || {}, spec = gvSpec_(sym);
      return out_({ ok: true, provider: 'Exness via MetaApi', symbol: sym, bid: q.bid, ask: q.ask, time: q.time, brokerTime: q.brokerTime, server: now,
        open: today.o, high: today.h, low: today.l, prevClose: prev.c,
        spec: { contractSize: spec.contractSize, minVolume: spec.minVolume, maxVolume: spec.maxVolume, volumeStep: spec.volumeStep, digits: spec.digits, tickSize: spec.tickSize } });
    }
    if (b.gold === 'candles') {
      var tf = GOLD_TTL_[b.tf] ? b.tf : '15m', n = Math.min(Math.max(+b.n || 300, 50), 600);
      var c = goldCache_('g:c:' + ck + tf + ':' + n, GOLD_TTL_[tf], function () {
        return metaCandles_(sym, tf, n).map(function (x) { return [x.t, x.o, x.h, x.l, x.c]; });
      });
      return out_({ ok: true, provider: 'Exness via MetaApi', symbol: sym, tf: tf, server: now, c: c });
    }
    if (b.gold === 'calendar') {
      var ev = goldCache_('g:cal', 1800, function () {
        var r = UrlFetchApp.fetch('https://nfs.faireconomy.media/ff_calendar_thisweek.json', { muteHttpExceptions: true });
        if (r.getResponseCode() >= 300) { return { err: 'calendar ' + r.getResponseCode() }; }
        return { at: Date.now(), list: JSON.parse(r.getContentText()).filter(function (x) { return /^(USD|EUR|GBP|JPY|CHF|AUD|CAD|NZD|CNY|All)$/.test(x.country) && (x.impact === 'High' || x.impact === 'Medium'); }) };
      });
      return out_({ ok: !ev.err, error: ev.err, provider: 'Forex Factory weekly calendar (unofficial feed, no actual values)', fetched: ev.at, events: ev.list || [] });
    }
    if (b.gold === 'macro') {
      var m = goldCache_('g:macro', 300, function () {
        function last(s) { var y = yahoo_(s, '1d', '5d'), c = y.c; if (!c.length) { return null; } var a = c[c.length - 1], z = c.length > 1 ? c[c.length - 2] : a; return { v: (y.meta && y.meta.regularMarketPrice) || a.c, prev: (y.meta && y.meta.chartPreviousClose) || z.c, t: (y.meta && y.meta.regularMarketTime) || a.t }; }
        return { dxy: last('DX-Y.NYB'), us10y: last('^TNX'), at: Date.now() };
      });
      return out_({ ok: true, provider: 'Yahoo Finance', dxy: m.dxy, us10y: m.us10y, fetched: m.at });
    }
    return out_({ ok: false, error: 'unknown request' });
  } catch (e) { return out_({ ok: false, error: String(e.message || e) }); }
}

/* ---------- multi-market helpers: canonical symbol (EURUSD, US30, AAPL...) -> broker symbol (EURUSDm...) ---------- */
var GV_ALLOWED_ = /^(XAUUSD|XAGUSD|XPTUSD|XPDUSD|EURUSD|GBPUSD|USDJPY|USDCHF|AUDUSD|USDCAD|NZDUSD|EURGBP|EURJPY|GBPJPY|EURCHF|AUDJPY|US30|USTEC|US500|DE30|UK100|JP225|USOIL|UKOIL|XNGUSD|AAPL|NVDA|TSLA|MSFT|AMZN|GOOGL|META|NFLX|AMD|BTCUSD|ETHUSD)$/;
var GV_SYMMAP_ = null;
function gvBroker_(canon) {
  canon = String(canon || '').toUpperCase(); if (!GV_ALLOWED_.test(canon)) { return null; }
  if (!GV_SYMMAP_) {       /* broker symbol list: slow to fetch, so kept in script properties (refreshed weekly) */
    var acc = botP_().getProperty('META_ACCOUNT'), saved = botGet_('gvsym', null);
    if (saved && saved.acc === acc && Date.now() - saved.at < 7 * 864e5) { GV_SYMMAP_ = saved.m; }
    else {
      var list = meta_('get', '/symbols') || [], m = {};
      list.forEach(function (x) { var k = x.replace(/m$/, ''); if (GV_ALLOWED_.test(k) && (!m[k] || x.length < m[k].length)) { m[k] = x; } });
      botSet_('gvsym', { acc: acc, at: Date.now(), m: m }); GV_SYMMAP_ = m;
    }
  }
  return GV_SYMMAP_[canon] || null;
}
function gvSpec_(sym) {
  var all = botGet_('gvspec', {}); if (all[sym]) { return all[sym]; }
  all[sym] = (function () {
    var s = meta_('get', '/symbols/' + encodeURIComponent(sym) + '/specification') || {};
    return { contractSize: s.contractSize, minVolume: s.minVolume, maxVolume: s.maxVolume, volumeStep: s.volumeStep, digits: s.digits, tickSize: s.tickSize, currency: s.profitCurrency || s.currencyProfit, description: s.description };
  })();
  botSet_('gvspec', all); return all[sym];
}
/** many quotes in one call (dashboard): prices cached 20 s, daily candles 10 min; MetaApi requests run in parallel */
function gvQuotes_(symbols) {
  var key = 'g:qall:' + Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, (symbols || []).join(','))).slice(0, 12);
  return goldCache_(key, 15, function () { return gvQuotesRaw_(symbols); });
}
function gvQuotesRaw_(symbols) {
  var list = (symbols || []).slice(0, 30).map(function (c) { return { c: String(c).toUpperCase(), b: gvBroker_(c) }; }).filter(function (x) { return x.b; });
  var cache = CacheService.getScriptCache(), p = botP_(), host = 'https://mt-client-api-v1.' + metaRegion_() + '.agiliumtrade.ai/users/current/accounts/' + p.getProperty('META_ACCOUNT');
  var hdr = { 'auth-token': p.getProperty('META_TOKEN') }, need = [], out = [];
  var got = cache.getAll(list.map(function (x) { return 'g:qp:' + x.b; })), put = {};
  list.forEach(function (x) { var h = got['g:qp:' + x.b]; if (h) { x.q = JSON.parse(h); } else { need.push(x); } });
  if (need.length) {
    var rs = UrlFetchApp.fetchAll(need.map(function (x) { return { url: host + '/symbols/' + encodeURIComponent(x.b) + '/current-price', headers: hdr, muteHttpExceptions: true }; }));
    rs.forEach(function (r, i) { try { if (r.getResponseCode() < 300) { need[i].q = JSON.parse(r.getContentText()); put['g:qp:' + need[i].b] = JSON.stringify(need[i].q); } } catch (e) { /* skip */ } });
    try { cache.putAll(put, 20); } catch (e) { /* */ }
  }
  var D = gvMultiCandles_(list.map(function (x) { return { sym: x.b, tf: '1d', n: 2, ttl: 900 }; }));
  list.forEach(function (x, i) {
    var d = D[i];
    var today = d && d[d.length - 1], prev = d && d[d.length - 2];
    out.push(x.q ? { symbol: x.c, broker: x.b, bid: x.q.bid, ask: x.q.ask, time: x.q.time, open: today && today.o, high: today && today.h, low: today && today.l, prevClose: prev && prev.c } : { symbol: x.c, broker: x.b, error: 'unavailable' });
  });
  return { ok: true, provider: 'Exness via MetaApi', server: Date.now(), quotes: out };
}

/* ---------- GOLD VISION PRO app: device registration and server-side price alerts (push via Expo) ---------- */
function gvRegister_(b) {
  if (!b.token || !/^Expo(nent)?PushToken\[/.test(b.token)) { return { ok: false, error: 'bad token' }; }
  var list = botGet_('gvp:tokens', []); if (list.indexOf(b.token) < 0) { list.push(b.token); } botSet_('gvp:tokens', list.slice(-5));
  return { ok: true };
}
/* alerts: [{ id, s: canonical symbol, c: 'above'|'below', p: price, done?: bool }] — crypto symbols end with USDT and are read from Binance */
function gvAlerts_(b) {
  if (b.op === 'set') {
    var clean = (b.list || []).slice(0, 50).filter(function (x) { return x && x.s && /^(above|below)$/.test(x.c) && +x.p > 0; })
      .map(function (x) { return { id: String(x.id).slice(0, 20), s: String(x.s).toUpperCase().slice(0, 12), c: x.c, p: +x.p, done: !!x.done }; });
    botSet_('gvp:alerts', clean);
  }
  return { ok: true, list: botGet_('gvp:alerts', []), log: botGet_('gvp:alog', []), devices: botGet_('gvp:tokens', []).length };
}
function gvCheckAlerts_() {
  var list = botGet_('gvp:alerts', []).filter(function (x) { return !x.done; }); if (!list.length) { return; }
  var mt = [], crypto = [], px = {};
  list.forEach(function (x) { if (/USDT$/.test(x.s)) { if (crypto.indexOf(x.s) < 0) { crypto.push(x.s); } } else if (mt.indexOf(x.s) < 0) { mt.push(x.s); } });
  if (mt.length) { (gvQuotes_(mt).quotes || []).forEach(function (q) { if (q.bid) { px[q.symbol] = (q.bid + q.ask) / 2; } }); }
  if (crypto.length) { try { getJSON_(CFG.BINANCE + '/ticker/price?symbols=' + encodeURIComponent(JSON.stringify(crypto))).forEach(function (q) { px[q.symbol] = +q.price; }); } catch (e) { /* */ } }
  var all = botGet_('gvp:alerts', []), hit = [];
  all.forEach(function (x) { var p = px[x.s]; if (x.done || !p) { return; } if (x.c === 'above' ? p >= x.p : p <= x.p) { x.done = true; hit.push({ x: x, p: p }); } });
  if (!hit.length) { return; }
  botSet_('gvp:alerts', all);
  var log = botGet_('gvp:alog', []), tokens = botGet_('gvp:tokens', []), msgs = [];
  hit.forEach(function (h) {
    var body = h.x.s + ' ' + (h.x.c === 'above' ? '≥ ' : '≤ ') + h.x.p + ' (now ' + h.p + ')';
    log.unshift({ t: Date.now(), m: body });
    tokens.forEach(function (tk) { msgs.push({ to: tk, title: '🔔 GOLD VISION PRO', body: body, data: { s: h.x.s }, sound: 'default', channelId: 'alerts', priority: 'high' }); });
  });
  botSet_('gvp:alog', log.slice(0, 40));
  if (msgs.length) { sendPush_(msgs); }
}

/** many candle series in parallel (UrlFetchApp.fetchAll), each cached on its own: [{ sym, tf, n, ttl }] -> [[{t,o,h,l,c}], ...] */
function gvMultiCandles_(reqs) {
  var cache = CacheService.getScriptCache(), p = botP_(), out = new Array(reqs.length), need = [];
  var host = 'https://mt-market-data-client-api-v1.' + metaRegion_() + '.agiliumtrade.ai/users/current/accounts/' + p.getProperty('META_ACCOUNT');
  var keys = reqs.map(function (r) { return 'g:mc:' + r.sym + ':' + r.tf + ':' + r.n; }), got = cache.getAll(keys);
  reqs.forEach(function (r, i) { var k = keys[i], h = got[k]; if (h) { try { out[i] = JSON.parse(h); return; } catch (e) { /* refetch */ } } need.push({ i: i, k: k, r: r }); });
  if (need.length) {
    var rs = [];   /* MetaApi allows 5 parallel market-data requests per account */
    for (var c0 = 0; c0 < need.length; c0 += 5) {
      rs = rs.concat(UrlFetchApp.fetchAll(need.slice(c0, c0 + 5).map(function (x) { return { url: host + '/historical-market-data/symbols/' + encodeURIComponent(x.r.sym) + '/timeframes/' + x.r.tf + '/candles?limit=' + x.r.n, headers: { 'auth-token': p.getProperty('META_TOKEN') }, muteHttpExceptions: true }; })));
    }
    rs.forEach(function (res, j) {
      var x = need[j]; if (res.getResponseCode() >= 300) { out[x.i] = null; return; }
      try {
        var c = JSON.parse(res.getContentText()).map(function (y) { return { t: Date.parse(y.time), o: y.open, h: y.high, l: y.low, c: y.close }; }).sort(function (a, b) { return a.t - b.t; });
        out[x.i] = c; try { cache.put(x.k, JSON.stringify(c), x.r.ttl || 60); } catch (e) { /* too big */ }
      } catch (e) { out[x.i] = null; }
    });
  }
  return out;
}
/** everything the analysis screen needs in ONE request: price + several timeframes */
function gvBundle_(b) {
  var sym = gvBroker_(b.symbol); if (!sym) { return { ok: false, error: 'symbol not available: ' + b.symbol }; }
  var tfs = (b.tfs || []).filter(function (x) { return GOLD_TTL_[x]; }).slice(0, 8), n = Math.min(Math.max(+b.n || 300, 50), 500);
  var q = goldCache_('g:px:' + sym + ':', 4, function () { return meta_('get', '/symbols/' + encodeURIComponent(sym) + '/current-price'); });
  var all = gvMultiCandles_(tfs.map(function (tf) { return { sym: sym, tf: tf, n: tf === '1w' ? 60 : n, ttl: GOLD_TTL_[tf] }; }).concat([{ sym: sym, tf: '1d', n: 3, ttl: 60 }]));
  var d = all[all.length - 1] || [], today = d[d.length - 1] || {}, prev = d[d.length - 2] || {}, c = {};
  tfs.forEach(function (tf, i) { c[tf] = (all[i] || []).map(function (x) { return [x.t, x.o, x.h, x.l, x.c]; }); });
  return { ok: true, provider: 'Exness via MetaApi', symbol: sym, server: Date.now(), bid: q.bid, ask: q.ask, time: q.time, open: today.o, high: today.h, low: today.l, prevClose: prev.c, spec: gvSpec_(sym), candles: c };
}
function gvTestPush_() {
  var tokens = botGet_('gvp:tokens', []);
  if (!tokens.length) { return { ok: false, error: 'no device registered', devices: 0 }; }
  sendPush_(tokens.map(function (tk) { return { to: tk, title: '🔔 GOLD VISION PRO', body: 'Test notification: alerts are working.', sound: 'default', channelId: 'alerts', priority: 'high' }; }));
  return { ok: true, devices: tokens.length };
}
