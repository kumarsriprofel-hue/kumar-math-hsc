/* Kumar Math Solver: a maths problem goes to two different free Google Gemini models at once
   (through Firebase AI Logic, logged-in students, the app's own free quota).
   The first one that answers gives the steps; the other solves it on its own and checks the final answer.
   (Free keyless AIs such as Pollinations and DeepSeek's API no longer accept requests from web apps without a paid key.)
   Used by the Math Solver screen (Tools) and by Kumar AI when a student types a sum. */
(function(){
  'use strict';
  if(typeof VIEWS === 'undefined') return;

  const MODEL_A = 'gemini-3.5-flash-lite', MODEL_B = 'gemini-3.1-flash-lite';

  const SYS = lang => `You are a careful mathematics tutor for school, college and university students in Bangladesh.
Solve the student's problem correctly. Double-check every calculation before answering.
Write the steps in ${lang}: short, one idea per step, plain text only (use ^ for powers, sqrt() for roots, * for multiply; no LaTeX, no markdown).
If the problem is not maths or science calculation, solve it anyway if it is a study question, otherwise put a polite note in "final".
Reply ONLY with JSON: {"steps":["step 1","step 2"],"final":"the final answer, one short sentence","key":"only the bare final value(s), e.g. x=2, x=3 or 12.5 or e^x(x-1)+C"}`;

  function parse(t){
    if(!t) throw new Error('empty');
    const s = String(t).replace(/^\s*```(json)?/i, '').replace(/```\s*$/, '').trim();
    const j = JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1));
    const steps = (Array.isArray(j.steps) ? j.steps : []).map(x => String(x).trim()).filter(Boolean).slice(0, 25);
    if(!steps.length || !j.final) throw new Error('bad');
    return {steps, final: String(j.final).trim(), key: String(j.key || j.final).trim()};
  }

  async function gemini(q, lang, model){
    if(!window.KUMAR_AI || !KUMAR_AI.aiReady()) throw new Error('login');
    if(!navigator.onLine) throw new Error('offline');
    const j = await KUMAR_AI.genJSON(SYS(lang) + '\n\nProblem: ' + q, {temperature: 0.1, model});
    return parse(JSON.stringify(j));
  }

  // Compare two final answers: same values in any order, numbers to 4 decimals.
  const canon = k => String(k || '').toLowerCase().replace(/\s|\$|\\/g, '').replace(/[−–]/g, '-').replace(/[×·]/g, '*').replace(/÷/g, '/')
    .replace(/\+c$/, '').replace(/^[a-z]+=/, '').split(/,|;|\band\b|\bor\b|এবং|অথবা/).map(p => p.replace(/^[a-z]\w*=/, ''))
    .filter(Boolean).map(p => { const n = Number(p); return Number.isFinite(n) ? String(Math.round(n * 1e4) / 1e4) : p; }).sort().join(',');
  async function sameAnswer(q, a, b){
    if(canon(a.key) === canon(b.key)) return true;
    // Different wording (e.g. e^x(x-1) vs xe^x - e^x): let Gemini judge whether they are equal.
    try{
      if(!window.KUMAR_AI || !KUMAR_AI.aiReady()) return null;
      const j = await KUMAR_AI.genJSON(`Problem: ${q}\nAnswer A: ${a.final} (${a.key})\nAnswer B: ${b.final} (${b.key})\nAre A and B mathematically the same final answer? Reply only JSON {"same": true or false}.`, {temperature: 0, model: MODEL_A});
      return !!(j && j.same);
    }catch(e){ return null; }
  }

  const SRC = {a: 'Gemini 3.5 Flash-Lite', b: 'Gemini 3.1 Flash-Lite'};
  /* solve(q, onFirst) → {primary, secondary, agree, src, errors}. onFirst(result) fires as soon as one AI answers. */
  async function solve(q, onFirst){
    const lang = KM_LANG === 'bn' ? 'Bangla' : 'English';
    const out = {primary: null, secondary: null, agree: null, src: null, src2: null, errors: {}};
    const jobs = {a: gemini(q, lang, MODEL_A), b: gemini(q, lang, MODEL_B)};
    let firstDone = false;
    const settle = Object.entries(jobs).map(([k, p]) => p.then(r => {
      if(!out.primary){ out.primary = r; out.src = k; if(!firstDone && onFirst){ firstDone = true; try{ onFirst(out); }catch(e){} } }
      else { out.secondary = r; out.src2 = k; }
    }, e => { out.errors[k] = e; }));
    await Promise.all(settle);
    if(out.primary && out.secondary) out.agree = await sameAnswer(q, out.primary, out.secondary);
    return out;
  }
  function errorText(out){
    const e = String((out.errors.a && out.errors.a.message) || (out.errors.b && out.errors.b.message) || '');
    if(/login/.test(e)) return tl('Log in to use the AI solver. Meanwhile you can try Mathway in Tools.', 'AI সলভার ব্যবহার করতে লগইন করো। ততক্ষণ টুলস থেকে Mathway ব্যবহার করতে পারো।');
    if(!navigator.onLine || /offline/.test(e)) return tl('The solver needs the internet.', 'সমাধানের জন্য ইন্টারনেট লাগবে।');
    if(/429|quota|exhaust/i.test(e)) return tl("Today's free AI limit is used up. Try again later, or use Mathway in Tools.", 'আজকের ফ্রি AI সীমা শেষ। পরে চেষ্টা করো, অথবা টুলস থেকে Mathway ব্যবহার করো।');
    return tl('Could not solve it right now. Please try again in a minute.', 'এখন সমাধান করা গেল না। এক মিনিট পরে আবার চেষ্টা করো।');
  }
  function checkLine(out){
    if(!out.secondary) return tl('Checked by one AI only (the second AI was busy).', 'শুধু একটি AI দিয়ে করা (দ্বিতীয় AI ব্যস্ত ছিল)।');
    if(out.agree === true) return tl(`✓ ${SRC[out.src2]} got the same answer.`, `✓ ${SRC[out.src2]}-ও একই উত্তর পেয়েছে।`);
    if(out.agree === false) return tl(`⚠ ${SRC[out.src2]} got a different answer: ${out.secondary.final} Check the steps carefully or ask your teacher.`, `⚠ ${SRC[out.src2]} ভিন্ন উত্তর পেয়েছে: ${out.secondary.final} ধাপগুলো মিলিয়ে দেখো বা শিক্ষককে জিজ্ঞেস করো।`);
    return tl(`${SRC[out.src2]} also answered: ${out.secondary.final}`, `${SRC[out.src2]}-এর উত্তর: ${out.secondary.final}`);
  }
  // Plain text for Kumar AI's chat bubble
  function asText(out){
    if(!out.primary) return errorText(out);
    const p = out.primary;
    return `${p.steps.map((s, i) => `${bn(i + 1)}. ${s}`).join('\n')}\n\n${tl('Answer: ', 'উত্তর: ')}${p.final}\n\n${tl('Solved by ', 'সমাধান করেছে ')}${SRC[out.src]}. ${checkLine(out)}`;
  }

  // Is this message a maths problem to solve?
  function isMath(t){
    const s = String(t || '').toLowerCase();
    if(/\b(solve|calculate|evaluate|simplify|factori[sz]e|integrate|differentiate|derivative|integral|limit of|find the value|find x|how much is|what is \d)/.test(s)) return true;
    if(/(সমাধান কর|নির্ণয় কর|মান নির্ণয়|মান বের|সরল কর|উৎপাদকে বিশ্লেষণ|যোগজ|অন্তরজ|অন্তরীকরণ|যোগজীকরণ|হিসাব কর|কত হবে|কত\?)/.test(s) && /[\d০-৯x]/.test(s)) return true;
    if(!/[\d০-৯]/.test(s) || /https?:/.test(s)) return false;
    const pure = /^[\d০-৯\s+\-*/×÷^().=?xyπ√%,.]+$/i.test(s.replace(/কত\??|what is|how much is/g, ''));
    const strong = /[+*/×÷^=√∫]/.test(s.replace(/[\d০-৯]\s*-\s*[\d০-৯]/g, ' '));   // "Class 6-8" is a range, not a sum
    return pure || (strong && /[\d০-৯a-z)]\s*[+\-*/×÷^=]\s*[\d০-৯a-z(√]/.test(s));
  }

  /* ---------- Math Solver screen ---------- */
  const css = document.createElement('style');
  css.textContent = `
.sv-box{display:flex;flex-direction:column;gap:12px}
.sv-box textarea{font:600 18px/1.5 var(--font-body);border:1.5px solid var(--line);border-radius:18px;padding:14px 16px;min-height:96px;background:var(--surface-2);color:var(--ink);resize:vertical}
.sv-box textarea:focus{outline:0;border-color:var(--brand);box-shadow:0 0 0 4px color-mix(in srgb,var(--brand) 16%,transparent)}
.sv-keys{display:flex;gap:6px;flex-wrap:wrap}
.sv-keys button{border:1px solid var(--line);background:var(--surface);border-radius:10px;min-width:44px;min-height:40px;font-weight:700}
.sv-steps{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px;counter-reset:st}
.sv-steps li{position:relative;padding:10px 12px 10px 48px;border-radius:14px;background:var(--surface-2);border:1px solid var(--line);counter-increment:st;line-height:1.55}
.sv-steps li::before{content:counter(st);position:absolute;left:10px;top:9px;width:28px;height:28px;border-radius:9px;background:var(--brand-soft);color:var(--brand);font-weight:800;display:grid;place-items:center;font-size:14px}
.sv-final{border-radius:16px;padding:14px 16px;background:linear-gradient(135deg,color-mix(in srgb,#16A34A 14%,var(--surface)),var(--surface));border:1px solid color-mix(in srgb,#16A34A 35%,var(--line));font-size:18px;font-weight:800;color:var(--navy)}
.sv-check{font-size:14px;font-weight:600;padding:10px 12px;border-radius:12px;background:var(--soft)}
.sv-check.ok{background:var(--good-bg);color:var(--good)}
.sv-check.no{background:var(--bad-bg);color:var(--bad)}
.sv-src{font-size:12.5px;color:var(--muted)}
`;
  document.head.appendChild(css);

  const EX = () => KM_LANG === 'bn'
    ? ['x² − 5x + 6 = 0 সমাধান করো', '∫ x·eˣ dx নির্ণয় করো', '২৫% of ৮৪০ কত?', 'sin30° + cos60° এর মান', '2x + 3y = 12, x − y = 1 সমাধান করো']
    : ['Solve x² − 5x + 6 = 0', 'Integrate x·e^x dx', 'What is 25% of 840?', 'Differentiate sin(x²)', 'Solve 2x + 3y = 12 and x − y = 1'];
  const KEYS = ['x', 'y', '²', '³', '^', '√', '(', ')', 'π', '∫', '÷', '×', '='];

  VIEWS.solver = function(arg){
    const ex = EX();
    app.innerHTML = `
    <section class="page-hero" style="--c:#4F46E5"><span class="pic">🧮</span><div style="min-width:0">
      <div class="eyebrow">${tl('Math solver', 'অঙ্ক সমাধান')}</div>
      <h1>${tl('Kumar Math Solver', 'কুমার ম্যাথ সলভার')}</h1>
      <p>${tl('Two Google Gemini AIs solve your problem step by step and check each other.', 'দুটি Google Gemini AI ধাপে ধাপে সমাধান করে এবং একে অপরের উত্তর মিলিয়ে দেখে।')}</p></div>
    </section>
    <section class="card sv-box">
      <label for="svQ" style="font-weight:800;color:var(--navy)">${tl('Type your maths problem', 'তোমার অঙ্কটি লেখো')}</label>
      <textarea id="svQ" maxlength="600" placeholder="${tl('e.g. Solve 3x − 7 = 11', 'যেমন: 3x − 7 = 11 সমাধান করো')}"></textarea>
      <div class="sv-keys">${KEYS.map(k => `<button type="button" data-key="${esc(k)}">${esc(k)}</button>`).join('')}</div>
      <div class="actions" style="justify-content:flex-start"><button class="btn hot" id="svGo">${tl('Solve step by step', 'ধাপে ধাপে সমাধান')}</button><button class="btn alt" data-tool="desmos">📈 ${tl('Graph it in Desmos', 'Desmos-এ গ্রাফ')}</button></div>
      <div class="chiprow">${ex.map((e, i) => `<button type="button" data-ex="${i}">${esc(e)}</button>`).join('')}</div>
    </section>
    <div id="svOut"></div>
    <div class="msg">${tl('Your problem is sent to Google Gemini to solve it. Don\'t type personal details. AI can make mistakes; check with your teacher.', 'সমাধানের জন্য তোমার অঙ্কটি Google Gemini-তে পাঠানো হয়। ব্যক্তিগত তথ্য লিখবে না। AI ভুল করতে পারে; শিক্ষকের সাথে মিলিয়ে নাও।')}</div>`;
    const ta = document.getElementById('svQ');
    if(arg && arg.q) ta.value = arg.q;
    app.querySelectorAll('[data-key]').forEach(b => b.onclick = () => { const k = b.dataset.key, p = ta.selectionStart ?? ta.value.length; ta.value = ta.value.slice(0, p) + k + ta.value.slice(ta.selectionEnd ?? p); ta.focus(); ta.selectionStart = ta.selectionEnd = p + k.length; });
    app.querySelectorAll('[data-ex]').forEach(b => b.onclick = () => { ta.value = ex[+b.dataset.ex]; run(); });
    if(window.KM_TOOLS) KM_TOOLS.wire(app);
    document.getElementById('svGo').onclick = run;
    let busy = false;
    async function run(){
      const q = ta.value.trim(); if(!q || busy) return;
      busy = true; const btn = document.getElementById('svGo'); btn.disabled = true;
      const box = document.getElementById('svOut');
      box.innerHTML = `<section class="card"><div class="muted">⏳ ${tl('Solving with two AIs… (about 5–15 seconds)', 'দুটি AI দিয়ে সমাধান হচ্ছে… (৫–১৫ সেকেন্ড)')}</div></section>`;
      const draw = (out, done) => {
        if(!document.getElementById('svOut')) return;
        if(!out.primary){ box.innerHTML = `<section class="card"><div class="msg err">${esc(errorText(out))}</div></section>`; return; }
        const p = out.primary, chk = done ? checkLine(out) : tl('Checking with the second AI…', 'দ্বিতীয় AI দিয়ে মিলিয়ে দেখা হচ্ছে…');
        box.innerHTML = `<section class="card sv-box">
          <div class="sec-h"><span class="hi">📝</span><h2>${tl('Step-by-step solution', 'ধাপে ধাপে সমাধান')}</h2></div>
          <ol class="sv-steps">${p.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
          <div class="sv-final">${tl('Answer: ', 'উত্তর: ')}${esc(p.final)}</div>
          <div class="sv-check ${done && out.agree === true ? 'ok' : done && out.agree === false ? 'no' : ''}">${esc(chk)}</div>
          <div class="sv-src">${tl('Solved by ', 'সমাধান করেছে ')}${esc(SRC[out.src])}</div>
          <div class="actions" style="justify-content:flex-start"><button class="btn alt" id="svExplain">🤖 ${tl('Ask Kumar AI to explain', 'Kumar AI-কে বুঝিয়ে বলতে বলো')}</button><button class="btn alt" data-tool="mathway">✔ ${tl('Check on Mathway', 'Mathway-তে মিলিয়ে দেখো')}</button><button class="btn alt" id="svSpeak">🔊 ${tl('Read answer', 'উত্তর শোনো')}</button></div>
        </section>`;
        document.getElementById('svExplain').onclick = () => { if(window.KUMAR_AI) KUMAR_AI.askNow(tl(`Explain this solution simply: ${q}. Answer: ${p.final}`, `এই সমাধানটা সহজ করে বুঝিয়ে দাও: ${q}। উত্তর: ${p.final}`)); };
        if(window.KM_TOOLS) KM_TOOLS.wire(box);
        document.getElementById('svSpeak').onclick = () => { if(window.KUMAR_AI) KUMAR_AI.speak(tl('Answer: ', 'উত্তর: ') + p.final); };
      };
      try{ const out = await solve(q, o => draw(o, false)); draw(out, true); }
      catch(e){ box.innerHTML = `<section class="card"><div class="msg err">${esc(tl('Could not solve it right now.', 'এখন সমাধান করা গেল না।'))}</div></section>`; }
      finally{ busy = false; const b2 = document.getElementById('svGo'); if(b2) b2.disabled = false; }
    }
    if(arg && arg.q && arg.auto) run();
  };

  window.KM_SOLVER = {solve, isMath, asText, errorText};
})();
