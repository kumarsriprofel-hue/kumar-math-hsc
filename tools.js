/* Kumar Math: free study tools. Every tool opens inside the app.
   All are free websites run by their own owners; we only link to them. */
(function(){
  'use strict';
  if(typeof VIEWS === 'undefined') return;

  // Every tool opens inside the app. view: a screen of our own; url: a site shown in the in-app viewer.
  // Sites that refuse to be shown inside other apps (Wolfram|Alpha, Duolingo, Programiz, W3Schools, MolView's main page)
  // were swapped for free alternatives that allow it.
  const TOOLS = [
    {id:'solver',    cat:'math', inApp:true, view:'solver', name:'Kumar Math Solver', bn:'কুমার ম্যাথ সলভার',
     en:'Type any maths problem; two AIs solve it step by step.', bnd:'যেকোনো অঙ্ক লেখো; দুটি AI ধাপে ধাপে সমাধান করে।', color:'#4F46E5'},
    {id:'desmos',    cat:'math', inApp:true,  url:'https://www.desmos.com/calculator', name:'Desmos Graphing Calculator', bn:'ডেসমস গ্রাফিং ক্যালকুলেটর',
     en:'Plot any equation, sliders, tables and regressions.', bnd:'যেকোনো সমীকরণের গ্রাফ, স্লাইডার ও টেবিল।', color:'#2F7D32'},
    {id:'desmos-sci',cat:'math', inApp:true,  url:'https://www.desmos.com/scientific', name:'Desmos Scientific Calculator', bn:'ডেসমস সায়েন্টিফিক ক্যালকুলেটর',
     en:'A free scientific calculator for exams practice.', bnd:'পরীক্ষার অনুশীলনের জন্য সায়েন্টিফিক ক্যালকুলেটর।', color:'#2F7D32'},
    {id:'geogebra',  cat:'math', inApp:true,  url:'https://www.geogebra.org/calculator', name:'GeoGebra', bn:'জিওজেব্রা',
     en:'Geometry, algebra, 3D graphs and constructions.', bnd:'জ্যামিতি, বীজগণিত, ত্রিমাত্রিক গ্রাফ।', color:'#5B4BB7'},
    {id:'mathway',   cat:'math', inApp:true,  url:'https://www.mathway.com/Algebra', name:'Mathway', bn:'ম্যাথওয়ে',
     en:'Maths problem solver for algebra, calculus and more.', bnd:'বীজগণিত, ক্যালকুলাসসহ অঙ্ক সমাধানকারী।', color:'#D9480F'},
    {id:'phet',      cat:'science', inApp:true, url:'https://phet.colorado.edu/sims/html/projectile-motion/latest/projectile-motion_all.html', name:'PhET Simulations', bn:'PhET সিমুলেশন',
     en:'Interactive physics and chemistry experiments.', bnd:'পদার্থ ও রসায়নের ইন্টারঅ্যাকটিভ পরীক্ষা।', color:'#1971C2',
     sims:[['Projectile Motion','প্রক্ষেপ্য গতি','projectile-motion'],['Circuit Construction Kit','বর্তনী তৈরি','circuit-construction-kit-dc'],
           ['Wave on a String','সুতায় তরঙ্গ','wave-on-a-string'],['Build an Atom','পরমাণু তৈরি','build-an-atom'],['pH Scale','pH স্কেল','ph-scale'],
           ['Gravity and Orbits','মহাকর্ষ ও কক্ষপথ','gravity-and-orbits'],['Pendulum Lab','দোলক ল্যাব','pendulum-lab'],['Balancing Chemical Equations','রাসায়নিক সমীকরণ সমতা','balancing-chemical-equations'],
           ['Bending Light','আলোর প্রতিসরণ','bending-light'],['Gas Properties','গ্যাসের ধর্ম','gas-properties']]},
    {id:'ptable',    cat:'science', inApp:true, url:'https://ptable.com/?lang=en', name:'Periodic Table (Ptable)', bn:'পর্যায় সারণি',
     en:'Interactive periodic table with properties and orbitals.', bnd:'মৌলের ধর্ম ও অরবিটালসহ পর্যায় সারণি।', color:'#C2255C'},
    {id:'falstad',   cat:'science', inApp:true, url:'https://www.falstad.com/circuit/circuitjs.html', name:'Circuit Simulator', bn:'সার্কিট সিমুলেটর',
     en:'Build and run electric circuits live.', bnd:'বৈদ্যুতিক বর্তনী বানিয়ে চালিয়ে দেখো।', color:'#E67700'},
    {id:'molview',   cat:'science', inApp:true, url:'https://embed.molview.org/v1/?mode=balls&cid=2519', name:'MolView 3D Molecules', bn:'মলভিউ ৩D অণু',
     en:'Rotate molecules in 3D.', bnd:'অণুর ত্রিমাত্রিক গঠন ঘুরিয়ে দেখো।', color:'#0C8599',
     mols:[['Water','পানি',962],['Carbon dioxide','কার্বন ডাইঅক্সাইড',280],['Methane','মিথেন',297],['Ethanol','ইথানল',702],
           ['Benzene','বেনজিন',241],['Glucose','গ্লুকোজ',5793],['Ammonia','অ্যামোনিয়া',222],['Caffeine','ক্যাফেইন',2519]]},
    {id:'khan',      cat:'learn', inApp:true, url:'https://www.youtube-nocookie.com/embed/videoseries?list=UU4a-Gbdw7vOaccHmFo40b9g', name:'Khan Academy Videos', bn:'খান একাডেমি ভিডিও',
     en:'Free video lessons in maths and science.', bnd:'গণিত ও বিজ্ঞানের ফ্রি ভিডিও পাঠ।', color:'#14BF96'},
    {id:'nctb',      cat:'learn', inApp:true, url:'https://ebook.nctb.gov.bd/', name:'NCTB e-Books', bn:'এনসিটিবি ই-বুক',
     en:'Official Bangladesh textbooks, Class 1 to 12.', bnd:'প্রথম থেকে দ্বাদশ শ্রেণির সরকারি পাঠ্যবই।', color:'#006A4E'},
    {id:'wiki',      cat:'learn', inApp:true, url:'https://en.m.wikipedia.org/', bnUrl:'https://bn.m.wikipedia.org/', name:'Wikipedia', bn:'উইকিপিডিয়া',
     en:'Free encyclopedia in English and Bangla.', bnd:'বাংলা ও ইংরেজিতে মুক্ত বিশ্বকোষ।', color:'#495057'},
    {id:'mitocw',    cat:'learn', inApp:true, url:'https://ocw.mit.edu/', name:'MIT OpenCourseWare', bn:'MIT ওপেনকোর্সওয়্যার',
     en:'Free university courses for advanced learners.', bnd:'অগ্রসর শিক্ষার্থীদের জন্য ফ্রি বিশ্ববিদ্যালয় কোর্স।', color:'#A61E4D'},
    {id:'bbcle',     cat:'lang', inApp:true, url:'https://www.bbc.co.uk/learningenglish/', name:'BBC Learning English', bn:'বিবিসি লার্নিং ইংলিশ',
     en:'Free English lessons, grammar and pronunciation.', bnd:'ফ্রি ইংরেজি পাঠ, গ্রামার ও উচ্চারণ।', color:'#B80000'},
    {id:'dict',      cat:'lang', inApp:true, url:'https://en.m.wiktionary.org/', bnUrl:'https://bn.m.wiktionary.org/', name:'Wiktionary Dictionary', bn:'উইকিঅভিধান',
     en:'Free dictionary with meanings, examples and translations.', bnd:'অর্থ, উদাহরণ ও অনুবাদসহ ফ্রি অভিধান।', color:'#364FC7'},
    {id:'python',    cat:'code', inApp:true, url:'https://onecompiler.com/embed/python', name:'Python Online Compiler', bn:'পাইথন অনলাইন কম্পাইলার',
     en:'Write and run Python code right here.', bnd:'এখানেই পাইথন কোড লিখে চালাও।', color:'#3B5BDB'},
    {id:'webplay',   cat:'code', inApp:true, url:'https://onecompiler.com/embed/html', name:'Web Playground (HTML, CSS, JS)', bn:'ওয়েব প্লেগ্রাউন্ড',
     en:'Write HTML, CSS and JavaScript and see it live.', bnd:'HTML, CSS, JavaScript লিখে সাথে সাথে দেখো।', color:'#04AA6D'},
    {id:'devdocs',   cat:'code', inApp:true, url:'https://devdocs.io/', name:'DevDocs', bn:'ডেভডকস',
     en:'Programming reference for Python, JavaScript, C and more.', bnd:'পাইথন, জাভাস্ক্রিপ্ট, সি-সহ প্রোগ্রামিং রেফারেন্স।', color:'#1F2937'},
    {id:'excalidraw',cat:'study', inApp:true, url:'https://excalidraw.com/', name:'Whiteboard (Excalidraw)', bn:'হোয়াইটবোর্ড',
     en:'Draw diagrams and solve problems by hand.', bnd:'হাতে এঁকে চিত্র ও অঙ্ক করো।', color:'#6741D9'},
    {id:'pomofocus', cat:'study', inApp:true, url:'https://pomofocus.io/', name:'Pomodoro Study Timer', bn:'পোমোডোরো টাইমার',
     en:'25-minute focus timer with breaks.', bnd:'২৫ মিনিট পড়া, ৫ মিনিট বিরতির টাইমার।', color:'#BA4949'}
  ];
  const ALIAS = {wolfram: 'solver', duolingo: 'bbcle', w3: 'webplay'};   // old ids still used in saved links
  const CATS = [
    ['math', 'Maths & graphing', 'গণিত ও গ্রাফ'], ['science', 'Science labs', 'বিজ্ঞান ল্যাব'], ['learn', 'Free courses & books', 'ফ্রি কোর্স ও বই'],
    ['lang', 'Languages', 'ভাষা'], ['code', 'Coding', 'প্রোগ্রামিং'], ['study', 'Study helpers', 'পড়ার সহায়ক']
  ];
  const byId = id => TOOLS.find(t => t.id === (ALIAS[id] || id));
  const nm = t => tl(t.name, t.bn);
  const urlOf = t => (KM_LANG === 'bn' && t.bnUrl) ? t.bnUrl : t.url;
  const logo = t => `<span class="tl-logo" style="background:${t.color}">${esc((t.name.match(/[A-Z0-9]/g) || [t.name[0]]).slice(0, 2).join(''))}</span>`;

  const css = document.createElement('style');
  css.textContent = `
.tl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}
.tl-card{display:flex;gap:12px;align-items:flex-start;text-align:left;background:var(--surface);border:1px solid color-mix(in srgb,var(--line) 70%,transparent);border-radius:18px;padding:14px;min-height:84px;cursor:pointer;color:var(--ink);box-shadow:var(--shadow-sm)}
.tl-card:hover{border-color:var(--brand);transform:translateY(-2px);box-shadow:var(--shadow)}
.tl-card b{display:block;color:var(--navy);font-size:15px;font-weight:800}
.tl-card small{display:block;color:var(--muted);font-size:12.5px;line-height:1.35;margin-top:2px}
.tl-card .tl-ext{font-size:11px;color:var(--accent);font-weight:700;margin-top:4px;display:block}
.tl-logo{flex:none;width:46px;height:46px;border-radius:14px;box-shadow:0 4px 12px rgba(0,0,0,.12);background-image:linear-gradient(135deg,rgba(255,255,255,.25),rgba(255,255,255,0)) !important;display:grid;place-items:center;color:#fff;font:700 13px var(--font-display)}
.tl-frame{width:100%;height:calc(100vh - 250px);min-height:420px;border:1px solid var(--line);border-radius:20px;background:#fff;box-shadow:var(--shadow)}
.tl-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between}
.tl-sims{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px}
.tl-sims button{flex:none;border:1px solid var(--line);background:var(--surface);border-radius:999px;padding:6px 14px;min-height:38px;font-weight:700;font-size:13px}
.tl-sims button[aria-pressed="true"]{background:var(--brand);color:var(--on-brand);border-color:var(--brand)}
.tl-wrap{position:relative}
.tl-wrap.on{position:fixed;inset:0;z-index:60;background:#000;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)}
.tl-wrap.on .tl-frame{height:100%;min-height:0;border:0;border-radius:0}
.tl-close{display:none;position:absolute;top:calc(10px + env(safe-area-inset-top,0px));right:10px;z-index:2;border:0;border-radius:999px;padding:8px 14px;background:rgba(20,22,58,.85);color:#fff;font-weight:700;min-height:40px}
.tl-wrap.on .tl-close{display:block}
body.tl-fs .kn,body.tl-fs .kai-fab{display:none!important}
.tl-out{color:var(--brand);font-weight:700}
.tl-row{display:flex;gap:12px;overflow-x:auto;padding:4px 2px 10px;margin:-4px -2px 0;scroll-snap-type:x mandatory;scrollbar-width:none}
.tl-row::-webkit-scrollbar{display:none}
.tl-row .tl-card{flex:0 0 210px;scroll-snap-align:start}
`;
  document.head.appendChild(css);

  function card(t){
    return `<button class="tl-card" data-tool="${t.id}">${logo(t)}<span style="min-width:0"><b>${esc(nm(t))}</b><small>${esc(tl(t.en, t.bnd))}</small></span></button>`;
  }
  function openTool(id){
    const t = byId(id); if(!t) return;
    if(t.view) go(t.view); else go('tool', {id: t.id});
  }
  function wire(root){ root.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => openTool(b.dataset.tool)); }

  VIEWS.tools = function(){
    app.innerHTML = `
    <section class="page-hero" style="--c:#0EA5A4"><span class="pic">🧰</span><div style="min-width:0">
      <div class="eyebrow">${tl('Free study tools', 'ফ্রি পড়ার টুলস')}</div>
      <h1>${tl('Calculators, labs and free courses', 'ক্যালকুলেটর, ল্যাব ও ফ্রি কোর্স')}</h1>
      <p>${tl(`${TOOLS.length} free tools, all inside the app.`, `${bn(TOOLS.length)}টি ফ্রি টুল, সবই অ্যাপের ভেতরে।`)}</p></div>
    </section>
    ${CATS.map(([c, en, b]) => `<section style="display:flex;flex-direction:column;gap:10px"><h2>${tl(en, b)}</h2><div class="tl-grid">${TOOLS.filter(t => t.cat === c).map(card).join('')}</div></section>`).join('')}
    <div class="msg">${tl('These tools are free websites run by their own owners. Kumar Math shows them inside the app.', 'এই টুলগুলো তাদের নিজস্ব মালিকদের ফ্রি ওয়েবসাইট; Kumar Math এগুলো অ্যাপের ভেতরে দেখায়।')}</div>`;
    wire(app);
  };

  VIEWS.tool = function({id, sim}){
    const t = byId(id); if(!t){ go('tools', undefined, false); return; }
    if(t.view){ go(t.view, undefined, false); return; }
    let url = urlOf(t), chips = '';
    if(t.sims){
      const s = sim || t.sims[0][2]; url = `https://phet.colorado.edu/sims/html/${s}/latest/${s}_all.html${KM_LANG === 'bn' ? '?locale=bn' : ''}`;
      chips = t.sims.map(([en, b, slug]) => `<button data-sim="${slug}" aria-pressed="${slug === s}">${esc(tl(en, b))}</button>`).join('');
    }
    if(t.mols){
      const c = sim || '2519'; url = `https://embed.molview.org/v1/?mode=balls&cid=${encodeURIComponent(c)}`;
      chips = t.mols.map(([en, b, cid]) => `<button data-sim="${cid}" aria-pressed="${String(cid) === String(c)}">${esc(tl(en, b))}</button>`).join('');
    }
    app.innerHTML = `
    <section class="tl-bar">
      <div style="min-width:0;display:flex;gap:12px;align-items:center">${logo(t)}<div style="min-width:0"><div class="eyebrow">${tl('Tool', 'টুল')}</div><h2>${esc(nm(t))}</h2></div></div>
      <button class="btn" id="tlFull">⛶ ${tl('Full screen', 'পুরো স্ক্রিন')}</button>
    </section>
    ${chips ? `<div class="tl-sims" role="group" aria-label="${tl('Choose', 'বেছে নাও')}">${chips}</div>` : ''}
    <div class="tl-wrap" id="tlWrap">
      <iframe class="tl-frame" src="${esc(url)}" title="${esc(nm(t))}" allow="fullscreen; clipboard-write; autoplay; encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" loading="eager"></iframe>
      <button class="tl-close" id="tlClose" type="button">✕ ${tl('Close full screen', 'পুরো স্ক্রিন বন্ধ')}</button>
    </div>
    <div class="msg">${tl(`${t.name} is a free website by its own owner, shown inside Kumar Math.`, `${t.bn} একটি ফ্রি ওয়েবসাইট, Kumar Math-এর ভেতরে দেখানো হচ্ছে।`)} <a href="${esc(url)}" target="_blank" rel="noopener" class="tl-out">${tl('Not loading? Open in browser', 'খুলছে না? ব্রাউজারে খোলো')}</a></div>`;
    app.querySelectorAll('[data-sim]').forEach(b => b.onclick = () => { cur.arg = {id, sim: b.dataset.sim}; VIEWS.tool(cur.arg); });
    const wrap = document.getElementById('tlWrap');
    const exit = () => { wrap.classList.remove('on'); document.body.classList.remove('tl-fs'); if(document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
    document.getElementById('tlFull').onclick = () => {
      wrap.classList.add('on'); document.body.classList.add('tl-fs');
      if(wrap.requestFullscreen) wrap.requestFullscreen().catch(() => {});
    };
    document.getElementById('tlClose').onclick = exit;
    document.onfullscreenchange = () => { if(!document.fullscreenElement && wrap.classList.contains('on')) exit(); };
  };

  // Used by the home page and subject pages.
  window.KM_TOOLS = {
    list: TOOLS, open: openTool, wire,
    row: ids => `<div class="tl-row">${ids.map(byId).filter(Boolean).filter((t, i, a) => a.indexOf(t) === i).map(card).join('')}</div>`
  };
})();
