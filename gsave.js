// Formula Corsaro: "Sign in with Google" saves for the website version (GitHub Pages or any normal web host).
// Uses Firebase (Google's free login + database). It only switches on when firebase-config.js holds your project's
// config, and never inside the Mac app or on claude.ai (those have their own saving). Each player's careers,
// settings and profile are stored under their own Google account, so a private window, another computer or a
// cleared browser picks up where they left off after signing in again.
(() => {
  if (window.claude || (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.gp)) return;
  const CFG = window.GP_FIREBASE;
  if (!CFG || !CFG.apiKey || !CFG.projectId) return;
  const V = "10.12.2", CH = 700000; // characters per database document (Firestore allows 1 MB each)
  const C = GP.cloud = { on: false, status: "Loading sign-in…", last: 0, google: true, user: null };
  const stamp = () => { try { return +(localStorage.getItem("gp-cloud-at") || 0); } catch (e) { return 0; } };
  const setStamp = t => { try { localStorage.setItem("gp-cloud-at", String(t)); } catch (e) { } };
  const redraw = () => { try { if (!GP.cur) GP.renderHome(); } catch (e) { } };
  const say = (s) => { C.status = s; redraw(); };
  async function gzip(str) { if (!window.CompressionStream) return { z: 0, s: str }; const b = await new Response(new Blob([str]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer(); let bin = ""; const u = new Uint8Array(b); for (let i = 0; i < u.length; i += 32768) bin += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return { z: 1, s: btoa(bin) }; }
  async function gunzip(o) { if (!o.z) return o.s; const bin = atob(o.s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("gzip"))).text(); }
  const load = src => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => no(new Error("couldn't load " + src)); document.head.appendChild(s); });

  let auth, db, uid = null, busy = false, lastJson = "", timer = 0;
  // Safe uploads (v46): every upload writes its parts under a new generation name ("<gen>-0", "<gen>-1", ...), and
  // only then the header, which points at that generation and remembers the previous one. An upload that's cut off
  // half-way leaves the header (and the parts it points at) exactly as they were, so the cloud copy is never broken.
  // A restore that can't read the newest generation falls back to the previous one. Old saves written before v46
  // (parts named "0", "1", ...) still load. Clean-up only removes generations that are neither current nor previous
  // and are over 10 minutes old, so two browsers saving at the same moment can't delete each other's parts.
  const head = () => db.collection("saves").doc(uid), parts = () => db.collection("saves").doc(uid).collection("parts");
  const part = (g, k) => parts().doc(g ? `${g}-${k}` : String(k));
  async function readGen(G) { // G = {g?, n, z, size}
    const out = []; for (let k = 0; k < G.n; k++) { const p = await part(G.g, k).get(); if (!p.exists) throw new Error("missing part " + k); out.push(p.data().s); }
    const s = out.join(""); if (G.size != null && s.length !== G.size) throw new Error("save parts don't add up");
    return JSON.parse(await gunzip({ z: G.z, s }));
  }
  async function readCloud(H) {
    try { return await readGen(H); }
    catch (e) { if (H.prev && H.prev.n) { console.warn("[gsave] newest cloud save unreadable, using the previous one", e); return await readGen(H.prev); } throw e; }
  }

  async function pull(always) {
    const h = await head().get();
    if (h.exists) {
      const H = h.data();
      if (always || H.at > stamp() + 1000) { // (on sign-in we always merge: saves from both sides are kept)
        const o = await readCloud(H);
        GP.restoreData(o); setStamp(H.at); try { GP.setSettings(JSON.parse(localStorage.getItem("gp-settings") || "{}")); } catch (e) { }
        if (!always || H.at > stamp() + 1000) GP.toast("Loaded your saves");
      }
      return true;
    }
    return false;
  }
  async function push(force) {
    if (busy || !C.on || !uid) return; busy = true;
    try {
      const o = GP.backupData(); delete o.data["gp-cloud-at"]; const json = JSON.stringify(o.data);
      if (json !== lastJson || force) {
        const z = await gzip(JSON.stringify(o)), n = Math.ceil(z.s.length / CH) || 1, at = Date.now(), g = at.toString(36);
        const old = await head().get(), O = old.exists ? old.data() : null;
        for (let k = 0; k < n; k++) await part(g, k).set({ s: z.s.slice(k * CH, (k + 1) * CH) });
        const prev = O && O.n ? { g: O.g || null, n: O.n, z: O.z, size: O.size != null ? O.size : null, at: O.at } : null;
        await head().set({ at, n, z: z.z, size: z.s.length, g, prev, name: (C.user && C.user.name) || "" }); // the switch-over: one write
        setStamp(at); lastJson = json; C.last = at; C.status = "Saved to your Google account";
        tidy(g, prev && prev.g).catch(e => console.warn("[gsave] tidy", e));
      }
    } catch (e) { C.status = "Save failed, will retry"; console.warn("[gsave]", e); }
    busy = false;
  }
  C.push = push;
  async function tidy(g, keepG) {
    const now = Date.now(), snap = await parts().get();
    for (const d of snap.docs) {
      const m = /^([0-9a-z]+)-\d+$/.exec(d.id); if (!m) continue; // pre-v46 parts ("0", "1"...) are left for older versions of the game
      if (m[1] === g || m[1] === keepG) continue;
      if (now - parseInt(m[1], 36) < 10 * 60 * 1000) continue; // maybe another browser's upload in progress
      await d.ref.delete();
    }
  }

  C.signIn = async () => {
    if (!auth) return;
    const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" });
    try { await auth.signInWithPopup(p); }
    catch (e) {
      if (e && (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment")) { try { await auth.signInWithRedirect(p); return; } catch (e2) { e = e2; } }
      if (e && (e.code === "auth/popup-closed-by-user" || e.code === "auth/cancelled-popup-request")) return;
      GP.toast(e && e.code === "auth/unauthorized-domain" ? "Sign-in isn't set up for this web address yet" : "Couldn't sign in");
      console.warn("[gsave]", e);
    }
  };
  C.signOut = async () => { await push(true); clearInterval(timer); C.on = false; uid = null; await auth.signOut(); GP.toast("Signed out. Progress on this browser stays until it's closed or cleared"); };

  GP.on("gp:gin", () => C.signIn());
  GP.on("gp:gout", () => C.signOut());

  (async () => {
    try {
      await load(`https://www.gstatic.com/firebasejs/${V}/firebase-app-compat.js`);
      await Promise.all([load(`https://www.gstatic.com/firebasejs/${V}/firebase-auth-compat.js`), load(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore-compat.js`)]);
      firebase.initializeApp(CFG); auth = firebase.auth(); db = firebase.firestore();
      GP.fb = { db, auth, signIn: () => C.signIn(), owner: () => { const u = auth.currentUser, O = [].concat(window.GP_OWNER || []).map(x => String(x).toLowerCase()); return !!(u && u.email && O.includes(u.email.toLowerCase())); } };
    } catch (e) { say("Sign-in couldn't load (check your internet)"); return; }
    say("Sign in to keep your progress");
    auth.getRedirectResult().catch(() => { });
    auth.onAuthStateChanged(async u => {
      if (!u) { uid = null; C.user = null; C.on = false; say("Sign in to keep your progress"); return; }
      uid = u.uid; C.user = { name: u.displayName || u.email || "Player", email: u.email || "" };
      say("Loading your save…");
      try {
        await pull(true);
        C.on = true; C.status = "Saved to your Google account";
        await push(true); // the merged set (this browser's saves plus your account's) becomes the online save
        redraw();
      } catch (e) { console.warn("[gsave]", e); say("Couldn't reach your save, try again"); return; }
      clearInterval(timer); timer = setInterval(push, 30000);
    });
    document.addEventListener("visibilitychange", () => { if (document.hidden) push(); });
    window.addEventListener("pagehide", () => push());
  })();
})();
