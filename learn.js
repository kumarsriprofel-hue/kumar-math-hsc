/* Kumar Math: learning hub for every student (Class 1 to university and skills).
   Every subject gets: Kumar AI tutor, AI-generated practice quizzes, video classes the teacher adds in content.json,
   and matching free tools. HSC Physics and Chemistry keep their full course (lectures, question bank, routine). */
(function(){
  'use strict';
  if(typeof VIEWS === 'undefined') return;

  /* ---------- header text and language switch ---------- */
  const lb = document.getElementById('langBtn');
  if(lb){ lb.textContent = KM_LANG === 'bn' ? 'English' : 'বাংলা'; lb.onclick = () => setLang(KM_LANG === 'bn' ? 'en' : 'bn'); }
  const bs = document.getElementById('brandSub'); if(bs) bs.textContent = tl('Learn smarter, every class', 'সব ক্লাসের স্মার্ট পড়াশোনা');
  const bb = document.getElementById('backBtn'); if(bb) bb.textContent = tl('← Back', '← ফিরে যাও');
  const sk = document.getElementById('spSkip'); if(sk) sk.textContent = tl('Tap to start', 'চাপ দিয়ে শুরু করো');

  /* ---------- tracks and subjects ---------- */
  // tools: ids from tools.js that fit the subject
  const S_ = (id, en, bnn, tools, extra) => Object.assign({id, en, bn: bnn, tools: tools || ['wiki', 'khan']}, extra || {});
  const MATH = ['desmos', 'geogebra', 'desmos-sci', 'solver'], PHY = ['phet', 'falstad', 'desmos', 'solver'], CHEM = ['ptable', 'molview', 'phet', 'solver'],
        BIO = ['khan', 'wiki', 'nctb'], ENG = ['dict', 'bbcle', 'wiki'], ICT = ['python', 'webplay', 'khan'], BOOK = ['nctb', 'wiki', 'khan'];
  const LEVELS = [
    {id:'primary', en:'Primary (Class 1–5)', bn:'প্রাথমিক (১ম–৫ম শ্রেণি)', short:'Class 1–5', color:'#2B8A3E', grades:[1, 2, 3, 4, 5], subjects:[
      S_('bangla','Bangla','বাংলা',BOOK), S_('english','English','ইংরেজি',ENG), S_('math','Mathematics','গণিত',['desmos-sci','geogebra','khan']),
      S_('science','Primary Science','প্রাথমিক বিজ্ঞান',BIO), S_('bgs','Bangladesh & Global Studies','বাংলাদেশ ও বিশ্বপরিচয়',BOOK), S_('religion','Religion & Moral Education','ধর্ম ও নৈতিক শিক্ষা',BOOK)]},
    {id:'junior', en:'Class 6–8', bn:'৬ষ্ঠ–৮ম শ্রেণি', short:'Class 6–8', color:'#1971C2', grades:[6, 7, 8], subjects:[
      S_('bangla','Bangla','বাংলা',BOOK), S_('english','English','ইংরেজি',ENG), S_('math','Mathematics','গণিত',MATH), S_('science','Science','বিজ্ঞান',['phet','ptable','khan']),
      S_('ict','ICT','তথ্য ও যোগাযোগ প্রযুক্তি',ICT), S_('bgs','Bangladesh & Global Studies','বাংলাদেশ ও বিশ্বপরিচয়',BOOK), S_('religion','Religion & Moral Education','ধর্ম ও নৈতিক শিক্ষা',BOOK)]},
    {id:'ssc', en:'SSC (Class 9–10)', bn:'এসএসসি (৯ম–১০ম শ্রেণি)', short:'SSC', color:'#5F3DC4', grades:[9, 10], subjects:[
      S_('math','General Mathematics','সাধারণ গণিত',MATH), S_('hmath','Higher Mathematics','উচ্চতর গণিত',MATH), S_('physics','Physics','পদার্থবিজ্ঞান',PHY),
      S_('chemistry','Chemistry','রসায়ন',CHEM), S_('biology','Biology','জীববিজ্ঞান',BIO), S_('english','English','ইংরেজি',ENG), S_('bangla','Bangla','বাংলা',BOOK),
      S_('ict','ICT','তথ্য ও যোগাযোগ প্রযুক্তি',ICT), S_('accounting','Accounting','হিসাববিজ্ঞান',['khan','wiki']), S_('finance','Finance & Banking','ফিন্যান্স ও ব্যাংকিং',['khan','wiki']),
      S_('business','Business Entrepreneurship','ব্যবসায় উদ্যোগ',['khan','wiki']), S_('bgs','Bangladesh & Global Studies','বাংলাদেশ ও বিশ্বপরিচয়',BOOK)]},
    {id:'hsc', en:'HSC (Class 11–12)', bn:'এইচএসসি (১১শ–১২শ শ্রেণি)', short:'HSC', color:'#C2410C', grades:[11, 12], subjects:[
      S_('physics','Physics','পদার্থবিজ্ঞান',PHY,{full:'phy'}), S_('chemistry','Chemistry','রসায়ন',CHEM,{full:'chem'}), S_('hmath','Higher Mathematics','উচ্চতর গণিত',MATH),
      S_('biology','Biology','জীববিজ্ঞান',BIO), S_('ict','ICT','তথ্য ও যোগাযোগ প্রযুক্তি',ICT), S_('english','English','ইংরেজি',ENG), S_('bangla','Bangla','বাংলা',BOOK),
      S_('accounting','Accounting','হিসাববিজ্ঞান',['khan','wiki']), S_('economics','Economics','অর্থনীতি',['khan','wiki']), S_('statistics','Statistics','পরিসংখ্যান',['desmos','khan','solver'])]},
    {id:'admission', en:'University Admission', bn:'বিশ্ববিদ্যালয় ভর্তি', short:'Admission', color:'#0B7285', subjects:[
      S_('engineering','Engineering (BUET, RUET, CUET, KUET)','ইঞ্জিনিয়ারিং (বুয়েট, রুয়েট, চুয়েট, কুয়েট)',['desmos','phet','ptable','solver']),
      S_('medical','Medical (MBBS)','মেডিকেল (এমবিবিএস)',['khan','ptable','wiki']), S_('varsity-sci','University Science Unit','বিশ্ববিদ্যালয় বিজ্ঞান ইউনিট',['desmos','phet','ptable']),
      S_('varsity-bus','University Business Unit','বিশ্ববিদ্যালয় ব্যবসায় ইউনিট',['khan','wiki']), S_('varsity-arts','University Arts Unit','বিশ্ববিদ্যালয় মানবিক ইউনিট',['wiki','dict']),
      S_('gk','General Knowledge & Current Affairs','সাধারণ জ্ঞান ও সাম্প্রতিক বিষয়',['wiki']), S_('adm-english','English for Admission','ভর্তি পরীক্ষার ইংরেজি',ENG)]},
    {id:'skills', en:'Skills & University', bn:'দক্ষতা ও বিশ্ববিদ্যালয়', short:'Skills', color:'#AE3EC9', subjects:[
      S_('spoken','Spoken English','স্পোকেন ইংলিশ',['bbcle','dict']), S_('ielts','IELTS Preparation','আইইএলটিএস প্রস্তুতি',['dict','bbcle','wiki']),
      S_('python','Programming with Python','পাইথন প্রোগ্রামিং',['python','webplay']), S_('web','Web Design','ওয়েব ডিজাইন',['webplay']),
      S_('office','Microsoft Office & Excel','মাইক্রোসফট অফিস ও এক্সেল',['webplay','khan']), S_('calculus','Calculus & Linear Algebra','ক্যালকুলাস ও লিনিয়ার অ্যালজেবরা',['desmos','geogebra','solver','mitocw']),
      S_('freelancing','Freelancing Basics','ফ্রিল্যান্সিং বেসিক',['webplay','wiki']), S_('studyskills','Study Skills','পড়াশোনার কৌশল',['pomofocus','excalidraw'])]}
  ];
  const lvById = id => LEVELS.find(l => l.id === id);
  const sbById = (l, id) => l && l.subjects.find(s => s.id === id);
  let myLevel = localStorage.getItem('km-level') || '';
  // the exact class inside a level (Class 1 … Class 12)
  let myGrade = +localStorage.getItem('km-grade') || 0;
  const gradeIn = l => (l && l.grades && l.grades.includes(myGrade)) ? myGrade : 0;
  const ORD = ['', '১ম', '২য়', '৩য়', '৪র্থ', '৫ম', '৬ষ্ঠ', '৭ম', '৮ম', '৯ম', '১০ম', '১১শ', '১২শ'];
  const gradeName = g => tl(`Class ${g}`, `${ORD[g] || bn(g)} শ্রেণি`);
  // Class 1 and 2 (NCTB) study only Bangla, English and Mathematics
  const subjectsOf = l => { const g = gradeIn(l); return ((l.id === 'primary' && g && g <= 2) ? l.subjects.filter(x => x.custom || ['bangla', 'english', 'math'].includes(x.id)) : l.subjects).filter(x => !x.grade || !g || +x.grade === g); };
  const setLevelLabel = () => { const l = lvById(myLevel); window.KM_LEVEL = l ? l.en + (gradeIn(l) ? ', Class ' + gradeIn(l) : '') : ''; };
  setLevelLabel();

  /* teacher-added videos per subject: content.json → "subjects": {"ssc-physics": {"videos":[{title,url}]}} */
  let CONTENT = null;
  const loadContent = () => CONTENT ? Promise.resolve(CONTENT) :
    fetch('content.json', {cache: 'no-cache'}).then(r => r.json()).then(j => (CONTENT = j || {})).catch(() => (CONTENT = {}));

  /* ---------- look: icons and colours for classes and subjects ---------- */
  const LV_ICON = {primary: '🎒', junior: '📘', ssc: '📝', hsc: '🎓', admission: '🏛️', skills: '🚀'};
  const SB_ICON = {bangla: '📚', english: '🔤', math: '➗', hmath: '📐', science: '🔬', physics: '⚛️', chemistry: '🧪', biology: '🧬', ict: '💻',
    bgs: '🌏', religion: '🕊️', accounting: '🧾', finance: '🏦', business: '💼', economics: '📈', statistics: '📊', engineering: '⚙️', medical: '🩺',
    'varsity-sci': '🔭', 'varsity-bus': '💹', 'varsity-arts': '🎨', gk: '🗞️', 'adm-english': '✍️', spoken: '🗣️', ielts: '🎓', python: '🐍', web: '🌐',
    office: '📑', calculus: '∫', freelancing: '🧑‍💻', studyskills: '🧠'};
  const HUES = ['#4F46E5', '#0EA5A4', '#F97316', '#DB2777', '#16A34A', '#0284C7', '#9333EA', '#CA8A04'];
  const sbHue = (l, s) => HUES[l.subjects.indexOf(s) % HUES.length];
  const firstName = () => { try{ const p = window.KM_ACCOUNT && KM_ACCOUNT.api && KM_ACCOUNT.api.profile(); return ((p && p.name) || '').trim().split(/\s+/)[0] || ''; }catch(e){ return ''; } };
  window.KM_LEARN = {levels: LEVELS, level: () => myLevel, grade: () => gradeIn(lvById(myLevel))};

  const css = document.createElement('style');
  css.textContent = `
.hub{display:flex;flex-direction:column;gap:22px}
.sec{display:flex;flex-direction:column;gap:12px}
.greet{display:flex;align-items:center;justify-content:space-between;gap:12px}
.greet-hi{font-size:22px;font-weight:800;color:var(--navy);letter-spacing:-.015em;line-height:1.25}
.greet .muted{font-size:14px}
.streak{flex:none;display:flex;align-items:center;gap:6px;padding:8px 14px;border-radius:999px;background:color-mix(in srgb,#FF7A1A 14%,var(--surface));color:var(--accent);font-weight:800;font-size:15px;border:1px solid color-mix(in srgb,#FF7A1A 30%,transparent)}
.streak small{font-weight:700;font-size:11.5px;color:var(--muted)}
.hub-hero{position:relative;overflow:hidden;background:var(--grad);color:#fff;border-radius:26px;padding:24px 22px 22px;display:flex;flex-direction:column;gap:14px;box-shadow:0 18px 40px rgba(79,70,229,.32)}
.hub-hero > *{position:relative;z-index:1}
.hub-hero .art{position:absolute;z-index:0;right:-30px;top:-30px;width:220px;height:220px;opacity:.95;pointer-events:none}
.hub-hero h1{color:#fff;font-size:27px;max-width:15ch}
.hub-hero p{margin:0;opacity:.88;max-width:40ch;font-size:15px}
.hero-tag{align-self:flex-start;display:inline-flex;gap:6px;align-items:center;padding:5px 12px;border-radius:999px;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.25);font-size:12.5px;font-weight:700}
.hub-ask{display:flex;gap:8px;background:var(--surface);border-radius:18px;padding:6px;box-shadow:0 8px 24px rgba(10,10,60,.18)}
.hub-ask input{flex:1;min-width:0;border:0;background:transparent;border-radius:12px;padding:10px 10px 10px 12px;font:15px var(--font-body);color:var(--ink);outline:0}
.hub-ask button{border:0;border-radius:14px;background:var(--grad-hot);color:#fff;font-weight:800;padding:0 18px;min-height:46px;white-space:nowrap}
.card .hub-ask{box-shadow:none;border:1.5px solid var(--line);background:var(--surface-2)}
.hero-chips{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin:0 -2px;padding:0 2px}
.hero-chips::-webkit-scrollbar{display:none}
.hero-chips button{flex:none;border:1px solid rgba(255,255,255,.28);background:rgba(255,255,255,.12);color:#fff;border-radius:999px;padding:6px 12px;min-height:36px;font-weight:600;font-size:13px}
.quick{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.qa{display:flex;flex-direction:column;align-items:center;gap:8px;border:0;background:none;padding:0;color:var(--ink);font-weight:700;font-size:12.5px;text-align:center;line-height:1.25}
.qa .qi{width:58px;height:58px;border-radius:20px;display:grid;place-items:center;font-size:26px;background:var(--surface);box-shadow:var(--shadow);border:1px solid color-mix(in srgb,var(--line) 60%,transparent);transition:transform .15s}
.qa:hover .qi{transform:translateY(-2px)}
.lv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(155px,1fr));gap:12px}
.lv{position:relative;display:flex;flex-direction:column;gap:10px;align-items:flex-start;text-align:left;border:1px solid color-mix(in srgb,var(--line) 70%,transparent);background:var(--surface);border-radius:20px;padding:16px;min-height:132px;color:var(--ink);box-shadow:var(--shadow-sm)}
.lv:hover{transform:translateY(-2px);box-shadow:var(--shadow)}
.lv .lic{width:48px;height:48px;border-radius:16px;display:grid;place-items:center;font-size:25px;background:color-mix(in srgb,var(--c) 14%,var(--surface))}
.lv b{font-size:15px;color:var(--navy);line-height:1.3}
.lv small{color:var(--muted);font-size:12.5px;font-weight:600;margin-top:auto}
.lv::after{content:"";position:absolute;left:16px;right:16px;bottom:0;height:3px;border-radius:3px 3px 0 0;background:var(--c);opacity:.85}
.lv[aria-pressed="true"]{border-color:var(--c);box-shadow:0 0 0 2px var(--c) inset,var(--shadow)}
.lv .mine{position:absolute;top:12px;right:12px;font-size:11px;font-weight:800;color:#fff;background:var(--c);border-radius:999px;padding:2px 8px}
.sb-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(165px,1fr));gap:12px}
.sb{display:flex;flex-direction:column;gap:10px;text-align:left;border:1px solid color-mix(in srgb,var(--line) 70%,transparent);background:var(--surface);border-radius:20px;padding:16px;min-height:120px;color:var(--ink);box-shadow:var(--shadow-sm)}
.sb:hover{transform:translateY(-2px);box-shadow:var(--shadow);border-color:color-mix(in srgb,var(--c) 50%,var(--line))}
.sb .sic{width:46px;height:46px;border-radius:15px;display:grid;place-items:center;font-size:24px;font-weight:800;color:var(--c);background:color-mix(in srgb,var(--c) 14%,var(--surface))}
.sb b{color:var(--navy);line-height:1.3}
.sb small{font-size:12px}
.sb .star{align-self:flex-start;font-size:11.5px;font-weight:800;color:#fff;background:var(--grad-hot);border-radius:999px;padding:2px 9px}
.rowhead{display:flex;justify-content:space-between;align-items:center;gap:10px}
.rowhead a,.rowhead button.link{border:0;background:var(--brand-soft);color:var(--brand);font-weight:800;font-size:13px;padding:6px 12px;border-radius:999px;cursor:pointer}
.feat{position:relative;overflow:hidden;display:flex;align-items:center;gap:14px;border-radius:22px;padding:18px;background:linear-gradient(135deg,#FF8A3D,#FF5E62);color:#fff;box-shadow:0 14px 32px rgba(255,94,98,.28)}
.feat .fi{flex:none;width:54px;height:54px;border-radius:18px;background:rgba(255,255,255,.2);display:grid;place-items:center;font-size:28px}
.feat b{display:block;font-size:17px}
.feat small{opacity:.9}
.page-hero{position:relative;overflow:hidden;border-radius:24px;padding:22px;display:flex;gap:16px;align-items:center;color:#fff;background:linear-gradient(135deg,var(--c),color-mix(in srgb,var(--c) 55%,#1E1B4B));box-shadow:0 14px 32px color-mix(in srgb,var(--c) 30%,transparent)}
.page-hero .pic{flex:none;width:64px;height:64px;border-radius:20px;background:rgba(255,255,255,.18);display:grid;place-items:center;font-size:34px;font-weight:800}
.page-hero h1{color:#fff;font-size:25px}
.page-hero .eyebrow{color:rgba(255,255,255,.85)}
.page-hero p{margin:4px 0 0;opacity:.9;font-size:14.5px}
.page-hero::after{content:"";position:absolute;right:-40px;top:-40px;width:160px;height:160px;border-radius:50%;background:rgba(255,255,255,.1)}
.sec-h{display:flex;align-items:center;gap:10px}
.sec-h .hi{flex:none;width:40px;height:40px;border-radius:13px;display:grid;place-items:center;font-size:20px;background:var(--brand-soft)}
.qform{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end}
.qform .field{flex:1 1 180px}
.chiprow{display:flex;gap:8px;flex-wrap:wrap}
.gtabs{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));border-radius:18px!important;align-self:stretch!important}
.gtabs .tab{border-radius:14px}
.chiprow button{border:1px solid var(--line);background:var(--surface-2);border-radius:999px;padding:7px 13px;min-height:38px;font-weight:600;font-size:13px;color:var(--ink);text-align:left}
.chiprow button:hover{border-color:var(--brand);color:var(--brand)}
.card.hello{background:linear-gradient(135deg,color-mix(in srgb,var(--brand) 10%,var(--surface)),var(--surface));border-color:color-mix(in srgb,var(--brand) 25%,var(--line))}
@media (max-width:380px){.quick{gap:6px}.qa .qi{width:52px;height:52px}.hub-hero h1{font-size:24px}}
`;
  document.head.appendChild(css);

  const HERO_ART = `<svg class="art" viewBox="0 0 220 220" aria-hidden="true"><circle cx="140" cy="80" r="78" fill="rgba(255,255,255,.08)"/><circle cx="160" cy="60" r="44" fill="rgba(255,255,255,.08)"/>
    <g fill="none" stroke="rgba(255,255,255,.55)" stroke-width="2.5"><ellipse cx="150" cy="78" rx="34" ry="13"/><ellipse cx="150" cy="78" rx="34" ry="13" transform="rotate(60 150 78)"/><ellipse cx="150" cy="78" rx="34" ry="13" transform="rotate(-60 150 78)"/></g>
    <circle cx="150" cy="78" r="6" fill="#FFB27A"/><text x="74" y="150" font-family="Space Grotesk,sans-serif" font-weight="700" font-size="30" fill="rgba(255,255,255,.35)">π</text>
    <text x="168" y="158" font-family="Space Grotesk,sans-serif" font-weight="700" font-size="26" fill="rgba(255,255,255,.3)">∑</text></svg>`;

  /* ---------- home: greeting, hero, quick actions, classes, subjects, tools, then the HSC course ---------- */
  const homeInner = VIEWS.home;
  VIEWS.home = function(arg){
    homeInner(arg);
    const lv = lvById(myLevel);
    const h = new Date().getHours(), nm = firstName();
    const hi = h < 12 ? tl('Good morning', 'শুভ সকাল') : h < 17 ? tl('Good afternoon', 'শুভ দুপুর') : tl('Good evening', 'শুভ সন্ধ্যা');
    const st = window.KM_UI ? KM_UI.streak() : 1;
    const ideas = KM_LANG === 'bn'
      ? ['x² − 5x + 6 = 0 সমাধান করো', 'সালোকসংশ্লেষণ কী?', 'নিউটনের ২য় সূত্র বুঝিয়ে দাও', 'Present perfect tense কী?']
      : ['Solve x² − 5x + 6 = 0', 'What is photosynthesis?', "Explain Newton's 2nd law", 'When do I use present perfect?'];

    // the account greeting row: keep only its teacher button
    const hello = app.querySelector('section.hello:not(.card)');
    if(hello){ const b = hello.querySelector('b'); if(b) b.remove(); if(!hello.querySelector('button')) hello.hidden = true; }

    const top = document.createElement('div'); top.className = 'hub';
    top.innerHTML = `
      <section class="greet">
        <div style="min-width:0"><div class="greet-hi">${hi}${nm ? ', ' + esc(nm) : ''} 👋</div><div class="muted">${tl('Ready to learn something new today?', 'আজ নতুন কিছু শিখতে প্রস্তুত?')}</div></div>
        <div class="streak" title="${tl('Days in a row', 'টানা দিন')}">🔥 ${bn(st)} <small>${tl(st === 1 ? 'day' : 'days', 'দিন')}</small></div>
      </section>
      <section class="hub-hero">
        ${HERO_ART}
        <span class="hero-tag">✨ ${tl('Free for every student', 'সব শিক্ষার্থীর জন্য ফ্রি')}</span>
        <h1>${tl('What do you want to learn today?', 'আজ কী শিখতে চাও?')}</h1>
        <p>${tl('Any class, any subject. Ask Kumar AI, take AI quizzes and use free tools.', 'যেকোনো ক্লাস, যেকোনো বিষয়। Kumar AI-কে জিজ্ঞেস করো, AI কুইজ দাও, ফ্রি টুলস ব্যবহার করো।')}</p>
        <form class="hub-ask" id="hubAsk"><input id="hubQ" placeholder="${tl('Ask Kumar AI anything…', 'Kumar AI-কে যেকোনো প্রশ্ন করো…')}" aria-label="${tl('Ask Kumar AI', 'Kumar AI-কে জিজ্ঞেস করো')}"><button>${tl('Ask AI', 'জিজ্ঞেস করো')}</button></form>
        <div class="hero-chips">${ideas.map((q, i) => `<button type="button" data-idea="${i}">${esc(q)}</button>`).join('')}</div>
      </section>
      <section class="quick" aria-label="${tl('Quick actions', 'দ্রুত কাজ')}">
        <button class="qa" id="qaAI"><span class="qi">🤖</span>${tl('AI tutor', 'AI শিক্ষক')}</button>
        <button class="qa" id="qaQuiz"><span class="qi">🎯</span>${tl('AI quiz', 'AI কুইজ')}</button>
        <button class="qa" data-tool="desmos"><span class="qi">📈</span>${tl('Graphing', 'গ্রাফ')}</button>
        <button class="qa" data-tool="solver"><span class="qi">🧮</span>${tl('Math solver', 'অঙ্ক সমাধান')}</button>
      </section>`;

    const rest = document.createElement('div'); rest.className = 'hub';
    rest.innerHTML = `
      <section class="sec">
        <div class="rowhead"><h2>${tl('Choose your class', 'তোমার ক্লাস বেছে নাও')}</h2></div>
        <div class="lv-grid">${LEVELS.map(lvCard).join('')}</div>
      </section>
      ${lv ? `<section class="sec">
        <div class="rowhead"><h2>${tl('Your subjects', 'তোমার বিষয়')} · ${esc(gradeIn(lv) ? gradeName(gradeIn(lv)) : tl(lv.short, lv.bn))}</h2><button class="link" data-lv="${lv.id}">${tl('See all', 'সব দেখো')}</button></div>
        <div class="sb-grid">${subjectsOf(lv).slice(0, 6).map(s => subjCard(lv, s)).join('')}</div></section>` : ''}
      <section class="sec">
        <div class="rowhead"><h2>${tl('Free tools', 'ফ্রি টুলস')}</h2><button class="link" id="allTools">${tl('See all', 'সব দেখো')}</button></div>
        ${window.KM_TOOLS ? KM_TOOLS.row(['desmos', 'geogebra', 'phet', 'ptable', 'solver', 'khan']) : ''}
      </section>
      <button class="feat" id="featHsc"><span class="fi">🎓</span><span style="min-width:0;text-align:left"><small>${tl('Featured course', 'বিশেষ কোর্স')}</small><b>${tl('HSC Physics & Chemistry', 'এইচএসসি পদার্থ ও রসায়ন')}</b><small>${tl('Lecture sheets · question bank · 30-day routine', 'লেকচার শিট · প্রশ্নব্যাংক · ৩০ দিনের রুটিন')}</small></span></button>`;

    app.prepend(top);
    const hellos = app.querySelectorAll('.hello');
    const anchor = hellos.length ? hellos[hellos.length - 1] : top;
    anchor.after(rest);

    const wireLv = root => root.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => pickLevel(b.dataset.lv));
    wireLv(rest);
    rest.querySelectorAll('[data-sb]').forEach(b => b.onclick = () => openSubject(b.dataset.lvl, b.dataset.sb));
    rest.querySelector('#allTools').onclick = () => go('tools');
    rest.querySelector('#featHsc').onclick = () => { const t = document.getElementById('hscBlock'); if(t) t.scrollIntoView({behavior: 'smooth', block: 'start'}); };
    if(window.KM_TOOLS){ KM_TOOLS.wire(rest); KM_TOOLS.wire(top); }
    const ask = q => { if(window.KUMAR_AI){ q ? KUMAR_AI.askNow(q) : KUMAR_AI.open(); } };
    top.querySelector('#hubAsk').onsubmit = e => { e.preventDefault(); ask(top.querySelector('#hubQ').value.trim()); };
    top.querySelectorAll('[data-idea]').forEach(b => b.onclick = () => ask(ideas[+b.dataset.idea]));
    top.querySelector('#qaAI').onclick = () => ask('');
    top.querySelector('#qaQuiz').onclick = () => myLevel ? go('level', {id: myLevel}) : go('classes');
  };

  function pickLevel(id){ myLevel = id; localStorage.setItem('km-level', myLevel); setLevelLabel(); go('level', {id}); }
  function lvCard(l){
    return `<button class="lv" style="--c:${l.color}" data-lv="${l.id}" aria-pressed="${l.id === myLevel}"><span class="lic">${l.icon || LV_ICON[l.id] || '📘'}</span>${l.id === myLevel ? `<span class="mine">${gradeIn(l) ? esc(gradeName(gradeIn(l))) : tl('Mine', 'আমার')}</span>` : ''}<b>${esc(tl(l.en, l.bn))}</b><small>${bn(l.subjects.length)} ${tl(l.subjects.length === 1 ? 'subject' : 'subjects', 'বিষয়')}</small></button>`;
  }
  function subjCard(l, s){
    return `<button class="sb" style="--c:${sbHue(l, s)}" data-lvl="${l.id}" data-sb="${s.id}"><span class="sic">${s.icon || SB_ICON[s.id] || '📘'}</span><b>${esc(tl(s.en, s.bn))}</b>${s.full ? `<span class="star">★ ${tl('Full course', 'পূর্ণ কোর্স')}</span>` : `<small class="muted">${tl('AI tutor · quiz · tools', 'AI শিক্ষক · কুইজ · টুলস')}</small>`}</button>`;
  }

  /* ---------- all classes ---------- */
  VIEWS.classes = function(){
    app.innerHTML = `
    <section class="page-hero" style="--c:#4F46E5"><span class="pic">🏫</span><div style="min-width:0"><div class="eyebrow">${tl('Classes', 'ক্লাস')}</div><h1>${tl('Pick your class', 'তোমার ক্লাস বেছে নাও')}</h1><p>${tl('From Class 1 to university admission and job skills.', '১ম শ্রেণি থেকে বিশ্ববিদ্যালয় ভর্তি ও চাকরির দক্ষতা পর্যন্ত।')}</p></div></section>
    <div class="lv-grid">${LEVELS.map(lvCard).join('')}</div>
    <button class="feat" id="featHsc"><span class="fi">🎓</span><span style="min-width:0;text-align:left"><small>${tl('Featured course', 'বিশেষ কোর্স')}</small><b>${tl('HSC Physics & Chemistry', 'এইচএসসি পদার্থ ও রসায়ন')}</b><small>${tl('Lecture sheets · question bank · 30-day routine', 'লেকচার শিট · প্রশ্নব্যাংক · ৩০ দিনের রুটিন')}</small></span></button>`;
    app.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => pickLevel(b.dataset.lv));
    document.getElementById('featHsc').onclick = () => go('subject', {s: 'phy', p: 1});
  };

  function openSubject(lid, sid){ go('course', {lv: lid, sb: sid}); }

  /* ---------- level page ---------- */
  VIEWS.level = function({id}){
    const l = lvById(id); if(!l){ go('home', undefined, false); return; }
    app.innerHTML = `
    <section class="page-hero" style="--c:${l.color}"><span class="pic">${l.icon || LV_ICON[l.id] || '📘'}</span><div style="min-width:0">
      <div class="eyebrow">${tl('Class', 'ক্লাস')} · ${bn((myLevel === l.id ? subjectsOf(l) : l.subjects).length)} ${tl('subjects', 'বিষয়')}</div>
      <h1>${esc(gradeIn(l) && myLevel === l.id ? gradeName(gradeIn(l)) : tl(l.en, l.bn))}</h1></div>
    </section>
    ${l.grades && l.grades.length > 1 ? `<section class="card" style="display:flex;flex-direction:column;gap:10px"><b style="color:var(--navy)">${tl('Which class are you in?', 'তুমি কোন শ্রেণিতে পড়ো?')}</b>
      <div class="tabs gtabs" role="group" aria-label="${tl('Choose your class', 'শ্রেণি বেছে নাও')}">${l.grades.map(g => `<button class="tab" data-grade="${g}" aria-pressed="${myLevel === l.id && gradeIn(l) === g}">${esc(gradeName(g))}</button>`).join('')}</div></section>` : ''}
    <section>
      <div class="muted">${tl('Pick a subject. Every subject has an AI tutor, AI practice quizzes and free tools; video classes are added by your teacher.', 'একটি বিষয় বেছে নাও। প্রতিটি বিষয়ে AI শিক্ষক, AI অনুশীলন কুইজ ও ফ্রি টুলস আছে; ভিডিও ক্লাস শিক্ষক যোগ করবেন।')}</div>
    </section>
    <div class="sb-grid">${(myLevel === l.id ? subjectsOf(l) : l.subjects).map(s => subjCard(l, s)).join('')}</div>`;
    app.querySelectorAll('[data-sb]').forEach(b => b.onclick = () => openSubject(b.dataset.lvl, b.dataset.sb));
    app.querySelectorAll('[data-grade]').forEach(b => b.onclick = () => { myLevel = l.id; myGrade = +b.dataset.grade; localStorage.setItem('km-level', myLevel); localStorage.setItem('km-grade', String(myGrade)); setLevelLabel(); VIEWS.level({id}); });
  };

  /* ---------- subject page ---------- */
  VIEWS.course = function({lv, sb}){
    const l = lvById(lv), s = sbById(l, sb); if(!s){ go('home', undefined, false); return; }
    const g = myLevel === l.id ? gradeIn(l) : 0;
    const subjName = tl(s.en, s.bn), lvName = tl(l.en, l.bn) + (g ? ' · ' + gradeName(g) : '');
    const prompts = KM_LANG === 'bn'
      ? [`${s.bn}-এর গুরুত্বপূর্ণ টপিকগুলো কী কী?`, `${s.bn}-এর একটা কঠিন টপিক সহজ করে বুঝিয়ে দাও`, `${s.bn} পড়ার সেরা কৌশল কী?`, `${s.bn}-এর একটা অঙ্ক বা প্রশ্ন ধাপে ধাপে সমাধান করো`]
      : [`What are the most important topics in ${s.en}?`, `Explain a hard ${s.en} topic simply`, `How should I study ${s.en}?`, `Give me a ${s.en} problem and solve it step by step`];
    app.innerHTML = `
    <section class="page-hero" style="--c:${sbHue(l, s)}"><span class="pic">${s.icon || SB_ICON[s.id] || '📘'}</span><div style="min-width:0">
      <div class="eyebrow">${esc(lvName)}</div>
      <h1>${esc(subjName)}</h1>
      <p>${tl('AI tutor · AI quizzes · videos · free tools', 'AI শিক্ষক · AI কুইজ · ভিডিও · ফ্রি টুলস')}</p></div>
    </section>
    ${s.full ? `<section class="card hello"><b>★ ${tl('Full course with Kumar Math lecture sheets, question bank and 30-day routine', 'Kumar Math লেকচার শিট, প্রশ্নব্যাংক ও ৩০ দিনের রুটিনসহ পূর্ণ কোর্স')}</b><button class="btn hot" id="fullC">${tl('Open course', 'কোর্স খোলো')}</button></section>` : ''}
    <section class="card" style="display:flex;flex-direction:column;gap:12px">
      <div class="sec-h"><span class="hi">🤖</span><h2>${tl('Ask your AI tutor', 'তোমার AI শিক্ষককে জিজ্ঞেস করো')}</h2></div>
      <div class="muted">${tl(`Kumar AI explains ${s.en} for ${l.short} students, solves problems step by step and answers by voice.`, `Kumar AI ${l.bn} শিক্ষার্থীদের জন্য ${s.bn} বুঝিয়ে দেয়, ধাপে ধাপে সমাধান করে আর কথা বলে উত্তর দেয়।`)}</div>
      <div class="chiprow">${prompts.map((p, i) => `<button data-p="${i}">${esc(p)}</button>`).join('')}</div>
      <form class="hub-ask" id="cAsk"><input id="cQ" placeholder="${tl(`Ask about ${s.en}…`, `${s.bn} নিয়ে প্রশ্ন করো…`)}"><button>${tl('Ask', 'জিজ্ঞেস করো')}</button></form>
    </section>
    <section class="card" style="display:flex;flex-direction:column;gap:12px">
      <div class="sec-h"><span class="hi">🎯</span><h2>${tl('AI practice quiz', 'AI অনুশীলন কুইজ')}</h2></div>
      <div class="muted">${tl('Kumar AI writes fresh MCQs for you every time, with answers and explanations.', 'প্রতিবার Kumar AI তোমার জন্য নতুন MCQ বানায়, উত্তর ও ব্যাখ্যাসহ।')}</div>
      <div class="qform">
        <div class="field"><label for="qTopic">${tl('Topic (optional)', 'টপিক (ইচ্ছা হলে)')}</label><input id="qTopic" maxlength="80" placeholder="${tl('e.g. fractions, Newton\'s laws, tenses', 'যেমন: ভগ্নাংশ, নিউটনের সূত্র, টেন্স')}"></div>
        <div class="field" style="flex:0 1 120px"><label for="qN">${tl('Questions', 'প্রশ্ন')}</label><select id="qN"><option value="5">${bn(5)}</option><option value="10" selected>${bn(10)}</option><option value="15">${bn(15)}</option></select></div>
        <div class="field" style="flex:0 1 140px"><label for="qD">${tl('Level', 'মান')}</label><select id="qD"><option value="easy">${tl('Easy', 'সহজ')}</option><option value="medium" selected>${tl('Medium', 'মাঝারি')}</option><option value="hard">${tl('Hard', 'কঠিন')}</option></select></div>
        <button class="btn hot" id="qGo">${tl('Make my quiz', 'কুইজ বানাও')}</button>
      </div>
      <label style="display:flex;gap:10px;align-items:center;font-weight:700;font-size:14.5px"><input type="checkbox" class="chk" id="qReal" checked> 📜 ${tl('Real exam questions: board, admission and textbook questions, with the source when known', 'আসল পরীক্ষার প্রশ্ন: বোর্ড, ভর্তি ও পাঠ্যবইয়ের প্রশ্ন, জানা থাকলে উৎসসহ')}</label>
      <div class="msg" id="qMsg" role="status"></div>
      <div id="qSrc"></div>
    </section>
    <section class="card" style="display:flex;flex-direction:column;gap:12px">
      <div class="sec-h"><span class="hi">🎬</span><h2>${tl('Video classes', 'ভিডিও ক্লাস')}</h2></div>
      <div id="cVids" class="vlist"><div class="msg">${tl('Loading…', 'লোড হচ্ছে…')}</div></div>
    </section>
    <section style="display:flex;flex-direction:column;gap:10px">
      <div class="sec-h"><span class="hi">🧰</span><h2>${tl('Useful free tools', 'কাজের ফ্রি টুলস')}</h2></div>
      ${window.KM_TOOLS ? KM_TOOLS.row(s.tools) : ''}
    </section>`;
    window.KM_LEVEL = `${l.en}${g ? ', Class ' + g : ''}, subject: ${s.en}`;
    const fc = document.getElementById('fullC'); if(fc) fc.onclick = () => go('subject', {s: s.full, p: 1});
    const askT = q => { if(window.KUMAR_AI) KUMAR_AI.askNow(q); };
    app.querySelectorAll('[data-p]').forEach(b => b.onclick = () => askT(prompts[+b.dataset.p]));
    document.getElementById('cAsk').onsubmit = e => { e.preventDefault(); const q = document.getElementById('cQ').value.trim(); if(q) askT(KM_LANG === 'bn' ? `${s.bn} (${l.bn}): ${q}` : `${s.en} (${l.short}): ${q}`); };
    document.getElementById('qGo').onclick = () => makeQuiz(l, s);
    if(window.KM_TOOLS) KM_TOOLS.wire(app);
    loadContent().then(c => {
      const box = document.getElementById('cVids'); if(!box) return;
      const v = (((c.subjects || {})[`${l.id}-${s.id}`] || {}).videos || []).filter(x => x && x.title && /^https:\/\//.test(x.url || ''));
      box.innerHTML = v.length ? v.map((x, i) => `<div class="vitem"><div class="vrow"><b>${bn(i + 1)}. ${esc(x.title)}</b><a class="btn hot" href="${esc(x.url)}" target="_blank" rel="noopener">${tl('Watch ↗', 'দেখো ↗')}</a></div></div>`).join('')
        : `<div class="muted">${tl('Video classes for this subject are coming soon. Meanwhile ask Kumar AI or take an AI quiz.', 'এই বিষয়ের ভিডিও ক্লাস শিগগিরই আসছে। ততক্ষণ Kumar AI-কে জিজ্ঞেস করো বা AI কুইজ দাও।')}</div>`;
    });
  };

  /* ---------- AI quiz ---------- */
  let busy = false;
  async function makeQuiz(l, s){
    if(busy) return;
    const msg = document.getElementById('qMsg'), btn = document.getElementById('qGo'), src = document.getElementById('qSrc');
    const say = (t, err) => { if(msg){ msg.textContent = t; msg.classList.toggle('err', !!err); } };
    if(!window.KUMAR_AI || !KUMAR_AI.aiReady()){ say(tl('Log in to make AI quizzes.', 'AI কুইজ বানাতে লগইন করো।'), true); return; }
    if(!navigator.onLine){ say(tl('AI quizzes need the internet.', 'AI কুইজের জন্য ইন্টারনেট লাগবে।'), true); return; }
    const topic = document.getElementById('qTopic').value.trim().slice(0, 80), n = +document.getElementById('qN').value, d = document.getElementById('qD').value;
    const real = document.getElementById('qReal').checked;
    // Google Search grounding needs Firebase's paid plan; after a quota error, skip it for a day
    const searchOK = real && KUMAR_AI.genSearchJSON && !(Date.now() - (+localStorage.getItem('km-search-off') || 0) < 864e5);
    const g = myLevel === l.id ? gradeIn(l) : 0;
    busy = true; btn.disabled = true; if(src) src.innerHTML = '';
    say(real ? tl('Kumar AI is collecting real exam questions… (about 15–40 seconds)', 'Kumar AI আসল পরীক্ষার প্রশ্ন সংগ্রহ করছে… (১৫–৪০ সেকেন্ড)') : tl('Kumar AI is writing your quiz… (about 10–20 seconds)', 'Kumar AI তোমার কুইজ বানাচ্ছে… (১০–২০ সেকেন্ড)'));
    const lang = KM_LANG === 'bn' ? 'Bangla' : 'English';
    const style = 'Write formulas in plain text, never LaTeX or $ signs (use ^ for powers, √, θ, °, î ĵ k̂). Never think aloud: every question, answer and explanation must be final and consistent; if a question does not work out, replace it.';
    const who = `Level: ${l.en}${g ? ', Class ' + g : ''} (Bangladesh, NCTB syllabus). Subject: ${s.en}.${topic ? ' Topic: ' + topic + '.' : ' Cover a mix of important topics for this class.'}`;
    const shape = `Return only JSON: {"questions":[{"q":"question","options":["A","B","C","D"],"answer":0,"explain":"why","source":"where it comes from, e.g. Dhaka Board 2023, BUET 2019, NCTB textbook exercise 3.2, or empty"}]} where answer is the 0-based index of the correct option.`;
    const plain = `Create ${n} multiple-choice questions for a student in Bangladesh.\n${who}\nDifficulty: ${d}. Language of questions, options and explanations: ${lang} (keep formulas, symbols and English-subject content natural).\nRules: exactly 4 options each; one correct answer; facts must be accurate; no trick or ambiguous questions; explanation 1-2 short sentences; no markdown.\n${style}\n${shape}`;
    const search = `Use Google Search to find REAL multiple-choice questions that were asked in Bangladesh exams for this class and subject: education board exams (SSC / HSC / JSC / PSC / class tests), university and medical admission tests, or NCTB textbook exercises.\n${who}\nPick ${n} questions of ${d} difficulty. Keep each question as it really appeared (fix only obvious typos). If a real question has fewer than 4 options, add sensible wrong options. Verify every correct answer yourself. Write questions, options and explanations in ${lang} (keep formulas and English-subject content natural). Give a short explanation (1-2 sentences) and the source (board and year, admission test and year, or textbook) for each.\n${shape}`;
    const known = `Give ${n} REAL multiple-choice questions that appeared in Bangladesh exams for this class and subject: education board exams (SSC / HSC / JSC / PSC), university and medical admission tests, or NCTB textbook exercises. Use questions you are confident are real; if you are not sure of enough real ones, write questions in exactly the same board-exam style.
${who}
Difficulty: ${d}. Keep the wording as in the exam (fix only typos); add sensible wrong options if needed; verify every answer. Write in ${lang} (keep formulas and English-subject content natural). Explanation 1-2 short sentences. In "source" write the board/test and year ONLY if you are sure, otherwise leave it empty — never invent a source.
${style}
${shape}`;
    // plain-text maths: turn any leftover LaTeX into symbols
    const clean = t => String(t || '').replace(/\$+/g, '').replace(/\\(?:vec|mathbf|overrightarrow)\{([^}]*)\}/g, '$1').replace(/\\hat\{([ijk])\}/g, (m, c) => ({i: 'î', j: 'ĵ', k: 'k̂'})[c])
      .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '($1)/($2)').replace(/\\sqrt\{([^}]*)\}/g, '√($1)').replace(/\^\{?\\circ\}?/g, '°').replace(/\\(theta|alpha|beta|gamma|lambda|mu|pi|omega|Delta|delta|phi|rho|sigma|tau|epsilon)/g, (m, g) => ({theta: 'θ', alpha: 'α', beta: 'β', gamma: 'γ', lambda: 'λ', mu: 'μ', pi: 'π', omega: 'ω', Delta: 'Δ', delta: 'δ', phi: 'φ', rho: 'ρ', sigma: 'σ', tau: 'τ', epsilon: 'ε'})[g])
      .replace(/\\(cdot|times)/g, (m, g) => g === 'cdot' ? '·' : '×').replace(/\\(sin|cos|tan|log|ln)/g, '$1').replace(/\\[,;! ]/g, ' ').replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
    const messy = x => /\b(wait|recalculat|let me|let's|hmm|actually,)/i.test(String(x.explain || '') + String(x.q || '')) || String(x.explain || '').length > 420;
    const toQs = j => (j && Array.isArray(j.questions) ? j.questions : []).filter(x => x && typeof x.q === 'string' && Array.isArray(x.options) && x.options.length === 4 && Number.isInteger(x.answer) && x.answer >= 0 && x.answer < 4 && !messy(x))
      .slice(0, n).map((x, i) => ({id: `ai-${Date.now()}-${i}`, ch: null, ai: true, label: `${tl(s.en, s.bn)} · AI`, q: clean(x.q) + (x.source ? ` (${clean(x.source).slice(0, 60)})` : ''), o: x.options.map(clean), a: x.answer, e: clean(x.explain)}));
    // a second Gemini model answers every question on its own; keep only those where both agree
    const verify = async qs => {
      try{
        const list = qs.map((q, i) => `${i}. ${q.q}\n${q.o.map((o, k) => `   ${k}) ${o}`).join('\n')}`).join('\n');
        const j = await KUMAR_AI.genJSON(`Answer these multiple-choice questions yourself. For each, give the 0-based index of the correct option, or -1 if no option is correct or the question is unclear.\n${list}\nReturn only JSON {"answers":[...]} with one number per question, in order.`, {temperature: 0, model: 'gemini-3.1-flash-lite'});
        const a = j && Array.isArray(j.answers) ? j.answers : null;
        if(!a || a.length !== qs.length) return qs;
        const ok = qs.filter((q, i) => a[i] === q.a);
        return ok.length >= Math.min(3, qs.length) ? ok : qs;
      }catch(e){ return qs; }
    };
    const title = `${tl(s.en, s.bn)}${g ? ' · ' + gradeName(g) : ''}${topic ? ': ' + topic : ''} (AI)`;
    try{
      let qs = [], found = null;
      if(searchOK){
        try{ found = await KUMAR_AI.genSearchJSON(search); qs = toQs(found.data); }
        catch(e){ found = null; if(/429|quota|exhaust|403|billing/i.test(String(e && e.message))) localStorage.setItem('km-search-off', String(Date.now())); }
      }
      if(qs.length < 3){ found = null; qs = toQs(await KUMAR_AI.genJSON(real ? known : plain)); }
      if(qs.length >= 3){ say(tl('Checking every answer with a second AI…', 'দ্বিতীয় AI দিয়ে প্রতিটি উত্তর যাচাই হচ্ছে…')); qs = await verify(qs); }
      if(qs.length < 3) throw new Error('bad');
      say('');
      if(found && (found.sources.length || found.suggest)){
        // Google requires showing its search suggestions with grounded answers
        src.innerHTML = `<div class="card" style="display:flex;flex-direction:column;gap:10px;background:var(--surface-2)"><b style="color:var(--navy)">🔎 ${tl(`${qs.length} real questions found with Google Search`, `গুগল সার্চে ${bn(qs.length)}টি আসল প্রশ্ন পাওয়া গেছে`)}</b>
          ${found.sources.length ? `<div class="msg">${tl('Sources:', 'উৎস:')} ${found.sources.slice(0, 6).map(w => `<a href="${esc(w.uri)}" target="_blank" rel="noopener">${esc(w.title || w.uri)}</a>`).join(' · ')}</div>` : ''}
          <div id="qSugg"></div><div><button class="btn hot" id="qStart">${tl('Start the quiz', 'কুইজ শুরু করো')}</button></div></div>`;
        if(found.suggest){ const host = document.getElementById('qSugg'); const sh = host.attachShadow({mode: 'open'}); sh.innerHTML = found.suggest; }
        document.getElementById('qStart').onclick = () => startQuiz({title, qs});
      } else startQuiz({title, qs});
    }catch(e){
      const m = String(e && e.message || e);
      say(/429|quota|exhaust/i.test(m) ? tl("Today's free AI limit is used up. Try again tomorrow.", 'আজকের ফ্রি AI সীমা শেষ। কাল আবার চেষ্টা করো।')
        : tl('Could not make the quiz. Please try again.', 'কুইজ বানানো যায়নি। আবার চেষ্টা করো।'), true);
    }finally{ busy = false; if(btn) btn.disabled = false; }
  }

  if(cur && cur.view === 'home') VIEWS.home(cur.arg);   // first screen was drawn before this file loaded
})();
