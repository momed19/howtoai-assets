/* GOLD VISION PRO — analysis engine. Pure functions on OHLC candles {t,o,h,l,c}; no DOM, no network.
 * Works in the browser (window.GV) and in Node (module.exports) so the calculations can be unit-tested. */
(function (root) {
  'use strict';
  var G = {};

  /* ---------------- indicators ---------------- */
  G.sma = function (a, n) { var o = [], s = 0; for (var i = 0; i < a.length; i++) { s += a[i]; if (i >= n) { s -= a[i - n]; } o.push(i >= n - 1 ? s / n : null); } return o; };
  G.ema = function (a, n) { var k = 2 / (n + 1), o = [], e = null, s = 0; for (var i = 0; i < a.length; i++) { if (i < n - 1) { s += a[i]; o.push(null); continue; } if (i === n - 1) { s += a[i]; e = s / n; } else { e = a[i] * k + e * (1 - k); } o.push(e); } return o; };
  G.rsi = function (cl, n) {
    n = n || 14; var o = [null], g = 0, l = 0;
    for (var i = 1; i < cl.length; i++) {
      var d = cl[i] - cl[i - 1], u = Math.max(d, 0), w = Math.max(-d, 0);
      if (i <= n) { g += u / n; l += w / n; o.push(i === n ? (l === 0 ? 100 : 100 - 100 / (1 + g / l)) : null); }
      else { g = (g * (n - 1) + u) / n; l = (l * (n - 1) + w) / n; o.push(l === 0 ? 100 : 100 - 100 / (1 + g / l)); }
    }
    return o;
  };
  G.tr = function (c) { return c.map(function (x, i) { return i ? Math.max(x.h - x.l, Math.abs(x.h - c[i - 1].c), Math.abs(x.l - c[i - 1].c)) : x.h - x.l; }); };
  G.atr = function (c, n) { n = n || 14; var t = G.tr(c), o = [], a = null; for (var i = 0; i < t.length; i++) { if (i < n - 1) { o.push(null); continue; } if (i === n - 1) { var s = 0; for (var k = 0; k < n; k++) { s += t[k]; } a = s / n; } else { a = (a * (n - 1) + t[i]) / n; } o.push(a); } return o; };
  G.macd = function (cl, f, s, sig) {
    var ef = G.ema(cl, f || 12), es = G.ema(cl, s || 26), line = cl.map(function (x, i) { return ef[i] !== null && es[i] !== null ? ef[i] - es[i] : null; });
    var start = line.findIndex(function (x) { return x !== null; }), signal = new Array(cl.length).fill(null);
    if (start > -1) { var se = G.ema(line.slice(start), sig || 9); for (var i = 0; i < se.length; i++) { signal[start + i] = se[i]; } }
    return { line: line, signal: signal, hist: line.map(function (x, i) { return x !== null && signal[i] !== null ? x - signal[i] : null; }) };
  };
  G.stochRsi = function (cl, rn, sn, kn, dn) {
    var r = G.rsi(cl, rn || 14), raw = r.map(function (x, i) {
      if (x === null || i < (rn || 14) + (sn || 14) - 1) { return null; }
      var lo = Infinity, hi = -Infinity; for (var j = i - (sn || 14) + 1; j <= i; j++) { lo = Math.min(lo, r[j]); hi = Math.max(hi, r[j]); }
      return hi === lo ? 50 : (x - lo) / (hi - lo) * 100;
    });
    function smooth(a, n) { var o = [], buf = []; a.forEach(function (x) { if (x === null) { o.push(null); return; } buf.push(x); if (buf.length > n) { buf.shift(); } o.push(buf.length === n ? buf.reduce(function (p, q) { return p + q; }, 0) / n : null); }); return o; }
    var k = smooth(raw, kn || 3); return { k: k, d: smooth(k, dn || 3) };
  };
  G.adx = function (c, n) {
    n = n || 14; var len = c.length, adx = new Array(len).fill(null), pdi = new Array(len).fill(null), mdi = new Array(len).fill(null);
    if (len < n * 2 + 1) { return { adx: adx, pdi: pdi, mdi: mdi }; }
    var trS = 0, pS = 0, mS = 0, dxs = [], t = G.tr(c), a = null;
    for (var i = 1; i < len; i++) {
      var up = c[i].h - c[i - 1].h, dn = c[i - 1].l - c[i].l, pdm = up > dn && up > 0 ? up : 0, mdm = dn > up && dn > 0 ? dn : 0;
      if (i <= n) { trS += t[i]; pS += pdm; mS += mdm; if (i < n) { continue; } }
      else { trS = trS - trS / n + t[i]; pS = pS - pS / n + pdm; mS = mS - mS / n + mdm; }
      var p = trS ? 100 * pS / trS : 0, m = trS ? 100 * mS / trS : 0, dx = p + m ? 100 * Math.abs(p - m) / (p + m) : 0;
      pdi[i] = p; mdi[i] = m; dxs.push(dx);
      if (dxs.length === n) { a = dxs.reduce(function (s, x) { return s + x; }, 0) / n; adx[i] = a; } else if (dxs.length > n) { a = (a * (n - 1) + dx) / n; adx[i] = a; }
    }
    return { adx: adx, pdi: pdi, mdi: mdi };
  };
  function last(a) { for (var i = a.length - 1; i >= 0; i--) { if (a[i] !== null && a[i] !== undefined) { return a[i]; } } return null; }
  G.last = last;

  /* ---------------- market structure ---------------- */
  G.swings = function (c, L) {
    L = L || 3; var hi = [], lo = [];
    for (var i = L; i < c.length - L; i++) {
      var h = true, l = true;
      for (var j = 1; j <= L; j++) { if (c[i - j].h > c[i].h || c[i + j].h >= c[i].h) { h = false; } if (c[i - j].l < c[i].l || c[i + j].l <= c[i].l) { l = false; } }
      if (h) { hi.push({ i: i, p: c[i].h, t: c[i].t }); } if (l) { lo.push({ i: i, p: c[i].l, t: c[i].t }); }
    }
    return { hi: hi, lo: lo };
  };
  /* trend from the last swings + break of structure (continuation) / change of character (reversal) on closes */
  G.structure = function (c, L) {
    var s = G.swings(c, L || 3), H = s.hi, Lo = s.lo, trend = 'range', events = [];
    if (H.length >= 2 && Lo.length >= 2) {
      var hh = H[H.length - 1].p > H[H.length - 2].p, hl = Lo[Lo.length - 1].p > Lo[Lo.length - 2].p;
      trend = hh && hl ? 'up' : !hh && !hl ? 'down' : 'range';
    }
    // walk forward: each close beyond the latest confirmed swing is a break
    var dir = trend === 'range' ? 0 : trend === 'up' ? 1 : -1, hiP = null, loP = null, hk = 0, lk = 0;
    for (var i = 0; i < c.length; i++) {
      while (hk < H.length && H[hk].i + 3 <= i) { hiP = H[hk]; hk++; }
      while (lk < Lo.length && Lo[lk].i + 3 <= i) { loP = Lo[lk]; lk++; }
      if (hiP && c[i].c > hiP.p && !hiP.broken) { hiP.broken = true; events.push({ type: dir === -1 ? 'CHoCH' : 'BOS', dir: 1, price: hiP.p, i: i, t: c[i].t }); dir = 1; }
      if (loP && c[i].c < loP.p && !loP.broken) { loP.broken = true; events.push({ type: dir === 1 ? 'CHoCH' : 'BOS', dir: -1, price: loP.p, i: i, t: c[i].t }); dir = -1; }
    }
    var lastEv = events[events.length - 1] || null;
    if (lastEv && trend === 'range') { trend = lastEv.dir > 0 ? 'up' : 'down'; }
    return { trend: trend, swings: s, events: events.slice(-12), last: lastEv,
      lastHigh: H.length ? H[H.length - 1] : null, lastLow: Lo.length ? Lo[Lo.length - 1] : null,
      label: H.length >= 2 && Lo.length >= 2 ? (H[H.length - 1].p > H[H.length - 2].p ? 'HH' : 'LH') + ' / ' + (Lo[Lo.length - 1].p > Lo[Lo.length - 2].p ? 'HL' : 'LL') : '—' };
  };

  /* ---------------- smart money concepts ---------------- */
  /* Fair value gaps: three-candle imbalance still not filled by later prices */
  G.fvg = function (c, atrv, maxN) {
    var out = [], min = (atrv || 0) * 0.1;
    for (var i = 2; i < c.length; i++) {
      if (c[i].l > c[i - 2].h && c[i].l - c[i - 2].h > min) { out.push({ dir: 1, top: c[i].l, bot: c[i - 2].h, i: i - 1, t: c[i - 1].t }); }
      if (c[i].h < c[i - 2].l && c[i - 2].l - c[i].h > min) { out.push({ dir: -1, top: c[i - 2].l, bot: c[i].h, i: i - 1, t: c[i - 1].t }); }
    }
    return out.filter(function (g) {
      for (var k = g.i + 2; k < c.length; k++) { if (g.dir > 0 ? c[k].l <= g.bot : c[k].h >= g.top) { return false; } }
      return true;
    }).slice(-(maxN || 6));
  };
  /* Order blocks: the last opposite candle before an impulsive move (>= 1.5 ATR in 3 candles) that is still not broken */
  G.orderBlocks = function (c, atr, maxN) {
    var out = [];
    for (var i = 1; i < c.length - 3; i++) {
      var a = atr[i]; if (!a) { continue; }
      var moveUp = Math.max(c[i + 1].h, c[i + 2].h, c[i + 3].h) - c[i].h, moveDn = c[i].l - Math.min(c[i + 1].l, c[i + 2].l, c[i + 3].l);
      if (c[i].c < c[i].o && moveUp > 1.5 * a && c[i + 1].c > c[i].h) { out.push({ dir: 1, top: c[i].h, bot: c[i].l, i: i, t: c[i].t }); }
      if (c[i].c > c[i].o && moveDn > 1.5 * a && c[i + 1].c < c[i].l) { out.push({ dir: -1, top: c[i].h, bot: c[i].l, i: i, t: c[i].t }); }
    }
    return out.filter(function (b) {
      for (var k = b.i + 1; k < c.length; k++) { if (b.dir > 0 ? c[k].c < b.bot : c[k].c > b.top) { return false; } }
      return true;
    }).slice(-(maxN || 4));
  };
  /* Equal highs / lows: swing points within tolerance = resting liquidity */
  G.equalLevels = function (sw, tol) {
    function grp(list, kind) {
      var out = [];
      for (var i = 0; i < list.length; i++) for (var j = i + 1; j < list.length; j++) {
        if (Math.abs(list[i].p - list[j].p) <= tol) { out.push({ kind: kind, p: (list[i].p + list[j].p) / 2, a: list[i], b: list[j] }); }
      }
      return out;
    }
    return grp(sw.hi.slice(-12), 'EQH').concat(grp(sw.lo.slice(-12), 'EQL'));
  };
  /* Liquidity sweep on the last closed candles: wick through a swing, close back inside */
  G.sweeps = function (c, sw, look) {
    var out = [], n = c.length;
    for (var i = Math.max(1, n - (look || 5)); i < n; i++) {
      sw.hi.forEach(function (s) { if (s.i < i - 2 && c[i].h > s.p && c[i].c < s.p) { out.push({ dir: -1, level: s.p, i: i, t: c[i].t, kind: 'buy-side' }); } });
      sw.lo.forEach(function (s) { if (s.i < i - 2 && c[i].l < s.p && c[i].c > s.p) { out.push({ dir: 1, level: s.p, i: i, t: c[i].t, kind: 'sell-side' }); } });
    }
    return out;
  };
  /* Candle patterns on the last closed candle */
  G.patterns = function (c) {
    var n = c.length, out = []; if (n < 3) { return out; }
    var a = c[n - 2], b = c[n - 1], body = Math.abs(b.c - b.o), range = b.h - b.l || 1e-9, up = b.h - Math.max(b.o, b.c), dn = Math.min(b.o, b.c) - b.l;
    if (b.c > b.o && a.c < a.o && b.c >= a.o && b.o <= a.c) { out.push({ dir: 1, name: 'Bullish engulfing' }); }
    if (b.c < b.o && a.c > a.o && b.c <= a.o && b.o >= a.c) { out.push({ dir: -1, name: 'Bearish engulfing' }); }
    if (dn > 2 * body && dn > 0.55 * range) { out.push({ dir: 1, name: 'Bullish pin bar' }); }
    if (up > 2 * body && up > 0.55 * range) { out.push({ dir: -1, name: 'Bearish pin bar' }); }
    return out;
  };
  /* Support / resistance: clusters of swing points */
  G.levels = function (sw, tol, price) {
    var pts = sw.hi.map(function (x) { return x.p; }).concat(sw.lo.map(function (x) { return x.p; })).sort(function (x, y) { return x - y; }), cl = [];
    pts.forEach(function (p) { var g = cl[cl.length - 1]; if (g && p - g.p <= tol) { g.n++; g.sum += p; g.p = g.sum / g.n; } else { cl.push({ p: p, sum: p, n: 1 }); } });
    cl = cl.map(function (g) { return { p: g.p, strength: g.n }; });
    return { support: cl.filter(function (g) { return g.p < price; }).sort(function (x, y) { return y.p - x.p; }).slice(0, 4),
             resistance: cl.filter(function (g) { return g.p > price; }).sort(function (x, y) { return x.p - y.p; }).slice(0, 4) };
  };
  /* Dealing range of the last swing high and low: premium above 50%, discount below */
  G.premiumDiscount = function (st, price) {
    if (!st.lastHigh || !st.lastLow) { return null; }
    var hi = Math.max(st.lastHigh.p, price), lo = Math.min(st.lastLow.p, price), eq = (hi + lo) / 2, pos = hi > lo ? (price - lo) / (hi - lo) : 0.5;
    return { hi: hi, lo: lo, eq: eq, pos: pos, zone: pos > 0.55 ? 'premium' : pos < 0.45 ? 'discount' : 'equilibrium' };
  };

  /* ---------------- one timeframe ---------------- */
  G.analyze = function (c) {
    if (!c || c.length < 60) { return null; }
    var cl = c.map(function (x) { return x.c; }), price = cl[cl.length - 1], atrA = G.atr(c, 14), atr = last(atrA);
    var e20 = last(G.ema(cl, 20)), e50 = last(G.ema(cl, 50)), e100 = last(G.ema(cl, 100)), e200 = last(G.ema(cl, 200));
    var r = last(G.rsi(cl, 14)), m = G.macd(cl), sr = G.stochRsi(cl), ad = G.adx(c, 14), st = G.structure(c, 3);
    var tol = atr * 0.35, emaUp = e20 && e50 && e20 > e50 && (!e100 || e50 > e100) && (!e200 || e100 > e200), emaDn = e20 && e50 && e20 < e50 && (!e100 || e50 < e100) && (!e200 || e100 < e200);
    var hist = last(m.hist), adx = last(ad.adx), pdi = last(ad.pdi), mdi = last(ad.mdi);
    /* weighted score: trend 45%, momentum 35%, location 20% (all from real OHLC) */
    var score = 0, why = [];
    function add(v, w, txt) { score += v * w; if (v) { why.push((v > 0 ? '▲ ' : '▼ ') + txt); } }
    add(st.trend === 'up' ? 1 : st.trend === 'down' ? -1 : 0, 20, 'structure ' + st.label);
    add(emaUp ? 1 : emaDn ? -1 : 0, 15, 'EMA 20/50/100/200 alignment');
    add(e200 ? (price > e200 ? 1 : -1) : 0, 10, 'price vs EMA200');
    add(r > 55 ? 1 : r < 45 ? -1 : 0, 12, 'RSI ' + (r || 0).toFixed(1));
    add(hist > 0 ? 1 : hist < 0 ? -1 : 0, 12, 'MACD histogram');
    add(adx > 20 ? (pdi > mdi ? 1 : -1) : 0, 11, 'ADX ' + (adx || 0).toFixed(0) + ' (DI)');
    add(st.last ? st.last.dir : 0, 20, st.last ? st.last.type + (st.last.dir > 0 ? ' up' : ' down') : '');
    var bias = score >= 25 ? 'BUY' : score <= -25 ? 'SELL' : 'NEUTRAL';
    var sw = st.swings;
    return {
      price: price, atr: atr, ema: { e20: e20, e50: e50, e100: e100, e200: e200 }, rsi: r, macd: { line: last(m.line), signal: last(m.signal), hist: hist },
      stoch: { k: last(sr.k), d: last(sr.d) }, adx: { adx: adx, pdi: pdi, mdi: mdi }, structure: st, score: Math.round(score), bias: bias, why: why,
      emaAlign: emaUp ? 'bullish' : emaDn ? 'bearish' : 'mixed', momentum: hist > 0 && r > 50 ? 'bullish' : hist < 0 && r < 50 ? 'bearish' : 'mixed',
      levels: G.levels(sw, tol, price), fvg: G.fvg(c, atr), ob: G.orderBlocks(c, atrA), eq: G.equalLevels(sw, atr * 0.15),
      sweeps: G.sweeps(c, sw, 5), patterns: G.patterns(c), pd: G.premiumDiscount(st, price)
    };
  };

  /* overall bias from several timeframes (higher timeframes weigh more) */
  G.WEIGHTS = { '5m': 1, '15m': 1.5, '30m': 1.5, '1h': 2, '4h': 3, '1d': 3 };
  G.overall = function (byTf) {
    var s = 0, w = 0; Object.keys(G.WEIGHTS).forEach(function (k) { var a = byTf[k]; if (a) { s += a.score * G.WEIGHTS[k]; w += G.WEIGHTS[k]; } });
    var v = w ? s / w : 0; return { score: Math.round(v), bias: v >= 20 ? 'BUY' : v <= -20 ? 'SELL' : 'NEUTRAL' };
  };

  /* ---------------- buy / sell zones ---------------- */
  /* candidate areas from real structure: order blocks, fair value gaps, support/resistance; ranked by confluence */
  G.zones = function (a, ctx) {
    var price = a.price, atr = a.atr, buy = [], sell = [];
    function push(list, top, bot, src) {
      var mid = (top + bot) / 2, z = list.find(function (x) { return Math.abs((x.top + x.bot) / 2 - mid) < atr * 0.6; });
      if (z) { z.top = Math.max(z.top, top); z.bot = Math.min(z.bot, bot); z.src.push(src); } else { list.push({ top: top, bot: bot, src: [src] }); }
    }
    a.ob.forEach(function (o) { if (o.dir > 0 && o.top < price) { push(buy, o.top, o.bot, 'Bullish order block'); } if (o.dir < 0 && o.bot > price) { push(sell, o.top, o.bot, 'Bearish order block'); } });
    a.fvg.forEach(function (g) { if (g.dir > 0 && g.top < price) { push(buy, g.top, g.bot, 'Bullish FVG'); } if (g.dir < 0 && g.bot > price) { push(sell, g.top, g.bot, 'Bearish FVG'); } });
    a.levels.support.forEach(function (l) { push(buy, l.p + atr * 0.15, l.p - atr * 0.15, 'Support x' + l.strength); });
    a.levels.resistance.forEach(function (l) { push(sell, l.p + atr * 0.15, l.p - atr * 0.15, 'Resistance x' + l.strength); });
    (ctx && ctx.pdl ? [['PDL', ctx.pdl, buy], ['PWL', ctx.pwl, buy], ['PDH', ctx.pdh, sell], ['PWH', ctx.pwh, sell]] : []).forEach(function (x) {
      if (!x[1]) { return; } if (x[2] === buy && x[1] < price) { push(buy, x[1] + atr * 0.15, x[1] - atr * 0.15, x[0]); } if (x[2] === sell && x[1] > price) { push(sell, x[1] + atr * 0.15, x[1] - atr * 0.15, x[0]); } });
    if (a.pd) {
      buy.forEach(function (z) { if ((z.top + z.bot) / 2 < a.pd.eq) { z.src.push('Discount'); } });
      sell.forEach(function (z) { if ((z.top + z.bot) / 2 > a.pd.eq) { z.src.push('Premium'); } });
    }
    function rank(list, dir) {
      return list.filter(function (z) { return Math.abs((z.top + z.bot) / 2 - price) < atr * 8; })
        .map(function (z) { z.score = z.src.length; z.dist = Math.abs((z.top + z.bot) / 2 - price) / atr; return z; })
        .sort(function (x, y) { return dir > 0 ? y.top - x.top : x.bot - y.bot; }).slice(0, 3)
        .map(function (z, k) { return { n: k + 1, top: z.top, bot: z.bot, src: z.src, score: z.score, dist: z.dist }; });
    }
    var B = rank(buy, 1), S = rank(sell, -1);
    return { buy: B, sell: S,
      buyInvalid: B.length ? B[B.length - 1].bot - atr * 0.5 : null, sellInvalid: S.length ? S[S.length - 1].top + atr * 0.5 : null };
  };

  /* ---------------- trade setups ---------------- */
  G.STYLES = { scalp: { entry: '5m', confirm: '15m', expire: 12 }, intraday: { entry: '15m', confirm: '1h', expire: 16 }, swing: { entry: '4h', confirm: '1d', expire: 10 } };
  G.setup = function (style, byTf, ctx) {
    var S = G.STYLES[style], e = byTf[S.entry], h = byTf[S.confirm];
    if (!e || !h) { return { style: style, trade: false, reason: 'Not enough data' }; }
    var dir = h.bias === 'BUY' ? 1 : h.bias === 'SELL' ? -1 : 0, checks = [], score = 0;
    function chk(ok, w, txt) { checks.push({ ok: !!ok, w: w, txt: txt }); if (ok) { score += w; } }
    if (!dir) { return { style: style, trade: false, reason: 'Higher timeframe (' + S.confirm + ') is neutral', checks: [] }; }
    var z = G.zones(e, ctx), zone = dir > 0 ? z.buy[0] : z.sell[0], atr = e.atr, price = e.price;
    chk(true, 25, S.confirm + ' bias ' + h.bias + ' (score ' + h.score + ')');
    chk(e.structure.trend === (dir > 0 ? 'up' : 'down') || (e.structure.last && e.structure.last.dir === dir), 20, S.entry + ' structure agrees (' + e.structure.label + (e.structure.last ? ', last ' + e.structure.last.type : '') + ')');
    chk(zone && zone.dist < 1.5, 15, 'Price near a ' + (dir > 0 ? 'buy' : 'sell') + ' zone' + (zone ? ' (' + zone.src.join(' + ') + ')' : ''));
    chk(e.patterns.some(function (p) { return p.dir === dir; }) || e.sweeps.some(function (s) { return s.dir === dir; }), 15, 'Trigger: ' + (e.patterns.concat(e.sweeps.map(function (s) { return { dir: s.dir, name: s.kind + ' liquidity sweep' }; })).filter(function (p) { return p.dir === dir; }).map(function (p) { return p.name; }).join(', ') || 'rejection / engulfing / sweep'));
    chk(dir > 0 ? e.rsi > 40 && e.rsi < 70 : e.rsi < 60 && e.rsi > 30, 10, 'RSI ' + (e.rsi || 0).toFixed(1) + ' not stretched');
    chk(e.pd && (dir > 0 ? e.pd.zone !== 'premium' : e.pd.zone !== 'discount'), 15, 'Location: ' + (e.pd ? e.pd.zone : 'n/a'));
    var trade = score >= 60 && !!zone;
    var entryTop = zone ? Math.min(zone.top, dir > 0 ? price : Infinity) : price, entryBot = zone ? Math.max(zone.bot, dir < 0 ? price : -Infinity) : price;
    if (zone && dir > 0) { entryTop = Math.min(zone.top, price); entryBot = zone.bot; }
    if (zone && dir < 0) { entryBot = Math.max(zone.bot, price); entryTop = zone.top; }
    var entry = (entryTop + entryBot) / 2;
    var sl = dir > 0 ? entryBot - atr * 0.5 : entryTop + atr * 0.5;
    if (dir > 0 && e.structure.lastLow && e.structure.lastLow.p < entryBot && entryBot - e.structure.lastLow.p < atr * 2) { sl = Math.min(sl, e.structure.lastLow.p - atr * 0.2); }
    if (dir < 0 && e.structure.lastHigh && e.structure.lastHigh.p > entryTop && e.structure.lastHigh.p - entryTop < atr * 2) { sl = Math.max(sl, e.structure.lastHigh.p + atr * 0.2); }
    var R = Math.abs(entry - sl);
    /* targets: nearest liquidity / opposite levels beyond 1R, else multiples of R */
    var opp = (dir > 0 ? e.levels.resistance.map(function (l) { return l.p; }).concat(e.eq.filter(function (q) { return q.kind === 'EQH'; }).map(function (q) { return q.p; }), [ctx && ctx.pdh, ctx && ctx.pwh])
                       : e.levels.support.map(function (l) { return l.p; }).concat(e.eq.filter(function (q) { return q.kind === 'EQL'; }).map(function (q) { return q.p; }), [ctx && ctx.pdl, ctx && ctx.pwl]))
      .filter(function (p) { return p && (dir > 0 ? p > entry + R : p < entry - R); }).sort(function (x, y) { return dir > 0 ? x - y : y - x; });
    var tp1 = opp[0] || entry + dir * 1.5 * R, tp2 = opp[1] || entry + dir * 2.5 * R, tp3 = opp[2] || entry + dir * 4 * R;
    if (dir > 0) { tp2 = Math.max(tp2, tp1 + R * 0.5); tp3 = Math.max(tp3, tp2 + R * 0.5); } else { tp2 = Math.min(tp2, tp1 - R * 0.5); tp3 = Math.min(tp3, tp2 - R * 0.5); }
    var liq = dir > 0 ? (e.eq.filter(function (q) { return q.kind === 'EQH' && q.p > price; })[0] || (e.structure.lastHigh && e.structure.lastHigh.p > price ? { p: e.structure.lastHigh.p } : null))
                      : (e.eq.filter(function (q) { return q.kind === 'EQL' && q.p < price; })[0] || (e.structure.lastLow && e.structure.lastLow.p < price ? { p: e.structure.lastLow.p } : null));
    return {
      style: style, trade: trade, dir: dir > 0 ? 'BUY' : 'SELL', entryTf: S.entry, confirmTf: S.confirm, score: score, checks: checks,
      entryTop: entryTop, entryBot: entryBot, entry: entry, sl: sl, tp: [tp1, tp2, tp3], rr: [tp1, tp2, tp3].map(function (t) { return Math.abs(t - entry) / (R || 1e-9); }),
      liquidity: liq ? liq.p : null, structure: e.structure.label + ' · ' + e.structure.trend, expireBars: S.expire,
      confirm: 'A ' + S.entry + ' candle closing ' + (dir > 0 ? 'bullish (engulfing or pin bar) inside the entry zone' : 'bearish (engulfing or pin bar) inside the entry zone'),
      invalid: [S.entry + ' close ' + (dir > 0 ? 'below ' : 'above ') + 'the stop loss', S.confirm + ' bias turns ' + (dir > 0 ? 'SELL' : 'BUY'), 'No entry within ' + S.expire + ' candles of ' + S.entry],
      reason: trade ? '' : 'Confluence ' + score + '/100 (need 60) — wait for confirmation'
    };
  };

  /* ---------------- risk management ---------------- */
  G.position = function (o) {
    var capital = +o.capital, riskPct = +o.riskPct, entry = +o.entry, sl = +o.sl, tp = +o.tp, lev = +o.leverage || 1;
    var cs = +o.contractSize || 100, step = +o.volumeStep || 0.01, minV = +o.minVolume || 0.01;
    if (!(capital > 0) || !(riskPct > 0) || !(entry > 0) || !(sl > 0) || entry === sl) { return { error: 'Check capital, risk, entry and stop loss' }; }
    var dir = o.direction === 'SELL' ? -1 : 1;
    if ((dir > 0 && sl >= entry) || (dir < 0 && sl <= entry)) { return { error: 'Stop loss must be ' + (dir > 0 ? 'below' : 'above') + ' the entry for a ' + (dir > 0 ? 'BUY' : 'SELL') }; }
    var maxLoss = capital * riskPct / 100, dist = Math.abs(entry - sl), perLot = dist * cs, raw = maxLoss / perLot;
    var lots = Math.floor(raw / step + 1e-9) * step, belowMin = lots < minV; if (belowMin) { lots = minV; }
    lots = +lots.toFixed(Math.max(0, Math.round(-Math.log10(step))));
    var loss = lots * perLot, profit = tp > 0 ? lots * Math.abs(tp - entry) * cs : null, margin = lots * cs * entry / lev;
    var liqMove = lots > 0 ? capital / (lots * cs) : null;           // price move that would wipe the whole capital
    var warn = [];
    if (lev >= 50) { warn.push('Very high leverage: a small move can wipe the account.'); }
    if (belowMin) { warn.push('The minimum lot (' + minV + ') risks ' + loss.toFixed(2) + ' = ' + (loss / capital * 100).toFixed(1) + '% of capital.'); }
    if (margin > capital) { warn.push('Not enough capital for this margin at ' + lev + 'x.'); }
    return { maxLoss: maxLoss, lots: lots, loss: loss, profit: profit, rr: profit !== null ? profit / loss : null, margin: margin,
      liqPrice: liqMove ? entry - dir * liqMove : null, riskOfCapital: loss / capital * 100, warnings: warn };
  };

  /* ---------------- helpers ---------------- */
  G.session = function (d) {
    var day = d.getUTCDay(), h = d.getUTCHours() + d.getUTCMinutes() / 60;
    if (day === 6 || (day === 0 && h < 22) || (day === 5 && h >= 21)) { return { open: false, name: 'Closed (weekend)' } ; }
    if (h >= 21 && h < 22) { return { open: false, name: 'Daily break' }; }
    var s = []; if (h >= 23 || h < 8) { s.push('Asia'); } if (h >= 7 && h < 16) { s.push('London'); } if (h >= 12 && h < 21) { s.push('New York'); }
    return { open: true, name: s.join(' + ') || 'Asia' };
  };

  if (typeof module !== 'undefined' && module.exports) { module.exports = G; } else { root.GV = G; }
})(this);
