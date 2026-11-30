/* Kumar Math 3D mascot (from kumar-math-3d-fullbody-mascot-v4): lives in the corner of every screen,
   always animated (floating, blinking, looking around, holographic ruler, floating math shapes, waves / nods / hops / thinks),
   shows study tips for the screen, and on tap says "How can I help you?" and answers through Kumar AI (Gemini + voice).
   three.js loads in the background after the app has started; drag sideways to turn him around. */
(function(){
  'use strict';
  if(typeof VIEWS === 'undefined') return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const OFF_KEY = 'km-mascot-off';
  const firstName = () => { try{ const p = KM_ACCOUNT.api.profile(); return ((p && p.name) || '').trim().split(/\s+/)[0]; }catch(e){ return ''; } };

  /* ---------- widget ---------- */
  const css = document.createElement('style');
  css.textContent = `
.km-mascot{position:fixed;right:max(2px,env(safe-area-inset-right,0px));bottom:calc(82px + env(safe-area-inset-bottom,0px));z-index:19;width:96px;height:128px;touch-action:none;cursor:pointer;-webkit-tap-highlight-color:transparent}
body:not(.has-nav) .km-mascot{bottom:calc(14px + env(safe-area-inset-bottom,0px))}
.km-mascot canvas{width:100%!important;height:100%!important;display:block;filter:drop-shadow(0 10px 14px rgba(20,24,70,.25))}
.km-mascot .mx{position:absolute;top:0;right:0;width:26px;height:26px;border-radius:50%;border:0;background:rgba(30,32,90,.75);color:#fff;font-size:14px;line-height:26px;padding:0;opacity:.0;transition:opacity .2s}
.km-mascot:hover .mx,.km-mascot.open .mx{opacity:1}
.km-mascot .ld{position:absolute;inset:auto 0 18px 0;margin:auto;width:54px;height:54px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#FFB27A,#F47916);box-shadow:0 8px 18px rgba(244,121,22,.4);display:grid;place-items:center;color:#1E205A;font:800 22px Georgia,serif}
.km-mbub{position:fixed;right:max(12px,env(safe-area-inset-right,0px));bottom:calc(214px + env(safe-area-inset-bottom,0px));z-index:22;max-width:min(300px,calc(100vw - 28px));background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:20px 20px 6px 20px;padding:12px 14px;box-shadow:0 16px 40px rgba(20,24,70,.22);font-size:14.5px;line-height:1.45;transform-origin:bottom right;animation:kmBub .25s cubic-bezier(.2,.8,.2,1)}
body:not(.has-nav) .km-mbub{bottom:calc(148px + env(safe-area-inset-bottom,0px))}
.km-mbub b{color:var(--navy)}
.km-mbub .row{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
.km-mbub .row button{border:1px solid var(--line);background:var(--surface-2);border-radius:999px;padding:6px 11px;font-weight:700;font-size:12.5px;color:var(--ink)}
.km-mbub form{display:flex;gap:6px;margin-top:10px}
.km-mbub input{flex:1;min-width:0;border:1.5px solid var(--line);border-radius:999px;padding:8px 12px;font:14px var(--font-body);background:var(--surface-2);color:var(--ink)}
.km-mbub form button{border:0;border-radius:999px;background:var(--grad-hot);color:#fff;font-weight:800;padding:0 14px}
.km-mbub .x{position:absolute;top:6px;right:8px;border:0;background:none;color:var(--muted);font-size:16px;padding:2px 6px}
@keyframes kmBub{from{opacity:0;transform:scale(.8) translateY(10px)}to{opacity:1;transform:none}}
.km-mback{position:fixed;right:max(10px,env(safe-area-inset-right,0px));bottom:calc(96px + env(safe-area-inset-bottom,0px));z-index:19;width:46px;height:46px;border-radius:50%;border:2px solid #fff;background:radial-gradient(circle at 35% 30%,#FFB27A,#F47916);color:#1E205A;font:800 20px Georgia,serif;box-shadow:0 8px 18px rgba(244,121,22,.45);padding:0}
body:not(.has-nav) .km-mback{bottom:calc(16px + env(safe-area-inset-bottom,0px))}
body.tl-fs .km-mascot,body.tl-fs .km-mbub,body.tl-fs .km-mback,body.kai-open .km-mascot,body.kai-open .km-mbub{display:none!important}
.km-mascot{will-change:transform}
.km-mbub.left{border-radius:20px 20px 20px 6px;transform-origin:bottom left}
.km-pop{position:fixed;z-index:23;pointer-events:none;font-size:22px;animation:kmPop 1s ease-out forwards}
@keyframes kmPop{0%{opacity:0;transform:translate(-50%,0) scale(.4)}25%{opacity:1;transform:translate(-50%,-16px) scale(1.15)}100%{opacity:0;transform:translate(-50%,-58px) scale(.9)}}
.km-mascot .ld.jump{animation:kmJump .6s cubic-bezier(.3,1.6,.5,1)}
@keyframes kmJump{0%,100%{transform:none}40%{transform:translateY(-22px) rotate(-10deg)}70%{transform:translateY(-6px) rotate(6deg)}}
`;
  document.head.appendChild(css);

  const box = document.createElement('div'); box.className = 'km-mascot'; box.setAttribute('role', 'button'); box.setAttribute('aria-label', tl('Kumar Math helper: tap to ask', 'Kumar Math সাহায্যকারী: প্রশ্ন করতে চাপো'));
  box.innerHTML = `<div class="ld" aria-hidden="true">π</div><button class="mx" type="button" aria-label="${tl('Hide helper', 'সাহায্যকারী লুকাও')}">–</button>`;
  const back = document.createElement('button'); back.className = 'km-mback'; back.type = 'button'; back.textContent = 'π'; back.setAttribute('aria-label', tl('Show helper', 'সাহায্যকারী দেখাও'));
  document.body.append(box, back);
  let bubble = null, bubTimer = null, hidden = localStorage.getItem(OFF_KEY) === '1';

  const HIDE_VIEWS = ['login', 'setup', 'quiz', 'community', 'story', 'storyNew'];
  function sync(){
    const v = cur && cur.view;
    const away = !v || HIDE_VIEWS.includes(v);
    box.hidden = hidden || away; back.hidden = !hidden || away;
    if(box.hidden) closeBubble();
  }
  box.querySelector('.mx').onclick = e => { e.stopPropagation(); hidden = true; localStorage.setItem(OFF_KEY, '1'); sync(); };
  back.onclick = () => { hidden = false; localStorage.removeItem(OFF_KEY); sync(); start(); hello(); };

  /* ---------- speech bubble ---------- */
  function closeBubble(){ if(bubble){ bubble.remove(); bubble = null; } clearTimeout(bubTimer); box.classList.remove('open'); }
  function showBubble(html, ms, wire){
    closeBubble();
    bubble = document.createElement('div'); bubble.className = 'km-mbub'; bubble.setAttribute('role', 'dialog');
    bubble.innerHTML = `<button class="x" type="button" aria-label="${tl('Close', 'বন্ধ')}">✕</button>${html}`;
    document.body.appendChild(bubble);
    placeBubble();
    bubble.querySelector('.x').onclick = closeBubble;
    box.classList.add('open');
    if(wire) wire(bubble);
    if(ms) bubTimer = setTimeout(closeBubble, ms);
  }
  // the bubble sits just above him, wherever he has walked to
  function placeBubble(){
    if(!bubble || box.hidden) return;
    const r = box.getBoundingClientRect(), left = r.left + r.width / 2 < innerWidth / 2;
    bubble.classList.toggle('left', left);
    bubble.style.bottom = Math.max(12, innerHeight - r.top + 4) + 'px';
    if(left){ bubble.style.left = Math.max(12, r.left) + 'px'; bubble.style.right = 'auto'; }
    else { bubble.style.right = Math.max(12, innerWidth - r.right) + 'px'; bubble.style.left = 'auto'; }
  }
  const ask = q => { closeBubble(); if(window.KUMAR_AI) KUMAR_AI.askNow(q); };
  function hello(){
    act('wave');
    const n = firstName();
    const hi = tl(`Hi${n ? ' ' + n : ''}! 👋 How can I help you?`, `হাই${n ? ' ' + n : ''}! 👋 আমি কীভাবে সাহায্য করতে পারি?`);
    showBubble(`<b>${hi}</b><div class="muted" style="font-size:13px;margin-top:2px">${tl('Ask me anything: I answer with Kumar AI and can talk.', 'যেকোনো প্রশ্ন করো: আমি Kumar AI দিয়ে উত্তর দিই, কথাও বলি।')}</div>
      <form id="mbAsk"><input id="mbQ" placeholder="${tl('Type your question…', 'তোমার প্রশ্ন লেখো…')}" aria-label="${tl('Your question', 'তোমার প্রশ্ন')}"><button>${tl('Ask', 'জিজ্ঞেস')}</button></form>
      <div class="row"><button data-q="solve">📷 ${tl('Solve a sum', 'অঙ্ক সমাধান')}</button><button data-q="quiz">🎯 ${tl('Quiz me', 'কুইজ দাও')}</button><button data-q="today">📅 ${tl('What to study?', 'কী পড়বো?')}</button><button data-q="talk">🎤 ${tl('Talk', 'কথা বলো')}</button></div>`, 0, b => {
      b.querySelector('#mbAsk').onsubmit = e => { e.preventDefault(); const q = b.querySelector('#mbQ').value.trim(); if(q) ask(q); else { closeBubble(); if(window.KUMAR_AI) KUMAR_AI.open(); } };
      b.querySelectorAll('[data-q]').forEach(x => x.onclick = () => {
        const k = x.dataset.q;
        if(k === 'solve'){ closeBubble(); go('solver'); }
        else if(k === 'quiz'){ closeBubble(); const L = window.KM_LEARN; L && L.level() ? go('level', {id: L.level()}) : go('classes'); }
        else if(k === 'today') ask(tl('What should I study today?', 'আজ কী পড়বো?'));
        else { closeBubble(); if(window.KUMAR_AI){ KUMAR_AI.open(); const mic = document.querySelector('.kai-mic'); if(mic) setTimeout(() => mic.click(), 300); } }
      });
    });
    if(window.KUMAR_AI && KUMAR_AI.speak) try{ KUMAR_AI.speak(hi.replace(/👋/g, '')); }catch(e){}
  }
  // short study tips that fit the screen
  const TIPS = {
    home: [tl('Tap me and ask any question!', 'আমাকে চাপ দিয়ে যেকোনো প্রশ্ন করো!'), tl('A 10-minute quiz a day keeps marks up! 🎯', 'প্রতিদিন ১০ মিনিটের কুইজ, নম্বর বাড়বে! 🎯'), tl('Stuck on a sum? Snap a photo in the Math Solver 📷', 'অঙ্কে আটকে গেছো? ম্যাথ সলভারে ছবি তোলো 📷')],
    course: [tl('Try an AI quiz on this subject! 🎯', 'এই বিষয়ে একটা AI কুইজ দাও! 🎯'), tl('Ask the AI tutor to explain a hard topic.', 'কঠিন টপিক AI শিক্ষককে বুঝিয়ে দিতে বলো।')],
    chapter: [tl('Read the lecture, then practise 5 MCQs.', 'লেকচার পড়ে ৫টা MCQ অনুশীলন করো।')],
    result: [tl('Great work! Redo the mistakes once more. 💪', 'দারুণ! ভুলগুলো আরেকবার করো। 💪')],
    solver: [tl('Hold the phone straight, in good light 📷', 'ফোন সোজা রাখো, আলোতে ছবি তোলো 📷')],
    tools: [tl('Desmos draws any graph for you 📈', 'Desmos যেকোনো গ্রাফ এঁকে দেয় 📈')],
    achieve: [tl('Finish a skill to earn a certificate! 🏅', 'দক্ষতা শেষ করো, সার্টিফিকেট নাও! 🏅')],
    watch: [tl('Pause and write notes while you watch ✍️', 'দেখার সময় থামিয়ে নোট লেখো ✍️')]
  };
  let tipI = 0;
  function tip(){
    if(box.hidden || bubble || document.hidden) return;
    const list = TIPS[cur && cur.view] || TIPS.home;
    const t = list[tipI++ % list.length];
    act(['nod', 'think', 'wave'][tipI % 3]);
    showBubble(`<div style="padding-right:18px">${t}</div>`, 5000, b => { b.style.cursor = 'pointer'; b.onclick = e => { if(!e.target.closest('.x')) hello(); }; });
  }

  /* ---------- walking around the screen ---------- */
  // pos = how far he has moved left (x) and up (y) from his home corner, in pixels
  const mv = {x: 0, y: 0, tgt: null, walk: 0, face: 0, next: 0, last: 0};
  const spots = () => {
    const maxX = Math.max(0, innerWidth - 112), maxY = Math.max(0, Math.min(260, innerHeight * .32));
    return [[0, 0], [maxX * .33, 0], [maxX * .66, 0], [maxX, 0], [0, maxY], [maxX, maxY], [maxX * .5, 0]].map(([x, y]) => ({x, y}));
  };
  const walkTo = (x, y) => { const s = spots(), mx = s[3].x, my = s[4].y; mv.tgt = {x: Math.max(0, Math.min(mx, x)), y: Math.max(0, Math.min(my, y))}; };
  const roam = () => { const s = spots().filter(p => Math.hypot(p.x - mv.x, p.y - mv.y) > 60); const p = s[Math.floor(Math.random() * s.length)]; if(p) walkTo(p.x, p.y); };
  const busy = () => box.hidden || document.hidden || bubble || box.classList.contains('drag');
  function moveLoop(now){
    requestAnimationFrame(moveLoop);
    const dt = Math.min(.05, (now - (mv.last || now)) / 1000); mv.last = now;
    if(reduce || box.hidden) return;
    if(!mv.tgt && !busy() && now > mv.next){ roam(); }
    if(mv.tgt && !busy()){
      const dx = mv.tgt.x - mv.x, dy = mv.tgt.y - mv.y, d = Math.hypot(dx, dy), step = 78 * dt;
      if(d <= step){ mv.x = mv.tgt.x; mv.y = mv.tgt.y; mv.tgt = null; mv.next = now + 9000 + Math.random() * 9000; if(Math.random() < .5) act(['wave', 'nod', 'hop'][Math.floor(Math.random() * 3)]); }
      else { mv.x += dx / d * step; mv.y += dy / d * step; }
      // moving left on screen = x grows; face the way he walks
      mv.face = Math.abs(dx) > 4 ? (dx > 0 ? -1.15 : 1.15) : 0;
      mv.walk = Math.min(1, mv.walk + dt * 4);
    } else { mv.walk = Math.max(0, mv.walk - dt * 4); if(!mv.walk) mv.face = 0; }
    box.style.transform = `translate(${-mv.x}px,${-mv.y}px)`;
    if(bubble) placeBubble();
  }
  requestAnimationFrame(moveLoop);
  mv.next = performance.now() + 8000;
  addEventListener('resize', () => { if(mv.tgt) walkTo(mv.tgt.x, mv.tgt.y); const s = spots(); mv.x = Math.min(mv.x, s[3].x); mv.y = Math.min(mv.y, s[4].y); });

  /* ---------- he reacts whenever the student touches something ---------- */
  const look = {x: 0, y: 0, until: 0};
  let lastTouch = 0, touches = 0;
  const POPS = ['✨', '⭐', '👍', '💡', '🎉', '📚', '✏️', '💯'];
  document.addEventListener('pointerdown', e => {
    if(box.hidden || e.target.closest('.km-mascot,.km-mbub,.km-mback')) return;
    const now = performance.now(); if(now - lastTouch < 900) return; lastTouch = now; touches++;
    const r = box.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height * .3;
    look.x = Math.max(-1, Math.min(1, (e.clientX - cx) / 260)); look.y = Math.max(-1, Math.min(1, (e.clientY - cy) / 260)); look.until = now + 1600;
    if(reduce) return;
    act(['hop', 'wave', 'spin', 'cheer', 'nod'][touches % 5]);
    const pop = document.createElement('div'); pop.className = 'km-pop'; pop.textContent = POPS[touches % POPS.length];
    pop.style.left = cx + 'px'; pop.style.top = (r.top - 6) + 'px'; document.body.appendChild(pop); setTimeout(() => pop.remove(), 1000);
    const ld = box.querySelector('.ld'); if(ld){ ld.classList.remove('jump'); void ld.offsetWidth; ld.classList.add('jump'); }
    // now and then he walks over towards where the student tapped
    if(touches % 4 === 0 && !bubble){ walkTo(innerWidth - 50 - e.clientX, mv.y); }
  }, {capture: true, passive: true});

  /* ---------- 3D (three.js, built from your mascot file) ---------- */
  let started = false, act = () => {};
  async function start(){
    if(started || hidden) return; started = true;
    const cv = document.createElement('canvas');
    if(!(cv.getContext('webgl2') || cv.getContext('webgl'))) return;   // no 3D on this phone: keep the round π button
    let THREE;
    try{ THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js'); }catch(e){ return; }
    const W = 96, H = 128;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, W / H, 0.1, 100);
    camera.position.set(0, 0.2, 13.2); camera.lookAt(0, -0.15, 0);
    const renderer = new THREE.WebGLRenderer({antialias: true, alpha: true, powerPreference: 'low-power'});
    renderer.setSize(W, H); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
    if(THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
    const ld = box.querySelector('.ld'); if(ld) ld.remove();
    box.insertBefore(renderer.domElement, box.firstChild);

    scene.add(new THREE.AmbientLight(0xffffff, 1.35));
    const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(4, 8, 7); scene.add(key);
    const rim = new THREE.DirectionalLight(0x38bdf8, 1.45); rim.position.set(-5, 3, -4); scene.add(rim);
    const warm = new THREE.DirectionalLight(0xf47916, 0.9); warm.position.set(0, -5, 4); scene.add(warm);

    const M = (c, r, m, x) => new THREE.MeshStandardMaterial(Object.assign({color: c, roughness: r, metalness: m}, x || {}));
    const orange = M(0xf47916, .25, .25), skin = M(0xe6a777, .42, .05), hair = M(0x15183b, .55, .1), navy = M(0x1e205a, .35, .18), dark = M(0x0f1329, .15, .55);
    const cyan = M(0x7dd3fc, .1, 0, {emissive: 0x38bdf8, emissiveIntensity: 1.6});
    const holo = new THREE.MeshPhysicalMaterial({color: 0x7dd3fc, emissive: 0x0284c7, emissiveIntensity: .65, transparent: true, opacity: .68, roughness: .1, transmission: .4});

    const mascot = new THREE.Group(); mascot.position.y = .25; scene.add(mascot);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.55, 36), new THREE.MeshBasicMaterial({color: 0x1e205a, transparent: true, opacity: .14}));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = -2.65; scene.add(shadow);

    // head with gear helmet, visor, eyes, π
    const head = new THREE.Group(); head.position.set(0, 1.95, 0); mascot.add(head);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(.32, .36, .45, 20), skin); neck.position.y = -.78; head.add(neck);
    const crG = new THREE.SphereGeometry(.84, 32, 32); crG.scale(.94, 1.04, .92); const cr = new THREE.Mesh(crG, skin); cr.position.y = .08; head.add(cr);
    const lfG = new THREE.SphereGeometry(.68, 28, 28); lfG.scale(.88, 1.05, .86); const lf = new THREE.Mesh(lfG, skin); lf.position.set(0, -.26, .08); head.add(lf);
    const gear = new THREE.Shape(), teeth = 9, bR = .96, tR = 1.24;
    for(let i = 0; i < teeth; i++){
      const step = Math.PI * 1.35 / teeth, a0 = -Math.PI * .175 + i * step;
      const p = [[a0, bR], [a0 + step * .22, bR], [a0 + step * .32, tR], [a0 + step * .68, tR], [a0 + step * .78, bR]];
      p.forEach(([a, r], j) => (i === 0 && j === 0) ? gear.moveTo(Math.cos(a) * r, Math.sin(a) * r) : gear.lineTo(Math.cos(a) * r, Math.sin(a) * r));
    }
    gear.absarc(0, 0, .82, Math.PI * 1.175, -Math.PI * .175, true); gear.closePath();
    const hG = new THREE.ExtrudeGeometry(gear, {depth: .92, bevelEnabled: true, bevelSegments: 3, bevelSize: .05, bevelThickness: .05}); hG.translate(0, .08, -.46);
    head.add(new THREE.Mesh(hG, orange));
    [-.88, .88].forEach(x => {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(.26, .26, .22, 20), navy); pod.rotation.z = Math.PI / 2; pod.position.set(x, -.08, 0); head.add(pod);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.18, .035, 10, 20), cyan); ring.rotation.y = Math.PI / 2; ring.position.set(x + (x > 0 ? .11 : -.11), -.08, 0); head.add(ring);
    });
    const visor = new THREE.Mesh(new THREE.BoxGeometry(1.18, .34, .06), holo); visor.position.set(0, -.04, .86); head.add(visor);
    const eye = (x, side) => {
      const g = new THREE.Group(); g.position.set(x, -.06, .74);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(.36, .075, .08), hair); brow.position.set(0, .21, .05); brow.rotation.z = side * -.14; g.add(brow);
      g.add(new THREE.Mesh(new THREE.BoxGeometry(.32, .22, .1), dark));
      const iris = new THREE.Mesh(new THREE.SphereGeometry(.095, 16, 16), cyan); iris.scale.set(1, 1, .45); iris.position.z = .04; g.add(iris);
      return g;
    };
    const eL = eye(-.34, -1), eR = eye(.34, 1); head.add(eL, eR);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(.08, 14, 14), skin); nose.scale.set(.85, 1.35, .95); nose.position.set(0, -.2, .78); head.add(nose);
    const smile = new THREE.CatmullRomCurve3([new THREE.Vector3(-.17, -.42, .62), new THREE.Vector3(0, -.47, .66), new THREE.Vector3(.18, -.41, .62)]);
    head.add(new THREE.Mesh(new THREE.TubeGeometry(smile, 14, .022, 8, false), M(0xb86b52, .45, .05)));
    const pi = new THREE.Group(); pi.position.set(0, .56, .52); pi.scale.setScalar(.62); head.add(pi);
    const piTop = new THREE.Shape(); piTop.moveTo(-.36, .16); piTop.lineTo(.36, .16); piTop.lineTo(.36, .28); piTop.lineTo(-.28, .28); piTop.quadraticCurveTo(-.38, .28, -.4, .14); piTop.closePath();
    pi.add(new THREE.Mesh(new THREE.ExtrudeGeometry(piTop, {depth: .08, bevelEnabled: false}), navy));
    [-.15, .15].forEach(x => { const l = new THREE.Mesh(new THREE.BoxGeometry(.11, .5, .09), navy); l.position.set(x, -.05, .04); pi.add(l); });

    // torso, belt, chest logo
    const torso = new THREE.Group(); torso.position.y = .25; mascot.add(torso);
    const chG = new THREE.CylinderGeometry(.98, .68, 1.55, 22); chG.scale(1.12, 1, .72); torso.add(new THREE.Mesh(chG, navy));
    const colM = orange.clone(); colM.side = THREE.DoubleSide;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(.56, .62, .28, 22, 1, true), colM); col.position.y = .82; torso.add(col);
    const btG = new THREE.CylinderGeometry(.69, .72, .22, 22); btG.scale(1.12, 1, .74); const belt = new THREE.Mesh(btG, orange); belt.position.y = -.74; torso.add(belt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(.32, .26, .14), dark); buckle.position.set(0, -.74, .52); torso.add(buckle);
    const core = new THREE.Mesh(new THREE.BoxGeometry(.16, .12, .16), cyan); core.position.set(0, -.74, .53); torso.add(core);
    const zip = new THREE.Mesh(new THREE.BoxGeometry(.08, 1.48, .08), orange); zip.position.set(0, .02, .64); torso.add(zip);
    const badgeTex = (() => {
      const c = document.createElement('canvas'); c.width = 256; c.height = 160; const x = c.getContext('2d');
      x.fillStyle = '#f8f9fc'; x.fillRect(0, 0, 256, 160); x.lineWidth = 10; x.strokeStyle = '#f47916'; x.strokeRect(5, 5, 246, 150);
      x.fillStyle = '#1e205a'; x.font = '900 68px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('K', 58, 64); x.fillText('M', 198, 64);
      x.fillStyle = '#f47916'; x.beginPath(); x.arc(128, 62, 38, 0, 7); x.fill(); x.fillStyle = '#f8f9fc'; x.beginPath(); x.arc(128, 62, 22, 0, 7); x.fill();
      x.fillStyle = '#1e205a'; x.font = 'bold 34px Georgia'; x.fillText('π', 128, 64); x.font = '800 20px Arial'; x.fillText('KUMAR MATH', 128, 128);
      const t = new THREE.CanvasTexture(c); if(THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    const badge = new THREE.Group(); badge.position.set(.46, .32, .62); badge.rotation.set(-.08, .28, 0); torso.add(badge);
    badge.add(new THREE.Mesh(new THREE.BoxGeometry(.56, .36, .045), orange));
    const bf = new THREE.Mesh(new THREE.PlaneGeometry(.52, .325), new THREE.MeshStandardMaterial({map: badgeTex, roughness: .25, metalness: .1})); bf.position.z = .024; badge.add(bf);
    const pgG = new THREE.CylinderGeometry(.7, .64, .42, 22); pgG.scale(1.1, 1, .72); const pelvis = new THREE.Mesh(pgG, navy); pelvis.position.y = -1.04; torso.add(pelvis);

    // arms (right hand holds the holographic ruler)
    const arm = isLeft => {
      const s = isLeft ? -1 : 1, sh = new THREE.Group(); sh.position.set(s * 1.15, .52, 0);
      const pd = new THREE.Mesh(new THREE.SphereGeometry(.36, 18, 18), orange); pd.scale.set(1.12, .95, .95); sh.add(pd);
      const up = new THREE.Mesh(new THREE.CylinderGeometry(.25, .22, .82, 18), navy); up.position.set(s * .16, -.42, 0); up.rotation.z = s * .22; sh.add(up);
      const el = new THREE.Group(); el.position.set(s * .28, -.82, .05); sh.add(el);
      el.add(new THREE.Mesh(new THREE.SphereGeometry(.21, 14, 14), dark));
      const fa = new THREE.Mesh(new THREE.CylinderGeometry(.23, .19, .78, 18), orange); fa.position.set(0, -.38, .18); fa.rotation.x = -.45; el.add(fa);
      const hand = new THREE.Group(); hand.position.set(0, -.76, .36); el.add(hand);
      hand.add(new THREE.Mesh(new THREE.BoxGeometry(.3, .3, .32), dark));
      return {sh, el, hand};
    };
    const aL = arm(true), aR = arm(false); torso.add(aL.sh, aR.sh);
    const ruler = new THREE.Group(); ruler.position.set(.08, .36, .22); ruler.rotation.z = -.25; aR.hand.add(ruler);
    ruler.add(new THREE.Mesh(new THREE.BoxGeometry(.34, 1.55, .04), holo));
    for(let i = -6; i <= 6; i++){ const tk = new THREE.Mesh(new THREE.BoxGeometry(i % 2 === 0 ? .15 : .08, .022, .05), cyan); tk.position.set(-.08, i * .105, 0); ruler.add(tk); }

    // legs and boots
    const leg = x => {
      const g = new THREE.Group(); g.position.set(x, -1, 0);
      const th = new THREE.Mesh(new THREE.CylinderGeometry(.32, .26, .85, 18), navy); th.position.y = -.35; g.add(th);
      const kn = new THREE.Mesh(new THREE.BoxGeometry(.46, .32, .48), orange); kn.position.set(0, -.78, .08); g.add(kn);
      const shn = new THREE.Mesh(new THREE.CylinderGeometry(.26, .23, .78, 18), navy); shn.position.y = -1.18; g.add(shn);
      const bu = new THREE.Mesh(new THREE.BoxGeometry(.54, .42, .76), orange); bu.position.set(0, -1.64, .1); g.add(bu);
      const bt = new THREE.Mesh(new THREE.CylinderGeometry(.25, .27, .42, 18), orange); bt.rotation.z = Math.PI / 2; bt.position.set(0, -1.66, .36); g.add(bt);
      const so = new THREE.Mesh(new THREE.BoxGeometry(.58, .14, .92), dark); so.position.set(0, -1.86, .16); g.add(so);
      return g;
    };
    const legL = leg(-.44), legR = leg(.44); mascot.add(legL, legR);

    // floating math shapes and a little book (student things)
    const floats = [];
    [[new THREE.TorusGeometry(.18, .05, 10, 20), [-1.95, 2.1, -.3], holo], [new THREE.OctahedronGeometry(.2), [1.95, 1.9, .2], orange],
     [new THREE.TetrahedronGeometry(.22), [-2.0, -.2, .4], holo], [new THREE.BoxGeometry(.24, .24, .24), [1.95, -.4, -.2], orange]].forEach(([g, p, m], i) => {
      const mesh = new THREE.Mesh(g, m); mesh.position.set(...p); scene.add(mesh); floats.push({mesh, y: p[1], sp: 1.2 + i * .15, ph: i * 1.5});
    });
    const book = new THREE.Group(); book.position.set(-2.05, 1.0, .3); scene.add(book);
    const pageM = M(0xffffff, .6, 0);
    [-1, 1].forEach(s => { const pg = new THREE.Mesh(new THREE.BoxGeometry(.32, .42, .03), pageM); pg.position.x = s * .16; pg.rotation.y = s * -.35; book.add(pg); });
    const cover = new THREE.Mesh(new THREE.BoxGeometry(.7, .46, .02), M(0x1e205a, .4, .1)); cover.position.z = -.04; book.add(cover);
    floats.push({mesh: book, y: 1.0, sp: 1.0, ph: 2.2, book: true});

    // actions: wave (salute), nod, hop, think
    let action = '', actT = 0;
    act = name => { action = name; actT = name === 'hop' ? .8 : name === 'spin' ? 1 : 1.6; };
    let faceYaw = 0;

    // drag sideways to turn him; tap to talk
    let drag = null, yaw = 0, yawV = 0;
    box.addEventListener('pointerdown', e => { if(e.target.closest('.mx')) return; drag = {x: e.clientX, moved: 0}; box.classList.add('drag'); box.setPointerCapture(e.pointerId); });
    box.addEventListener('pointermove', e => { if(!drag) return; const dx = e.clientX - drag.x; drag.x = e.clientX; drag.moved += Math.abs(dx); yaw += dx * .03; yawV = dx * .03; });
    box.addEventListener('pointerup', () => { const tap = drag && drag.moved < 6; drag = null; box.classList.remove('drag'); if(tap) hello(); });
    box.addEventListener('pointercancel', () => { drag = null; box.classList.remove('drag'); });

    // loop: about 30 frames a second, paused when hidden
    const clock = new THREE.Clock(); let last = 0;
    function frame(now){
      requestAnimationFrame(frame);
      if(box.hidden || document.hidden || now - last < 33) return;
      last = now;
      const dt = Math.min(.05, clock.getDelta()), t = clock.getElapsedTime();
      const hov = reduce ? 0 : Math.sin(t * 2.2) * .06;
      mascot.position.y = .25 + hov; shadow.scale.setScalar(1 - hov * .8);
      if(!drag){ yawV *= .92; yaw += yawV; yaw *= .97; }
      faceYaw += (mv.face - faceYaw) * .12;
      const w = mv.walk, looking = performance.now() < look.until;
      mascot.rotation.y = yaw + faceYaw + (reduce ? 0 : Math.sin(t * .5) * .18 * (1 - w));
      head.rotation.y = looking ? look.x * .7 : (reduce ? 0 : Math.sin(t * .85) * .14); head.rotation.x = looking ? look.y * .35 : 0; head.rotation.z = Math.cos(t) * .03;
      // walking: legs and arms swing, body bobs
      const sw = Math.sin(t * 11) * .6 * w;
      legL.rotation.x = sw; legR.rotation.x = -sw; aL.sh.rotation.x = -sw * .7; aR.sh.rotation.x = sw * .7;
      mascot.position.y += Math.abs(Math.sin(t * 11)) * .14 * w;
      const blink = (t % 4.5) > 4.35 ? .1 : 1; eL.scale.y = eR.scale.y = blink;
      aL.sh.rotation.z = -.18 + Math.sin(t * 2.2) * .05; aL.el.rotation.x = -.35; aR.sh.rotation.z = .28; aR.el.rotation.x = -.75;
      if(actT > 0){
        actT -= dt;
        if(action === 'wave'){ aL.sh.rotation.z = -2.35 + Math.sin(t * 15) * .28; aL.el.rotation.x = -.8; }
        else if(action === 'nod'){ head.rotation.x = Math.sin(t * 9) * .18; }
        else if(action === 'hop'){ mascot.position.y += Math.sin((.8 - actT) / .8 * Math.PI) * .45; }
        else if(action === 'think'){ aL.sh.rotation.z = -1.2; aL.el.rotation.x = -1.6; head.rotation.z = .12; }
        else if(action === 'spin'){ mascot.rotation.y += (1 - Math.max(0, actT)) * Math.PI * 2; mascot.position.y += Math.sin((1 - actT) * Math.PI) * .3; }
        else if(action === 'cheer'){ aL.sh.rotation.z = -2.5 + Math.sin(t * 12) * .2; aR.sh.rotation.z = 2.5 - Math.sin(t * 12) * .2; aR.el.rotation.x = -.3; mascot.position.y += Math.abs(Math.sin(t * 8)) * .2; }
      }
      ruler.position.y = .36 + Math.sin(t * 3.2) * .05; ruler.rotation.y = Math.sin(t * 1.5) * .25;
      floats.forEach(f => { f.mesh.position.y = f.y + Math.sin(t * f.sp + f.ph) * .16; if(!f.book){ f.mesh.rotation.x += .012; f.mesh.rotation.y += .018; } else f.mesh.rotation.y = Math.sin(t) * .4; });
      renderer.render(scene, camera);
    }
    requestAnimationFrame(frame);
    // a random small action every few seconds so he always feels alive
    if(!reduce) setInterval(() => { if(!actT && !box.hidden && !document.hidden) act(['wave', 'nod', 'hop', 'think'][Math.floor(Math.random() * 4)]); }, 7000);
  }

  // follow the app's screens
  const goPrev = window.go;
  window.go = function(){ const r = goPrev.apply(this, arguments); try{ sync(); if(bubble && !bubble.querySelector('form')) closeBubble(); }catch(e){} return r; };
  new MutationObserver(sync).observe(document.getElementById('app'), {childList: true});
  sync();
  // load the 3D after the app is ready, then show a tip now and then
  const boot = () => setTimeout(() => { start(); setTimeout(() => { tip(); setInterval(tip, 45000); }, 6000); }, 1200);
  if(document.readyState === 'complete') boot(); else addEventListener('load', boot);
  window.KM_MASCOT = {hello, hide: () => { hidden = true; sync(); }};
})();
