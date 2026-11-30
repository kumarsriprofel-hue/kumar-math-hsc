/* Kumar Math app shell: bottom tab bar (Home, Classes, Kumar AI, Tools, Me), page enter animation,
   header shadow on scroll and the daily study streak. Loaded last, after learn.js. */
(function(){
  'use strict';
  if(typeof VIEWS === 'undefined') return;

  /* ---------- streak: days in a row the app was opened ---------- */
  const dayKey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  let days = [];
  try{ days = JSON.parse(localStorage.getItem('km-days') || '[]'); }catch(e){}
  const today = dayKey(new Date());
  if(!days.includes(today)){ days.push(today); days = days.slice(-60); try{ localStorage.setItem('km-days', JSON.stringify(days)); }catch(e){} }
  function streak(){
    let n = 0; const d = new Date();
    while(days.includes(dayKey(d))){ n++; d.setDate(d.getDate() - 1); }
    return n;
  }

  /* ---------- icons (24px line icons) ---------- */
  const P = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>',
    classes: '<path d="M2 7.5 12 3l10 4.5-10 4.5z"/><path d="M6 9.8V15c0 1.7 2.7 3 6 3s6-1.3 6-3V9.8"/><path d="M22 7.5V13"/>',
    tools: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    me: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
    founder: '<circle cx="12" cy="7.5" r="3.5"/><path d="M5 21c0-3.9 3.1-7 7-7s7 3.1 7 7"/><path d="m18 3 .7 1.5L20.2 5l-1.5.7L18 7.2l-.7-1.5L15.8 5l1.5-.5z"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01" stroke-width="3"/>',
    spark: '<path d="M12 3c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7z"/><path d="M19 15c.3 1.6 1 2.3 2.5 2.5-1.5.3-2.2 1-2.5 2.5-.3-1.5-1-2.2-2.5-2.5 1.5-.2 2.2-.9 2.5-2.5z"/>'
  };
  const icon = n => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;

  const css = document.createElement('style');
  css.textContent = `
.kn{position:fixed;left:0;right:0;bottom:0;z-index:20;display:flex;align-items:flex-end;justify-content:space-around;
  padding:6px max(8px,env(safe-area-inset-left,0px)) calc(6px + env(safe-area-inset-bottom,0px));
  background:color-mix(in srgb,var(--surface) 90%,transparent);-webkit-backdrop-filter:saturate(1.6) blur(16px);backdrop-filter:saturate(1.6) blur(16px);
  border-top:1px solid var(--line);box-shadow:0 -6px 24px rgba(20,24,70,.06)}
.kn button{flex:1 1 0;max-width:110px;display:flex;flex-direction:column;align-items:center;gap:2px;border:0;background:none;padding:2px 0;min-height:52px;color:var(--muted);font:700 11.5px var(--font-body)}
.kn button .ic{display:grid;place-items:center;width:54px;height:30px;border-radius:999px;transition:background .2s,color .2s}
.kn button[aria-current="page"]{color:var(--brand)}
.kn button[aria-current="page"] .ic{background:var(--brand-soft)}
.kn .ai .ic{width:56px;height:56px;margin-top:-26px;border-radius:50%;background:var(--grad-hot);color:#fff;box-shadow:0 8px 22px rgba(255,106,61,.42);border:4px solid var(--surface)}
.kn .ai{color:var(--accent)}
.kn .ai.talking .ic{animation:kaiPulse 1s ease-in-out infinite}
body.has-nav main{padding-bottom:110px}
body:not(.has-nav) main{padding-bottom:96px}
body.has-nav .kai-fab{display:none!important}
@media (min-width:900px){
  .kn{left:50%;right:auto;transform:translateX(-50%);bottom:16px;width:520px;border:1px solid var(--line);border-radius:999px;padding:6px 10px;box-shadow:var(--shadow-lg)}
  .kn .ai .ic{margin-top:-22px}
}
@media (prefers-reduced-motion:no-preference){
  main.enter > *{animation:kmEnter .38s cubic-bezier(.2,.8,.2,1) both}
  main.enter > *:nth-child(2){animation-delay:.04s} main.enter > *:nth-child(3){animation-delay:.08s}
  main.enter > *:nth-child(4){animation-delay:.12s} main.enter > *:nth-child(n+5){animation-delay:.16s}
}
@keyframes kmEnter{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
`;
  document.head.appendChild(css);

  /* ---------- bottom tab bar ---------- */
  const nav = document.createElement('nav');
  nav.className = 'kn'; nav.setAttribute('aria-label', tl('Main', 'প্রধান মেনু'));
  nav.innerHTML = `
    <button data-tab="home">${'<span class="ic">' + icon('home') + '</span>'}<span>${tl('Home', 'হোম')}</span></button>
    <button data-tab="classes"><span class="ic">${icon('classes')}</span><span>${tl('Classes', 'ক্লাস')}</span></button>
    <button data-tab="ai" class="ai" aria-label="${tl('Kumar AI tutor', 'Kumar AI শিক্ষক')}"><span class="ic">${icon('spark')}</span><span>Kumar AI</span></button>
    <button data-tab="tools"><span class="ic">${icon('tools')}</span><span>${tl('Tools', 'টুলস')}</span></button>
    <button data-tab="community"><span class="ic">${icon('chat')}</span><span>${tl('Community', 'কমিউনিটি')}</span></button>`;
  document.body.appendChild(nav);

  const acctBtn = document.getElementById('acctBtn');
  const TAB = {home: 'home', classes: 'classes', level: 'classes', course: 'classes', subject: 'classes', chapter: 'classes', routine: 'classes',
               tools: 'tools', tool: 'tools', solver: 'tools', founder: '', community: 'community', story: 'community', storyNew: 'community', card: '', achieve: '', cert: '', watch: 'classes', videos: '', teacherHelp: '', courses: '', c4ch: 'classes', c4paper: 'classes'};
  const NO_NAV = ['login', 'setup', 'quiz'];

  nav.querySelector('[data-tab="home"]').onclick = () => go('home');
  nav.querySelector('[data-tab="classes"]').onclick = () => go('classes');
  nav.querySelector('[data-tab="tools"]').onclick = () => go('tools');
  nav.querySelector('[data-tab="ai"]').onclick = () => { if(window.KUMAR_AI) KUMAR_AI.open(); };
  nav.querySelector('[data-tab="community"]').onclick = () => go('community');

  function sync(){
    const v = cur && cur.view;
    const show = !!v && !NO_NAV.includes(v);
    nav.hidden = !show; document.body.classList.toggle('has-nav', show);
    const t = TAB[v] || '';
    nav.querySelectorAll('[data-tab]').forEach(b => { if(b.dataset.tab === t) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  }

  /* mirror the AI "talking" pulse from the floating button */
  const fab = document.querySelector('.kai-fab');
  if(fab) new MutationObserver(() => nav.querySelector('.ai').classList.toggle('talking', fab.classList.contains('talking'))).observe(fab, {attributes: true, attributeFilter: ['class']});

  /* ---------- wrap navigation: tab state + enter animation ---------- */
  const app = document.getElementById('app');
  const goInner = window.go;
  /* ---------- back: phone back button / gesture, floating back button, swipe from the left edge ---------- */
  const backBtn = document.getElementById('backBtn');
  let depth = 0, inBack = false, skipPops = 0;            // depth = history entries we added for in-app screens
  const ROOT = ['home', 'login', 'setup'];
  window.go = function(view, arg, push){
    const r = goInner.apply(this, arguments);
    if(!inBack && push !== false){
      if(!ROOT.includes(view)){ history.pushState({km: ++depth}, ''); }
      else if(depth > 0){ skipPops = 1; history.go(-depth); depth = 0; }   // home: drop our entries so back closes the app
    }
    sync();
    app.classList.remove('enter'); void app.offsetWidth; app.classList.add('enter');
    return r;
  };
  const inTest = () => typeof quiz !== 'undefined' && quiz && quiz.exam && !quiz.done && cur && cur.view === 'quiz';
  function doBack(){
    const prev = stack.pop() || {view: 'home'};
    inBack = true; try{ go(prev.view, prev.arg, false); } finally{ inBack = false; }
  }
  addEventListener('popstate', () => {
    if(skipPops){ skipPops--; return; }
    depth = Math.max(0, depth - 1);
    if(!cur || (ROOT.includes(cur.view) && !stack.length)) return;
    if(inTest() && !confirm(tl('Leave the test? Your answers will not be saved.', 'পরীক্ষা ছেড়ে যাবে? তোমার উত্তর সেভ হবে না।'))){ history.pushState({km: ++depth}, ''); return; }
    doBack();
  });
  backBtn.onclick = () => {
    if(inTest() && !confirm(tl('Leave the test? Your answers will not be saved.', 'পরীক্ষা ছেড়ে যাবে? তোমার উত্তর সেভ হবে না।'))) return;
    if(depth > 0){ depth--; skipPops++; history.back(); }   // keep the phone's history in step, without a second back
    doBack();
  };
  // floating back button near the thumb once the header has scrolled away
  const fb = document.createElement('button'); fb.className = 'kb-fab'; fb.type = 'button'; fb.setAttribute('aria-label', tl('Back', 'ফিরে যাও'));
  fb.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  fb.onclick = () => backBtn.click();
  document.body.appendChild(fb);
  const fabSync = () => fb.classList.toggle('on', !backBtn.hidden && scrollY > 140);
  addEventListener('scroll', fabSync, {passive: true});
  // swipe right from the left edge to go back
  let sx = -1, sy = 0;
  addEventListener('touchstart', e => { const t = e.touches[0]; sx = t.clientX < 24 ? t.clientX : -1; sy = t.clientY; }, {passive: true});
  addEventListener('touchend', e => { if(sx < 0) return; const t = e.changedTouches[0]; if(t.clientX - sx > 80 && Math.abs(t.clientY - sy) < 60 && !backBtn.hidden) backBtn.click(); sx = -1; }, {passive: true});
  const bcss = document.createElement('style');
  bcss.textContent = `.kb-fab{position:fixed;left:max(14px,env(safe-area-inset-left,0px));bottom:calc(20px + env(safe-area-inset-bottom,0px));z-index:21;width:50px;height:50px;border-radius:50%;border:1px solid var(--line);
    background:color-mix(in srgb,var(--surface) 92%,transparent);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);color:var(--navy);display:grid;place-items:center;padding:0;
    box-shadow:0 10px 26px rgba(20,24,70,.22);opacity:0;transform:translateX(-80px);transition:opacity .2s,transform .25s cubic-bezier(.2,.8,.2,1);pointer-events:none}
  .kb-fab.on{opacity:1;transform:none;pointer-events:auto}
  body.has-nav .kb-fab{bottom:calc(90px + env(safe-area-inset-bottom,0px))}
  body.tl-fs .kb-fab{display:none}
  .back{min-height:44px!important;padding-inline:14px!important;font-size:15px!important}`;
  document.head.appendChild(bcss);
  new MutationObserver(fabSync).observe(backBtn, {attributes: true, attributeFilter: ['hidden']});
  // views that redraw themselves without go() (quiz answers, tabs) should not replay the animation
  app.addEventListener('animationend', e => { if(e.target.parentElement === app && !e.target.nextElementSibling) app.classList.remove('enter'); });
  new MutationObserver(sync).observe(app, {childList: true});

  addEventListener('scroll', () => document.body.classList.toggle('scrolled', scrollY > 4), {passive: true});

  window.KM_UI = {streak, icon};
  sync();
})();
