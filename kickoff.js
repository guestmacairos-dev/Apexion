// Formula Corsaro: Kick-off. Football's free roam: pick any two clubs from the 18 leagues, choose who you control,
// the formation, kits, length, difficulty and floodlights, and play. Nothing here touches your saves.
(function () {
  "use strict";
  const U = GP.U, esc = U.esc, D = () => window.FBDATA;
  const LENS = [2, 4, 6, 8, 10, 15], DIFFS = ["easy", "normal", "hard", "legend"];
  const S = () => { const s = GP.settings(); s.ko = Object.assign({ h: null, a: null, lgH: "ENG1", lgA: "ENG1", fH: "", fA: "", mine: 0, mins: 4, diff: "normal", tod: "auto", kitH: "home", kitA: "auto", rec: { w: 0, d: 0, l: 0 }, last: null }, s.ko || {}); return s.ko; };
  const save = () => GP.saveSettings();
  const clubsOf = lg => { const L = D().leagues.find(l => l.id === lg); return (L ? L.clubs : []).filter(id => D().clubs[id]).sort((x, y) => (D().clubs[y].rep || 0) - (D().clubs[x].rep || 0)); };
  const abbr = n => { const w = String(n).replace(/\b(FC|CF|AFC|SC|AC|SS|SSC|AS|CD|RC|UD|SD|CA|FK|SK|BV|VfB|VfL|TSG|1\.)\b/g, "").trim().split(/\s+/).filter(Boolean); if (w.length > 1 && /^(City|United|Utd|Town|County|Rovers|Wanderers|Albion|Athletic|Hotspur)$/i.test(w[1])) return (w[0][0] + w[1].slice(0, 2)).toUpperCase(); return (w.length > 1 && w[0].length <= 4 ? w[0].slice(0, 1) + w[1].slice(0, 2) : (w[0] || n).slice(0, 3)).toUpperCase(); };
  const stars = o => Math.max(.5, Math.min(5, Math.round((o - 56) / 6 * 2) / 2));
  const starHtml = o => { const s = stars(o); return `<span class="ko-st" title="${s} stars">${[1, 2, 3, 4, 5].map(i => `<i class="${s >= i ? "f" : s >= i - .5 ? "h" : ""}"></i>`).join("")}</span>`; };
  const badge = (c, big) => `<span class="ko-crest${big ? " big" : ""}" style="--a:${c.col[0]};--b:${c.col[1] || "#fff"}"><b>${esc(abbr(c.n))}</b></span>`;
  const hexD = (x, y) => { const p = q => [1, 3, 5].map(i => parseInt((q || "#000000").slice(i, i + 2), 16)); const A = p(x), B = p(y); return Math.abs(A[0] - B[0]) + Math.abs(A[1] - B[1]) + Math.abs(A[2] - B[2]); };
  // fill in any missing picks: a big club at home, a rival away
  function ensure() {
    const f = S(); if (!D()) return f;
    if (!f.h || !D().clubs[f.h]) { f.lgH = f.lgH || "ENG1"; f.h = clubsOf(f.lgH)[0]; }
    if (!f.a || !D().clubs[f.a] || f.a === f.h) { f.lgA = f.lgA || f.lgH; f.a = clubsOf(f.lgA).find(id => id !== f.h); }
    f.lgH = D().clubs[f.h].lg; f.lgA = D().clubs[f.a].lg; return f;
  }
  const team = (side) => { const f = S(); return GP._fb.kickTeam(side === 0 ? f.h : f.a, side === 0 ? f.fH : f.fA); };
  // shirts: home wears home unless you ask for the change kit; away wears whatever clashes least
  function kits(H, A) {
    const f = S(), hs = f.kitH === "away" ? (H.col[1] || "#f8fafc") : H.col[0];
    const pref = f.kitA === "home" ? [A.col[0]] : f.kitA === "away" ? [A.col[1] || "#f8fafc"] : [A.col[0], A.col[1], "#f8fafc", "#111827"];
    const as = pref.find(c => c && hexD(c, hs) > 200) || (f.kitA === "auto" ? "#f8fafc" : pref[0]);
    const gks = ["#facc15", "#22d3ee", "#f472b6", "#a3e635", "#111827"], gk = (...av) => gks.find(g => av.every(c => hexD(g, c) > 160)) || "#facc15";
    const hg = gk(hs, as), ag = gk(hs, as, hg), shorts = (c, shirt) => shirt === c.col[0] ? (c.col[1] || "#111827") : c.col[0] === shirt ? "#111827" : c.col[0];
    return { h: [hs, shorts(H, hs)], a: [as, shorts(A, as)], hg, ag };
  }
  function sidePanel(T, side) {
    const f = S(), me = f.mine === side, lg = side === 0 ? f.lgH : f.lgA, top = T.players.slice().sort((p, q) => q.o - p.o).slice(0, 3);
    const bar = (k, v) => `<div class="ko-bar"><span>${k}</span><i><b style="width:${U.clamp((v - 50) / 40 * 100, 4, 100)}%"></b></i><em>${v}</em></div>`;
    return `<div class="ko-side ${me ? "me" : ""}" style="--a:${T.col[0]};--b:${T.col[1] || "#fff"}">
      <div class="ko-tag">${side === 0 ? "Home" : "Away"}${me ? " · <b>You</b>" : " · CPU"}</div>
      <div class="ko-club"><button class="ko-arr" data-a="ko:step" data-s="${side}" data-d="-1" aria-label="Previous club">‹</button>${badge(T, true)}<button class="ko-arr" data-a="ko:step" data-s="${side}" data-d="1" aria-label="Next club">›</button></div>
      <div class="ko-name">${esc(T.n)}</div><div class="ko-meta">${starHtml(T.ovr)} <span>${T.ovr} OVR</span></div>
      ${bar("ATT", T.att)}${bar("MID", T.mid)}${bar("DEF", T.def)}
      <div class="ko-row"><label>Formation</label><select data-ko="f${side}">${GP._fb.FORMS.map(x => `<option ${x === T.f ? "selected" : ""}>${x}</option>`).join("")}</select></div>
      <div class="ko-keyp">${top.map(p => `<div><b>${p.o}</b><span>${esc(p.n)}</span><em>${p.pos}</em></div>`).join("")}</div>
      <div class="ko-row"><label>League</label><select data-ko="lg${side}">${D().leagues.map(l => `<option value="${l.id}" ${l.id === lg ? "selected" : ""}>${esc(l.cty)} · ${esc(l.n)}</option>`).join("")}</select></div>
      <div class="ko-grid">${clubsOf(lg).map(id => { const c = D().clubs[id]; return `<button class="ko-cl ${id === T.id ? "on" : ""}" data-a="ko:club" data-s="${side}" data-id="${id}" title="${esc(c.n)}">${badge(c)}<span>${esc(c.n)}</span></button>`; }).join("")}</div>
    </div>`;
  }
  function draw() {
    if (!D() || !GP._fb || !GP._fb.kickTeam) { GP.toast("Football data didn't load"); return; }
    const f = ensure(), H = team(0), A = team(1), r = f.rec;
    const chip = (a, k, v, lab) => `<button class="btn sm ${String(f[k]) === String(v) ? "pri" : ""}" data-a="ko:set" data-k="${k}" data-v="${v}">${lab}</button>`;
    GP.modal(`<div class="ko">
      <div class="row ko-head"><div><h2 style="margin:0">⚽ Kick-off</h2><div class="muted">Pick any two clubs and play. Nothing here touches your saves.</div></div><div class="grow"></div>${r.w + r.d + r.l ? `<span class="pill ko-rec">Your record <b>${r.w}W ${r.d}D ${r.l}L</b></span>` : ""}<button class="btn ghost" data-a="gp:close">Close</button></div>
      <div class="ko-main">
        ${sidePanel(H, 0)}
        <div class="ko-mid">
          <div class="ko-vs"><span>${esc(abbr(H.n))}</span><b>VS</b><span>${esc(abbr(A.n))}</span></div>
          <div class="ko-opt"><div class="lbl">You control</div><div class="row">${chip("", "mine", 0, "Home")}${chip("", "mine", 1, "Away")}</div></div>
          <div class="ko-opt"><div class="lbl">Match length (real time)</div><div class="row wrap">${LENS.map(m => chip("", "mins", m, m + " min")).join("")}</div></div>
          <div class="ko-opt"><div class="lbl">Difficulty</div><div class="row wrap">${DIFFS.map(d => chip("", "diff", d, (GP.DIFF[d] || { n: d }).n)).join("")}</div></div>
          <div class="ko-opt"><div class="lbl">Kick-off time</div><div class="row">${chip("", "tod", "auto", "Auto")}${chip("", "tod", "day", "Afternoon")}${chip("", "tod", "night", "Under the lights")}</div></div>
          <div class="ko-opt"><div class="lbl">Kits</div><div class="row wrap"><span class="dim" style="font-size:12px">Home</span>${chip("", "kitH", "home", "Home")}${chip("", "kitH", "away", "Change")}<span class="dim" style="font-size:12px;margin-left:6px">Away</span>${chip("", "kitA", "auto", "Auto")}${chip("", "kitA", "home", "Home")}${chip("", "kitA", "away", "Change")}</div></div>
          <div class="row" style="gap:8px;justify-content:center"><button class="btn" data-a="ko:rand">🎲 Random match</button><button class="btn" data-a="ko:swap">⇄ Swap</button></div>
          <button class="btn ko-ch" data-a="ch:open" data-k="fb">🏆 Challenges</button><button class="pt-go ko-go" data-a="ko:go">KICK OFF ›</button>
          <div class="dim" style="font-size:12px;text-align:center">Camera, controls and sound are the same as career matches. Press C in a match to change camera.</div>
        </div>
        ${sidePanel(A, 1)}
      </div></div>`, "wide ko-modal");
    document.querySelectorAll(".ko select").forEach(sel => sel.addEventListener("change", () => {
      const k = sel.dataset.ko, f2 = S(), side = +k.slice(-1);
      if (k.startsWith("lg")) { const ids = clubsOf(sel.value); if (!ids.length) return; if (side === 0) { f2.lgH = sel.value; f2.h = ids[0] === f2.a && ids[1] ? ids[1] : ids[0]; f2.fH = ""; } else { f2.lgA = sel.value; f2.a = ids[0] === f2.h && ids[1] ? ids[1] : ids[0]; f2.fA = ""; } }
      else if (side === 0) f2.fH = sel.value; else f2.fA = sel.value;
      save(); draw();
    }));
    document.querySelectorAll(".ko-grid .ko-cl.on").forEach(el => el.scrollIntoView({ block: "nearest" }));
  }
  GP.on("ko:open", () => draw());
  GP.on("ko:set", el => { const f = S(), k = el.dataset.k, v = el.dataset.v; f[k] = k === "mine" || k === "mins" ? +v : v; save(); draw(); });
  GP.on("ko:club", el => { const f = S(), side = +el.dataset.s, id = el.dataset.id; if (side === 0) { if (id === f.a) f.a = f.h; f.h = id; f.fH = ""; } else { if (id === f.h) f.h = f.a; f.a = id; f.fA = ""; } save(); draw(); });
  GP.on("ko:step", el => { const f = S(), side = +el.dataset.s, cur = side === 0 ? f.h : f.a, ids = clubsOf(D().clubs[cur].lg), i = ids.indexOf(cur); let n = ids[(i + +el.dataset.d + ids.length) % ids.length]; if (n === (side === 0 ? f.a : f.h)) n = ids[(i + 2 * +el.dataset.d + ids.length) % ids.length]; if (side === 0) { f.h = n; f.fH = ""; } else { f.a = n; f.fA = ""; } save(); draw(); });
  GP.on("ko:swap", () => { const f = S(); [f.h, f.a] = [f.a, f.h]; [f.fH, f.fA] = [f.fA, f.fH]; f.mine = 1 - f.mine; save(); draw(); });
  GP.on("ko:rand", () => { const f = S(), top = D().leagues.filter(l => l.tier === 1), pick = () => U.pick(clubsOf(U.pick(top).id).slice(0, 8)); f.h = pick(); do { f.a = pick(); } while (f.a === f.h); f.fH = f.fA = ""; save(); draw(); });
  GP.on("ko:go", () => go());
  GP.on("ko:again", () => go());
  GP.on("ko:swapgo", () => { const f = S(); f.mine = 1 - f.mine; save(); go(); });

  let hook = null, extra = null; // v50 challenges
  function go() {
    const f = ensure(), H = team(0), A = team(1); if (!H || !A || H.players.length < 11 || A.players.length < 11) { GP.toast("One of those squads is too small to play"); return; }
    const K = kits(H, A), night = f.tod === "night" ? true : f.tod === "day" ? false : (H.rep || 0) + (A.rep || 0) > 170 || Math.random() < .35;
    const L = D().leagues.find(l => l.id === H.lg), same = H.lg === A.lg;
    GP.close();
    GP.Play.match({
      home: { n: H.n, kit: K.h, gk: K.hg, players: H.players, bench: H.bench }, away: { n: A.n, kit: K.a, gk: K.ag, players: A.players, bench: A.bench },
      mine: f.mine, diff: f.diff, mins: f.mins, comp: same && L ? L.n : "Friendly", lg: same ? H.lg : "", night, leaveLabel: "Leave match", doneLabel: "Continue",
      onDone: res => { if (hook) { const h = hook; hook = null; h(res, H, A); return; } result(H, A, res); }, ...(extra || {})
    }); extra = null;
  }
  function result(H, A, res) {
    const f = S(), my = f.mine === 0 ? res.hg : res.ag, op = f.mine === 0 ? res.ag : res.hg, out = my > op ? "w" : my < op ? "l" : "d";
    if (!res.quit) { f.rec[out]++; f.last = { h: H.n, a: A.n, hg: res.hg, ag: res.ag, out }; save(); }
    const sc = side => (res.scorers || []).filter(g => g.side === side).map(g => `<div>${esc(g.n || "Own goal")} <span class="dim">${g.ml || g.m}'</span></div>`).join("") || `<div class="dim">–</div>`;
    const st = res.stats || {}, row = (k, a, b) => `<tr><td class="r num">${a}</td><td class="c dim">${k}</td><td class="num">${b}</td></tr>`;
    GP.modal(`<div class="ko-ft"><div class="ko-fth">${res.quit ? "Match abandoned" : "Full time"}</div>
      <div class="ko-fts"><div class="t">${badge(H, true)}<b>${esc(H.n)}</b></div><div class="s">${res.hg}<em>–</em>${res.ag}</div><div class="t">${badge(A, true)}<b>${esc(A.n)}</b></div></div>
      ${res.quit ? "" : `<div class="ko-res ${out}">${out === "w" ? "You won" : out === "l" ? "You lost" : "A draw"}</div>`}
      <div class="ko-ftg"><div>${sc("h")}</div><div>${sc("a")}</div></div>
      ${st.sh ? `<table class="ko-ftst">${row("Possession", Math.round(st.pos[0] / Math.max(1, st.pos[0] + st.pos[1]) * 100) + "%", Math.round(st.pos[1] / Math.max(1, st.pos[0] + st.pos[1]) * 100) + "%")}${row("Shots", st.sh[0], st.sh[1])}${row("On target", st.ot[0], st.ot[1])}${st.xg ? row("xG", st.xg[0].toFixed(1), st.xg[1].toFixed(1)) : ""}</table>` : ""}
      <div class="row wrap" style="justify-content:center;gap:8px;margin-top:14px"><button class="btn pri" data-a="ko:again">Rematch</button><button class="btn" data-a="ko:swapgo">Swap sides and play</button><button class="btn" data-a="ko:open">Change teams</button><button class="btn ghost" data-a="gp:close">Done</button></div>
      <div class="dim" style="text-align:center;font-size:12px;margin-top:8px">Kick-off record: ${f.rec.w}W ${f.rec.d}D ${f.rec.l}L</div></div>`);
  }
  // v50 challenges: preset teams/options (and start score/minute), hand the result over, then restore your settings
  function challenge(over, matchOpts, done) { const f = S(), keep = JSON.parse(JSON.stringify(f)); Object.assign(f, over); extra = matchOpts || null; hook = (res, H, A) => { GP.settings().ko = keep; save(); done(res, H, A); }; go(); }
  const strongest = lg => { const L = clubsOf(lg || "ENG1"); return L && L[0]; };
  GP.Kickoff = { open: draw, challenge, clubsOf: lg => clubsOf(lg) };
})();
