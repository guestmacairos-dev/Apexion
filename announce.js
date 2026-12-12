// Formula Corsaro: announcements. The game's owner (GP_OWNER in firebase-config.js) can post a message that every
// player sees as a pop-up on the menu, like What's new (never over a race or a match).
// Anyone can read the current announcement; only the owner's Google account can write it (the database rules enforce that).
(() => {
  const U = GP.U, esc = U.esc, KINDS = { news: ["📣", "News"], update: ["🆕", "New update"], event: ["🏁", "Event"], urgent: ["⚠️", "Important"] };
  const A = GP.Announce = { cur: null, isOwner: () => !!(GP.fb && GP.fb.owner && GP.fb.owner()) };
  const seen = () => { try { return localStorage.getItem("gp-ann-seen") || ""; } catch (e) { return ""; } };
  const markSeen = id => { try { localStorage.setItem("gp-ann-seen", id); } catch (e) { } };
  const homeAgain = () => { try { if (!GP.cur && document.querySelector(".home2") && !document.getElementById("modal")) GP.renderHome(); } catch (e) { } };

  // a pop-up like "What's new": once per announcement, only on the menus (never over a race or a match, never on top
  // of another window). "📣 Announcement" in Settings shows it again while it's up.
  const racing = () => ["ptw", "pmw"].some(id => { const w = document.getElementById(id); return w && w.getClientRects().length; }) || [...document.querySelectorAll(".pm")].some(w => w.getClientRects().length);
  function card(a) {
    const k = KINDS[a.kind] || KINDS.news;
    return `<div class="wn ann-pop k-${a.kind || "news"}"><div class="wn-h"><span class="wn-tag ann-tag">${k[0]} ${k[1].toUpperCase()}</span><h2>${esc(a.title || k[1])}</h2></div>
      ${a.text ? `<div class="ann-body">${esc(a.text)}</div>` : ""}
      <div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn pri" data-a="an:ok">Got it</button></div></div>`;
  }
  function pop() {
    const a = A.cur; if (!a || !a.on || a.id === seen()) return;
    if (!document.querySelector(".home2") || document.getElementById("modal") || racing() || GP.cur) return;
    const st = GP.settings && GP.settings(); if (st && (!st.introSeen || st.seenVer !== GP.VERSION)) return; // the tour / What's new go first
    GP.modal(card(a));
  }
  A.show = () => { if (A.cur && A.cur.on) GP.modal(card(A.cur)); else GP.toast("No announcement right now"); };
  GP.on("an:ok", () => { if (A.cur) markSeen(A.cur.id); GP.close(); });
  GP.on("an:show", () => A.show());
  A.home = () => ""; // nothing on the home screen itself any more
  const bar = pop;

  // the owner's editor
  function editor() {
    if (!A.isOwner()) { GP.toast("Only the game's owner can post announcements"); return; }
    const a = A.cur && A.cur.on ? A.cur : null;
    GP.modal(`<div class="hs-modal ann-ed"><h2>📣 Announcement</h2><p class="dim" style="margin-top:-6px">Everyone sees this as a pop-up on the menu (like What's new) the next time they're not in a race or a match. They can see it again in Settings › 📣 Announcement until you take it down.</p>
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
