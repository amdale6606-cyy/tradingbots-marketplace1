"use strict";
// Trading Bots Marketplace: single-file app (API + UI + simulated community). Zero dependencies. Node >= 18.
const http = require("http"), crypto = require("crypto");
const PORT = Number(process.env.PORT) || 3000;
const mb = a => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const R = mb(20261225), pk = (a, r = R) => a[Math.floor(r() * a.length)], ri = (a, b, r = R) => a + Math.floor(r() * (b - a + 1));
const NOW = Date.now(), MIN = 6e4, DAY = 864e5;

const FIRST = ["Elena","Marcus","Sofia","Jin","Tobias","Priya","Diego","Amara","Lukas","Mina","Oleg","Noor","Carlos","Ingrid","Kenji","Aisha","Tomas","Hannah","Ravi","Zoe","Mateo","Layla","Viktor","Chloe"];
const LAST = ["Marchetti","Hale","Alvarez","Park","Nilsson","Nair","Ramos","Okafor","Bauer","Kim","Volkov","Aziz","Mendes","Larsen","Tanaka","Rahman","Silva","Cole","Iyer","Quinn","Costa","Haddad","Petrov","Bennett"];
const CITIES = ["London","Singapore","Austin","Berlin","Toronto","Dubai","Sydney","Lagos","Madrid","Mumbai","Seoul","New York","Warsaw","Sao Paulo"];
const BIOS = ["Systematic trader. I publish every losing week.","Ex-prop desk. Rules-based, no discretion.","Building bots since 2017. Open about drawdowns.","Part-time quant, full-time skeptic.","Risk first, returns second.","Automating what worked by hand."];
const ASSETS = [["XAUUSD","Gold"],["EURUSD","Forex"],["GBPJPY","Forex"],["NVDA","Stocks"],["TSLA","Stocks"],["AAPL","Stocks"],["SPY","Indices"],["NAS100","Indices"],["BTC","Crypto"],["ETH","Crypto"],["SOL","Crypto"],["DOGE","Memecoins"]];
const STRATS = ["London Breakout","Mean Reversion","Trend Rider","Grid Engine","Momentum Scalper","Opening Range","Range Fade","Breakout Retest","News Fade","Pullback Sniper"];
const DESCS = ["Trades {a} with a {s} approach. Entries need confirmation on two timeframes and exits are rule-based. Risk is capped per trade and the bot stops after three losses in a row.","A simple, transparent {s} system for {a}. No martingale and no averaging down. Every parameter change is listed in the changelog.","Built for the {a} sessions with the most liquidity. The {s} logic stands aside when spreads widen or volatility spikes."];
const CT = ["Ran this on a demo for 3 weeks. Entries are clean, with a couple of stop-outs around news.","Drawdown last week was {dd}%. Within what the page says, but size it carefully.","The {asset} sessions are where it shines. On quiet days it just sits there.","Honest results, thanks for posting the losing weeks too.","Slippage ate part of the edge on my broker. Check your spreads first.","Month two. Up, but I halved the risk per trade.","Would love a more conservative preset.","Pairs nicely with a mean reversion bot, they offset each other.","Not for small accounts, fees add up fast.","Someone is hyping this hard, but it had a rough Tuesday. Don’t chase it.","Copied the settings and the results match the backtest closely.","The latest update fixed the over-trading. Big improvement.","Is the stop ATR based? I’m trying to adapt it for {asset} volatility.","Followed since day one. Consistent, boring, exactly what I wanted.","Two losing weeks in a row. Waiting to see if it recovers before sizing up.","Great write-up of the strategy logic.","Has anyone tried a different timeframe?","Live fills were close to paper. Impressed.","The creator replies fast, which matters to me.","Looks overfit to last quarter to me. Needs a longer backtest."];
const NEWC = ["Welcome! Looking forward to seeing the track record build.","Nice idea. What timeframe does it run on?","Followed. I’ll check back after a month of results.","Can you post the exact entry rules?","Interesting approach, how does it handle news spikes?"];
const OR = ["Thanks for testing! The latest version adds a cooldown after two losses.","Good question, stops are 2×ATR(14). Parameters are in the description.","Agreed, I’m posting a longer backtest this week.","Appreciate the honest feedback. Losing weeks get posted too."];

const users = new Map();
for (let i = 0; i < 36; i++) {
  const f = FIRST[i % 24], l = LAST[(i * 5 + 3 + Math.floor(i / 24)) % 24];
  let h = (i % 3 ? f + l : f + "_" + l).toLowerCase(); if (users.has(h)) h += i;
  users.set(h, { handle: h, name: f + " " + l, verified: R() < 0.33, city: pk(CITIES), years: ri(2, 12), followers: ri(120, 48000), bio: pk(BIOS), joined: NOW - ri(60, 900) * DAY, sim: true });
}
const simList = [...users.values()];
let bid = 0, cidn = 0;
const bots = new Map(), cmap = new Map();
function mkBot(owner, r, created) {
  const [asset, cat] = pk(ASSETS, r), strat = pk(STRATS, r), free = r() < 0.35;
  const b = { id: "b" + (++bid), name: asset + " " + strat, asset, cat, strat, owner: owner.handle, free, risk: pk(["Low", "Medium", "High"], r), win: ri(46, 78, r), ret: +(r() * 28 - 5).toFixed(1), dd: ri(3, 22, r), trades: ri(40, 900, r), runners: ri(8, 4200, r) * (free ? 2 : 1), created, desc: pk(DESCS, r).replace("{a}", asset).replace("{s}", strat), seed: ri(1, 1e6, r), hype: r() * 8, day: 0, comments: [], real: false };
  bots.set(b.id, b); return b;
}
function ser(b, n) { const r = mb(b.seed), a = [0], dr = b.ret / (n - 1); let v = 0; for (let i = 1; i < n; i++) { v += dr + (r() - 0.5) * (b.dd / 5); a.push(v); } const adj = b.ret - a[n - 1]; return a.map((x, i) => +(x + adj * i / (n - 1)).toFixed(2)); }
const ctext = (b, r) => b.real ? pk(NEWC, r) : pk(CT, r).replace("{dd}", b.dd).replace("{asset}", b.asset);
function addC(b, u, t, ts, likes) { const c = { id: ++cidn, u, t, ts, likes: likes || 0 }; b.comments.push(c); cmap.set(c.id, { b, c }); if (b.comments.length > 200) cmap.delete(b.comments.shift().id); return c; }
for (let i = 0; i < 64; i++) {
  const b = mkBot(simList[(i * 7) % 36], R, NOW - ri(1, 400) * DAY);
  const n = ri(6, 18);
  for (let k = 0; k < n; k++) {
    let u; do { u = pk(simList); } while (u.handle === b.owner);
    const ts = NOW - ri(2 * MIN, 18 * DAY);
    addC(b, u.handle, ctext(b, R), ts, ri(0, 60));
    if (R() < 0.2) addC(b, b.owner, pk(OR), ts + ri(10 * MIN, DAY), ri(0, 25));
  }
  b.comments.sort((x, y) => x.ts - y.ts);
}

const feed = []; let evn = 0;
function ev(o) { o.id = ++evn; o.ts = Date.now(); feed.push(o); if (feed.length > 80) feed.shift(); return o; }
const simU = not => { const l = simList.filter(u => u.handle !== not); return l[Math.floor(Math.random() * l.length)]; };
function pickBot() { const l = [...bots.values()]; let tot = 0; const w = l.map(b => { const x = 1 + b.hype; tot += x; return x; }); let r = Math.random() * tot; for (let i = 0; i < l.length; i++) { r -= w[i]; if (r <= 0) return l[i]; } return l[0]; }
function simComment(b, u, text) { const c = addC(b, u.handle, text, Date.now(), 0); b.hype += 1.5; ev({ type: "comment", u: u.handle, bot: b.id, botName: b.name, cid: c.id, c }); }
function tick() {
  const M = Math.random, b = pickBot();
  if (M() < 0.72) {
    simComment(b, simU(b.owner), ctext(b, Math.random));
    const o = users.get(b.owner);
    if (M() < 0.15 && o && o.sim) simComment(b, o, pk(OR, Math.random));
  } else if (M() < 0.55) { const u = simU(b.owner); b.runners++; ev({ type: "run", u: u.handle, bot: b.id, botName: b.name }); }
  else { const a = simU(), t = simU(a.handle); t.followers++; ev({ type: "follow", u: a.handle, to: t.handle }); }
  if (M() < 0.04 && bots.size < 400) { const o = simU(); const nb = mkBot(o, Math.random, Date.now()); nb.hype = 3; ev({ type: "bot", u: o.handle, bot: nb.id, botName: nb.name }); }
  bots.forEach(x => { x.day = +Math.max(-3, Math.min(4, x.day + (M() - 0.5) * 0.1)).toFixed(2); });
}
setInterval(tick, 3500);
setInterval(() => bots.forEach(b => { b.hype *= 0.93; }), 60000);

const MK = [["AAPL",228.4,.0014],["MSFT",441.2,.0012],["NVDA",138.9,.0024],["TSLA",352.7,.0028],["AMZN",214.3,.0016],["SPY",598.1,.0007],["QQQ",521.6,.0009],["BTC",104250,.003],["ETH",3920,.0036],["XAUUSD",2655,.0007],["EURUSD",1.0432,.0004]].map(([s, p, v]) => ({ s, p, o: p, v, h: Array(30).fill(p) }));
setInterval(() => MK.forEach(m => { m.p *= 1 + (Math.random() - 0.5) * 2 * m.v; m.p += (m.o - m.p) * 0.0005; m.h.push(m.p); m.h.shift(); }), 2000);
const mkt = () => MK.map(m => { const d = m.p < 10 ? 4 : 2; return { s: m.s, p: +m.p.toFixed(d), c: +((m.p / m.o - 1) * 100).toFixed(2), h: m.h.map(x => +x.toFixed(d)) }; });

const pubU = u => ({ handle: u.handle, name: u.name, verified: u.verified, city: u.city, years: u.years, followers: u.followers, bio: u.bio, joined: u.joined });
const light = b => { const o = users.get(b.owner); return { id: b.id, name: b.name, asset: b.asset, cat: b.cat, strat: b.strat, owner: b.owner, ov: !!(o && o.verified), free: b.free, risk: b.risk, win: b.win, ret: b.ret, dd: b.dd, runners: b.runners, n: b.comments.length, hype: Math.round(b.hype * 10) / 10, created: b.created, day: b.day, real: b.real, spark: b.real ? [] : ser(b, 24) }; };

const realU = new Map(), rl = new Map(), lk = new Set();
function rate(sid, k, max, win) { const key = sid + k, n = Date.now(), a = (rl.get(key) || []).filter(t => n - t < win); if (a.length >= max) return false; a.push(n); rl.set(key, a); if (rl.size > 5000) rl.delete(rl.keys().next().value); return true; }
const own = (sid, h) => typeof h === "string" && realU.get(h.toLowerCase()) === sid;

function json(res, code, obj) { res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }); res.end(JSON.stringify(obj)); }
const fail = (code, msg) => Object.assign(new Error(msg), { code });
function readBody(req) {
  return new Promise((ok, no) => {
    let b = "", size = 0, dead = false;
    req.on("data", c => { if (dead) return; size += c.length; if (size > 10000) { dead = true; no(fail(413, "Request too large")); return; } b += c; });
    req.on("end", () => { if (dead) return; if (!b) return ok({}); try { ok(JSON.parse(b)); } catch (e) { no(fail(400, "Invalid JSON")); } });
    req.on("error", no);
  });
}
const str = (v, min, max, label) => { const s = typeof v === "string" ? v.trim() : ""; if (s.length < min || s.length > max) throw fail(400, label + " must be " + min + "–" + max + " characters"); return s; };

async function api(req, res, url) {
  const p = url.pathname, M = req.method;
  let m;
  if (p === "/api/health") return json(res, 200, { status: "ok", time: new Date().toISOString() });
  if (p === "/api/live" && M === "GET") {
    const since = Number(url.searchParams.get("since")) || 0, bd = {};
    bots.forEach(b => { bd[b.id] = [b.day, b.runners]; });
    return json(res, 200, { m: mkt(), e: since ? feed.filter(e => e.id > since) : feed.slice(-20), last: evn, on: Math.round(2100 + 300 * Math.sin(Date.now() / 60000) + Math.random() * 40), bd });
  }
  if (p === "/api/bots" && M === "GET") return json(res, 200, [...bots.values()].map(light));
  if ((m = /^\/api\/bots\/(b\d+)$/.exec(p)) && M === "GET") {
    const b = bots.get(m[1]); if (!b) return json(res, 404, { error: "Bot not found" });
    const o = users.get(b.owner);
    return json(res, 200, { bot: light(b), desc: b.desc, trades: b.real ? null : b.trades, series: b.real ? [] : ser(b, 90), comments: b.comments, owner: o ? pubU(o) : null });
  }
  if (p === "/api/users" && M === "GET") return json(res, 200, [...users.values()].map(pubU));
  if ((m = /^\/api\/users\/([a-z0-9_]{3,20})$/.exec(p)) && M === "GET") {
    const u = users.get(m[1]); if (!u) return json(res, 404, { error: "User not found" });
    const mine = [...bots.values()].filter(b => b.owner === u.handle), act = [];
    bots.forEach(b => b.comments.forEach(c => { if (c.u === u.handle) act.push({ bot: b.id, botName: b.name, t: c.t, ts: c.ts }); }));
    act.sort((a, b) => b.ts - a.ts);
    return json(res, 200, { user: pubU(u), bots: mine.map(light), activity: act.slice(0, 8) });
  }
  if (M !== "POST") return json(res, p.startsWith("/api/") && !/^\/api\/(bots|users|live)/.test(p) ? 404 : 405, { error: "Not found" });
  const sid = String(req.headers["x-session-id"] || "");
  if (!/^[A-Za-z0-9-]{8,64}$/.test(sid)) return json(res, 400, { error: "Missing or invalid session id" });
  const body = await readBody(req);
  if (p === "/api/me") {
    const h = str(body.handle, 3, 20, "Handle").toLowerCase();
    if (!/^[a-z0-9_]+$/.test(h)) throw fail(400, "Handle can only use letters, numbers and underscores");
    const name = str(body.name || h, 1, 40, "Name");
    if (users.has(h) && realU.get(h) !== sid) throw fail(409, "That handle is taken. Try another.");
    if (!users.has(h)) { if (realU.size >= 2000) throw fail(400, "Sign-ups are full in this demo"); users.set(h, { handle: h, name, verified: false, city: "", years: 0, followers: 0, bio: "", joined: Date.now(), sim: false }); realU.set(h, sid); }
    return json(res, 200, pubU(users.get(h)));
  }
  if (p === "/api/bots") {
    if (!own(sid, body.handle)) throw fail(403, "Join first to post a bot");
    if (!rate(sid, "bot", 5, 36e5)) throw fail(429, "You can post 5 bots per hour. Try again later.");
    const a = ASSETS.find(x => x[0] === body.asset); if (!a) throw fail(400, "Pick an asset from the list");
    const strat = str(body.strat, 3, 40, "Strategy name"), desc = str(body.desc, 10, 600, "Description");
    if (!["Low", "Medium", "High"].includes(body.risk)) throw fail(400, "Pick a risk level");
    if ([...bots.values()].filter(x => x.real).length >= 300) throw fail(400, "The demo is full of user bots right now");
    const b = { id: "b" + (++bid), name: a[0] + " " + strat, asset: a[0], cat: a[1], strat, owner: body.handle.toLowerCase(), free: !!body.free, risk: body.risk, win: null, ret: null, dd: null, trades: null, runners: 0, created: Date.now(), desc, seed: 1, hype: 4, day: 0, comments: [], real: true };
    bots.set(b.id, b); ev({ type: "bot", u: b.owner, bot: b.id, botName: b.name });
    return json(res, 201, light(b));
  }
  if ((m = /^\/api\/bots\/(b\d+)\/comments$/.exec(p))) {
    const b = bots.get(m[1]); if (!b) return json(res, 404, { error: "Bot not found" });
    if (!own(sid, body.handle)) throw fail(403, "Join first to comment");
    if (!rate(sid, "cm", 15, MIN)) throw fail(429, "Slow down a little. Try again in a minute.");
    const c = addC(b, body.handle.toLowerCase(), str(body.text, 1, 500, "Comment"), Date.now(), 0);
    b.hype += 1.5; ev({ type: "comment", u: c.u, bot: b.id, botName: b.name, cid: c.id, c });
    return json(res, 201, c);
  }
  if ((m = /^\/api\/comments\/(\d+)\/like$/.exec(p))) {
    const x = cmap.get(Number(m[1])); if (!x) return json(res, 404, { error: "Comment not found" });
    const k = sid + ":" + m[1], has = lk.has(k);
    if (body.on && !has) { lk.add(k); x.c.likes++; } else if (!body.on && has) { lk.delete(k); x.c.likes--; }
    if (lk.size > 50000) lk.delete(lk.values().next().value);
    return json(res, 200, { likes: x.c.likes });
  }
  if ((m = /^\/api\/users\/([a-z0-9_]{3,20})\/follow$/.exec(p))) {
    const u = users.get(m[1]); if (!u) return json(res, 404, { error: "User not found" });
    const k = sid + ">" + m[1], has = lk.has(k);
    if (body.on && !has) { lk.add(k); u.followers++; } else if (!body.on && has) { lk.delete(k); u.followers--; }
    return json(res, 200, { followers: u.followers });
  }
  return json(res, 404, { error: "Not found" });
}

function client() {
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const app = $("#app");
  const ls = { get(k, d) { try { const v = localStorage.getItem("tbm_" + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem("tbm_" + k, JSON.stringify(v)); } catch (e) {} } };
  let sid = ls.get("sid", null); if (!sid) { sid = [...Array(32)].map(() => "abcdef0123456789"[Math.random() * 16 | 0]).join(""); ls.set("sid", sid); }
  let me = ls.get("me", null), cfg = Object.assign({ theme: "dark", anim: true, compact: false, nReplies: true, nTrending: false, nNews: false }, ls.get("cfg", {}));
  let bots = [], users = [], mk = [], feed = [], since = 0, online = 0, cur = {}, bd = {}, joinCb = null, hr = 0;
  const liked = new Set(ls.get("liked", [])), following = new Set(ls.get("fol", []));
  let plans = ls.get("plans", []), mine = ls.get("mine", []);
  const ex = { f: "All", s: "hype", q: "", n: 24 };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const api = (m, p, b) => fetch(p, { method: m, headers: { "Content-Type": "application/json", "X-Session-Id": sid }, body: b ? JSON.stringify(b) : undefined }).then(r => r.json().then(j => { if (!r.ok) throw new Error(j.error || "Request failed"); return j; }));
  const fmtN = n => n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(".0", "") + "k" : "" + n;
  const ago = t => { const s = (Date.now() - t) / 1e3; if (s < 45) return "just now"; if (s < 3600) return Math.round(s / 60) + "m ago"; if (s < 86400) return Math.round(s / 3600) + "h ago"; if (s < 2592000) return Math.round(s / 86400) + "d ago"; return Math.round(s / 2592000) + "mo ago"; };
  const pc = v => v == null ? "–" : (v >= 0 ? "+" : "") + v.toFixed(1) + "%";
  const cl = v => v >= 0 ? "up" : "dn";
  const hue = h => { let x = 0; for (const c of h) x = (x * 31 + c.charCodeAt(0)) % 360; return x; };
  const av = (h, z) => { z = z || 36; return `<span class="av" style="width:${z}px;height:${z}px;font-size:${Math.round(z * .38)}px;background:linear-gradient(135deg,hsl(${hue(h)} 70% 58%),hsl(${hue(h) + 45} 70% 42%))">${esc(h.slice(0, 2).toUpperCase())}</span>`; };
  const vb = v => v ? '<i class="vc" title="Verified trader">✓</i>' : "";
  const isV = h => { const u = users.find(x => x.handle === h); return !!(u && u.verified); };
  const toast = (m, bad) => { const t = $("#toast"); t.textContent = m; t.className = "on" + (bad ? " bad" : ""); clearTimeout(toast.t); toast.t = setTimeout(() => { t.className = ""; }, 3000); };
  const modal = h => { const m = $("#md"); m.innerHTML = `<div class="modal" role="dialog" aria-modal="true"><button class="x" data-act="close" aria-label="Close">×</button>${h}</div>`; m.classList.add("open"); };
  const closeM = () => $("#md").classList.remove("open");
  const spark = (d, w, h) => { w = w || 100; h = h || 28; if (!d || d.length < 2) return '<div class="nospark">New bot · building a track record</div>'; const mn = Math.min(...d), mx = Math.max(...d); const pts = d.map((v, i) => `${(i / (d.length - 1) * w).toFixed(1)},${(h - 2 - (v - mn) / (mx - mn || 1) * (h - 4)).toFixed(1)}`).join(" "); return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="${d[d.length - 1] >= d[0] ? "var(--up)" : "var(--dn)"}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`; };
  const fmtP = m => m.p.toLocaleString(undefined, { minimumFractionDigits: m.p < 10 ? 4 : 2, maximumFractionDigits: m.p < 10 ? 4 : 2 });
  const pc2 = v => (v >= 0 ? "+" : "") + v.toFixed(2) + "%";

  const card = b => `<article class="card bc" data-go="#/bot/${b.id}" tabindex="0"><div class="row">${av(b.owner)}<div class="grow"><b>${esc(b.name)}</b><div class="mut">by @${esc(b.owner)} ${vb(b.ov)}</div></div>${b.free ? '<span class="tag free">Free</span>' : ""}${b.real ? '<span class="tag new">New</span>' : ""}</div><div class="sp">${spark(b.spark)}</div><div class="row stats"><span class="${b.ret == null ? "" : cl(b.ret)}"><b>${pc(b.ret)}</b><small>30d</small></span><span><b>${b.win == null ? "–" : b.win + "%"}</b><small>win</small></span><span><b>${fmtN(b.runners)}</b><small>running</small></span><span><b>${b.n}</b><small>comments</small></span></div></article>`;
  const ucard = u => `<a class="card uc" href="#/user/${u.handle}">${av(u.handle, 48)}<b>${esc(u.name)} ${vb(u.verified)}</b><span class="mut">@${esc(u.handle)}</span><span class="mut">${fmtN(u.followers)} followers</span></a>`;
  const evHtml = (e, cls) => { const u = `<a href="#/user/${e.u}">@${esc(e.u)}</a>${vb(isV(e.u))}`; const body = e.type === "comment" ? `${u} commented on <a href="#/bot/${e.bot}">${esc(e.botName)}</a><div class="q">${esc(e.c.t)}</div>` : e.type === "bot" ? `${u} posted a new bot <a href="#/bot/${e.bot}">${esc(e.botName)}</a>` : e.type === "run" ? `${u} started running <a href="#/bot/${e.bot}">${esc(e.botName)}</a>` : `${u} followed <a href="#/user/${e.to}">@${e.to}">@${esc(e.to)}</a>`; return `<div class="ev ${cls || ""}">${av(e.u, 32)}<div class="grow">${body}<div class="mut">${ago(e.ts)}</div></div></div>`; };

  function stopHero() { cancelAnimationFrame(hr); }
  function hero() {
    const c = $("#cv"); if (!c) return; const x = c.getContext("2d"); let W, H, t = 0, mx = 0, my = 0;
    const sz = () => { const r = c.getBoundingClientRect(), d = devicePixelRatio || 1; W = c.width = r.width * d; H = c.height = r.height * d; }; sz();
    const B = [["#ff7a45", .2, .3, .3], ["#ff5d8f", .6, .5, .26], ["#22c3ee", .8, .3, .28], ["#4f7dff", .4, .7, .22], ["#ffa062", .9, .7, .18]];
    c.parentElement.onpointermove = e => { const r = c.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width - .5; my = (e.clientY - r.top) / r.height - .5; };
    const f = () => { x.clearRect(0, 0, W, H); x.globalCompositeOperation = "lighter"; B.forEach((b, i) => { const px = (b[1] + Math.sin(t * .6 + i * 2) * .07 + mx * .03 * (i + 1)) * W, py = (b[2] + Math.cos(t * .5 + i * 1.7) * .09 + my * .03 * (i + 1)) * H, r = Math.min(W, H) * (b[3] + Math.sin(t + i) * .03), g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, b[0]); g.addColorStop(.6, b[0] + "88"); g.addColorStop(1, b[0] + "00"); x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); }); t += .012; if (cfg.anim && !matchMedia("(prefers-reduced-motion:reduce)").matches) hr = requestAnimationFrame(f); };
    f();
  }

  async function home() {
    [bots, users] = await Promise.all([api("GET", "/api/bots"), api("GET", "/api/users")]);
    const tr = [...bots].sort((a, b) => b.hype - a.hype).slice(0, 4), tv = users.filter(u => u.verified).sort((a, b) => b.followers - a.followers).slice(0, 8);
    app.innerHTML = `<section class="hero"><canvas id="cv"></canvas><div class="hc"><span class="eb">Open · Community-backed · Transparent</span><h1>Trading bots, built in the open.</h1><p>Browse strategies from real traders, check their track record, and read what the community thinks.</p><div class="row"><a class="btn" href="#/explore">Explore bots</a><a class="btn ghost" href="#/post">Post your bot</a></div><div class="mut"><span class="dot"></span><span class="onl">${online.toLocaleString()}</span> traders online</div></div></section><h2>Hyped right now</h2><div class="grid">${tr.map(card).join("")}</div><h2>Live from the community</h2><div class="card" id="lf">${feed.slice(-6).reverse().map(e => evHtml(e)).join("")}</div><h2>Verified traders</h2><div class="car">${tv.map(ucard).join("")}</div>`;
    hero();
  }
  function fill() {
    const q = ex.q.toLowerCase(); let l = bots.filter(b => (ex.f === "All" || (ex.f === "Free" ? b.free : b.cat === ex.f)) && (!q || (b.name + " " + b.owner + " " + b.cat).toLowerCase().includes(q)));
    const k = { hype: b => b.hype, ret: b => b.ret == null ? -99 : b.ret, new: b => b.created, runners: b => b.runners }[ex.s]; l.sort((a, b) => k(b) - k(a));
    $("#gr").innerHTML = l.slice(0, ex.n).map(card).join("") || '<div class="empty">No bots match. Try another filter.</div>'; $("#mo").style.display = l.length > ex.n ? "" : "none";
  }
  async function explore() {
    [bots, users] = await Promise.all([api("GET", "/api/bots"), api("GET", "/api/users")]);
    app.innerHTML = `<h1 class="h">Explore bots</h1><div class="bar"><input id="q" type="search" placeholder="Search bots, assets, traders" aria-label="Search" value="${esc(ex.q)}"><select id="so" aria-label="Sort"><option value="hype">Hyped now</option><option value="ret">Best 30-day return</option><option value="new">Newest</option><option value="runners">Most used</option></select></div><div class="chips">${["All", "Free", "Gold", "Forex", "Stocks", "Indices", "Crypto", "Memecoins"].map(c => `<button class="chip ${c === ex.f ? "on" : ""}" data-f="${c}">${c === "Free" ? "Free & open" : c}</button>`).join("")}</div><div class="grid" id="gr"></div><div class="center"><button class="btn ghost" data-act="more" id="mo">Show more</button></div>`;
    $("#so").value = ex.s; fill();
  }
  async function community() {
    [bots, users] = await Promise.all([api("GET", "/api/bots"), api("GET", "/api/users")]);
    const row = (b, v) => `<a class="lr" href="#/bot/${b.id}">${av(b.owner, 30)}<span class="grow"><b>${esc(b.name)}</b><span class="mut"> @${esc(b.owner)}</span></span>${v}</a>`;
    const hy = [...bots].sort((a, b) => b.hype - a.hype).slice(0, 6), su = bots.filter(b => b.ret != null).sort((a, b) => b.ret - a.ret).slice(0, 6);
    app.innerHTML = `<h1 class="h">Community</h1><div class="two"><div><h2>Hyped now</h2><div class="card">${hy.map(b => row(b, `<span class="hot">🔥 ${b.hype}</span>`)).join("")}</div><h2>Most successful (30 days)</h2><div class="card">${su.map(b => row(b, `<b class="up">${pc(b.ret)}</b>`)).join("")}</div></div><div><h2>Live activity</h2><div class="card" id="lf">${feed.slice(-30).reverse().map(e => evHtml(e)).join("")}</div></div></div>`;
  }
  function chart(d) {
    const mn = Math.min(...d), mx = Math.max(...d), W = 300, H = 110, X = i => i / (d.length - 1) * W, Y = v => H - 8 - (v - mn) / (mx - mn || 1) * (H - 18), p = d.map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + "," + Y(v).toFixed(1)).join("");
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Simulated 90-day performance"><defs><linearGradient id="gg" x1="0" x2="1"><stop offset="0" stop-color="#22c3ee"/><stop offset=".5" stop-color="#ff5d8f"/><stop offset="1" stop-color="#ff7a45"/></linearGradient><linearGradient id="gf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5d8f" stop-opacity=".3"/><stop offset="1" stop-color="#ff5d8f" stop-opacity="0"/></linearGradient></defs><path d="${p}L${W},${H}L0,${H}Z" fill="url(#gf)"/><path d="${p}" fill="none" stroke="url(#gg)" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>`;
  }
  const cm = (c, owner, cls) => `<div class="cm ${cls || ""}" id="c${c.id}">${av(c.u, 34)}<div class="grow"><div><a href="#/user/${c.u}"><b>@${esc(c.u)}</b></a>${vb(isV(c.u))}${c.u === owner ? '<span class="tag own">Creator</span>' : ""} <span class="mut">${ago(c.ts)}</span></div><p>${esc(c.t)}</p><div class="row"><button class="lk ${liked.has(c.id) ? "on" : ""}" data-act="like" data-id="${c.id}">▲ <span>${c.likes}</span></button><button class="lk" data-act="report">Report</button></div></div></div>`;
  async function botv(id) {
    const [d, u] = await Promise.all([api("GET", "/api/bots/" + id), api("GET", "/api/users")]); users = u; cur.bot = d;
    const b = d.bot, o = d.owner, cs = [...d.comments].sort((a, c) => c.ts - a.ts);
    app.innerHTML = `<a class="back" href="#/explore">← All bots</a><div class="card"><div class="row top">${av(b.owner, 52)}<div class="grow"><h1 class="h">${esc(b.name)}</h1><div class="mut">by <a href="#/user/${b.owner}">@${esc(b.owner)}</a> ${vb(o && o.verified)} · posted ${ago(b.created)}</div></div>${b.free ? '<span class="tag free">Free & open</span>' : ""}${b.real ? '<span class="tag new">New</span>' : ""}</div><div class="live"><span class="dot"></span>Live · <b id="bday" class="${cl(b.day)}">${pc(b.day)}</b> today · <b id="brun">${fmtN(b.runners)}</b> running it · ${esc(b.cat)} · ${b.risk} risk</div>${d.series.length ? `<div class="chart">${chart(d.series)}</div><div class="g4"><div><b class="${cl(b.ret)}">${pc(b.ret)}</b><small>30-day return</small></div><div><b>${b.win}%</b><small>Win rate</small></div><div><b class="dn">-${b.dd}%</b><small>Max drawdown</small></div><div><b>${d.trades}</b><small>Trades</small></div></div><p class="mut sm">Simulated 90-day performance for this demo. Past performance doesn’t predict future results.</p>` : '<div class="empty">No track record yet. Results appear once this bot has trading history.</div>'}<h3>About this strategy</h3><p>${esc(d.desc)}</p><div class="row"><button class="btn" data-act="run">${b.free ? "Use this bot (free)" : "Run this bot"}</button><button class="btn ghost" data-act="copy">Copy link</button></div></div><h2>Community <span class="mut" id="cn">${cs.length} comments</span></h2><div class="card"><div class="comp">${me ? av(me.handle, 34) : ""}<textarea id="ct" rows="2" maxlength="500" placeholder="Share your results or ask the creator a question"></textarea><button class="btn" data-act="post">Post</button></div><div id="cl">${cs.map(c => cm(c, b.owner)).join("") || '<div class="mut">Be the first to comment.</div>'}</div></div>`;
  }
  async function userv(h) {
    const d = await api("GET", "/api/users/" + encodeURIComponent(h)); users = await api("GET", "/api/users");
    const u = d.user, bs = d.bots, rb = bs.filter(b => b.ret != null), avg = rb.length ? rb.reduce((a, b) => a + b.ret, 0) / rb.length : null, ok = rb.filter(b => b.ret >= 8).length, f = following.has(u.handle), self = me && me.handle === u.handle;
    app.innerHTML = `<div class="card"><div class="row top">${av(u.handle, 72)}<div class="grow"><h1 class="h">${esc(u.name)} ${vb(u.verified)}</h1><div class="mut">@${esc(u.handle)}${u.city ? " · " + esc(u.city) : ""}${u.years ? " · " + u.years + " yrs algo trading" : ""}</div><p>${esc(u.bio || "No bio yet.")}</p></div>${self ? "" : `<button class="btn ${f ? "ghost" : ""}" data-act="follow" data-h="${esc(u.handle)}">${f ? "Following" : "Follow"}</button>`}</div><div class="g4"><div><b id="fc">${fmtN(u.followers)}</b><small>Followers</small></div><div><b>${bs.length}</b><small>Bots</small></div><div><b class="${avg == null ? "" : cl(avg)}">${pc(avg)}</b><small>Avg 30d return</small></div><div><b>${ok}</b><small>Successful bots</small></div></div></div><h2>Bots by ${esc(u.name.split(" ")[0])}</h2><div class="grid">${bs.map(card).join("") || '<div class="empty">No bots posted yet.</div>'}</div><h2>Recent comments</h2><div class="card">${d.activity.map(a => `<div class="ev"><div class="grow"><a href="#/bot/${a.bot}">${esc(a.botName)}</a><div class="q">${esc(a.t)}</div><div class="mut">${ago(a.ts)}</div></div></div>`).join("") || '<div class="mut">No comments yet.</div>'}</div>`;
  }
  async function markets() {
    app.innerHTML = `<h1 class="h">Markets</h1><p class="mut">Simulated market data for the demo. Not for trading decisions.</p><div class="card tw"><table><thead><tr><th>Symbol</th><th>Price</th><th>Change</th><th>Trend</th></tr></thead><tbody>${mk.map(m => `<tr data-s="${m.s}" id="mr-${m.s}"><td><b>${m.s}</b></td><td class="pp">${fmtP(m)}</td><td class="cc ${cl(m.c)}">${pc2(m.c)}</td><td class="ss">${spark(m.h, 100, 24)}</td></tr>`).join("")}</tbody></table></div>`;
  }
  async function post() {
    app.innerHTML = `<h1 class="h">Post your bot</h1><div class="card form"><label>Strategy name<input id="ps" maxlength="40" placeholder="e.g. London Breakout"></label><div class="two"><label>Asset<select id="pa">${["XAUUSD", "EURUSD", "GBPJPY", "NVDA", "TSLA", "AAPL", "SPY", "NAS100", "BTC", "ETH", "SOL", "DOGE"].map(a => `<option>${a}</option>`).join("")}</select></label><label>Risk level<select id="pr"><option>Low</option><option selected>Medium</option><option>High</option></select></label></div><label>Sharing<select id="pf"><option value="free">Free & open to the community</option><option value="paid">Paid (shown on the bot page)</option></select></label><label>Describe how it works<textarea id="pd" rows="4" maxlength="600" placeholder="Entries, exits, risk rules, what it avoids"></textarea></label><p class="mut sm">Your bot starts with no track record. Results show once it has trading history. ${me ? "" : "You’ll pick a handle when you post."}</p><button class="btn" data-act="submit">Post bot</button></div>`;
  }
  async function settings() {
    bots = await api("GET", "/api/bots");
    const tg = (k, l) => `<label class="sw"><input type="checkbox" data-cfg="${k}" ${cfg[k] ? "checked" : ""}> ${l}</label>`;
    app.innerHTML = `<h1 class="h">Settings</h1><div class="card form"><h3>Profile</h3>${me ? `<div class="row">${av(me.handle, 44)}<div class="grow"><b>${esc(me.name)}</b><div class="mut">@${esc(me.handle)}</div></div><button class="btn ghost" data-act="signout">Sign out</button></div>` : '<p class="mut">You haven’t joined yet.</p><button class="btn" data-act="join">Join the community</button>'}</div><div class="card form"><h3>Appearance</h3><label>Theme<select data-cfg="theme"><option value="dark">Dark</option><option value="light">Light</option><option value="auto">Match my device</option></select></label>${tg("anim", "Animations")}${tg("compact", "Compact layout")}</div><div class="card form"><h3>Notifications</h3>${tg("nReplies", "Replies to my comments")}${tg("nTrending", "Bots trending in my interests")}${tg("nNews", "Product news")}<p class="mut sm">Preferences are saved on this device. Notifications aren’t sent in the demo.</p></div><div class="card"><h3>My bots & plans</h3>${mine.map(i => { const b = bots.find(x => x.id === i); return b ? `<div class="lr"><a class="grow" href="#/bot/${b.id}">${esc(b.name)}</a><span class="tag free">Free</span></div>` : ""; }).join("")}${plans.map(p => `<div class="lr"><a class="grow" href="#/bot/${p.id}">${esc(p.name)}</a><span class="mut">${esc(p.label)} · $${p.price} · demo</span></div>`).join("") || (mine.length ? "" : '<div class="mut">Nothing yet. Open a bot and choose Run to try one.</div>')}</div>`;
    $$("[data-cfg=theme]").forEach(s => { s.value = cfg.theme; });
  }
  async function help() {
    const q = (a, b) => `<details><summary>${a}</summary><p>${b}</p></details>`;
    app.innerHTML = `<h1 class="h">Help</h1><div class="card">${q("How does this site work?", "Traders post bots named after their strategy. You can browse them, open anyone’s profile, read the comments under each bot, and see what the community is hyping.")}${q("What does a bot’s 30-day return and “successful” mean?", "The 30-day return is the bot’s recent result. A bot counts as successful on a profile when that return is 8% or more.")}${q("What are free bots?", "Free bots are shared openly by their creators. Use them at no cost and talk to the creator in the comments.")}${q("What does it cost to run a bot?", "Free bots cost nothing. For other bots, open the bot page and choose Run: a 1-day backtest is $30 and the full one-month bot is $800. Checkout in this demo is simulated and charges nothing.")}${q("How do I post my bot?", "Choose Post a bot, name your strategy, pick the asset and risk level, and describe how it works. New bots start without a track record.")}${q("How do I report a comment?", "Use the Report button under a comment. Reports are not reviewed in this demo.")}${q("Is any of this financial advice?", "No. Nothing here is financial advice, and past performance doesn’t predict future results.")}</div><h2>About this demo</h2><div class="card"><p>This is a mockup. Most traders, bots, comments and the live activity feed are simulated, and the market prices are simulated too. Nothing here involves real money, brokers or exchanges. Bots, comments and handles you create are stored temporarily and may be reset when the demo restarts.</p><p class="mut">Support chat is not connected in this demo.</p></div>`;
  }
  const views = { home, explore, community, markets, bot: botv, user: userv, post, settings, help };
  async function route() {
    const h = location.hash.replace(/^#\/?/, "").split("/"); cur = { v: h[0] || "home", id: h[1] }; stopHero();
    $$("nav a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#/" + cur.v));
    app.classList.remove("fade"); void app.offsetWidth; app.classList.add("fade"); window.scrollTo(0, 0);
    try { await (views[cur.v] || home)(cur.id); } catch (e) { app.innerHTML = `<div class="empty">That page couldn’t load. <a href="#/">Go home</a></div>`; }
    tick();
  }
  window.__route = route;

  function renderMe() { $("#me").innerHTML = me ? `<a href="#/user/${me.handle}" aria-label="My profile">${av(me.handle, 32)}</a>` : '<button class="btn ghost sm" data-act="join">Join</button>'; }
  function applyCfg() { document.documentElement.dataset.theme = cfg.theme; document.body.classList.toggle("noanim", !cfg.anim); document.body.classList.toggle("compact", cfg.compact); }
  function buildTicker() { const h = mk.map(m => `<span class="tk" data-s="${m.s}"><b>${m.s}</b> <i class="p"></i> <i class="c"></i></span>`).join(""); $("#trk").innerHTML = h + h; }
  function tick() {
    if (!mk.length) return;
    if (!$("#trk").children.length) buildTicker();
    mk.forEach(m => {
      $$(`.tk[data-s="${m.s}"]`).forEach(el => { const old = +el.dataset.p || m.p; $(".p", el).textContent = fmtP(m); const c = $(".c", el); c.textContent = pc2(m.c); c.className = "c " + cl(m.c); if (m.p !== old) { el.classList.remove("fu", "fd"); void el.offsetWidth; el.classList.add(m.p > old ? "fu" : "fd"); } el.dataset.p = m.p; });
      const r = $("#mr-" + m.s); if (r) { const old = +r.dataset.p || m.p; $(".pp", r).textContent = fmtP(m); const c = $(".cc", r); c.textContent = pc2(m.c); c.className = "cc " + cl(m.c); $(".ss", r).innerHTML = spark(m.h, 100, 24); if (m.p !== old) { r.classList.remove("fu", "fd"); void r.offsetWidth; r.classList.add(m.p > old ? "fu" : "fd"); } r.dataset.p = m.p; }
    });
    $$(".onl").forEach(e => { e.textContent = online.toLocaleString(); });
    if (cur.v === "bot" && bd[cur.id]) { const d = $("#bday"), r = $("#brun"); if (d) { d.textContent = pc(bd[cur.id][0]); d.className = cl(bd[cur.id][0]); } if (r) r.textContent = fmtN(bd[cur.id][1]); }
  }
  function onEv(e) {
    if (cur.v === "bot" && e.type === "comment" && e.bot === cur.id && !$("#c" + e.c.id)) { $("#cl").insertAdjacentHTML("afterbegin", cm(e.c, cur.bot.bot.owner, "slide")); const n = $("#cn"); if (n) n.textContent = (+n.textContent.split(" ")[0] + 1) + " comments"; }
    const lf = $("#lf"); if ((cur.v === "home" || cur.v === "community") && lf) { lf.insertAdjacentHTML("afterbegin", evHtml(e, "slide")); while (lf.children.length > (cur.v === "home" ? 6 : 30)) lf.lastChild.remove(); }
  }
  async function poll() { try { const d = await api("GET", "/api/live?since=" + since); since = d.last; online = d.on; mk = d.m; bd = d.bd; feed = feed.concat(d.e).slice(-80); tick(); d.e.forEach(onEv); } catch (e) {} }

  function join(after) { joinCb = after || null; modal(`<h3>Join the community</h3><p class="mut">Pick a handle to post bots and comments. No email needed in this demo.</p><label>Handle<input id="jh" maxlength="20" placeholder="e.g. goldtrader_21" autocomplete="off"></label><label>Display name<input id="jn" maxlength="40" placeholder="Your name"></label><div class="err" id="je"></div><button class="btn" data-act="joinok">Join</button>`); }
  function runModal() {
    const b = cur.bot.bot;
    if (b.free) { if (!mine.includes(b.id)) { mine.push(b.id); ls.set("mine", mine); } toast("Added to your bots"); return; }
    modal(`<h3>Run ${esc(b.name)}</h3><p class="mut">Choose how to try this strategy by @${esc(b.owner)}.</p><label class="opt"><input type="radio" name="pl" value="day" checked><span><b>1-day backtest</b><small>Replay one trading day on this bot’s rules</small></span><b>$30</b></label><label class="opt"><input type="radio" name="pl" value="month"><span><b>Full one-month bot</b><small>Run the complete bot for 30 days</small></span><b>$800</b></label><button class="btn" data-act="pay">Continue</button><p class="mut sm">Demo checkout: no card is charged and nothing is purchased.</p>`);
  }
  function doPost() { const t = $("#ct").value.trim(); if (!t) return; api("POST", `/api/bots/${cur.id}/comments`, { handle: me.handle, text: t }).then(c => { $("#ct").value = ""; if (!$("#c" + c.id)) { $("#cl").insertAdjacentHTML("afterbegin", cm(c, cur.bot.bot.owner, "slide")); const n = $("#cn"); if (n) n.textContent = (+n.textContent.split(" ")[0] + 1) + " comments"; } }).catch(e => toast(e.message, true)); }
  function doSubmit() {
    api("POST", "/api/bots", { handle: me.handle, strat: $("#ps").value, asset: $("#pa").value, risk: $("#pr").value, free: $("#pf").value === "free", desc: $("#pd").value }).then(b => { toast("Your bot is live"); location.hash = "#/bot/" + b.id; }).catch(e => toast(e.message, true));
  }
  document.addEventListener("click", e => {
    const t = e.target; let el;
    if ((el = t.closest("[data-f]"))) { ex.f = el.dataset.f; ex.n = 24; $$(".chip").forEach(c => c.classList.toggle("on", c === el)); fill(); return; }
    if ((el = t.closest("[data-act]"))) {
      const a = el.dataset.act;
      if (a === "close") closeM();
      else if (a === "more") { ex.n += 24; fill(); }
      else if (a === "join") join();
      else if (a === "joinok") {
        const h = $("#jh").value.trim().toLowerCase(), n = $("#jn").value.trim() || h;
        if (!/^[a-z0-9_]{3,20}$/.test(h)) { $("#je").textContent = "Handle: 3–20 letters, numbers or underscores"; return; }
        api("POST", "/api/me", { handle: h, name: n }).then(u => { me = u; ls.set("me", me); renderMe(); closeM(); toast("Welcome, @" + u.handle); if (joinCb) joinCb(); if (cur.v === "settings") route(); }).catch(er => { $("#je").textContent = er.message; });
      }
      else if (a === "signout") { me = null; ls.set("me", null); renderMe(); route(); }
      else if (a === "post") { if (!me) join(doPost); else doPost(); }
      else if (a === "submit") { if (!me) join(doSubmit); else doSubmit(); }
      else if (a === "like") { const id = +el.dataset.id, on = !liked.has(id); api("POST", `/api/comments/${id}/like`, { on }).then(r => { if (on) liked.add(id); else liked.delete(id); ls.set("liked", [...liked]); el.classList.toggle("on", on); $("span", el).textContent = r.likes; }).catch(er => toast(er.message, true)); }
      else if (a === "report") toast("Thanks, reported. Reports aren’t reviewed in this demo.");
      else if (a === "copy") { try { navigator.clipboard.writeText(location.href); toast("Link copied"); } catch (er) { toast("Copy the address from your browser"); } }
      else if (a === "run") runModal();
      else if (a === "pay") {
        const v = $$('input[name="pl"]').filter(i => i.checked)[0], month = v && v.value === "month", b = cur.bot.bot;
        el.disabled = true; el.textContent = "Processing…";
        setTimeout(() => { const label = month ? "Full one-month bot" : "1-day backtest", price = month ? 800 : 30; plans.push({ id: b.id, name: b.name, label, price }); ls.set("plans", plans); modal(`<h3>All set (demo)</h3><p>${esc(label)} for <b>${esc(b.name)}</b> is added to your account.</p><p class="mut">Order TBM-${Math.random().toString(36).slice(2, 8).toUpperCase()}. No card was charged and nothing was purchased.</p><button class="btn" data-act="close">Done</button>`); }, 1100);
      }
      else if (a === "follow") {
        const h = el.dataset.h, on = !following.has(h);
        api("POST", `/api/users/${h}/follow`, { on }).then(r => { if (on) following.add(h); else following.delete(h); ls.set("fol", [...following]); el.textContent = on ? "Following" : "Follow"; el.classList.toggle("ghost", on); $("#fc").textContent = fmtN(r.followers); }).catch(er => toast(er.message, true));
      }
      return;
    }
    if ((el = t.closest("[data-go]"))) location.hash = el.dataset.go;
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeM(); if (e.key === "Enter" && e.target.dataset && e.target.dataset.go) location.hash = e.target.dataset.go; });
  document.addEventListener("input", e => { if (e.target.id === "q") { ex.q = e.target.value; ex.n = 24; fill(); } });
  document.addEventListener("change", e => { const k = e.target.dataset && e.target.dataset.cfg; if (k) { cfg[k] = e.target.type === "checkbox" ? e.target.checked : e.target.value; ls.set("cfg", cfg); applyCfg(); } if (e.target.id === "so") { ex.s = e.target.value; fill(); } });
  window.addEventListener("hashchange", route);
  applyCfg(); renderMe();
  poll().then(route); setInterval(poll, 3000);
}

const CSS = `:root{--bg:#0f0b2b;--bg2:#171243;--card:rgba(255,255,255,.06);--line:rgba(255,255,255,.12);--ink:#f1edff;--mut:#a59fcb;--acc:#8b6cff;--up:#37d39a;--dn:#ff7a68;color-scheme:dark;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}
:root[data-theme=light]{--bg:#f4f1fb;--bg2:#fff;--card:#fff;--line:rgba(31,20,84,.14);--ink:#1b1340;--mut:#5b5384;--acc:#5b3fd6;--up:#0f8a62;--dn:#c8402f;color-scheme:light}
@media(prefers-color-scheme:light){:root[data-theme=auto]{--bg:#f4f1fb;--bg2:#fff;--card:#fff;--line:rgba(31,20,84,.14);--ink:#1b1340;--mut:#5b5384;--acc:#5b3fd6;--up:#0f8a62;--dn:#c8402f;color-scheme:light}}
*{box-sizing:border-box;margin:0}body{background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;min-height:100vh}
a{color:inherit;text-decoration:none}a:hover{color:var(--acc)}button{font:inherit;cursor:pointer;color:inherit;border:0;background:none}
:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.top2{display:flex;align-items:center;gap:14px;padding:12px 20px;border-bottom:1px solid var(--line);background:var(--bg2);flex-wrap:wrap}
.logo{font-weight:800;letter-spacing:-.02em}.dm{font-size:10px;border:1px solid var(--line);border-radius:6px;padding:0 5px;color:var(--mut);margin-left:6px;vertical-align:middle}
nav{display:flex;gap:4px;margin-right:auto}nav a{padding:6px 12px;border-radius:99px;color:var(--mut);font-weight:600;font-size:14px}nav a.on,nav a:hover{background:var(--card);color:var(--ink)}
.row{display:flex;align-items:center;gap:10px}.grow{flex:1;min-width:0}.top{align-items:flex-start}
.btn{display:inline-block;background:linear-gradient(90deg,#ff7a45,#ff5d8f);color:#fff;border-radius:99px;padding:10px 20px;font-weight:600}.btn:hover{color:#fff;filter:brightness(1.08)}
.btn.ghost{background:transparent;border:1px solid var(--acc);color:var(--acc)}.btn.sm{padding:6px 14px;font-size:14px}.btn:disabled{opacity:.6}
.tick{display:flex;align-items:center;border-bottom:1px solid var(--line);background:var(--bg2);font-size:13px;overflow:hidden}
.sim{padding:4px 10px;font-weight:700;font-size:11px;color:var(--mut);border-right:1px solid var(--line);flex:none}
.mq{overflow:hidden;flex:1}.trk{display:flex;width:max-content;animation:mq 60s linear infinite}.mq:hover .trk{animation-play-state:paused}
.tk{padding:5px 16px;white-space:nowrap;border-radius:4px}.tk i{font-style:normal}.fu{animation:fu .8s}.fd{animation:fd .8s}
@keyframes mq{to{transform:translateX(-50%)}}@keyframes fu{from{background:rgba(55,211,154,.35)}}@keyframes fd{from{background:rgba(255,122,104,.35)}}
@keyframes sl{from{opacity:0;transform:translateY(-10px)}}@keyframes fd2{from{opacity:0;transform:translateY(6px)}}@keyframes pl{50%{opacity:.35}}
main{max-width:1100px;margin:0 auto;padding:20px 18px 40px}main.fade{animation:fd2 .35s}.compact main{padding-top:10px}.compact .card{padding:10px}
h1.h{font-size:28px;letter-spacing:-.02em;margin-bottom:12px}h2{font-size:20px;margin:28px 0 10px}h3{margin:14px 0 6px}
.hero{position:relative;border-radius:22px;overflow:hidden;background:linear-gradient(180deg,#1F1454,#3A2885);color:#fff;min-height:340px;display:flex;align-items:center}
.hero canvas{position:absolute;inset:0;width:100%;height:100%}.hc{position:relative;padding:36px 28px;max-width:560px}
.hero h1{font-size:clamp(30px,5vw,46px);line-height:1.08;letter-spacing:-.03em;margin:8px 0 10px}.hero p{color:#ddd6fb;margin-bottom:18px}.hero .mut{color:#cfc7f5;margin-top:14px}
.eb{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#ffb48f;font-weight:600}
.dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--up);margin-right:6px;animation:pl 1.6s infinite}
.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(260px,100%),1fr));gap:12px}
.bc{cursor:pointer;display:flex;flex-direction:column;gap:10px;transition:transform .18s,border-color .18s}.bc:hover{transform:translateY(-3px);border-color:var(--acc)}
.sp{height:34px}.sp svg{width:100%;height:100%}.nospark{font-size:12px;color:var(--mut);padding-top:8px}
.stats{justify-content:space-between}.stats span{display:flex;flex-direction:column;font-size:14px}small{font-size:11px;color:var(--mut)}
.mut{color:var(--mut);font-size:14px}.sm{font-size:12px}.up{color:var(--up)}.dn{color:var(--dn)}
.av{display:inline-grid;place-items:center;border-radius:50%;color:#fff;font-weight:700;flex:none}
.vc{display:inline-grid;place-items:center;width:15px;height:15px;border-radius:50%;background:#1d9bf0;color:#fff;font-size:10px;font-style:normal;vertical-align:middle;margin-left:3px}
.tag{font-size:11px;font-weight:600;padding:2px 8px;border-radius:99px;white-space:nowrap}.free{background:rgba(55,211,154,.18);color:var(--up)}.new{background:rgba(255,180,60,.18);color:#e5a02b}.own{background:rgba(139,108,255,.2);color:var(--acc);margin-left:6px}
.car{display:flex;gap:12px;overflow-x:auto;padding-bottom:8px}.uc{flex:none;width:170px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:2px}.uc:hover{border-color:var(--acc)}
.bar{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px}input,select,textarea{font:inherit;padding:10px 12px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink);width:100%}.bar input{flex:1 1 220px;width:auto}.bar select{width:auto}
.chips{display:flex;gap:8px;overflow-x:auto;margin-bottom:14px}.chip{border:1px solid var(--line);background:var(--card);border-radius:99px;padding:6px 14px;font-size:14px;white-space:nowrap}.chip.on{background:var(--acc);border-color:var(--acc);color:#fff}
.center{text-align:center;margin-top:16px}.empty{text-align:center;color:var(--mut);padding:30px 10px;grid-column:1/-1}
.ev{display:flex;gap:10px;padding:10px 0;border-top:1px solid var(--line);font-size:14px}.ev:first-child{border:0}.q{background:var(--bg);border-radius:10px;padding:6px 10px;margin:4px 0;color:var(--mut)}.slide{animation:sl .5s}
.two{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px}.lr{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--line)}.lr:first-child{border:0}.hot{color:#ff9a5c;font-weight:600}
.back{display:inline-block;margin-bottom:10px;color:var(--mut);font-size:14px}.live{margin:12px 0;font-size:14px;color:var(--mut)}.chart{height:170px;margin:8px 0}.chart svg{width:100%;height:100%}
.g4{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;margin:14px 0}.g4>div{background:var(--bg);border-radius:12px;padding:10px;display:flex;flex-direction:column}.g4 b{font-size:20px}
.comp{display:flex;gap:10px;align-items:flex-start;margin-bottom:8px}.comp textarea{flex:1}.cm{display:flex;gap:10px;padding:12px 0;border-top:1px solid var(--line)}.cm p{margin:2px 0 4px;font-size:15px}
.lk{border:1px solid var(--line);border-radius:99px;padding:1px 10px;font-size:12px;color:var(--mut)}.lk.on{background:var(--acc);color:#fff;border-color:var(--acc)}
.form{display:flex;flex-direction:column;gap:12px;margin-bottom:14px}.form label{display:flex;flex-direction:column;gap:4px;font-size:14px;color:var(--mut)}.sw{flex-direction:row!important;align-items:center;gap:8px!important;color:var(--ink)!important}.sw input{width:auto}
details{border-top:1px solid var(--line);padding:10px 0}details:first-child{border:0}summary{cursor:pointer;font-weight:600}details p{color:var(--mut);margin-top:6px}
.tw{overflow-x:auto;padding:0}table{width:100%;border-collapse:collapse;min-width:480px}th,td{text-align:left;padding:10px 14px;border-top:1px solid var(--line)}th{color:var(--mut);font-size:12px;border:0}td svg{width:100px;height:24px}tr.fu{animation:fu .8s}tr.fd{animation:fd .8s}
.mb{position:fixed;inset:0;background:rgba(5,3,20,.65);display:none;place-items:center;padding:16px;z-index:50}.mb.open{display:grid}
.modal{position:relative;background:var(--bg2);border:1px solid var(--line);border-radius:18px;padding:22px;width:100%;max-width:440px;display:flex;flex-direction:column;gap:12px;max-height:90vh;overflow:auto}.x{position:absolute;right:12px;top:8px;font-size:24px;color:var(--mut)}
.modal label{display:flex;flex-direction:column;gap:4px;font-size:14px;color:var(--mut)}.opt{flex-direction:row!important;align-items:center;gap:10px!important;border:1px solid var(--line);border-radius:12px;padding:12px;color:var(--ink)!important}.opt span{flex:1;display:flex;flex-direction:column}.opt input{width:auto}.err{color:var(--dn);font-size:13px}
#toast{position:fixed;left:50%;bottom:calc(20px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);background:#241a5e;color:#fff;padding:10px 18px;border-radius:99px;z-index:80;display:none;max-width:90%;font-size:14px}#toast.on{display:block}#toast.bad{background:#8a2a1e}
footer{max-width:1100px;margin:0 auto;padding:0 18px 40px;font-size:12px;color:var(--mut);display:flex;gap:14px;flex-wrap:wrap}
.noanim *,.noanim *::before{animation:none!important;transition:none!important}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
@media(max-width:560px){.top2{padding:10px 12px}.hide{display:none}}`;

const HTML = `<!DOCTYPE html>
<html lang="en" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>Trading Bots Marketplace</title><meta name="description" content="Browse trading bots from the community, follow traders, and read what people think."><style>${CSS}</style></head>
<body>
<header class="top2"><a class="logo" href="#/">Trading Bots Marketplace<span class="dm">DEMO</span></a><nav><a href="#/explore">Explore</a><a href="#/community">Community</a><a href="#/markets">Markets</a></nav><span class="mut hide"><span class="dot"></span><span class="onl">…</span> online</span><a class="btn sm" href="#/post">Post a bot</a><span id="me"></span></header>
<div class="tick"><span class="sim" title="Simulated prices">SIM</span><div class="mq"><div id="trk" class="trk"></div></div></div>
<main id="app"><div class="empty">Loading…</div></main>
<footer><a href="#/help">Help</a><a href="#/settings">Settings</a><span>Demo environment: activity and prices are simulated. No real money or exchanges. Not financial advice.</span></footer>
<div id="md" class="mb"></div><div id="toast" role="status"></div>
<script>(${client.toString()})()</script>
</body></html>`;

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost"), p = url.pathname;
    res.setHeader("X-Content-Type-Options", "nosniff"); res.setHeader("Referrer-Policy", "no-referrer");
    if (p.startsWith("/api/")) return await api(req, res, url);
    if (p === "/favicon.ico") { res.writeHead(204); return res.end(); }
    if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405, { Allow: "GET, HEAD" }); return res.end(); }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" });
    res.end(req.method === "HEAD" ? undefined : HTML);
  } catch (e) {
    if (e && e.code && e.code >= 400 && e.code < 500) return json(res, e.code, { error: e.message });
    console.error(e); if (!res.headersSent) json(res, 500, { error: "Server error" }); else res.end();
  }
});
server.listen(PORT, "0.0.0.0", () => console.log("Trading Bots Marketplace listening on " + PORT));
process.on("SIGTERM", () => { server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 5000).unref(); });