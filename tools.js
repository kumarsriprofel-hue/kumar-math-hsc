/* Kumar Math: free study tools. Tools that allow embedding open inside the app; the rest open in the browser.
   All are free websites run by their own owners; we only link to them. */
(function(){
  'use strict';
  if(typeof VIEWS === 'undefined') return;

  // inApp: true = shown inside the app in a frame (the site allows it); false = opens in the browser.
  const TOOLS = [
    {id:'desmos',    cat:'math', inApp:true,  url:'https://www.desmos.com/calculator', name:'Desmos Graphing Calculator', bn:'ডেসমস গ্রাফিং ক্যালকুলেটর',
     en:'Plot any equation, sliders, tables and regressions.', bnd:'যেকোনো সমীকরণের গ্রাফ, স্লাইডার ও টেবিল।', color:'#2F7D32'},
    {id:'desmos-sci',cat:'math', inApp:true,  url:'https://www.desmos.com/scientific', name:'Desmos Scientific Calculator', bn:'ডেসমস সায়েন্টিফিক ক্যালকুলেটর',
     en:'A free scientific calculator for exams practice.', bnd:'পরীক্ষার অনুশীলনের জন্য সায়েন্টিফিক ক্যালকুলেটর।', color:'#2F7D32'},
    {id:'geogebra',  cat:'math', inApp:true,  url:'https://www.geogebra.org/calculator', name:'GeoGebra', bn:'জিওজেব্রা',
     en:'Geometry, algebra, 3D graphs and constructions.', bnd:'জ্যামিতি, বীজগণিত, ত্রিমাত্রিক গ্রাফ।', color:'#5B4BB7'},
    {id:'wolfram',   cat:'math', inApp:false, url:'https://www.wolframalpha.com/', name:'Wolfram|Alpha', bn:'উলফ্রাম আলফা',
     en:'Compute answers to maths and science questions.', bnd:'গণিত ও বিজ্ঞানের হিসাব ও উত্তর।', color:'#D9480F'},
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
    {id:'molview',   cat:'science', inApp:false, url:'https://molview.org/', name:'MolView', bn:'মলভিউ',
     en:'See molecules in 3D.', bnd:'অণুর ত্রিমাত্রিক গঠন দেখো।', color:'#0C8599'},
    {id:'khan',      cat:'learn', inApp:false, url:'https://www.khanacademy.org/', name:'Khan Academy', bn:'খান একাডেমি',
     en:'Free lessons and exercises for every class.', bnd:'সব ক্লাসের ফ্রি পাঠ ও অনুশীলন।', color:'#14BF96'},
    {id:'nctb',      cat:'learn', inApp:false, url:'https://ebook.nctb.gov.bd/', name:'NCTB e-Books', bn:'এনসিটিবি ই-বুক',
     en:'Official Bangladesh textbooks, Class 1 to 12.', bnd:'প্রথম থেকে দ্বাদশ শ্রেণির সরকারি পাঠ্যবই।', color:'#006A4E'},
    {id:'wiki',      cat:'learn', inApp:false, url:'https://en.m.wikipedia.org/', bnUrl:'https://bn.m.wikipedia.org/', name:'Wikipedia', bn:'উইকিপিডিয়া',
     en:'Free encyclopedia in English and Bangla.', bnd:'বাংলা ও ইংরেজিতে মুক্ত বিশ্বকোষ।', color:'#495057'},
    {id:'mitocw',    cat:'learn', inApp:false, url:'https://ocw.mit.edu/', name:'MIT OpenCourseWare', bn:'MIT ওপেনকোর্সওয়্যার',
     en:'Free university courses for advanced learners.', bnd:'অগ্রসর শিক্ষার্থীদের জন্য ফ্রি বিশ্ববিদ্যালয় কোর্স।', color:'#A61E4D'},
    {id:'duolingo',  cat:'lang', inApp:false, url:'https://www.duolingo.com/', name:'Duolingo', bn:'ডুওলিঙ্গো',
     en:'Learn English and other languages in short games.', bnd:'ছোট ছোট খেলায় ইংরেজি ও অন্য ভাষা শেখো।', color:'#58CC02'},
    {id:'dict',      cat:'lang', inApp:true, url:'https://www.wordreference.com/', name:'WordReference Dictionary', bn:'ওয়ার্ডরেফারেন্স ডিকশনারি',
     en:'English dictionary with meanings and examples.', bnd:'অর্থ ও উদাহরণসহ ইংরেজি অভিধান।', color:'#364FC7'},
    {id:'python',    cat:'code', inApp:false, url:'https://www.programiz.com/python-programming/online-compiler/', name:'Python Online Compiler', bn:'পাইথন অনলাইন কম্পাইলার',
     en:'Write and run Python code in your browser.', bnd:'ব্রাউজারেই পাইথন কোড লিখে চালাও।', color:'#3B5BDB'},
    {id:'w3',        cat:'code', inApp:false, url:'https://www.w3schools.com/', name:'W3Schools', bn:'ডব্লিউথ্রি স্কুলস',
     en:'Learn HTML, CSS, JavaScript, Python and SQL.', bnd:'HTML, CSS, JavaScript, Python শেখো।', color:'#04AA6D'},
    {id:'excalidraw',cat:'study', inApp:true, url:'https://excalidraw.com/', name:'Whiteboard (Excalidraw)', bn:'হোয়াইটবোর্ড',
     en:'Draw diagrams and solve problems by hand.', bnd:'হাতে এঁকে চিত্র ও অঙ্ক করো।', color:'#6741D9'},
    {id:'pomofocus', cat:'study', inApp:true, url:'https://pomofocus.io/', name:'Pomodoro Study Timer', bn:'পোমোডোরো টাইমার',
     en:'25-minute focus timer with breaks.', bnd:'২৫ মিনিট পড়া, ৫ মিনিট বিরতির টাইমার।', color:'#BA4949'}
  ];
  const CATS = [
    ['math', 'Maths & graphing', 'গণিত ও গ্রাফ'], ['science', 'Science labs', 'বিজ্ঞান ল্যাব'], ['learn', 'Free courses & books', 'ফ্রি কোর্স ও বই'],
    ['lang', 'Languages', 'ভাষা'], ['code', 'Coding', 'প্রোগ্রামিং'], ['study', 'Study helpers', 'পড়ার সহায়ক']
  ];
  const byId = id => TOOLS.find(t => t.id === id);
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
.tl-row{display:flex;gap:12px;overflow-x:auto;padding:4px 2px 10px;margin:-4px -2px 0;scroll-snap-type:x mandatory;scrollbar-width:none}
.tl-row::-webkit-scrollbar{display:none}
.tl-row .tl-card{flex:0 0 210px;scroll-snap-align:start}
`;
  document.head.appendChild(css);

  function card(t){
    return `<button class="tl-card" data-tool="${t.id}">${logo(t)}<span style="min-width:0"><b>${esc(nm(t))}</b><small>${esc(tl(t.en, t.bnd))}</small>${t.inApp ? '' : `<span class="tl-ext">${tl('Opens in browser ↗', 'ব্রাউজারে খুলবে ↗')}</span>`}</span></button>`;
  }
  function openTool(id){
    const t = byId(id); if(!t) return;
    if(t.inApp) go('tool', {id});
    else window.open(urlOf(t), '_blank', 'noopener');
  }
  function wire(root){ root.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => openTool(b.dataset.tool)); }

  VIEWS.tools = function(){
    app.innerHTML = `
    <section class="page-hero" style="--c:#0EA5A4"><span class="pic">🧰</span><div style="min-width:0">
      <div class="eyebrow">${tl('Free study tools', 'ফ্রি পড়ার টুলস')}</div>
      <h1>${tl('Calculators, labs and free courses', 'ক্যালকুলেটর, ল্যাব ও ফ্রি কোর্স')}</h1>
      <p>${tl(`${TOOLS.length} free websites in one place. Most open right inside the app.`, `${bn(TOOLS.length)}টি ফ্রি ওয়েবসাইট এক জায়গায়। বেশিরভাগ অ্যাপের ভেতরেই খোলে।`)}</p></div>
    </section>
    ${CATS.map(([c, en, b]) => `<section style="display:flex;flex-direction:column;gap:10px"><h2>${tl(en, b)}</h2><div class="tl-grid">${TOOLS.filter(t => t.cat === c).map(card).join('')}</div></section>`).join('')}
    <div class="msg">${tl('These tools are free websites run by their own owners. Kumar Math only links to them.', 'এই টুলগুলো তাদের নিজস্ব মালিকদের ফ্রি ওয়েবসাইট; Kumar Math শুধু লিংক দেয়।')}</div>`;
    wire(app);
  };

  VIEWS.tool = function({id, sim}){
    const t = byId(id); if(!t){ go('tools', undefined, false); return; }
    let url = urlOf(t);
    if(t.sims){ const s = sim || t.sims[0][2]; url = `https://phet.colorado.edu/sims/html/${s}/latest/${s}_all.html${KM_LANG === 'bn' ? '?locale=bn' : ''}`; }
    app.innerHTML = `
    <section class="tl-bar">
      <div style="min-width:0"><div class="eyebrow">${tl('Tool', 'টুল')}</div><h2>${esc(nm(t))}</h2></div>
      <a class="btn alt" href="${esc(url)}" target="_blank" rel="noopener">${tl('Open full screen ↗', 'পুরো স্ক্রিনে খোলো ↗')}</a>
    </section>
    ${t.sims ? `<div class="tl-sims" role="group" aria-label="${tl('Simulations', 'সিমুলেশন')}">${t.sims.map(([en, b, slug]) => `<button data-sim="${slug}" aria-pressed="${url.includes('/' + slug + '/')}">${esc(tl(en, b))}</button>`).join('')}</div>` : ''}
    <iframe class="tl-frame" src="${esc(url)}" title="${esc(nm(t))}" allow="fullscreen; clipboard-write" referrerpolicy="no-referrer-when-downgrade" loading="eager"></iframe>
    <div class="msg">${tl(`${t.name} is a free website by its own owner. If it doesn't load, use "Open full screen".`, `${t.bn} একটি ফ্রি ওয়েবসাইট। না খুললে "পুরো স্ক্রিনে খোলো" চাপো।`)}</div>`;
    app.querySelectorAll('[data-sim]').forEach(b => b.onclick = () => { cur.arg = {id, sim: b.dataset.sim}; VIEWS.tool(cur.arg); });
  };

  // Used by the home page and subject pages.
  window.KM_TOOLS = {
    list: TOOLS, open: openTool, wire,
    row: ids => `<div class="tl-row">${ids.map(byId).filter(Boolean).map(card).join('')}</div>`
  };
})();
