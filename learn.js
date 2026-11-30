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
  const MATH = ['desmos', 'geogebra', 'desmos-sci', 'wolfram'], PHY = ['phet', 'falstad', 'desmos', 'wolfram'], CHEM = ['ptable', 'molview', 'phet', 'wolfram'],
        BIO = ['khan', 'wiki', 'nctb'], ENG = ['dict', 'duolingo', 'wiki'], ICT = ['python', 'w3', 'khan'], BOOK = ['nctb', 'wiki', 'khan'];
  const LEVELS = [
    {id:'primary', en:'Primary (Class 1–5)', bn:'প্রাথমিক (১ম–৫ম শ্রেণি)', short:'Class 1–5', color:'#2B8A3E', subjects:[
      S_('bangla','Bangla','বাংলা',BOOK), S_('english','English','ইংরেজি',ENG), S_('math','Mathematics','গণিত',['desmos-sci','geogebra','khan']),
      S_('science','Primary Science','প্রাথমিক বিজ্ঞান',BIO), S_('bgs','Bangladesh & Global Studies','বাংলাদেশ ও বিশ্বপরিচয়',BOOK), S_('religion','Religion & Moral Education','ধর্ম ও নৈতিক শিক্ষা',BOOK)]},
    {id:'junior', en:'Class 6–8', bn:'৬ষ্ঠ–৮ম শ্রেণি', short:'Class 6–8', color:'#1971C2', subjects:[
      S_('bangla','Bangla','বাংলা',BOOK), S_('english','English','ইংরেজি',ENG), S_('math','Mathematics','গণিত',MATH), S_('science','Science','বিজ্ঞান',['phet','ptable','khan']),
      S_('ict','ICT','তথ্য ও যোগাযোগ প্রযুক্তি',ICT), S_('bgs','Bangladesh & Global Studies','বাংলাদেশ ও বিশ্বপরিচয়',BOOK), S_('religion','Religion & Moral Education','ধর্ম ও নৈতিক শিক্ষা',BOOK)]},
    {id:'ssc', en:'SSC (Class 9–10)', bn:'এসএসসি (৯ম–১০ম শ্রেণি)', short:'SSC', color:'#5F3DC4', subjects:[
      S_('math','General Mathematics','সাধারণ গণিত',MATH), S_('hmath','Higher Mathematics','উচ্চতর গণিত',MATH), S_('physics','Physics','পদার্থবিজ্ঞান',PHY),
      S_('chemistry','Chemistry','রসায়ন',CHEM), S_('biology','Biology','জীববিজ্ঞান',BIO), S_('english','English','ইংরেজি',ENG), S_('bangla','Bangla','বাংলা',BOOK),
      S_('ict','ICT','তথ্য ও যোগাযোগ প্রযুক্তি',ICT), S_('accounting','Accounting','হিসাববিজ্ঞান',['khan','wiki']), S_('finance','Finance & Banking','ফিন্যান্স ও ব্যাংকিং',['khan','wiki']),
      S_('business','Business Entrepreneurship','ব্যবসায় উদ্যোগ',['khan','wiki']), S_('bgs','Bangladesh & Global Studies','বাংলাদেশ ও বিশ্বপরিচয়',BOOK)]},
    {id:'hsc', en:'HSC (Class 11–12)', bn:'এইচএসসি (১১শ–১২শ শ্রেণি)', short:'HSC', color:'#C2410C', subjects:[
      S_('physics','Physics','পদার্থবিজ্ঞান',PHY,{full:'phy'}), S_('chemistry','Chemistry','রসায়ন',CHEM,{full:'chem'}), S_('hmath','Higher Mathematics','উচ্চতর গণিত',MATH),
      S_('biology','Biology','জীববিজ্ঞান',BIO), S_('ict','ICT','তথ্য ও যোগাযোগ প্রযুক্তি',ICT), S_('english','English','ইংরেজি',ENG), S_('bangla','Bangla','বাংলা',BOOK),
      S_('accounting','Accounting','হিসাববিজ্ঞান',['khan','wiki']), S_('economics','Economics','অর্থনীতি',['khan','wiki']), S_('statistics','Statistics','পরিসংখ্যান',['desmos','khan','wolfram'])]},
    {id:'admission', en:'University Admission', bn:'বিশ্ববিদ্যালয় ভর্তি', short:'Admission', color:'#0B7285', subjects:[
      S_('engineering','Engineering (BUET, RUET, CUET, KUET)','ইঞ্জিনিয়ারিং (বুয়েট, রুয়েট, চুয়েট, কুয়েট)',['desmos','phet','ptable','wolfram']),
      S_('medical','Medical (MBBS)','মেডিকেল (এমবিবিএস)',['khan','ptable','wiki']), S_('varsity-sci','University Science Unit','বিশ্ববিদ্যালয় বিজ্ঞান ইউনিট',['desmos','phet','ptable']),
      S_('varsity-bus','University Business Unit','বিশ্ববিদ্যালয় ব্যবসায় ইউনিট',['khan','wiki']), S_('varsity-arts','University Arts Unit','বিশ্ববিদ্যালয় মানবিক ইউনিট',['wiki','dict']),
      S_('gk','General Knowledge & Current Affairs','সাধারণ জ্ঞান ও সাম্প্রতিক বিষয়',['wiki']), S_('adm-english','English for Admission','ভর্তি পরীক্ষার ইংরেজি',ENG)]},
    {id:'skills', en:'Skills & University', bn:'দক্ষতা ও বিশ্ববিদ্যালয়', short:'Skills', color:'#AE3EC9', subjects:[
      S_('spoken','Spoken English','স্পোকেন ইংলিশ',['duolingo','dict']), S_('ielts','IELTS Preparation','আইইএলটিএস প্রস্তুতি',['dict','duolingo','wiki']),
      S_('python','Programming with Python','পাইথন প্রোগ্রামিং',['python','w3']), S_('web','Web Design','ওয়েব ডিজাইন',['w3']),
      S_('office','Microsoft Office & Excel','মাইক্রোসফট অফিস ও এক্সেল',['w3','khan']), S_('calculus','Calculus & Linear Algebra','ক্যালকুলাস ও লিনিয়ার অ্যালজেবরা',['desmos','geogebra','wolfram','mitocw']),
      S_('freelancing','Freelancing Basics','ফ্রিল্যান্সিং বেসিক',['w3','wiki']), S_('studyskills','Study Skills','পড়াশোনার কৌশল',['pomofocus','excalidraw'])]}
  ];
  const lvById = id => LEVELS.find(l => l.id === id);
  const sbById = (l, id) => l && l.subjects.find(s => s.id === id);
  let myLevel = localStorage.getItem('km-level') || '';
  const setLevelLabel = () => { const l = lvById(myLevel); window.KM_LEVEL = l ? l.en : ''; };
  setLevelLabel();

  /* teacher-added videos per subject: content.json → "subjects": {"ssc-physics": {"videos":[{title,url}]}} */
  let CONTENT = null;
  const loadContent = () => CONTENT ? Promise.resolve(CONTENT) :
    fetch('content.json', {cache: 'no-cache'}).then(r => r.json()).then(j => (CONTENT = j || {})).catch(() => (CONTENT = {}));

  const css = document.createElement('style');
  css.textContent = `
.hub{display:flex;flex-direction:column;gap:14px}
.hub-hero{background:linear-gradient(135deg,var(--navy),#3B3F8F);color:#fff;border-radius:18px;padding:20px;display:flex;flex-direction:column;gap:12px}
.hub-hero h1{color:#fff;font-size:24px}
.hub-hero p{margin:0;opacity:.85}
.hub-ask{display:flex;gap:8px}
.hub-ask input{flex:1;min-width:0;border:0;border-radius:12px;padding:12px 14px;font:15px var(--font-body)}
.hub-ask button{border:0;border-radius:12px;background:var(--accent-fill);color:#fff;font-weight:700;padding:0 16px;min-height:46px}
.lv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.lv{display:flex;flex-direction:column;gap:6px;align-items:flex-start;text-align:left;border:1.5px solid var(--line);background:var(--surface);border-radius:14px;padding:14px;min-height:84px;color:var(--ink)}
.lv b{font-size:15px;color:var(--navy)}
.lv small{color:var(--muted);font-size:12.5px}
.lv i{width:28px;height:6px;border-radius:9px;display:block}
.lv[aria-pressed="true"]{border-color:var(--accent-fill);box-shadow:0 0 0 2px var(--accent-fill) inset}
.sb-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px}
.sb{display:flex;flex-direction:column;gap:4px;text-align:left;border:1px solid var(--line);background:var(--surface);border-radius:14px;padding:14px;min-height:72px;color:var(--ink)}
.sb b{color:var(--navy)}
.sb .star{font-size:11.5px;font-weight:700;color:var(--accent)}
.rowhead{display:flex;justify-content:space-between;align-items:baseline;gap:10px}
.rowhead a,.rowhead button.link{border:0;background:none;color:var(--accent);font-weight:700;padding:0;cursor:pointer}
.qform{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end}
.qform .field{flex:1 1 180px}
.qform select,.qform input{font:inherit;border:1px solid var(--line);border-radius:10px;padding:8px 12px;min-height:44px;background:var(--surface);color:var(--ink)}
.chiprow{display:flex;gap:6px;flex-wrap:wrap}
.chiprow button{border:1px solid var(--line);background:var(--soft);border-radius:999px;padding:6px 12px;min-height:36px;font-weight:600;font-size:13px;color:var(--ink)}
`;
  document.head.appendChild(css);

  /* ---------- home: hub on top, HSC course below ---------- */
  const homeInner = VIEWS.home;
  VIEWS.home = function(arg){
    homeInner(arg);
    const lv = lvById(myLevel);
    const hub = document.createElement('div'); hub.className = 'hub';
    hub.innerHTML = `
      <section class="hub-hero">
        <div class="eyebrow" style="color:#FFB27A">${tl('Free for every student', 'সব শিক্ষার্থীর জন্য ফ্রি')}</div>
        <h1>${tl('What do you want to learn today?', 'আজ কী শিখতে চাও?')}</h1>
        <p>${tl('Any class, any subject. Ask Kumar AI, take AI quizzes, use free tools.', 'যেকোনো ক্লাস, যেকোনো বিষয়। Kumar AI-কে জিজ্ঞেস করো, AI কুইজ দাও, ফ্রি টুলস ব্যবহার করো।')}</p>
        <form class="hub-ask" id="hubAsk"><input id="hubQ" placeholder="${tl('Ask anything, e.g. solve x² − 5x + 6 = 0', 'যেকোনো প্রশ্ন করো, যেমন x² − 5x + 6 = 0 সমাধান করো')}" aria-label="${tl('Ask Kumar AI', 'Kumar AI-কে জিজ্ঞেস করো')}"><button>${tl('Ask AI', 'জিজ্ঞেস করো')}</button></form>
      </section>
      <section style="display:flex;flex-direction:column;gap:10px">
        <div class="rowhead"><h2>${tl('Choose your class', 'তোমার ক্লাস বেছে নাও')}</h2></div>
        <div class="lv-grid">${LEVELS.map(l => `<button class="lv" data-lv="${l.id}" aria-pressed="${l.id === myLevel}"><i style="background:${l.color}"></i><b>${esc(tl(l.en, l.bn))}</b><small>${bn(l.subjects.length)} ${tl('subjects', 'বিষয়')}</small></button>`).join('')}</div>
      </section>
      ${lv ? `<section style="display:flex;flex-direction:column;gap:10px">
        <div class="rowhead"><h2>${tl('Your subjects', 'তোমার বিষয়')} · ${esc(tl(lv.short, lv.bn))}</h2><button class="link" data-lv="${lv.id}">${tl('All →', 'সব →')}</button></div>
        <div class="sb-grid">${lv.subjects.slice(0, 6).map(s => subjCard(lv, s)).join('')}</div></section>` : ''}
      <section style="display:flex;flex-direction:column;gap:10px">
        <div class="rowhead"><h2>${tl('Free tools', 'ফ্রি টুলস')}</h2><button class="link" id="allTools">${tl('All tools →', 'সব টুলস →')}</button></div>
        ${window.KM_TOOLS ? KM_TOOLS.row(['desmos', 'geogebra', 'phet', 'ptable', 'wolfram', 'khan']) : ''}
      </section>
      <section style="display:flex;flex-direction:column;gap:4px;margin-top:6px">
        <div class="eyebrow">${tl('Featured course', 'বিশেষ কোর্স')}</div>
      </section>`;
    const after = app.querySelector('.hello');
    if(after) after.after(hub); else app.prepend(hub);
    hub.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => { myLevel = b.dataset.lv; localStorage.setItem('km-level', myLevel); setLevelLabel(); go('level', {id: myLevel}); });
    hub.querySelectorAll('[data-sb]').forEach(b => b.onclick = () => openSubject(b.dataset.lvl, b.dataset.sb));
    const at = hub.querySelector('#allTools'); if(at) at.onclick = () => go('tools');
    if(window.KM_TOOLS) KM_TOOLS.wire(hub);
    hub.querySelector('#hubAsk').onsubmit = e => { e.preventDefault(); const q = hub.querySelector('#hubQ').value.trim(); if(window.KUMAR_AI){ q ? KUMAR_AI.askNow(q) : KUMAR_AI.open(); } };
  };

  function subjCard(l, s){
    return `<button class="sb" data-lvl="${l.id}" data-sb="${s.id}"><b>${esc(tl(s.en, s.bn))}</b>${s.full ? `<span class="star">★ ${tl('Full course', 'পূর্ণ কোর্স')}</span>` : `<small class="muted">${tl('AI tutor · AI quiz · tools', 'AI শিক্ষক · AI কুইজ · টুলস')}</small>`}</button>`;
  }
  function openSubject(lid, sid){ go('course', {lv: lid, sb: sid}); }

  /* ---------- level page ---------- */
  VIEWS.level = function({id}){
    const l = lvById(id); if(!l){ go('home', undefined, false); return; }
    app.innerHTML = `
    <section style="display:flex;flex-direction:column;gap:6px">
      <div class="eyebrow">${tl('Class', 'ক্লাস')}</div>
      <h1>${esc(tl(l.en, l.bn))}</h1>
      <div class="muted">${tl('Pick a subject. Every subject has an AI tutor, AI practice quizzes and free tools; video classes are added by your teacher.', 'একটি বিষয় বেছে নাও। প্রতিটি বিষয়ে AI শিক্ষক, AI অনুশীলন কুইজ ও ফ্রি টুলস আছে; ভিডিও ক্লাস শিক্ষক যোগ করবেন।')}</div>
    </section>
    <div class="sb-grid">${l.subjects.map(s => subjCard(l, s)).join('')}</div>`;
    app.querySelectorAll('[data-sb]').forEach(b => b.onclick = () => openSubject(b.dataset.lvl, b.dataset.sb));
  };

  /* ---------- subject page ---------- */
  VIEWS.course = function({lv, sb}){
    const l = lvById(lv), s = sbById(l, sb); if(!s){ go('home', undefined, false); return; }
    const subjName = tl(s.en, s.bn), lvName = tl(l.en, l.bn);
    const prompts = KM_LANG === 'bn'
      ? [`${s.bn}-এর গুরুত্বপূর্ণ টপিকগুলো কী কী?`, `${s.bn}-এর একটা কঠিন টপিক সহজ করে বুঝিয়ে দাও`, `${s.bn} পড়ার সেরা কৌশল কী?`, `${s.bn}-এর একটা অঙ্ক বা প্রশ্ন ধাপে ধাপে সমাধান করো`]
      : [`What are the most important topics in ${s.en}?`, `Explain a hard ${s.en} topic simply`, `How should I study ${s.en}?`, `Give me a ${s.en} problem and solve it step by step`];
    app.innerHTML = `
    <section style="display:flex;flex-direction:column;gap:6px">
      <div class="eyebrow">${esc(lvName)}</div>
      <h1>${esc(subjName)}</h1>
    </section>
    ${s.full ? `<section class="card hello"><b>★ ${tl('Full course with Kumar Math lecture sheets, question bank and 30-day routine', 'Kumar Math লেকচার শিট, প্রশ্নব্যাংক ও ৩০ দিনের রুটিনসহ পূর্ণ কোর্স')}</b><button class="btn hot" id="fullC">${tl('Open course', 'কোর্স খোলো')}</button></section>` : ''}
    <section class="card" style="display:flex;flex-direction:column;gap:12px">
      <h2>${tl('Ask your AI tutor', 'তোমার AI শিক্ষককে জিজ্ঞেস করো')}</h2>
      <div class="muted">${tl(`Kumar AI explains ${s.en} for ${l.short} students, solves problems step by step and answers by voice.`, `Kumar AI ${l.bn} শিক্ষার্থীদের জন্য ${s.bn} বুঝিয়ে দেয়, ধাপে ধাপে সমাধান করে আর কথা বলে উত্তর দেয়।`)}</div>
      <div class="chiprow">${prompts.map((p, i) => `<button data-p="${i}">${esc(p)}</button>`).join('')}</div>
      <form class="hub-ask" id="cAsk"><input id="cQ" style="border:1px solid var(--line)" placeholder="${tl(`Ask about ${s.en}…`, `${s.bn} নিয়ে প্রশ্ন করো…`)}"><button>${tl('Ask', 'জিজ্ঞেস করো')}</button></form>
    </section>
    <section class="card" style="display:flex;flex-direction:column;gap:12px">
      <h2>${tl('AI practice quiz', 'AI অনুশীলন কুইজ')}</h2>
      <div class="muted">${tl('Kumar AI writes fresh MCQs for you every time, with answers and explanations.', 'প্রতিবার Kumar AI তোমার জন্য নতুন MCQ বানায়, উত্তর ও ব্যাখ্যাসহ।')}</div>
      <div class="qform">
        <div class="field"><label for="qTopic">${tl('Topic (optional)', 'টপিক (ইচ্ছা হলে)')}</label><input id="qTopic" maxlength="80" placeholder="${tl('e.g. fractions, Newton\'s laws, tenses', 'যেমন: ভগ্নাংশ, নিউটনের সূত্র, টেন্স')}"></div>
        <div class="field" style="flex:0 1 120px"><label for="qN">${tl('Questions', 'প্রশ্ন')}</label><select id="qN"><option value="5">${bn(5)}</option><option value="10" selected>${bn(10)}</option><option value="15">${bn(15)}</option></select></div>
        <div class="field" style="flex:0 1 140px"><label for="qD">${tl('Level', 'মান')}</label><select id="qD"><option value="easy">${tl('Easy', 'সহজ')}</option><option value="medium" selected>${tl('Medium', 'মাঝারি')}</option><option value="hard">${tl('Hard', 'কঠিন')}</option></select></div>
        <button class="btn hot" id="qGo">${tl('Make my quiz', 'কুইজ বানাও')}</button>
      </div>
      <div class="msg" id="qMsg" role="status"></div>
    </section>
    <section class="card" style="display:flex;flex-direction:column;gap:12px">
      <h2>${tl('Video classes', 'ভিডিও ক্লাস')}</h2>
      <div id="cVids" class="vlist"><div class="msg">${tl('Loading…', 'লোড হচ্ছে…')}</div></div>
    </section>
    <section style="display:flex;flex-direction:column;gap:10px">
      <h2>${tl('Useful free tools', 'কাজের ফ্রি টুলস')}</h2>
      ${window.KM_TOOLS ? KM_TOOLS.row(s.tools) : ''}
    </section>`;
    window.KM_LEVEL = `${l.en}, subject: ${s.en}`;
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
    const msg = document.getElementById('qMsg'), btn = document.getElementById('qGo');
    const say = (t, err) => { if(msg){ msg.textContent = t; msg.classList.toggle('err', !!err); } };
    if(!window.KUMAR_AI || !KUMAR_AI.aiReady()){ say(tl('Log in to make AI quizzes.', 'AI কুইজ বানাতে লগইন করো।'), true); return; }
    if(!navigator.onLine){ say(tl('AI quizzes need the internet.', 'AI কুইজের জন্য ইন্টারনেট লাগবে।'), true); return; }
    const topic = document.getElementById('qTopic').value.trim().slice(0, 80), n = +document.getElementById('qN').value, d = document.getElementById('qD').value;
    busy = true; btn.disabled = true; say(tl('Kumar AI is writing your quiz… (about 10–20 seconds)', 'Kumar AI তোমার কুইজ বানাচ্ছে… (১০–২০ সেকেন্ড)'));
    const lang = KM_LANG === 'bn' ? 'Bangla' : 'English';
    const prompt = `Create ${n} multiple-choice questions for a student in Bangladesh.
Level: ${l.en}. Subject: ${s.en}.${topic ? ' Topic: ' + topic + '.' : ' Cover a mix of important topics from the Bangladesh NCTB syllabus for this level.'}
Difficulty: ${d}. Language of questions, options and explanations: ${lang} (keep formulas, symbols and English-subject content natural).
Rules: exactly 4 options each; one correct answer; facts must be accurate; no trick or ambiguous questions; explanation 1-2 short sentences; no markdown.
Return only JSON: {"questions":[{"q":"question","options":["A","B","C","D"],"answer":0,"explain":"why"}]} where answer is the 0-based index of the correct option.`;
    try{
      const j = await KUMAR_AI.genJSON(prompt);
      const qs = (j && Array.isArray(j.questions) ? j.questions : []).filter(x => x && typeof x.q === 'string' && Array.isArray(x.options) && x.options.length === 4 && Number.isInteger(x.answer) && x.answer >= 0 && x.answer < 4)
        .slice(0, n).map((x, i) => ({id: `ai-${Date.now()}-${i}`, ch: null, ai: true, label: `${tl(s.en, s.bn)} · AI`, q: String(x.q), o: x.options.map(String), a: x.answer, e: String(x.explain || '')}));
      if(qs.length < 3) throw new Error('bad');
      say('');
      startQuiz({title: `${tl(s.en, s.bn)}${topic ? ': ' + topic : ''} (AI)`, qs});
    }catch(e){
      const m = String(e && e.message || e);
      say(/429|quota|exhaust/i.test(m) ? tl("Today's free AI limit is used up. Try again tomorrow.", 'আজকের ফ্রি AI সীমা শেষ। কাল আবার চেষ্টা করো।')
        : tl('Could not make the quiz. Please try again.', 'কুইজ বানানো যায়নি। আবার চেষ্টা করো।'), true);
    }finally{ busy = false; if(btn) btn.disabled = false; }
  }

  if(cur && cur.view === 'home') VIEWS.home(cur.arg);   // first screen was drawn before this file loaded
})();
