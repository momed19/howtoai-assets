/* GOLD VISION PRO — terminal UI. Data: Exness XAU/USD through the owner's Apps Script server (MetaApi), PIN protected.
 * Analysis and paper trading only: nothing here places orders. */
(function () {
  'use strict';
  var API = 'https://script.google.com/macros/s/AKfycbwbitC3KQyAzOvTPHX-9JBskxUJ8B-EwpvCb8e4HxJ-nreNYN1LlUZydehGReA_eHDX/exec';
  var TZ = 'Africa/Casablanca', G = window.GV;
  var TFS = ['1m', '5m', '15m', '30m', '1h', '4h', '1d', '1w'], MTF = ['5m', '15m', '30m', '1h', '4h', '1d'], STYLES = ['scalp', 'intraday', 'swing'];
  var TFL = { '1m': 'M1', '5m': 'M5', '15m': 'M15', '30m': 'M30', '1h': 'H1', '4h': 'H4', '1d': 'D1', '1w': 'W1' };

  /* ---------- texts ---------- */
  var T = {
    ar: { loginTxt: 'أدخل الرمز السري (BOT_PIN) لفتح المنصة.', open: 'افتح', bid: 'Bid', ask: 'Ask', spread: 'الفارق', high: 'أعلى اليوم', low: 'أدنى اليوم', bias: 'الاتجاه العام', atr: 'ATR (M15)',
      live: 'مباشر', delayed: 'متأخر', closed: 'السوق مغلق', nodata: 'لا توجد بيانات', marketOpen: 'السوق مفتوح', updated: 'آخر تحديث', provider: 'المصدر',
      tabs: { chart: 'الشارت', setups: 'الصفقات', mtf: 'الفريمات', liq: 'السيولة', news: 'الأخبار', risk: 'المخاطرة', journal: 'السجل', alerts: 'التنبيهات', settings: 'الإعدادات' },
      layers: { ema: 'EMA', sr: 'دعم/مقاومة', zones: 'مناطق الشراء/البيع', ob: 'Order Blocks', fvg: 'FVG', liq: 'السيولة', pdh: 'PDH/PDL', pwh: 'PWH/PWL', setup: 'الصفقة', struct: 'BOS/CHoCH' },
      overall: 'الاتجاه العام (موزون على كل الفريمات)', overallHelp: 'الفريمات الكبيرة تحسب أكثر: D1 وH4 ×3، H1 ×2، M30 وM15 ×1.5، M5 ×1.',
      zones: 'مناطق الشراء والبيع', mtf: 'تحليل متعدد الفريمات', liq: 'تحليل السيولة',
      liqNote: 'هذه مناطق سيولة تقديرية من القمم والقيعان (Stops متوقعة)، وليست بيانات تصفية حقيقية من البورصة: الذهب الفوري لا يملك بيانات تصفية علنية.',
      macro: 'الدولار والعوائد', calendar: 'الأجندة الاقتصادية (الدولار الأمريكي)', riskCalc: 'حاسبة المخاطرة', capital: 'رأس المال ($)', riskPct: 'المخاطرة %', direction: 'الاتجاه', entry: 'الدخول', sl: 'وقف الخسارة', tp: 'جني الربح',
      leverage: 'الرافعة', calc: 'احسب', useSetup: 'استعمل صفقة اليوم', stats: 'الأداء', addTrade: 'إضافة صفقة', style: 'الأسلوب', tf: 'الفريم', lots: 'اللوت', exit: 'الخروج', pnl: 'الربح/الخسارة $', notes: 'ملاحظات', shot: 'صورة الشارت',
      save: 'حفظ', history: 'السجل', export: 'تصدير JSON', alerts: 'التنبيهات', enableNotif: 'تفعيل إشعارات المتصفح', settings: 'الإعدادات', language: 'اللغة', refresh: 'سرعة التحديث', defStyle: 'الأسلوب المفضل', timezone: 'المنطقة الزمنية', broker: 'الوسيط', lock: 'قفل',
      alertNote: 'التنبيهات تعمل والصفحة مفتوحة. مفاتيح الـ API محفوظة في السيرفر فقط ولا تظهر هنا.', keysNote: 'مفاتيح البيانات (MetaApi) محفوظة في خصائص السيرفر، لا في هذه الصفحة.',
      disclaimer: 'للتحليل والتداول الورقي فقط. لا توجد أوامر حقيقية. نسبة الثقة هي مجموع شروط فنية وليست احتمال ربح مُثبت. ليست نصيحة مالية.',
      noTrade: 'لا صفقة — انتظر التأكيد', entryZone: 'منطقة الدخول', tps: 'الأهداف', rr: 'العائد/المخاطرة', confidence: 'التوافق', confirmTf: 'فريم التأكيد', liqTarget: 'هدف السيولة', structureL: 'الهيكل', confirmation: 'شرط التأكيد', invalidation: 'يلغى إذا', reasons: 'الأسباب', saveJ: 'حفظ في السجل',
      styles: { scalp: 'سكالبينغ (M5 · M15)', intraday: 'يومي (M15 · H1)', swing: 'سوينغ (H4 · D1)' }, buyZones: 'مناطق الشراء', sellZones: 'مناطق البيع', invalid: 'الإلغاء', none: 'لا توجد منطقة واضحة',
      trend: 'الاتجاه', structure: 'الهيكل', rsi: 'RSI', ema: 'EMA', momentum: 'الزخم', sr: 'دعم / مقاومة', biasC: 'الإشارة',
      pools: 'تجمعات السيولة', eqhl: 'قمم/قيعان متساوية', sweeps: 'كنس السيولة (آخر 5 شموع)', fakes: 'احتمال كسر كاذب', above: 'فوق السعر (Buy-side)', below: 'تحت السعر (Sell-side)',
      prev: 'السابق', fc: 'المتوقع', act: 'الفعلي', expect: 'الأثر المتوقع على الذهب', src: 'المصدر', noAct: 'يُنشر عند صدور الخبر — راجع المصدر', today: 'اليوم',
      maxLoss: 'أقصى خسارة مقبولة', posSize: 'حجم الصفقة', potP: 'الربح المحتمل', potL: 'الخسارة المحتملة', margin: 'الهامش المطلوب', liqP: 'سعر تصفية تقريبي', ofCap: 'من رأس المال',
      total: 'الصفقات', wins: 'رابحة', losses: 'خاسرة', winrate: 'نسبة النجاح', net: 'الصافي', avgRR: 'متوسط R', byTf: 'حسب الفريم', byStyle: 'حسب الأسلوب', del: 'حذف', saved: 'تم الحفظ', wrongPin: 'رمز خاطئ', err: 'خطأ' },
    en: { loginTxt: 'Enter your PIN (BOT_PIN) to open the terminal.', open: 'Open', bid: 'Bid', ask: 'Ask', spread: 'Spread', high: 'Day high', low: 'Day low', bias: 'Overall bias', atr: 'ATR (M15)',
      live: 'LIVE', delayed: 'DATA DELAYED', closed: 'MARKET CLOSED', nodata: 'NO DATA', marketOpen: 'Market open', updated: 'Updated', provider: 'Provider',
      tabs: { chart: 'Chart', setups: 'Setups', mtf: 'Timeframes', liq: 'Liquidity', news: 'News', risk: 'Risk', journal: 'Journal', alerts: 'Alerts', settings: 'Settings' },
      layers: { ema: 'EMA', sr: 'S/R', zones: 'Buy/Sell zones', ob: 'Order blocks', fvg: 'FVG', liq: 'Liquidity', pdh: 'PDH/PDL', pwh: 'PWH/PWL', setup: 'Setup', struct: 'BOS/CHoCH' },
      overall: 'Overall bias (weighted across timeframes)', overallHelp: 'Higher timeframes weigh more: D1 and H4 ×3, H1 ×2, M30 and M15 ×1.5, M5 ×1.',
      zones: 'Buy and sell zones', mtf: 'Multi-timeframe analysis', liq: 'Liquidity analysis',
      liqNote: 'These are estimated liquidity zones from swing highs and lows (likely stops), not real exchange liquidation data: spot gold has no public liquidation feed.',
      macro: 'Dollar and yields', calendar: 'Economic calendar (USD)', riskCalc: 'Risk calculator', capital: 'Capital ($)', riskPct: 'Risk %', direction: 'Direction', entry: 'Entry', sl: 'Stop loss', tp: 'Take profit',
      leverage: 'Leverage', calc: 'Calculate', useSetup: 'Use current setup', stats: 'Performance', addTrade: 'Add a trade', style: 'Style', tf: 'Timeframe', lots: 'Lots', exit: 'Exit', pnl: 'P&L $', notes: 'Notes', shot: 'Chart screenshot',
      save: 'Save', history: 'History', export: 'Export JSON', alerts: 'Alerts', enableNotif: 'Enable browser notifications', settings: 'Settings', language: 'Language', refresh: 'Refresh rate', defStyle: 'Preferred style', timezone: 'Time zone', broker: 'Broker', lock: 'Lock',
      alertNote: 'Alerts run while this page is open. API keys stay on the server only.', keysNote: 'Data keys (MetaApi) are stored in the server properties, never in this page.',
      disclaimer: 'Analysis and paper trading only. No real orders. Confidence is a sum of technical conditions, not a proven win probability. Not financial advice.',
      noTrade: 'NO TRADE — WAIT FOR CONFIRMATION', entryZone: 'Entry zone', tps: 'Targets', rr: 'Risk/Reward', confidence: 'Confluence', confirmTf: 'Confirmation TF', liqTarget: 'Liquidity target', structureL: 'Structure', confirmation: 'Confirmation', invalidation: 'Invalid if', reasons: 'Reasons', saveJ: 'Save to journal',
      styles: { scalp: 'Scalping (M5 · M15)', intraday: 'Intraday (M15 · H1)', swing: 'Swing (H4 · D1)' }, buyZones: 'Buy zones', sellZones: 'Sell zones', invalid: 'Invalidation', none: 'No clear zone',
      trend: 'Trend', structure: 'Structure', rsi: 'RSI', ema: 'EMA', momentum: 'Momentum', sr: 'Support / Resistance', biasC: 'Bias',
      pools: 'Liquidity pools', eqhl: 'Equal highs / lows', sweeps: 'Liquidity sweeps (last 5 candles)', fakes: 'Possible false breakouts', above: 'Above price (buy-side)', below: 'Below price (sell-side)',
      prev: 'Previous', fc: 'Forecast', act: 'Actual', expect: 'Expected impact on gold', src: 'Source', noAct: 'Published at release — check the source', today: 'Today',
      maxLoss: 'Max acceptable loss', posSize: 'Position size', potP: 'Potential profit', potL: 'Potential loss', margin: 'Margin required', liqP: 'Approx. liquidation price', ofCap: 'of capital',
      total: 'Trades', wins: 'Wins', losses: 'Losses', winrate: 'Win rate', net: 'Net P&L', avgRR: 'Avg R', byTf: 'By timeframe', byStyle: 'By style', del: 'Delete', saved: 'Saved', wrongPin: 'Wrong PIN', err: 'Error' }
  };

  /* ---------- state ---------- */
  function ls(k, v) { try { if (v === undefined) { return JSON.parse(localStorage.getItem(k)); } localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  var S = Object.assign({ lang: 'ar', tf: '15m', refresh: 5, style: 'intraday', risk: 1, lev: 20,
    layers: { ema: true, sr: true, zones: true, ob: true, fvg: true, liq: true, pdh: true, pwh: false, setup: true, struct: true },
    alerts: { zone: true, sr: true, sweep: true, rsi: true, news: true, sltp: true } }, ls('gv-set') || {});
  var PIN = ls('gv-pin'), snap = null, candles = {}, A = {}, overallB = null, ctx = {}, setups = {}, zonesNow = null, cal = null, macro = null;
  var timers = [], chart, cs, emaS = {}, plines = [], lastSnapAt = 0;
  function t(k) { var p = k.split('.'), o = T[S.lang]; p.forEach(function (x) { o = o && o[x]; }); return o === undefined ? k : o; }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"]/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]; }); }
  function f2(x, d) { return x === null || x === undefined || isNaN(x) ? '—' : Number(x).toLocaleString('en-US', { minimumFractionDigits: d === undefined ? 2 : d, maximumFractionDigits: d === undefined ? 2 : d }); }
  function n(x, d) { return '<span class="num">' + f2(x, d) + '</span>'; }
  function tm(ms, withDate) { return new Intl.DateTimeFormat(S.lang === 'ar' ? 'ar-MA' : 'en-GB', Object.assign({ timeZone: TZ, hour: '2-digit', minute: '2-digit', second: withDate ? undefined : '2-digit' }, withDate ? { weekday: 'short', day: '2-digit', month: 'short' } : {})).format(new Date(ms)); }
  function toast(m) { var d = document.createElement('div'); d.textContent = m; $('toast').appendChild(d); setTimeout(function () { d.remove(); }, 5000); }
  function save() { ls('gv-set', S); }

  function api(body) {
    body.pin = PIN;
    if (window.GV_API) { return window.GV_API(body); }   // test harness only
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (d) { if (!d.ok && d.error === 'pin') { lock(); toast(t('wrongPin')); throw new Error('pin'); } return d; });
  }
  function getCandles(tf, nb) {
    return api({ gold: 'candles', tf: tf, n: nb || 300 }).then(function (d) {
      if (!d.ok) { throw new Error(d.error || 'candles'); }
      var c = d.c.map(function (x) { return { t: Math.floor(x[0] / 1000), o: x[1], h: x[2], l: x[3], c: x[4] }; });
      candles[tf] = c; return c;
    });
  }

  /* ---------- static UI text ---------- */
  function paintTexts() {
    document.documentElement.lang = S.lang; document.documentElement.dir = S.lang === 'ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-t]').forEach(function (el) { el.textContent = t(el.getAttribute('data-t')); });
    $('lang').textContent = S.lang === 'ar' ? 'EN' : 'ع';
    $('tabs').innerHTML = Object.keys(T.en.tabs).map(function (k) { return '<button data-tab="' + k + '">' + t('tabs.' + k) + '</button>'; }).join('');
    selTab(ls('gv-tab') || 'chart');
    $('tfs').innerHTML = TFS.map(function (k) { return '<button data-tf="' + k + '" class="' + (S.tf === k ? 'on' : '') + '">' + TFL[k] + '</button>'; }).join('');
    $('layers').innerHTML = Object.keys(S.layers).map(function (k) { return '<span class="chip ' + (S.layers[k] ? 'on' : '') + '" data-layer="' + k + '">' + t('layers.' + k) + '</span>'; }).join('');
    $('levs').innerHTML = [1, 5, 10, 20, 50, 96].map(function (x) { return '<span class="chip ' + (S.lev === x ? 'on' : '') + '" data-lev="' + x + '">' + x + 'x</span>'; }).join('');
    var AT = { zone: S.lang === 'ar' ? 'دخول منطقة شراء/بيع' : 'Price in a buy/sell zone', sr: S.lang === 'ar' ? 'كسر دعم/مقاومة' : 'Support/resistance break', sweep: S.lang === 'ar' ? 'كنس سيولة' : 'Liquidity sweep', rsi: S.lang === 'ar' ? 'RSI تشبع' : 'RSI overbought/oversold', news: S.lang === 'ar' ? 'خبر قوي بعد 15 دقيقة' : 'High-impact news in 15 min', sltp: S.lang === 'ar' ? 'وصول SL/TP لصفقات السجل' : 'Journal SL/TP hit' };
    $('alertTypes').innerHTML = Object.keys(AT).map(function (k) { return '<span class="chip ' + (S.alerts[k] ? 'on' : '') + '" data-alert="' + k + '">' + AT[k] + '</span>'; }).join('');
    $('sLang').value = S.lang; $('sRef').value = String(S.refresh); $('sStyle').value = S.style; $('sRisk').value = S.risk; $('rPct').value = S.risk;
    renderAll();
  }
  function selTab(k) {
    document.querySelectorAll('.tab').forEach(function (x) { x.classList.toggle('on', x.id === 't-' + k); });
    document.querySelectorAll('[data-tab]').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-tab') === k); });
    ls('gv-tab', k); if (k === 'chart' && chart) { setTimeout(drawOverlay, 50); }
    if (k === 'journal') { renderJournal(); }
  }

  /* ---------- live price ---------- */
  function pollSnap() {
    return api({ gold: 'snap' }).then(function (d) {
      if (!d.ok) { throw new Error(d.error); }
      snap = d; lastSnapAt = Date.now(); ctx.spec = d.spec; renderPrice();
      try { liveCandle(); checkAlerts(); } catch (err) { if (window.console) { console.warn(err); } }
    }).catch(function (e) { if (e.message !== 'pin') { setStatus('off', t('nodata')); } });
  }
  function setStatus(cls, txt) { $('status').className = 'pill ' + cls; $('statusT').textContent = txt; }
  function renderPrice() {
    if (!snap) { return; }
    var mid = (snap.bid + snap.ask) / 2, ch = snap.prevClose ? mid - snap.prevClose : null, pc = ch !== null ? ch / snap.prevClose * 100 : null;
    var age = (Date.now() - Date.parse(snap.time)) / 1000, ses = G.session(new Date());
    $('px').textContent = f2(mid); $('px').className = 'px ' + (ch >= 0 ? 'up' : 'dn');
    $('chg').innerHTML = ch === null ? '—' : '<span class="' + (ch >= 0 ? 'up' : 'dn') + '">' + (ch >= 0 ? '+' : '') + f2(ch) + ' (' + (pc >= 0 ? '+' : '') + f2(pc) + '%)</span>';
    $('bid').textContent = f2(snap.bid); $('ask').textContent = f2(snap.ask); $('spr').textContent = f2(snap.ask - snap.bid);
    $('op').textContent = f2(snap.open); $('hi').textContent = f2(snap.high); $('lo').textContent = f2(snap.low);
    $('prov').textContent = t('provider') + ': ' + snap.provider + ' · ' + snap.symbol;
    $('upd').textContent = t('updated') + ': ' + tm(Date.parse(snap.time)) + ' (' + TZ + ')';
    $('sess').textContent = ses.name; $('mkt').textContent = ses.open ? t('marketOpen') : t('closed');
    if (!ses.open) { setStatus('off', t('closed')); } else if (age < 30) { setStatus('live', t('live')); } else { setStatus('delay', t('delayed') + ' · ' + Math.round(age) + 's'); }
  }

  /* ---------- chart ---------- */
  function initChart() {
    chart = LightweightCharts.createChart($('chart'), {
      autoSize: true, layout: { background: { type: 'solid', color: '#0A0C10' }, textColor: '#8B93A3', fontFamily: 'JetBrains Mono, monospace', fontSize: 11 },
      grid: { vertLines: { color: '#14171D' }, horzLines: { color: '#14171D' } }, crosshair: { mode: 0 },
      rightPriceScale: { borderColor: '#232834' }, timeScale: { borderColor: '#232834', timeVisible: true, secondsVisible: false, rightOffset: 8 },
      localization: { timeFormatter: function (s) { return tm(s * 1000, true); }, priceFormatter: function (p) { return f2(p); } }
    });
    cs = chart.addCandlestickSeries({ upColor: '#16C784', downColor: '#F0435A', borderUpColor: '#16C784', borderDownColor: '#F0435A', wickUpColor: '#16C784', wickDownColor: '#F0435A' });
    [['e20', '#E9B949'], ['e50', '#5AA9FF'], ['e100', '#B07CFF'], ['e200', '#FF7A45']].forEach(function (x) { emaS[x[0]] = chart.addLineSeries({ color: x[1], lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }); });
    chart.subscribeCrosshairMove(function (p) { legend(p && p.time); });
    chart.timeScale().subscribeVisibleLogicalRangeChange(function () { requestAnimationFrame(drawOverlay); });
    new ResizeObserver(function () { requestAnimationFrame(drawOverlay); }).observe($('chartBox'));
  }
  function loadChart() {
    $('chartBox').classList.add('loading');
    return getCandles(S.tf, S.tf === '1w' ? 200 : 400).then(function (c) {
      cs.setData(c.map(bar)); paintChartAnalysis(); chart.timeScale().scrollToRealTime(); $('chartBox').classList.remove('loading');
    }).catch(function () { $('chartBox').classList.remove('loading'); });
  }
  function bar(b) { return { time: b.t, open: b.o, high: b.h, low: b.l, close: b.c }; }
  function liveCandle() {
    var c = candles[S.tf]; if (!c || !c.length || !snap || !cs) { return; }
    var mid = (snap.bid + snap.ask) / 2, b = c[c.length - 1]; b.c = mid; b.h = Math.max(b.h, mid); b.l = Math.min(b.l, mid); cs.update(bar(b)); legend(null);
  }
  function paintChartAnalysis() {
    var c = candles[S.tf]; if (!c || c.length < 60) { return; }
    var a = A[S.tf] = G.analyze(c); zonesNow = G.zones(a, ctx);
    var cl = c.map(function (x) { return x.c; });
    [['e20', 20], ['e50', 50], ['e100', 100], ['e200', 200]].forEach(function (x) {
      var e = G.ema(cl, x[1]); emaS[x[0]].setData(S.layers.ema ? c.map(function (b, i) { return e[i] === null ? { time: b.t } : { time: b.t, value: e[i] }; }) : []);
    });
    plines.forEach(function (p) { cs.removePriceLine(p); }); plines = [];
    function pl(price, color, title, style) { if (price) { plines.push(cs.createPriceLine({ price: price, color: color, lineWidth: 1, lineStyle: style === undefined ? 2 : style, axisLabelVisible: true, title: title })); } }
    if (S.layers.pdh) { pl(ctx.pdh, '#9AA4B5', 'PDH'); pl(ctx.pdl, '#9AA4B5', 'PDL'); }
    if (S.layers.pwh) { pl(ctx.pwh, '#C9A227', 'PWH'); pl(ctx.pwl, '#C9A227', 'PWL'); }
    if (S.layers.sr) { a.levels.support.slice(0, 2).forEach(function (l) { pl(l.p, '#16C78499', 'S' + l.strength, 1); }); a.levels.resistance.slice(0, 2).forEach(function (l) { pl(l.p, '#F0435A99', 'R' + l.strength, 1); }); }
    var su = setups[S.style];
    if (S.layers.setup && su && su.trade) { pl(su.entry, '#E9B949', (su.dir === 'BUY' ? 'BUY ' : 'SELL ') + 'entry', 0); pl(su.sl, '#F0435A', 'SL', 0); su.tp.forEach(function (x, i) { pl(x, '#16C784', 'TP' + (i + 1), 0); }); }
    var mk = [];
    if (S.layers.struct) { a.structure.events.forEach(function (e) { mk.push({ time: e.t, position: e.dir > 0 ? 'aboveBar' : 'belowBar', color: e.type === 'CHoCH' ? '#E9B949' : (e.dir > 0 ? '#16C784' : '#F0435A'), shape: e.dir > 0 ? 'arrowUp' : 'arrowDown', text: e.type }); }); }
    if (S.layers.liq) { a.sweeps.forEach(function (s) { mk.push({ time: s.t, position: s.dir > 0 ? 'belowBar' : 'aboveBar', color: '#B07CFF', shape: 'circle', text: 'Sweep' }); }); }
    mk.sort(function (x, y) { return x.time - y.time; }); cs.setMarkers(mk);
    legend(null); drawOverlay();
  }
  function legend(time) {
    var c = candles[S.tf]; if (!c || !c.length) { return; }
    var b = c[c.length - 1]; if (time) { for (var i = c.length - 1; i >= 0; i--) { if (c[i].t === time) { b = c[i]; break; } } }
    var a = A[S.tf], cc = b.c >= b.o ? '#16C784' : '#F0435A';
    $('lg').innerHTML = 'XAU/USD · ' + TFL[S.tf] + ' &nbsp;O ' + f2(b.o) + ' H ' + f2(b.h) + ' L ' + f2(b.l) + ' <span style="color:' + cc + '">C ' + f2(b.c) + '</span>'
      + (a && S.layers.ema ? '<br><span style="color:#E9B949">EMA20 ' + f2(a.ema.e20) + '</span> <span style="color:#5AA9FF">50 ' + f2(a.ema.e50) + '</span> <span style="color:#B07CFF">100 ' + f2(a.ema.e100) + '</span> <span style="color:#FF7A45">200 ' + f2(a.ema.e200) + '</span>' : '');
  }
  /* boxes (zones, order blocks, FVG) and liquidity lines drawn on a canvas above the chart */
  function drawOverlay() {
    var cv = $('ov'), box = $('chartBox'), a = A[S.tf]; if (!cv || !chart) { return; }
    var w = box.clientWidth, h = box.clientHeight, dpr = window.devicePixelRatio || 1; cv.width = w * dpr; cv.height = h * dpr; cv.style.width = w + 'px'; cv.style.height = h + 'px';
    var g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h); if (!a) { return; }
    var right = w - (chart.priceScale('right').width() || 60), ts = chart.timeScale();
    function y(p) { return cs.priceToCoordinate(p); }
    function x(tt) { var v = ts.timeToCoordinate(tt); return v === null ? 0 : v; }
    function rect(x0, top, bot, fill, stroke, label) {
      var y0 = y(top), y1 = y(bot); if (y0 === null || y1 === null) { return; }
      x0 = Math.max(0, Math.min(x0, right)); g.fillStyle = fill; g.fillRect(x0, y0, right - x0, Math.max(1, y1 - y0));
      if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1; g.strokeRect(x0 + 0.5, y0 + 0.5, right - x0 - 1, Math.max(1, y1 - y0) - 1); }
      if (label) { g.fillStyle = stroke || '#ccc'; g.font = '600 10px JetBrains Mono, monospace'; g.fillText(label, x0 + 4, y0 + 11); }
    }
    g.save(); g.beginPath(); g.rect(0, 0, right, h); g.clip();
    if (S.layers.zones && zonesNow) {
      zonesNow.buy.forEach(function (z) { rect(right - 140, z.top, z.bot, 'rgba(22,199,132,.13)', 'rgba(22,199,132,.6)', 'BUY ' + z.n); });
      zonesNow.sell.forEach(function (z) { rect(right - 140, z.top, z.bot, 'rgba(240,67,90,.13)', 'rgba(240,67,90,.6)', 'SELL ' + z.n); });
    }
    if (S.layers.ob) { a.ob.forEach(function (o) { rect(x(o.t), o.top, o.bot, o.dir > 0 ? 'rgba(90,169,255,.12)' : 'rgba(255,122,69,.12)', o.dir > 0 ? 'rgba(90,169,255,.55)' : 'rgba(255,122,69,.55)', o.dir > 0 ? '+OB' : '-OB'); }); }
    if (S.layers.fvg) { a.fvg.forEach(function (f) { rect(x(f.t), f.top, f.bot, 'rgba(233,185,73,.10)', null, 'FVG'); }); }
    if (S.layers.liq) {
      g.setLineDash([2, 3]); a.eq.forEach(function (q) {
        var yy = y(q.p); if (yy === null) { return; } g.strokeStyle = q.kind === 'EQH' ? '#F0435A' : '#16C784'; g.beginPath(); g.moveTo(x(q.a.t), yy); g.lineTo(right, yy); g.stroke();
        g.fillStyle = g.strokeStyle; g.font = '600 10px JetBrains Mono, monospace'; g.fillText(q.kind === 'EQH' ? 'BSL (EQH)' : 'SSL (EQL)', right - 70, yy - 3);
      }); g.setLineDash([]);
    }
    if (S.layers.setup && setups[S.style] && setups[S.style].trade) { var su = setups[S.style]; rect(right - 140, su.entryTop, su.entryBot, 'rgba(233,185,73,.16)', '#E9B949', su.dir + ' entry'); }
    g.restore();
  }

  /* ---------- multi-timeframe analysis ---------- */
  function refreshAnalysis() {
    var need = MTF.slice(); if (!candles['1w'] || Date.now() - (ctx.wAt || 0) > 1800e3) { need.push('1w'); }
    return Promise.all(need.map(function (tf) { return getCandles(tf, tf === '1w' ? 60 : 300).then(function (c) { if (tf !== '1w') { A[tf] = G.analyze(c); } return c; }).catch(function () { return null; }); }))
      .then(function () {
        var d = candles['1d'], wk = candles['1w'];
        if (d && d.length > 2) { ctx.pdh = d[d.length - 2].h; ctx.pdl = d[d.length - 2].l; }
        if (wk && wk.length > 2) { ctx.pwh = wk[wk.length - 2].h; ctx.pwl = wk[wk.length - 2].l; ctx.wAt = Date.now(); }
        overallB = G.overall(A);
        STYLES.forEach(function (s) { setups[s] = G.setup(s, A, ctx); });
        if (candles[S.tf]) { paintChartAnalysis(); }
        renderAll(); checkAlerts();
      });
  }
  function renderAll() {
    if (overallB) {
      $('ovTag').className = 'tag ' + overallB.bias; $('ovTag').textContent = overallB.bias; $('ovS').textContent = overallB.score; $('ovI').style.left = (50 + overallB.score / 2) + '%';
      $('ovb').innerHTML = '<span class="' + (overallB.bias === 'BUY' ? 'up' : overallB.bias === 'SELL' ? 'dn' : 'mut') + '">' + overallB.bias + ' (' + overallB.score + ')</span>';
    }
    if (A['15m']) { $('atr').textContent = f2(A['15m'].atr); }
    renderSetups(); renderZones(); renderMtf(); renderLiq(); renderNews();
  }
  function renderSetups() {
    $('setups').innerHTML = STYLES.map(function (s) {
      var x = setups[s]; if (!x) { return '<div class="su"><h4>' + t('styles.' + s) + '</h4><div class="empty">…</div></div>'; }
      var head = '<h4><span>' + t('styles.' + s) + '</span>' + (x.dir ? '<span class="tag ' + (x.trade ? x.dir : 'NEUTRAL') + '" style="font-size:13px;padding:2px 10px">' + x.dir + '</span>' : '') + '</h4>';
      var checks = (x.checks || []).map(function (c) { return '<div class="ck ' + (c.ok ? 'ok' : 'no') + '">' + esc(c.txt) + ' <span class="mut">(' + c.w + ')</span></div>'; }).join('');
      if (!x.trade) { return '<div class="su">' + head + '<div class="notrade">' + t('noTrade') + '</div><p class="mut" style="font-size:12px">' + esc(x.reason) + '</p>' + checks + '</div>'; }
      return '<div class="su ' + x.dir + '">' + head
        + '<div class="lv"><div>' + t('entryZone') + '<b>' + f2(x.entryBot) + ' – ' + f2(x.entryTop) + '</b></div><div>' + t('sl') + '<b class="dn">' + f2(x.sl) + '</b></div>'
        + x.tp.map(function (p, i) { return '<div>TP' + (i + 1) + ' <span class="mut">(' + f2(x.rr[i], 1) + 'R)</span><b class="up">' + f2(p) + '</b></div>'; }).join('')
        + '<div>' + t('confidence') + '<b>' + x.score + '/100</b></div><div>' + t('confirmTf') + '<b>' + TFL[x.entryTf] + ' → ' + TFL[x.confirmTf] + '</b></div>'
        + '<div>' + t('liqTarget') + '<b>' + f2(x.liquidity) + '</b></div><div>' + t('structureL') + '<b style="font-size:11.5px">' + esc(x.structure) + '</b></div></div>'
        + '<div class="mut" style="font-size:12px"><b>' + t('confirmation') + ':</b> ' + esc(x.confirm) + '</div>'
        + '<div class="mut" style="font-size:12px;margin:4px 0"><b>' + t('invalidation') + ':</b> ' + esc(x.invalid.join(' · ')) + '</div>'
        + '<details><summary class="mut" style="cursor:pointer;font-size:12px">' + t('reasons') + '</summary>' + checks + '</details>'
        + '<button class="btn2" style="margin-top:8px" data-savej="' + s + '">' + t('saveJ') + '</button></div>';
    }).join('');
  }
  function renderZones() {
    var a = A[S.tf]; if (!a || !zonesNow) { return; }
    $('zTf').textContent = TFL[S.tf];
    function list(z, cls) { return z.length ? z.map(function (x) { return '<div class="zn ' + cls + '"><span>' + (cls ? 'SELL ' : 'BUY ') + x.n + ' · ' + n(x.bot) + ' – ' + n(x.top) + '</span><span class="mut">' + esc(x.src.join(' + ')) + '</span></div>'; }).join('') : '<div class="empty">' + t('none') + '</div>'; }
    $('zones').innerHTML = '<div><b class="up">' + t('buyZones') + '</b>' + list(zonesNow.buy, '') + '<div class="mut" style="font-size:12px;margin-top:4px">' + t('invalid') + ': ' + n(zonesNow.buyInvalid) + '</div></div>'
      + '<div><b class="dn">' + t('sellZones') + '</b>' + list(zonesNow.sell, 's') + '<div class="mut" style="font-size:12px;margin-top:4px">' + t('invalid') + ': ' + n(zonesNow.sellInvalid) + '</div></div>';
  }
  function renderMtf() {
    var rows = MTF.map(function (k) {
      var a = A[k]; if (!a) { return '<tr><td>' + TFL[k] + '</td><td colspan="7" class="mut">…</td></tr>'; }
      var c = a.bias === 'BUY' ? 'up' : a.bias === 'SELL' ? 'dn' : 'mut';
      return '<tr><td><b>' + TFL[k] + '</b></td><td class="' + (a.structure.trend === 'up' ? 'up' : a.structure.trend === 'down' ? 'dn' : 'mut') + '">' + a.structure.trend + '</td><td class="num">' + esc(a.structure.label) + (a.structure.last ? ' · ' + a.structure.last.type : '') + '</td>'
        + '<td>' + n(a.rsi, 1) + '</td><td class="' + (a.emaAlign === 'bullish' ? 'up' : a.emaAlign === 'bearish' ? 'dn' : 'mut') + '">' + a.emaAlign + '</td><td class="' + (a.momentum === 'bullish' ? 'up' : a.momentum === 'bearish' ? 'dn' : 'mut') + '">' + a.momentum + '</td>'
        + '<td>' + n(a.levels.support[0] && a.levels.support[0].p) + ' / ' + n(a.levels.resistance[0] && a.levels.resistance[0].p) + '</td><td class="' + c + '"><b>' + a.bias + '</b> <span class="num">(' + a.score + ')</span></td></tr>';
    }).join('');
    $('mtfT').innerHTML = '<tr><th>TF</th><th>' + t('trend') + '</th><th>' + t('structure') + '</th><th>' + t('rsi') + '</th><th>' + t('ema') + '</th><th>' + t('momentum') + '</th><th>' + t('sr') + '</th><th>' + t('biasC') + '</th></tr>' + rows
      + (overallB ? '<tr><td colspan="7"><b>' + t('overall') + '</b></td><td class="' + (overallB.bias === 'BUY' ? 'up' : overallB.bias === 'SELL' ? 'dn' : 'mut') + '"><b>' + overallB.bias + '</b> <span class="num">(' + overallB.score + ')</span></td></tr>' : '');
  }
  function renderLiq() {
    var a = A[S.tf]; if (!a) { return; } $('liqTf').textContent = TFL[S.tf];
    var price = a.price, sw = a.structure.swings;
    var above = sw.hi.filter(function (s) { return s.p > price; }).slice(-4).reverse(), below = sw.lo.filter(function (s) { return s.p < price; }).slice(-4).reverse();
    var fakes = a.sweeps.length ? a.sweeps.map(function (s) { return (s.dir > 0 ? '↑ ' : '↓ ') + f2(s.level); }).join(' · ') : '—';
    function li(arr) { return arr.length ? arr.map(function (s) { return n(s.p) + ' <span class="mut">(' + tm(s.t * 1000, true) + ')</span>'; }).join('<br>') : '<span class="mut">—</span>'; }
    $('liq').innerHTML = '<div class="zones"><div><b class="dn">' + t('above') + '</b><div style="margin-top:6px">' + li(above) + '</div></div><div><b class="up">' + t('below') + '</b><div style="margin-top:6px">' + li(below) + '</div></div></div>'
      + '<h4 style="margin:14px 0 6px">' + t('eqhl') + '</h4>' + (a.eq.length ? a.eq.map(function (q) { return '<div class="zn ' + (q.kind === 'EQH' ? 's' : '') + '"><span>' + q.kind + ' · ' + n(q.p) + '</span><span class="mut">' + (q.kind === 'EQH' ? 'buy-side liquidity' : 'sell-side liquidity') + '</span></div>'; }).join('') : '<div class="empty">—</div>')
      + '<h4 style="margin:14px 0 6px">' + t('sweeps') + '</h4>' + (a.sweeps.length ? a.sweeps.map(function (s) { return '<div class="zn ' + (s.dir < 0 ? 's' : '') + '"><span>' + s.kind + ' sweep · ' + n(s.level) + '</span><span class="mut">' + tm(s.t * 1000, true) + '</span></div>'; }).join('') : '<div class="empty">—</div>')
      + '<h4 style="margin:14px 0 6px">' + t('fakes') + '</h4><div class="mut">' + fakes + '</div>'
      + (a.pd ? '<h4 style="margin:14px 0 6px">Premium / Discount</h4><div>' + n(a.pd.lo) + ' — EQ ' + n(a.pd.eq) + ' — ' + n(a.pd.hi) + ' · <b class="gold">' + a.pd.zone + '</b> (' + Math.round(a.pd.pos * 100) + '%)</div>' : '');
  }

  /* ---------- news, calendar, macro ---------- */
  var RULES = [
    [/CPI|PCE|PPI|Inflation/i, 'Higher than forecast → hawkish Fed, stronger USD → bearish for gold. Lower → bullish.', 'أعلى من المتوقع → فيدرالي متشدد ودولار أقوى → سلبي للذهب. أقل → إيجابي.'],
    [/Non-Farm|NFP|Employment Change|ADP|JOLTS/i, 'Stronger jobs → stronger USD → bearish for gold. Weaker → bullish.', 'وظائف أقوى → دولار أقوى → سلبي للذهب. أضعف → إيجابي.'],
    [/Unemployment Rate|Jobless Claims/i, 'Higher unemployment → softer Fed → bullish for gold. Lower → bearish.', 'بطالة أعلى → فيدرالي أقل تشدداً → إيجابي للذهب. أقل → سلبي.'],
    [/FOMC|Federal Funds|Fed Chair|Powell|Monetary Policy/i, 'Hawkish tone or higher rates → bearish for gold. Dovish → bullish.', 'نبرة متشددة أو فائدة أعلى → سلبي للذهب. نبرة لينة → إيجابي.'],
    [/ISM|PMI|GDP|Retail Sales|Durable/i, 'Stronger economy → stronger USD and yields → bearish for gold. Weaker → bullish.', 'اقتصاد أقوى → دولار وعوائد أعلى → سلبي للذهب. أضعف → إيجابي.']
  ];
  function impactText(title) { for (var i = 0; i < RULES.length; i++) { if (RULES[i][0].test(title)) { return S.lang === 'ar' ? RULES[i][2] : RULES[i][1]; } } return S.lang === 'ar' ? 'تأثير غير مباشر: راقب رد فعل الدولار.' : 'Indirect: watch the dollar reaction.'; }
  function loadNews() {
    api({ gold: 'calendar' }).then(function (d) { cal = d; renderNews(); }).catch(function () {});
    api({ gold: 'macro' }).then(function (d) { macro = d; renderNews(); }).catch(function () {});
  }
  function renderNews() {
    if (macro && macro.ok) {
      function m(name, x, unit) { if (!x) { return '<div class="kv"><span>' + name + '</span><b>—</b></div>'; } var ch = x.v - x.prev; return '<div class="kv"><span>' + name + '</span><b>' + f2(x.v, unit ? 3 : 2) + unit + ' <span class="' + (ch >= 0 ? 'up' : 'dn') + '">' + (ch >= 0 ? '+' : '') + f2(ch, unit ? 3 : 2) + '</span></b></div>'; }
      var dx = macro.dxy, up = dx && dx.v > dx.prev;
      $('macro').innerHTML = m('DXY', macro.dxy, '') + m('US 10Y', macro.us10y, '%') + '<div class="kv"><span>' + t('expect') + '</span><b style="font-family:Cairo;font-size:12px">' + (dx ? (up ? (S.lang === 'ar' ? 'دولار صاعد: ضغط على الذهب' : 'Dollar up: headwind for gold') : (S.lang === 'ar' ? 'دولار نازل: دعم للذهب' : 'Dollar down: tailwind for gold')) : '—') + '</b></div>';
      $('macroMeta').textContent = t('src') + ': ' + macro.provider + ' · ' + tm(macro.fetched, true);
    }
    if (cal) {
      if (!cal.ok) { $('cal').innerHTML = '<div class="empty">' + esc(cal.error || t('err')) + '</div>'; return; }
      var now = Date.now(), list = cal.events.slice().sort(function (x, y) { return Date.parse(x.date) - Date.parse(y.date); });
      $('cal').innerHTML = list.length ? list.map(function (e) {
        var at = Date.parse(e.date), past = at < now;
        return '<div class="ev" style="opacity:' + (past ? 0.6 : 1) + '"><div><span class="imp ' + e.impact + '">' + e.impact + '</span><div class="num" style="font-size:12px;margin-top:4px">' + tm(at, true) + '</div></div>'
          + '<div><b>' + esc(e.title) + '</b><div class="mut" style="font-size:12px">' + t('prev') + ': <span class="num">' + esc(e.previous || '—') + '</span> · ' + t('fc') + ': <span class="num">' + esc(e.forecast || '—') + '</span> · ' + t('act') + ': ' + (e.actual ? '<span class="num">' + esc(e.actual) + '</span>' : '<span title="' + t('noAct') + '">—</span>') + '</div>'
          + '<div style="font-size:12px;margin-top:3px">' + t('expect') + ': ' + esc(impactText(e.title)) + '</div></div></div>';
      }).join('') : '<div class="empty">—</div>';
      $('calMeta').textContent = t('src') + ': ' + cal.provider + ' · ' + tm(cal.fetched, true) + ' · ' + TZ + ' · ' + t('act') + ': ' + t('noAct');
    }
  }

  /* ---------- risk calculator ---------- */
  function calcRisk() {
    S.risk = +$('rPct').value || S.risk; save();
    var r = G.position({ capital: $('rCap').value, riskPct: $('rPct').value, entry: $('rEn').value, sl: $('rSl').value, tp: $('rTp').value, leverage: S.lev, direction: $('rDir').value,
      contractSize: ctx.spec && ctx.spec.contractSize, volumeStep: ctx.spec && ctx.spec.volumeStep, minVolume: ctx.spec && ctx.spec.minVolume });
    if (r.error) { $('rOut').innerHTML = '<div class="warnbox">' + esc(r.error) + '</div>'; return; }
    $('rOut').innerHTML = '<div class="grid">'
      + '<div class="kv"><span>' + t('maxLoss') + '</span><b>$' + f2(r.maxLoss) + '</b></div><div class="kv"><span>' + t('posSize') + '</span><b>' + r.lots + ' lot</b></div>'
      + '<div class="kv"><span>' + t('potL') + '</span><b class="dn">$' + f2(r.loss) + ' · ' + f2(r.riskOfCapital, 1) + '% ' + '</b></div><div class="kv"><span>' + t('potP') + '</span><b class="up">' + (r.profit === null ? '—' : '$' + f2(r.profit)) + '</b></div>'
      + '<div class="kv"><span>' + t('rr') + '</span><b>' + (r.rr === null ? '—' : '1 : ' + f2(r.rr, 2)) + '</b></div><div class="kv"><span>' + t('margin') + ' (' + S.lev + 'x)</span><b>$' + f2(r.margin) + '</b></div>'
      + '<div class="kv"><span>' + t('liqP') + '</span><b>' + f2(r.liqPrice) + '</b></div><div class="kv"><span>Contract</span><b>' + ((ctx.spec && ctx.spec.contractSize) || 100) + ' oz/lot</b></div></div>'
      + r.warnings.map(function (w) { return '<div class="warnbox">⚠️ ' + esc(w) + '</div>'; }).join('');
  }
  function useSetup() {
    var x = setups[S.style]; if (!x || !x.trade) { x = STYLES.map(function (s) { return setups[s]; }).filter(function (y) { return y && y.trade; })[0]; }
    if (!x) { toast(t('noTrade')); return; }
    $('rDir').value = x.dir; $('rEn').value = x.entry.toFixed(2); $('rSl').value = x.sl.toFixed(2); $('rTp').value = x.tp[0].toFixed(2); calcRisk();
  }

  /* ---------- journal (stored in this browser) ---------- */
  function J() { return ls('gv-journal') || []; }
  function jSave(list) { ls('gv-journal', list); renderJournal(); }
  function shrink(file) {
    return new Promise(function (res) {
      if (!file) { res(null); return; } var img = new Image(), rd = new FileReader();
      rd.onload = function () { img.onload = function () { var s = Math.min(1, 640 / img.width), c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.6)); }; img.src = rd.result; };
      rd.readAsDataURL(file);
    });
  }
  function addTrade() {
    var en = +$('jEn').value, ex = +$('jEx').value, lots = +$('jLots').value, dir = $('jDir').value, sl = +$('jSl').value, cs2 = (ctx.spec && ctx.spec.contractSize) || 100;
    var pnl = $('jPnl').value !== '' ? +$('jPnl').value : (en && ex && lots ? (ex - en) * (dir === 'BUY' ? 1 : -1) * lots * cs2 : null);
    var R = en && sl ? Math.abs(en - sl) : null, r = R && ex ? (ex - en) * (dir === 'BUY' ? 1 : -1) / R : null;
    shrink($('jImg').files[0]).then(function (img) {
      var list = J(); list.unshift({ id: Date.now(), at: Date.now(), style: $('jStyle').value, dir: dir, tf: $('jTf').value, lots: lots, entry: en, exit: ex || null, sl: sl || null, pnl: pnl, r: r, note: $('jNote').value, img: img, open: !ex });
      try { jSave(list); toast(t('saved')); } catch (e) { toast(t('err')); }
      ['jEn', 'jEx', 'jSl', 'jPnl', 'jNote', 'jImg'].forEach(function (k) { $(k).value = ''; });
    });
  }
  function saveSetupToJournal(s) {
    var x = setups[s]; if (!x || !x.trade) { return; }
    var list = J(); list.unshift({ id: Date.now(), at: Date.now(), style: s, dir: x.dir, tf: x.entryTf, lots: null, entry: +x.entry.toFixed(2), exit: null, sl: +x.sl.toFixed(2), tp: x.tp.map(function (p) { return +p.toFixed(2); }), pnl: null, r: null, note: 'Paper setup · ' + x.score + '/100', open: true });
    jSave(list); toast(t('saved'));
  }
  function renderJournal() {
    var list = J(), closed = list.filter(function (x) { return x.pnl !== null && x.pnl !== undefined; }), w = closed.filter(function (x) { return x.pnl > 0; });
    var net = closed.reduce(function (a, x) { return a + x.pnl; }, 0), rs = closed.filter(function (x) { return x.r !== null && x.r !== undefined; });
    $('jStats').innerHTML = [[t('total'), list.length], [t('wins'), w.length], [t('losses'), closed.length - w.length], [t('winrate'), closed.length ? f2(w.length / closed.length * 100, 1) + '%' : '—'],
      [t('net'), '<span class="' + (net >= 0 ? 'up' : 'dn') + '">$' + f2(net) + '</span>'], [t('avgRR'), rs.length ? f2(rs.reduce(function (a, x) { return a + x.r; }, 0) / rs.length, 2) + 'R' : '—']]
      .map(function (k) { return '<div class="kv"><span>' + k[0] + '</span><b>' + k[1] + '</b></div>'; }).join('');
    function by(key) { var g = {}; closed.forEach(function (x) { var k = x[key]; g[k] = g[k] || { n: 0, w: 0, p: 0 }; g[k].n++; if (x.pnl > 0) { g[k].w++; } g[k].p += x.pnl; }); return g; }
    var tf = by('tf'), st = by('style');
    $('jBy').innerHTML = '<tr><th>' + t('byTf') + ' / ' + t('byStyle') + '</th><th>' + t('total') + '</th><th>' + t('winrate') + '</th><th>' + t('net') + '</th></tr>'
      + Object.keys(tf).map(function (k) { return '<tr><td>' + (TFL[k] || k) + '</td><td>' + tf[k].n + '</td><td>' + f2(tf[k].w / tf[k].n * 100, 0) + '%</td><td class="' + (tf[k].p >= 0 ? 'up' : 'dn') + '">$' + f2(tf[k].p) + '</td></tr>'; }).join('')
      + Object.keys(st).map(function (k) { return '<tr><td>' + k + '</td><td>' + st[k].n + '</td><td>' + f2(st[k].w / st[k].n * 100, 0) + '%</td><td class="' + (st[k].p >= 0 ? 'up' : 'dn') + '">$' + f2(st[k].p) + '</td></tr>'; }).join('');
    $('jList').innerHTML = list.length ? list.map(function (x) {
      return '<div class="ev"><div><span class="tag ' + x.dir + '" style="font-size:12px;padding:1px 8px">' + x.dir + '</span><div class="num mut" style="font-size:11px;margin-top:4px">' + tm(x.at, true) + '</div></div><div>'
        + '<b>' + esc(x.style) + ' · ' + (TFL[x.tf] || x.tf) + '</b> · ' + t('entry') + ' ' + n(x.entry) + (x.sl ? ' · SL ' + n(x.sl) : '') + (x.tp ? ' · TP ' + n(x.tp[0]) : '') + (x.exit ? ' · ' + t('exit') + ' ' + n(x.exit) : '')
        + (x.pnl !== null && x.pnl !== undefined ? ' · <b class="' + (x.pnl >= 0 ? 'up' : 'dn') + '">$' + f2(x.pnl) + '</b>' : ' · <span class="gold">open</span>') + (x.r !== null && x.r !== undefined ? ' (' + f2(x.r, 2) + 'R)' : '')
        + (x.note ? '<div class="mut" style="font-size:12px">' + esc(x.note) + '</div>' : '') + (x.img ? '<img src="' + x.img + '" style="max-width:100%;border-radius:8px;margin-top:6px">' : '')
        + '<div><button class="btn2" style="padding:3px 8px;font-size:12px;margin-top:4px" data-del="' + x.id + '">' + t('del') + '</button></div></div></div>';
    }).join('') : '<div class="empty">—</div>';
  }

  /* ---------- alerts ---------- */
  var fired = ls('gv-fired') || {};
  function alertOnce(key, msg) {
    if (fired[key]) { return; } fired[key] = Date.now(); var keys = Object.keys(fired); if (keys.length > 200) { keys.sort(function (a, b) { return fired[a] - fired[b]; }).slice(0, 100).forEach(function (k) { delete fired[k]; }); } ls('gv-fired', fired);
    toast('🔔 ' + msg); var log = ls('gv-alog') || []; log.unshift({ t: Date.now(), m: msg }); ls('gv-alog', log.slice(0, 50)); renderAlertLog();
    try { if (window.Notification && Notification.permission === 'granted') { new Notification('GOLD VISION PRO', { body: msg }); } } catch (e) { /* */ }
  }
  function renderAlertLog() { var log = ls('gv-alog') || []; $('aLog').innerHTML = log.length ? log.map(function (l) { return '<div class="ev"><div class="num mut" style="font-size:11px">' + tm(l.t, true) + '</div><div>' + esc(l.m) + '</div></div>'; }).join('') : '<div class="empty">—</div>'; }
  function checkAlerts() {
    if (!snap) { return; } var p = (snap.bid + snap.ask) / 2, day = new Date().toISOString().slice(0, 10);
    var z = A['15m'] ? G.zones(A['15m'], ctx) : null;
    if (S.alerts.zone && z) {
      z.buy.forEach(function (x) { if (p <= x.top && p >= x.bot) { alertOnce('zb' + day + x.n + Math.round(x.top), 'XAU/USD in BUY zone ' + x.n + ' (' + f2(x.bot) + '–' + f2(x.top) + ') · ' + x.src.join(' + ')); } });
      z.sell.forEach(function (x) { if (p <= x.top && p >= x.bot) { alertOnce('zs' + day + x.n + Math.round(x.top), 'XAU/USD in SELL zone ' + x.n + ' (' + f2(x.bot) + '–' + f2(x.top) + ') · ' + x.src.join(' + ')); } });
    }
    var a = A['15m'];
    if (a && S.alerts.sr) {
      var s1 = a.levels.support[0], r1 = a.levels.resistance[0];
      if (s1 && p < s1.p - a.atr * 0.2) { alertOnce('sb' + Math.round(s1.p), 'Support ' + f2(s1.p) + ' broken (M15)'); }
      if (r1 && p > r1.p + a.atr * 0.2) { alertOnce('rb' + Math.round(r1.p), 'Resistance ' + f2(r1.p) + ' broken (M15)'); }
    }
    if (a && S.alerts.sweep) { a.sweeps.forEach(function (s) { alertOnce('sw' + s.t + s.dir, (s.dir > 0 ? 'Sell-side' : 'Buy-side') + ' liquidity sweep at ' + f2(s.level) + ' (M15)'); }); }
    if (a && S.alerts.rsi) { if (a.rsi > 70) { alertOnce('ro' + day + new Date().getUTCHours(), 'RSI M15 overbought ' + f2(a.rsi, 1)); } if (a.rsi < 30) { alertOnce('rs' + day + new Date().getUTCHours(), 'RSI M15 oversold ' + f2(a.rsi, 1)); } }
    if (S.alerts.news && cal && cal.ok) { cal.events.forEach(function (e) { var dt = Date.parse(e.date) - Date.now(); if (e.impact === 'High' && dt > 0 && dt < 15 * 60e3) { alertOnce('nw' + e.date + e.title, e.title + ' in ' + Math.round(dt / 60e3) + ' min — ' + impactText(e.title)); } }); }
    if (S.alerts.sltp) { J().forEach(function (x) { if (!x.open || !x.entry) { return; } var b = x.dir === 'BUY'; if (x.sl && (b ? p <= x.sl : p >= x.sl)) { alertOnce('sl' + x.id, 'Journal ' + x.dir + ' ' + f2(x.entry) + ': stop loss ' + f2(x.sl) + ' reached'); } if (x.tp && x.tp[0] && (b ? p >= x.tp[0] : p <= x.tp[0])) { alertOnce('tp' + x.id, 'Journal ' + x.dir + ' ' + f2(x.entry) + ': TP1 ' + f2(x.tp[0]) + ' reached'); } }); }
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-tab],[data-tf],[data-layer],[data-lev],[data-alert],[data-savej],[data-del]'); if (!el) { return; }
    var v;
    if ((v = el.getAttribute('data-tab'))) { selTab(v); }
    else if ((v = el.getAttribute('data-tf'))) { S.tf = v; save(); document.querySelectorAll('[data-tf]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tf') === v); }); loadChart().then(renderAll); }
    else if ((v = el.getAttribute('data-layer'))) { S.layers[v] = !S.layers[v]; save(); el.classList.toggle('on', S.layers[v]); paintChartAnalysis(); }
    else if ((v = el.getAttribute('data-lev'))) { S.lev = +v; save(); document.querySelectorAll('[data-lev]').forEach(function (b) { b.classList.toggle('on', +b.getAttribute('data-lev') === S.lev); }); calcRisk(); }
    else if ((v = el.getAttribute('data-alert'))) { S.alerts[v] = !S.alerts[v]; save(); el.classList.toggle('on', S.alerts[v]); }
    else if ((v = el.getAttribute('data-savej'))) { saveSetupToJournal(v); }
    else if ((v = el.getAttribute('data-del'))) { jSave(J().filter(function (x) { return String(x.id) !== v; })); }
  });
  $('lang').onclick = function () { S.lang = S.lang === 'ar' ? 'en' : 'ar'; save(); paintTexts(); };
  $('rCalc').onclick = calcRisk; $('rUse').onclick = useSetup; $('jAdd').onclick = addTrade;
  $('jExp').onclick = function () { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(J(), null, 1)], { type: 'application/json' })); a.download = 'gold-journal.json'; a.click(); };
  $('aPerm').onclick = function () { if (window.Notification) { Notification.requestPermission().then(function (p) { toast('Notifications: ' + p); }); } };
  $('sSave').onclick = function () { S.lang = $('sLang').value; S.refresh = +$('sRef').value; S.style = $('sStyle').value; S.risk = +$('sRisk').value || 1; save(); toast(t('saved')); start(); };
  $('sLock').onclick = lock;
  $('go').onclick = function () { var p = $('pin').value.trim(); if (p.length >= 4) { PIN = p; ls('gv-pin', p); start(); } };
  $('pin').onkeydown = function (e) { if (e.key === 'Enter') { $('go').click(); } };

  function lock() { PIN = null; try { localStorage.removeItem('gv-pin'); } catch (e) { /* */ } timers.forEach(clearInterval); timers = []; $('app').style.display = 'none'; $('login').style.display = 'block'; paintLogin(); }
  function paintLogin() { document.querySelectorAll('#login [data-t]').forEach(function (el) { el.textContent = t(el.getAttribute('data-t')); }); document.documentElement.dir = S.lang === 'ar' ? 'rtl' : 'ltr'; }
  function start() {
    if (!PIN) { lock(); return; }
    timers.forEach(clearInterval); timers = [];
    $('login').style.display = 'none'; $('app').style.display = 'block';
    if (!chart) { initChart(); }
    paintTexts(); renderAlertLog(); $('sBroker').value = 'Exness (MetaApi)';
    pollSnap().then(function () { if (snap) { $('rEn').value = ((snap.bid + snap.ask) / 2).toFixed(2); } });
    loadChart().then(refreshAnalysis); loadNews();
    timers.push(setInterval(pollSnap, Math.max(3, S.refresh) * 1000));
    timers.push(setInterval(function () { loadChart(); }, 30000));
    timers.push(setInterval(refreshAnalysis, 60000));
    timers.push(setInterval(loadNews, 15 * 60000));
  }
  if (!window.LightweightCharts) { document.body.innerHTML = '<p style="padding:20px">Chart library failed to load. Check your connection.</p>'; return; }
  if (PIN) { start(); } else { lock(); }
})();
