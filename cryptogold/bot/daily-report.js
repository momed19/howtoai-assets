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
