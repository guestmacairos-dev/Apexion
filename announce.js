// Formula Corsaro: announcements. The game's owner (GP_OWNER in firebase-config.js) can post a message that every
// player sees: a bar across the top of the screen (it never interrupts a race) and a note on the home screen.
// Anyone can read the current announcement; only the owner's Google account can write it (the database rules enforce that).
(() => {
  const U = GP.U, esc = U.esc, KINDS = { news: ["📣", "News"], update: ["🆕", "New update"], event: ["🏁", "Event"], urgent: ["⚠️", "Important"] };
  const A = GP.Announce = { cur: null, isOwner: () => !!(GP.fb && GP.fb.owner && GP.fb.owner()) };
  const seen = () => { try { return localStorage.getItem("gp-ann-seen") || ""; } catch (e) { return ""; } };
  const markSeen = id => { try { localStorage.setItem("gp-ann-seen", id); } catch (e) { } };
  const homeAgain = () => { try { if (!GP.cur && document.querySelector(".home2") && !document.getElementById("modal")) GP.renderHome(); } catch (e) { } };

  // the bar across the top
  function bar() {
    let el = document.getElementById("annBar"); const a = A.cur;
    const racing = ["ptw", "pmw"].some(id => { const w = document.getElementById(id); return w && w.getClientRects().length; }) || [...document.querySelectorAll(".pm")].some(w => w.getClientRects().length);
    if (!a || !a.on || a.id === seen() || racing) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement("div"); el.id = "annBar"; document.body.appendChild(el); }
    const k = KINDS[a.kind] || KINDS.news;
    el.className = "ann-bar k-" + (a.kind || "news");
    el.innerHTML = `<span class="ann-ic">${k[0]}</span><div class="ann-tx"><b>${esc(a.title || k[1])}</b>${a.text ? `<span>${esc(a.text)}</span>` : ""}</div><button class="btn sm" data-a="an:ok">Got it</button>`;
  }
  GP.on("an:ok", () => { if (A.cur) markSeen(A.cur.id); bar(); });
  // the note on the home screen (stays until the owner takes it down)
  A.home = () => { const a = A.cur; if (!a || !a.on) return ""; const k = KINDS[a.kind] || KINDS.news; return `<div class="ann-home k-${a.kind || "news"}"><span>${k[0]}</span><div><b>${esc(a.title || k[1])}</b>${a.text ? `<p>${esc(a.text)}</p>` : ""}</div></div>`; };

  // the owner's editor
  function editor() {
    if (!A.isOwner()) { GP.toast("Only the game's owner can post announcements"); return; }
    const a = A.cur && A.cur.on ? A.cur : null;
    GP.modal(`<div class="hs-modal ann-ed"><h2>📣 Announcement</h2><p class="dim" style="margin-top:-6px">Everyone playing sees this in a bar at the top of the screen (it waits politely during races), and on the home screen until you take it down.</p>
      <div class="lbl">Type</div><div class="row wrap" id="annKind">${Object.entries(KINDS).map(([k, v]) => `<button class="btn sm ${(a ? a.kind : "news") === k ? "pri" : ""}" data-a="an:kind" data-k="${k}">${v[0]} ${v[1]}</button>`).join("")}</div>
      <div class="lbl" style="margin-top:10px">Headline</div><input id="annT" maxlength="80" placeholder="e.g. v39 is out: Kick-off mode!" value="${a ? esc(a.title || "") : ""}" style="width:100%">
      <div class="lbl" style="margin-top:10px">Message <span class="dim">(optional)</span></div><textarea id="annX" maxlength="400" rows="4" placeholder="What do you want everyone to know?" style="width:100%">${a ? esc(a.text || "") : ""}</textarea>
      <div class="dim" id="annMsg" style="font-size:12.5px;margin-top:6px">${a ? `Live now: “${esc(a.title || "")}”` : "Nothing is up at the moment."}</div>
      <div class="row" style="justify-content:flex-end;gap:8px;margin-top:14px">${a ? `<button class="btn" data-a="an:down">Take it down</button>` : ""}<button class="btn ghost" data-a="gp:close">Cancel</button><button class="btn pri" data-a="an:post">Post to everyone</button></div></div>`);
    A.kind = a ? a.kind : "news";
  }
  GP.on("an:new", editor);
  GP.on("an:kind", el => { A.kind = el.dataset.k; document.querySelectorAll("#annKind .btn").forEach(b => b.classList.toggle("pri", b.dataset.k === A.kind)); });
  const doc = () => GP.fb.db.collection("announce").doc("current");
  GP.on("an:post", async () => {
    const t = (document.getElementById("annT").value || "").trim().slice(0, 80), x = (document.getElementById("annX").value || "").trim().slice(0, 400), m = document.getElementById("annMsg");
    if (!t) { m.innerHTML = `<span class="bad">Give it a headline.</span>`; return; }
    try { await doc().set({ id: "a" + Date.now().toString(36), title: t, text: x, kind: A.kind || "news", on: true, at: firebase.firestore.FieldValue.serverTimestamp() }); GP.close(); GP.toast("Announcement posted"); }
    catch (e) { m.innerHTML = `<span class="bad">The database said no (${esc(e.code || "error")}). Add the "announce" block to your Firestore rules.</span>`; }
  });
  GP.on("an:down", async () => { try { await doc().set({ on: false, id: "off" + Date.now().toString(36), at: firebase.firestore.FieldValue.serverTimestamp() }); GP.close(); GP.toast("Announcement taken down"); } catch (e) { GP.toast("Couldn't take it down: " + (e.code || "error")); } });

  // wait for Firebase (gsave.js), then follow the announcement live
  (function wait(k) {
    if (!GP.fb) { if (k < 120) setTimeout(() => wait(k + 1), 500); return; }
    GP.fb.db.collection("announce").doc("current").onSnapshot(s => { A.cur = s.exists ? s.data() : null; bar(); homeAgain(); }, e => console.warn("[announce]", e.code || e));
    GP.fb.auth.onAuthStateChanged(() => homeAgain());
    setInterval(bar, 4000); // shows up again once a race or match is over
  })(0);
})();
