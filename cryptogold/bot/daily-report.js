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

/* ---------- entry points ---------- */
function dailyReport() { publishReport_(false); }
function testReport() { publishReport_(true); }
function setupDailyTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'dailyReport') { ScriptApp.deleteTrigger(t); } });
  ScriptApp.newTrigger('dailyReport').timeBased().everyDays(1).atHour(CFG.HOUR_UTC).inTimezone('Etc/UTC').create();
  Logger.log('Daily report scheduled at ' + CFG.HOUR_UTC + ':00 UTC');
}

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

function publishReport_(draft) {
  var today = Utilities.formatDate(new Date(), 'Etc/UTC', 'yyyy-MM-dd');
  var props = PropertiesService.getScriptProperties();
  if (!draft && props.getProperty('last') === today) { Logger.log('Already published today'); return; }
  var r = buildReport_();
  var slugTitle = 'crypto gold market report ' + Utilities.formatDate(new Date(), 'Etc/UTC', 'MMMM d yyyy').toLowerCase();
  var post = blogger_('post', '/posts?isDraft=true', { title: slugTitle, content: r.html, labels: CFG.LABELS });
  blogger_('patch', '/posts/' + post.id, { title: r.title });
  if (!draft) { blogger_('post', '/posts/' + post.id + '/publish'); props.setProperty('last', today); }
  Logger.log((draft ? 'Draft created: ' : 'Published: ') + r.title);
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
  return (k || []).map(function (x) { return { t: x[0] / 1000, o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[5] }; });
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
  return { name: name, sym: sym, px: px, d24: d24, word: word, tH: tH, t4: t4, tD: tD, rsi: r, lv: lv, html:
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
function buildReport_() {
  var now = new Date(), day = Utilities.formatDate(now, 'Etc/UTC', 'MMMM d, yyyy'), seed = Math.floor(now.getTime() / 864e5);
  var btc = asset_('Bitcoin', 'BTCUSDT', binance_('BTCUSDT', '1h', 300), binance_('BTCUSDT', '4h', 300), binance_('BTCUSDT', '1d', 300), seed);
  var eth = asset_('Ethereum', 'ETHUSDT', binance_('ETHUSDT', '1h', 300), binance_('ETHUSDT', '4h', 300), binance_('ETHUSDT', '1d', 300), seed + 1);
  var g1 = yahoo_('GC=F', '60m', '1mo'), gd = yahoo_('GC=F', '1d', '1y'), gold;
  if (g1.c.length > 80 && gd.c.length > 60) {
    var spot = getJSON_('https://api.gold-api.com/price/XAU');
    gold = asset_('Gold', 'XAUUSDT', g1.c, group_(g1.c, 4), gd.c, seed + 2);
    if (spot && spot.price) { gold.note = 'Spot gold (XAU/USD) is quoted at ' + fp_(spot.price) + '; the levels below come from COMEX gold futures, which trade slightly above spot.'; }
  } else { gold = asset_('Gold', 'PAXGUSDT', binance_('PAXGUSDT', '1h', 300), binance_('PAXGUSDT', '4h', 300), binance_('PAXGUSDT', '1d', 300), seed + 2); gold.note = 'Gold levels are measured with PAXG, a token backed by one troy ounce of gold.'; }

  /* trending coins */
  var tr = getJSON_('https://api.coingecko.com/api/v3/search/trending'), coins = [];
  ((tr && tr.coins) || []).slice(0, 10).forEach(function (x) {
    if (coins.length >= 5) { return; }
    var s = String(x.item.symbol || '').toUpperCase() + 'USDT', c = binance_(s, '1h', 200);
    if (c.length < 60) { return; }
    var d = binance_(s, '1d', 120), px = c[c.length - 1].c, d24 = (px - c[Math.max(0, c.length - 25)].c) / c[Math.max(0, c.length - 25)].c * 100;
    coins.push({ name: x.item.name, sym: s, px: px, d24: d24, t1: trend_(c), tD: trend_(d), rsi: rsi_(c.map(function (k) { return k.c; }))[c.length - 1], rank: x.item.market_cap_rank });
  });

  /* market open: indices, dollar and yields */
  var mk = [['^GSPC', 'S&P 500'], ['^IXIC', 'Nasdaq'], ['^DJI', 'Dow Jones'], ['DX-Y.NYB', 'US Dollar Index'], ['^TNX', 'US 10-year yield'], ['CL=F', 'WTI crude oil']].map(function (q) {
    var y = yahoo_(q[0], '1d', '5d'); if (!y.meta || !y.c.length) { return null; }
    var last = y.c[y.c.length - 1].c, prev = y.c.length > 1 ? y.c[y.c.length - 2].c : last; return { n: q[1], v: last, d: (last - prev) / prev * 100 };
  }).filter(Boolean);

  var mood = btc.word === 'bullish' && eth.word !== 'bearish' ? 'risk-on' : btc.word === 'bearish' ? 'cautious' : 'mixed';
  var title = 'Crypto & Gold Market Report Today (' + day + '): Bitcoin, Ethereum, Gold Levels and Trending Coins';
  var h = '';
  h += '<p>Here is today\'s market-open report for ' + day + ': where Bitcoin, Ethereum and gold are trading, the trend on every timeframe, the key support and resistance levels, and the trending coins to watch. The mood this morning is <strong>' + mood + '</strong>.</p>\n';
  h += '<p class="ha-upd-line"><em>Published ' + day + ', ' + Utilities.formatDate(now, 'Etc/UTC', 'HH:mm') + ' UTC · updated automatically from live market data</em></p>\n';
  h += '<figure><img src="' + CFG.COVER + '" alt="Crypto and gold market report today" title="Crypto and gold market report today" width="1200" height="675"/></figure>\n';
  h += '<div class="note"><p><strong>In short:</strong></p><ul><li>Bitcoin ' + fp_(btc.px) + ' (' + pc_(btc.d24) + '), trend ' + btc.word + '.</li><li>Ethereum ' + fp_(eth.px) + ' (' + pc_(eth.d24) + '), trend ' + eth.word + '.</li><li>Gold ' + fp_(gold.px) + ' (' + pc_(gold.d24) + '), trend ' + gold.word + '.</li></ul></div>\n';
  if (mk.length) {
    h += '<h2>Market open snapshot</h2>\n<p>Before the trading day starts, here is how traditional markets closed in their last session. A stronger dollar and higher yields often weigh on gold and crypto; a firm stock market usually supports risk appetite.</p>\n';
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
  h += '<div class="warn"><p><strong>Risk warning:</strong> this report is generated automatically from public market data at the time of publication and is for information and education only. It is not financial advice. Prices move quickly; always use a stop loss and only risk money you can afford to lose.</p></div>\n';
  h += '<h2>FAQ</h2>\n<details><summary>When is this report published?</summary><p>Every day at ' + CFG.HOUR_UTC + ':00 UTC, before the European market open.</p></details>\n<details><summary>Where does the data come from?</summary><p>Crypto prices come from Binance public market data, trending coins from CoinGecko, and gold and index prices from public market feeds.</p></details>\n';
  return { title: title, html: h };
}
