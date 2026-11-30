/* Kumar Math HSC: student login (Google via Firebase), profile, progress sync and teacher dashboard.
   Turned on by filling in firebase-config.js. Uses the app's globals from index.html at run time:
   app, go, VIEWS, cur, stack, S, STORE, esc, bn, chStats, subjChapters, SUBJECTS, chName, chCode, paperName. */
(function(){
  const cfg = window.KM_FIREBASE_CONFIG;
  const enabled = !!(cfg && cfg.apiKey && cfg.projectId && window.firebase && firebase.initializeApp);
  const TEACHERS = (window.KM_TEACHER_EMAILS || []).map(e => String(e).trim().toLowerCase()).filter(Boolean)
    .filter(e => e.includes('@') && !/^your\./.test(e));
  const TEACHER_HASHES = (window.KM_TEACHER_HASHES || []).map(h => String(h).trim().toLowerCase()).filter(Boolean);
  let teacherOK = false;
  async function sha256Hex(s){
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  async function checkTeacher(){
    teacherOK = false;
    if(!user || !user.email || user.emailVerified === false) return;
    const em = user.email.trim().toLowerCase();
    if(TEACHERS.includes(em)){ teacherOK = true; return; }
    try{ teacherOK = TEACHER_HASHES.includes(await sha256Hex(em)); }catch(e){ teacherOK = false; }
  }
  const BASE_KEY = 'kumarmath-hsc-v1';
  let auth = null, db = null, user = null, profile = null, syncTimer = null, started = false, teacherRows = [], alertAfterSignOut = '';

  window.KM_ACCOUNT = { enabled, start, queueSync, flushSync };
  if(!enabled) return;

  firebase.initializeApp(cfg);
  auth = firebase.auth();
  db = firebase.firestore();
  db.enablePersistence({synchronizeTabs: true}).catch(() => {});   // works offline after the first login
  const TS = () => firebase.firestore.FieldValue.serverTimestamp();
  const isTeacher = () => !!(user && teacherOK);
  const ref = () => db.collection('students').doc(user.uid);
  const PKEY = () => 'km-profile:' + user.uid;
  const fresh = () => ({last:{}, done:{}, start:'', history:[]});
  const timeout = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);
  const toBnDigits = s => String(s).replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d));
  // Shared with exams.js (offline exam results, student portal, leaderboards)
  window.KM_ACCOUNT.api = { db, TS, timeout, isTeacher: () => isTeacher(), user: () => user, profile: () => profile };

  /* ---------- styles for the login screens (theme tokens from index.html) ---------- */
  const css = document.createElement('style');
  css.textContent = `
  .gbtn{display:inline-flex;align-items:center;gap:12px;background:#FFFFFF;color:#1F1F1F;border:1px solid #747775;font-weight:600;padding:10px 20px}
  .gbtn svg{width:20px;height:20px;flex:none}
  .hello{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
  .hello b{color:var(--navy);font-size:17px}
  .who{display:flex;align-items:center;gap:14px}
  .who .av{width:56px;height:56px;border-radius:50%;background:var(--soft);border:2px solid var(--accent-fill);display:grid;place-items:center;font-family:var(--font-display);font-weight:700;font-size:22px;color:var(--navy);flex:none}
  .who .nm{font-weight:700;color:var(--navy);font-size:18px;overflow-wrap:anywhere}
  .st{display:flex;flex-direction:column;gap:6px;text-align:left;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:12px 14px;width:100%}
  .st:hover{border-color:var(--navy)}
  .st .top{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}
  .st .top b{color:var(--navy);overflow-wrap:anywhere}
  .st .nums{display:flex;gap:16px;flex-wrap:wrap;font-size:13px;color:var(--muted);font-variant-numeric:tabular-nums}
  .st .nums b{color:var(--ink);font-size:15px}
  .pill.weak{background:var(--bad-bg);color:var(--bad)}
  .pill.good{background:var(--good-bg);color:var(--good)}
  .filters{display:flex;gap:10px;flex-wrap:wrap}
  .filters .field{flex:1 1 180px}
  .filters select{font:inherit;border:1px solid var(--line);border-radius:10px;padding:8px 12px;min-height:44px;background:var(--surface);color:var(--ink)}
  .chrow{display:grid;grid-template-columns:48px minmax(0,1fr) auto;gap:10px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line)}
  .chrow .code{font-family:var(--font-display);font-weight:700;color:var(--accent)}
  .chrow .sc{font-size:13px;color:var(--muted);white-space:nowrap;font-variant-numeric:tabular-nums}
  .danger{background:var(--bad-bg);color:var(--bad);border:1px solid var(--bad)}
  .login{background:var(--surface);border-radius:28px;overflow:hidden;box-shadow:var(--shadow);border:1px solid color-mix(in srgb,var(--line) 70%,transparent)}
  .login-top{position:relative;height:190px;background:var(--grad);display:grid;place-items:center;overflow:hidden}
  .login-top::before{content:"";position:absolute;width:260px;height:260px;border-radius:50%;background:rgba(255,255,255,.08);right:-70px;top:-90px}
  .login-top::after{content:"";position:absolute;width:180px;height:180px;border-radius:50%;background:rgba(255,255,255,.07);left:-60px;bottom:-80px}
  .login-mark{position:relative;z-index:1;display:flex;align-items:center;font:700 64px/1 'Space Grotesk',sans-serif;color:#fff;letter-spacing:-.04em}
  .login-mark svg{margin:0 -8px}
  .login-top span{position:absolute;z-index:1;width:46px;height:46px;border-radius:15px;display:grid;place-items:center;font-size:22px;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.25)}
  .lb1{left:8%;top:22px;transform:rotate(-8deg)}.lb2{right:9%;top:30px;transform:rotate(8deg)}.lb3{left:14%;bottom:20px;transform:rotate(6deg)}.lb4{right:15%;bottom:16px;transform:rotate(-6deg)}
  .login-body{display:flex;flex-direction:column;gap:14px;align-items:center;text-align:center;padding:26px 22px 30px}
  .login-feats{list-style:none;margin:4px 0;padding:0;display:flex;flex-direction:column;gap:8px;width:100%;max-width:320px;text-align:left}
  .login-feats li{display:flex;align-items:center;gap:12px;font-weight:600;font-size:14.5px;padding:8px 12px;border-radius:14px;background:var(--surface-2);border:1px solid var(--line)}
  .login-feats span{width:34px;height:34px;border-radius:11px;display:grid;place-items:center;background:var(--brand-soft);font-size:18px;flex:none}`;
  document.head.appendChild(css);

  const GOOGLE_G = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';

  /* ---------- start-up ---------- */
  function start(){
    if(started) return; started = true;
    installViews();
    document.getElementById('acctBtn').onclick = () => go('profile');
    app.innerHTML = '<section class="card empty"><div class="muted">' + tl(`Loading…`,`লোড হচ্ছে…`) + '</div></section>';
    auth.getRedirectResult().catch(e => { window.KM_LOGIN_ERROR = e && e.code; });
    auth.onAuthStateChanged(async u => {
      user = u;
      if(!u){ profile = null; setAcctBtn(); S = fresh(); STORE = BASE_KEY + ':signed-out'; stack = []; cur = null; go('login'); return; }
      switchStore(u.uid);
      await checkTeacher();
      profile = readCachedProfile();
      try{
        const snap = await timeout(ref().get(), 6000);
        if(snap){ profile = snap.exists ? snap.data() : null; cacheProfile(); mergeRemote(profile); }
      }catch(e){ /* offline: keep the cached profile */ }
      setAcctBtn();
      stack = []; cur = null;
      if(!profile || !profile.name) go('setup');
      else {
        go('home'); queueSync();
        // Share link https://…/kumar-math-hsc/#results opens the results portal straight after login
        if(location.hash === '#results' && window.KM_EXAMS) go('results');
      }
    });
    document.addEventListener('visibilitychange', () => {
      if(document.visibilityState === 'hidden') flushSync();
      else if(user) refreshFromCloud();
    });
  }

  /* ---------- per-student progress ---------- */
  function switchStore(uid){
    STORE = BASE_KEY + ':' + uid;
    let local = null;
    try{ local = JSON.parse(localStorage.getItem(STORE) || 'null'); }catch(e){}
    if(!local){   // first login on this phone: keep any progress made before login existed
      try{
        const legacy = JSON.parse(localStorage.getItem(BASE_KEY) || 'null');
        if(legacy && !localStorage.getItem(BASE_KEY + ':adopted')){ local = legacy; localStorage.setItem(BASE_KEY + ':adopted', uid); }
      }catch(e){}
    }
    S = Object.assign(fresh(), local || {});
  }
  function mergeRemote(doc){
    const rp = doc && doc.progress;
    if(rp && (rp.updatedAt || 0) > (S.updatedAt || 0)){
      S = Object.assign(fresh(), rp);
      try{ localStorage.setItem(STORE, JSON.stringify(S)); }catch(e){}
      return true;
    }
    return false;
  }
  function computeStats(){
    const ids = [...subjChapters('phy'), ...subjChapters('chem')];
    let tried = 0, right = 0, total = 0; const ch = {};
    ids.forEach(id => { const s = chStats(id); tried += s.tried; right += s.right; total += s.total; ch[id] = [s.right, s.tried, s.total]; });
    return {tried, right, total, ch, days: Object.keys(S.done || {}).length, start: S.start || '',
      exams: (S.history || []).slice(0, 10).map(h => ({t: h.t || 0, title: String(h.title || ''), right: h.right || 0, total: h.total || 0}))};
  }
  function queueSync(){
    if(!user || !profile) return;
    clearTimeout(syncTimer); syncTimer = setTimeout(flushSync, 2500);
  }
  function flushSync(){
    clearTimeout(syncTimer); syncTimer = null;
    if(!user || !profile) return;
    const progress = JSON.parse(JSON.stringify(S));
    ref().set({progress, stats: computeStats(), updatedAt: TS(), lastSeen: TS()},
      {mergeFields: ['progress', 'stats', 'updatedAt', 'lastSeen']}).catch(() => {});
    publishProgress();
  }
  // Summary every classmate can see on the "সবার অগ্রগতি" page (no phone or email).
  function publishProgress(){
    if(!user || !profile || !profile.name || isTeacher()) return;   // teachers aren't listed as students
    const s = computeStats();
    db.collection('progress').doc(user.uid).set({name: String(profile.name).slice(0, 80), batch: String(profile.batch || '').slice(0, 40),
      tried: s.tried, right: s.right, total: s.total, days: s.days, updatedAt: TS()}).catch(() => {});
  }
  async function refreshFromCloud(){
    if(!cur || cur.view === 'quiz') return;
    try{
      const snap = await timeout(ref().get(), 6000);
      if(snap && snap.exists){ profile = snap.data(); cacheProfile(); setAcctBtn();
        if(mergeRemote(profile) && cur) go(cur.view, cur.arg, false); }
    }catch(e){}
  }
  function readCachedProfile(){ try{ return JSON.parse(localStorage.getItem(PKEY()) || 'null'); }catch(e){ return null; } }
  function cacheProfile(){
    if(!profile) return;
    try{ localStorage.setItem(PKEY(), JSON.stringify({name: profile.name || '', batch: profile.batch || '', phone: profile.phone || '', email: profile.email || ''})); }catch(e){}
  }
  function setAcctBtn(){
    const b = document.getElementById('acctBtn'), i = document.getElementById('acctInit');
    b.hidden = !user;
    const n = (profile && profile.name) || (user && (user.displayName || user.email)) || '?';
    i.textContent = n.trim().charAt(0).toUpperCase() || '?';
  }

  /* ---------- sign in / out ---------- */
  const loginMsg = (t, err) => { const m = document.getElementById('loginMsg'); if(m){ m.textContent = t; m.classList.toggle('err', !!err); } };

  /* Google's own "Sign in with Google" button: signs in on this page, so it works even when the
     browser blocks Firebase's redirect hand-off between kumar-math-hsc.firebaseapp.com and github.io. */
  const GIS_ID = window.KM_GOOGLE_CLIENT_ID;
  let gisP = null, gisInit = false;
  function loadGIS(){
    if(gisP) return gisP;
    gisP = new Promise((ok, bad) => {
      if(window.google && google.accounts && google.accounts.id) return ok();
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
      s.onload = () => ok(); s.onerror = bad;
      document.head.appendChild(s);
    });
    gisP.catch(() => { gisP = null; });
    return gisP;
  }
  async function onGisCredential(resp){
    loginMsg('' + tl(`Signing in…`,`লগইন হচ্ছে…`) + '');
    try{ await auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(resp && resp.credential)); }
    catch(e){
      const c = e && e.code;
      loginMsg(c === 'auth/network-request-failed' ? '' + tl(`No internet connection. Turn it on and try again.`,`ইন্টারনেট সংযোগ নেই। সংযোগ চালু করে আবার চেষ্টা করো।`) + '' : '' + tl(`Sign-in failed. Please try again.`,`লগইন করা যায়নি। আবার চেষ্টা করো।`) + '', true);
    }
  }
  async function renderGis(){
    const box = document.getElementById('gisBtn');
    if(!box || !GIS_ID) return false;
    try{ await timeout(loadGIS(), 8000); }catch(e){ return false; }
    if(!(window.google && google.accounts && google.accounts.id)) return false;
    if(!gisInit){
      google.accounts.id.initialize({client_id: GIS_ID, callback: onGisCredential, auto_select: false,
        cancel_on_tap_outside: true, itp_support: true, ux_mode: 'popup'});
      gisInit = true;
    }
    if(!box.isConnected) return true;
    box.innerHTML = '';
    google.accounts.id.renderButton(box, {type: 'standard', theme: 'outline', size: 'large', text: 'signin_with',
      shape: 'pill', logo_alignment: 'left', locale: KM_LANG === 'bn' ? 'bn' : 'en', width: Math.min(320, Math.max(200, box.clientWidth || 300))});
    return true;
  }

  async function signIn(){
    const msg = (t) => loginMsg(t, !!t);
    const provider = new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({prompt: 'select_account'});
    msg('');
    try{ await auth.signInWithPopup(provider); }
    catch(e){
      const c = e && e.code;
      if(c === 'auth/popup-blocked' || c === 'auth/operation-not-supported-in-this-environment'){ try{ await auth.signInWithRedirect(provider); }catch(e2){ msg('' + tl(`Sign-in failed. Please try again.`,`লগইন করা যায়নি। আবার চেষ্টা করো।`) + ''); } }
      else if(c === 'auth/popup-closed-by-user' || c === 'auth/cancelled-popup-request') msg('');
      else if(c === 'auth/network-request-failed') msg('' + tl(`No internet connection. Turn it on and try again.`,`ইন্টারনেট সংযোগ নেই। সংযোগ চালু করে আবার চেষ্টা করো।`) + '');
      else if(c === 'auth/unauthorized-domain') msg('' + tl(`This web address is not in Firebase Authorized domains. Tell your teacher.`,`এই ওয়েব ঠিকানা Firebase-এর Authorized domains তালিকায় নেই। শিক্ষককে জানাও।`) + '');
      else msg('' + tl(`Sign-in failed. Please try again.`,`লগইন করা যায়নি। আবার চেষ্টা করো।`) + '');
    }
  }
  async function signOut(){
    flushSync();
    try{ await timeout(db.waitForPendingWrites(), 4000); }catch(e){}
    try{ if(window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect(); }catch(e){}
    await auth.signOut();
  }

  /* ---------- profile form ---------- */
  function profileFields(p){
    return `
      <div class="field"><label for="pName">${tl(`Your name *`,`তোমার নাম *`)}</label><input id="pName" maxlength="80" autocomplete="name" value="${esc(p.name || (user && user.displayName) || '')}"></div>
      <div class="field"><label for="pBatch">${tl(`Class / batch`,`ব্যাচ`)}</label><input id="pBatch" maxlength="40" placeholder="${tl(`e.g. HSC 2027, Class 8, morning batch`,`যেমন: HSC 2027, সকাল ৮টা`)}" value="${esc(p.batch || '')}"></div>
      <div class="field"><label for="pPhone">${tl(`Phone number (optional)`,`ফোন নম্বর (না দিলেও চলবে)`)}</label><input id="pPhone" type="tel" inputmode="tel" maxlength="20" autocomplete="tel" value="${esc(p.phone || '')}"></div>`;
  }
  async function saveProfile(btn, say){
    const name = document.getElementById('pName').value.trim().replace(/\s+/g, ' ');
    const batch = document.getElementById('pBatch').value.trim().replace(/\s+/g, ' ');
    const phone = toBnDigits(document.getElementById('pPhone').value.trim());
    if(!name){ say('' + tl(`Please write your name.`,`তোমার নাম লেখো।`) + '', true); return false; }
    if(phone && !/^[0-9+\- ]{6,20}$/.test(phone)){ say('' + tl(`Use only digits in the phone number.`,`ফোন নম্বরে শুধু সংখ্যা দাও।`) + '', true); return false; }
    btn.disabled = true; say('' + tl(`Saving…`,`সেভ হচ্ছে…`) + '');
    const data = {name, batch, phone, email: (user.email || '').toLowerCase(), updatedAt: TS(), lastSeen: TS()};
    if(!profile){ data.createdAt = TS(); data.progress = JSON.parse(JSON.stringify(S)); data.stats = computeStats(); }
    try{
      await timeout(ref().set(data, {merge: !!profile}), 5000);   // offline: saved on the phone, sent when online
      profile = Object.assign({}, profile || {}, {name, batch, phone, email: data.email});
      cacheProfile(); setAcctBtn(); publishProgress(); btn.disabled = false; say('' + tl(`Saved.`,`সেভ হয়েছে।`) + '');
      return true;
    }catch(e){
      btn.disabled = false; say('' + tl(`Could not save. Please try again.`,`সেভ করা যায়নি। আবার চেষ্টা করো।`) + '', true); return false;
    }
  }

  /* ---------- screens ---------- */
  function installViews(){
    const homeView = VIEWS.home;
    VIEWS.home = function(arg){
      homeView(arg);
      if(!user || !profile) return;
      const hi = document.createElement('section');
      hi.className = 'hello';
      hi.innerHTML = `<b>${tl(`Welcome, ${esc(profile.name)}`,`স্বাগতম, ${esc(profile.name)}`)}</b>`;
      app.prepend(hi);
      const t = document.getElementById('toDash'); if(t) t.onclick = () => go('teacher');
      if(window.KM_EXAMS) KM_EXAMS.homeCard(hi);
    };
    if(window.KM_EXAMS) KM_EXAMS.install(window.KM_ACCOUNT.api);

    VIEWS.login = function(){
      app.innerHTML = `
      <section class="login">
        <div class="login-top" aria-hidden="true">
          <span class="lb1">⚛️</span><span class="lb2">📐</span><span class="lb3">🧬</span><span class="lb4">💻</span>
          <div class="login-mark">K<svg viewBox="-10 -10 220 220" width="56" height="56"><use href="#kmGear" fill="#FF9A3D"/><circle cx="100" cy="100" r="54" fill="#3B35B8"/><text x="100" y="124" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-weight="700" font-size="88" fill="#fff">π</text></svg>M</div>
        </div>
        <div class="login-body">
        <div class="eyebrow">${tl(`Free learning for every student`,`সব শিক্ষার্থীর জন্য ফ্রি পড়াশোনা`)}</div>
        <h1>${tl(`Welcome to Kumar Math`,`Kumar Math-এ স্বাগতম`)}</h1>
        <p class="muted" style="margin:0;max-width:36ch">${tl(`Log in to keep your practice, exam results and routine saved on any phone or computer.`,`লগইন করলে তোমার অনুশীলন, পরীক্ষার ফলাফল আর রুটিন যেকোনো ফোন বা কম্পিউটারে সেভ থাকবে।`)}</p>
        <ul class="login-feats">
          <li><span>🤖</span>${tl(`Kumar AI tutor that talks`,`কথা বলা Kumar AI শিক্ষক`)}</li>
          <li><span>🎯</span>${tl(`AI quizzes for every subject`,`সব বিষয়ে AI কুইজ`)}</li>
          <li><span>📈</span>${tl(`Free graphing and science tools`,`ফ্রি গ্রাফ ও বিজ্ঞানের টুলস`)}</li>
        </ul>
        <div id="gisBtn" style="min-height:44px;width:100%;max-width:320px;display:flex;justify-content:center"></div>
        <button class="btn gbtn" id="gLogin" hidden>${GOOGLE_G}<span>${tl(`Continue with Google`,`Google দিয়ে লগইন করো`)}</span></button>
        <div class="msg" id="loginMsg" role="status"></div>
        <a class="msg" href="privacy.html" target="_blank" rel="noopener">${tl(`Privacy policy`,`প্রাইভেসি পলিসি`)}</a>
        </div>
      </section>`;
      document.getElementById('gLogin').onclick = signIn;
      renderGis().then(ok => { if(!ok){ const b = document.getElementById('gLogin'); if(b) b.hidden = false; } });
      if(alertAfterSignOut){ loginMsg(alertAfterSignOut); alertAfterSignOut = ''; }
      if(window.KM_LOGIN_ERROR === 'auth/unauthorized-domain'){ const m = document.getElementById('loginMsg'); m.textContent = '' + tl(`This web address is not in Firebase Authorized domains.`,`এই ওয়েব ঠিকানা Firebase-এর Authorized domains তালিকায় নেই।`) + ''; m.classList.add('err'); }
    };

    VIEWS.setup = function(){
      app.innerHTML = `
      <section style="display:flex;flex-direction:column;gap:6px">
        <div class="eyebrow">${tl(`First login`,`প্রথমবার লগইন`)}</div>
        <h1>${tl(`Tell us about you`,`তোমার পরিচয় দাও`)}</h1>
        <div class="muted">${esc(user.email || '')}</div>
      </section>
      <section class="card" style="display:flex;flex-direction:column;gap:14px">
        ${profileFields({})}
        <div class="actions" style="justify-content:flex-start"><button class="btn hot" id="pSave">${tl(`Get started`,`শুরু করো`)}</button><button class="btn alt" id="pOut">${tl(`Use another account`,`অন্য অ্যাকাউন্ট`)}</button></div>
        <div class="msg" id="pMsg" role="status"></div>
      </section>`;
      const say = (t, err) => { const m = document.getElementById('pMsg'); m.textContent = t; m.classList.toggle('err', !!err); };
      document.getElementById('pSave').onclick = async e => {
        if(await saveProfile(e.currentTarget, say)){
          stack = []; cur = null; go('home');
          if(location.hash === '#results' && window.KM_EXAMS) go('results');
        }
      };
      document.getElementById('pOut').onclick = signOut;
    };

    VIEWS.profile = function(){
      if(!user){ go('login'); return; }
      const p = profile || {};
      app.innerHTML = `
      <section class="card who">
        <div class="av" aria-hidden="true">${esc((p.name || '?').charAt(0).toUpperCase())}</div>
        <div style="min-width:0"><div class="nm">${esc(p.name || '')}</div><div class="muted">${esc(user.email || '')}</div>${p.batch ? `<div class="muted">${tl(`Batch: ${esc(p.batch)}`,`ব্যাচ: ${esc(p.batch)}`)}</div>` : ''}</div>
      </section>
      ${isTeacher() ? `<section class="card hello"><b>🧑‍🏫 ${tl(`Teacher dashboard`,`শিক্ষক ড্যাশবোর্ড`)}</b><button class="btn" id="toDash">${tl(`Open dashboard`,`ড্যাশবোর্ড খোলো`)}</button></section>` : ''}
      <section class="card" style="display:flex;flex-direction:column;gap:14px">
        <h2>${tl(`Profile`,`প্রোফাইল`)}</h2>
        ${profileFields(p)}
        <div class="actions" style="justify-content:flex-start"><button class="btn" id="pSave">${tl(`Save`,`সেভ করো`)}</button></div>
        <div class="msg" id="pMsg" role="status"></div>
      </section>
      <section class="card" style="display:flex;flex-direction:column;gap:12px">
        <h2>${tl(`Account`,`অ্যাকাউন্ট`)}</h2>
        <div class="muted">${tl(`Your progress is saved online. Log in with the same Google account on another phone to get everything.`,`তোমার অগ্রগতি অনলাইনে সেভ থাকে। অন্য ফোনে একই Google অ্যাকাউন্টে লগইন করলে সব পাবে।`)}</div>
        <div class="actions" style="justify-content:flex-start">
          <button class="btn alt" id="pOut">${tl(`Log out`,`লগআউট`)}</button>
          <button class="btn danger" id="pDel">${tl(`Delete account`,`অ্যাকাউন্ট মুছে ফেলো`)}</button>
        </div>
        <div class="msg" id="dMsg" role="status"></div>
      </section>`;
      const say = (id) => (t, err) => { const m = document.getElementById(id); if(m){ m.textContent = t; m.classList.toggle('err', !!err); } };
      document.getElementById('pSave').onclick = e => saveProfile(e.currentTarget, say('pMsg'));
      document.getElementById('pOut').onclick = signOut;
      const t = document.getElementById('toDash'); if(t) t.onclick = () => go('teacher');
      document.getElementById('pDel').onclick = async e => {
        const b = e.currentTarget, sayD = say('dMsg');
        if(!b.dataset.sure){ b.dataset.sure = '1'; b.textContent = '' + tl(`Sure? All results will be deleted. Tap again`,`নিশ্চিত? সব ফলাফল মুছে যাবে, আবার চাপো`) + ''; return; }
        b.disabled = true; sayD('' + tl(`Deleting…`,`মুছছে…`) + '');
        try{
          clearTimeout(syncTimer); syncTimer = null;
          await ref().delete();
          try{ await db.collection('progress').doc(user.uid).delete(); }catch(x){}
          try{ await user.delete(); }
          catch(err){
            if(err && err.code === 'auth/requires-recent-login'){
              // Data is already deleted; Google asks for a fresh login before removing the login itself.
              try{ localStorage.removeItem(STORE); localStorage.removeItem(PKEY()); }catch(x){}
              alertAfterSignOut = '' + tl(`All your data was deleted. To also remove your login, sign in again and tap "Delete account" in your profile again.`,`তোমার সব তথ্য মুছে গেছে। লগইনটিও মুছতে আবার লগইন করে প্রোফাইল থেকে আবার "অ্যাকাউন্ট মুছে ফেলো" চাপো।`) + '';
              await auth.signOut();
              return;
            }
            else throw err;
          }
          try{ localStorage.removeItem(STORE); localStorage.removeItem(PKEY()); }catch(x){}
        }catch(err){
          b.disabled = false; delete b.dataset.sure; b.textContent = tl('Delete account','অ্যাকাউন্ট মুছে ফেলো');
          sayD('' + tl(`Could not delete. Turn on the internet and try again.`,`মুছতে পারিনি। ইন্টারনেট চালু করে আবার চেষ্টা করো।`) + '', true);
        }
      };
    };

    VIEWS.teacher = async function(){
      if(!isTeacher()){ go('home'); return; }
      app.innerHTML = `
      <section class="page-hero" style="--c:#4F46E5"><span class="pic">🧑‍🏫</span><div style="min-width:0">
        <div class="eyebrow">${tl(`Teachers only`,`শুধু শিক্ষকের জন্য`)}</div>
        <h1>${tl(`Teacher dashboard`,`শিক্ষক ড্যাশবোর্ড`)}</h1>
        <p id="tSum">${tl(`Loading…`,`লোড হচ্ছে…`)}</p></div></section>
      <section class="tiles" aria-label="${tl('Teacher tools', 'শিক্ষকের টুলস')}">
        <button class="tile" data-go="examAdmin"><span>📝</span>${tl('Exam marks', 'পরীক্ষার নম্বর')}<small>${tl('add, edit, drafts', 'যোগ, সম্পাদনা, খসড়া')}</small></button>
        <button class="tile" data-go="roster"><span>🗂️</span>${tl('Student list & codes', 'তালিকা ও কোড')}<small>${tl('batches, edit, codes', 'ব্যাচ, সম্পাদনা, কোড')}</small></button>
        <button class="tile" data-go="notices"><span>📢</span>${tl('Notice board', 'নোটিশ বোর্ড')}<small>${tl('message students', 'শিক্ষার্থীদের জানাও')}</small></button>
        <button class="tile" data-res="stats"><span>📈</span>${tl('Class graphs', 'ক্লাসের গ্রাফ')}<small>${tl('batch & subject', 'ব্যাচ ও বিষয়')}</small></button>
        <button class="tile" data-res="overall"><span>🏆</span>${tl('Leaderboard', 'লিডারবোর্ড')}<small>${tl('CSV download', 'CSV ডাউনলোড')}</small></button>
        <button class="tile" data-res="exam"><span>📋</span>${tl('Merit lists', 'মেধাতালিকা')}<small>${tl('per test', 'প্রতি পরীক্ষা')}</small></button>
      </section>
      <div id="tOver" style="display:flex;flex-direction:column;gap:16px"><section class="card empty"><div class="muted">${tl('Loading…', 'লোড হচ্ছে…')}</div></section></div>
      <section class="card xcard">
        <div class="xhead"><h2>📱 ${tl('Students on the app', 'অ্যাপের শিক্ষার্থী')}</h2><div class="actions"><button class="btn alt" id="tCsv">⬇ CSV</button><button class="btn alt" id="tReload">↻ ${tl(`Reload`,`আবার লোড`)}</button></div></div>
        <div class="filters">
          <div class="field"><label for="tFind">${tl(`Search name, phone or email`,`নাম, ফোন বা ইমেইল খোঁজো`)}</label><input id="tFind" type="search"></div>
          <div class="field"><label for="tBatch">${tl(`Batch`,`ব্যাচ`)}</label><select id="tBatch"><option value="">${tl(`All batches`,`সব ব্যাচ`)}</option></select></div>
          <div class="field"><label for="tSort">${tl('Sort by', 'সাজাও')}</label><select id="tSort">
            <option value="seen">${tl('Last active', 'শেষ সক্রিয়')}</option><option value="name">${tl('Name', 'নাম')}</option>
            <option value="acc">${tl('Correct %', 'সঠিক %')}</option><option value="tried">${tl('Questions practised', 'অনুশীলিত প্রশ্ন')}</option><option value="days">${tl('Routine days', 'রুটিনের দিন')}</option></select></div>
        </div>
        <div id="tList" class="chlist"></div>
      </section>`;
      app.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
      app.querySelectorAll('[data-res]').forEach(b => b.onclick = () => go('results', {tab: b.dataset.res}));
      document.getElementById('tReload').onclick = () => VIEWS.teacher();
      try{
        const snap = await db.collection('students').orderBy('lastSeen', 'desc').limit(1000).get();
        teacherRows = snap.docs.map(d => Object.assign({id: d.id}, d.data()))
          .filter(r => r.id !== user.uid && !TEACHERS.includes(String(r.email || '').toLowerCase()));
      }catch(e){
        document.getElementById('tSum').textContent = tl(`Could not load the list. Check the internet and Firebase rules.`,`তালিকা আনা যায়নি। ইন্টারনেট সংযোগ ও Firebase নিয়ম (rules) দেখো।`);
        return;
      }
      if(!cur || cur.view !== 'teacher') return;
      if(window.KM_EXAMS && KM_EXAMS.teacherOverview) KM_EXAMS.teacherOverview(document.getElementById('tOver'), teacherRows);
      const batches = [...new Set(teacherRows.map(r => r.batch || '').filter(Boolean))].sort();
      const sel = document.getElementById('tBatch');
      batches.forEach(b => { const o = document.createElement('option'); o.value = b; o.textContent = b; sel.appendChild(o); });
      const acc = r => { const s = r.stats || {}; return s.tried ? s.right / s.tried : -1; };
      const current = () => {
        const q = document.getElementById('tFind').value.trim().toLowerCase(), bt = sel.value, so = document.getElementById('tSort').value;
        const rows = teacherRows.filter(r => (!bt || r.batch === bt) && (!q || (r.name || '').toLowerCase().includes(q) || (r.phone || '').includes(q) || (r.email || '').includes(q)));
        const by = {seen: (a, b) => seen(b) - seen(a), name: (a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'bn'), acc: (a, b) => acc(b) - acc(a),
          tried: (a, b) => ((b.stats || {}).tried || 0) - ((a.stats || {}).tried || 0), days: (a, b) => ((b.stats || {}).days || 0) - ((a.stats || {}).days || 0)};
        return rows.slice().sort(by[so] || by.seen);
      };
      const draw = () => {
        const rows = current();
        const week = Date.now() - 7 * 86400000;
        const active = rows.filter(r => seen(r) > week).length;
        const ac = rows.filter(r => r.stats && r.stats.tried).map(r => r.stats.right / r.stats.tried);
        document.getElementById('tSum').textContent = tl(`${bn(rows.length)} students on the app · ${bn(active)} active in the last 7 days`,`অ্যাপে ${bn(rows.length)} জন শিক্ষার্থী · গত ৭ দিনে সক্রিয় ${bn(active)} জন`) + (ac.length ? tl(` · average correct ${bn(Math.round(ac.reduce((a, b) => a + b, 0) / ac.length * 100))}%`,` · গড় সঠিক ${bn(Math.round(ac.reduce((a, b) => a + b, 0) / ac.length * 100))}%`) : '');
        const box = document.getElementById('tList');
        box.innerHTML = rows.length ? rows.map(r => {
          const s = r.stats || {}, pct = s.tried ? Math.round(s.right / s.tried * 100) : 0;
          return `<button class="st" data-id="${esc(r.id)}">
            <div class="top"><b>${esc(r.name || tl(`(no name)`,`(নাম নেই)`))}</b><span class="msg">${esc(when(seen(r)))}</span></div>
            <div class="msg">${esc([r.batch, r.phone].filter(Boolean).join(' · ') || r.email || '')}</div>
            <div class="nums"><span><b>${bn(s.tried || 0)}</b>/${bn(s.total || 0)} ${tl(`questions`,`প্রশ্ন`)}</span><span><b>${bn(pct)}%</b> ${tl(`correct`,`সঠিক`)}</span><span><b>${bn(s.days || 0)}</b>/${bn(30)} ${tl(`days`,`দিন`)}</span></div>
            <span class="meter" style="display:block"><i style="width:${pct}%"></i></span>
          </button>`; }).join('') : '<div class="empty card"><div class="muted">' + tl(`No students found.`,`কোনো শিক্ষার্থী পাওয়া যায়নি।`) + '</div></div>';
        box.querySelectorAll('[data-id]').forEach(b => b.onclick = () => go('student', b.dataset.id));
      };
      document.getElementById('tCsv').onclick = () => { if(window.KM_EXAMS) KM_EXAMS.csv('App students', [['Name', 'Batch', 'Phone', 'Email', 'Questions tried', 'Total questions', 'Correct %', 'Routine days', 'Last active']]
        .concat(current().map(r => { const s = r.stats || {}; return [r.name || '', r.batch || '', r.phone || '', r.email || '', s.tried || 0, s.total || 0, s.tried ? Math.round(s.right / s.tried * 100) : '', s.days || 0, seen(r) ? new Date(seen(r)).toISOString().slice(0, 10) : '']; }))); };
      document.getElementById('tFind').oninput = draw; sel.onchange = draw; document.getElementById('tSort').onchange = draw; draw();
    };

    VIEWS.student = function(id){
      const r = teacherRows.find(x => x.id === id);
      if(!r || !isTeacher()){ go('teacher', undefined, false); return; }
      const s = r.stats || {}, ch = s.ch || {}, pct = s.tried ? Math.round(s.right / s.tried * 100) : 0;
      const group = (subj, p) => {
        const ids = SUBJECTS[subj].papers[p].map((_, i) => `${subj}-${p}-${i + 1}`);
        return `<h3>${SUBJECTS[subj].name} ${paperName(p)}</h3>` + ids.map(cid => {
          const [rt, tr, tot] = ch[cid] || [0, 0, 0];
          const tag = tr >= 3 && rt / tr < 0.5 ? '<span class="pill weak">' + tl(`weak`,`দুর্বল`) + '</span>' : (tr >= 3 && rt / tr >= 0.8 ? '<span class="pill good">' + tl(`good`,`ভালো`) + '</span>' : '');
          return `<div class="chrow"><span class="code">${chCode(cid)}</span><span style="min-width:0">${chName(cid)} ${tag}<span class="meter" style="display:block;margin-top:4px"><i style="width:${tot ? Math.round(rt / tot * 100) : 0}%"></i></span></span><span class="sc">${bn(rt)}/${bn(tr)} ${tl(`correct`,`সঠিক`)}</span></div>`;
        }).join('');
      };
      const exams = (s.exams || []).map(h => `<div class="chrow" style="grid-template-columns:minmax(0,1fr) auto"><span>${esc(h.title)} <span class="msg">${esc(when(h.t))}</span></span><span class="sc">${bn(h.right)}/${bn(h.total)}</span></div>`).join('');
      app.innerHTML = `
      <section class="card who">
        <div class="av" aria-hidden="true">${esc((r.name || '?').charAt(0).toUpperCase())}</div>
        <div style="min-width:0"><div class="nm">${esc(r.name || '')}</div>
          <div class="muted">${esc([r.batch, r.phone].filter(Boolean).join(' · '))}</div><div class="muted">${esc(r.email || '')}</div>
          <div class="msg">${tl(`Last active: ${esc(when(seen(r)))}`,`শেষ সক্রিয়: ${esc(when(seen(r)))}`)}</div></div>
      </section>
      <section class="card stats">
        <div class="stat"><b>${bn(s.tried || 0)}/${bn(s.total || 0)}</b><span>${tl(`questions tried`,`প্রশ্ন চেষ্টা`)}</span></div>
        <div class="stat"><b>${bn(pct)}%</b><span>${tl(`correct (of tried)`,`সঠিক (চেষ্টার মধ্যে)`)}</span></div>
        <div class="stat"><b>${bn(s.days || 0)}/${bn(30)}</b><span>${tl(`routine days done`,`রুটিনের দিন শেষ`)}</span></div>
        <div class="stat"><b>${s.start ? esc(bn(s.start)) : '—'}</b><span>${tl(`routine start`,`রুটিন শুরু`)}</span></div>
      </section>
      <section class="card" style="display:flex;flex-direction:column;gap:4px">${group('phy', 1)}${group('phy', 2)}${group('chem', 1)}${group('chem', 2)}</section>
      <section class="card" style="display:flex;flex-direction:column;gap:4px"><h3>${tl(`Recent practice and tests`,`সাম্প্রতিক অনুশীলন ও পরীক্ষা`)}</h3>${exams || '<div class="muted">' + tl(`Nothing yet.`,`এখনো কিছু নেই।`) + '</div>'}</section>
      <div id="stuExams" style="display:flex;flex-direction:column;gap:16px"></div>
      <section class="card xform"><h3>🗑️ ${tl('Remove from the app', 'অ্যাপ থেকে সরাও')}</h3>
        <div class="msg">${tl('Deletes this student\'s app profile and practice progress. Offline exam results stay. If they log in again they start fresh.', 'এই শিক্ষার্থীর অ্যাপ প্রোফাইল ও অনুশীলনের অগ্রগতি মুছে যাবে। অফলাইন পরীক্ষার ফলাফল থাকবে। আবার লগইন করলে নতুন করে শুরু হবে।')}</div>
        <div><button class="btn danger" id="stuDel">${tl('Remove student', 'শিক্ষার্থী সরাও')}</button></div><div class="msg" id="stuDelMsg" role="status"></div></section>`;
      if(window.KM_EXAMS) KM_EXAMS.studentSection(id, document.getElementById('stuExams'), {name: r.name || '', batch: r.batch || ''});
      document.getElementById('stuDel').onclick = async e => {
        const b = e.currentTarget, m = document.getElementById('stuDelMsg');
        if(!b.dataset.sure){ b.dataset.sure = '1'; b.textContent = tl(`Sure? Remove ${r.name || ''}. Tap again`, `নিশ্চিত? ${r.name || ''}-কে সরাতে আবার চাপো`); return; }
        b.disabled = true;
        try{ await db.collection('students').doc(id).delete(); try{ await db.collection('progress').doc(id).delete(); }catch(x){}
          teacherRows = teacherRows.filter(x => x.id !== id); stack.pop(); go('teacher', undefined, false); }
        catch(err){ b.disabled = false; m.textContent = tl('Could not remove. Check the internet.', 'সরানো যায়নি। ইন্টারনেট দেখো।'); m.classList.add('err'); }
      };
    };
  }

  /* ---------- helpers ---------- */
  function seen(r){ const v = r.lastSeen; return v && v.toMillis ? v.toMillis() : (typeof v === 'number' ? v : 0); }
  function when(ms){
    if(!ms) return '—';
    const d = new Date(ms), today = new Date(); today.setHours(0, 0, 0, 0);
    const day = new Date(ms); day.setHours(0, 0, 0, 0);
    const diff = Math.round((today - day) / 86400000);
    if(diff === 0) return tl('today','আজ'); if(diff === 1) return tl('yesterday','গতকাল');
    if(diff < 7) return bn(diff) + tl(' days ago',' দিন আগে');
    return bn(d.getDate()) + '/' + bn(d.getMonth() + 1) + '/' + bn(d.getFullYear());
  }
})();
