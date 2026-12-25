"use strict";
// Trading Bots Marketplace: single-file app (server + UI). Zero dependencies. Node >= 18.
const http = require("http");
const crypto = require("crypto");
const PORT = Number(process.env.PORT) || 3000;

const BOTS = [
  { id: "orb-gold-v3", name: "ORB Gold Scalper Pro", pair: "XAUUSD", category: "Gold/Commodities", strategy: "Opening Range Breakout", timeframe: "5m", winRate: 68.4, monthlyRoi: 14.2, maxDrawdown: 5.8, risk: "Medium", price: 49, stopLoss: 0.8, takeProfit: 2.1, description: "Trades London and New York opening-range breakouts on gold, with ATR-based stop-loss protection.", equityCurve: [10000, 10240, 10180, 10510, 10790, 10650, 11020, 11180, 11090, 11420] },
  { id: "btc-trend-alpha", name: "TrendAlpha Crypto", pair: "BTC/USDT", category: "Crypto", strategy: "Trend Following", timeframe: "1H", winRate: 59.2, monthlyRoi: 22.7, maxDrawdown: 11.4, risk: "High", price: 59, stopLoss: 1.8, takeProfit: 4.5, description: "EMA ribbon breakout with volume-weighted momentum, built to ride multi-day Bitcoin swings.", equityCurve: [10000, 9850, 10420, 10980, 10610, 11340, 11890, 11520, 12050, 12270] },
  { id: "eurusd-mean-rev", name: "London Mean Reversion", pair: "EUR/USD", category: "Forex", strategy: "Mean Reversion", timeframe: "15m", winRate: 74.1, monthlyRoi: 7.8, maxDrawdown: 3.1, risk: "Low", price: 29, stopLoss: 0.5, takeProfit: 1.0, description: "Fades overextended Bollinger Band moves during quiet Asian and early European sessions.", equityCurve: [10000, 10090, 10180, 10140, 10290, 10380, 10490, 10560, 10690, 10780] },
  { id: "aapl-orb-momentum", name: "Equities ORB Runner", pair: "AAPL", category: "Stocks", strategy: "Opening Range Breakout", timeframe: "15m", winRate: 64.0, monthlyRoi: 10.5, maxDrawdown: 4.6, risk: "Medium", price: 39, stopLoss: 1.0, takeProfit: 2.5, description: "Trades the first 30-minute range breakout on large US tech stocks, with trailing breakeven stops.", equityCurve: [10000, 10150, 10080, 10320, 10490, 10610, 10540, 10780, 10910, 11050] },
  { id: "eth-grid-vault", name: "Neutral Grid Engine", pair: "ETH/USDT", category: "Crypto", strategy: "Grid Trading", timeframe: "30m", winRate: 81.5, monthlyRoi: 9.4, maxDrawdown: 6.2, risk: "Low", price: 35, stopLoss: 2.5, takeProfit: 1.2, description: "Places staggered buy and sell limit orders across sideways channels to collect range volatility.", equityCurve: [10000, 10120, 10210, 10340, 10280, 10450, 10610, 10720, 10830, 10940] },
  { id: "gbpjpy-scalp-fx", name: "Beast Breakout Scalper", pair: "GBP/JPY", category: "Forex", strategy: "Scalping", timeframe: "5m", winRate: 62.8, monthlyRoi: 18.6, maxDrawdown: 9.3, risk: "High", price: 55, stopLoss: 0.9, takeProfit: 2.0, description: "Fast momentum scalper targeting liquidity sweeps on GBP/JPY during session overlaps.", equityCurve: [10000, 10310, 10190, 10640, 10510, 10980, 11240, 11080, 11590, 11860] }
];

// Per-visitor paper deployments, kept in memory (reset on restart). Visitors are told apart by a random id the browser sends.
const MAX_SESSIONS = 2000, MAX_DEPS = 10, TICK = 5000, RUN = "RUNNING (PAPER)";
const sessions = new Map();
function getSession(sid) {
  let s = sessions.get(sid);
  if (s) sessions.delete(sid);
  else { if (sessions.size >= MAX_SESSIONS) sessions.delete(sessions.keys().next().value); s = { deps: [] }; }
  sessions.set(sid, s);
  return s;
}
function mulberry(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// Simulated random walk: every 5s the open paper position moves; it closes when stop-loss or take-profit is hit.
function advance(d, now) {
  let n = 0;
  while (d.status === RUN && d.next <= now && n < 500) {
    d.pct += (d.rand() - 0.5) * 0.2 + d.bias; d.next += TICK; n++;
    if (d.pct <= -d.stopLoss) { d.pct = -d.stopLoss; d.status = "CLOSED: STOP-LOSS HIT"; }
    else if (d.pct >= d.takeProfit) { d.pct = d.takeProfit; d.status = "CLOSED: TAKE-PROFIT HIT"; }
  }
  if (d.status === RUN && d.next <= now) d.next = now + TICK;
}
function pub(d) {
  return { id: d.id, botId: d.botId, name: d.name, pair: d.pair, strategy: d.strategy, capital: d.capital, stopLoss: d.stopLoss, takeProfit: d.takeProfit, status: d.status, pct: +d.pct.toFixed(2), pnl: +(d.capital * d.pct / 100).toFixed(2), deployedAt: d.deployedAt };
}
function list(s) { const now = Date.now(); s.deps.forEach(d => advance(d, now)); return s.deps.map(pub); }

function json(res, code, obj) { res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }); res.end(JSON.stringify(obj)); }
function readBody(req) {
  return new Promise((ok, no) => {
    let b = "", size = 0, dead = false;
    req.on("data", c => { if (dead) return; size += c.length; if (size > 10000) { dead = true; no(Object.assign(new Error("Request too large"), { code: 413 })); return; } b += c; });
    req.on("end", () => { if (dead) return; if (!b) return ok({}); try { ok(JSON.parse(b)); } catch (e) { no(Object.assign(new Error("Invalid JSON"), { code: 400 })); } });
    req.on("error", no);
  });
}
function num(v, def, min, max, label) {
  if (v === undefined || v === null || v === "") return { v: def };
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) return { err: label + " must be between " + min + " and " + max };
  return { v: n };
}

async function api(req, res, p) {
  if (p === "/api/health") return json(res, 200, { status: "ok", time: new Date().toISOString() });
  if (p === "/api/bots") return req.method === "GET" ? json(res, 200, BOTS) : json(res, 405, { error: "Method not allowed" });
  const m = /^\/api\/deployments(?:\/([\w-]+))?$/.exec(p);
  if (!m) return json(res, 404, { error: "Not found" });
  const sid = String(req.headers["x-session-id"] || "");
  if (!/^[A-Za-z0-9-]{8,64}$/.test(sid)) return json(res, 400, { error: "Missing or invalid session id" });
  const s = getSession(sid);
  if (!m[1] && req.method === "GET") return json(res, 200, list(s));
  if (!m[1] && req.method === "POST") {
    const body = await readBody(req);
    const bot = BOTS.find(b => b.id === body.botId);
    if (!bot) return json(res, 404, { error: "Bot not found" });
    if (s.deps.length >= MAX_DEPS) return json(res, 400, { error: "Limit of " + MAX_DEPS + " paper bots reached. Stop one first." });
    const cap = num(body.capital, 1000, 100, 1000000, "Capital");
    const sl = num(body.stopLoss, bot.stopLoss, 0.1, 20, "Stop-loss");
    const tp = num(body.takeProfit, bot.takeProfit, 0.1, 50, "Take-profit");
    const bad = cap.err || sl.err || tp.err;
    if (bad) return json(res, 400, { error: bad });
    const seed = crypto.randomBytes(4).readUInt32LE(0);
    const d = { id: crypto.randomUUID(), botId: bot.id, name: bot.name, pair: bot.pair, strategy: bot.strategy, capital: cap.v, stopLoss: sl.v, takeProfit: tp.v, status: RUN, pct: 0, bias: (bot.winRate - 55) / 100 * 0.02, rand: mulberry(seed), next: Date.now() + TICK, deployedAt: new Date().toISOString() };
    s.deps.unshift(d);
    return json(res, 201, { deployment: pub(d), deployments: list(s) });
  }
  if (m[1] && req.method === "DELETE") {
    const i = s.deps.findIndex(d => d.id === m[1]);
    if (i < 0) return json(res, 404, { error: "Deployment not found" });
    s.deps.splice(i, 1);
    return json(res, 200, { success: true, deployments: list(s) });
  }
  return json(res, 405, { error: "Method not allowed" });
}

const HTML = String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Trading Bots Marketplace</title>
<style>
:root{--bg:#0b0f17;--surface:#121826;--hover:#182032;--border:#232f46;--text:#e6edf7;--muted:#8b9bb4;--accent:#3b82f6;--accent2:#2563eb;--green:#10b981;--amber:#f59e0b;--red:#ef4444}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:var(--bg);color:var(--text);min-height:100vh}
header{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:16px 24px;border-bottom:1px solid var(--border);background:rgba(11,15,23,.92);position:sticky;top:0;z-index:20}
.brand{display:flex;align-items:center;gap:12px;font-weight:700;font-size:1.1rem;flex-wrap:wrap}
.pill{display:inline-flex;align-items:center;gap:6px;font-size:.75rem;color:var(--green);background:rgba(16,185,129,.12);border:1px solid rgba(16,185,129,.3);padding:4px 10px;border-radius:999px;font-weight:500}
.dot{width:7px;height:7px;border-radius:50%;background:var(--green);box-shadow:0 0 8px var(--green)}
.nav{display:flex;gap:8px}
button{cursor:pointer;border:none;font:inherit;font-weight:600;border-radius:8px;transition:all .15s}
button:focus-visible,input:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.tab{background:var(--surface);color:var(--text);border:1px solid var(--border);padding:8px 14px;font-size:.875rem}
.tab.active,.tab:hover{border-color:var(--accent);background:rgba(59,130,246,.12)}
.container{max-width:1200px;margin:0 auto;padding:24px 18px 40px}
.banner{background:rgba(245,158,11,.1);border:1px solid rgba(245,158,11,.3);color:#f5c76b;border-radius:10px;padding:10px 14px;font-size:.82rem;margin-bottom:18px}
.controls{display:flex;flex-wrap:wrap;gap:14px;justify-content:space-between;align-items:center;margin-bottom:22px}
.search{background:var(--surface);border:1px solid var(--border);color:var(--text);padding:10px 14px;border-radius:8px;min-width:min(260px,100%);flex:1 1 260px;font-size:.9rem}
.filters{display:flex;flex-wrap:wrap;gap:8px}
.fp{background:var(--surface);color:var(--muted);border:1px solid var(--border);padding:7px 13px;border-radius:999px;font-size:.82rem}
.fp.active{background:var(--accent);color:#fff;border-color:var(--accent)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(320px,100%),1fr));gap:18px}
.card{background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:20px;display:flex;flex-direction:column;gap:14px}
.card:hover{border-color:#36476a}
.ch{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
.bn{font-size:1.05rem;font-weight:700}.bm{font-size:.82rem;color:var(--muted);margin-top:3px}
.badge{font-size:.72rem;padding:3px 8px;border-radius:6px;font-weight:600;text-transform:uppercase;white-space:nowrap}
.r-Low,.s-run,.s-tp{background:rgba(16,185,129,.15);color:var(--green)}
.r-Medium{background:rgba(245,158,11,.15);color:var(--amber)}
.r-High,.s-sl{background:rgba(239,68,68,.15);color:var(--red)}
.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;background:var(--bg);padding:12px;border-radius:8px;border:1px solid var(--border)}
.sl{font-size:.72rem;color:var(--muted)}.sv{font-size:.98rem;font-weight:700;margin-top:2px}
.green{color:var(--green)}.red{color:var(--red)}
.cf{display:flex;justify-content:space-between;align-items:center;margin-top:auto}
.price{font-size:1.1rem;font-weight:700}.price span{font-size:.78rem;color:var(--muted);font-weight:400}
.bg{display:flex;gap:8px}
.btn-p{background:var(--accent);color:#fff;padding:8px 13px;font-size:.82rem}.btn-p:hover{background:var(--accent2)}.btn-p:disabled{opacity:.6;cursor:wait}
.btn-s{background:transparent;color:var(--text);border:1px solid var(--border);padding:8px 12px;font-size:.82rem}.btn-s:hover{background:var(--hover)}
.btn-d{background:rgba(239,68,68,.15);color:var(--red);border:1px solid rgba(239,68,68,.3);padding:7px 12px;font-size:.8rem}
.tw{background:var(--surface);border:1px solid var(--border);border-radius:12px;overflow-x:auto}
table{width:100%;border-collapse:collapse;min-width:680px}
th,td{padding:14px 16px;text-align:left;border-bottom:1px solid var(--border);font-size:.88rem}
th{color:var(--muted);font-size:.76rem;text-transform:uppercase;letter-spacing:.04em}
tr:last-child td{border-bottom:none}
.empty{text-align:center;padding:44px 20px;color:var(--muted)}
.mb{position:fixed;inset:0;background:rgba(0,0,0,.72);display:none;align-items:center;justify-content:center;padding:16px;z-index:50}
.mb.open{display:flex}
.modal{background:var(--surface);border:1px solid var(--border);border-radius:14px;width:100%;max-width:580px;max-height:100%;overflow:auto;padding:22px;display:flex;flex-direction:column;gap:14px}
.mh{display:flex;justify-content:space-between;align-items:flex-start}
.x{background:transparent;color:var(--muted);font-size:1.5rem;line-height:1;padding:0 6px}
canvas{width:100%;height:160px;background:var(--bg);border:1px solid var(--border);border-radius:8px}
.fg{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.fld label{display:block;font-size:.75rem;color:var(--muted);margin-bottom:5px}
.fld input{width:100%;background:var(--bg);border:1px solid var(--border);color:var(--text);padding:8px 10px;border-radius:6px;font-size:.88rem}
.hidden{display:none!important}
#toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);background:#1b2438;border:1px solid var(--border);padding:10px 18px;border-radius:99px;font-size:.88rem;z-index:80;display:none;max-width:90%}
#toast.on{display:block}#toast.err{border-color:var(--red);color:#ffb4a9}
footer{max-width:1200px;margin:0 auto;padding:0 18px 40px;font-size:.78rem;color:var(--muted)}
@media(max-width:520px){.fg{grid-template-columns:1fr}header{padding:12px 14px}}
</style>
</head>
<body>
<header>
  <div class="brand"><span>⚡ Trading Bots Marketplace</span><span class="pill"><span class="dot"></span>Paper engine live</span></div>
  <div class="nav">
    <button id="tab-market" class="tab active">Marketplace</button>
    <button id="tab-port" class="tab">My deployments (<span id="dep-count">0</span>)</button>
  </div>
</header>
<main class="container">
  <div class="banner">Demo with fictional bots and simulated results. Deployments are paper trades only, and no real money or exchange is involved. Not financial advice.</div>
  <section id="view-market">
    <div class="controls">
      <input id="search" class="search" type="search" placeholder="Search bots, pairs (XAUUSD, BTC), strategies" aria-label="Search bots">
      <div class="filters" id="filters">
        <button class="fp active" data-cat="All">All</button>
        <button class="fp" data-cat="Gold/Commodities">Gold</button>
        <button class="fp" data-cat="Forex">Forex</button>
        <button class="fp" data-cat="Crypto">Crypto</button>
        <button class="fp" data-cat="Stocks">Stocks</button>
      </div>
    </div>
    <div id="bot-grid" class="grid"><div class="empty">Loading bots…</div></div>
  </section>
  <section id="view-port" class="hidden">
    <div class="tw"><table>
      <thead><tr><th>Bot</th><th>Pair</th><th>Paper capital</th><th>SL / TP</th><th>Simulated P&amp;L</th><th>Status</th><th>Action</th></tr></thead>
      <tbody id="dep-body"></tbody>
    </table></div>
  </section>
</main>
<footer>Past performance, simulated or otherwise, does not predict future results. Listed prices are demo prices and nothing here can be purchased.</footer>

<div id="mb" class="mb" role="dialog" aria-modal="true" aria-labelledby="m-name">
  <div class="modal">
    <div class="mh"><div><h2 id="m-name" style="font-size:1.25rem"></h2><p id="m-meta" class="bm"></p></div><button id="m-x" class="x" aria-label="Close">&times;</button></div>
    <p id="m-desc" style="font-size:.88rem;color:var(--muted);line-height:1.5"></p>
    <div><div class="sl" style="margin-bottom:6px">Sample backtest equity curve ($10,000 start, fictional)</div><canvas id="eq"></canvas></div>
    <div class="fg">
      <div class="fld"><label for="in-cap">Paper capital ($)</label><input id="in-cap" type="number" min="100" max="1000000" step="100" value="1000"></div>
      <div class="fld"><label for="in-sl">Stop-loss (%)</label><input id="in-sl" type="number" min="0.1" max="20" step="0.1"></div>
      <div class="fld"><label for="in-tp">Take-profit (%)</label><input id="in-tp" type="number" min="0.1" max="50" step="0.1"></div>
    </div>
    <div style="display:flex;justify-content:flex-end;gap:10px"><button id="m-cancel" class="btn-s">Close</button><button id="m-go" class="btn-p">Launch paper bot</button></div>
  </div>
</div>
<div id="toast" role="status"></div>

<script>
(function () {
  var $ = function (i) { return document.getElementById(i); };
  var bots = [], deps = [], cat = "All", sel = null;
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function money(n) { return Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function rid() { var a = "abcdef0123456789", s = ""; for (var i = 0; i < 32; i++) s += a.charAt(Math.floor(Math.random() * a.length)); return s; }
  var sid;
  try { sid = localStorage.getItem("tbm_sid"); if (!sid) { sid = rid(); localStorage.setItem("tbm_sid", sid); } } catch (e) { sid = rid(); }

  var tt;
  function toast(msg, err) { var t = $("toast"); t.textContent = msg; t.className = "on" + (err ? " err" : ""); clearTimeout(tt); tt = setTimeout(function () { t.className = ""; }, 3200); }
  function api(method, path, body) {
    return fetch(path, { method: method, headers: { "Content-Type": "application/json", "X-Session-Id": sid }, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || "Request failed"); return j; }); });
  }

  function tab(which) {
    var m = which === "market";
    $("view-market").classList.toggle("hidden", !m); $("view-port").classList.toggle("hidden", m);
    $("tab-market").classList.toggle("active", m); $("tab-port").classList.toggle("active", !m);
  }

  function renderBots() {
    var q = $("search").value.trim().toLowerCase();
    var l = bots.filter(function (b) { return (cat === "All" || b.category === cat) && (!q || (b.name + " " + b.pair + " " + b.strategy).toLowerCase().indexOf(q) > -1); });
    if (!l.length) { $("bot-grid").innerHTML = '<div class="empty">No bots match your filter.</div>'; return; }
    $("bot-grid").innerHTML = l.map(function (b) {
      return '<article class="card"><div class="ch"><div><div class="bn">' + esc(b.name) + '</div><div class="bm">' + esc(b.pair) + ' &bull; ' + esc(b.strategy) + ' (' + esc(b.timeframe) + ')</div></div><span class="badge r-' + esc(b.risk) + '">' + esc(b.risk) + ' risk</span></div>' +
        '<div class="stats"><div><div class="sl">Win rate</div><div class="sv">' + b.winRate + '%</div></div><div><div class="sl">Monthly ROI</div><div class="sv green">+' + b.monthlyRoi + '%</div></div><div><div class="sl">Max DD</div><div class="sv red">-' + b.maxDrawdown + '%</div></div></div>' +
        '<div class="cf"><div class="price">$' + b.price + '<span>/mo demo</span></div><div class="bg"><button class="btn-s" data-open="' + esc(b.id) + '">Inspect</button><button class="btn-p" data-open="' + esc(b.id) + '">Deploy</button></div></div></article>';
    }).join("");
  }

  function renderDeps() {
    $("dep-count").textContent = deps.length;
    if (!deps.length) { $("dep-body").innerHTML = '<tr><td colspan="7" class="empty">No paper bots deployed yet. Open the Marketplace to launch one.</td></tr>'; return; }
    $("dep-body").innerHTML = deps.map(function (d) {
      var run = d.status.indexOf("RUNNING") === 0, cls = run ? "s-run" : d.status.indexOf("TAKE") > -1 ? "s-tp" : "s-sl";
      return '<tr><td><strong>' + esc(d.name) + '</strong></td><td>' + esc(d.pair) + '</td><td>$' + money(d.capital) + '</td><td>-' + d.stopLoss + '% / +' + d.takeProfit + '%</td>' +
        '<td class="' + (d.pnl >= 0 ? "green" : "red") + '"><strong>' + (d.pnl >= 0 ? "+" : "-") + '$' + money(Math.abs(d.pnl)) + '</strong> (' + (d.pct >= 0 ? "+" : "") + d.pct + '%)</td>' +
        '<td><span class="badge ' + cls + '">' + esc(d.status) + '</span></td><td><button class="btn-d" data-stop="' + esc(d.id) + '">' + (run ? "Stop" : "Remove") + '</button></td></tr>';
    }).join("");
  }

  function draw(pts) {
    var c = $("eq"), dpr = window.devicePixelRatio || 1, w = c.clientWidth, h = 160, pad = 18;
    c.width = w * dpr; c.height = h * dpr;
    var x = c.getContext("2d"); x.scale(dpr, dpr); x.clearRect(0, 0, w, h);
    var mn = Math.min.apply(null, pts) * 0.99, mx = Math.max.apply(null, pts) * 1.01, step = (w - pad * 2) / (pts.length - 1);
    function Y(v) { return h - pad - (v - mn) / (mx - mn) * (h - pad * 2); }
    x.strokeStyle = "#232f46"; x.lineWidth = 1; x.beginPath(); x.moveTo(pad, h - pad); x.lineTo(w - pad, h - pad); x.stroke();
    x.strokeStyle = "#10b981"; x.lineWidth = 2.5; x.beginPath();
    pts.forEach(function (p, i) { if (i) x.lineTo(pad + i * step, Y(p)); else x.moveTo(pad, Y(p)); });
    x.stroke();
    x.lineTo(w - pad, h - pad); x.lineTo(pad, h - pad); x.closePath();
    var g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "rgba(16,185,129,.25)"); g.addColorStop(1, "rgba(16,185,129,0)");
    x.fillStyle = g; x.fill();
  }

  function openModal(id) {
    sel = bots.filter(function (b) { return b.id === id; })[0]; if (!sel) return;
    $("m-name").textContent = sel.name;
    $("m-meta").textContent = sel.pair + " • " + sel.strategy + " • " + sel.timeframe;
    $("m-desc").textContent = sel.description;
    $("in-sl").value = sel.stopLoss; $("in-tp").value = sel.takeProfit;
    $("mb").classList.add("open"); draw(sel.equityCurve);
  }
  function closeModal() { $("mb").classList.remove("open"); }

  function refresh() { return api("GET", "/api/deployments").then(function (d) { deps = d; renderDeps(); }); }

  document.addEventListener("click", function (e) {
    var t = e.target, el;
    if (t === $("mb")) return closeModal();
    if ((el = t.closest("[data-open]"))) return openModal(el.getAttribute("data-open"));
    if ((el = t.closest("[data-stop]"))) {
      return api("DELETE", "/api/deployments/" + encodeURIComponent(el.getAttribute("data-stop"))).then(function (r) { deps = r.deployments; renderDeps(); toast("Paper bot removed"); }).catch(function (er) { toast(er.message, true); });
    }
    if ((el = t.closest("[data-cat]"))) {
      document.querySelectorAll(".fp").forEach(function (b) { b.classList.remove("active"); });
      el.classList.add("active"); cat = el.getAttribute("data-cat"); renderBots();
    }
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeModal(); });
  $("tab-market").onclick = function () { tab("market"); };
  $("tab-port").onclick = function () { tab("port"); };
  $("m-x").onclick = closeModal; $("m-cancel").onclick = closeModal;
  $("search").addEventListener("input", renderBots);
  $("m-go").onclick = function () {
    if (!sel) return;
    var btn = $("m-go"); btn.disabled = true;
    api("POST", "/api/deployments", { botId: sel.id, capital: $("in-cap").value, stopLoss: $("in-sl").value, takeProfit: $("in-tp").value })
      .then(function (r) { deps = r.deployments; renderDeps(); closeModal(); tab("port"); toast("Paper bot launched (simulated)"); })
      .catch(function (er) { toast(er.message, true); })
      .then(function () { btn.disabled = false; });
  };

  setInterval(function () { if (!document.hidden && deps.length) refresh().catch(function () {}); }, 5000);
  api("GET", "/api/bots").then(function (b) { bots = b; renderBots(); return refresh(); })
    .catch(function () { $("bot-grid").innerHTML = '<div class="empty">Could not load bots. Please refresh the page.</div>'; });
  renderDeps();
})();
</script>
</body>
</html>`;

const server = http.createServer(async (req, res) => {
  try {
    const p = new URL(req.url, "http://localhost").pathname;
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    if (p.startsWith("/api/")) return await api(req, res, p);
    if (p === "/favicon.ico") { res.writeHead(204); return res.end(); }
    if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405, { Allow: "GET, HEAD" }); return res.end(); }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" });
    res.end(req.method === "HEAD" ? undefined : HTML);
  } catch (e) {
    if (e && (e.code === 400 || e.code === 413)) return json(res, e.code, { error: e.message });
    console.error(e);
    if (!res.headersSent) json(res, 500, { error: "Server error" }); else res.end();
  }
});
server.listen(PORT, "0.0.0.0", () => console.log("Trading Bots Marketplace listening on " + PORT));
process.on("SIGTERM", () => { server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 5000).unref(); });
