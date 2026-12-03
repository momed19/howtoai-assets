/* GOLD VISION PRO — multi-market terminal (personal, PIN protected).
 * Data: Exness via the owner's Apps Script server (MetaApi) for metals, forex, indices, energy and stocks; Binance for crypto.
 * Engine: window.GVE, the same TypeScript engine as packages/engine (bundled). Analysis and paper trading only. */
(function () {
  'use strict';
  var API = 'https://script.google.com/macros/s/AKfycbwbitC3KQyAzOvTPHX-9JBskxUJ8B-EwpvCb8e4HxJ-nreNYN1LlUZydehGReA_eHDX/exec';
  var BN = 'https://data-api.binance.vision/api/v3/', TZ = 'Africa/Casablanca', E = window.GVE;
  var TFS = ['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1', 'W1'], MTF = ['M5', 'M15', 'H1', 'H4', 'D1'], STYLES = ['scalp', 'intraday', 'swing'];
  var SRV = { M1: '1m', M5: '5m', M15: '15m', M30: '30m', H1: '1h', H4: '4h', D1: '1d', W1: '1w' };

  /* ---------- instruments (crypto from Binance, the rest from the Exness feed) ---------- */
  function A(s, n, cls, dp, cur, src) { return { s: s, n: n, cls: cls, dp: dp, cur: cur, src: src || 'mt' }; }
  var ASSETS = [
    A('XAUUSD', 'Gold', 'metal', 2, ['USD']), A('XAGUSD', 'Silver', 'metal', 3, ['USD']), A('XPTUSD', 'Platinum', 'metal', 2, ['USD']),
    A('EURUSD', 'EUR/USD', 'forex', 5, ['EUR', 'USD']), A('GBPUSD', 'GBP/USD', 'forex', 5, ['GBP', 'USD']), A('USDJPY', 'USD/JPY', 'forex', 3, ['USD', 'JPY']),
    A('USDCHF', 'USD/CHF', 'forex', 5, ['USD', 'CHF']), A('AUDUSD', 'AUD/USD', 'forex', 5, ['AUD', 'USD']), A('USDCAD', 'USD/CAD', 'forex', 5, ['USD', 'CAD']),
    A('NZDUSD', 'NZD/USD', 'forex', 5, ['NZD', 'USD']), A('EURGBP', 'EUR/GBP', 'forex', 5, ['EUR', 'GBP']), A('EURJPY', 'EUR/JPY', 'forex', 3, ['EUR', 'JPY']), A('GBPJPY', 'GBP/JPY', 'forex', 3, ['GBP', 'JPY']),
    A('US30', 'Dow Jones', 'index', 1, ['USD']), A('USTEC', 'NASDAQ 100', 'index', 2, ['USD']), A('US500', 'S&P 500', 'index', 2, ['USD']),
    A('DE30', 'DAX', 'index', 1, ['EUR']), A('UK100', 'FTSE 100', 'index', 1, ['GBP']), A('JP225', 'Nikkei 225', 'index', 0, ['JPY']),
    A('USOIL', 'WTI Oil', 'energy', 3, ['USD']), A('UKOIL', 'Brent Oil', 'energy', 3, ['USD']), A('XNGUSD', 'Natural Gas', 'energy', 4, ['USD']),
    A('AAPL', 'Apple', 'stock', 2, ['USD']), A('NVDA', 'Nvidia', 'stock', 2, ['USD']), A('TSLA', 'Tesla', 'stock', 2, ['USD']), A('MSFT', 'Microsoft', 'stock', 2, ['USD']), A('AMZN', 'Amazon', 'stock', 2, ['USD']),
    A('BTCUSDT', 'Bitcoin', 'crypto', 2, ['USD'], 'bn'), A('ETHUSDT', 'Ethereum', 'crypto', 2, ['USD'], 'bn'), A('SOLUSDT', 'Solana', 'crypto', 2, ['USD'], 'bn'),
    A('XRPUSDT', 'XRP', 'crypto', 4, ['USD'], 'bn'), A('BNBUSDT', 'BNB', 'crypto', 2, ['USD'], 'bn')
  ];
  var BY = {}; ASSETS.forEach(function (a) { BY[a.s] = a; });
  function label(a) { return a.src === 'bn' ? a.s.replace('USDT', '') + '/USDT' : /^[A-Z]{6}$/.test(a.s) ? a.s.slice(0, 3) + '/' + a.s.slice(3) : a.s; }

  /* ---------- texts ---------- */
  var T = {
    ar: { loginTxt: 'أدخل الرمز السري (BOT_PIN) لفتح المنصة.', open: 'افتح', bid: 'Bid', ask: 'Ask', spread: 'الفارق', openP: 'الافتتاح', high: 'أعلى اليوم', low: 'أدنى اليوم', bias: 'الاتجاه العام', atr: 'ATR (M15)',
      live: 'مباشر', delayed: 'متأخر', closed: 'السوق مغلق', nodata: 'لا توجد بيانات', marketOpen: 'السوق مفتوح', updated: 'آخر تحديث', provider: 'المصدر',
      tabs: { markets: 'الأسواق', chart: 'الشارت', setups: 'الصفقات', mtf: 'الفريمات', liq: 'السيولة', news: 'الأخبار', risk: 'المخاطرة', journal: 'السجل', alerts: 'التنبيهات', settings: 'الإعدادات' },
      cls: { fav: '★ المفضلة', all: 'الكل', metal: 'المعادن', forex: 'الفوركس', index: 'المؤشرات', energy: 'الطاقة', stock: 'الأسهم', crypto: 'الكريبتو' },
      layers: { ema: 'EMA', sr: 'دعم/مقاومة', zones: 'مناطق الشراء/البيع', ob: 'Order Blocks', fvg: 'FVG', sd: 'عرض/طلب', liq: 'السيولة', pdh: 'PDH/PDL', setup: 'الصفقة', struct: 'BOS/CHoCH', bb: 'Bollinger' },
      sessions: 'جلسات السوق', heatmap: 'الخريطة الحرارية (تغير اليوم)', search: 'ابحث: ذهب، EUR، Nasdaq، Bitcoin…',
      sentimentNote: 'لا نعرض «معنويات السوق» لأن ما عندناش مصدر موثوق لها. الألوان هنا هي تغير السعر الحقيقي فقط.',
      overall: 'الاتجاه العام (موزون على الفريمات)', overallHelp: 'D1 وH4 ×3، H1 ×2، M15 ×1.5، M5 ×1. الحالات: STRONG BUY / BUY / NEUTRAL / SELL / STRONG SELL / NO TRADE.',
      scoreHelp: 'النتيجة = مجموع مكونات شفافة (الهيكل 20، ترتيب EMA 15، السعر مقابل EMA200 10، RSI 12، MACD 12، ADX 11، آخر BOS/CHoCH 20). ليست احتمال ربح.',
      zones: 'مناطق الشراء والبيع', mtf: 'تحليل متعدد الفريمات', liq: 'تحليل السيولة',
      liqNote: 'مناطق سيولة تقديرية من القمم والقيعان، وليست بيانات تصفية حقيقية.',
      macro: 'الدولار والعوائد', calendar: 'الأجندة الاقتصادية', riskCalc: 'حاسبة المخاطرة', capital: 'رأس المال ($)', riskPct: 'المخاطرة %', direction: 'الاتجاه', entry: 'الدخول', sl: 'وقف الخسارة', tp: 'جني الربح', tps: 'الأهداف',
      leverage: 'الرافعة', calc: 'احسب', useSetup: 'استعمل صفقة الأصل', levWarn: 'تحذير: الرافعة كتكبر الربح والخسارة بنفس القدر، وتقدر تصفي الحساب بسرعة.',
      stats: 'الأداء', addTrade: 'إضافة صفقة (ورقية)', asset: 'الأصل', style: 'الأسلوب', tf: 'الفريم', lots: 'اللوت', exit: 'الخروج', pnl: 'الربح/الخسارة $', notes: 'ملاحظات', shot: 'صورة الشارت',
      save: 'حفظ', history: 'السجل', export: 'تصدير JSON', alerts: 'تنبيهات التحليل', priceAlerts: 'تنبيهات السعر', condition: 'الشرط', price: 'السعر', add: 'إضافة', enableNotif: 'تفعيل إشعارات المتصفح',
      settings: 'الإعدادات', language: 'اللغة', refresh: 'سرعة التحديث', defStyle: 'الأسلوب المفضل', timezone: 'المنطقة الزمنية', broker: 'مصادر البيانات', lock: 'قفل',
      alertNote: 'التنبيهات تعمل والصفحة مفتوحة.', keysNote: 'مفاتيح البيانات محفوظة في السيرفر فقط. الحسابات (Supabase) تتضاف لاحقاً.',
      disclaimer: 'للتحليل والتداول الورقي فقط. لا توجد أوامر حقيقية. النتيجة مجموع شروط فنية وليست احتمال ربح. ليست نصيحة مالية.',
      noTrade: 'لا صفقة — انتظر التأكيد', entryZone: 'منطقة الدخول', rr: 'العائد/المخاطرة', confidence: 'التوافق', confirmTf: 'الفريمات', validUntil: 'صالحة حتى', confirmation: 'شرط التأكيد', invalidation: 'تلغى إذا',
      confirmed: 'شروط محققة', scenario: 'شروط ننتظرها (سيناريو)', explanation: 'الشرح', saveJ: 'حفظ في السجل', source: 'المصدر',
      styles: { scalp: 'سكالبينغ (M5 · M15)', intraday: 'يومي (M15 · H1)', swing: 'سوينغ (H4 · D1)' }, buyZones: 'مناطق الشراء', sellZones: 'مناطق البيع', none: 'لا توجد منطقة واضحة',
      trend: 'الاتجاه', structure: 'الهيكل', rsi: 'RSI', ema: 'EMA', momentum: 'الزخم', sr: 'دعم / مقاومة', biasC: 'الحالة', quality: 'جودة البيانات',
      above: 'فوق السعر (Buy-side)', below: 'تحت السعر (Sell-side)', eqhl: 'قمم/قيعان متساوية', sweeps: 'كنس السيولة (آخر 5 شموع)',
      prev: 'السابق', fc: 'المتوقع', act: 'الفعلي', expect: 'الأثر المتوقع', relevant: 'خاص بالأصل', allC: 'كل العملات', highOnly: 'قوي فقط', noAct: 'القيمة الفعلية غير متوفرة في هذا المصدر',
      maxLoss: 'أقصى خسارة', posSize: 'حجم الصفقة', potL: 'الخسارة عند الوقف', margin: 'الهامش',
      total: 'الصفقات', wins: 'رابحة', losses: 'خاسرة', winrate: 'نسبة النجاح', net: 'الصافي', avgRR: 'متوسط R', pf: 'Profit factor', mdd: 'أقصى تراجع', by: 'حسب', del: 'حذف', saved: 'تم الحفظ', wrongPin: 'رمز خاطئ', err: 'خطأ', loading: 'تحميل…' },
    en: { loginTxt: 'Enter your PIN (BOT_PIN) to open the terminal.', open: 'Open', bid: 'Bid', ask: 'Ask', spread: 'Spread', openP: 'Open', high: 'Day high', low: 'Day low', bias: 'Overall', atr: 'ATR (M15)',
      live: 'LIVE', delayed: 'DATA DELAYED', closed: 'MARKET CLOSED', nodata: 'NO DATA', marketOpen: 'Market open', updated: 'Updated', provider: 'Provider',
      tabs: { markets: 'Markets', chart: 'Chart', setups: 'Setups', mtf: 'Timeframes', liq: 'Liquidity', news: 'News', risk: 'Risk', journal: 'Journal', alerts: 'Alerts', settings: 'Settings' },
      cls: { fav: '★ Favourites', all: 'All', metal: 'Metals', forex: 'Forex', index: 'Indices', energy: 'Energy', stock: 'Stocks', crypto: 'Crypto' },
      layers: { ema: 'EMA', sr: 'S/R', zones: 'Buy/Sell zones', ob: 'Order blocks', fvg: 'FVG', sd: 'Supply/Demand', liq: 'Liquidity', pdh: 'PDH/PDL', setup: 'Setup', struct: 'BOS/CHoCH', bb: 'Bollinger' },
      sessions: 'Market sessions', heatmap: 'Heatmap (today\'s change)', search: 'Search: gold, EUR, Nasdaq, Bitcoin…',
      sentimentNote: 'No "market sentiment" is shown: there is no reliable source for it here. Colours are the real price change only.',
      overall: 'Overall bias (weighted timeframes)', overallHelp: 'D1 and H4 ×3, H1 ×2, M15 ×1.5, M5 ×1. Statuses: STRONG BUY / BUY / NEUTRAL / SELL / STRONG SELL / NO TRADE.',
      scoreHelp: 'Score = sum of transparent parts (structure 20, EMA stack 15, price vs EMA200 10, RSI 12, MACD 12, ADX 11, last BOS/CHoCH 20). Not a win probability.',
      zones: 'Buy and sell zones', mtf: 'Multi-timeframe analysis', liq: 'Liquidity analysis', liqNote: 'Estimated liquidity from swing highs/lows, not real liquidation data.',
      macro: 'Dollar and yields', calendar: 'Economic calendar', riskCalc: 'Risk calculator', capital: 'Capital ($)', riskPct: 'Risk %', direction: 'Direction', entry: 'Entry', sl: 'Stop loss', tp: 'Take profit', tps: 'Targets',
      leverage: 'Leverage', calc: 'Calculate', useSetup: 'Use this asset\'s setup', levWarn: 'Warning: leverage magnifies losses as much as gains and can wipe the account quickly.',
      stats: 'Performance', addTrade: 'Add a (paper) trade', asset: 'Asset', style: 'Style', tf: 'Timeframe', lots: 'Lots', exit: 'Exit', pnl: 'P&L $', notes: 'Notes', shot: 'Chart screenshot',
      save: 'Save', history: 'History', export: 'Export JSON', alerts: 'Analysis alerts', priceAlerts: 'Price alerts', condition: 'Condition', price: 'Price', add: 'Add', enableNotif: 'Enable browser notifications',
      settings: 'Settings', language: 'Language', refresh: 'Refresh rate', defStyle: 'Preferred style', timezone: 'Time zone', broker: 'Data sources', lock: 'Lock',
      alertNote: 'Alerts run while this page is open.', keysNote: 'Data keys stay on the server. Accounts (Supabase) come later.',
      disclaimer: 'Analysis and paper trading only. No real orders. Scores are rule sums, not win probabilities. Not financial advice.',
      noTrade: 'NO TRADE — WAIT FOR CONFIRMATION', entryZone: 'Entry zone', rr: 'Risk/Reward', confidence: 'Confluence', confirmTf: 'Timeframes', validUntil: 'Valid until', confirmation: 'Confirmation', invalidation: 'Invalid if',
      confirmed: 'Confirmed conditions', scenario: 'Still to happen (scenario)', explanation: 'Explanation', saveJ: 'Save to journal', source: 'Source',
      styles: { scalp: 'Scalping (M5 · M15)', intraday: 'Intraday (M15 · H1)', swing: 'Swing (H4 · D1)' }, buyZones: 'Buy zones', sellZones: 'Sell zones', none: 'No clear zone',
      trend: 'Trend', structure: 'Structure', rsi: 'RSI', ema: 'EMA', momentum: 'Momentum', sr: 'Support / Resistance', biasC: 'Status', quality: 'Data quality',
      above: 'Above price (buy-side)', below: 'Below price (sell-side)', eqhl: 'Equal highs / lows', sweeps: 'Liquidity sweeps (last 5 candles)',
      prev: 'Previous', fc: 'Forecast', act: 'Actual', expect: 'Expected impact', relevant: 'This asset', allC: 'All currencies', highOnly: 'High only', noAct: 'Actual values are not provided by this source',
      maxLoss: 'Max loss', posSize: 'Position size', potL: 'Loss at stop', margin: 'Margin',
      total: 'Trades', wins: 'Wins', losses: 'Losses', winrate: 'Win rate', net: 'Net P&L', avgRR: 'Avg R', pf: 'Profit factor', mdd: 'Max drawdown', by: 'By', del: 'Delete', saved: 'Saved', wrongPin: 'Wrong PIN', err: 'Error', loading: 'Loading…' }
  };

  /* ---------- state ---------- */
  function ls(k, v) { try { if (v === undefined) { return JSON.parse(localStorage.getItem(k)); } localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  var S = Object.assign({ lang: 'ar', sym: 'XAUUSD', tf: 'M15', refresh: 5, style: 'intraday', risk: 1, lev: 20, cls: 'all', calRel: true, calHigh: false,
    fav: ['XAUUSD', 'EURUSD', 'US30', 'BTCUSDT'],
    layers: { ema: true, sr: true, zones: true, ob: true, fvg: true, sd: false, liq: true, pdh: true, setup: true, struct: true, bb: false },
    alerts: { zone: true, sr: true, sweep: true, rsi: true, news: true, sltp: true } }, ls('gv2-set') || {});
  if (!BY[S.sym]) { S.sym = 'XAUUSD'; }
  var PIN = ls('gv-pin'), cur = BY[S.sym], snap = null, candles = {}, AN = {}, Q = {}, overallB = null, ctx = {}, setups = {}, zonesNow = null, cal = null, macro = null;
  var timers = [], chart, cs, lines = {}, plines = [], loadGen = 0;
  function t(k) { var o = T[S.lang]; k.split('.').forEach(function (x) { o = o && o[x]; }); return o === undefined ? k : o; }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"]/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]; }); }
  function fx(x, d) { return x === null || x === undefined || isNaN(x) ? '—' : Number(x).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function fp(x, a) { return fx(x, (a || cur).dp); }
  function f2(x) { return fx(x, 2); }
  function n(x, a) { return '<span class="num">' + fp(x, a) + '</span>'; }
  function tm(ms, date) { return new Intl.DateTimeFormat(S.lang === 'ar' ? 'ar-MA' : 'en-GB', Object.assign({ timeZone: TZ, hour: '2-digit', minute: '2-digit' }, date ? { weekday: 'short', day: '2-digit', month: 'short' } : { second: '2-digit' })).format(new Date(ms)); }
  function toast(m) { var d = document.createElement('div'); d.textContent = m; $('toast').appendChild(d); setTimeout(function () { d.remove(); }, 5000); }
  function save() { ls('gv2-set', S); }

  /* ---------- data access ---------- */
  function api(body) {
    body.pin = PIN; if (window.GV_API) { return window.GV_API(body); }
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); })
      .then(function (d) { if (!d.ok && d.error === 'pin') { lock(); toast(t('wrongPin')); throw new Error('pin'); } return d; });
  }
  function bn(path) { return fetch(BN + path).then(function (r) { if (!r.ok) { throw new Error('Binance ' + r.status); } return r.json(); }); }
  function getCandles(a, tf, nb) {
    var key = a.s + ':' + tf;
    var p = a.src === 'bn'
      ? bn('klines?symbol=' + a.s + '&interval=' + SRV[tf] + '&limit=' + nb).then(function (k) { return k.map(function (x) { return { t: x[0] / 1000, o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[5] }; }); })
      : api({ gold: 'candles', symbol: a.s, tf: SRV[tf], n: nb }).then(function (d) { if (!d.ok) { throw new Error(d.error || 'candles'); } return d.c.map(function (x) { return { t: x[0] / 1000, o: x[1], h: x[2], l: x[3], c: x[4] }; }); });
    return p.then(function (c) { candles[key] = c; return c; });
  }
  function getSnap(a) {
    if (a.src === 'bn') {
      return bn('ticker/24hr?symbol=' + a.s).then(function (x) {
        return { ok: true, provider: 'Binance', symbol: a.s, bid: +x.bidPrice, ask: +x.askPrice, time: new Date(x.closeTime).toISOString(), open: +x.openPrice, high: +x.highPrice, low: +x.lowPrice, prevClose: +x.prevClosePrice, spec: { contractSize: 1, minVolume: 0.00001, volumeStep: 0.00001, tickSize: 0.01, currency: 'USD' } };
      });
    }
    return api({ gold: 'snap', symbol: a.s });
  }
  function quoteStatus(q, a) {
    if (!q || q.error || !q.bid) { return 'nodata'; }
    var age = (Date.now() - Date.parse(q.time)) / 1000;
    if (a.src !== 'bn' && (a.cls === 'forex' || a.cls === 'metal') && !E.fxMarketOpen(new Date(), a.cls === 'metal')) { return 'closed'; }
    return age < 60 ? 'live' : age < 900 ? 'delayed' : 'closed';
  }
  function pollQuotes() {
    var mt = ASSETS.filter(function (a) { return a.src === 'mt'; }).map(function (a) { return a.s; }), cr = ASSETS.filter(function (a) { return a.src === 'bn'; }).map(function (a) { return a.s; });
    var p1 = api({ gold: 'quotes', symbols: mt }).then(function (d) { (d.quotes || []).forEach(function (q) { q.provider = d.provider; Q[q.symbol] = q; }); }).catch(function () {});
    var p2 = bn('ticker/24hr?symbols=' + encodeURIComponent(JSON.stringify(cr))).then(function (l) { l.forEach(function (x) { Q[x.symbol] = { symbol: x.symbol, bid: +x.bidPrice, ask: +x.askPrice, time: new Date(x.closeTime).toISOString(), open: +x.openPrice, high: +x.highPrice, low: +x.lowPrice, prevClose: +x.prevClosePrice, provider: 'Binance' }; }); }).catch(function () {});
    return Promise.all([p1, p2]).then(function () { renderMarkets(); checkPriceAlerts(); });
  }

  /* ---------- static UI ---------- */
  function paintTexts() {
    document.documentElement.lang = S.lang; document.documentElement.dir = S.lang === 'ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-t]').forEach(function (el) { el.textContent = t(el.getAttribute('data-t')); });
    $('lang').textContent = S.lang === 'ar' ? 'EN' : 'ع'; $('mq').placeholder = t('search'); $('pq').placeholder = t('search');
    $('tabs').innerHTML = Object.keys(T.en.tabs).map(function (k) { return '<button data-tab="' + k + '">' + t('tabs.' + k) + '</button>'; }).join('');
    $('classes').innerHTML = Object.keys(T.en.cls).map(function (k) { return '<span class="chip ' + (S.cls === k ? 'on' : '') + '" data-cls="' + k + '">' + t('cls.' + k) + '</span>'; }).join('');
    $('tfs').innerHTML = TFS.map(function (k) { return '<button data-tf="' + k + '" class="' + (S.tf === k ? 'on' : '') + '">' + k + '</button>'; }).join('');
    $('layers').innerHTML = Object.keys(S.layers).map(function (k) { return '<span class="chip ' + (S.layers[k] ? 'on' : '') + '" data-layer="' + k + '">' + t('layers.' + k) + '</span>'; }).join('');
    $('levs').innerHTML = [1, 5, 10, 20, 50, 96].map(function (x) { return '<span class="chip ' + (S.lev === x ? 'on' : '') + '" data-lev="' + x + '">' + x + 'x</span>'; }).join('');
    var AT = S.lang === 'ar' ? { zone: 'دخول منطقة شراء/بيع', sr: 'كسر دعم/مقاومة', sweep: 'كنس سيولة', rsi: 'RSI تشبع', news: 'خبر قوي بعد 15 دقيقة', sltp: 'SL/TP لصفقات السجل' } : { zone: 'Price in a buy/sell zone', sr: 'S/R break', sweep: 'Liquidity sweep', rsi: 'RSI extreme', news: 'High-impact news in 15 min', sltp: 'Journal SL/TP hit' };
    $('alertTypes').innerHTML = Object.keys(AT).map(function (k) { return '<span class="chip ' + (S.alerts[k] ? 'on' : '') + '" data-alert="' + k + '">' + AT[k] + '</span>'; }).join('');
    var opts = ASSETS.map(function (a) { return '<option value="' + a.s + '">' + label(a) + ' · ' + a.n + '</option>'; }).join('');
    $('jSym').innerHTML = opts; $('paSym').innerHTML = opts; $('jSym').value = cur.s; $('paSym').value = cur.s;
    $('calF').innerHTML = '<span class="chip ' + (S.calRel ? 'on' : '') + '" data-calf="rel">' + t('relevant') + '</span><span class="chip ' + (!S.calRel ? 'on' : '') + '" data-calf="all">' + t('allC') + '</span><span class="chip ' + (S.calHigh ? 'on' : '') + '" data-calf="high">' + t('highOnly') + '</span>';
    $('sLang').value = S.lang; $('sRef').value = String(S.refresh); $('sStyle').value = S.style; $('sRisk').value = S.risk; $('rPct').value = S.risk;
    selTab(ls('gv2-tab') || 'markets'); renderAll(); renderMarkets(); renderSessions(); renderPriceAlerts(); renderAlertLog();
  }
  function selTab(k) {
    document.querySelectorAll('.tab').forEach(function (x) { x.classList.toggle('on', x.id === 't-' + k); });
    document.querySelectorAll('[data-tab]').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-tab') === k); });
    $('priceCard').style.display = k === 'markets' ? 'none' : ''; ls('gv2-tab', k);
    if (k === 'chart' && chart) { setTimeout(drawOverlay, 50); } if (k === 'journal') { renderJournal(); }
  }

  /* ---------- markets dashboard ---------- */
  function renderSessions() { $('sessions').innerHTML = E.sessions(new Date()).map(function (s) { return '<div><b class="' + (s.open ? 'on' : 'off') + '">' + (s.open ? '● ' : '○ ') + s.name + '</b><span class="num mut">' + s.localTime + '</span></div>'; }).join(''); }
  function chg(q) { return q && q.prevClose && q.bid ? (((q.bid + q.ask) / 2) - q.prevClose) / q.prevClose * 100 : null; }
  function renderMarkets() {
    var qq = ($('mq').value || '').trim().toUpperCase();
    var list = ASSETS.filter(function (a) { return (S.cls === 'all' || (S.cls === 'fav' ? S.fav.indexOf(a.s) > -1 : a.cls === S.cls)) && (!qq || a.s.indexOf(qq) > -1 || a.n.toUpperCase().indexOf(qq) > -1 || ((qq === 'GOLD' || qq === 'ذهب') && a.s === 'XAUUSD')); });
    $('mlist').innerHTML = list.map(function (a) {
      var q = Q[a.s], c = chg(q), st = quoteStatus(q, a), mid = q && q.bid ? (q.bid + q.ask) / 2 : null;
      return '<div class="mrow" data-open="' + a.s + '"><button class="star ' + (S.fav.indexOf(a.s) > -1 ? 'on' : '') + '" data-fav="' + a.s + '">★</button>'
        + '<div class="nm"><b>' + label(a) + '</b><span><i class="dot2 ' + st + '"></i>' + a.n + ' · ' + (q ? q.provider || '' : '…') + '</span></div>'
        + '<div class="pr">' + fp(mid, a) + '<div class="mut" style="font-size:10.5px">' + (q && q.low ? fp(q.low, a) + ' – ' + fp(q.high, a) : '') + '</div></div>'
        + '<div class="ch ' + (c === null ? 'z' : c >= 0 ? 'u' : 'd') + '">' + (c === null ? '—' : (c >= 0 ? '+' : '') + c.toFixed(2) + '%') + '</div></div>';
    }).join('') || '<div class="empty">—</div>';
    $('mMeta').textContent = t('updated') + ': ' + tm(Date.now()) + ' · Exness (MetaApi) · Binance · ' + TZ;
    $('heat').innerHTML = ASSETS.filter(function (a) { return S.cls === 'all' || S.cls === 'fav' ? true : a.cls === S.cls; }).map(function (a) {
      var c = chg(Q[a.s]), k = c === null ? 0 : Math.max(-1, Math.min(1, c / 2)), bg = c === null ? '#1b2030' : k >= 0 ? 'rgba(22,199,132,' + (0.15 + k * 0.6) + ')' : 'rgba(240,67,90,' + (0.15 - k * 0.6) + ')';
      return '<div data-open="' + a.s + '" style="background:' + bg + '"><b>' + label(a) + '</b><span class="num">' + (c === null ? '—' : (c >= 0 ? '+' : '') + c.toFixed(2) + '%') + '</span></div>';
    }).join('');
  }
  function openPicker() { $('pick').classList.add('on'); $('pq').value = ''; renderPicker(); setTimeout(function () { $('pq').focus(); }, 50); }
  function renderPicker() {
    var qq = ($('pq').value || '').trim().toUpperCase();
    $('plist').innerHTML = ASSETS.filter(function (a) { return !qq || a.s.indexOf(qq) > -1 || a.n.toUpperCase().indexOf(qq) > -1; }).map(function (a) {
      var q = Q[a.s], c = chg(q); return '<div class="mrow" data-open="' + a.s + '"><span class="mut" style="font-size:11px">' + t('cls.' + a.cls) + '</span><div class="nm"><b>' + label(a) + '</b><span>' + a.n + '</span></div><div class="pr">' + fp(q && q.bid ? (q.bid + q.ask) / 2 : null, a) + '</div><div class="ch ' + (c === null ? 'z' : c >= 0 ? 'u' : 'd') + '">' + (c === null ? '—' : c.toFixed(2) + '%') + '</div></div>';
    }).join('');
  }
  function setAsset(s) {
    if (!BY[s]) { return; } $('pick').classList.remove('on');
    S.sym = s; cur = BY[s]; save(); snap = null; AN = {}; setups = {}; zonesNow = null; overallB = null; candles = {}; ctx = {};
    $('symT').textContent = label(cur); $('jSym').value = s; $('paSym').value = s; $('rEn').value = ''; $('rSl').value = ''; $('rTp').value = ''; $('rOut').innerHTML = '';
    ['px', 'chg', 'bid', 'ask', 'spr', 'op', 'hi', 'lo', 'ovb', 'atr'].forEach(function (k) { $(k).textContent = '—'; });
    $('setups').innerHTML = ''; $('zones').innerHTML = ''; $('mtfT').innerHTML = ''; $('liq').innerHTML = '';
    if ((ls('gv2-tab') || 'markets') === 'markets') { selTab('chart'); }
    pollSnap(); loadChart().then(refreshAnalysis); renderNews();
  }

  /* ---------- live price ---------- */
  function setStatus(cls, txt) { $('status').className = 'pill ' + cls; $('statusT').textContent = txt; }
  function pollSnap() {
    var a = cur;
    return getSnap(a).then(function (d) {
      if (a !== cur) { return; } if (!d.ok) { throw new Error(d.error); }
      snap = d; ctx.spec = d.spec; renderPrice();
      try { liveCandle(); checkAlerts(); } catch (err) { if (window.console) { console.warn(err); } }
    }).catch(function (e) { if (e.message !== 'pin') { setStatus('off', t('nodata')); } });
  }
  function renderPrice() {
    if (!snap) { return; }
    var mid = (snap.bid + snap.ask) / 2, ch = snap.prevClose ? mid - snap.prevClose : null, pc = ch !== null ? ch / snap.prevClose * 100 : null, st = quoteStatus(snap, cur);
    $('px').textContent = fp(mid); $('px').className = 'px ' + (ch >= 0 ? 'up' : 'dn');
    $('chg').innerHTML = ch === null ? '—' : '<span class="' + (ch >= 0 ? 'up' : 'dn') + '">' + (ch >= 0 ? '+' : '') + fp(ch) + ' (' + (pc >= 0 ? '+' : '') + f2(pc) + '%)</span>';
    $('bid').textContent = fp(snap.bid); $('ask').textContent = fp(snap.ask); $('spr').textContent = fp(snap.ask - snap.bid);
    $('op').textContent = fp(snap.open); $('hi').textContent = fp(snap.high); $('lo').textContent = fp(snap.low);
    $('prov').textContent = t('provider') + ': ' + snap.provider + ' · ' + (snap.symbol || cur.s);
    $('upd').textContent = t('updated') + ': ' + tm(Date.parse(snap.time)) + ' (' + TZ + ')';
    var ses = E.sessions(new Date()).filter(function (s) { return s.open; }).map(function (s) { return s.name; }).join(' + ');
    $('sess').textContent = ses || '—'; $('mkt').textContent = st === 'closed' ? t('closed') : st === 'nodata' ? t('nodata') : t('marketOpen');
    setStatus(st === 'live' ? 'live' : st === 'delayed' ? 'delay' : 'off', st === 'live' ? t('live') : st === 'delayed' ? t('delayed') + ' · ' + Math.round((Date.now() - Date.parse(snap.time)) / 1000) + 's' : st === 'closed' ? t('closed') : t('nodata'));
  }

  /* ---------- chart ---------- */
  function initChart() {
    chart = LightweightCharts.createChart($('chart'), {
      autoSize: true, layout: { background: { type: 'solid', color: '#0A0D14' }, textColor: '#9AA4B2', fontFamily: 'JetBrains Mono, monospace', fontSize: 11 },
      grid: { vertLines: { color: '#131926' }, horzLines: { color: '#131926' } }, crosshair: { mode: 0 },
      rightPriceScale: { borderColor: '#232834' }, timeScale: { borderColor: '#232834', timeVisible: true, secondsVisible: false, rightOffset: 8 },
      localization: { timeFormatter: function (s) { return tm(s * 1000, true); }, priceFormatter: function (p) { return fp(p); } }
    });
    cs = chart.addCandlestickSeries({ upColor: '#16C784', downColor: '#EA3943', borderUpColor: '#16C784', borderDownColor: '#EA3943', wickUpColor: '#16C784', wickDownColor: '#EA3943' });
    [['e20', '#D6AD55'], ['e50', '#5AA9FF'], ['e100', '#B07CFF'], ['e200', '#FF7A45'], ['bu', '#8792A8'], ['bl', '#8792A8']].forEach(function (x) { lines[x[0]] = chart.addLineSeries({ color: x[1], lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }); });
    chart.subscribeCrosshairMove(function (p) { legend(p && p.time); });
    chart.timeScale().subscribeVisibleLogicalRangeChange(function () { requestAnimationFrame(drawOverlay); });
    new ResizeObserver(function () { requestAnimationFrame(drawOverlay); }).observe($('chartBox'));
  }
  function bar(b) { return { time: b.t, open: b.o, high: b.h, low: b.l, close: b.c }; }
  function loadChart() {
    var g = ++loadGen; $('chartBox').classList.add('loading');
    return getCandles(cur, S.tf, S.tf === 'W1' ? 200 : 400).then(function (c) {
      if (g !== loadGen) { return; }
      cs.applyOptions({ priceFormat: { type: 'price', precision: cur.dp, minMove: Math.pow(10, -cur.dp) } });
      cs.setData(c.map(bar)); paintChartAnalysis(); chart.timeScale().scrollToRealTime(); $('chartBox').classList.remove('loading');
    }).catch(function () { $('chartBox').classList.remove('loading'); toast(t('nodata') + ': ' + label(cur) + ' ' + S.tf); });
  }
  function liveCandle() {
    var c = candles[cur.s + ':' + S.tf]; if (!c || !c.length || !snap || !cs) { return; }
    var mid = (snap.bid + snap.ask) / 2, b = c[c.length - 1]; b.c = mid; b.h = Math.max(b.h, mid); b.l = Math.min(b.l, mid); cs.update(bar(b)); legend(null);
  }
  function paintChartAnalysis() {
    var c = candles[cur.s + ':' + S.tf]; if (!c || c.length < 60) { return; }
    var a = AN[S.tf] = E.analyze(c, S.tf); if (!a) { return; }
    zonesNow = { buy: E.zones(a, 1, ctx), sell: E.zones(a, -1, ctx) };
    var cl = c.map(function (x) { return x.c; }), I = E.indicators, bb = I.bollinger(cl);
    [['e20', I.ema(cl, 20), 'ema'], ['e50', I.ema(cl, 50), 'ema'], ['e100', I.ema(cl, 100), 'ema'], ['e200', I.ema(cl, 200), 'ema'], ['bu', bb.up, 'bb'], ['bl', bb.lo, 'bb']].forEach(function (x) {
      lines[x[0]].setData(S.layers[x[2]] ? c.map(function (b, i) { return x[1][i] === null ? { time: b.t } : { time: b.t, value: x[1][i] }; }) : []);
    });
    plines.forEach(function (p) { cs.removePriceLine(p); }); plines = [];
    function pl(price, color, title, style) { if (price) { plines.push(cs.createPriceLine({ price: price, color: color, lineWidth: 1, lineStyle: style === undefined ? 2 : style, axisLabelVisible: true, title: title })); } }
    if (S.layers.pdh) { pl(ctx.pdh, '#9AA4B5', 'PDH'); pl(ctx.pdl, '#9AA4B5', 'PDL'); pl(ctx.pwh, '#C9A227', 'PWH'); pl(ctx.pwl, '#C9A227', 'PWL'); }
    if (S.layers.sr) { a.levels.support.slice(0, 2).forEach(function (l) { pl(l.p, '#16C78499', 'S' + l.strength, 1); }); a.levels.resistance.slice(0, 2).forEach(function (l) { pl(l.p, '#EA394399', 'R' + l.strength, 1); }); }
    var su = setups[S.style];
    if (S.layers.setup && su && su.direction) { pl(su.stopLoss, '#EA3943', 'SL', 0); su.tp.forEach(function (x, i) { pl(x, '#16C784', 'TP' + (i + 1), 0); }); }
    var mk = [];
    if (S.layers.struct) { a.structure.events.forEach(function (e) { mk.push({ time: e.t, position: e.dir > 0 ? 'aboveBar' : 'belowBar', color: e.type === 'CHoCH' ? '#D6AD55' : (e.dir > 0 ? '#16C784' : '#EA3943'), shape: e.dir > 0 ? 'arrowUp' : 'arrowDown', text: e.type }); }); }
    if (S.layers.liq) { a.sweeps.forEach(function (s) { mk.push({ time: s.t, position: s.dir > 0 ? 'belowBar' : 'aboveBar', color: '#B07CFF', shape: 'circle', text: 'Sweep' }); }); }
    mk.sort(function (x, y) { return x.time - y.time; }); cs.setMarkers(mk);
    legend(null); drawOverlay(); renderZones(); renderLiq();
  }
  function legend(time) {
    var c = candles[cur.s + ':' + S.tf]; if (!c || !c.length) { return; }
    var b = c[c.length - 1]; if (time) { for (var i = c.length - 1; i >= 0; i--) { if (c[i].t === time) { b = c[i]; break; } } }
    var a = AN[S.tf], cc = b.c >= b.o ? '#16C784' : '#EA3943';
    $('lg').innerHTML = label(cur) + ' · ' + S.tf + ' &nbsp;O ' + fp(b.o) + ' H ' + fp(b.h) + ' L ' + fp(b.l) + ' <span style="color:' + cc + '">C ' + fp(b.c) + '</span>'
      + (a && S.layers.ema ? '<br><span style="color:#D6AD55">EMA20 ' + fp(a.ema.e20) + '</span> <span style="color:#5AA9FF">50 ' + fp(a.ema.e50) + '</span> <span style="color:#B07CFF">100 ' + fp(a.ema.e100) + '</span> <span style="color:#FF7A45">200 ' + fp(a.ema.e200) + '</span>' : '');
  }
  function drawOverlay() {
    var cv = $('ov'), box = $('chartBox'), a = AN[S.tf]; if (!cv || !chart) { return; }
    var w = box.clientWidth, h = box.clientHeight, dpr = window.devicePixelRatio || 1; cv.width = w * dpr; cv.height = h * dpr; cv.style.width = w + 'px'; cv.style.height = h + 'px';
    var g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h); if (!a) { return; }
    var right = w - (chart.priceScale('right').width() || 60), ts = chart.timeScale();
    function y(p) { return cs.priceToCoordinate(p); }
    function x(tt) { var v = ts.timeToCoordinate(tt); return v === null ? 0 : v; }
    function rect(x0, top, bot, fill, stroke, lab) {
      var y0 = y(top), y1 = y(bot); if (y0 === null || y1 === null) { return; }
      x0 = Math.max(0, Math.min(x0, right)); g.fillStyle = fill; g.fillRect(x0, y0, right - x0, Math.max(1, y1 - y0));
      if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1; g.strokeRect(x0 + 0.5, y0 + 0.5, right - x0 - 1, Math.max(1, y1 - y0) - 1); }
      if (lab) { g.fillStyle = stroke || '#ccc'; g.font = '600 10px JetBrains Mono, monospace'; g.fillText(lab, x0 + 4, y0 + 11); }
    }
    g.save(); g.beginPath(); g.rect(0, 0, right, h); g.clip();
    if (S.layers.zones && zonesNow) {
      zonesNow.buy.forEach(function (z, i) { rect(right - 140, z.top, z.bot, 'rgba(22,199,132,.13)', 'rgba(22,199,132,.6)', 'BUY ' + (i + 1)); });
      zonesNow.sell.forEach(function (z, i) { rect(right - 140, z.top, z.bot, 'rgba(234,57,67,.13)', 'rgba(234,57,67,.6)', 'SELL ' + (i + 1)); });
    }
    if (S.layers.ob) { a.orderBlocks.forEach(function (o) { rect(x(o.t), o.top, o.bot, o.dir > 0 ? 'rgba(90,169,255,.12)' : 'rgba(255,122,69,.12)', o.dir > 0 ? 'rgba(90,169,255,.55)' : 'rgba(255,122,69,.55)', o.dir > 0 ? '+OB' : '-OB'); }); }
    if (S.layers.fvg) { a.fvg.forEach(function (f) { rect(x(f.t), f.top, f.bot, 'rgba(214,173,85,.10)', null, 'FVG'); }); }
    if (S.layers.sd) { a.supplyDemand.forEach(function (z) { rect(x(z.t), z.top, z.bot, z.dir > 0 ? 'rgba(22,199,132,.08)' : 'rgba(234,57,67,.08)', z.dir > 0 ? 'rgba(22,199,132,.4)' : 'rgba(234,57,67,.4)', z.kind); }); }
    if (S.layers.liq) {
      g.setLineDash([2, 3]); a.equal.forEach(function (q) {
        var yy = y(q.p); if (yy === null) { return; } g.strokeStyle = q.kind === 'EQH' ? '#EA3943' : '#16C784'; g.beginPath(); g.moveTo(x(q.a.t), yy); g.lineTo(right, yy); g.stroke();
        g.fillStyle = g.strokeStyle; g.font = '600 10px JetBrains Mono, monospace'; g.fillText(q.kind === 'EQH' ? 'BSL (EQH)' : 'SSL (EQL)', right - 70, yy - 3);
      }); g.setLineDash([]);
    }
    var su = setups[S.style]; if (S.layers.setup && su && su.direction) { rect(right - 140, su.entryHigh, su.entryLow, 'rgba(214,173,85,.16)', '#D6AD55', su.direction + ' entry'); }
    g.restore();
  }

  /* ---------- analysis ---------- */
  function relevantEvents() {
    if (!cal || !cal.ok) { return []; }
    return cal.events.filter(function (e) { return cur.cur.indexOf(e.country) > -1 || e.country === 'All'; })
      .map(function (e) { return { title: e.country + ' ' + e.title, importance: e.impact === 'High' ? 3 : 2, at: Date.parse(e.date) / 1000 }; });
  }
  function refreshAnalysis() {
    var a = cur, need = MTF.slice(); if (!candles[a.s + ':W1'] || Date.now() - (ctx.wAt || 0) > 1800e3) { need.push('W1'); }
    return Promise.all(need.map(function (tf) { return getCandles(a, tf, tf === 'W1' ? 60 : 300).catch(function () { return null; }); })).then(function () {
      if (a !== cur) { return; }
      var now = Date.now() / 1000, open = quoteStatus(snap || Q[a.s], a) !== 'closed', quality = {};
      MTF.forEach(function (tf) { var c = candles[a.s + ':' + tf]; AN[tf] = c ? E.analyze(c, tf) : null; quality[tf] = c ? E.dataQuality(c, tf, now, 200, open) : null; });
      var d = candles[a.s + ':D1'], wk = candles[a.s + ':W1'], spec = ctx.spec, wAt = ctx.wAt;
      ctx = { spec: spec, wAt: wAt, symbol: a.s, provider: a.src === 'bn' ? 'Binance' : 'Exness via MetaApi', nowSec: now, quality: quality, events: relevantEvents(), eventWindowMin: 30 };
      if (d && d.length > 2) { ctx.pdh = d[d.length - 2].h; ctx.pdl = d[d.length - 2].l; }
      if (wk && wk.length > 2) { ctx.pwh = wk[wk.length - 2].h; ctx.pwl = wk[wk.length - 2].l; ctx.wAt = Date.now(); }
      overallB = E.multiTimeframe(AN);
      STYLES.forEach(function (s) { setups[s] = E.generateSetup(s, AN, ctx); });
      if (candles[a.s + ':' + S.tf]) { paintChartAnalysis(); }
      renderAll(); checkAlerts();
    });
  }
  function stCls(s) { return /BUY/.test(s) ? 'BUY' : /SELL/.test(s) ? 'SELL' : 'NEUTRAL'; }
  function stTxt(s) { return String(s || '').replace('_', ' '); }
  function renderAll() {
    if (overallB) {
      $('ovTag').className = 'tag ' + stCls(overallB.status); $('ovTag').textContent = stTxt(overallB.status); $('ovS').textContent = overallB.score; $('ovI').style.left = (50 + overallB.score / 2) + '%';
      $('ovb').innerHTML = '<span class="' + (stCls(overallB.status) === 'BUY' ? 'up' : stCls(overallB.status) === 'SELL' ? 'dn' : 'mut') + '">' + stTxt(overallB.status) + ' (' + overallB.score + ')</span>';
    }
    if (AN.M15) { $('atr').textContent = fp(AN.M15.atr); }
    $('rSym').textContent = label(cur);
    renderSetups(); renderZones(); renderMtf(); renderLiq(); renderNews();
  }
  function renderSetups() {
    $('setups').innerHTML = STYLES.map(function (s) {
      var x = setups[s]; if (!x) { return '<div class="su"><h4>' + t('styles.' + s) + '</h4><div class="empty">' + t('loading') + '</div></div>'; }
      var head = '<h4><span>' + t('styles.' + s) + '</span>' + (x.direction ? '<span class="tag ' + x.direction + '" style="font-size:13px;padding:2px 10px">' + x.direction + '</span>' : '<span class="tag NEUTRAL" style="font-size:12px;padding:2px 8px">NO TRADE</span>') + '</h4>';
      if (!x.direction) { return '<div class="su">' + head + '<div class="notrade">' + t('noTrade') + '</div>' + x.reasons.map(function (r) { return '<div class="ck no">' + esc(r) + '</div>'; }).join('') + '<div class="mut" style="font-size:11px;margin-top:6px">' + tm(Date.parse(x.computedAt), true) + '</div></div>'; }
      var comp = x.components.map(function (c) { return '<div class="ck ' + (c.value ? 'ok' : 'no') + '">' + esc(c.label) + ': ' + esc(c.detail) + ' <span class="mut">(' + c.contribution + '/' + c.weight + ')</span></div>'; }).join('');
      return '<div class="su ' + x.direction + '">' + head
        + '<div class="lv"><div>' + t('entryZone') + '<b>' + fp(x.entryLow) + ' – ' + fp(x.entryHigh) + '</b></div><div>' + t('sl') + '<b class="dn">' + fp(x.stopLoss) + '</b></div>'
        + x.tp.map(function (p, i) { return '<div>TP' + (i + 1) + ' <span class="mut">(' + fx(x.rr[i], 1) + 'R)</span><b class="up">' + fp(p) + '</b></div>'; }).join('')
        + '<div>' + t('confidence') + '<b>' + x.score + '/100</b></div><div>' + t('confirmTf') + '<b>' + x.entryTf + ' → ' + x.confirmTf + '</b></div>'
        + '<div>' + t('validUntil') + '<b style="font-size:11.5px">' + tm(Date.parse(x.validUntil), true) + '</b></div><div>' + t('source') + '<b style="font-size:11px">' + esc(x.provider) + '</b></div></div>'
        + '<div style="font-size:12.5px"><b>' + t('explanation') + ':</b> ' + esc(x.explanation) + '</div>'
        + '<div class="mut" style="font-size:12px;margin-top:4px"><b>' + t('confirmation') + ':</b> ' + esc(x.confirmation) + '</div>'
        + '<div class="mut" style="font-size:12px;margin:4px 0"><b>' + t('invalidation') + ':</b> ' + esc(x.invalidation.join(' · ')) + '</div>'
        + '<details><summary class="mut" style="cursor:pointer;font-size:12px">' + t('confirmed') + ' / ' + t('scenario') + '</summary>' + comp + '</details>'
        + '<div class="mut" style="font-size:11px;margin-top:4px">' + tm(Date.parse(x.computedAt), true) + '</div>'
        + '<button class="btn2" style="margin-top:8px" data-savej="' + s + '">' + t('saveJ') + '</button></div>';
    }).join('');
  }
  function renderZones() {
    if (!zonesNow || !AN[S.tf]) { return; } $('zTf').textContent = label(cur) + ' · ' + S.tf;
    function list(z, sell) { return z.length ? z.map(function (x, i) { return '<div class="zn ' + (sell ? 's' : '') + '"><span>' + (sell ? 'SELL ' : 'BUY ') + (i + 1) + ' · ' + n(x.bot) + ' – ' + n(x.top) + '</span><span class="mut">' + esc(x.src.join(' + ')) + '</span></div>'; }).join('') : '<div class="empty">' + t('none') + '</div>'; }
    var a = AN[S.tf], bi = zonesNow.buy.length ? zonesNow.buy[zonesNow.buy.length - 1].bot - a.atr * 0.5 : null, si = zonesNow.sell.length ? zonesNow.sell[zonesNow.sell.length - 1].top + a.atr * 0.5 : null;
    $('zones').innerHTML = '<div><b class="up">' + t('buyZones') + '</b>' + list(zonesNow.buy) + '<div class="mut" style="font-size:12px;margin-top:4px">Invalidation: ' + n(bi) + '</div></div>'
      + '<div><b class="dn">' + t('sellZones') + '</b>' + list(zonesNow.sell, 1) + '<div class="mut" style="font-size:12px;margin-top:4px">Invalidation: ' + n(si) + '</div></div>';
  }
  function renderMtf() {
    var rows = MTF.map(function (k) {
      var a = AN[k], q = ctx.quality && ctx.quality[k]; if (!a) { return '<tr><td>' + k + '</td><td colspan="8" class="mut">' + (q ? esc(q.issues.join('; ')) : '…') + '</td></tr>'; }
      var c = stCls(a.status) === 'BUY' ? 'up' : stCls(a.status) === 'SELL' ? 'dn' : 'mut';
      return '<tr><td><b>' + k + '</b></td><td class="' + (a.structure.trend === 'up' ? 'up' : a.structure.trend === 'down' ? 'dn' : 'mut') + '">' + a.structure.trend + '</td><td class="num">' + esc(a.structure.label) + (a.structure.last ? ' · ' + a.structure.last.type : '') + '</td>'
        + '<td>' + fx(a.rsi, 1) + '</td><td>' + (a.components[1].value > 0 ? '<span class="up">bull</span>' : a.components[1].value < 0 ? '<span class="dn">bear</span>' : 'mixed') + '</td><td>' + (a.macd.hist > 0 ? '<span class="up">+</span>' : '<span class="dn">−</span>') + ' ADX ' + fx(a.adx.adx, 0) + '</td>'
        + '<td>' + n(a.levels.support[0] && a.levels.support[0].p) + ' / ' + n(a.levels.resistance[0] && a.levels.resistance[0].p) + '</td><td class="' + c + '"><b>' + stTxt(a.status) + '</b> <span class="num">(' + a.score + ')</span></td>'
        + '<td class="' + (q && q.ok ? 'up' : 'dn') + '">' + (q ? (q.ok ? '✔' : '⚠ ' + esc(q.issues[0] || '')) : '') + '</td></tr>';
    }).join('');
    $('mtfT').innerHTML = '<tr><th>TF</th><th>' + t('trend') + '</th><th>' + t('structure') + '</th><th>' + t('rsi') + '</th><th>' + t('ema') + '</th><th>' + t('momentum') + '</th><th>' + t('sr') + '</th><th>' + t('biasC') + '</th><th>' + t('quality') + '</th></tr>' + rows
      + (overallB ? '<tr><td colspan="7"><b>' + t('overall') + '</b> <span class="mut">(' + overallB.used.join(', ') + ')</span></td><td class="' + (stCls(overallB.status) === 'BUY' ? 'up' : stCls(overallB.status) === 'SELL' ? 'dn' : 'mut') + '"><b>' + stTxt(overallB.status) + '</b> <span class="num">(' + overallB.score + ')</span></td><td></td></tr>' : '');
  }
  function renderLiq() {
    var a = AN[S.tf]; if (!a) { return; } $('liqTf').textContent = label(cur) + ' · ' + S.tf;
    var price = a.price, sw = a.structure.swings;
    var above = sw.hi.filter(function (s) { return s.p > price; }).slice(-4).reverse(), below = sw.lo.filter(function (s) { return s.p < price; }).slice(-4).reverse();
    function li(arr) { return arr.length ? arr.map(function (s) { return n(s.p) + ' <span class="mut">(' + tm(s.t * 1000, true) + ')</span>'; }).join('<br>') : '<span class="mut">—</span>'; }
    $('liq').innerHTML = '<div class="zones"><div><b class="dn">' + t('above') + '</b><div style="margin-top:6px">' + li(above) + '</div></div><div><b class="up">' + t('below') + '</b><div style="margin-top:6px">' + li(below) + '</div></div></div>'
      + '<h4 style="margin:14px 0 6px">' + t('eqhl') + '</h4>' + (a.equal.length ? a.equal.map(function (q) { return '<div class="zn ' + (q.kind === 'EQH' ? 's' : '') + '"><span>' + q.kind + ' · ' + n(q.p) + '</span><span class="mut">' + (q.kind === 'EQH' ? 'buy-side' : 'sell-side') + '</span></div>'; }).join('') : '<div class="empty">—</div>')
      + '<h4 style="margin:14px 0 6px">' + t('sweeps') + '</h4>' + (a.sweeps.length ? a.sweeps.map(function (s) { return '<div class="zn ' + (s.dir < 0 ? 's' : '') + '"><span>' + s.side + ' sweep · ' + n(s.level) + '</span><span class="mut">' + tm(s.t * 1000, true) + '</span></div>'; }).join('') : '<div class="empty">—</div>')
      + (a.premiumDiscount ? '<h4 style="margin:14px 0 6px">Premium / Discount</h4><div>' + n(a.premiumDiscount.lo) + ' — EQ ' + n(a.premiumDiscount.eq) + ' — ' + n(a.premiumDiscount.hi) + ' · <b class="gold">' + a.premiumDiscount.zone + '</b></div>' : '');
  }

  /* ---------- news ---------- */
  var RULES = [
    [/CPI|PCE|PPI|Inflation/i, 'Higher than forecast → hawkish central bank, stronger currency.', 'أعلى من المتوقع → بنك مركزي متشدد وعملة أقوى.'],
    [/Non-Farm|NFP|Employment Change|ADP|JOLTS|Payroll/i, 'Stronger jobs → stronger currency.', 'وظائف أقوى → عملة أقوى.'],
    [/Unemployment|Jobless Claims|Claimant/i, 'Higher unemployment → weaker currency.', 'بطالة أعلى → عملة أضعف.'],
    [/FOMC|Federal Funds|Rate Decision|Cash Rate|Bank Rate|Refinancing|Policy Rate|Powell|Lagarde|Bailey|Ueda|Monetary Policy/i, 'Hawkish → stronger currency, pressure on gold and indices. Dovish → the opposite.', 'نبرة متشددة → عملة أقوى وضغط على الذهب والمؤشرات. لينة → العكس.'],
    [/ISM|PMI|GDP|Retail Sales|Durable|Industrial/i, 'Stronger data → stronger currency and yields.', 'بيانات أقوى → عملة وعوائد أعلى.']
  ];
  function impactText(e) {
    var r = null; RULES.forEach(function (x) { if (!r && x[0].test(e.title)) { r = x; } });
    var base = r ? (S.lang === 'ar' ? r[2] : r[1]) : (S.lang === 'ar' ? 'تأثير غير مباشر.' : 'Indirect.');
    if (cur.s === 'XAUUSD' && e.country === 'USD') { base += S.lang === 'ar' ? ' للذهب: دولار أقوى = سلبي.' : ' For gold: stronger USD = bearish.'; }
    return base;
  }
  function loadNews() {
    api({ gold: 'calendar' }).then(function (d) { cal = d; renderNews(); }).catch(function () { cal = { ok: false, error: 'calendar connection failed' }; renderNews(); });
    api({ gold: 'macro' }).then(function (d) { macro = d; renderNews(); }).catch(function () {});
  }
  function renderNews() {
    if (macro && macro.ok) {
      var m = function (name, x, d) { if (!x) { return '<div class="kv"><span>' + name + '</span><b>—</b></div>'; } var ch = x.v - x.prev; return '<div class="kv"><span>' + name + '</span><b>' + fx(x.v, d) + ' <span class="' + (ch >= 0 ? 'up' : 'dn') + '">' + (ch >= 0 ? '+' : '') + fx(ch, d) + '</span></b></div>'; };
      $('macro').innerHTML = m('DXY', macro.dxy, 2) + m('US 10Y %', macro.us10y, 3);
      $('macroMeta').textContent = t('source') + ': ' + macro.provider + ' · ' + tm(macro.fetched, true);
    }
    if (!cal) { return; }
    if (!cal.ok) { $('cal').innerHTML = '<div class="warnbox">' + esc(cal.error || t('err')) + '</div>'; return; }
    var now = Date.now(), list = cal.events.filter(function (e) { return (!S.calRel || cur.cur.indexOf(e.country) > -1 || e.country === 'All') && (!S.calHigh || e.impact === 'High'); }).sort(function (x, y) { return Date.parse(x.date) - Date.parse(y.date); });
    $('cal').innerHTML = list.length ? list.map(function (e) {
      var at = Date.parse(e.date);
      return '<div class="ev" style="opacity:' + (at < now ? 0.55 : 1) + '"><div><span class="imp ' + e.impact + '">' + e.impact + '</span><div class="num" style="font-size:12px;margin-top:4px">' + tm(at, true) + '</div><b>' + e.country + '</b></div>'
        + '<div><b>' + esc(e.title) + '</b><div class="mut" style="font-size:12px">' + t('prev') + ': <span class="num">' + esc(e.previous || '—') + '</span> · ' + t('fc') + ': <span class="num">' + esc(e.forecast || '—') + '</span> · ' + t('act') + ': ' + (e.actual ? '<span class="num">' + esc(e.actual) + '</span>' : '—') + '</div>'
        + '<div style="font-size:12px;margin-top:3px">' + t('expect') + ': ' + esc(impactText(e)) + '</div></div></div>';
    }).join('') : '<div class="empty">—</div>';
    $('calMeta').textContent = t('source') + ': ' + cal.provider + ' · ' + tm(cal.fetched, true) + ' · ' + TZ + ' · ' + t('noAct');
  }

  /* ---------- risk ---------- */
  function quoteToUsd(c) {        // price of one unit of currency c in USD, from live quotes
    if (c === 'USD' || !c) { return 1; }
    var q = Q[c + 'USD'] || Q['USD' + c]; if (!q || !q.bid) { return NaN; }
    var mid = (q.bid + q.ask) / 2; return Q[c + 'USD'] ? mid : 1 / mid;
  }
  function calcRisk() {
    S.risk = +$('rPct').value || S.risk; save();
    var sp = ctx.spec || {}, qc = cur.src === 'bn' ? 'USD' : (sp.currency || (/^[A-Z]{6}$/.test(cur.s) ? cur.s.slice(3) : cur.cur[cur.cur.length - 1]));
    var r = E.positionSize({ balance: +$('rCap').value, accountCurrency: 'USD', riskPct: +$('rPct').value, entry: +$('rEn').value, stopLoss: +$('rSl').value,
      takeProfits: ($('rTp').value || '').split(/[ ,;]+/).map(Number).filter(function (x) { return x > 0; }), direction: $('rDir').value, leverage: S.lev, maxLeverageWarn: 50,
      spec: { contractSize: sp.contractSize || 1, tickSize: sp.tickSize || Math.pow(10, -cur.dp), minVolume: sp.minVolume || 0.01, volumeStep: sp.volumeStep || 0.01, maxVolume: sp.maxVolume, quoteCurrency: qc },
      quoteToAccount: quoteToUsd(qc) });
    if (r.error) { $('rOut').innerHTML = '<div class="warnbox">' + esc(r.error) + '</div>'; return; }
    $('rOut').innerHTML = '<div class="grid">'
      + '<div class="kv"><span>' + t('maxLoss') + '</span><b>$' + f2(r.maxRisk) + '</b></div><div class="kv"><span>' + t('posSize') + '</span><b>' + r.volume + ' lot</b></div>'
      + '<div class="kv"><span>' + t('potL') + '</span><b class="dn">$' + f2(r.lossAtStop) + ' · ' + fx(r.lossPctOfBalance, 1) + '%</b></div><div class="kv"><span>' + t('margin') + ' (' + r.leverage + 'x)</span><b>$' + f2(r.margin) + '</b></div>'
      + r.targets.map(function (x, i) { return '<div class="kv"><span>TP' + (i + 1) + ' ' + fp(x.tp) + '</span><b class="up">$' + f2(x.profit) + ' · ' + fx(x.rr, 2) + 'R</b></div>'; }).join('')
      + '<div class="kv"><span>Contract</span><b>' + (sp.contractSize || 1) + ' / lot · ' + qc + '</b></div></div>'
      + r.warnings.map(function (w) { return '<div class="warnbox">⚠️ ' + esc(w) + '</div>'; }).join('');
  }
  function useSetup() {
    var x = setups[S.style]; if (!x || !x.direction) { x = STYLES.map(function (s) { return setups[s]; }).filter(function (y) { return y && y.direction; })[0]; }
    if (!x) { toast(t('noTrade')); return; }
    $('rDir').value = x.direction; $('rEn').value = ((x.entryLow + x.entryHigh) / 2).toFixed(cur.dp); $('rSl').value = x.stopLoss.toFixed(cur.dp); $('rTp').value = x.tp.map(function (p) { return p.toFixed(cur.dp); }).join(', '); calcRisk();
  }

  /* ---------- journal (this browser) ---------- */
  function J() { return ls('gv-journal2') || []; }
  function jSave(l) { ls('gv-journal2', l); renderJournal(); }
  function shrink(file) {
    return new Promise(function (res) {
      if (!file) { res(null); return; } var img = new Image(), rd = new FileReader();
      rd.onload = function () { img.onload = function () { var s = Math.min(1, 640 / img.width), c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.6)); }; img.src = rd.result; };
      rd.readAsDataURL(file);
    });
  }
  function addTrade() {
    var a = BY[$('jSym').value], en = +$('jEn').value, ex = +$('jEx').value, lots = +$('jLots').value, dir = $('jDir').value, sl = +$('jSl').value;
    var csz = (a === cur && ctx.spec && ctx.spec.contractSize) || (a.cls === 'forex' ? 100000 : a.cls === 'metal' ? 100 : 1);
    if (!en) { toast(t('entry') + '?'); return; }
    var conv = a.cls === 'forex' ? quoteToUsd(a.s.slice(3)) : 1;
    var pnl = $('jPnl').value !== '' ? +$('jPnl').value : (ex && lots ? (ex - en) * (dir === 'BUY' ? 1 : -1) * lots * csz * conv : null);
    var R = sl ? Math.abs(en - sl) : null, r = R && ex ? (ex - en) * (dir === 'BUY' ? 1 : -1) / R : null;
    shrink($('jImg').files[0]).then(function (img) {
      var l = J(); l.unshift({ id: Date.now(), at: Date.now(), sym: a.s, style: $('jStyle').value, dir: dir, tf: $('jTf').value, lots: lots, lev: +$('jLev').value, entry: en, exit: ex || null, sl: sl || null, tp: +$('jTp').value || null, pnl: isFinite(pnl) ? pnl : null, r: r, note: $('jNote').value.replace(/<[^>]*>/g, ''), img: img, open: !ex });
      try { jSave(l); toast(t('saved')); } catch (e) { toast(t('err')); }
      ['jEn', 'jEx', 'jSl', 'jTp', 'jPnl', 'jNote', 'jImg'].forEach(function (k) { $(k).value = ''; });
    });
  }
  function saveSetupToJournal(s) {
    var x = setups[s]; if (!x || !x.direction) { return; }
    var l = J(); l.unshift({ id: Date.now(), at: Date.now(), sym: cur.s, style: s, dir: x.direction, tf: x.entryTf, entry: +((x.entryLow + x.entryHigh) / 2).toFixed(cur.dp), exit: null, sl: +x.stopLoss.toFixed(cur.dp), tp: +x.tp[0].toFixed(cur.dp), pnl: null, r: null, note: 'Paper setup ' + x.score + '/100 · ' + x.provider, open: true });
    jSave(l); toast(t('saved'));
  }
  function renderJournal() {
    var l = J(), closed = l.filter(function (x) { return x.pnl !== null && x.pnl !== undefined; }), w = closed.filter(function (x) { return x.pnl > 0; });
    var net = closed.reduce(function (a, x) { return a + x.pnl; }, 0), gp = w.reduce(function (a, x) { return a + x.pnl; }, 0), gl = -closed.filter(function (x) { return x.pnl <= 0; }).reduce(function (a, x) { return a + x.pnl; }, 0);
    var eq = 0, pk = 0, dd = 0; closed.slice().reverse().forEach(function (x) { eq += x.pnl; pk = Math.max(pk, eq); dd = Math.max(dd, pk - eq); });
    var rs = closed.filter(function (x) { return x.r !== null && x.r !== undefined; });
    $('jStats').innerHTML = [[t('total'), l.length], [t('wins'), w.length], [t('losses'), closed.length - w.length], [t('winrate'), closed.length ? fx(w.length / closed.length * 100, 1) + '%' : '—'],
      [t('net'), '<span class="' + (net >= 0 ? 'up' : 'dn') + '">$' + f2(net) + '</span>'], [t('pf'), gl ? fx(gp / gl, 2) : '—'], [t('mdd'), '$' + f2(dd)], [t('avgRR'), rs.length ? fx(rs.reduce(function (a, x) { return a + x.r; }, 0) / rs.length, 2) + 'R' : '—']]
      .map(function (k) { return '<div class="kv"><span>' + k[0] + '</span><b>' + k[1] + '</b></div>'; }).join('');
    function by(key, name) { var g = {}; closed.forEach(function (x) { var k = x[key]; g[k] = g[k] || { n: 0, w: 0, p: 0 }; g[k].n++; if (x.pnl > 0) { g[k].w++; } g[k].p += x.pnl; }); return Object.keys(g).map(function (k) { return '<tr><td>' + name + ': ' + esc(k) + '</td><td>' + g[k].n + '</td><td>' + fx(g[k].w / g[k].n * 100, 0) + '%</td><td class="' + (g[k].p >= 0 ? 'up' : 'dn') + '">$' + f2(g[k].p) + '</td></tr>'; }).join(''); }
    $('jBy').innerHTML = '<tr><th>' + t('by') + '</th><th>' + t('total') + '</th><th>' + t('winrate') + '</th><th>' + t('net') + '</th></tr>' + by('sym', t('asset')) + by('tf', 'TF') + by('style', t('style'));
    $('jList').innerHTML = l.length ? l.map(function (x) {
      var a = BY[x.sym] || cur;
      return '<div class="ev"><div><span class="tag ' + x.dir + '" style="font-size:12px;padding:1px 8px">' + x.dir + '</span><div class="num mut" style="font-size:11px;margin-top:4px">' + tm(x.at, true) + '</div></div><div>'
        + '<b>' + label(a) + ' · ' + esc(x.style) + ' · ' + esc(x.tf) + '</b> · ' + t('entry') + ' ' + n(x.entry, a) + (x.sl ? ' · SL ' + n(x.sl, a) : '') + (x.tp ? ' · TP ' + n(x.tp, a) : '') + (x.exit ? ' · ' + t('exit') + ' ' + n(x.exit, a) : '')
        + (x.pnl !== null && x.pnl !== undefined ? ' · <b class="' + (x.pnl >= 0 ? 'up' : 'dn') + '">$' + f2(x.pnl) + '</b>' : ' · <span class="gold">open</span>') + (x.r !== null && x.r !== undefined ? ' (' + fx(x.r, 2) + 'R)' : '')
        + (x.note ? '<div class="mut" style="font-size:12px">' + esc(x.note) + '</div>' : '') + (x.img ? '<img src="' + x.img + '" style="max-width:100%;border-radius:8px;margin-top:6px">' : '')
        + '<div><button class="btn2" style="padding:3px 8px;font-size:12px;margin-top:4px" data-del="' + x.id + '">' + t('del') + '</button></div></div></div>';
    }).join('') : '<div class="empty">—</div>';
  }

  /* ---------- alerts ---------- */
  var fired = ls('gv-fired2') || {};
  function alertOnce(key, msg) {
    if (fired[key]) { return; } fired[key] = Date.now(); var keys = Object.keys(fired); if (keys.length > 300) { keys.sort(function (a, b) { return fired[a] - fired[b]; }).slice(0, 150).forEach(function (k) { delete fired[k]; }); } ls('gv-fired2', fired);
    toast('🔔 ' + msg); var log = ls('gv-alog2') || []; log.unshift({ t: Date.now(), m: msg }); ls('gv-alog2', log.slice(0, 60)); renderAlertLog();
    try { if (window.Notification && Notification.permission === 'granted') { new Notification('GOLD VISION PRO', { body: msg }); } } catch (e) { /* */ }
  }
  function renderAlertLog() { var log = ls('gv-alog2') || []; $('aLog').innerHTML = log.length ? log.map(function (l) { return '<div class="ev"><div class="num mut" style="font-size:11px">' + tm(l.t, true) + '</div><div>' + esc(l.m) + '</div></div>'; }).join('') : '<div class="empty">—</div>'; }
  function PA() { return ls('gv-palerts') || []; }
  function renderPriceAlerts() { var l = PA(); $('paList').innerHTML = l.length ? l.map(function (x) { var a = BY[x.s]; return '<div class="zn ' + (x.c === 'below' ? 's' : '') + '"><span>' + label(a) + ' ' + (x.c === 'above' ? '≥ ' : '≤ ') + n(x.p, a) + (x.done ? ' ✔' : '') + '</span><button class="btn2" style="padding:2px 8px;font-size:12px" data-pdel="' + x.id + '">' + t('del') + '</button></div>'; }).join('') : '<div class="empty">—</div>'; }
  function checkPriceAlerts() {
    var l = PA(), ch = false;
    l.forEach(function (x) { var q = Q[x.s]; if (x.done || !q || !q.bid) { return; } var m = (q.bid + q.ask) / 2; if (x.c === 'above' ? m >= x.p : m <= x.p) { x.done = true; ch = true; alertOnce('pa' + x.id, label(BY[x.s]) + ' ' + (x.c === 'above' ? '≥ ' : '≤ ') + fp(x.p, BY[x.s]) + ' (' + fp(m, BY[x.s]) + ')'); } });
    if (ch) { ls('gv-palerts', l); renderPriceAlerts(); }
  }
  function checkAlerts() {
    if (!snap) { return; } var p = (snap.bid + snap.ask) / 2, day = new Date().toISOString().slice(0, 10), a = AN.M15, nm = label(cur);
    if (a && S.alerts.zone) {
      E.zones(a, 1, ctx).forEach(function (z, i) { if (p <= z.top && p >= z.bot) { alertOnce('zb' + cur.s + day + i + Math.round(z.top * 100), nm + ' in BUY zone ' + (i + 1) + ' (' + fp(z.bot) + '–' + fp(z.top) + ')'); } });
      E.zones(a, -1, ctx).forEach(function (z, i) { if (p <= z.top && p >= z.bot) { alertOnce('zs' + cur.s + day + i + Math.round(z.top * 100), nm + ' in SELL zone ' + (i + 1) + ' (' + fp(z.bot) + '–' + fp(z.top) + ')'); } });
    }
    if (a && S.alerts.sr) { var s1 = a.levels.support[0], r1 = a.levels.resistance[0]; if (s1 && p < s1.p - a.atr * 0.2) { alertOnce('sb' + cur.s + Math.round(s1.p * 100), nm + ': support ' + fp(s1.p) + ' broken (M15)'); } if (r1 && p > r1.p + a.atr * 0.2) { alertOnce('rb' + cur.s + Math.round(r1.p * 100), nm + ': resistance ' + fp(r1.p) + ' broken (M15)'); } }
    if (a && S.alerts.sweep) { a.sweeps.forEach(function (s) { alertOnce('sw' + cur.s + s.t + s.dir, nm + ': ' + s.side + ' liquidity sweep at ' + fp(s.level) + ' (M15)'); }); }
    if (a && S.alerts.rsi) { var hk = day + new Date().getUTCHours(); if (a.rsi > 70) { alertOnce('ro' + cur.s + hk, nm + ': RSI M15 overbought ' + fx(a.rsi, 1)); } if (a.rsi < 30) { alertOnce('rs' + cur.s + hk, nm + ': RSI M15 oversold ' + fx(a.rsi, 1)); } }
    if (S.alerts.news && cal && cal.ok) { cal.events.forEach(function (e) { var dt = Date.parse(e.date) - Date.now(); if (e.impact === 'High' && dt > 0 && dt < 15 * 60e3) { alertOnce('nw' + e.date + e.title, e.country + ' ' + e.title + ' in ' + Math.round(dt / 60e3) + ' min'); } }); }
    if (S.alerts.sltp) { J().forEach(function (x) { if (!x.open || x.sym !== cur.s) { return; } var b = x.dir === 'BUY'; if (x.sl && (b ? p <= x.sl : p >= x.sl)) { alertOnce('sl' + x.id, nm + ' journal ' + x.dir + ': stop ' + fp(x.sl) + ' reached'); } if (x.tp && (b ? p >= x.tp : p <= x.tp)) { alertOnce('tp' + x.id, nm + ' journal ' + x.dir + ': target ' + fp(x.tp) + ' reached'); } }); }
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-fav],[data-tab],[data-tf],[data-layer],[data-lev],[data-alert],[data-savej],[data-del],[data-cls],[data-open],[data-calf],[data-pdel]');
    if (!el) { if (e.target.id === 'pick') { $('pick').classList.remove('on'); } return; }
    var v;
    if ((v = el.getAttribute('data-fav'))) { e.stopPropagation(); var i = S.fav.indexOf(v); if (i > -1) { S.fav.splice(i, 1); } else { S.fav.push(v); } save(); renderMarkets(); }
    else if ((v = el.getAttribute('data-tab'))) { selTab(v); }
    else if ((v = el.getAttribute('data-open'))) { setAsset(v); }
    else if ((v = el.getAttribute('data-cls'))) { S.cls = v; save(); document.querySelectorAll('[data-cls]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-cls') === v); }); renderMarkets(); }
    else if ((v = el.getAttribute('data-tf'))) { S.tf = v; save(); document.querySelectorAll('[data-tf]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tf') === v); }); loadChart(); }
    else if ((v = el.getAttribute('data-layer'))) { S.layers[v] = !S.layers[v]; save(); el.classList.toggle('on', S.layers[v]); paintChartAnalysis(); }
    else if ((v = el.getAttribute('data-lev'))) { S.lev = +v; save(); document.querySelectorAll('[data-lev]').forEach(function (b) { b.classList.toggle('on', +b.getAttribute('data-lev') === S.lev); }); calcRisk(); }
    else if ((v = el.getAttribute('data-alert'))) { S.alerts[v] = !S.alerts[v]; save(); el.classList.toggle('on', S.alerts[v]); }
    else if ((v = el.getAttribute('data-calf'))) { if (v === 'high') { S.calHigh = !S.calHigh; } else { S.calRel = v === 'rel'; } save(); paintTexts(); }
    else if ((v = el.getAttribute('data-savej'))) { saveSetupToJournal(v); }
    else if ((v = el.getAttribute('data-del'))) { jSave(J().filter(function (x) { return String(x.id) !== v; })); }
    else if ((v = el.getAttribute('data-pdel'))) { ls('gv-palerts', PA().filter(function (x) { return String(x.id) !== v; })); renderPriceAlerts(); }
  });
  $('symBtn').onclick = openPicker; $('pq').oninput = renderPicker; $('mq').oninput = renderMarkets;
  $('lang').onclick = function () { S.lang = S.lang === 'ar' ? 'en' : 'ar'; save(); paintTexts(); };
  $('rCalc').onclick = calcRisk; $('rUse').onclick = useSetup; $('jAdd').onclick = addTrade;
  $('paAdd').onclick = function () { var p = +$('paPx').value; if (!(p > 0)) { return; } var l = PA(); l.push({ id: Date.now(), s: $('paSym').value, c: $('paCond').value, p: p }); ls('gv-palerts', l); $('paPx').value = ''; renderPriceAlerts(); toast(t('saved')); };
  $('jExp').onclick = function () { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(J(), null, 1)], { type: 'application/json' })); a.download = 'gold-vision-journal.json'; a.click(); };
  $('aPerm').onclick = function () { if (window.Notification) { Notification.requestPermission().then(function (p) { toast('Notifications: ' + p); }); } };
  $('sSave').onclick = function () { S.lang = $('sLang').value; S.refresh = +$('sRef').value; S.style = $('sStyle').value; S.risk = +$('sRisk').value || 1; save(); toast(t('saved')); start(); };
  $('sLock').onclick = lock;
  $('go').onclick = function () { var p = $('pin').value.trim(); if (p.length >= 4) { PIN = p; ls('gv-pin', p); start(); } };
  $('pin').onkeydown = function (e) { if (e.key === 'Enter') { $('go').click(); } };

  function lock() { PIN = null; try { localStorage.removeItem('gv-pin'); } catch (e) { /* */ } timers.forEach(clearInterval); timers = []; $('app').style.display = 'none'; $('login').style.display = 'block'; document.querySelectorAll('#login [data-t]').forEach(function (el) { el.textContent = t(el.getAttribute('data-t')); }); }
  function start() {
    if (!PIN) { lock(); return; }
    timers.forEach(clearInterval); timers = [];
    $('login').style.display = 'none'; $('app').style.display = 'block';
    if (!chart) { initChart(); }
    $('symT').textContent = label(cur); paintTexts();
    pollQuotes(); pollSnap().then(function () { if (snap && !$('rEn').value) { $('rEn').value = ((snap.bid + snap.ask) / 2).toFixed(cur.dp); } });
    loadNews(); loadChart().then(refreshAnalysis);
    timers.push(setInterval(pollSnap, Math.max(3, S.refresh) * 1000));
    timers.push(setInterval(pollQuotes, 30000));
    timers.push(setInterval(loadChart, 30000));
    timers.push(setInterval(refreshAnalysis, 60000));
    timers.push(setInterval(renderSessions, 60000));
    timers.push(setInterval(loadNews, 15 * 60000));
  }
  if (!window.LightweightCharts || !E) { document.body.innerHTML = '<p style="padding:20px;color:#fff">Libraries failed to load. Check your connection.</p>'; return; }
  if (PIN) { start(); } else { lock(); }
})();
