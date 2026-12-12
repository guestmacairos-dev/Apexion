// Formula Corsaro · playable football match (3D, low-poly)
// Pitch coords: x 0..105 along the length, y 0..68 across. 3D: X = x - 52.5, Z = y - 34, Y up.
(() => {
  const U = GP.U, PL = 105, PW = 68, GW = 7.32, GH = 2.44, MID = PL / 2;
  const DIFF = { easy: { ai: .93, me: 1.05, tk: -.08, gk: -.06, think: 1.25 }, normal: { ai: 1, me: 1, tk: 0, gk: 0, think: 1 }, hard: { ai: 1.05, me: 1, tk: .05, gk: .04, think: .85 }, legend: { ai: 1.09, me: .98, tk: .1, gk: .07, think: .7 } };
  const KEY = { ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ShiftLeft: "sprint", ShiftRight: "sprint", KeyE: "jockey" };
  let S = null, raf = 0;
  const keys = {}, padPrev = [];
  const hyp = Math.hypot, rnd = (a, b) => a + Math.random() * (b - a);
  const dir = t => (S.half === 1) === (t === 0) ? 1 : -1;       // which way team t attacks (+x or -x)
  const goalX = t => dir(t) > 0 ? PL : 0;                          // the goal team t attacks
  const ownX = t => dir(t) > 0 ? 0 : PL;
  const isAtt = pos => /ST|CF|LW|RW|AM|LM|RM/.test(pos);
  const inBox = (x, y, defT) => Math.abs(x - ownX(defT)) < 16.5 && Math.abs(y - PW / 2) < 20.16;
  const NUM = { GK: [1], RB: [2], LB: [3], CB: [4, 5, 15], DM: [6, 16], CM: [8, 6, 14, 18], RW: [7, 17], RM: [7, 17], ST: [9, 19, 20], CF: [9, 19], AM: [10, 21], LW: [11, 22], LM: [11, 22] };

  // ---------- setting up ----------
  function mkTeam(t, T) {
    const used = new Set();
    return T.players.map((p, i) => {
      if (!p) return null;
      const num = (NUM[p.pos] || [12 + i]).find(n => !used.has(n)) || 23 + i; used.add(num);
      return { t, i, id: p.id, n: p.n, short: p.n.split(" ").slice(-1)[0], pos: p.pos, px: p.px, py: p.py, o: p.o || 65, gk: p.pos === "GK", num,
        x: 0, y: 0, vx: 0, vy: 0, h: 0, cd: 0, think: Math.random() * .4, dx: 0, dy: 0, tkCd: 0, stun: 0, leg: Math.random() * 6, recv: null, hold: 0, sta: 1, slide: 0 };
    }).filter(Boolean);
  }
  // v48 game-state tactics (AI-run teams only): chasing the game late on, the whole shape pushes up; protecting a lead, it sits deeper
  // v49 team style (AI-run teams): from the XI's average rating against the opponent's. Stronger sides play on the front
  // foot (higher line, more runs in behind), weaker ones sit in a low block and pick their moments. Your own team is yours.
  // v50 tactical identity (AI-run teams): each club plays one way, from its name, so it's the same every match.
  const IDS = { poss: { n: "Possession", shoot: .8, range: .85, runner: .4, cross: .35, fw: .2, dw: .09, max: 34, hold: 1.8, width: 0, lineOff: 0, lineOn: 0, runs: .9 },
    press: { n: "High press", shoot: 1, range: 1, runner: .55, cross: .5, fw: .32, dw: .04, max: 42, hold: 1, width: 0, lineOff: .045, lineOn: .01, runs: 1 },
    counter: { n: "Counter-attack", shoot: 1.1, range: 1.05, runner: .78, cross: .45, fw: .45, dw: .03, max: 46, hold: .7, width: 0, lineOff: -.04, lineOn: 0, runs: 1.5 },
    direct: { n: "Direct", shoot: 1.25, range: 1.15, runner: .65, cross: .6, fw: .5, dw: .01, max: 55, hold: .6, width: 0, lineOff: 0, lineOn: .01, runs: 1.2 },
    wide: { n: "Wide play", shoot: .95, range: .95, runner: .5, cross: .85, fw: .3, dw: .04, max: 44, hold: 1, width: 7, lineOff: 0, lineOn: 0, runs: 1 } }, ID_K = Object.keys(IDS), ID_NONE = { n: "", shoot: 1, range: 1, runner: .55, cross: .5, fw: .32, dw: .04, max: 42, hold: 1, width: 0, lineOff: 0, lineOn: 0, runs: 1 };
  function idOf(t) {
    if (t === S.mine && !S.auto) return ID_NONE;
    if (!S.ident) S.ident = [0, 1].map(i => { if (S.opts.ident && S.opts.ident[i]) return S.opts.ident[i]; let h = 7; String(S.T[i].n || i).split("").forEach(ch => h = (h * 31 + ch.charCodeAt(0)) % 10007); return ID_K[h % ID_K.length]; });
    return IDS[S.ident[t]] || ID_NONE;
  }
  function styleOf(t) {
    if (!S.style) { const avg = T => T.reduce((a, p) => a + (p.o || 65), 0) / Math.max(1, T.length), a0 = avg(S.teams[0]), a1 = avg(S.teams[1]);
      S.style = [a0 - a1, a1 - a0].map(df => df >= 3 ? { k: "front", n: "On the front foot", line: .035, runs: 1.3 } : df <= -3 ? { k: "block", n: "Low block, counter-attacks", line: -.035, runs: .75 } : { k: "bal", n: "Balanced", line: 0, runs: 1 }); }
    return (t === S.mine && !S.auto) ? { k: "you", line: 0, runs: 1 } : S.style[t];
  }
  function tacShift(t) {
    if (S.phase !== "play" || (t === S.mine && !S.auto)) return 0;
    const I = idOf(t); return styleOf(t).line + tacGame(t) + (S.poss === t ? I.lineOn : I.lineOff);
  }
  function tacGame(t) { const min = S.playT / (S.mins * 60) * 90, diff = S.score[t] - S.score[1 - t];
    const sh = diff < 0 && min > 60 ? (min > 80 ? .09 : .06) : diff > 0 && min > 70 ? -.05 : 0;
    S.tacSaid = S.tacSaid || {}; const key = t + ":" + Math.sign(sh);
    if (sh && !S.tacSaid[key]) { S.tacSaid[key] = 1; try { comm(sh > 0 ? `${S.T[t].n} are pushing everyone forward now, chasing the game.` : `${S.T[t].n} are sitting deeper to protect the lead.`); } catch (e) { } }
    return sh;
  }
  function basePos(p) {
    const d = dir(p.t), own = ownX(p.t);
    const depth = p.gk ? .012 : (100 - p.py) / 100 * .5 + .05 + tacShift(p.t);
    return [own + d * depth * PL, d > 0 ? p.px / 100 * PW : PW - p.px / 100 * PW];
  }
  // stamina: sprinting drains it; a tired player is slower
  const staMul = p => p.sta > .45 ? 1 : .8 + p.sta * .45;
  function steer(p, vx, vy, dt, run, me) {
    const ag = (.86 + (p.o - 50) * .006) * fitMul(p), hasB = S.ball.owner === p, gkb = p.gk && run;
    const acc = (me ? 14 : 10) * ag * (hasB ? .85 : 1) * (gkb ? 2.6 : 1), dec = (me ? 21 : 16) * (gkb ? 1.8 : 1);
    const cs = hyp(p.vx, p.vy), dvx = vx - p.vx, dvy = vy - p.vy; let ox = 0, oy = 0, par = 0, perp = 0;
    if (cs < .3) { const L = hyp(dvx, dvy), m = Math.min(L, acc * dt); if (L > 1e-6) { ox = dvx / L * m; oy = dvy / L * m; } par = m / Math.max(dt, 1e-4) / acc; }
    else {
      const ux = p.vx / cs, uy = p.vy / cs, dp = dvx * ux + dvy * uy, qx = dvx - dp * ux, qy = dvy - dp * uy, qL = hyp(qx, qy);
      const top = Math.max(1, speedOf(p) * 1.3), up = acc * (1 - .5 * Math.min(1, cs / top)), dpc = dp > 0 ? Math.min(dp, up * dt) : Math.max(dp, -dec * dt);
      const turn = (me ? 30 : 24) * ag * (hasB ? .78 : 1) / (1 + cs * .11) * (gkb ? 2 : 1), pc = Math.min(qL, turn * dt);
      ox = ux * dpc + (qL > 1e-6 ? qx / qL * pc : 0); oy = uy * dpc + (qL > 1e-6 ? qy / qL * pc : 0);
      par = dpc / Math.max(dt, 1e-4) / (dp > 0 ? acc : dec); perp = qL > 1e-6 ? pc / Math.max(dt, 1e-4) / turn * Math.sign(ux * qy - uy * qx) : 0;
    }
    p.vx += ox; p.vy += oy;
    // body lean for the animation: into turns, forward when accelerating, back when braking
    const k = Math.min(1, dt * 7); p.lean = (p.lean || 0) + (U.clamp(perp, -1, 1) * Math.min(1, cs / 4) - (p.lean || 0)) * k; p.fwd = (p.fwd || 0) + (U.clamp(par, -1, 1) - (p.fwd || 0)) * k;
  }
  // v50 fatigue: p.fit runs from 1 (fresh) down over the match; a tired player is slower, turns slower, passes worse and
  // reacts later. Sprinting tires faster; better players last longer; keepers barely tire. Substitutes come on fresh.
  const fitMul = p => 1 - (1 - (p.fit == null ? 1 : p.fit)) * .3;
  function speedOf(p) { return (5.6 + (p.o - 50) * .042) * (p.t === S.mine ? S.D.me : S.D.ai) * staMul(p) * fitMul(p); }
  function place(kickTeam) {
    S.all.forEach(p => {
      let [x, y] = basePos(p); const d = dir(p.t);
      x = d > 0 ? Math.min(x, MID - 1.5) : Math.max(x, MID + 1.5);
      if (p.t !== kickTeam && Math.hypot(x - MID, y - PW / 2) < 9.6) x = MID - d * 9.8;
      p.x = x; p.y = y; p.vx = p.vy = 0; p.h = d > 0 ? 0 : Math.PI; p.recv = null; p.cd = 0; p.cele = false; p.slide = 0; p.stun = 0; p.wall = null;
    });
    const tk = S.teams[kickTeam].filter(p => !p.gk).sort((a, b) => Math.abs(a.x - MID) - Math.abs(b.x - MID))[0];
    tk.x = MID - dir(kickTeam) * .6; tk.y = PW / 2;
    const b = S.ball; b.x = MID; b.y = PW / 2; b.z = 0; b.vx = b.vy = b.vz = 0; b.owner = tk; b.last = tk; b.prev = null; b.cv = 0;
    S.phase = "kick"; S.setT = 0; S.setTeam = kickTeam; S.poss = kickTeam; S.set = null; S.offside = null;
    if (kickTeam === S.mine) S.ctrl = tk; else switchCtrl();
    if (S.V) S.V.pc = null;
  }

  // ---------- kicks ----------
  // air drag on the ball (per metre): a 30 m/s strike is down to about 25 by the time it reaches goal from 20 m
  const AIRK = .009, flightT = (d, v) => (Math.exp(AIRK * d) - 1) / (AIRK * Math.max(1, v));
  function kick(p, vx, vy, vz, kind) {
    const b = S.ball; b.owner = null; b.g = 9.81; b.kn = 0; b.vx = vx; b.vy = vy; b.vz = vz; b.z = Math.max(b.z, .05 * (vz > 0)); b.prev = b.last && b.last.t === p.t ? b.last : null; b.last = p; b.kind = kind; b.kT = S.time; b.cv = 0;
    S.dbg[kind] = (S.dbg[kind] || 0) + 1; p.kickT = S.time;
    { const d = kind === "shot" ? .46 : vz > 3 ? .44 : .34; p.anim = { n: vz > 3 && kind !== "shot" ? "lob" : "kick", t0: S.time - d * .32, d, amp: kind === "shot" ? 1 : vz > 3 ? .9 : .62 }; } p.cd = .28; p.hold = 0; S.set = null; if (S.phase === "set" || S.phase === "kick") S.phase = "play";
    S.all.forEach(q => q.wall = null);
    sfx("kick", Math.min(1, hyp(vx, vy) / 25));
  }
  function offsideLine(t) { // the second-last opponent, or the ball, or halfway: whichever is furthest forward for team t
    const d = dir(t), xs = S.teams[1 - t].map(o => o.x * d).sort((a, b) => b - a);
    return Math.max(xs[1] != null ? xs[1] : xs[0], MID * d, S.ball.x * d);
  }
  function passTo(p, q, through, loft, pw) {
    const b = S.ball, d = dir(p.t), setKind = S.set;
    let tx = q.x + q.vx * .5, ty = q.y + q.vy * .5;
    if (through) { tx += d * (pw == null ? 7 : 4 + pw * 7); ty += (PW / 2 - ty) * .12; }
    tx = U.clamp(tx, 1, PL - 1); ty = U.clamp(ty, 1, PW - 1);
    const dist = hyp(tx - b.x, ty - b.y), lofted = loft || dist > 32 || setKind === "corner" || setKind === "gk";
    const cross = lofted && inBox(tx, ty, 1 - p.t);
    if (S.stats) { S.stats.cr = S.stats.cr || [0, 0]; S.stats.lb = S.stats.lb || [0, 0]; S.stats.pd = S.stats.pd || [0, 0]; if (cross) S.stats.cr[p.t]++; if (dist > 30) S.stats.lb[p.t]++; S.stats.pd[p.t] += dist; } // v50: crosses, long balls, pass distance
    // v49: accuracy also depends on pressure (an opponent within 2.5 m), how fast the passer is running, and through balls
    const [, pd] = nearestTo(S.teams[1 - p.t], p.x, p.y), press = pd < 2.5 ? 1 + (2.5 - pd) / 2.5 * .8 : 1, run = 1 + Math.min(1, hyp(p.vx, p.vy) / 8) * .35;
    let ang = Math.atan2(ty - b.y, tx - b.x) + U.gauss() * ((100 - p.o) * .0011 + .008) * (lofted ? 1.6 : 1) * press * run * (through ? 1.2 : 1) * (1 + (1 - (p.fit == null ? 1 : p.fit)) * 1.2);
    let v, vz = 0;
    let g = 9.81;
    if (lofted) { const T = U.clamp(dist / 17, .9, 2.4), zEnd = cross ? 1.9 : .3; g = cross ? 9.3 : 8.5; v = (Math.exp(AIRK * dist) - 1) / (AIRK * T); vz = (zEnd + .5 * g * T * T) / T; }
    else v = U.clamp(Math.sqrt(64 + 2 * 1.7 * dist), 9, 21) * (pw == null ? 1 : .88 + pw * .3);
    v *= 1 + U.gauss() * .03;
    // offside is judged the moment the ball is played (not from throw-ins, corners or goal kicks)
    S.offside = !["throw", "corner", "gk"].includes(setKind) && S.phase !== "kick" && q.x * d > offsideLine(p.t) + .4 && q.x * d > b.x * d + .3 ? { q, x: q.x, y: q.y } : null;
    kick(p, Math.cos(ang) * v, Math.sin(ang) * v, vz, "pass"); S.ball.g = g;
    S.stats.pas[p.t]++; S.lastPass = { t: p.t, by: p };
    q.recv = { x: tx, y: ty, t: S.time + 3 };
    S.all.forEach(o => { if (o !== q && o.t === p.t) o.recv = null; });
    if (cross) comm(`${p.short} whips it into the box…`);
  }
  function passDir(p, ux, uy, through, loft, pw) {
    if (!ux && !uy && (S.phase === "kick" || S.phase === "set")) { const q = bestPass(p, S.set === "corner" || loft) || nearestTo(S.teams[p.t].filter(o => o !== p && !o.gk), p.x, p.y)[0]; if (q) return passTo(p, q, through, loft, pw); }
    if (!ux && !uy) { ux = Math.cos(p.h); uy = Math.sin(p.h); }
    const L = hyp(ux, uy); ux /= L; uy /= L;
    let best = null, bs = -1e9;
    S.teams[p.t].forEach(q => {
      if (q === p) return;
      const dx = q.x - p.x, dy = q.y - p.y, d = hyp(dx, dy); if (d < 3 || d > (loft ? 65 : 55)) return;
      const c = (dx * ux + dy * uy) / d; if (c < .55) return;
      const sc = c * 3 - d * .035 + openness(p, q) * .25 - (pw == null ? 0 : Math.abs(d - (7 + pw * 40)) * .05) + (through && q.runT > S.time ? 1.4 : 0);
      if (sc > bs) { bs = sc; best = q; }
    });
    if (best) return passTo(p, best, through, loft, pw);
    const v = (through ? 15 : loft ? 17 : 12) * (pw == null ? 1 : .8 + pw * .5); kick(p, ux * v, uy * v, loft ? 7 : 0, "pass"); S.stats.pas[p.t]++;
  }
  function openness(p, q) {
    let m = 9;
    S.teams[1 - p.t].forEach(o => {
      const ax = q.x - p.x, ay = q.y - p.y, L2 = ax * ax + ay * ay || 1, t = U.clamp(((o.x - p.x) * ax + (o.y - p.y) * ay) / L2, 0, 1);
      m = Math.min(m, hyp(o.x - (p.x + ax * t), o.y - (p.y + ay * t)) * 1.2, hyp(o.x - q.x, o.y - q.y));
    });
    return m;
  }
  function shoot(p, aimY, power, finesse, header, pen) {
    const b = S.ball, gx = goalX(p.t), side = Math.sign(aimY || (Math.random() - .5)), ty = PW / 2 + U.clamp(finesse ? side * Math.max(Math.abs(aimY), 2.6) : aimY, -3.5, 3.5);
    const dist = hyp(gx - b.x, ty - b.y), v = (header ? 11 + power * 6 : 17 + power * 15) * (finesse ? .84 : 1);
    const spread = ((100 - p.o) * .0018 + .01 + Math.pow(power, 3) * .035 + Math.min(.06, dist * .0012)) * (finesse ? .55 : 1) * (header ? 1.3 : 1) * (pen ? .45 : 1);
    let ang = Math.atan2(ty - b.y, gx - b.x) + U.gauss() * spread;
    const g = header || finesse || pen ? 9.81 : 9.81 + Math.max(0, power - .4) * 6, T = flightT(dist, v), h = header ? U.clamp(.3 + U.gauss() * .6, .05, 3) : pen ? U.clamp(.3 + power * 1.1 + U.gauss() * .3, .05, 3.5) : U.clamp(.25 + power * 1.45 + U.gauss() * (.2 + power * power * .55) - (finesse ? .3 : 0), .05, 6);
    let vz = Math.max(0, (h + .5 * g * T * T) / T);
    if (header) vz = Math.max(-2, (h - b.z + .5 * g * T * T) / T);
    // finesse: starts wide of the target and bends back in
    const bend = finesse ? .2 : 0; ang += side * dir(p.t) * bend * .5;
    kick(p, Math.cos(ang) * v, Math.sin(ang) * v, Math.min(vz, 15), "shot"); S.ball.g = g;
    if (!finesse && !header && !pen && power > .85 && dist > 18) S.ball.kn = .7 + Math.random() * .8;
    if (finesse) S.ball.cv = -side * dir(p.t) * bend / Math.max(.4, T);
    const xg = U.clamp(.75 * Math.exp(-dist / 8) * (1 - Math.min(.8, Math.abs(PW / 2 - b.y) / 30)) * (header ? .6 : 1), .02, .75);
    S.stats.sh[p.t]++; S.stats.xg[p.t] += xg; S.shot = { t: p.t, p, on: false };
    comm(header ? `${p.short} gets his head on it!` : finesse ? `${p.short} tries to curl one in…` : power > .8 ? `${p.short} lets fly!` : `${p.short} shoots…`);
  }

  // a chip: up and over a keeper who's come off his line, dropping just under the bar
  function chipShot(p, aimY, power) {
    const b = S.ball, gx = goalX(p.t), ty = PW / 2 + U.clamp(aimY, -3.2, 3.2), dist = hyp(gx - b.x, ty - b.y);
    const v = U.clamp(7 + dist * .38 + power * 3, 9, 21), T = flightT(dist, v), g = 9.4, h = U.clamp(1.5 + U.gauss() * (.25 + (90 - p.o) * .012) + (power - .5) * 1.2, .2, 4);
    const ang = Math.atan2(ty - b.y, gx - b.x) + U.gauss() * ((100 - p.o) * .002 + .012), vz = (h + .5 * g * T * T) / T;
    kick(p, Math.cos(ang) * v, Math.sin(ang) * v, Math.min(vz, 17), "shot"); S.ball.g = g; p.anim = { n: "lob", t0: S.time - .14, d: .44, amp: .8 };
    const xg = U.clamp(.5 * Math.exp(-dist / 9), .02, .5); S.stats.sh[p.t]++; S.stats.xg[p.t] += xg; S.shot = { t: p.t, p, on: false };
    comm(`${p.short} tries to chip the keeper!`);
  }
  // ---------- brains ----------
  function nearestTo(list, x, y, skipGK) { let b = null, bd = 1e9; list.forEach(p => { if (skipGK && p.gk) return; const d = hyp(p.x - x, p.y - y); if (d < bd) { bd = d; b = p; } }); return [b, bd]; }
  function ballAhead(t) { const b = S.ball; return [b.x + b.vx * t * .7, b.y + b.vy * t * .7]; }
  function shape(p) {
    if (p.wall) return p.wall;
    const d = dir(p.t), [bx, by] = basePos(p), poss = S.poss === p.t, b = S.ball;
    let x = bx + (b.x - MID) * .5 + d * (poss ? 15 : -3), y = by + (b.y - by) * .24;
    // forwards make runs (curved, wide and in behind); full-backs overlap on the ball side; defenders hold a deep line
    if (poss && isAtt(p.pos)) { x += d * (6 + Math.sin(S.time * .6 + p.i * 1.7) * 5); y += Math.cos(S.time * .5 + p.i) * 4 + (y - PW / 2) * .15; }
    if (poss && /LB|RB/.test(p.pos) && Math.abs(b.y - y) < 25) x += d * 8;
    if (poss && /LW|RW|LM|RM/.test(p.pos) && idOf(p.t).width) y = U.clamp(y + (y < PW / 2 ? -1 : 1) * idOf(p.t).width, 2, PW - 2); // v50 wide play: wingers hug the touchline
    if (!poss && !isAtt(p.pos)) { const gs = d > 0 ? Math.min(x, b.x - 2) : Math.max(x, b.x + 2); x = x * .4 + gs * .6; }
    p.hurry = false; const o = b.owner, live = S.phase === "play";
    // attackers time runs in behind the line: they start onside and go when the man on the ball can see them
    if (poss && live && o && o !== p && isAtt(p.pos)) {
      const ln = S.line[p.t];
      if (!(p.runT > S.time) && S.time > (p.runCd || 0) && p.x * d <= ln - .3 && (o.x - ownX(p.t)) * d > 30 && Math.random() < .012 * (p.o / 75) * styleOf(p.t).runs * idOf(p.t).runs) { p.runT = S.time + 2.4 + Math.random(); p.runY = U.clamp(p.y + (PW / 2 - p.y) * .35 + rnd(-6, 6), 6, PW - 6); p.runCd = S.time + 4 + Math.random() * 4; }
      if (p.runT > S.time) { const gl = goalX(p.t); x = (Math.min(ln + 10, gl * d - 4)) * d; y = p.runY; p.hurry = true; }
    } else if (p.runT > S.time && (!poss || o === p)) p.runT = 0;
    // midfielders show for the ball: an angle to either side of the man on it
    if (poss && live && o && o !== p && !p.gk && !(p.runT > S.time) && /CM|DM|AM|LM|RM/.test(p.pos) && hyp(p.x - o.x, p.y - o.y) < 24) {
      const side = Math.sign(p.y - o.y) || 1, a = (d > 0 ? 0 : Math.PI) + side * (/DM/.test(p.pos) ? 2.1 : 1.05), sx = o.x + Math.cos(a) * 11, sy = o.y + Math.sin(a) * 11;
      x = x * .45 + sx * .55; y = y * .45 + sy * .55;
    }
    // defenders track runners: the nearest one goes with him, goal-side
    if (!poss && live && /CB|LB|RB|DM/.test(p.pos)) {
      const r = S.teams[1 - p.t].find(q => q.runT > S.time && hyp(q.x - p.x, q.y - p.y) < 16);
      if (r) { const defs = S.teams[p.t].filter(q => /CB|LB|RB|DM/.test(q.pos)), [n] = nearestTo(defs, r.x, r.y); if (n === p) { x = r.x - d * 1.6; y = r.y + (PW / 2 - r.y) * .08; p.hurry = true; } }
    }
    if (S.phase === "kick") x = d > 0 ? Math.min(x, MID - 1) : Math.max(x, MID + 1);
    // stay onside when your team has it (a runner's already gone: offside is judged when the pass is played)
    if (poss && S.phase === "play" && !(p.runT > S.time)) { const ln = S.line[p.t] - .6; if (x * d > ln) x = ln * d; }
    // keep 9 m from a free kick or corner
    if (S.phase === "set" && S.setTeam !== p.t && (S.set === "fk" || S.set === "corner") && hyp(x - b.x, y - b.y) < 9.2) { const a = Math.atan2(y - b.y, x - b.x); x = b.x + Math.cos(a) * 9.3; y = b.y + Math.sin(a) * 9.3; }
    // penalty: everyone except the taker and keepers waits outside the box and the D
    if (S.phase === "set" && S.set === "pen") { const dt_ = 1 - S.setTeam, gx = ownX(dt_), dd = dir(dt_); if (Math.abs(x - gx) < 21.5) x = gx + dd * (21.5 + (p.i % 3)); }
    return [U.clamp(x, 2, PL - 2), U.clamp(y, 2, PW - 2)];
  }
  function keeper(p) {
    const b = S.ball, gx = ownX(p.t), gy = PW / 2;
    if (S.ball.owner === p) return [p.x, p.y];
    if (S.set === "pen" && S.phase === "set") return [gx + dir(p.t) * .2, gy];
    if (!b.owner && b.kind === "shot" && Math.sign(b.vx) === -dir(p.t) && Math.abs(b.vx) > 4) {
      if (S.penGuess != null) return [gx + dir(p.t) * .3, gy + S.penGuess];
      // v48: reaction time: a keeper needs a moment to read the shot (0.24 s for a weak keeper down to 0.10 s for an elite one)
      if (p.rxShot !== S.shot) { p.rxShot = S.shot; p.rxAt = S.time + U.clamp(.24 - ((p.o || 65) - 60) * .0045, .1, .26); }
      if (S.time < p.rxAt) return [p.x, p.y];
      const ty = b.y + b.vy * (p.x - b.x) / b.vx; return [gx + dir(p.t) * .8, U.clamp(ty, gy - GW / 2 - 1.2, gy + GW / 2 + 1.2)];
    }
    if (!b.owner && hyp(b.x - gx, b.y - gy) < 9 && b.z < 2) return [b.x, b.y];
    // v48: one-on-one: an attacker clean through inside 18 m with no defender in the shooting lane, so come out and narrow the angle
    const own = b.owner; if (own && own.t !== p.t && S.phase === "play") { const ox = own.x - gx, oy = own.y - gy, OL = hyp(ox, oy) || 1;
      if (OL < 18 && OL > 3 && !S.teams[p.t].some(q => { if (q.gk) return false; const qx = q.x - gx, qy = q.y - gy, along = (qx * ox + qy * oy) / OL; return along > .5 && along < OL - .8 && Math.abs(qx * oy - qy * ox) / OL < 2.6; })) {
        const k1 = Math.min(OL - 1.8, 7.5); p.oneOnOne = S.time; return [gx + ox / OL * k1, gy + oy / OL * k1]; } }
    const dx = b.x - gx, dy = b.y - gy, L = hyp(dx, dy) || 1, k = U.clamp(L * .1, .8, 5.5);
    return [gx + dx / L * k, U.clamp(gy + dy / L * k, gy - GW / 2 + .3, gy + GW / 2 - .3)];
  }
  function carrierAI(p, dt) {
    const d = dir(p.t), gx = goalX(p.t), dg = hyp(gx - p.x, PW / 2 - p.y), opp = S.teams[1 - p.t];
    p.think -= dt * (p.t === S.mine ? 1 : 1 / S.D.think);
    const [no, nd] = nearestTo(opp, p.x, p.y);
    if (p.gk && !(S.phase === "set" && S.set === "gk" && S.setT < 1.1)) {
      p.hold += dt; if (p.hold > 1.2) { const tg = S.teams[p.t].filter(q => !q.gk).map(q => [q, openness(p, q) - hyp(q.x - p.x, q.y - p.y) * .04]).sort((a, c) => c[1] - a[1])[0]; if (tg) { S.set = "gk"; passTo(p, tg[0]); } }
      return [0, 0];
    }
    if (p.think <= 0) {
      p.think = (.22 + Math.random() * .3) * (1.15 - (p.o - 50) / 120) * (1 + (1 - (p.fit == null ? 1 : p.fit)) * .6);
      if (S.phase === "kick" || S.phase === "set") {
        if (p.t === S.mine && p === S.ctrl && !S.auto && S.setT < 8) return [0, 0]; // your kick-off / set piece: you take it
        if (S.setT > (S.phase === "kick" ? .9 : S.set === "pen" ? 1.6 : 1.1)) {
          if (S.set === "pen") { penShot(p, [-2.7, -1.5, 0, 1.5, 2.7][(Math.random() * 5) | 0], .6 + Math.random() * .25); return [0, 0]; }
          if (S.set === "fk" && dg < 30 && Math.abs(p.y - PW / 2) < 18) { shoot(p, U.gauss() * 2.2, .55 + Math.random() * .25, Math.random() < .7); return [0, 0]; }
          const lob = S.set === "corner" || (S.set === "fk" && dg < 42);
          const tg = bestPass(p, lob); if (tg) passTo(p, tg, false, lob);
        }
        return [0, 0];
      }
      const angOk = Math.abs(PW / 2 - p.y) < 16 + (30 - dg) * .3;
      const I = idOf(p.t); if (dg < 28 * I.range && angOk && Math.random() < (.4 + (28 - dg) * .03) * I.shoot) { shoot(p, U.gauss() * 2.2, U.clamp(.45 + Math.random() * .4 + (dg - 15) * .01, .3, .95), dg > 14 && Math.random() < .35); return [0, 0]; }
      const runner = S.teams[p.t].find(q => q.runT > S.time && q !== p && (q.x - p.x) * d > 3 && q.x * d <= S.line[p.t] + .2 && openness(p, q) > 1.2 && hyp(q.x - p.x, q.y - p.y) < 40);
      if (runner && Math.random() < I.runner) { passTo(p, runner, true); comm(`${p.short} looks for ${runner.short}'s run…`); return [0, 0]; }
      const tg = bestPass(p), space = !no || nd > 5 || (no.x - p.x) * d < 0;
      // crosses from wide areas near the box
      if (Math.abs(gx - p.x) < (I.width ? 34 : 25) && Math.abs(p.y - PW / 2) > (I.width ? 13 : 20) && Math.random() < I.cross) { const c = bestPass(p, true); if (c && inBox(c.x, c.y, 1 - p.t)) { passTo(p, c, false, true); return [0, 0]; } }
      if (tg && (nd < 2.6 || (!space && Math.random() < .2 * I.hold && openness(p, tg) > 4) || (dg > 45 && Math.random() < .12 * (I === IDS.direct ? 2.5 : I === IDS.poss ? 1.6 : 1)))) { passTo(p, tg, Math.random() < .3 && isAtt(tg.pos)); return [0, 0]; }
      let ux = gx - p.x, uy = PW / 2 - p.y; const L = hyp(ux, uy) || 1; ux /= L; uy /= L;
      if (no && nd < 6) { const ax = p.x - no.x, ay = p.y - no.y, aL = hyp(ax, ay) || 1; ux += ax / aL * (6 - nd) * .18; uy += ay / aL * (6 - nd) * .3; }
      if (p.y < 4) uy += .5; if (p.y > PW - 4) uy -= .5;
      const n = hyp(ux, uy) || 1; p.dx = ux / n; p.dy = uy / n;
    }
    if (S.phase === "kick" || S.phase === "set") return [0, 0];
    const sp = speedOf(p) * .9; return [p.dx * sp, p.dy * sp];
  }
  function bestPass(p, cross) {
    const d = dir(p.t), I = idOf(p.t); let best = null, bs = -1e9;
    S.teams[p.t].forEach(q => {
      if (q === p || q.gk) return;
      const dist = hyp(q.x - p.x, q.y - p.y); if (dist < 5 || dist > (cross ? 50 : I.max)) return;
      const fw = (q.x - p.x) * d, op = openness(p, q); if (op < (cross ? 1 : 1.6)) return;
      const box = cross && inBox(q.x, q.y, 1 - p.t) ? 10 : 0, fin = Math.abs(q.x - goalX(p.t)) < 30 ? 2.5 : 0;
      const sc = fw * I.fw + Math.min(op, 7) * 1.1 - dist * I.dw + box + fin + Math.random() * 1.5;
      if (sc > bs) { bs = sc; best = q; }
    });
    return best;
  }
  // tackles: a clean one wins the ball; a late one, or one from behind, can be a foul (and a card)
  function tackle(p, c, user, slide) {
    if (p.tkCd > 0 || c.stun > 0) return false;
    p.tkCd = slide ? 1.4 : .9; S.stats.tk[p.t]++; S.dbg.tk++; if (!slide) p.anim = { n: "poke", t0: S.time, d: .45, amp: 1 };
    const behind = (c.x - p.x) * Math.cos(c.h) + (c.y - p.y) * Math.sin(c.h) > .5 * hyp(c.x - p.x, c.y - p.y);
    const jk = user ? Math.min(.12, (S.jockeyT || 0) * .2) : 0;
    const base = .32 + (p.o - c.o) * .014 + (user ? .1 : 0) + (p.t === S.mine ? 0 : S.D.tk) + jk + (slide ? .08 : 0) - (behind ? .08 : 0);
    const ok = Math.random() < U.clamp(base, .08, .8);
    const foulP = ok ? (slide ? .07 : .03) : (slide ? .38 : .17) + (behind ? .2 : 0);
    if (Math.random() < foulP) { foul(p, c, slide, behind); return false; }
    if (ok) {
      S.stats.tkw[p.t]++; S.dbg.tkw++;
      c.stun = .6; if (slide || Math.random() < .25) { c.stun = 1.2; c.anim = { n: "fall", t0: S.time, d: 1.5, amp: 1 }; } const b = S.ball; b.owner = null; b.last = p;
      const a = Math.atan2(c.y - p.y, c.x - p.x) + rnd(-.8, .8); b.vx = Math.cos(a) * 4 + p.vx * .4; b.vy = Math.sin(a) * 4 + p.vy * .4;
      p.cd = 0; if (Math.random() < .5 && !slide) give(p);
      sfx("kick", .4); if (user) toast(slide ? "Great slide tackle!" : "Won it!", "good"); comm(`${p.short} wins it back.`); return true;
    }
    p.stun = slide ? 1 : .45; if (user) toast("Missed the tackle", "bad"); return false;
  }
  function foul(p, c, slide, behind) {
    c.anim = { n: "fall", t0: S.time, d: 1.8, amp: 1 }; c.stun = Math.max(c.stun, 1.4);
    S.stats.fo[p.t]++; sfx("whistle", 1); if (p.t === 1) sfx("jeer");
    let card = Math.random() < (slide ? .05 : .015) ? "red" : Math.random() < (slide ? .32 : .1) + (behind ? .15 : 0) ? "yellow" : null;
    if (card === "yellow") { S.cards[p.id] = (S.cards[p.id] || 0) + 1; if (S.cards[p.id] >= 2) card = "red2"; }
    const pen = inBox(c.x, c.y, p.t);
    toast(`Foul by ${p.short}${card ? card === "yellow" ? " · 🟨 Yellow card" : " · 🟥 Sent off!" : ""}${pen ? " · PENALTY!" : ""}`, card && card !== "yellow" ? "bad" : "", 3);
    comm(card === "red" ? `Straight red! ${p.short} is off.` : card === "red2" ? `Second yellow for ${p.short}. He's off.` : card ? `${p.short} goes in the book.` : `Free kick. ${p.short} was late.`);
    if (card) l3(`<div class="card ${card === "yellow" ? "y" : "r"}"></div><div class="who"><i style="background:${S.T[p.t].kit[0]}"></i><div><b>${U.esc(p.n)}</b><span>${card === "yellow" ? "Yellow card" : card === "red2" ? "Second yellow · sent off" : "Red card · sent off"}</span></div></div>`, 3.2, "cardc");
    if (card) { S.cardLog.push({ id: p.id, t: p.t, type: card === "yellow" ? "y" : "r" }); S.stats[card === "yellow" ? "yc" : "rc"][p.t]++; }
    if (card && card !== "yellow") sendOff(p);
    if (pen) penalty(c.t); else setPiece("fk", c.t, U.clamp(c.x, 1, PL - 1), U.clamp(c.y, 1, PW - 1));
  }
  function sendOff(p) {
    p.off = true; S.all = S.all.filter(q => q !== p); S.teams[p.t] = S.teams[p.t].filter(q => q !== p);
    if (S.ctrl === p) switchCtrl();
  }
  function give(p) {
    const b = S.ball; S.dbg.give++; if (b.last && b.last.t !== p.t) S.dbg.turn++;
    if (S.offside && S.offside.q === p) { const o = S.offside; S.offside = null; S.stats.off[p.t]++; toast(`Offside · ${p.short}`, "bad"); comm(`The flag's up. ${p.short} was offside.`); sfx("whistle", 1); setPiece("fk", 1 - p.t, U.clamp(o.x, 1, PL - 1), U.clamp(o.y, 1, PW - 1), true); return; }
    S.offside = null;
    if (S.lastPass && S.lastPass.t === p.t && S.lastPass.by !== p) S.stats.pasOk[p.t]++;
    S.lastPass = null;
    b.owner = p; b.vz = 0; b.z = 0; b.kind = null; b.cv = 0; if (b.last !== p) { if (b.last && b.last.t === p.t) b.prev = b.last; else b.prev = null; } b.last = p; p.recv = null; S.poss = p.t;
    if (p.t === S.mine && !p.gk) S.ctrl = p; if (p.t !== S.mine) switchCtrl();
    S.shot = null; S.penGuess = null;
  }
  function switchCtrl(ex) {
    const b = S.ball, mine = S.teams[S.mine].filter(p => !p.gk && p !== ex);
    const [n] = nearestTo(mine, b.x + b.vx * .3, b.y + b.vy * .3); if (n) S.ctrl = n;
  }

  // ---------- one physics step ----------
  // v50 substitutions: 5 per side. Your subs are picked from the pause menu and made at the next break in play; the AI
  // replaces tired players from the hour mark and, chasing a game late on, brings on an attacker. The substitute takes
  // the player's place in the formation and comes on fresh; the model is rebuilt with his own name and number.
  const SUBS_MAX = 5, ATT = /ST|LW|RW|AM|CF/;
  function doSub(t, outP, inB) {
    if (!outP || !inB || S.subs[t] >= SUBS_MAX || outP.t !== t || S.offIds.has(inB.id) || S.offIds.has(outP.id) || S.teams[t].some(p => p.id === inB.id)) return false;
    const minute = Math.min(90, Math.floor(dispMin())), outN = outP.n, outId = outP.id;
    S.offIds.add(outId); S.bench[t] = S.bench[t].filter(b => b !== inB); S.subs[t]++;
    Object.assign(outP, { id: inB.id, n: inB.n, short: inB.n.split(" ").slice(-1)[0], o: inB.o, num: inB.num, sta: 1, fit: 1, cd: 0, recv: null, slide: 0, stun: 0, runT: 0, hold: 0, x: MID + (Math.random() - .5) * 6, y: -1.5, vx: 0, vy: 0 });
    if (S.ball.owner === outP) S.ball.owner = null;
    S.subLog.push({ side: t === 0 ? "h" : "a", out: outId, in: inB.id, m: minute });
    try { l3(`<div class="subx">⇄</div><div class="who"><i style="background:${S.T[t].kit[0]}"></i><div><b>${U.esc(inB.n)}</b><span>on for ${U.esc(outN)} · ${minute}'</span></div></div>`, 3.5); } catch (e) { }
    try { const V = S.V, i = S.everyone.indexOf(outP); if (V && V.real && V.players && V.players[i] && GP.Real.player) { const T = S.T[t], kit = outP.gk ? { shirt: T.gk, shorts: "#111827", socks: T.gk, gk: true } : { shirt: T.kit[0], shorts: T.kit[1], socks: T.kit[0] }, nP = GP.Real.player(outP, kit);
      if (nP) { V.scene.remove(V.players[i].root); V.scene.add(nP.root); V.players[i] = nP; if (V.meshes) V.meshes[i] = nP; } } } catch (e) { }
    return true;
  }
  function subTick() {
    if (S.phase !== "play" && S.subQ.length) { S.subQ.splice(0).forEach(q => doSub(q.t, q.out, q.in)); try { if (S.paused) subPanel(); } catch (e) { } }
    if (S.phase !== "play" || S.time < (S.subNext || 0)) return; S.subNext = S.time + 2;
    const min = dispMin(); if (min < 58) return;
    [0, 1].forEach(t => { if ((t === S.mine && !S.auto) || S.subQ.some(q => q.t === t) || S.subs[t] >= Math.min(SUBS_MAX, min < 70 ? 2 : min < 80 ? 4 : 5) || !S.bench[t].length) return; // one pending AI sub at a time
      const T = S.teams[t], behind = S.score[t] < S.score[1 - t];
      if (behind && min > 70 && !S.tacSub) { const d = T.filter(p => !p.gk && /CB|DM|LB|RB/.test(p.pos)).sort((a, b) => a.fit - b.fit)[0], a = S.bench[t].filter(b => ATT.test(b.pos)).sort((x, y) => y.o - x.o)[0];
        if (d && a) { S.tacSub = true; S.subQ.push({ t, out: d, in: a }); return; } }
      const tired = T.filter(p => !p.gk && (p.fit == null ? 1 : p.fit) < .82).sort((a, b) => a.fit - b.fit)[0]; if (!tired) return;
      const grp = q => /GK/.test(q) ? "g" : /CB|LB|RB|WB/.test(q) ? "d" : ATT.test(q) ? "a" : "m", same = S.bench[t].filter(b => grp(b.pos) === grp(tired.pos)).sort((x, y) => y.o - x.o)[0] || S.bench[t].filter(b => b.pos !== "GK").sort((x, y) => y.o - x.o)[0];
      if (same) S.subQ.push({ t, out: tired, in: same }); });
  }
  function update(dt) {
    S.time += dt; S.flash && S.flash.until < S.time && (S.flash = null);
    if (S.phase === "ready" || S.phase === "ft" || S.paused) return;
    if (S.phase === "walkout") { S.woT += dt; S.all.forEach(p => { if (S.woT < 2.6) { p.y += p.vy * dt; p.leg += .95 * dt * 2.4; } else p.vy = 0; }); if (S.woT > 5) endWalkout(); return; }
    if (S.subQ) subTick();
    if (S.phase === "replay") { S.rp.t += dt * .5; if (S.rp.t * 30 >= S.rp.f.length - 1) endReplay(); return; }
    if (S.phase === "goal" || S.phase === "ht") {
      S.wait -= dt;
      S.all.forEach(p => {
        if (p.cele) { const dx = p.celeAt[0] - p.x, dy = p.celeAt[1] - p.y, L = hyp(dx, dy), sp = L > 1 ? 7 : 0; p.vx = L ? dx / L * sp : 0; p.vy = L ? dy / L * sp : 0; }
        else if (S.phase === "goal" && S.scorer && p.t === S.scorer.t && hyp(p.x - S.scorer.x, p.y - S.scorer.y) < 30) { const dx = S.scorer.x - p.x, dy = S.scorer.y - p.y, L = hyp(dx, dy); p.vx = L > 2.5 ? dx / L * 5 : 0; p.vy = L > 2.5 ? dy / L * 5 : 0; }
        else { p.vx *= .92; p.vy *= .92; }
        p.x += p.vx * dt; p.y += p.vy * dt; const s = hyp(p.vx, p.vy); if (s > .4) p.h = Math.atan2(p.vy, p.vx); p.leg += s * dt * 2.4;
      });
      ballPhys(dt, true);
      if (S.wait <= 0) { if (S.phase === "ht") { S.half = 2; banner(""); place(1); S.all.forEach(p => { p.sta = Math.min(1, p.sta + .35); p.fit = Math.min(1, (p.fit == null ? 1 : p.fit) + .04); }); } else startReplay(); }
      return;
    }
    if (S.phase === "play" || S.phase === "set") { S.playT += dt; S.stats.pos[S.poss] += dt; }
    S.setT += dt;
    const min = S.playT / (S.mins * 60) * 90;
    crowdLevel(dt);
    if (S.half === 1 && min >= 45 + S.add[0] && S.phase === "play") { S.phase = "ht"; S.wait = 4; banner("Half-time"); showFacts("Half-time"); sfx("whistle", 2); return; }
    if (min >= 90 + S.add[0] + S.add[1] && S.phase === "play") { endMatch(); return; }
    const b = S.ball, me = S.auto ? null : S.ctrl, mineHas = b.owner && b.owner.t === S.mine;
    S.line = [offsideLine(0), offsideLine(1)];
    // your input (keyboard or controller)
    let ux = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), uy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    if (S.pad && !ux && !uy) { ux = S.pad.x; uy = S.pad.y; }
    if (S.tj && !ux && !uy) { ux = S.tj[0]; uy = S.tj[1]; }
    if (S.view === "goal" || S.view === "pro") { const d = dir(S.mine); [ux, uy] = [-uy * d, ux * d]; }
    if (ux || uy) { const L = Math.max(1, hyp(ux, uy)); ux /= L; uy /= L; S.idle = 0; } else S.idle += dt;
    S.u = [ux, uy];
    const sprint = keys.sprint || (S.pad && S.pad.sprint), jockey = (keys.jockey || (S.pad && S.pad.jockey)) && !mineHas;
    S.jockeyT = jockey ? (S.jockeyT || 0) + dt : 0;
    if (S.charge != null) S.charge = Math.min(1, S.charge + dt / .85);
    if (S.pc != null) { S.pc = Math.min(1, S.pc + dt / .9); if (!(S.ball.owner && S.ball.owner === S.ctrl)) S.pc = null; }
    // who goes for the ball on each team (your team's AI only contains: the tackling is up to you)
    const chase = [null, null];
    [0, 1].forEach(t => {
      if (b.owner && b.owner.t === t) return;
      const [px, py] = b.owner ? [b.owner.x + b.owner.vx * .25, b.owner.y + b.owner.vy * .25] : ballAhead(.5);
      const recv = S.teams[t].find(p => p.recv && p.recv.t > S.time && !b.owner);
      chase[t] = recv || nearestTo(S.teams[t], px, py, true)[0];
    });
    S.all.forEach(p => {
      p.cd -= dt; p.tkCd -= dt; p.stun -= dt; p.slide -= dt;
      let tx, ty, vx = 0, vy = 0, run = false;
      if (p.slide > 0) { vx = p.vx * .97; vy = p.vy * .97; }
      else if (p === me && S.phase !== "kick" && !(S.phase === "set" && b.owner === p)) {
        const sp = speedOf(p) * (sprint && !jockey ? 1.3 : jockey ? .62 : 1) * (b.owner === p ? .9 : 1) * (S.burst > S.time ? 1.25 : 1);
        vx = ux * sp; vy = uy * sp; run = sprint && (ux || uy);
      } else if (b.owner === p) [vx, vy] = carrierAI(p, dt);
      else if (p.gk) { [tx, ty] = keeper(p); run = !b.owner && b.kind === "shot"; }
      else if (p === chase[p.t] && S.phase === "play") {
        if (b.owner) {
          if (p.t === S.mine) { // contain: goal-side, a couple of metres off
            const gx = ownX(p.t), dx = gx - b.owner.x, dy = PW / 2 - b.owner.y, L = hyp(dx, dy) || 1; tx = b.owner.x + dx / L * 2; ty = b.owner.y + dy / L * 2;
            if (hyp(b.owner.x - p.x, b.owner.y - p.y) < 1.6 && Math.random() < dt * 1.1) tackle(p, b.owner);
          } else { tx = b.owner.x + b.owner.vx * .2; ty = b.owner.y + b.owner.vy * .2; if (hyp(b.owner.x - p.x, b.owner.y - p.y) < 1.5) tackle(p, b.owner); }
        } else if (p.recv && p.recv.t > S.time) { const pr = ballAhead(.35); tx = (p.recv.x + pr[0]) / 2; ty = (p.recv.y + pr[1]) / 2; }
        else [tx, ty] = ballAhead(Math.min(1.2, hyp(b.x - p.x, b.y - p.y) / 7));
        run = true;
      } else { [tx, ty] = shape(p); run = !!p.hurry; }
      if (tx != null) {
        const dx = tx - p.x, dy = ty - p.y, L = hyp(dx, dy);
        const sp = speedOf(p) * (run ? 1.25 : L > 6 ? 1 : .65) * (p.gk && run ? 1.15 : 1);
        const want = Math.min(sp, L * 2.2); if (L > .05) { vx = dx / L * want; vy = dy / L * want; }
      }
      if (p.stun > 0 && p.slide <= 0) { vx *= .25; vy *= .25; }
      p.sta = U.clamp(p.sta + (run && hyp(vx, vy) > 5 ? -.06 : .02) * dt, .05, 1);
      if (S.phase === "play") p.fit = Math.max(.55, (p.fit == null ? 1 : p.fit) - dt / (S.mins * 60) * (.28 * (1.2 - (p.o - 60) * .006) + (run && hyp(vx, vy) > 5 ? .45 : 0)) * (p.gk ? .3 : 1));
      if (p.slide > 0) { p.vx = vx; p.vy = vy; } else steer(p, vx, vy, dt, run, p === me);
      p.x = U.clamp(p.x + p.vx * dt, -3, PL + 3); p.y = U.clamp(p.y + p.vy * dt, -3, PW + 3);
      const s = hyp(p.vx, p.vy), face = a => { let dh = a - p.h; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI; return dh; };
      if (p === me && jockey && b.owner) p.h += face(Math.atan2(b.owner.y - p.y, b.owner.x - p.x)) * Math.min(1, dt * 10);
      else if (s > .4 && p.slide <= 0) p.h += face(Math.atan2(p.vy, p.vx)) * Math.min(1, dt * 10);
      else if (b.owner !== p && p.slide <= 0) p.h += face(Math.atan2(b.y - p.y, b.x - p.x)) * Math.min(1, dt * 4);
      p.leg += s * dt * 2.4;
      // a slide that reaches the man
      if (p.slide > 0 && !p.slid && b.owner && b.owner.t !== p.t && hyp(b.owner.x - p.x, b.owner.y - p.y) < 1.6) { p.slid = true; p.tkCd = 0; tackle(p, b.owner, p === S.ctrl, true); p.stun = Math.max(p.stun, .5); }
      if (p.slide <= 0) p.slid = false;
    });
    for (let i = 0; i < S.all.length; i++) for (let j = i + 1; j < S.all.length; j++) {
      const a = S.all[i], c = S.all[j], dx = c.x - a.x, dy = c.y - a.y, d = hyp(dx, dy);
      if (d < .9 && d > .001) { const k = (.9 - d) / 2 / d; a.x -= dx * k; a.y -= dy * k; c.x += dx * k; c.y += dy * k; }
    }
    if (b.owner && S.phase === "play" && !b.owner.gk && hyp(b.x - b.owner.x, b.y - b.owner.y) > .85) {
      const o = b.owner;
      for (const p of S.teams[1 - o.t]) {
        if (p.cd > 0 || p.stun > 0 || p.gk || p.slide > 0) continue;
        if (hyp(p.x - b.x, p.y - b.y) < .75 && Math.random() < dt * (p === me ? 7 : 5) * (.7 + (p.o - o.o) * .02)) {
          b.owner = null; b.last = p; o.stun = Math.max(o.stun, .2); const a = Math.atan2(b.y - p.y, b.x - p.x) + rnd(-.5, .5); b.vx = Math.cos(a) * 3.5 + p.vx * .5; b.vy = Math.sin(a) * 3.5 + p.vy * .5; p.cd = .12; S.stats.tkw[p.t]++;
          comm(`${p.short} nicks it off his toes.`); if (p.t === S.mine) toast("Nicked it!", "good"); sfx("kick", .3); break;
        }
      }
    }
    if (!mineHas && S.phase === "play" && me) {
      const [n, nd] = nearestTo(S.teams[S.mine], b.x, b.y, true), md = hyp(me.x - b.x, me.y - b.y);
      if (n !== me && ((md - nd > 9 && S.idle > .35) || (!b.owner && b.last && b.last.t !== S.mine && hyp(b.vx, b.vy) > 6 && md - nd > 4 && S.idle > .12))) S.ctrl = n;
    }
    ballPhys(dt, false); record();
  }
  function ballPhys(dt, dead) {
    const b = S.ball, px = b.x;
    if (b.owner) {
      const o = b.owner, s = hyp(o.vx, o.vy);
      if (o.gk && !(S.phase === "set" && S.set === "gk")) { // in his hands
        b.x = o.x + Math.cos(o.h) * .35; b.y = o.y + Math.sin(o.h) * .35; b.z = 1.05; b.vx = o.vx; b.vy = o.vy; b.vz = 0;
      } else {
        // a touch every stride or so: walking, the ball stays close; sprinting, it's knocked a couple of yards ahead and he runs onto it
        const fast = s > speedOf(o) * 1.05; o.tc = (o.tc || 0) + dt * (1.2 + s * .24);
        const ph = o.tc % 1, fx = s > .6 ? o.vx / s : Math.cos(o.h), fy = s > .6 ? o.vy / s : Math.sin(o.h);
        const ahead = .5 + Math.min(.4, s * .05) + (1 - ph) * (fast ? .8 : s > 2 ? .2 : 0);
        const tx = o.x + fx * ahead, ty = o.y + fy * ahead, k = 1 - Math.exp(-dt * (fast ? 8 : 15));
        const nx = b.x + (tx - b.x) * k, ny = b.y + (ty - b.y) * k, idt = 1 / Math.max(dt, 1e-4);
        b.vx = (nx - b.x) * idt; b.vy = (ny - b.y) * idt; b.x = nx; b.y = ny; b.z = 0; b.vz = 0;
        const ti = Math.floor(o.tc); if (ti !== o.ti) { o.ti = ti; if (s > 1.5) o.touchT = S.time; }
      }
      b.spin += hyp(b.vx, b.vy) * dt * 3;
      if (!dead && S.phase === "play" && (b.x < -.3 || b.x > PL + .3 || b.y < -.3 || b.y > PW + .3)) { b.owner = null; b.last = o; lines(); }
      return;
    }
    if (b.cv) { const a = b.cv * dt, c = Math.cos(a), s = Math.sin(a), vx = b.vx; b.vx = vx * c - b.vy * s; b.vy = vx * s + b.vy * c; if (b.z <= 0) b.cv *= .9; }
    if (b.z > 0 || b.vz > 0) {
      b.vz -= (b.g || 9.81) * dt; b.z += b.vz * dt;
      const hs = hyp(b.vx, b.vy), f = 1 / (1 + AIRK * hs * dt); b.vx *= f; b.vy *= f;
      if (b.kn && hs > 1) { const w = Math.sin(S.time * 17 + b.kT * 7) * b.kn * dt * 3.5, nx = -b.vy / hs, ny = b.vx / hs; b.vx += nx * w; b.vy += ny * w; b.vz += Math.cos(S.time * 13) * b.kn * dt * 1.5; }
      if (b.z <= 0) { b.z = 0; b.g = 9.81; b.kn = 0; if (b.vz < -2.2) { b.vz *= -.45; b.vx *= .8; b.vy *= .8; } else b.vz = 0; }
    } else { const s = hyp(b.vx, b.vy); if (s > 0) { const ns = Math.max(0, s - (1.7 + s * .05) * dt); b.vx *= ns / s; b.vy *= ns / s; } }
    b.x += b.vx * dt; b.y += b.vy * dt; b.spin += hyp(b.vx, b.vy) * dt * 3;
    if (dead) return;
    // the woodwork
    [0, PL].forEach(gx => {
      if ((px - gx) * (b.x - gx) > 0) return;
      [PW / 2 - GW / 2, PW / 2 + GW / 2].forEach(py => { if (Math.abs(b.y - py) < .22 && b.z < GH) { b.vx *= -.6; b.vy += (b.y - py) * 10; b.x = gx + Math.sign(px - gx) * .1; toast("Off the post!"); comm("Off the post! So close."); sfx("kick", 1); sfx("ooh", 1.2); } });
      if (Math.abs(b.y - PW / 2) < GW / 2 && Math.abs(b.z - GH) < .18) { b.vx *= -.5; b.vz = -Math.abs(b.vz) * .5; b.x = gx + Math.sign(px - gx) * .1; toast("Off the bar!"); comm("Crashes off the crossbar!"); sfx("ooh", 1.2); }
    });
    // the keepers
    [0, 1].forEach(t => {
      const k = S.teams[t].find(p => p.gk); if (!k || k.cd > 0 || b.owner) return;
      const toward = Math.sign(b.vx) === -dir(t);
      const crossed = (px - k.x) * (b.x - k.x) <= 0 && toward && Math.abs(b.vx) > 3;
      const near = hyp(b.x - k.x, b.y - k.y) < 1.3 && b.z < 2.6;
      if (!(crossed || near)) return;
      const dy = Math.abs(b.y - k.y), reach = 1 + 1.4 + (k.o - 60) * .025 - (S.penGuess != null ? .6 : 0), spd = hyp(b.vx, b.vy);
      if (dy > reach || b.z > 2.7) return;
      const pSave = U.clamp(.86 - Math.max(0, spd - 15) * .022 - dy / reach * .42 + (k.o - 75) * .012 + (t === S.mine ? 0 : S.D.gk) + (b.kind === "shot" ? 0 : .3) - (S.penGuess != null ? .12 : 0), .08, .98);
      if (b.kind !== "shot" && spd < 16) { give(k); return; }
      k.dive = 1;
      if (Math.random() < pSave) {
        if (S.shot && S.shot.t !== t && !S.shot.on) { S.shot.on = true; S.stats.ot[S.shot.t]++; }
        // v49: a keeper can spill a hard shot he gets his body behind: a rebound in front of goal (more likely for faster shots and weaker keepers)
        if (spd < 21 && dy < 1 && b.kind === "shot" && Math.random() < U.clamp((spd - 13) * .025 - ((k.o || 65) - 70) * .004, 0, .22)) { b.vx = dir(t) * rnd(2, 4); b.vy = rnd(-2.5, 2.5); b.vz = rnd(.2, .8); b.last = k; b.kind = "parry"; b.cv = 0; S.spills = (S.spills || 0) + 1; toast(`${k.short} spills it!`); comm(`${k.short} can't hold it! It's loose in the box!`); }
        else if (spd < 21 && dy < 1) { give(k); toast(`Saved! ${k.short} holds it`); comm(`Comfortable for ${k.short}.`); }
        else { b.vx = -b.vx * .3 + dir(t) * 2; b.vy = rnd(-7, 7); b.vz = rnd(1.5, 4); b.last = k; b.kind = "parry"; b.cv = 0; toast(`Great save by ${k.short}!`); comm(`What a save from ${k.short}!`); }
        k.cd = .6; sfx("kick", .6); sfx("ooh", 1); S.penGuess = null;
      } else k.cd = .8;
    });
    lines();
    if (S.phase === "play") pickup();
  }
  function lines() {
    const b = S.ball;
    if (b.x <= 0 || b.x >= PL) {
      const side = b.x >= PL ? 1 : -1, inGoal = Math.abs(b.y - PW / 2) < GW / 2 && b.z < GH;
      const att = [0, 1].find(t => dir(t) === side), def = 1 - att;
      if (inGoal) return goal(att);
      if (S.shot && !S.shot.on) { comm(b.z > GH ? "Over the bar." : "Wide of the post."); S.shot = null; sfx("ooh", .8); }
      S.penGuess = null;
      const last = b.last ? b.last.t : att;
      if (last === def) { S.stats.cor[att]++; setPiece("corner", att, side > 0 ? PL - .5 : .5, b.y < PW / 2 ? .5 : PW - .5); }
      else setPiece("gk", def, side > 0 ? PL - 5.5 : 5.5, PW / 2 + (b.y < PW / 2 ? -4 : 4));
      return;
    }
    if (b.y <= 0 || b.y >= PW) { const last = b.last ? b.last.t : 0; setPiece("throw", 1 - last, U.clamp(b.x, 1, PL - 1), b.y <= 0 ? .2 : PW - .2); }
  }
  function pickup() {
    const b = S.ball;
    // high balls: the keeper claims them in his box, otherwise someone heads it
    if (b.z >= 1.4 && b.z < 2.8) {
      [0, 1].forEach(t => { const k = S.teams[t].find(p => p.gk); if (!b.owner && k && k.cd <= 0 && hyp(k.x - b.x, k.y - b.y) < 1.8 && inBox(b.x, b.y, t)) { give(k); comm(`${k.short} comes and claims it.`); } });
      if (b.owner) return;
      const [h, hd] = nearestTo(S.all.filter(p => p.cd <= 0 && p.stun <= 0 && !p.gk), b.x, b.y);
      if (h && hd < 1.1) {
        if (S.offside && S.offside.q === h) { give(h); return; }
        const att = Math.abs(goalX(h.t) - h.x) < 16 && Math.abs(h.y - PW / 2) < 12;
        S.offside = null;
        if (att) { b.z = Math.max(b.z, 1.6); shoot(h, U.gauss() * 2, .45, false, true); }
        else { const q = bestPass(h); const a = q ? Math.atan2(q.y - h.y, q.x - h.x) : Math.atan2(PW / 2 - h.y, goalX(h.t) - h.x); kick(h, Math.cos(a) * 9, Math.sin(a) * 9, 3, "pass"); comm(`${h.short} heads it on.`); }
        h.anim = { n: "header", t0: S.time - .22, d: .6, amp: 1 };
        return;
      }
    }
    if (b.z < 1.7) {
      let best = null, bd = 9;
      S.all.forEach(p => {
        if (p.cd > 0 || p.stun > 0 || p.slide > 0) return;
        const d = hyp(p.x - b.x, p.y - b.y), spd = hyp(b.vx, b.vy), r = p.gk ? 1.3 : U.clamp(1.15 - spd * .022, .6, 1.15);
        if (d < r && d < bd) { bd = d; best = p; }
      });
      if (best) {
        const spd = hyp(b.vx, b.vy);
        if (!best.gk && S.phase === "play" && b.last && b.last !== best && spd > 13 && Math.random() < U.clamp((spd - 13) * .05 * (1.25 - best.o / 100) * (b.z > .3 ? 1.5 : 1), 0, .45)) {
          const a = Math.atan2(b.vy, b.vx) + rnd(-.7, .7), v = spd * rnd(.25, .4); b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.vz = b.z > .2 ? 1.5 : 0; b.last = best; b.cv = 0; best.cd = .3; best.touchT = S.time;
          comm(`Heavy touch from ${best.short}.`); sfx("kick", .3); return;
        }
        give(best); best.touchT = S.time;
      }
    }
  }
  function setPiece(kind, team, x, y, quiet) {
    const b = S.ball; b.x = x; b.y = y; b.z = 0; b.vx = b.vy = b.vz = 0; b.kind = null; b.cv = 0;
    S.all.forEach(p => p.wall = null);
    let list = S.teams[team].filter(p => kind === "gk" ? p.gk : !p.gk);
    const gdist = hyp(goalX(team) - x, PW / 2 - y), danger = kind === "fk" && gdist < 32;
    // dangerous free kick: the best of the nearby players takes it, and the defence builds a wall
    if (danger) {
      list = list.slice().sort((a, c) => hyp(a.x - x, a.y - y) - hyp(c.x - x, c.y - y)).slice(0, 4).sort((a, c) => c.o - a.o);
      const gx = goalX(team), a = Math.atan2(PW / 2 - y, gx - x), wx = x + Math.cos(a) * 9.15, wy = y + Math.sin(a) * 9.15;
      S.teams[1 - team].filter(p => !p.gk).sort((p, q) => hyp(p.x - wx, p.y - wy) - hyp(q.x - wx, q.y - wy)).slice(0, 3).forEach((p, i) => { p.wall = [wx - Math.sin(a) * (i - 1) * .75, wy + Math.cos(a) * (i - 1) * .75]; p.x = p.wall[0]; p.y = p.wall[1]; });
    }
    const tk = danger ? list[0] : nearestTo(list, x, y)[0];
    tk.x = x - Math.sign(x - MID) * .4; tk.y = y + (y < 1 ? -.4 : y > PW - 1 ? .4 : 0); tk.vx = tk.vy = 0;
    tk.h = Math.atan2(PW / 2 - y, (kind === "fk" || kind === "corner" ? goalX(team) : MID) - x);
    give(tk); b.x = x; b.y = y; S.set = kind; S.phase = "set"; S.setT = 0; S.setTeam = team;
    if (team === S.mine && !tk.gk) S.ctrl = tk; else if (team !== S.mine) switchCtrl();
    if (kind === "gk") tk.hold = 0;
    if (!quiet) toast(kind === "corner" ? `Corner to ${S.T[team].n}` : kind === "throw" ? `Throw-in · ${S.T[team].n}` : kind === "fk" ? `Free kick · ${S.T[team].n}` : `Goal kick · ${S.T[team].n}`);
    if (kind === "corner") comm(`Corner. ${tk.short} goes over to take it.`);
    if (danger) comm(`Free kick in a dangerous spot. ${tk.short} stands over it.`);
  }
  function penalty(team) {
    const gx = goalX(team), d = dir(team), sx = gx - d * 11, b = S.ball;
    const tk = S.teams[team].filter(p => !p.gk).sort((a, c) => c.o - a.o)[0];
    S.all.forEach(p => { p.wall = null; if (p !== tk && !p.gk && inBox(p.x, p.y, 1 - team)) p.x = gx - d * (18 + Math.random() * 4); });
    const k = S.teams[1 - team].find(p => p.gk); if (k) { k.x = gx - d * .2; k.y = PW / 2; }
    tk.x = sx - d * .6; tk.y = PW / 2; tk.h = d > 0 ? 0 : Math.PI;
    give(tk); b.x = sx; b.y = PW / 2; S.set = "pen"; S.phase = "set"; S.setT = 0; S.setTeam = team;
    if (team === S.mine) S.ctrl = tk;
    banner("Penalty!"); setTimeout(() => S && S.phase === "set" && banner(""), 1400);
    comm(`Penalty! ${tk.short} to take it.`);
  }
  function penShot(p, aimY, power) {
    // the keeper picks a side as it's struck; if it's your keeper, the direction you're pushing is your dive
    const k = S.teams[1 - p.t].find(q => q.gk);
    let g = [-2.8, 0, 2.8][Math.random() < .45 ? 0 : Math.random() < .18 ? 1 : 2];
    if (k && k.t === S.mine && (S.u[0] || S.u[1])) g = S.u[1] * 2.8;
    shoot(p, aimY, power, false, false, true); S.penGuess = g;
  }
  function goal(t) {
    const b = S.ball, sc = b.last && b.last.t === t ? b.last : null, as = sc && b.prev && b.prev.t === t && b.prev !== sc && S.time - (b.kT || 0) < 12 ? b.prev : null;
    S.score[t]++; if (S.shot && S.shot.t === t && !S.shot.on) S.stats.ot[t]++; S.shot = null; S.penGuess = null;
    const dm = dispMin(), base = S.half === 1 ? 45 : 90, m = Math.min(base, Math.max(1, Math.ceil(dm))), ml = dm > base ? `${base}+${Math.max(1, Math.ceil(dm - base))}` : String(m);
    S.goals.push({ side: t === 0 ? "h" : "a", p: sc ? sc.id : null, a: as ? as.id : null, m, ml, n: sc ? sc.short : "OG" });
    S.phase = "goal"; S.wait = 3; S.kickNext = 1 - t; banner("Goal!"); b.vx *= .2; b.vy *= .2; S.netHit = S.time; S.netSide = Math.sign(b.x - MID);
    S.scorer = sc; if (sc) { sc.cele = true; sc.celeK = Math.random() * 4 | 0; const gx = goalX(t); sc.celeAt = [U.clamp(gx - dir(t) * 4, 2, PL - 2), sc.y < PW / 2 ? 3 : PW - 3]; }
    l3(`<div class="gl" style="--k:${S.T[t].kit[0]}">GOAL</div><div class="who"><i style="background:${S.T[t].kit[0]}"></i><div><b>${U.esc(sc ? sc.n : "Own goal")}</b><span>${ml}'${as ? ` · assist ${U.esc(as.n)}` : ""} · ${U.esc(S.T[t].n)} ${S.score[0]}-${S.score[1]}</span></div></div>`, 4.2, "goal");
    comm(sc ? `GOAL! ${sc.short} scores for ${S.T[t].n}!` : "Oh no, it's an own goal!");
    sfx("crowd", t === S.mine ? 1.6 : 1); sfx("whistle", 1);
  }
  // ---------- replays: the build-up to a goal, slowed down, from a low angle ----------
  function record() {
    if (S.time - (S.recT || 0) < 1 / 30) return; S.recT = S.time;
    const f = new Float32Array(S.everyone.length * 5 + 3);
    S.everyone.forEach((p, i) => f.set([p.x, p.y, p.h, p.leg, p.off ? 1 : p.slide > 0 ? 2 : 0], i * 5));
    f.set([S.ball.x, S.ball.y, S.ball.z], S.everyone.length * 5);
    S.rec.push(f); if (S.rec.length > 240) S.rec.shift();
  }
  function startReplay() {
    if (S.noReplay || S.rec.length < 45) return endReplay();
    S.all.forEach(p => p.cele = false);
    S.phase = "replay"; S.rp = { f: S.rec.slice(-120), t: 0 }; banner("");
    const el = $("pmReplay"); if (el) el.style.display = "block";
  }
  function endReplay() { const el = $("pmReplay"); if (el) el.style.display = "none"; S.rp = null; S.rec = []; S.all.forEach(p => p.cele = false); place(S.kickNext); }
  function endMatch() {
    S.phase = "ft"; banner(""); sfx("whistle", 3);
    const [h, a] = S.score, myW = S.score[S.mine] > S.score[1 - S.mine], dr = h === a;
    centre(`<div class="pt-title">${h} – ${a}</div><div class="pt-meta">Full-time · ${U.esc(S.T[0].n)} v ${U.esc(S.T[1].n)} · ${myW ? "You won it!" : dr ? "A draw." : "Beaten this time."}</div>
      <div class="row" style="gap:14px;align-items:flex-start;flex-wrap:wrap;justify-content:center"><div class="pt-res" style="min-width:260px">${S.goals.map(g => `<div class="${(g.side === "h" ? 0 : 1) === S.mine ? "me" : ""}"><b>${g.ml || g.m}'</b><i style="background:${S.T[g.side === "h" ? 0 : 1].kit[0]}"></i><span>${U.esc(g.n)}</span><em>${U.esc(abbr(S.T[g.side === "h" ? 0 : 1].n))}</em></div>`).join("") || `<div><span>No goals</span></div>`}</div>${factsTable()}</div>
      <button class="pt-go" data-a="pm:done">${U.esc(S.opts.doneLabel || "Save the result")}</button>`);
  }
  function factsTable() {
    const st = S.stats, tot = st.pos[0] + st.pos[1] || 1, pc = t => st.pas[t] ? Math.round(st.pasOk[t] / st.pas[t] * 100) + "%" : "–";
    const rows = [["Possession", Math.round(st.pos[0] / tot * 100) + "%", Math.round(st.pos[1] / tot * 100) + "%"], ["Shots", st.sh[0], st.sh[1]], ["On target", st.ot[0], st.ot[1]], ["xG", st.xg[0].toFixed(2), st.xg[1].toFixed(2)],
      ["Passes", st.pas[0], st.pas[1]], ["Pass accuracy", pc(0), pc(1)], ["Tackles won", st.tkw[0], st.tkw[1]], ["Fouls", st.fo[0], st.fo[1]], ["Offsides", st.off[0], st.off[1]], ["Corners", st.cor[0], st.cor[1]], ["Cards", "🟨".repeat(st.yc[0]) + "🟥".repeat(st.rc[0]) || "0", "🟨".repeat(st.yc[1]) + "🟥".repeat(st.rc[1]) || "0"]];
    // v48: TV-style comparison bar under each stat, in the two kit colours
    const num = v => { const n = parseFloat(String(v)); return isFinite(n) ? n : null; }, k0 = S.T[0].kit[0], k1 = S.T[1].kit[0] === k0 ? (S.T[1].kit[1] || "#ddd") : S.T[1].kit[0];
    const bar = r => { const a = num(r[1]), b = num(r[2]); if (a == null || b == null || a + b <= 0) return ""; const pct = Math.round(a / (a + b) * 100); return `<i class="fb-bar" style="--p:${pct}%;--a:${k0};--b:${k1}"></i>`; };
    return `<div class="pm-facts"><div class="hd"><span style="background:${k0}"></span><b>MATCH FACTS</b><span style="background:${k1}"></span></div>${rows.map(r => `<div><em>${r[1]}</em><span>${r[0]}</span><em>${r[2]}</em>${bar(r)}</div>`).join("")}</div>`;
  }
  function showFacts(title) { centre(`<div class="pt-title" style="font-size:44px">${title} · ${S.score[0]} – ${S.score[1]}</div>${factsTable()}`); setTimeout(() => { if (S && S.phase !== "ft" && S.phase !== "ready") centre(""); }, 3800); }

  // ---------- 3D ----------
  const flat = c => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
  function canvasTex(w, h, paint) { const c = document.createElement("canvas"); c.width = w; c.height = h; paint(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; }
  function shirtTex(col, ink, p, back) {
    return canvasTex(64, 64, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); c.fillStyle = ink; c.textAlign = "center";
      if (back) { c.font = "800 9px -apple-system,Helvetica,Arial"; c.fillText(p.short.toUpperCase().slice(0, 11), 32, 14); c.font = "900 34px -apple-system,Helvetica,Arial"; c.fillText(p.num, 32, 50); }
      else { c.font = "900 14px -apple-system,Helvetica,Arial"; c.fillText(p.num, 44, 24); } });
  }
  function makePlayer(p, shirt, shorts, gk) {
    const g = new THREE.Group(), body = flat(shirt), sh = flat(shorts), skin = flat(["#f1c7a5", "#c68b59", "#8d5524", "#e0ac69"][Math.floor(Math.random() * 4)]), sock = flat(gk ? shirt : shorts), boot = flat("#111827");
    const ink = txtOn(shirt);
    // torso faces: +x is the front (small number), -x the back (name and big number)
    const torsoM = [new THREE.MeshLambertMaterial({ map: shirtTex(shirt, ink, p, false) }), new THREE.MeshLambertMaterial({ map: shirtTex(shirt, ink, p, true) }), body, body, body, body];
    const hair = flat(["#1f1308", "#3b2a1a", "#0b0b0b", "#a16207", "#6b4423"][Math.floor(Math.random() * 5)]);
    const box = (w, h, d, m, x, y, z, parent) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); (parent || g).add(o); return o; };
    const legs = [-.13, .13].map(z => { const hip = new THREE.Group(); hip.position.set(0, .86, z); g.add(hip); box(.2, .5, .2, skin, 0, -.25, 0, hip); box(.21, .3, .21, sock, 0, -.62, 0, hip); box(.28, .1, .2, boot, .04, -.8, 0, hip); return hip; });
    box(.36, .3, .5, sh, 0, .98, 0);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(.34, .62, .52), torsoM); torso.position.set(0, 1.42, 0); g.add(torso);
    const arms = [-.34, .34].map(z => { const s_ = new THREE.Group(); s_.position.set(0, 1.68, z); g.add(s_); box(.16, .55, .16, body, 0, -.26, 0, s_); box(.14, .12, .14, gk ? flat("#f8fafc") : skin, 0, -.58, 0, s_); return s_; });
    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(.2, 0), skin); head.position.set(0, 1.95, 0); g.add(head);
    const hr = new THREE.Mesh(new THREE.IcosahedronGeometry(.205, 0), hair); hr.scale.set(1, .55, 1); hr.position.set(-.03, 2.06, 0); g.add(hr);
    const blob = new THREE.Mesh(new THREE.CircleGeometry(.45, 12), new THREE.MeshBasicMaterial({ color: 0x0a2a12, transparent: true, opacity: .3, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.position.y = .02; g.add(blob);
    g.userData = { legs, arms };
    return g;
  }
  function build3D(canvas) {
    if (!window.THREE) return null;
    let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); } catch (e) { return null; }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    const night = S.night, scene = new THREE.Scene(), sky = new THREE.Color(night ? "#0c1a33" : "#7cc8f5"); scene.background = sky; scene.fog = new THREE.Fog(sky, night ? 140 : 160, night ? 380 : 420);
    scene.add(new THREE.HemisphereLight(night ? 0xdfe8ff : 0xffffff, 0x4d8a3a, night ? 1.15 : 1.05)); const sun = new THREE.DirectionalLight(0xffffff, night ? .7 : .9); sun.position.set(night ? 0 : -60, 120, night ? 0 : 80); scene.add(sun);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), flat(night ? "#2d5a26" : "#4f9a3e")); ground.rotation.x = -Math.PI / 2; ground.position.y = -.05; scene.add(ground);
    const B = 4, K = 10, pitchTex = canvasTex((PL + 2 * B) * K, (PW + 2 * B) * K, (c, w, h) => {
      for (let i = 0; i < 18; i++) { c.fillStyle = i % 2 ? "#5cb85c" : "#52ad52"; c.fillRect(i * w / 18, 0, w / 18 + 1, h); }
      const X = x => (x + B) * K, Y = y => (y + B) * K; c.strokeStyle = "#ffffff"; c.lineWidth = 2.2;
      c.strokeRect(X(0), Y(0), PL * K, PW * K); c.beginPath(); c.moveTo(X(MID), Y(0)); c.lineTo(X(MID), Y(PW)); c.stroke();
      c.beginPath(); c.arc(X(MID), Y(PW / 2), 9.15 * K, 0, 7); c.stroke(); c.fillStyle = "#fff"; c.beginPath(); c.arc(X(MID), Y(PW / 2), 3, 0, 7); c.fill();
      [[0, 1], [PL, -1]].forEach(([x0, d]) => {
        c.strokeRect(X(d > 0 ? 0 : PL - 16.5), Y(PW / 2 - 20.16), 16.5 * K, 40.32 * K); c.strokeRect(X(d > 0 ? 0 : PL - 5.5), Y(PW / 2 - 9.16), 5.5 * K, 18.32 * K);
        c.beginPath(); c.arc(X(x0 + d * 11), Y(PW / 2), 3, 0, 7); c.fill();
        c.beginPath(); c.arc(X(x0 + d * 11), Y(PW / 2), 9.15 * K, d > 0 ? -.93 : Math.PI - .93, d > 0 ? .93 : Math.PI + .93); c.stroke();
      });
      [[0, 0], [PL, 0], [0, PW], [PL, PW]].forEach(([x, y]) => { c.beginPath(); c.arc(X(x), Y(y), K, 0, 7); c.stroke(); });
    });
    const pitch = new THREE.Mesh(new THREE.PlaneGeometry(PL + 2 * B, PW + 2 * B), new THREE.MeshLambertMaterial({ map: pitchTex })); pitch.rotation.x = -Math.PI / 2; scene.add(pitch);
    const adTex = canvasTex(1024, 64, (c, w, h) => { const cols = ["#e10600", "#16a34a", "#2563eb", "#f59e0b"]; for (let i = 0; i < 8; i++) { c.fillStyle = cols[i % 4]; c.fillRect(i * w / 8, 0, w / 8, h); c.fillStyle = "#fff"; c.font = "900 italic 30px -apple-system,Helvetica,Arial"; c.textAlign = "center"; c.fillText(i % 2 ? "CORSARO" : "PLAY ON", i * w / 8 + w / 16, 43); } });
    adTex.wrapS = THREE.RepeatWrapping;
    const crowdTex = canvasTex(512, 256, (c, w, h) => { c.fillStyle = night ? "#1e293b" : "#334155"; c.fillRect(0, 0, w, h); const cols = [S.T[0].kit[0], S.T[0].kit[1], "#f8fafc", "#facc15", "#64748b", S.T[1].kit[0]]; for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 6) { c.fillStyle = cols[(Math.random() * cols.length * (Math.random() < .55 ? .34 : 1)) | 0]; c.fillRect(x + (y / 8 % 2) * 3, y, 4, 6); } });
    crowdTex.wrapS = crowdTex.wrapT = THREE.RepeatWrapping;
    const crowds = [];
    const side = (len, cx, cz, rot, adOnly) => {
      const g = new THREE.Group(), ad = new THREE.Mesh(new THREE.BoxGeometry(len, .9, .2), new THREE.MeshBasicMaterial({ map: adTex })); ad.material.map.repeat.set(len / 60, 1); ad.position.set(0, .45, 0); g.add(ad);
      if (!adOnly) for (let r = 0; r < 3; r++) { const t = crowdTex.clone(); t.needsUpdate = true; t.repeat.set(len / 20, 1); const st = new THREE.Mesh(new THREE.BoxGeometry(len + 10, 4, 9), [flat("#475569"), flat("#475569"), new THREE.MeshLambertMaterial({ map: t }), flat("#475569"), flat("#475569"), new THREE.MeshLambertMaterial({ map: t })]); st.position.set(0, 2 + r * 4, 8 + r * 9); st.userData.y0 = st.position.y; g.add(st); crowds.push(st); }
      if (!adOnly) { const roof = new THREE.Mesh(new THREE.BoxGeometry(len + 14, .8, 30), flat(night ? "#94a3b8" : "#e2e8f0")); roof.position.set(0, 16, 16); g.add(roof); }
      g.position.set(cx, 0, cz); g.rotation.y = rot; scene.add(g); return g;
    };
    // the near side (where the TV camera sits) only has boards
    side(PL + 10, 0, PW / 2 + 6, 0, true); const nearFull = side(PL + 10, 0, PW / 2 + 6.4, 0); side(PL + 10, 0, -PW / 2 - 6, Math.PI); side(PW + 10, PL / 2 + 6, 0, Math.PI / 2); side(PW + 10, -PL / 2 - 6, 0, -Math.PI / 2);
    // floodlight towers
    const lampM = new THREE.MeshBasicMaterial({ color: night ? 0xfffbe6 : 0xe2e8f0 });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, c]) => { const t = new THREE.Group(); const pole = new THREE.Mesh(new THREE.BoxGeometry(1, 38, 1), flat("#94a3b8")); pole.position.y = 19; t.add(pole); const head = new THREE.Mesh(new THREE.BoxGeometry(7, 4.5, .6), lampM); head.position.set(0, 38, 0); head.rotation.y = Math.atan2(-a, -c); t.add(head); t.position.set(a * (PL / 2 + 16), 0, c * (PW / 2 + 16)); scene.add(t); });
    if (night) { const glow = new THREE.Mesh(new THREE.PlaneGeometry(PL + 20, PW + 20), new THREE.MeshBasicMaterial({ color: 0xfff7d6, transparent: true, opacity: .06, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.y = .05; scene.add(glow); }
    const white = flat("#ffffff"), nets = [];
    [-1, 1].forEach(s => {
      const gx = s * PL / 2, g = new THREE.Group();
      [-GW / 2, GW / 2].forEach(z => { const post = new THREE.Mesh(new THREE.BoxGeometry(.14, GH, .14), white); post.position.set(gx, GH / 2, z); g.add(post); });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(.14, .14, GW + .14), white); bar.position.set(gx, GH, 0); g.add(bar);
      const pts = [], D = 2.2;
      for (let z = -GW / 2; z <= GW / 2 + .01; z += .35) pts.push(gx, GH, z, gx + s * D, GH * .8, z, gx + s * D, GH * .8, z, gx + s * D, 0, z);
      for (let y = 0; y <= GH * .8; y += .35) pts.push(gx + s * D, y, -GW / 2, gx + s * D, y, GW / 2);
      for (let d = 0; d <= D + .01; d += .35) pts.push(gx + s * d, 0, -GW / 2, gx + s * d, GH - (GH * .2) * d / D, -GW / 2, gx + s * d, 0, GW / 2, gx + s * d, GH - (GH * .2) * d / D, GW / 2);
      const ng = new THREE.BufferGeometry(); ng.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
      const net = new THREE.LineSegments(ng, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55 })); const pivot = new THREE.Group(); pivot.position.x = gx; net.position.x = -gx; pivot.add(net); g.add(pivot); nets.push({ pivot, s });
      scene.add(g);
    });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, c]) => { const f = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 1.5, 5), white); f.position.set(a * PL / 2, .75, c * PW / 2); scene.add(f); const fl = new THREE.Mesh(new THREE.PlaneGeometry(.45, .3), new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })); fl.position.set(a * PL / 2 + .22, 1.35, c * PW / 2); scene.add(fl); });
    const meshes = S.everyone.map(p => { const T = S.T[p.t], m = makePlayer(p, p.gk ? T.gk : T.kit[0], p.gk ? "#111827" : T.kit[1], p.gk); scene.add(m); return m; });
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(.22, 1), new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }));
    const bshadow = new THREE.Mesh(new THREE.CircleGeometry(.25, 10), new THREE.MeshBasicMaterial({ color: 0x062010, transparent: true, opacity: .35, depthWrite: false })); bshadow.rotation.x = -Math.PI / 2; scene.add(ball, bshadow);
    const ring = new THREE.Mesh(new THREE.RingGeometry(.62, .85, 24), new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = .04; scene.add(ring);
    const camera = new THREE.PerspectiveCamera(42, 1, .5, 900);
    return { renderer, scene, camera, meshes, ball, bshadow, ring, nets, crowds, nearFull, cam: { x: 0, z: 0 } };
  }
  function aimMarks(V) {
    if (!V.aim) {
      const sh = new THREE.Shape(); sh.moveTo(0, -.12); sh.lineTo(3.2, -.12); sh.lineTo(3.2, -.42); sh.lineTo(4.2, 0); sh.lineTo(3.2, .42); sh.lineTo(3.2, .12); sh.lineTo(0, .12); sh.closePath();
      const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2);
      V.aim = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); V.aim.renderOrder = 5; V.scene.add(V.aim);
      V.tgt = new THREE.Mesh(new THREE.TorusGeometry(.42, .06, 8, 32), new THREE.MeshBasicMaterial({ color: 0xfacc15, toneMapped: false })); V.tgt.rotation.y = Math.PI / 2; V.scene.add(V.tgt);
      V.rpLab = $("pmReplay");
    }
    const c = S.ctrl, b = S.ball, show = S.phase === "set" && S.setTeam === S.mine && c && b.owner === c && S.set !== "pen" && !S.auto;
    V.aim.visible = !!show; V.tgt.visible = false; if (!show) return;
    let ang; if (S.u[0] || S.u[1]) ang = Math.atan2(S.u[1], S.u[0]); else { const q = bestPass(c, S.set === "corner"); ang = q ? Math.atan2(q.y - c.y, q.x - c.x) : Math.atan2(PW / 2 - c.y, goalX(c.t) - c.x); }
    V.aim.position.set(b.x - MID, .04, b.y - PW / 2); V.aim.rotation.y = -ang; const k = S.pc != null ? .7 + S.pc * 1.1 : 1; V.aim.scale.set(k, 1, 1);
    const gx = goalX(c.t); if (S.set === "fk" && hyp(gx - b.x, PW / 2 - b.y) < 34) { V.tgt.visible = true; V.tgt.position.set(gx - MID, 1.25 + (S.charge != null ? S.charge * .9 : 0), U.clamp(S.u[1] * 2.8, -3.3, 3.3)); }
  }
  function render3D(V, W, H) {
    const { renderer, camera } = V, rp = S.phase === "replay" && S.rp;
    const fr = rp ? rp.f[Math.min(rp.f.length - 1, Math.floor(rp.t * 30))] : null;
    if (!V.P) { const pr = renderer.getPixelRatio(); if (V.rsW !== W || V.rsH !== H || V.rsP !== pr) { V.rsW = W; V.rsH = H; V.rsP = pr; renderer.setSize(W, H, false); } camera.aspect = W / H; } // v47: resize only on a change
    const now = performance.now(), fdt = Math.min(.05, (now - (V.lastT || now)) / 1000); V.lastT = now;
    S.everyone.forEach((p, i) => {
      const m = V.meshes[i];
      if (V.real) { V.posePlayer(V, i, p, fr, fdt); return; }
      let x = p.x, y = p.y, h = p.h, leg = p.leg, st = p.off ? 1 : p.slide > 0 ? 2 : 0, s = hyp(p.vx, p.vy);
      if (fr) { x = fr[i * 5]; y = fr[i * 5 + 1]; h = fr[i * 5 + 2]; leg = fr[i * 5 + 3]; st = fr[i * 5 + 4]; s = 5; }
      m.visible = st !== 1;
      const sw = Math.sin(leg) * Math.min(.75, s * .12);
      m.position.set(x - MID, st === 2 ? .3 : 0, y - PW / 2); m.rotation.y = -h;
      m.userData.legs[0].rotation.z = sw; m.userData.legs[1].rotation.z = -sw;
      if (p.cele && !fr) { m.userData.arms[0].rotation.set(2.6, 0, 0); m.userData.arms[1].rotation.set(-2.6, 0, 0); }
      else { m.userData.arms[0].rotation.set(0, 0, -sw * .8); m.userData.arms[1].rotation.set(0, 0, sw * .8); }
      m.rotation.z = st === 2 ? 1.2 : p.stun > 0 && !fr ? -.5 : 0;
      if (p.gk && p.dive > 0 && !fr) { m.rotation.x = Math.sign(p.vy || 1) * 1.1 * Math.min(1, p.dive); p.dive -= .03; } else m.rotation.x = 0;
    });
    const n = S.everyone.length * 5, bx = fr ? fr[n] : S.ball.x, by = fr ? fr[n + 1] : S.ball.y, bz = fr ? fr[n + 2] : S.ball.z;
    V.ball.position.set(bx - MID, (V.real ? .13 : .22) + bz, by - PW / 2); V.ball.rotation.z = -S.ball.spin; V.bshadow.position.set(bx - MID, .03, by - PW / 2);
    // the net billows after a goal, and the crowd bounces
    V.nets.forEach(nt => { const tt = S.time - (S.netHit || -9), k = tt < 1.2 && nt.s === S.netSide ? Math.sin(tt * 14) * .14 * (1.2 - tt) : 0; nt.pivot.scale.x = 1 + k; });
    V.crowds.forEach((c, i) => { c.position.y = c.userData.y0 + (S.phase === "goal" ? Math.abs(Math.sin(S.time * 9 + i)) * .35 : 0); });
    if (V.nearFull) V.nearFull.visible = S.view !== "tv";
    const c = S.ctrl; V.ring.visible = !!c && S.phase !== "ft" && !fr;
    if (c) { V.ring.position.x = c.x - MID; V.ring.position.z = c.y - PW / 2; }
    const lx = bx - MID, lz = by - PW / 2;
    V.cam.x += (U.clamp(lx, -40, 40) - V.cam.x) * (fr ? .2 : .06); V.cam.z += (lz - V.cam.z) * (fr ? .2 : .06);
    if (fr) { // replay: wide broadcast angle, then low behind the goal, then tight from the far side
      const s = S.netSide || 1, u = rp.t * 30 / Math.max(1, rp.f.length - 1);
      if (u < .38) { camera.fov = 30; camera.position.set(lx * .85 - s * 6, 13, PW / 2 + 30); camera.lookAt(lx, 0, lz * .7); }
      else if (u < .72) { camera.fov = 40; camera.position.set(s * (PL / 2 + 7), 4, (lz >= 0 ? -1 : 1) * 15 + lz * .5); camera.lookAt(lx, 1, lz); }
      else { camera.fov = 28; camera.position.set(lx - s * 9, 2.4, lz - (lz >= 0 ? 1 : -1) * 13); camera.lookAt(lx, 1.1, lz); }
      if (V.rpLab) { const lab = u < .38 ? "REPLAY" : u < .72 ? "REPLAY · REVERSE ANGLE" : "REPLAY · CLOSE-UP"; if (V.rpLab.textContent !== lab) V.rpLab.textContent = lab; }
    } else if (S.phase === "walkout") {
      // v50 walk-out camera: low, in front of the two lines, drifting along them
      const t = S.woT || 0, cx = -9 + t * 3.4; camera.fov = 38; camera.position.set(cx, 1.75, 7.5 - t * .5); camera.lookAt(cx + 2.5, 1.35, -1.5);
    } else if (S.phase === "goal" && S.scorer && !(GP.reduceMotion && GP.reduceMotion())) {
      // v48 celebration camera: a slow, low orbit around the scorer before the replay
      const sx = S.scorer.x - MID, sz = S.scorer.y - PW / 2, a = (V.celA = (V.celA == null || S.time - (V.celT || 0) > 1 ? Math.atan2(PW / 2 + 30 - sz, 0) : V.celA) + fdt * .35); V.celT = S.time;
      camera.fov = 34; camera.position.set(sx + Math.cos(a) * 8, 2.4, sz + Math.sin(a) * 8); camera.lookAt(sx, 1.15, sz);
    } else if (S.view === "pro" && S.phase !== "goal") {
      // behind your player, looking the way you attack, leaning a little towards the ball
      const d = dir(S.mine), c0 = S.ctrl, fx = c0 ? c0.x + (bx - c0.x) * .22 : bx, fy = c0 ? c0.y + (by - c0.y) * .22 : by;
      if (!V.pc) V.pc = { x: fx, y: fy }; const k = 1 - Math.exp(-fdt * 3.6); V.pc.x += (fx - V.pc.x) * k; V.pc.y += (fy - V.pc.y) * k;
      const px = V.pc.x - MID, pz = V.pc.y - PW / 2, cx = U.clamp(px - d * 12.5, -PL / 2 - 8, PL / 2 + 8);
      camera.fov = 50; camera.position.set(cx, 6.4, pz * .9); camera.lookAt(px + d * 10, .4, pz * .97);
    } else if (S.view === "goal" || S.view === "pro") {
      const d = dir(S.mine), tx = V.cam.x - d * 26; camera.fov = 55;
      camera.position.set(tx, 15, V.cam.z * .7); camera.lookAt(V.cam.x + d * 6, 0, V.cam.z * .9);
    } else if (V.real) { camera.fov = 30; camera.position.set(V.cam.x * .9, 22, PW / 2 + 38); camera.lookAt(V.cam.x, 0, V.cam.z * .6 + 1); }
    else { camera.fov = 40; camera.position.set(V.cam.x * .92, 21, PW / 2 + 27); camera.lookAt(V.cam.x, 0, V.cam.z * .55 + 2); }
    aimMarks(V);
    if (V.camHook) V.camHook(camera);
    camera.updateProjectionMatrix();
    if (V.P) { V.extra(V, fdt); V.P.render(V.scene, camera, W, H); } else renderer.render(V.scene, camera);
    // the name tag (stamina, shot power) above your player
    const tag = $("pmTag");
    if (tag) {
      if (c && !fr && S.phase !== "ft" && S.phase !== "ready") {
        const v = new THREE.Vector3(c.x - MID, S.view === "pro" ? 2 : 2.55, c.y - PW / 2).project(camera);
        tag.style.display = v.z < 1 ? "block" : "none"; tag.style.left = ((v.x + 1) / 2 * W) + "px"; tag.style.top = ((1 - v.y) / 2 * H) + "px";
        { const tb = tag.querySelector("b"); if (tb.textContent !== c.short) tb.textContent = c.short; } const si = tag.querySelector(".st i"); si.style.width = Math.round(c.sta * 100) + "%"; si.style.background = c.sta > .45 ? "#4ade80" : "#f59e0b";
        const pw = tag.querySelector(".pw"), chg = S.charge != null ? S.charge : S.pc; pw.style.display = chg != null ? "block" : "none"; if (chg != null) { pw.firstChild.style.width = (chg * 100) + "%"; pw.firstChild.style.background = S.charge != null ? "" : "#38bdf8"; }
      } else if (tag.style.display !== "none") tag.style.display = "none";
    }
  }
  // ---------- Ultra graphics: a real stadium, motion-captured players, sun or floodlights ----------
  function build3DReal(canvas) {
    const RR = GP.Real, night = S.night, P = RR.renderer(canvas, { bloom: night ? .5 : .16, threshold: night ? .8 : .93, vignette: .28, exposure: night ? .9 : .78 });
    if (!P) return null;
    const scene = new THREE.Scene(), std = o => new THREE.MeshStandardMaterial(o);
    RR.sky(scene, P.renderer, { night, elev: 36, azim: 210, radius: 850 });
    scene.fog = new THREE.Fog(night ? 0x0b1326 : 0xa9c9e6, 520, 1500);
    scene.add(new THREE.HemisphereLight(night ? 0xc9d8ff : 0xe3f1ff, 0x3d5a2c, night ? .8 : .35));
    const ultra = RR.tier() >= 3;
    if (night) {
      // four floodlight banks: one casts the shadows, the rest fill in
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, c], i) => { const l = new THREE.DirectionalLight(0xfff6e8, i ? .75 : 1.5); l.position.set(a * 70, 60, c * 55); if (!i) { l.castShadow = true; Object.assign(l.shadow.camera, { left: -70, right: 70, top: 50, bottom: -50, near: 1, far: 250 }); l.shadow.mapSize.set(ultra ? 4096 : 2048, ultra ? 4096 : 2048); l.shadow.bias = -.0003; l.shadow.normalBias = .02; } scene.add(l); });
    } else {
      const sun = RR.sunLight(scene, new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(54), THREE.MathUtils.degToRad(210)), { intensity: 2.7, size: 70, map: [1024, 1024, 2048, 4096][RR.tier()] });
      sun.target.position.set(0, 0, 0); sun.shadow.camera.far = 500;
    }
    // the pitch: mown stripes, fine grass and the markings painted into one big texture (20 px per metre)
    const B = 6, K = 20, pc = document.createElement("canvas"); pc.width = (PL + 2 * B) * K; pc.height = (PW + 2 * B) * K;
    { const c = pc.getContext("2d"), w = pc.width, h = pc.height;
      for (let i = 0; i < 22; i++) { c.fillStyle = i % 2 ? "#4d8f3a" : "#5a9c42"; c.fillRect(i * w / 22, 0, w / 22 + 1, h); }
      const im = c.getImageData(0, 0, w, h), d = im.data; for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * 22 + Math.sin(i * .0007) * 3; d[i] += n * .6; d[i + 1] += n; d[i + 2] += n * .4; } c.putImageData(im, 0, 0);
      const X = x => (x + B) * K, Y = y => (y + B) * K; c.strokeStyle = "rgba(245,247,240,.95)"; c.lineWidth = .12 * K; c.lineJoin = "round";
      c.strokeRect(X(0), Y(0), PL * K, PW * K); c.beginPath(); c.moveTo(X(MID), Y(0)); c.lineTo(X(MID), Y(PW)); c.stroke();
      c.beginPath(); c.arc(X(MID), Y(PW / 2), 9.15 * K, 0, 7); c.stroke(); c.fillStyle = "#f5f7f0"; c.beginPath(); c.arc(X(MID), Y(PW / 2), .2 * K, 0, 7); c.fill();
      [[0, 1], [PL, -1]].forEach(([x0, dd]) => {
        c.strokeRect(X(dd > 0 ? 0 : PL - 16.5), Y(PW / 2 - 20.16), 16.5 * K, 40.32 * K); c.strokeRect(X(dd > 0 ? 0 : PL - 5.5), Y(PW / 2 - 9.16), 5.5 * K, 18.32 * K);
        c.beginPath(); c.arc(X(x0 + dd * 11), Y(PW / 2), .2 * K, 0, 7); c.fill();
        c.beginPath(); c.arc(X(x0 + dd * 11), Y(PW / 2), 9.15 * K, dd > 0 ? -.93 : Math.PI - .93, dd > 0 ? .93 : Math.PI + .93); c.stroke();
      });
      [[0, 0], [PL, 0], [0, PW], [PL, PW]].forEach(([x, y]) => { c.beginPath(); c.arc(X(x), Y(y), K, 0, 7); c.stroke(); }); }
    const pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace; pt.anisotropy = 8;
    const gn = RR.grass().normal.clone(); gn.needsUpdate = true; gn.repeat.set(60, 40);
    const pitch = new THREE.Mesh(new THREE.PlaneGeometry(PL + 2 * B, PW + 2 * B), std({ map: pt, normalMap: gn, roughness: .95, normalScale: new THREE.Vector2(.5, .5) }));
    pitch.rotation.x = -Math.PI / 2; pitch.receiveShadow = true; scene.add(pitch);
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(PL + 40, PW + 40), std({ color: 0x3f7a33, roughness: 1 })); apron.rotation.x = -Math.PI / 2; apron.position.y = -.02; apron.receiveShadow = true; scene.add(apron);
    // LED advertising boards (they glow under the lights)
    const adC = document.createElement("canvas"); adC.width = 2048; adC.height = 64;
    { const c = adC.getContext("2d"); const cols = ["#e10600", "#0ea5e9", "#16a34a", "#f59e0b", "#7c3aed", "#0f172a"]; for (let i = 0; i < 12; i++) { c.fillStyle = cols[i % 6]; c.fillRect(i * 2048 / 12, 0, 2048 / 12, 64); c.fillStyle = "#fff"; c.font = "900 italic 30px -apple-system,Helvetica,Arial"; c.textAlign = "center"; c.fillText(["CORSARO", "PLAY ON", "NIGHT FOOTBALL", "MATCHDAY", "GOAL!", "SUPPORT LOCAL"][i % 6], i * 2048 / 12 + 2048 / 24, 43); } }
    const adT = new THREE.CanvasTexture(adC); adT.colorSpace = THREE.SRGBColorSpace; adT.wrapS = THREE.RepeatWrapping;
    const adM = std({ map: adT, emissiveMap: adT, emissive: 0xffffff, emissiveIntensity: night ? 1.3 : .5, roughness: .4 });
    const board = (len, x, z, rot) => { const t = adT.clone(); t.needsUpdate = true; t.repeat.set(len / 70, 1); const m = new THREE.Mesh(new THREE.BoxGeometry(len, .95, .15), [std({ color: 0x111 }), std({ color: 0x111 }), std({ color: 0x111 }), std({ color: 0x111 }), Object.assign(adM.clone(), { map: t, emissiveMap: t }), std({ color: 0x111 })]); m.position.set(x, .475, z); m.rotation.y = rot; m.castShadow = true; scene.add(m); return t; };
    const adTs = [board(PL + 6, 0, -PW / 2 - 4.5, 0), board(PL + 6, 0, PW / 2 + 4.5, Math.PI), board(PW, -PL / 2 - 5, 0, Math.PI / 2), board(PW, PL / 2 + 5, 0, -Math.PI / 2)];
    // the bowl: two tiers of seats with fans on three sides, a lower tier behind the TV camera, a roof with a light strip
    const seatM = std({ color: S.T[0].kit[0], roughness: .7 }), concM = std({ color: night ? 0x7b8494 : 0x9aa3ad, roughness: .9 }), roofM = std({ color: 0xe5e9ef, roughness: .5, metalness: .3 });
    const rows = [], stands = new THREE.Group(); scene.add(stands);
    const awayRows = [];
    const tier = (len, dist, rot, r0, nRows, y0, back, into = rows) => {
      const g = new THREE.Group(); g.rotation.y = rot; stands.add(g);
      for (let r = 0; r < nRows; r++) {
        const y = y0 + r * .42, z = dist + r * .82, step = new THREE.Mesh(new THREE.BoxGeometry(len + r * 1.2, .42, .82), r % 2 ? seatM : concM); step.position.set(0, y - .21, z); step.receiveShadow = true; g.add(step);
        if (r % 1 === 0) { g.updateMatrixWorld(); const a = new THREE.Vector3(-len / 2 + .4, y, z - .1).applyMatrix4(g.matrixWorld), b = new THREE.Vector3(len / 2 - .4, y, z - .1).applyMatrix4(g.matrixWorld); into.push({ x0: a.x, z0: a.z, x1: b.x, z1: b.z, y, face: rot + Math.PI }); }
      }
      if (back) { const w = new THREE.Mesh(new THREE.BoxGeometry(len + nRows * 1.2, 4, .5), concM); w.position.set(0, y0 + nRows * .42 + 1.6, dist + nRows * .82); g.add(w); }
      return g;
    };
    const stand = (len, dist, rot, roof, into = rows) => {
      tier(len, dist, rot, 0, 22, .6, false, into); const up = tier(len + 10, dist + 22 * .82 + 3, rot, 22, 18, 13, true, into);
      if (roof) { const g = new THREE.Group(); g.rotation.y = rot; stands.add(g); const rf = new THREE.Mesh(new THREE.BoxGeometry(len + 40, .6, 34), roofM); rf.position.set(0, 32, dist + 22); rf.rotation.x = .08; rf.castShadow = true; g.add(rf);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(len + 36, .5, .6), new THREE.MeshBasicMaterial({ color: night ? 0xfff3da : 0xd8dee8, toneMapped: !night })); strip.position.set(0, 30.2, dist + 5.5); g.add(strip);
        for (let x = -len / 2; x <= len / 2; x += len / 5) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, 32, 8), roofM); c.position.set(x, 16, dist + 38); g.add(c); } }
      return up;
    };
    stand(PL + 10, PW / 2 + 9, Math.PI, true); stand(PW + 4, PL / 2 + 11, -Math.PI / 2, true); stand(PW + 4, PL / 2 + 11, Math.PI / 2, true, awayRows);
    tier(PL + 10, PW / 2 + 9, 0, 0, 10, .6, true); // near side, below the TV camera
    tier(PL + 10, PW / 2 + 9 + 10 * .82 + 3, 0, 0, 14, 5.6, true); // and a second tier behind it (low enough to stay out of the TV shot)
    // corners filled in
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, c]) => { const blk = new THREE.Mesh(new THREE.BoxGeometry(30, c > 0 ? 16 : 26, 30), concM); blk.position.set(a * (PL / 2 + 26), 13, c * (PW / 2 + 26)); scene.add(blk); });
    const K0 = S.T[0].kit, K1 = S.T[1].kit, crowd = RR.crowd(rows, { gap: .62, empty: .04, fans: RR.fans([K0[0], K0[1]]) }); scene.add(crowd);
    if (awayRows.length) scene.add(RR.crowd(awayRows, { gap: .62, empty: .1, fans: RR.fans([K1[0], K1[1]]), uni: crowd.userData.uni }));
    // flags waving in both ends, and a banner hung off the home end's upper tier
    const fp = []; [[rows, 46, [[K0[0], K0[1], K0[0]], [K0[1], K0[0], K0[1]], [K0[0], "#ffffff", K0[0]]]], [awayRows, 14, [[K1[0], K1[1], K1[0]], [K1[1], K1[0], K1[1]]]]].forEach(([rs, n, sets]) => { const pts = []; for (let i = 0; i < n && rs.length; i++) { const r = rs[(Math.random() * rs.length) | 0], t = Math.random(); pts.push([r.x0 + (r.x1 - r.x0) * t, r.y, r.z0 + (r.z1 - r.z0) * t, r.face]); } if (pts.length && RR.flags) { const f = RR.flags(pts, sets); scene.add(f); fp.push(f); } });
    { const bc = document.createElement("canvas"); bc.width = 1024; bc.height = 96; const c = bc.getContext("2d"); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? K0[1] : K0[0]; c.fillRect(i * 128, 0, 128, 96); } c.fillStyle = "rgba(0,0,0,.25)"; c.fillRect(0, 0, 1024, 96); c.fillStyle = "#fff"; c.font = "900 italic 62px -apple-system,Helvetica,Arial"; c.textAlign = "center"; c.fillText(String(S.T[0].n).toUpperCase().slice(0, 26), 512, 70);
      const bt = new THREE.CanvasTexture(bc); bt.colorSpace = THREE.SRGBColorSpace; const bn = new THREE.Mesh(new THREE.PlaneGeometry(40, 3.75), std({ map: bt, roughness: .9, side: THREE.DoubleSide })); const d0 = PL / 2 + 11 + 22 * .82 + 2.7; bn.position.set(-d0, 11.4, 0); bn.rotation.y = Math.PI / 2; scene.add(bn); }
    // dugouts
    [-12, 12].forEach(x => { const d = new THREE.Group(); d.position.set(x, 0, PW / 2 + 6.5); scene.add(d); const base = new THREE.Mesh(new THREE.BoxGeometry(9, .5, 2.4), concM); base.position.y = .25; d.add(base); const cover = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 9, 16, 1, true, 0, Math.PI), new THREE.MeshPhysicalMaterial({ color: 0xbfd4e6, transparent: true, opacity: .35, roughness: .05, side: THREE.DoubleSide })); cover.rotation.z = Math.PI / 2; cover.position.y = .9; d.add(cover); });
    // goals: round posts, a real net
    const postM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .25, clearcoat: .6 }), nets = [];
    const netC = document.createElement("canvas"); netC.width = netC.height = 64; { const c = netC.getContext("2d"); c.strokeStyle = "rgba(245,245,245,.95)"; c.lineWidth = 3; for (let i = 0; i <= 64; i += 16) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 64); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(64, i); c.stroke(); } }
    const netT = new THREE.CanvasTexture(netC); netT.wrapS = netT.wrapT = THREE.RepeatWrapping;
    [-1, 1].forEach(s => {
      const gx = s * PL / 2, g = new THREE.Group(); scene.add(g);
      [-GW / 2, GW / 2].forEach(z => { const post = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, GH, 16), postM); post.position.set(gx, GH / 2, z); post.castShadow = true; g.add(post); });
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, GW + .12, 16), postM); bar.rotation.x = Math.PI / 2; bar.position.set(gx, GH, 0); bar.castShadow = true; g.add(bar);
      const pivot = new THREE.Group(); pivot.position.x = gx; g.add(pivot);
      const D = 2.2, mk = (w, h, tx, ty) => { const t = netT.clone(); t.needsUpdate = true; t.repeat.set(tx, ty); return new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: .3, side: THREE.DoubleSide, roughness: .8 }); };
      const back = new THREE.Mesh(new THREE.PlaneGeometry(GW, GH * .85), mk(GW, GH, GW / .16, GH / .16)); back.position.set(s * D, GH * .42, 0); back.rotation.y = Math.PI / 2; pivot.add(back);
      const top = new THREE.Mesh(new THREE.PlaneGeometry(D, GW), mk(D, GW, D / .16, GW / .16)); top.position.set(s * D / 2, GH - .15, 0); top.rotation.set(-Math.PI / 2, 0, -s * .09); pivot.add(top);
      [-1, 1].forEach(zz => { const sd = new THREE.Mesh(new THREE.PlaneGeometry(D, GH), mk(D, GH, D / .16, GH / .16)); sd.position.set(s * D / 2, GH / 2, zz * GW / 2); pivot.add(sd); });
      nets.push({ pivot, s });
    });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, c]) => { const f = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, 1.5, 6), std({ color: 0xfafafa })); f.position.set(a * PL / 2, .75, c * PW / 2); scene.add(f); const fl = new THREE.Mesh(new THREE.PlaneGeometry(.45, .3), std({ color: 0xfacc15, side: THREE.DoubleSide })); fl.position.set(a * PL / 2 + .22, 1.35, c * PW / 2); scene.add(fl); });
    // floodlight banks on masts at the corners
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, c]) => { const t = new THREE.Group(); t.position.set(a * (PL / 2 + 30), 0, c * (PW / 2 + 30)); scene.add(t); const mast = new THREE.Mesh(new THREE.CylinderGeometry(.6, .9, 48, 10), roofM); mast.position.y = 24; t.add(mast); const head = new THREE.Mesh(new THREE.BoxGeometry(9, 5, .8), new THREE.MeshBasicMaterial({ color: night ? 0xfffbea : 0xcfd6df, toneMapped: !night })); head.position.y = 49; t.add(head); head.lookAt(0, 0, 0); });
    // players and ball
    const players = S.everyone.map(p => { const T = S.T[p.t], kit = p.gk ? { shirt: T.gk, shorts: "#111827", socks: T.gk, gk: true } : { shirt: T.kit[0], shorts: T.kit[1], socks: T.kit[0] }; const P_ = RR.player(p, kit); scene.add(P_.root); return P_; });
    // the referee and two assistants (black, or yellow if a team's in dark colours); the assistants carry flags
    const dark = c => { const v = parseInt(String(c || "#888").slice(1), 16); return ((v >> 16) * .3 + (v >> 8 & 255) * .59 + (v & 255) * .11) < 70; }, refShirt = [S.T[0].kit[0], S.T[1].kit[0], S.T[0].gk, S.T[1].gk].some(dark) ? "#facc15" : "#111827";
    const refs = [["ref", MID - 10, PW / 2 + 8], ["ar1", MID + 20, -1.3], ["ar2", MID - 20, PW + 1.3]].map(([id, x, y]) => {
      const P_ = RR.player({ id, short: "", num: "" }, { shirt: refShirt, shorts: "#111827", socks: "#111827" }); if (!P_) return null; scene.add(P_.root);
      if (id !== "ref") { const hand = P_.body.getObjectByName("mixamorigRightHand"); if (hand) { const f = new THREE.Group(), st = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 55, 6), std({ color: 0x222222 })); st.position.y = 22; f.add(st); const fl = new THREE.Mesh(new THREE.PlaneGeometry(30, 22), new THREE.MeshStandardMaterial({ color: 0xfacc15, side: THREE.DoubleSide, roughness: .8 })); fl.position.set(0, 42, 15); f.add(fl); f.rotation.x = Math.PI / 2; hand.add(f); } }
      return { P: P_, id, x, y, h: 0, vx: 0, vy: 0 };
    }).filter(Boolean);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(.13, 24, 16), std({ map: RR.ballTex(), roughness: .35 })); ball.castShadow = true;
    const bshadow = new THREE.Mesh(new THREE.CircleGeometry(.18, 16), new THREE.MeshBasicMaterial({ map: RR.blobTex(), transparent: true, depthWrite: false, opacity: .6 })); bshadow.rotation.x = -Math.PI / 2; scene.add(ball, bshadow);
    const ring = new THREE.Mesh(new THREE.RingGeometry(.55, .72, 32), new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: .9, toneMapped: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = .03; scene.add(ring);
    const camera = new THREE.PerspectiveCamera(30, 1, .5, 1200);
    return { real: true, P, renderer: P.renderer, scene, camera, meshes: players, players, refs, ball, bshadow, ring, nets, crowds: [], crowd, flags: fp, adTs, cam: { x: 0, z: 0 }, posePlayer: posePlayerReal, extra: extraReal };
  }
  function posePlayerReal(V, i, p, fr, dt) {
    const P_ = V.players[i];
    let x = p.x, y = p.y, h = p.h, st = p.off ? 1 : p.slide > 0 ? 2 : 0, s = hyp(p.vx, p.vy);
    if (fr) { x = fr[i * 5]; y = fr[i * 5 + 1]; h = fr[i * 5 + 2]; st = fr[i * 5 + 4]; const pf = S.rp.f[Math.max(0, Math.floor(S.rp.t * 30) - 1)]; s = pf ? hyp(x - pf[i * 5], y - pf[i * 5 + 1]) * 30 : 0; dt *= .5; }
    P_.root.visible = st !== 1; if (st === 1) return;
    P_.root.position.set(x - MID, 0, y - PW / 2); P_.root.rotation.y = Math.PI / 2 - h;
    GP.Real.animate(P_, st === 2 ? 0 : s, dt);
    const b = P_.bones, body = P_.body;
    body.rotation.set(0, 0, 0); body.position.y = 0;
    if (!fr) {
      const RP = GP.Real.pose;
      body.rotation.z = U.clamp(p.lean || 0, -1, 1) * .2; body.rotation.x = U.clamp(p.fwd || 0, -1, 1) * .1 + Math.min(.1, s * .011);
      // look at the ball
      if (b.head && st !== 2) { let dh = Math.atan2(S.ball.y - y, S.ball.x - x) - h; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI; b.head.rotation.y += U.clamp(-dh, -1.1, 1.1) * .55; }
      // dribble touches
      const tt = S.time - (p.touchT || -9); if (tt < .22 && b.rLeg && !(p.anim && S.time - p.anim.t0 < p.anim.d)) { const k = Math.sin(tt / .22 * Math.PI); b.rLeg.rotation.x -= k * .45; }
      // one-off actions: kicks, headers, tackles, falls
      const A = p.anim; if (A && S.time - A.t0 < A.d && RP) RP(P_, A.n, (S.time - A.t0) / A.d, A.amp || 1);
      if (st === 2 && RP) RP(P_, "slide", .5, 1);
      if (S.set === "throw" && S.ball.owner === p && RP) RP(P_, "throw", .5, 1);
      if (p.gk && RP) {
        const bl = S.ball, toward = !bl.owner && Math.sign(bl.vx) === -dir(p.t) && Math.abs(bl.x - p.x) < 32 && hyp(bl.vx, bl.vy) > 6;
        if (p.dive > 0) { const side = Math.sign(p.vy || 1) * (p.t === 0 ? 1 : -1), k = Math.min(1, p.dive); body.rotation.z = side * 1.3 * k; body.position.y = .55 * k; RP(P_, "gkDive", .5, k); p.dive -= dt * 1.6; }
        else if (bl.owner === p && !(S.phase === "set" && S.set === "gk")) RP(P_, "gkHold", .5, 1);
        else if (toward || (S.shot && S.shot.t !== p.t && !bl.owner)) RP(P_, "gkSet", .5, 1);
        else if (Math.abs(bl.x - p.x) < 30) RP(P_, "gkSet", .5, .45);
      }
      if (p.cele && RP) { const sp = hyp(p.vx, p.vy); RP(P_, ["plane", "knee", "fist", "sky"][p.celeK || 0] === "knee" && sp > 2 ? "plane" : ["plane", "knee", "fist", "sky"][p.celeK || 0], .5, 1); if ((p.celeK || 0) === 2) body.position.y += Math.abs(Math.sin(S.time * 7)) * .35; }
      else if (S.phase === "goal" && S.scorer && p.t === S.scorer.t && RP) RP(P_, "armsUp", .5, .75);
    }
  }
  // the officials: the ref stays near play on a diagonal, the assistants run the line with the second-last defender
  function officials(V, dt) {
    const b = S.ball, L0 = S.line || [MID, MID];
    (V.refs || []).forEach(r => {
      let tx, ty;
      if (r.id === "ref") { tx = b.x + (b.x < MID ? 10 : -10) * .7; ty = b.y + (b.y < PW / 2 ? 11 : -11); tx = U.clamp(tx, 4, PL - 4); ty = U.clamp(ty, 3, PW - 3); }
      else { const t = [0, 1].find(t => dir(t) === (r.id === "ar1" ? 1 : -1)), lx = L0[t] * dir(t); tx = r.id === "ar1" ? U.clamp(lx, MID, PL) : U.clamp(lx, 0, MID); ty = r.id === "ar1" ? -1.3 : PW + 1.3; }
      const dx = tx - r.x, dy = ty - r.y, Lr = hyp(dx, dy), want = Math.min(7, Lr * 1.4), vx = Lr > .05 ? dx / Lr * want : 0, vy = Lr > .05 ? dy / Lr * want : 0;
      const k = Math.min(1, dt * 3); r.vx += (vx - r.vx) * k; r.vy += (vy - r.vy) * k; r.x += r.vx * dt; r.y += r.vy * dt;
      const sp = hyp(r.vx, r.vy), face = r.id === "ref" ? Math.atan2(b.y - r.y, b.x - r.x) : (r.id === "ar1" ? Math.PI / 2 : -Math.PI / 2);
      let dh = face - r.h; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI; r.h += dh * Math.min(1, dt * 5);
      r.P.root.position.set(r.x - MID, 0, r.y - PW / 2); r.P.root.rotation.y = Math.PI / 2 - r.h; GP.Real.animate(r.P, sp, dt);
    });
  }
  function extraReal(V, dt) {
    if (S.phase !== "replay") officials(V, dt);
    V.crowd.userData.uni.uT.value = S.time; V.crowd.userData.uni.uAmp.value = S.phase === "goal" || S.phase === "replay" ? .32 : S.shot ? .1 : .03;
    V.adTs.forEach(t => { t.offset.x = (t.offset.x + dt * .04) % 1; });
    (V.flags || []).forEach(f => { if (f.userData.uni) f.userData.uni.uT.value = S.time; });
    V.P.fx.uniforms.uBlur.value = 0;
  }

  function draw2D(cv) {
    const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
    if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
    const ctx = cv.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const s = Math.min(W / (PL + 8), H / (PW + 8)), ox = (W - PL * s) / 2, oy = (H - PW * s) / 2;
    ctx.fillStyle = "#4f9a3e"; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 18; i++) { ctx.fillStyle = i % 2 ? "#5cb85c" : "#52ad52"; ctx.fillRect(ox + i * PL * s / 18, oy, PL * s / 18 + 1, PW * s); }
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.strokeRect(ox, oy, PL * s, PW * s); ctx.beginPath(); ctx.moveTo(ox + MID * s, oy); ctx.lineTo(ox + MID * s, oy + PW * s); ctx.stroke();
    ctx.beginPath(); ctx.arc(ox + MID * s, oy + PW / 2 * s, 9.15 * s, 0, 7); ctx.stroke();
    [0, PL].forEach(x => { ctx.strokeRect(ox + (x ? PL - 16.5 : 0) * s, oy + (PW / 2 - 20.16) * s, 16.5 * s, 40.32 * s); ctx.fillStyle = "#fff"; ctx.fillRect(ox + (x ? PL : -1.5) * s, oy + (PW / 2 - GW / 2) * s, 1.5 * s, GW * s); });
    S.all.forEach(p => { ctx.beginPath(); ctx.arc(ox + p.x * s, oy + p.y * s, Math.max(5, s * .9), 0, 7); ctx.fillStyle = p.gk ? S.T[p.t].gk : S.T[p.t].kit[0]; ctx.fill(); ctx.lineWidth = p === S.ctrl ? 3 : 1.2; ctx.strokeStyle = p === S.ctrl ? "#facc15" : "rgba(0,0,0,.5)"; ctx.stroke(); });
    const b = S.ball; ctx.beginPath(); ctx.arc(ox + b.x * s, oy + b.y * s, Math.max(3, s * .4) + b.z * .8, 0, 7); ctx.fillStyle = "#fff"; ctx.fill(); ctx.strokeStyle = "#111"; ctx.lineWidth = 1; ctx.stroke();
  }
  function radar(cv) {
    const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
    if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
    const ctx = cv.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const sx = (W - 12) / PL, sy = (H - 12) / PW, X = x => 6 + x * sx, Y = y => 6 + y * sy;
    ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 1; ctx.strokeRect(X(0), Y(0), PL * sx, PW * sy); ctx.beginPath(); ctx.moveTo(X(MID), Y(0)); ctx.lineTo(X(MID), Y(PW)); ctx.stroke();
    S.all.forEach(p => { ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), p === S.ctrl ? 4.2 : 3, 0, 7); ctx.fillStyle = S.T[p.t].kit[0]; ctx.fill(); ctx.lineWidth = p === S.ctrl ? 2 : 1; ctx.strokeStyle = p === S.ctrl ? "#facc15" : "rgba(0,0,0,.6)"; ctx.stroke(); });
    ctx.beginPath(); ctx.arc(X(S.ball.x), Y(S.ball.y), 2.6, 0, 7); ctx.fillStyle = "#fff"; ctx.fill();
  }

  // ---------- sound ----------
  // crowd sound, all made from filtered noise: a murmur that rises as attacks build, a roar for goals, an "ooh" for near misses,
  // whistles at the other lot's fouls, and chants (clap clap, clap-clap-clap) when it's calm
  const VOLM = () => (GP.vol ? GP.vol("match") : 1); // Settings › volume
  window.addEventListener("gp:volume", () => { if (S && S.au && !S.muted) S.au.out.gain.value = .5 * VOLM(); });
  function audioOn() {
    if (S.au || S.muted) return;
    try {
      const ac = new (window.AudioContext || window.webkitAudioContext)(), out = ac.createGain(); out.gain.value = .5 * VOLM(); out.connect(ac.destination);
      const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const band = (f, q, g0, rate) => { const src = ac.createBufferSource(); src.buffer = buf; src.loop = true; src.playbackRate.value = rate || 1; const bp = ac.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = f; bp.Q.value = q; const g = ac.createGain(); g.gain.value = g0; src.connect(bp); bp.connect(g); g.connect(out); src.start(); return { g, bp }; };
      const bed = band(650, .6, .05), bed2 = band(320, .8, .03, .93), roar = band(950, .45, 0, 1.07), chant = band(480, 3, 0, .97), clap = band(2200, .9, 0, 1.13), whis = band(3300, 6, 0);
      S.au = { ac, out, cg: bed.g, bed, bed2, roar, chant, clap, whis, buf, nextChant: 10, lvlT: 0 };
    } catch (e) { S.au = null; }
  }
  const swell = (g, peak, up, hold, down, t) => { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(peak, t + up); g.gain.setValueAtTime(peak, t + up + hold); g.gain.linearRampToValueAtTime(0, t + up + hold + down); };
  function sfx(kind, k) {
    const A = S && S.au; if (!A || S.muted) return; const ac = A.ac, t = ac.currentTime;
    if (kind === "kick") { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(50, t + .12); g.gain.setValueAtTime(.35 * (k || .5), t); g.gain.exponentialRampToValueAtTime(.001, t + .14); o.connect(g); g.connect(A.out); o.start(t); o.stop(t + .15); }
    if (kind === "whistle") { for (let i = 0; i < (k || 1); i++) { const o = ac.createOscillator(), g = ac.createGain(), s = t + i * .35; o.frequency.value = 2900; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(.12, s + .02); g.gain.setValueAtTime(.12, s + (i === k - 1 ? .5 : .2)); g.gain.linearRampToValueAtTime(0, s + (i === k - 1 ? .55 : .25)); o.connect(g); g.connect(A.out); o.start(s); o.stop(s + .6); } }
    if (kind === "crowd") { swell(A.roar.g, .12 + .22 * k, .25, .6 + 1.6 * k, 2 + 2 * k, t); A.roar.bp.frequency.setValueAtTime(950, t); swell(A.clap.g, .05 * k, .4, 1.5 * k, 2, t); }
    if (kind === "ooh") { A.roar.bp.frequency.cancelScheduledValues(t); A.roar.bp.frequency.setValueAtTime(820, t); A.roar.bp.frequency.linearRampToValueAtTime(380, t + 1.1); swell(A.roar.g, .2 * (k || 1), .18, .35, .9, t); setTimeout(() => { if (S && S.au === A) A.roar.bp.frequency.setValueAtTime(950, A.ac.currentTime); }, 1600); }
    if (kind === "jeer") { for (let i = 0; i < 5; i++) { const s0 = t + i * .28 + Math.random() * .1; A.whis.g.gain.setValueAtTime(0, s0); A.whis.g.gain.linearRampToValueAtTime(.05, s0 + .05); A.whis.g.gain.linearRampToValueAtTime(0, s0 + .24); } }
    if (kind === "chant") { // two slow claps then three quick, three times, over a sung hum
      const beats = [0, .5, 1, 1.25, 1.5]; for (let r = 0; r < 3; r++) beats.forEach(b => { const s0 = t + r * 2 + b; A.clap.g.gain.setValueAtTime(0, s0); A.clap.g.gain.linearRampToValueAtTime(.09, s0 + .02); A.clap.g.gain.exponentialRampToValueAtTime(.001, s0 + .14); });
      swell(A.chant.g, .07, 1, 4.2, 1.2, t); A.chant.bp.frequency.setValueAtTime(420, t); for (let r = 0; r < 6; r++) A.chant.bp.frequency.linearRampToValueAtTime(r % 2 ? 420 : 560, t + .6 + r);
    }
  }
  // the murmur follows the play: louder as the ball gets near a goal (the home end louder still)
  function crowdLevel(dt) {
    const A = S.au; if (!A || S.muted) return; A.lvlT -= dt; if (A.lvlT > 0) return; A.lvlT = .3;
    const b = S.ball, att = b.owner ? b.owner.t : S.poss, gx = goalX(att || 0), near = U.clamp(1 - Math.abs(b.x - gx) / 45, 0, 1), home = att === 0 ? 1 : .6;
    const lvl = S.phase === "play" || S.phase === "set" ? .045 + near * near * .09 * home : .04, t = A.ac.currentTime;
    A.bed.g.gain.setTargetAtTime(lvl, t, .6); A.bed2.g.gain.setTargetAtTime(lvl * .6, t, .8);
    if (S.phase === "play" && S.time > A.nextChant) { A.nextChant = S.time + 22 + Math.random() * 18; if (near < .5) sfx("chant"); }
  }

  // ---------- HUD ----------
  const gameMin = () => S.playT / (S.mins * 60) * 90, dispMin = () => S.half === 1 ? gameMin() : gameMin() - S.add[0];
  const $ = id => document.getElementById(id);
  function centre(html) { const el = $("pmCenter"); if (el) { el.innerHTML = html; el.style.display = html ? "flex" : "none"; } }
  function banner(txt) { const el = $("pmBanner"); if (el) { el.textContent = txt; el.className = "pm-banner" + (txt ? " show" : ""); } }
  function toast(txt, cls, secs) { S.flash = { txt, cls: cls || "", until: S.time + (secs || 2) }; }
  function comm(txt) { S.cap = { txt, until: S.time + 3.2 }; }
  function hud() {
    if (!$("pmClock")) return;
    // the clock: 45:00 / 90:00 stop and the added time shows beside them
    const dm = dispMin(), base = S.half === 1 ? 45 : 90, over = dm >= base && S.phase !== "ft" && S.phase !== "ht", mm = Math.min(dm, base);
    { const ck = $("pmClock"), cv = S.phase === "ft" ? "FT" : S.phase === "ht" ? "HT" : String(Math.floor(mm)).padStart(2, "0") + ":" + String(Math.floor((mm % 1) * 60)).padStart(2, "0"); if (ck.textContent !== cv) ck.textContent = cv; }
    const ad = $("pmAdd"), addN = S.add[S.half - 1], showAdd = S.phase !== "ft" && S.phase !== "ht" && dm >= base - 1;
    if (ad) { const txt = showAdd ? `+${addN}` : ""; if (ad.dataset.t !== txt) { ad.dataset.t = txt; ad.textContent = txt; ad.className = "add" + (txt ? " show" : ""); if (txt && !S.boardShown) { S.boardShown = S.half; l3(`<div class="brd"><small>ADDED TIME</small><b>${addN}</b><small>minutes</small></div>`, 3.5, "board"); } } }
    if (over && ad) ad.title = "";
    const sc = S.score[0] + "-" + S.score[1], se = $("pmScore");
    if (se.dataset.s !== sc) { se.dataset.s = sc; se.innerHTML = `<span>${S.score[0]}</span><em></em><span>${S.score[1]}</span>`; se.classList.remove("bump"); void se.offsetWidth; if (sc !== "0-0") se.classList.add("bump"); }
    $("pmRed0").innerHTML = "<i></i>".repeat(S.stats.rc[0]); $("pmRed1").innerHTML = "<i></i>".repeat(S.stats.rc[1]);
    const c = S.ctrl, b = S.ball;
    { const wh = $("pmWho"), wv = c ? `<span class="num">${c.num}</span>${U.esc(c.n)} <span style="opacity:.7">${c.pos} · ${Math.round(c.o)}</span>${S.phase === "kick" && S.setTeam === S.mine ? ` · <b>${S.inp === "pad" ? "A" : S.touch ? "Pass" : "Space"}</b> to kick off` : S.phase === "set" && S.setTeam === S.mine && b.owner === c ? S.set === "pen" ? " · aim, then hold shoot" : " · pass, cross or shoot" : ""}` : ""; if (wh._h !== wv) { wh._h = wv; wh.innerHTML = wv; } } // v47: write only on change
    const t = $("pmToast"), tc = S.flash ? "pt-toast show " + S.flash.cls : "pt-toast"; if (S.flash && t.textContent !== S.flash.txt) t.textContent = S.flash.txt; if (t.className !== tc) t.className = tc;
    const cp = $("pmCap"); if (S.cap && S.cap.until > S.time) { if (cp.dataset.t !== S.cap.txt) { cp.innerHTML = `<b>🎙</b> ${U.esc(S.cap.txt)}`; cp.dataset.t = S.cap.txt; } if (cp.className !== "pm-cap show") cp.className = "pm-cap show"; } else if (cp.className !== "pm-cap") cp.className = "pm-cap";
    const l = $("pmL3"); if (l && S.l3 && S.time > S.l3.until) { l.className = "pm-l3"; S.l3 = null; }
    legend(); radar($("pmRadar"));
  }
  // a broadcast-style caption in the lower third (goals, red cards, added time)
  function l3(html, secs, cls) { const el = $("pmL3"); if (!el) return; el.innerHTML = html; el.className = "pm-l3 show " + (cls || ""); S.l3 = { until: S.time + (secs || 4) }; }
  // the button guide in the corner changes with the situation and the device
  const LEG = {
    key: { att: [["Space", "Pass · hold for power"], ["L", "Through ball"], ["I", "Cross · lob"], ["K", "Shoot · hold"], ["O", "Finesse"], ["U", "Chip"], ["F", "Skill"], ["Shift", "Sprint"]], def: [["Space", "Tackle"], ["K", "Slide"], ["E", "Jockey"], ["Q", "Switch"], ["Shift", "Sprint"]] },
    pad: { att: [["A", "Pass"], ["Y", "Through"], ["X", "Cross"], ["B", "Shoot"], ["RB", "Finesse"], ["LB", "+ B chip"], ["R3", "Skill"], ["RT", "Sprint"]], def: [["A", "Tackle"], ["B", "Slide"], ["LT", "Jockey"], ["LB", "Switch"], ["RT", "Sprint"]] } };
  function legend() {
    const el = $("pmLegend"); if (!el) return;
    const mineHas = S.ball.owner && S.ball.owner.t === S.mine, mode = mineHas || (S.phase !== "play" && S.setTeam === S.mine) ? "att" : "def", inp = S.pad ? "pad" : "key";
    S.inp = inp; const key = S.touch ? "touch" + mode : inp + mode + S.phase + S.view;
    if (S.touch) { if (S.tmode !== mode) { S.tmode = mode; const pb = document.querySelector('#pmTouch [data-t="pass"]'), sb = document.querySelector('#pmTouch [data-t="shoot"]'); if (pb) pb.textContent = mode === "att" ? "Pass" : "Tackle"; if (sb) sb.textContent = mode === "att" ? "Shoot" : "Slide"; } el.style.display = "none"; return; }
    if (el.dataset.k === key) return; el.dataset.k = key;
    el.style.display = S.phase === "ready" || S.phase === "ft" ? "none" : "";
    el.innerHTML = LEG[inp][mode].map(([k, t]) => `<div><kbd class="${inp === "pad" ? "pad p" + k : ""}">${k}</kbd><span>${t}</span></div>`).join("") + `<div class="dim"><kbd>C</kbd><span>${CAMN[S.view]}</span></div>`;
  }
  // phones and tablets: a thumbstick on the left, FC-style buttons on the right
  function touchControls() {
    const el = $("pmTouch"); if (!el) return; S.touch = true; el.style.display = "block"; const wr = el.closest(".pm"); if (wr) wr.classList.add("touchon");
    const stick = el.querySelector(".tj"), knob = stick.querySelector("i"); let sid = null, ox = 0, oy = 0;
    stick.addEventListener("pointerdown", e => { e.preventDefault(); audioOn(); sid = e.pointerId; stick.setPointerCapture(sid); const r = stick.getBoundingClientRect(); ox = r.left + r.width / 2; oy = r.top + r.height / 2; move(e); });
    const move = e => { if (e.pointerId !== sid) return; const R0 = 46, dx = e.clientX - ox, dy = e.clientY - oy, L = Math.hypot(dx, dy), k = L > R0 ? R0 / L : 1; knob.style.transform = `translate(${dx * k}px,${dy * k}px)`; S.tj = L < 8 ? null : [dx / Math.max(L, R0), dy / Math.max(L, R0)]; };
    stick.addEventListener("pointermove", move);
    const up = e => { if (e.pointerId !== sid) return; sid = null; S.tj = null; knob.style.transform = ""; };
    stick.addEventListener("pointerup", up); stick.addEventListener("pointercancel", up);
    el.querySelectorAll("[data-t]").forEach(bn => {
      const a = bn.dataset.t;
      bn.addEventListener("pointerdown", e => { e.preventDefault(); audioOn(); bn.classList.add("on"); if (a === "sprint") keys.sprint = true; else press(S.phase === "ready" || S.phase === "walkout" ? "start" : a); });
      const off = e => { if (!bn.classList.contains("on")) return; bn.classList.remove("on"); if (a === "sprint") keys.sprint = false; else release(a); };
      bn.addEventListener("pointerup", off); bn.addEventListener("pointercancel", off); bn.addEventListener("pointerleave", off);
    });
  }

  // ---------- input (keyboard and controller share these actions) ----------
  function press(a) {
    if (!S) return;
    if (a === "start") { if (S.phase === "ready" || S.phase === "walkout") begin(); else if (S.phase === "replay") endReplay(); return; }
    if (a === "pause") { if (S.phase !== "ready") { S.paused = !S.paused; banner(S.paused ? "Paused" : ""); if (S.paused) subPanel(); else centre(""); } return; }
    if (a === "cam") { const order = ["pro", "tv", "goal"]; S.view = order[(order.indexOf(S.view) + 1) % 3]; try { GP.settings().fbCam = S.view; GP.saveSettings(); } catch (e) { } syncBar(); toast(CAMN[S.view], "", 1.2); return; }
    if (S.phase === "replay" && (a === "pass" || a === "shoot")) { endReplay(); return; }
    if (S.paused || S.phase === "ft" || S.phase === "goal" || S.phase === "ht" || S.phase === "ready" || S.phase === "replay") return;
    const c = S.ctrl, b = S.ball, has = c && b.owner === c;
    if (a === "pass") {
      if (has && S.set === "pen") { penShot(c, (S.u[1] || 0) * 2.8, .65); return; }
      if (has) { S.pc = 0; S.pk = "pass"; }
      else if (b.owner && b.owner.t !== S.mine && c && hyp(b.owner.x - c.x, b.owner.y - c.y) < 2.3) { c.vx += Math.cos(c.h) * 3; c.vy += Math.sin(c.h) * 3; tackle(c, b.owner, true); }
    }
    if ((a === "through" || a === "lob") && has && S.set !== "pen") { S.pc = 0; S.pk = a; }
    if (a === "shoot" || a === "finesse" || a === "chip") {
      if (has || (!b.owner && c && hyp(b.x - c.x, b.y - c.y) < 1.6)) { if (S.phase === "play" || (S.phase === "set" && (S.set === "fk" || S.set === "pen"))) { S.charge = 0; S.finesse = a === "finesse"; S.chip = a === "chip" || (a === "shoot" && !!S.padLB && S.set !== "pen"); } }
      else if (a === "shoot" && b.owner && b.owner.t !== S.mine && c && hyp(b.owner.x - c.x, b.owner.y - c.y) < 4.5 && c.slide <= 0 && c.tkCd <= 0) { // slide tackle
        c.h = Math.atan2(b.owner.y - c.y, b.owner.x - c.x); c.slide = .7; c.vx = Math.cos(c.h) * 9; c.vy = Math.sin(c.h) * 9;
      }
    }
    if (a === "switch") { if (!(b.owner && b.owner.t === S.mine)) switchCtrl(S.ctrl); }
    if (a === "skill" && has && S.phase === "play" && !(S.skillCd > S.time)) {
      S.skillCd = S.time + 1.2;
      const [o, od] = nearestTo(S.teams[1 - S.mine], c.x, c.y);
      if (o && od < 3.5 && Math.random() < .4 + (c.o - o.o) * .02) { o.stun = .8; S.burst = S.time + .8; toast("Step-over!", "good", 1.2); comm(`Lovely skill from ${c.short}!`); }
      else if (o && od < 2 && Math.random() < .3) { const bl = S.ball; bl.owner = null; bl.vx = Math.cos(c.h) * 3; bl.vy = Math.sin(c.h) * 3; c.cd = .5; toast("Lost it on the skill", "bad", 1.2); }
      else { S.burst = S.time + .5; toast("Step-over", "", 1); }
    }
  }
  function release(a) {
    if (S && (a === "pass" || a === "through" || a === "lob") && S.pc != null && S.pk === a) {
      const pw = S.pc, c = S.ctrl, b = S.ball; S.pc = null;
      if (c && b.owner === c && !S.paused) passDir(c, S.u[0], S.u[1], a === "through", a === "lob", pw);
      return;
    }
    if (!S || (a !== "shoot" && a !== "finesse" && a !== "chip") || S.charge == null) return;
    const c = S.ctrl, b = S.ball, pw = Math.max(.15, S.charge), fin = S.finesse, ch = S.chip; S.charge = null; S.chip = false;
    if (!c || S.paused) return;
    const aim = S.u[1], aimY = aim * 2.8 + U.gauss() * .4;
    if (b.owner === c) {
      if (S.set === "pen") return penShot(c, aimY, pw);
      if (S.phase === "set" && S.set !== "fk") return;
      if (ch) chipShot(c, aimY, pw); else shoot(c, aimY, pw, fin);
    } else if (!b.owner && hyp(b.x - c.x, b.y - c.y) < 1.6 && b.z < 1.8 && c.cd <= 0) { give(c); shoot(c, aimY, pw, fin); toast("Volley!"); }
  }
  const KEYACT = { Space: "pass", KeyJ: "pass", KeyK: "shoot", KeyU: "chip", KeyO: "finesse", KeyL: "through", KeyI: "lob", KeyQ: "switch", Tab: "switch", KeyF: "skill", KeyP: "pause", KeyC: "cam" };
  document.addEventListener("keydown", e => {
    if (!S) return;
    const k = KEY[e.code]; if (k) { keys[k] = true; e.preventDefault(); }
    if (e.repeat) return;
    if ((S.phase === "ready" || S.phase === "walkout") && (e.code === "Space" || e.code === "Enter")) { e.preventDefault(); press("start"); return; }
    if (e.code === "KeyM") { S.muted = !S.muted; if (S.au) S.au.out.gain.value = S.muted ? 0 : .5 * VOLM(); return; }
    if (KEYACT[e.code]) { e.preventDefault(); press(KEYACT[e.code]); }
  });
  document.addEventListener("keyup", e => {
    if (!S) return; const k = KEY[e.code]; if (k) { keys[k] = false; e.preventDefault(); }
    if (KEYACT[e.code]) release(KEYACT[e.code]);
  });
  // focus lost (alt-tab, another tab): the key-up never arrives, so let go of every key; hidden tab: pause + silence
  const releaseKeys = () => { Object.keys(keys).forEach(k => keys[k] = false); if (S) { S.tj = null; S.charge = null; } };
  window.addEventListener("blur", releaseKeys);
  document.addEventListener("visibilitychange", () => {
    if (!S) return;
    if (document.hidden) {
      releaseKeys();
      if (!S.paused && !["ready", "ft", "replay"].includes(S.phase)) press("pause");
      if (S.au && S.au.ac.state === "running") S.au.ac.suspend().catch(() => {});
    } else if (S.au && S.au.ac.state === "suspended") S.au.ac.resume().catch(() => {});
  });
  // controller, FC layout on an Xbox pad: A pass/tackle, B shoot/slide, X cross, Y through, LB switch, RB finesse, RT sprint, LT jockey, R3 skill, Menu pause, View camera
  const PADMAP = { 0: "pass", 1: "shoot", 2: "lob", 3: "through", 4: "switch", 5: "finesse", 11: "skill", 9: "pause", 8: "cam" };
  function pollPad() {
    const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null; if (!gp) { S.pad = null; return; }
    const dz = v => Math.abs(v) < .15 ? 0 : v;
    S.padLB = !!(gp.buttons[4] && gp.buttons[4].pressed); S.pad = { x: dz(gp.axes[0] || 0), y: dz(gp.axes[1] || 0), sprint: !!(gp.buttons[7] && gp.buttons[7].value > .3), jockey: !!(gp.buttons[6] && gp.buttons[6].value > .3) };
    Object.entries(PADMAP).forEach(([i, a]) => { const on = !!(gp.buttons[i] && gp.buttons[i].pressed); if (on && !padPrev[i]) { audioOn(); press(S.phase === "ready" && a === "pass" ? "start" : a); } if (!on && padPrev[i]) release(a); padPrev[i] = on; });
  }
  const CAMN = { pro: "Player cam", tv: "Broadcast cam", goal: "End-to-end cam" };
  function syncBar() { const el = document.querySelector('[data-a="pm:view"]'); if (el) el.textContent = `C · ${CAMN[S.view]}`; }

  // ---------- the match ----------
  // opts: {home:{n, kit:[shirt, shorts], gk, players:[{id, n, pos, px, py, o}]}, away:{…}, mine: 0|1, diff, mins, comp, night, onDone(res)}
  function match(opts) {
    stop();
    S = { opts, T: [opts.home, opts.away], mine: opts.mine, D: DIFF[opts.diff] || DIFF.normal, mins: opts.mins || 6, half: 1, time: 0, playT: 0, setT: 0, phase: "ready", score: [0, 0], goals: [], night: !!opts.night,
      stats: { sh: [0, 0], ot: [0, 0], xg: [0, 0], pos: [0, 0], pas: [0, 0], pasOk: [0, 0], tk: [0, 0], tkw: [0, 0], fo: [0, 0], yc: [0, 0], rc: [0, 0], off: [0, 0], cor: [0, 0] },
      cards: {}, cardLog: [], rec: [], line: [MID, MID], add: [1 + (Math.random() * 3 | 0), 2 + (Math.random() * 4 | 0)],
      ball: { x: MID, y: PW / 2, z: 0, vx: 0, vy: 0, vz: 0, owner: null, spin: 0, cv: 0 }, view: (["pro", "tv", "goal"].includes(GP.settings().fbCam) ? GP.settings().fbCam : "pro"), dbg: { give: 0, turn: 0, tk: 0, tkw: 0 }, idle: 0, u: [0, 0], charge: null };
    S.teams = [mkTeam(0, opts.home), mkTeam(1, opts.away)]; S.all = S.teams[0].concat(S.teams[1]); S.everyone = S.all.slice();
    // v50 challenges: a match can start from a given score and minute (e.g. 0-1 down with 20 minutes left)
    if (opts.startScore) S.score = opts.startScore.slice(0, 2);
    if (opts.startMin) { const m0 = U.clamp(opts.startMin, 1, 88); if (m0 >= 45) { S.half = 2; S.playT = (m0 + S.add[0]) / 90 * S.mins * 60; } else S.playT = m0 / 90 * S.mins * 60; S.startMin = m0; }
    S.all.forEach(p => p.fit = 1 - (opts.startMin ? Math.min(.15, opts.startMin / 90 * .15) : 0)); S.subs = [0, 0]; S.subLog = []; S.subQ = []; S.offIds = new Set(); S.subPick = null;
    S.bench = [opts.home, opts.away].map((T, t) => { const used = new Set(S.teams[t].map(p => p.num)); let n = 12; return (T.bench || []).filter(b => b && b.id && !S.teams[t].some(p => p.id === b.id)).slice(0, 9).map(b => { while (used.has(n)) n++; used.add(n); return { id: b.id, n: b.n, pos: b.pos || "CM", o: b.o || 65, num: n }; }); });
    place(0); S.phase = "ready";
    const md = GP.modal(`<div class="pt-wrap pm">
        <canvas id="pm3" class="pt-layer"></canvas><canvas id="pm2" class="pt-layer"></canvas>
        <div class="pm-sb th-${theme(opts)}"><div class="lg">${U.esc(lgShort(opts))}</div><div class="t"><i style="background:${opts.home.kit[0]}"></i><b>${U.esc(abbr(opts.home.n))}</b><u id="pmRed0"></u></div><div class="sc" id="pmScore"><span>0</span><em></em><span>0</span></div><div class="t a"><u id="pmRed1"></u><b>${U.esc(abbr(opts.away.n))}</b><i style="background:${opts.away.kit[0]}"></i></div><div class="clk" id="pmClock">00:00</div><div class="add" id="pmAdd"></div></div>
        <div class="pm-l3" id="pmL3"></div>
        <div class="pm-legend" id="pmLegend"></div>
        <div class="pm-touch" id="pmTouch"><div class="tj"><i></i></div><div class="tb"><button data-t="switch" class="sm">Switch</button><button data-t="sprint" class="sm">Sprint</button><button data-t="lob" class="md">Cross</button><button data-t="through" class="md">Through</button><button data-t="pass" class="big">Pass</button><button data-t="shoot" class="big sh">Shoot</button></div></div>
        <div class="pm-replay" id="pmReplay">REPLAY</div>
        <div class="pm-tag" id="pmTag"><b></b><div class="st"><i></i></div><div class="pw"><i></i></div></div>
        <div class="pt-toast" id="pmToast"></div>
        <div class="pm-cap" id="pmCap"></div>
        <div class="pm-who" id="pmWho"></div>
        <canvas class="pm-radar" id="pmRadar"></canvas>
        <div class="pm-banner" id="pmBanner"></div>
        <div class="pt-center" id="pmCenter"></div>
        <div class="pt-bar"><button data-a="pm:view">C · Camera</button><button data-a="pm:pause">P · Pause</button><button data-a="pm:quit">${U.esc(opts.leaveLabel || "Leave · sim the rest")}</button></div>
      </div>`, "game");
    md.dataset.lock = "1";
    // v48: formation graphic: both XIs on one pitch in their kit colours (home attacks right)
    const lumH = h => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || "")); if (!m) return 0; const n = parseInt(m[1], 16); return ((n >> 16) * .299 + ((n >> 8) & 255) * .587 + (n & 255) * .114) / 255; };
    const formSvg = () => { const W = 112, H = 190, dot = (p, t) => { const k = S.T[t].kit, X = t === 0 ? p.px / 100 * W : W - p.px / 100 * W, Y = t === 0 ? H - (100 - p.py) / 100 * H / 2 : (100 - p.py) / 100 * H / 2;
        return `<g><circle cx="${X.toFixed(1)}" cy="${Y.toFixed(1)}" r="6.2" fill="${k[0]}" stroke="${k[1] || "#fff"}" stroke-width="1.3"/><text x="${X.toFixed(1)}" y="${(Y + 2.6).toFixed(1)}" text-anchor="middle" font-size="7" font-weight="700" fill="${lumH(k[0]) > .55 ? "#111" : "#fff"}">${p.num}</text></g>`; };
      if (!S.teams.every(T => T.every(p => p.px != null && p.py != null))) return "";
      const ln = 'stroke="rgba(255,255,255,.7)" fill="none"';
      return `<svg class="pm-form" viewBox="-4 -4 ${W + 8} ${H + 8}" role="img" aria-label="Formations"><rect x="0" y="0" width="${W}" height="${H}" rx="4" fill="#1f6b35" ${ln.replace('fill="none"', "")} stroke-width="1.2"/><line x1="0" y1="${H / 2}" x2="${W}" y2="${H / 2}" ${ln}/><circle cx="${W / 2}" cy="${H / 2}" r="14" ${ln}/><rect x="${W / 2 - 26}" y="0" width="52" height="28" ${ln}/><rect x="${W / 2 - 26}" y="${H - 28}" width="52" height="28" ${ln}/>${S.teams[0].map(p => dot(p, 0)).join("")}${S.teams[1].map(p => dot(p, 1)).join("")}</svg>`; };
    const xi = t => S.teams[t].slice().sort((p, q) => (p.gk ? -1 : q.gk ? 1 : 0) || p.num - q.num).map(p => `<div><b>${p.num}</b><span>${U.esc(p.n)}</span><em>${p.pos}</em></div>`).join("");
    const touch = (() => { try { return matchMedia("(pointer: coarse)").matches; } catch (e) { return false; } })();
    centre(`<div class="pm-intro th-${theme(opts)}"><div class="hd"><span>${U.esc(opts.comp || "Match")}</span><span>${S.night ? "Under the lights" : "Matchday"} · ${S.mins} min · ${(GP.DIFF[opts.diff] || GP.DIFF.normal).n}</span></div>
      <div class="teams"><div class="col"><div class="nm" style="--k:${opts.home.kit[0]}">${U.esc(opts.home.n)}${S.mine === 0 ? " <small>YOU</small>" : ""}</div>${S.mine !== 0 ? `<div class="sty">${styleOf(0).n} · ${idOf(0).n}</div>` : ""}${xi(0)}</div><div class="vs">${formSvg() || "V"}</div><div class="col"><div class="nm" style="--k:${opts.away.kit[0]}">${U.esc(opts.away.n)}${S.mine === 1 ? " <small>YOU</small>" : ""}</div>${S.mine !== 1 ? `<div class="sty">${styleOf(1).n} · ${idOf(1).n}</div>` : ""}${xi(1)}</div></div>
      ${touch ? `<div class="keys">Left thumb: move · right side: pass, shoot, cross, through, sprint and switch. Hold Pass or Shoot for more power.</div>` : `<div class="keys"><span><kbd>WASD</kbd> move</span><span><kbd>Space</kbd> pass · tackle (hold = harder)</span><span><kbd>K</kbd> shoot · slide</span><span><kbd>L</kbd> through</span><span><kbd>I</kbd> cross</span><span><kbd>Shift</kbd> sprint</span><span><kbd>C</kbd> camera</span><span>🎮 controller works</span></div>`}
      <button class="pt-go" data-a="pm:begin">${touch ? "Tap to kick off" : "Press Space to kick off"}</button></div>`);
    S.beginLabel = touch ? "Tap to kick off" : "Press Space to kick off";
    if (touch) touchControls();
    let last = performance.now();
    const loop = now => {
      if (!S) return; const cv = $("pm2"); if (!cv) { stop(); return; }
      let dt = Math.min(.05, (now - last) / 1000); last = now;
      pollPad();
      while (dt > 0) { const h = Math.min(dt, 1 / 90); dt -= h; update(h); }
      if (!S.V2d && !S.V) {
        const real = GP.Real && GP.Real.on();
        if (real && !GP.Real.playerReady() && !S.noReal) { if (!S.waitGLB) { S.waitGLB = true; S.waitT0 = now; GP.Real.loadPlayer().then(g => { if (S && !g) S.noReal = true; }); } if (now - S.waitT0 > 25000) S.noReal = true; /* too slow: use the simpler players rather than wait forever */ }
        else { const c3 = $("pm3"); S.V = (real && !S.noReal && build3DReal(c3)) || build3D(c3); if (!S.V) S.V2d = true; }
      }
      { const bt = document.querySelector('[data-a="pm:begin"]'); if (bt) { const busy = loadingPlayers(); if (bt.disabled !== busy) { bt.disabled = busy; bt.textContent = busy ? "Loading players…" : S.beginLabel; } } }
      if (S.V) { render3D(S.V, cv.clientWidth, cv.clientHeight); cv.getContext("2d").clearRect(0, 0, cv.width, cv.height); } else if (!S.waitGLB || S.noReal) draw2D(cv);
      hud(); raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }
  // broadcast themes by league (colours only: no league marks)
  function theme(o) { const l = String(o.lg || ""); return o.cup === "cont" ? "eu" : /^ENG/.test(l) ? "en" : /^ESP/.test(l) ? "es" : /^ITA/.test(l) ? "it" : /^GER/.test(l) ? "de" : /^FRA/.test(l) ? "fr" : "df"; }
  const lgShort = o => String(o.comp || "").toUpperCase().slice(0, 22);
  const abbr = n => n.replace(/^(FC|AFC|AC|AS|SS|SSC|RC|RCD|CF|SL|SC|VfB|VfL|TSG|1\.)\s+/i, "").slice(0, 3).toUpperCase();
  function txtOn(hex) { const v = parseInt((hex || "#000").slice(1), 16), r = v >> 16, g = v >> 8 & 255, b = v & 255; return r * .3 + g * .59 + b * .11 > 150 ? "#0b1220" : "#fff"; }
  const loadingPlayers = () => !!(S && S.waitGLB && !S.noReal && GP.Real && !GP.Real.playerReady());
  // v50 walk-out: the two teams walk out side by side towards the main-stand camera, camera flashes in the stands, then
  // the usual kick-off. About 5 s; Space / tap skips it. Off with reduced motion, in the 2D view and with Settings › Walk-out off.
  function begin() {
    if (!S) return; if (S.phase === "walkout") { endWalkout(); return; } if (S.phase !== "ready") return;
    if (loadingPlayers()) { toast("Loading the players…", "", 1.2); return; } /* the 3D players are still downloading */
    centre(""); audioOn();
    const wantWO = S.V && S.V.real && !S.opts.startMin && GP.settings().fbWalkout !== false && !(GP.reduceMotion && GP.reduceMotion());
    if (wantWO) { S.phase = "walkout"; S.woT = 0; S.all.forEach(p => { p.wx = p.x; p.wy = p.y; });
      [0, 1].forEach(t => S.teams[t].slice().sort((a, b) => (a.gk ? -1 : b.gk ? 1 : a.num - b.num)).forEach((p, i) => { p.x = MID - 11 + i * 2.2; p.y = PW / 2 - 7 + t * 2.2; p.vx = 0; p.vy = .95; p.h = Math.PI / 2; }));
      const w = document.querySelector(".pm-wrap") || document.getElementById("pm3") && document.getElementById("pm3").parentElement;
      if (w && !document.getElementById("pmFlash")) { const f = document.createElement("div"); f.id = "pmFlash"; f.className = "pm-flash"; w.appendChild(f); S.flashI = setInterval(() => { if (!S || S.phase !== "walkout") return; for (let k = 0; k < 2; k++) { const d = document.createElement("i"); d.style.left = (Math.random() * 100).toFixed(1) + "%"; d.style.top = (6 + Math.random() * 34).toFixed(1) + "%"; f.appendChild(d); setTimeout(() => d.remove(), 300); } }, 140); }
      sfx("crowd", 1); return; }
    sfx("whistle", 1); S.phase = "kick"; S.setT = 0;
  }
  function endWalkout() {
    if (!S || S.phase !== "walkout") return; clearInterval(S.flashI); const f = document.getElementById("pmFlash"); if (f) f.remove();
    S.all.forEach(p => { if (p.wx != null) { p.x = p.wx; p.y = p.wy; } p.vx = p.vy = 0; p.h = dir(p.t) > 0 ? 0 : Math.PI; });
    sfx("whistle", 1); S.phase = "kick"; S.setT = 0;
  }
  function stop() { cancelAnimationFrame(raf); Object.keys(keys).forEach(k => keys[k] = false); if (S) { if (S.au) try { S.au.ac.close(); } catch (e) {} if (S.V) try { S.V.renderer.dispose(); } catch (e) {} } }
  function result(quit) {
    const tot = S.stats.pos[0] + S.stats.pos[1] || 1;
    return { hg: S.score[0], ag: S.score[1], scorers: S.goals.map(g => ({ side: g.side, p: g.p, a: g.a, m: g.m })), minute: Math.min(90, Math.floor(dispMin())), quit: !!quit,
      cards: S.cardLog.slice(), subs: (S.subLog || []).slice(), stats: { sh: S.stats.sh.slice(), ot: S.stats.ot.slice(), xg: S.stats.xg.slice(), pos: [S.stats.pos[0] / tot * 90, S.stats.pos[1] / tot * 90] } };
  }
  function finish(quit) { if (!S) return; const res = result(quit), o = S.opts; stop(); S = null; GP.close(); o.onDone && o.onDone(res); }
  GP.on("pm:begin", () => press("start"));
  GP.on("pm:done", () => finish(false));
  GP.on("pm:quit", () => finish(true));
  // v50 subs panel (pause menu): pick a player on the pitch, then one from the bench
  function subPanel() {
    if (!S || !S.paused) return; const t = S.mine, left = SUBS_MAX - S.subs[t] - S.subQ.filter(q => q.t === t).length, queued = new Set(S.subQ.filter(q => q.t === t).map(q => q.out));
    const fitBar = p => `<i class="fit"><b style="width:${Math.round((p.fit == null ? 1 : p.fit) * 100)}%;background:${(p.fit || 1) < .7 ? "#ef4444" : (p.fit || 1) < .82 ? "#f59e0b" : "#22c55e"}"></b></i>`;
    const on = S.teams[t].slice().sort((a, b) => (a.fit || 1) - (b.fit || 1)).map(p => `<button class="sp ${S.subPick === p ? "on" : ""} ${queued.has(p) ? "q" : ""}" data-a="pm:subout" data-i="${S.everyone.indexOf(p)}"><b>${p.num}</b><span>${U.esc(p.short || p.n)}</span><em>${p.pos}</em>${fitBar(p)}</button>`).join("");
    const bn = S.bench[t].map((b, i) => `<button class="sp" data-a="pm:subin" data-i="${i}" ${!S.subPick || left <= 0 ? "disabled" : ""}><b>${b.num}</b><span>${U.esc(b.n.split(" ").slice(-1)[0])}</span><em>${b.pos}</em><u>${Math.round(b.o)}</u></button>`).join("") || `<div class="muted">No substitutes on the bench</div>`;
    centre(`<div class="pm-subs"><div class="hd"><b>SUBSTITUTIONS</b><span>${left} left${S.subQ.some(q => q.t === t) ? " · made at the next break in play" : ""}</span></div><div class="cols"><div><div class="k">On the pitch · most tired first</div>${on}</div><div><div class="k">Bench</div>${bn}</div></div><button class="pt-go" data-a="pm:pause">Resume</button></div>`);
  }
  GP.on("pm:subout", el => { if (!S) return; const p = S.everyone[+el.dataset.i]; S.subPick = S.subPick === p ? null : p; subPanel(); });
  GP.on("pm:subin", el => { if (!S || !S.subPick) return; const b = S.bench[S.mine][+el.dataset.i], t = S.mine; if (!b || S.subs[t] + S.subQ.filter(q => q.t === t).length >= SUBS_MAX) return;
    S.subQ.push({ t, out: S.subPick, in: b }); S.bench[t] = S.bench[t].filter(x => x !== b); S.subQ[S.subQ.length - 1].in = b; S.subPick = null; subPanel(); });
  GP.on("pm:pause", () => press("pause"));
  GP.on("pm:view", () => press("cam"));
  GP.Play = { match, _test: { state: () => S, update: dt => S && update(dt), begin, press, release, penalty, setPiece, goal, keeper, basePos, tacShift, styleOf, idOf, IDS, doSub, subTick, speedOf } };
})();
