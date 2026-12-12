// Formula Corsaro v50: Challenges. Optional scenarios for both sports, with bronze / silver / gold medals and personal
// records kept on this device (localStorage "gp-challenges"; not part of career saves, not sent anywhere).
// No timers, no daily pressure: play any challenge, any time, as often as you like.
(() => {
  const U = GP.U, esc = s => U.esc(String(s == null ? "" : s)), KEY = "gp-challenges", MED = ["", "🥉", "🥈", "🥇"], MEDN = ["Not yet", "Bronze", "Silver", "Gold"];
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } };
  const store = d => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { } };
  const posOf = r => r && r.order ? r.order.findIndex(x => x.mine) + 1 : 0, out = r => !r || !r.order || (r.order.find(x => x.mine) || {}).out;
  // each challenge: how it's set up, the medal rules (shown up front), and how a result is judged (0 = no medal)
  const LIST = [
    { id: "f1-back", sport: "f1", t: "Charge from the back", d: "Monza, 5 laps, starting last. Pass the field.", rule: "🥉 top 10 · 🥈 top 5 · 🥇 win",
      run: done => GP.FreeRoam.challenge({ track: "monza", mode: "race", laps: 5, start: "back", wet: false, diff: "normal", ai: null, players: 1 }, done),
      judge: r => { const p = posOf(r); return out(r) || !p ? 0 : p === 1 ? 3 : p <= 5 ? 2 : p <= 10 ? 1 : 0; }, score: r => posOf(r) ? "P" + posOf(r) : "–", better: (a, b) => a < b, val: r => posOf(r) || 99 },
    { id: "f1-rain", sport: "f1", t: "Rain master", d: "Silverstone in the wet, 4 laps, from mid-grid.", rule: "🥉 top 8 · 🥈 podium · 🥇 win",
      run: done => GP.FreeRoam.challenge({ track: "silverstone", mode: "race", laps: 4, start: "mid", wet: true, diff: "normal", ai: null, players: 1 }, done),
      judge: r => { const p = posOf(r); return out(r) || !p ? 0 : p === 1 ? 3 : p <= 3 ? 2 : p <= 8 ? 1 : 0; }, score: r => posOf(r) ? "P" + posOf(r) : "–", better: (a, b) => a < b, val: r => posOf(r) || 99 },
    { id: "f1-pole", sport: "f1", t: "Lights to flag", d: "Hungaroring from pole on Hard. Hold them off.", rule: "🥉 top 5 · 🥈 podium · 🥇 win",
      run: done => GP.FreeRoam.challenge({ track: "hungaroring", mode: "race", laps: 5, start: "pole", wet: false, diff: "hard", ai: null, players: 1 }, done),
      judge: r => { const p = posOf(r); return out(r) || !p ? 0 : p === 1 ? 3 : p <= 3 ? 2 : p <= 5 ? 1 : 0; }, score: r => posOf(r) ? "P" + posOf(r) : "–", better: (a, b) => a < b, val: r => posOf(r) || 99 },
    { id: "f1-monaco", sport: "f1", t: "Monaco hot lap", d: "Three flying laps round Monaco. How close to the perfect lap can you get?", rule: "🥉 within 4% · 🥈 within 2.5% · 🥇 within 1.2%",
      run: done => GP.FreeRoam.challenge({ track: "monaco", mode: "hot", wet: false }, done),
      judge: r => { if (!r || !r.best || !r.opt) return 0; const x = r.best / r.opt; return x <= 1.012 ? 3 : x <= 1.025 ? 2 : x <= 1.04 ? 1 : 0; }, score: r => r && r.best && r.opt ? (r.best / r.opt * 100).toFixed(1) + "%" : "–", better: (a, b) => a < b, val: r => r && r.best && r.opt ? r.best / r.opt : 9 },
    { id: "fb-comeback", sport: "fb", t: "Comeback", d: "0–1 down with 30 minutes left against a top side. Turn it round.", rule: "🥉 draw · 🥈 win · 🥇 win by 2+",
      run: done => { const top = GP.Kickoff.clubsOf("ENG1"); if (!top || top.length < 8) return GP.toast("Football data didn't load"); GP.Kickoff.challenge({ h: top[6] || top[top.length - 1], a: top[0], fH: "", fA: "", mine: 0, mins: 6, diff: "normal" }, { startScore: [0, 1], startMin: 60, comp: "Challenge · Comeback" }, done); },
      judge: r => { if (!r || r.quit) return 0; const d = r.hg - r.ag; return d >= 2 ? 3 : d >= 1 ? 2 : d === 0 ? 1 : 0; }, score: r => r ? `${r.hg}–${r.ag}` : "–", better: (a, b) => a > b, val: r => r ? r.hg - r.ag : -9 },
    { id: "fb-giant", sport: "fb", t: "Giant-killer", d: "A smaller club away at the best team in England. Full match.", rule: "🥉 draw · 🥈 win · 🥇 win to nil",
      run: done => { const top = GP.Kickoff.clubsOf("ENG1"); if (!top || top.length < 12) return GP.toast("Football data didn't load"); GP.Kickoff.challenge({ h: top[0], a: top[top.length - 3] || top[top.length - 1], fH: "", fA: "", mine: 1, mins: 6, diff: "normal" }, { comp: "Challenge · Giant-killer" }, done); },
      judge: r => { if (!r || r.quit) return 0; const my = r.ag, op = r.hg; return my > op && op === 0 ? 3 : my > op ? 2 : my === op ? 1 : 0; }, score: r => r ? `${r.ag}–${r.hg}` : "–", better: (a, b) => a > b, val: r => r ? r.ag - r.hg : -9 },
    { id: "fb-late", sport: "fb", t: "Late winner", d: "1–1 at 75 minutes in a big derby. Find a winner.", rule: "🥉 don't lose · 🥈 win · 🥇 win without conceding",
      run: done => { const top = GP.Kickoff.clubsOf("ENG1"); if (!top || top.length < 4) return GP.toast("Football data didn't load"); GP.Kickoff.challenge({ h: top[1], a: top[2], fH: "", fA: "", mine: 0, mins: 6, diff: "normal" }, { startScore: [1, 1], startMin: 75, comp: "Challenge · Late winner" }, done); },
      judge: r => { if (!r || r.quit) return 0; return r.hg > r.ag && r.ag === 1 ? 3 : r.hg > r.ag ? 2 : r.hg === r.ag ? 1 : 0; }, score: r => r ? `${r.hg}–${r.ag}` : "–", better: (a, b) => a > b, val: r => r ? r.hg - r.ag : -9 },
  ];
  function record(c, r) {
    const all = load(), prev = all[c.id] || { medal: 0, best: null, tries: 0 }, medal = c.judge(r), v = c.val(r);
    const next = { medal: Math.max(prev.medal || 0, medal), best: prev.best == null || c.better(v, prev.best) ? v : prev.best, bestTxt: prev.best == null || c.better(v, prev.best) ? c.score(r) : prev.bestTxt, tries: (prev.tries || 0) + 1, at: Date.now() };
    all[c.id] = next; store(all); return { medal, prev, next };
  }
  function openList(sport) {
    const all = load(), rows = LIST.filter(c => !sport || c.sport === sport).map(c => { const r = all[c.id] || {};
      return `<div class="ch-row"><div class="ch-m">${MED[r.medal || 0] || "○"}</div><div class="ch-b"><b>${esc(c.t)}</b><span>${esc(c.d)}</span><em>${esc(c.rule)}${r.bestTxt ? ` · your best: ${esc(r.bestTxt)}` : ""}</em></div><button class="btn pri" data-a="ch:run" data-id="${c.id}">Play</button></div>`; }).join("");
    const got = LIST.reduce((n, c) => n + ((all[c.id] || {}).medal || 0), 0);
    GP.modal(`<h2>🏆 Challenges</h2><p class="muted">Optional scenarios. Medals and your best results are kept on this device. ${got}/${LIST.length * 3} medal points.</p>
      <div class="ch-tabs">${[["", "All"], ["f1", "F1"], ["fb", "Football"]].map(([k, l]) => `<button class="${(sport || "") === k ? "on" : ""}" data-a="ch:open" data-k="${k}">${l}</button>`).join("")}</div><div class="ch-list">${rows}</div>
      <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn" data-a="gp:close">Close</button></div>`);
  }
  function run(id) {
    const c = LIST.find(x => x.id === id); if (!c) return; GP.close();
    c.run(r => { const { medal, prev, next } = record(c, r), up = medal > (prev.medal || 0);
      GP.modal(`<div class="ch-res"><div class="ch-big">${medal ? MED[medal] : "🏁"}</div><h2>${esc(c.t)}</h2><p><b>${esc(c.score(r))}</b> · ${medal ? MEDN[medal] + (up ? " (new best medal!)" : "") : "No medal this time"}</p><p class="muted">${esc(c.rule)}</p><p class="muted">Your best: ${esc(next.bestTxt || "–")} · ${next.tries} ${next.tries === 1 ? "try" : "tries"}</p>
        <div class="row" style="gap:10px;justify-content:center"><button class="btn" data-a="ch:open" data-k="${c.sport}">All challenges</button><button class="btn pri" data-a="ch:run" data-id="${c.id}">Try again</button></div></div>`); });
  }
  GP.on("ch:open", el => openList(el && el.dataset ? el.dataset.k || "" : ""));
  GP.on("ch:run", el => run(el.dataset.id));
  GP.Challenges = { LIST, open: openList, run, load, record };
})();
