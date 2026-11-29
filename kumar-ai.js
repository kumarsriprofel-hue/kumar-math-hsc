/* Kumar AI: a voice study guide for Kumar Math HSC.
   Speaks Bangla (browser text-to-speech), listens (browser speech recognition, where the phone supports it),
   and answers from the app's own content: the routine, the student's progress, the lecture notes and the MCQ bank.
   It runs entirely in the app: no API key, no cost, works offline for everything except voice input.
   Loaded after the main script, so it can use its globals (S, cur, quiz, go, VIEWS, LECTURES, Q, SUBJECTS ...). */
(function(){
  'use strict';
  if(typeof VIEWS === 'undefined') return;

  const LS_AUTO = 'kai-auto', LS_MUTE = 'kai-mute';
  let auto = localStorage.getItem(LS_AUTO) === '1';      // speak a tip on every new screen
  let mute = localStorage.getItem(LS_MUTE) === '1';      // text only
  let open = false, greeted = false, rec = null, listening = false;

  /* ---------- styles ---------- */
  const css = document.createElement('style');
  css.textContent = `
.kai-fab{position:fixed;right:max(16px,env(safe-area-inset-right,0px));bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:30;
  display:flex;align-items:center;gap:8px;border:0;border-radius:999px;padding:8px 16px 8px 8px;min-height:52px;
  background:var(--navy);color:var(--surface);font:700 15px var(--font-body);box-shadow:0 6px 20px rgba(20,22,60,.28);cursor:pointer}
.kai-fab .kai-face{width:38px;height:38px;border-radius:50%;background:var(--accent-fill);display:grid;place-items:center;color:#fff;font:700 15px var(--font-display)}
.kai-fab.talking .kai-face,.kai-head .kai-face.talking{animation:kaiPulse 1s ease-in-out infinite}
@keyframes kaiPulse{0%,100%{box-shadow:0 0 0 0 rgba(255,122,26,.55)}50%{box-shadow:0 0 0 9px rgba(255,122,26,0)}}
@media (prefers-reduced-motion: reduce){.kai-fab.talking .kai-face,.kai-head .kai-face.talking{animation:none}}
.kai-panel{position:fixed;left:50%;transform:translateX(-50%);bottom:0;z-index:31;width:min(760px,100%);height:min(78vh,640px);
  background:var(--surface);color:var(--ink);border:1px solid var(--line);border-bottom:0;border-radius:18px 18px 0 0;
  box-shadow:0 -10px 40px rgba(20,22,60,.25);display:flex;flex-direction:column;padding-bottom:env(safe-area-inset-bottom,0px)}
.kai-head{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid var(--line)}
.kai-head .kai-face{width:36px;height:36px;border-radius:50%;background:var(--accent-fill);display:grid;place-items:center;color:#fff;font:700 14px var(--font-display);flex:none}
.kai-head b{display:block;font-size:16px}.kai-head small{color:var(--muted);font-size:12px}
.kai-head .sp{flex:1}
.kai-ib{border:1px solid var(--line);background:var(--soft);color:var(--ink);border-radius:10px;min-width:44px;min-height:40px;padding:4px 10px;font:600 13px var(--font-body);cursor:pointer}
@media (max-width:440px){.kai-head small{display:none}.kai-head{gap:6px;padding:10px}.kai-ib{padding:4px 7px;font-size:12px;min-width:38px}}
.kai-ib[aria-pressed="true"]{background:var(--navy);color:var(--surface);border-color:var(--navy)}
.kai-log{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px}
.kai-m{max-width:88%;padding:10px 13px;border-radius:14px;line-height:1.55;white-space:pre-line;font-size:15px}
.kai-m.ai{background:var(--soft);align-self:flex-start;border-top-left-radius:4px}
.kai-m.me{background:var(--navy);color:var(--surface);align-self:flex-end;border-top-right-radius:4px}
.kai-m .kai-acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.kai-m .kai-acts button{border:0;border-radius:8px;min-height:36px;padding:4px 12px;background:var(--accent-fill);color:#fff;font:700 13px var(--font-body);cursor:pointer}
.kai-m .kai-say{border:0;background:none;color:var(--accent);font:600 12px var(--font-body);padding:4px 0 0;cursor:pointer}
.kai-chips{display:flex;gap:6px;overflow-x:auto;padding:8px 14px;border-top:1px solid var(--line)}
.kai-chips button{flex:none;border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:999px;min-height:36px;padding:4px 12px;font:600 13px var(--font-body);cursor:pointer}
.kai-in{display:flex;gap:8px;padding:10px 14px 14px}
.kai-in input{flex:1;min-width:0;border:1px solid var(--line);border-radius:12px;padding:10px 12px;font:15px var(--font-body);background:var(--bg);color:var(--ink)}
.kai-mic{width:48px;min-height:46px;border:0;border-radius:12px;background:var(--accent-fill);color:#fff;font-size:20px;cursor:pointer}
.kai-mic.on{background:var(--bad);animation:kaiPulse 1s infinite}
.kai-send{min-height:46px;border:0;border-radius:12px;background:var(--navy);color:var(--surface);padding:0 14px;font:700 14px var(--font-body);cursor:pointer}
.kai-note{font-size:12px;color:var(--muted);padding:0 14px 6px}
.kai-tag{font-size:11px;color:var(--muted);margin-top:6px}
.kai-legal{font-size:10.5px;color:var(--muted);padding:0 14px 8px;line-height:1.4}
.kai-legal a{color:inherit}
.grecaptcha-badge{visibility:hidden}
body.kai-open main{padding-bottom:min(78vh,640px)}
`;
  document.head.appendChild(css);

  /* ---------- helpers ---------- */
  const _esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const toEn = s => String(s).replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d));
  const acct = () => (window.KM_ACCOUNT && KM_ACCOUNT.api) || null;
  const firstName = () => {
    const a = acct(), p = a && a.profile && a.profile();
    const n = (p && p.name) || '';
    return n.trim().split(/\s+/)[0] || '';
  };
  const isTeacher = () => { const a = acct(); return !!(a && a.isTeacher && a.isTeacher()); };
  const allChapters = () => [...subjChapters('phy'), ...subjChapters('chem')];
  const chLabel = id => `${subjOf(id)} ${paperName(id.split('-')[1])}, অধ্যায় ${chCode(id)}: ${chName(id)}`;
  const inExam = () => cur && cur.view === 'quiz' && typeof quiz !== 'undefined' && quiz && quiz.exam && !quiz.done;

  /* ---------- voice out ---------- */
  const synth = window.speechSynthesis || null;
  let bnVoice = null, voicesLoaded = false;
  function pickVoice(){
    if(!synth) return;
    const vs = synth.getVoices(); if(!vs.length) return;
    voicesLoaded = true;
    bnVoice = vs.find(v => /^bn[-_]BD/i.test(v.lang)) || vs.find(v => /^bn/i.test(v.lang)) || null;
  }
  if(synth){ pickVoice(); synth.onvoiceschanged = pickVoice; }

  // Make formulas and symbols readable for the voice.
  function speakable(t){
    return String(t)
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
      .replace(/→/g, ' উৎপন্ন করে ').replace(/⇌/g, ' উভমুখী ')
      .replace(/×/g, ' গুণ ').replace(/÷/g, ' ভাগ ').replace(/=/g, ' সমান ').replace(/\s\+\s/g, ' যোগ ').replace(/\s[−-]\s/g, ' বিয়োগ ')
      .replace(/²/g, ' স্কয়ার ').replace(/³/g, ' কিউব ').replace(/√/g, ' রুট ').replace(/°/g, ' ডিগ্রি ')
      .replace(/[*_#•·]/g, ' ').replace(/\s{2,}/g, ' ').trim();
  }
  /* Voice: 'male' = Gemini's male voice (Charon) when online and logged in, else the phone's voice made deeper;
     'phone' = the phone's own Bangla voice. */
  const LS_VOICE = 'kai-voice';
  let voiceMode = localStorage.getItem(LS_VOICE) || 'male';
  let speakSeq = 0, ttsOffUntil = 0, ttsModelP = null;
  const audio = new Audio();
  const ttsCache = new Map();                                   // chunk text -> blob URL, so "আবার শোনো" costs nothing
  const sentences = t => speakable(t).split(/(?<=[।?!.\n])\s+/).map(x => x.trim()).filter(Boolean);
  function speak(text){
    if(mute || !text) return;
    stopSpeaking();
    const seq = ++speakSeq;
    if(voiceMode === 'male' && aiReady() && navigator.onLine && Date.now() > ttsOffUntil){
      speakAI(text, seq).catch(() => { ttsOffUntil = Date.now() + 10 * 60000; if(seq === speakSeq) speakDevice(text, seq); });
      return;
    }
    speakDevice(text, seq);
  }
  function speakDevice(text, seq, fromPart){
    if(!synth) return;
    synth.cancel();
    // Chrome stops long utterances after ~15 s, so speak sentence by sentence.
    const parts = sentences(text).slice(fromPart || 0);
    parts.forEach((p, i) => {
      const u = new SpeechSynthesisUtterance(p);
      u.lang = bnVoice ? bnVoice.lang : 'bn-BD';
      if(bnVoice) u.voice = bnVoice;
      u.rate = 0.95; u.pitch = voiceMode === 'male' ? 0.7 : 1;     // deeper when the male voice isn't available
      if(i === 0) u.onstart = () => { if(seq === speakSeq) talking(true); };
      if(i === parts.length - 1){ u.onend = () => talking(false); u.onerror = () => talking(false); }
      synth.speak(u);
    });
  }
  // Short pieces so the first one comes back quickly; the next is fetched while the current one plays.
  function chunksOf(text){
    const out = []; let cur = '';
    sentences(text).forEach(x => {
      const lim = out.length ? 260 : 110;
      if(cur && (cur + ' ' + x).length > lim){ out.push(cur); cur = x; } else cur = cur ? cur + ' ' + x : x;
    });
    if(cur) out.push(cur);
    return out;
  }
  function ttsModel(){
    if(!ttsModelP) ttsModelP = loadAI().then(k => k.tts());
    ttsModelP.catch(() => { ttsModelP = null; });
    return ttsModelP;
  }
  async function ttsChunk(t){
    if(ttsCache.has(t)) return ttsCache.get(t);
    const model = await ttsModel();
    const res = await Promise.race([model.generateContent(t), new Promise((_, no) => setTimeout(() => no(new Error('tts timeout')), 25000))]);
    const part = res.response.inlineDataParts && res.response.inlineDataParts()[0];
    if(!part) throw new Error('no audio');
    const bin = atob(part.inlineData.data), bytes = new Uint8Array(bin.length);
    for(let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], {type: part.inlineData.mimeType || 'audio/wav'}));
    if(ttsCache.size > 40){ const [k, v] = ttsCache.entries().next().value; URL.revokeObjectURL(v); ttsCache.delete(k); }
    ttsCache.set(t, url);
    return url;
  }
  async function speakAI(text, seq){
    const chunks = chunksOf(text);
    const got = [];
    const get = i => (got[i] = got[i] || ttsChunk(chunks[i]));
    get(0); if(chunks.length > 1) get(1).catch(() => {});
    for(let i = 0; i < chunks.length; i++){
      let url;
      try{ url = await get(i); }
      catch(e){
        if(i === 0) throw e;                                       // nothing played yet: caller falls back to the phone voice
        if(seq === speakSeq){ ttsOffUntil = Date.now() + 10 * 60000; speakDevice(chunks.slice(i).join(' '), seq); }
        return;
      }
      if(seq !== speakSeq) return;
      if(i + 2 < chunks.length) get(i + 2).catch(() => {});
      audio.src = url; talking(true);
      await audio.play().catch(() => {});
      await new Promise(r => { audio.onended = r; audio.onpause = r; audio.onerror = r; });
      if(seq !== speakSeq) return;
    }
    talking(false);
  }
  function stopSpeaking(){ speakSeq++; try{ audio.pause(); }catch(e){} if(synth) synth.cancel(); talking(false); }
  function talking(on){
    fab.classList.toggle('talking', on);
    const f = panel.querySelector('.kai-head .kai-face'); if(f) f.classList.toggle('talking', on);
  }

  /* ---------- voice in ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  function listen(){
    if(!SR){ say('এই ফোন বা ব্রাউজারে ভয়েস দিয়ে প্রশ্ন করা যাচ্ছে না। নিচের ঘরে লিখে প্রশ্ন করো।'); return; }
    if(listening){ try{ rec.stop(); }catch(e){} return; }
    stopSpeaking();
    rec = new SR(); rec.lang = 'bn-BD'; rec.interimResults = true; rec.maxAlternatives = 1;
    const inp = panel.querySelector('.kai-in input'), mic = panel.querySelector('.kai-mic');
    let finalText = '';
    rec.onstart = () => { listening = true; mic.classList.add('on'); mic.setAttribute('aria-label', 'শোনা বন্ধ করো'); inp.placeholder = 'শুনছি... বলো'; };
    rec.onresult = e => {
      let t = ''; for(let i = 0; i < e.results.length; i++){ t += e.results[i][0].transcript; if(e.results[i].isFinal) finalText = t; }
      inp.value = t;
    };
    rec.onerror = e => {
      if(e.error === 'not-allowed' || e.error === 'service-not-allowed') say('মাইক্রোফোনের অনুমতি দেওয়া নেই। ফোনের সেটিংস থেকে অনুমতি দাও, অথবা লিখে প্রশ্ন করো।');
      else if(e.error === 'network') say('ভয়েস চিনতে ইন্টারনেট লাগে। নেট চালু করো, অথবা লিখে প্রশ্ন করো।');
      else if(e.error === 'no-speech') say('কিছু শুনতে পাইনি। মাইক চেপে আবার বলো।');
    };
    rec.onend = () => {
      listening = false; mic.classList.remove('on'); mic.setAttribute('aria-label', 'বলে প্রশ্ন করো'); inp.placeholder = 'প্রশ্ন লেখো বা মাইক চাপো';
      const t = (finalText || inp.value).trim(); if(t){ inp.value = ''; ask(t); }
    };
    try{ rec.start(); }catch(e){ listening = false; }
  }

  /* ---------- founder ---------- */
  const FOUNDER = 'Kumar Math-এর প্রতিষ্ঠাতা প্রফেল কুমার। তিনি রাজশাহী প্রকৌশল ও প্রযুক্তি বিশ্ববিদ্যালয়, মানে RUET-এর চতুর্থ বর্ষের শিক্ষার্থী, আর গত ৫ বছর ধরে এইচএসসি শিক্ষার্থীদের পদার্থবিজ্ঞান ও রসায়ন পড়াচ্ছেন। এই অ্যাপ আর আমি, Kumar AI, তাঁরই উদ্যোগে তৈরি, যাতে তোমরা ক্লাসের বাইরেও যেকোনো সময় পড়াশোনায় সাহায্য পাও। তাঁর সাথে যোগাযোগ: ০১৩০৪৫৩২৭৭৭।';

  /* ---------- second brain: Google Gemini through Firebase AI Logic ----------
     Used only for questions the app's own notes can't answer. App Check (reCAPTCHA) makes sure
     requests come from this app. Free tier (Spark plan): if the daily limit runs out we fall back to the notes. */
  const AI_SDK = 'https://www.gstatic.com/firebasejs/13.4.0/';
  const AI_SITE_KEY = '6LfeTDguAAAAAIv4Y_U-7r7zxUa1hF4Pu7TC1bEr';            // public reCAPTCHA site key (not a secret)
  const AI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];   // fast free-tier models; the bigger ones queue for a long time
  const AI_SYSTEM = `তুমি Kumar AI, বাংলাদেশের কোচিং "Kumar Math"-এর পড়াশোনার সহকারী। তোমার শিক্ষার্থীরা এইচএসসি বিজ্ঞান বিভাগের (NCTB সিলেবাস), মূলত পদার্থবিজ্ঞান ও রসায়ন পড়ে।
নিয়ম:
- সহজ, বন্ধুসুলভ বাংলায় "তুমি" সম্বোধনে উত্তর দাও; শিক্ষার্থী ইংরেজিতে লিখলে ইংরেজিতে দাও।
- উত্তর জোরে পড়ে শোনানো হবে, তাই ছোট রাখো (সাধারণত ১২০ শব্দের মধ্যে), markdown, টেবিল, LaTeX বা ইমোজি ব্যবহার করবে না। সূত্র সাধারণ লেখায় লেখো, যেমন F = ma।
- অঙ্ক হলে ধাপে ধাপে সংক্ষেপে সমাধান দেখাও এবং একক লিখো।
- পড়াশোনা, বিজ্ঞান, এইচএসসি/ভর্তি পরীক্ষা, পড়ার কৌশল ও ক্যারিয়ার পরামর্শে সাহায্য করো। অন্য বিষয়ে (বিনোদন, রাজনীতি, প্রেম ইত্যাদি) ভদ্রভাবে বলো যে তুমি শুধু পড়াশোনায় সাহায্য করো।
- নিশ্চিত না হলে বানিয়ে বলবে না; বলো শিক্ষককে জিজ্ঞেস করতে।
- কেউ জানতে চাইলে: তোমাকে ও Kumar Math অ্যাপ তৈরি করেছেন Kumar Math-এর প্রতিষ্ঠাতা প্রফেল কুমার, RUET-এর চতুর্থ বর্ষের শিক্ষার্থী, যিনি ৫ বছর ধরে এইচএসসি পড়াচ্ছেন।
- শিক্ষার্থীর ফোন নম্বর, ঠিকানা বা অন্য ব্যক্তিগত তথ্য চাইবে না।`;
  let aiP = null, aiChat = null, aiModelI = 0, aiTurns = 0;
  const aiReady = () => !!(acct() && acct().user && acct().user());          // logged-in users only
  function loadAI(){
    if(aiP) return aiP;
    aiP = (async () => {
      const [{initializeApp}, {initializeAppCheck, ReCaptchaEnterpriseProvider}, {getAI, getGenerativeModel, GoogleAIBackend}] =
        await Promise.all([import(AI_SDK + 'firebase-app.js'), import(AI_SDK + 'firebase-app-check.js'), import(AI_SDK + 'firebase-ai.js')]);
      const fapp = initializeApp(window.KM_FIREBASE_CONFIG, 'kumar-ai');
      initializeAppCheck(fapp, {provider: new ReCaptchaEnterpriseProvider(AI_SITE_KEY), isTokenAutoRefreshEnabled: true});
      const ai = getAI(fapp, {backend: new GoogleAIBackend()});
      const chat = name => getGenerativeModel(ai, {model: name, systemInstruction: AI_SYSTEM, generationConfig: {maxOutputTokens: 700, temperature: 0.4}});
      chat.tts = () => getGenerativeModel(ai, {model: 'gemini-3.8-flash-lite-tts',
        generationConfig: {responseModalities: ['AUDIO'], speechConfig: {voiceConfig: {prebuiltVoiceConfig: {voiceName: 'Charon'}}}}});
      return chat;
    })();
    aiP.catch(() => { aiP = null; });
    return aiP;
  }
  async function newChat(){
    const mk = await loadAI();
    aiChat = mk(AI_MODELS[aiModelI]).startChat({history: []}); aiTurns = 0;
  }
  const cleanAI = t => String(t).replace(/\*\*|__|`/g, '').replace(/^#+\s*/gm, '').replace(/^\s*[-*]\s+/gm, '• ').trim();
  async function askAI(text, context){
    if(!navigator.onLine){ say('এখন ইন্টারনেট নেই, তাই বড় AI থেকে উত্তর আনতে পারছি না। আমার নোট থেকে যা পারি বলি: অধ্যায়ের নাম বা মূল শব্দটা বলো।'); return; }
    if(!aiReady()){ say('এই প্রশ্নের উত্তর আমার নোটে নেই। বড় AI থেকে উত্তর আনতে আগে লগইন করো।'); return; }
    stopSpeaking();
    const m = bubble('ভাবছি...'), body = m.querySelector('.kai-txt');
    let full = '';
    for(let attempt = 0; attempt < AI_MODELS.length; attempt++){
      try{
        if(!aiChat || aiTurns >= 8) await newChat();
        const res = await Promise.race([aiChat.sendMessageStream(context ? `${context}\n\nশিক্ষার্থীর প্রশ্ন: ${text}` : text),
          new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 30000))]);
        for await (const ch of res.stream){ full += ch.text(); body.textContent = cleanAI(full); log.scrollTop = log.scrollHeight; }
        aiTurns++;
        break;
      }catch(e){
        const msg = String(e && (e.message || e));
        window.KUMAR_AI_LAST_ERROR = msg;
        if(/429|quota|exhaust|404|not found|timeout/i.test(msg) && aiModelI < AI_MODELS.length - 1 && !full){ aiModelI++; aiChat = null; continue; }
        aiChat = null;
        body.textContent = /429|quota|exhaust/i.test(msg) ? 'আজকের জন্য বড় AI-এর ফ্রি সীমা শেষ হয়ে গেছে। কাল আবার চেষ্টা করো, ততক্ষণ আমার নোট থেকে জিজ্ঞেস করো।'
          : /app.?check|recaptcha|403|permission/i.test(msg) ? 'বড় AI-এর সাথে যোগাযোগে নিরাপত্তা যাচাই ব্যর্থ হলো। অ্যাপটা একবার বন্ধ করে আবার খোলো।'
          : 'বড় AI থেকে উত্তর আনতে সমস্যা হলো। একটু পরে আবার চেষ্টা করো।';
        finishBubble(m, body.textContent);
        return;
      }
    }
    const answer = cleanAI(full) || 'দুঃখিত, এর উত্তর দিতে পারলাম না।';
    body.textContent = answer;
    const tag = document.createElement('div'); tag.className = 'kai-tag'; tag.textContent = 'Google Gemini-এর সাহায্যে · ভুল হতে পারে, দরকারে শিক্ষককে জিজ্ঞেস করো';
    m.appendChild(tag);
    finishBubble(m, answer);
  }

  /* ---------- UI ---------- */
  const fab = document.createElement('button');
  fab.className = 'kai-fab'; fab.type = 'button'; fab.setAttribute('aria-label', 'Kumar AI: ভয়েস গাইড খোলো');
  fab.innerHTML = '<span class="kai-face" aria-hidden="true">AI</span><span>Kumar AI</span>';
  const panel = document.createElement('section');
  panel.className = 'kai-panel'; panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Kumar AI');
  panel.innerHTML = `
    <div class="kai-head">
      <span class="kai-face" aria-hidden="true">AI</span>
      <div><b>Kumar AI</b><small>তোমার পড়ার গাইড · কথা বলে ও শোনে</small></div>
      <span class="sp"></span>
      <button class="kai-ib" data-k="auto" aria-pressed="${auto}" title="প্রতিটি পাতায় নিজে থেকে বলবে">অটো গাইড</button>
      <button class="kai-ib" data-k="voice" title="কণ্ঠ বদলাও">${voiceMode === 'male' ? 'পুরুষ কণ্ঠ' : 'ফোনের কণ্ঠ'}</button>
      <button class="kai-ib" data-k="mute" aria-pressed="${!mute}" aria-label="আওয়াজ">${mute ? '🔇' : '🔊'}</button>
      <button class="kai-ib" data-k="close" aria-label="বন্ধ করো">✕</button>
    </div>
    <div class="kai-log" aria-live="polite"></div>
    <div class="kai-note" hidden></div>
    <div class="kai-chips"></div>
    <div class="kai-legal">নোটে না থাকা প্রশ্নের উত্তর Google Gemini থেকে আসে, তাই প্রশ্নে নিজের ফোন নম্বর বা ব্যক্তিগত তথ্য লিখো না। Protected by reCAPTCHA: Google <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Privacy</a> &amp; <a href="https://policies.google.com/terms" target="_blank" rel="noopener">Terms</a> apply.</div>
    <form class="kai-in">
      <button type="button" class="kai-mic" aria-label="বলে প্রশ্ন করো">🎤</button>
      <input type="text" placeholder="প্রশ্ন লেখো বা মাইক চাপো" aria-label="Kumar AI-কে প্রশ্ন" autocomplete="off">
      <button type="submit" class="kai-send">পাঠাও</button>
    </form>`;
  document.body.append(fab, panel);
  const log = panel.querySelector('.kai-log'), chipsEl = panel.querySelector('.kai-chips');

  fab.onclick = () => toggle(true);
  panel.querySelector('[data-k="close"]').onclick = () => toggle(false);
  panel.querySelector('[data-k="auto"]').onclick = e => {
    auto = !auto; localStorage.setItem(LS_AUTO, auto ? '1' : '0'); e.currentTarget.setAttribute('aria-pressed', auto);
    say(auto ? 'অটো গাইড চালু। এখন থেকে তুমি যে পাতায় যাবে, আমি বলে দেব সেখানে কী করতে হবে।' : 'অটো গাইড বন্ধ। দরকার হলে আমাকে ডাকো।');
  };
  panel.querySelector('[data-k="voice"]').onclick = e => {
    voiceMode = voiceMode === 'male' ? 'phone' : 'male'; localStorage.setItem(LS_VOICE, voiceMode);
    e.currentTarget.textContent = voiceMode === 'male' ? 'পুরুষ কণ্ঠ' : 'ফোনের কণ্ঠ';
    ttsOffUntil = 0;
    say(voiceMode === 'male' ? 'এখন থেকে আমি পুরুষ কণ্ঠে কথা বলবো।' : 'এখন থেকে তোমার ফোনের নিজের কণ্ঠে কথা বলবো।');
  };
  panel.querySelector('[data-k="mute"]').onclick = e => {
    mute = !mute; localStorage.setItem(LS_MUTE, mute ? '1' : '0');
    e.currentTarget.setAttribute('aria-pressed', !mute); e.currentTarget.textContent = mute ? '🔇' : '🔊';
    if(mute) stopSpeaking(); else say('আওয়াজ চালু।');
  };
  panel.querySelector('.kai-mic').onclick = listen;
  panel.querySelector('.kai-in').onsubmit = e => {
    e.preventDefault(); const inp = e.target.querySelector('input'); const t = inp.value.trim(); if(!t) return; inp.value = ''; ask(t);
  };
  document.addEventListener('keydown', e => { if(e.key === 'Escape' && open) toggle(false); });

  function toggle(on){
    open = on; panel.hidden = !on; fab.hidden = on || hiddenHere(); document.body.classList.toggle('kai-open', on);
    if(on){
      if(!greeted){ greeted = true; greet(); } else chips(chipsFor());
      checkVoice();
      setTimeout(() => panel.querySelector('.kai-in input').focus({preventScroll: true}), 50);
    }else{ stopSpeaking(); if(listening) try{ rec.stop(); }catch(e){} }
  }
  function checkVoice(){
    const note = panel.querySelector('.kai-note');
    if(!synth){ note.hidden = false; note.textContent = 'এই ব্রাউজারে কথা বলার সুবিধা নেই, তাই উত্তর লেখায় দেখাবে।'; return; }
    if(voicesLoaded && !bnVoice && !(voiceMode === 'male' && aiReady())){ note.hidden = false; note.textContent = 'এই ফোনে বাংলা ভয়েস পাওয়া যায়নি। ফোনের Settings → Text-to-speech → Google-এ বাংলা ভয়েস ডাউনলোড করলে আমি পরিষ্কার বাংলায় বলব।'; }
    else note.hidden = true;
  }

  // One AI message: text, optional action buttons [{label, run}], optional chips.
  function bubble(text){
    const m = document.createElement('div'); m.className = 'kai-m ai';
    const t = document.createElement('span'); t.className = 'kai-txt'; t.textContent = text; m.appendChild(t);
    log.appendChild(m); log.scrollTop = log.scrollHeight; return m;
  }
  function finishBubble(m, text){
    { const r = document.createElement('button'); r.type = 'button'; r.className = 'kai-say'; r.textContent = '🔊 আবার শোনো';
      r.onclick = () => { const was = mute; mute = false; speak(text); mute = was; }; m.appendChild(r); }
    log.scrollTop = log.scrollHeight; speak(text); chips(chipsFor());
  }
  function say(text, acts, chipList, opts){
    const m = document.createElement('div'); m.className = 'kai-m ai';
    m.innerHTML = '<span class="kai-txt">' + _esc(text) + '</span>';
    if(acts && acts.length){
      const box = document.createElement('div'); box.className = 'kai-acts';
      acts.forEach(a => { const b = document.createElement('button'); b.type = 'button'; b.textContent = a.label; b.onclick = () => { a.run(); }; box.appendChild(b); });
      m.appendChild(box);
    }
    { const r = document.createElement('button'); r.type = 'button'; r.className = 'kai-say'; r.textContent = '🔊 আবার শোনো';
      r.onclick = () => { const was = mute; mute = false; speak(text); mute = was; }; m.appendChild(r); }
    log.appendChild(m); log.scrollTop = log.scrollHeight;
    if(!(opts && opts.silent)) speak(text);
    chips(chipList || chipsFor());
  }
  function me(text){ const m = document.createElement('div'); m.className = 'kai-m me'; m.textContent = text; log.appendChild(m); log.scrollTop = log.scrollHeight; }
  function chips(list){
    chipsEl.innerHTML = '';
    list.forEach(c => { const b = document.createElement('button'); b.type = 'button'; b.textContent = c; b.onclick = () => ask(c); chipsEl.appendChild(b); });
  }
  function chipsFor(){
    const v = cur && cur.view;
    if(v === 'quiz') return ['প্রশ্নটা পড়ে শোনাও', 'একটা হিন্ট দাও', 'ব্যাখ্যা বলো', 'এই অধ্যায়ের সূত্র'];
    if(v === 'chapter') return ['এই অধ্যায় বুঝিয়ে বলো', 'সূত্রগুলো বলো', 'পরীক্ষার টিপস', 'অনুশীলন শুরু করো'];
    if(v === 'result') return ['ভুলগুলো আবার করবো', 'আমি কোথায় দুর্বল?', 'আজ কী পড়বো?'];
    return ['আজ কী পড়বো?', 'আমি কোথায় দুর্বল?', 'আমার অগ্রগতি', 'আমার রেজাল্ট', 'পড়ার টিপস', 'তুমি কী পারো?'];
  }

  /* ---------- what to say on each screen ---------- */
  function greet(){
    const n = firstName(), h = new Date().getHours();
    const tm = h < 12 ? 'শুভ সকাল' : h < 17 ? 'শুভ দুপুর' : 'শুভ সন্ধ্যা';
    say(`${tm}${n ? ', ' + n : ''}! আমি Kumar AI, তোমার পড়ার গাইড। আমাকে বলে বা লিখে জিজ্ঞেস করো: আজ কী পড়বে, কোথায় দুর্বল, কোনো অধ্যায় বা সূত্র বুঝিয়ে দিতে। নিচের বোতামগুলোও চাপতে পারো।`);
  }
  function screenTip(){
    const v = cur && cur.view, a = cur && cur.arg;
    if(v === 'home'){ const t = todayText(); return t.text; }
    if(v === 'subject' && a) return `এটা ${SUBJECTS[a.s].name} ${paperName(a.p)}। যে অধ্যায় পড়বে তাতে চাপ দাও। প্রতিটি অধ্যায়ের পাশের দাগ দেখায় তুমি কতটা পারো।`;
    if(v === 'chapter' && a){
      const st = chStats(a.id);
      return `${chName(a.id)} অধ্যায়। আগে লেকচার শিট পড়ো, তারপর ভিডিও দেখো, শেষে অনুশীলন করো। ${st.tried ? `এই অধ্যায়ে তুমি ${bn(st.total)}টির মধ্যে ${bn(st.right)}টি ঠিক করেছ।` : 'এই অধ্যায়ের প্রশ্ন এখনো চেষ্টা করোনি।'}`;
    }
    if(v === 'quiz') return typeof quiz !== 'undefined' && quiz && quiz.exam ? 'পরীক্ষা শুরু। সময় দেখে উত্তর দাও। পরীক্ষার সময় আমি চুপ থাকবো, শুভকামনা!' : 'প্রতিটি প্রশ্নের উত্তরে চাপ দাও, সাথে সাথে ঠিক-ভুল আর ব্যাখ্যা দেখবে। প্রশ্ন পড়ে শোনাতে বা হিন্ট পেতে আমাকে ডাকো।';
    if(v === 'result') return resultText();
    if(v === 'routine') return 'এটা তোমার ৩০ দিনের রুটিন। শুরুর তারিখ দিলে আজকের দিন হাইলাইট হবে। প্রতিদিনের ক্লাস শেষে টিক দিতে ভুলবে না।';
    if(v === 'results') return 'এটা স্টুডেন্ট পোর্টাল। আমার ফলাফলে তোমার পরীক্ষার নম্বর, গ্রেড আর মেধাক্রম, আর মেধাতালিকায় সবার অবস্থান দেখবে। প্রথমবার শিক্ষকের দেওয়া ৬ অঙ্কের কোড দিয়ে তোমার নাম যুক্ত করো।';
    if(v === 'profile') return 'এখানে তোমার নাম, ব্যাচ আর ফোন নম্বর ঠিক করতে পারো।';
    return '';
  }
  function resultText(){
    if(typeof quiz === 'undefined' || !quiz) return '';
    const right = quiz.qs.filter((q, j) => quiz.picks[j] === q.a).length, n = quiz.qs.length, pct = Math.round(right / n * 100);
    const m = pct >= 80 ? 'দারুণ! এভাবেই চালিয়ে যাও।' : pct >= 50 ? 'ভালো হয়েছে। নিচে ভুলগুলোর ব্যাখ্যা পড়ে নাও।' : 'চিন্তা নেই, ভুল থেকেই শেখা হয়। লেকচার শিটটা আরেকবার পড়ে আবার চেষ্টা করো।';
    return `তুমি ${bn(n)}টির মধ্যে ${bn(right)}টি ঠিক করেছ, মানে ${bn(pct)} শতাংশ। ${m}`;
  }

  /* ---------- answers ---------- */
  function todayText(){
    const td = todayDay(), acts = [];
    if(td === null) return {text: 'তুমি এখনো রুটিনের শুরুর তারিখ দাওনি। রুটিন পাতায় গিয়ে তারিখ দিলে আমি প্রতিদিন বলে দেব কী পড়তে হবে।', acts: [{label: 'রুটিন খোলো', run: () => nav('routine')}]};
    if(td === 0) return {text: 'তোমার রুটিন এখনো শুরু হয়নি। এর মধ্যে যেকোনো অধ্যায়ের অনুশীলন করে নিতে পারো।', acts: [{label: 'মিশ্র অনুশীলন', run: mixQuiz}]};
    if(td === 31) return {text: '৩০ দিনের রুটিন শেষ, অভিনন্দন! এখন ভুল প্রশ্নগুলো আবার করো আর দুর্বল অধ্যায়গুলো রিভিশন দাও।', acts: [{label: 'ভুলগুলো আবার করো', run: wrongQuiz}]};
    if(EXAMS[td]) return {text: `আজ দিন ${bn(td)}, আজ তোমার ${EXAMS[td].title}। আগের অধ্যায়গুলোর সূত্র একবার দেখে নিয়ে পরীক্ষা শুরু করো।${S.done[td] ? ' তুমি অবশ্য আজকের পরীক্ষা দিয়ে ফেলেছ।' : ''}`,
      acts: [{label: 'পরীক্ষা শুরু করো', run: () => { toggle(false); startExam(td); }}]};
    if(REVISION[td]) return {text: `আজ দিন ${bn(td)}, রিভিশনের দিন: ${REVISION[td]}।`, acts: [{label: 'রুটিন খোলো', run: () => nav('routine')}]};
    const r = ROUTINE[td];
    return {text: `আজ দিন ${bn(td)}। পদার্থবিজ্ঞানে পড়বে ${chName(r.phy)}, আর রসায়নে ${chName(r.chem[0])} অধ্যায়ের ${r.chem[1] == 1 ? 'প্রথম' : 'দ্বিতীয়'} ভাগ।${S.done[td] ? ' আজকের ক্লাসে তুমি টিক দিয়েছ, চমৎকার!' : ' পড়া শেষে রুটিনে টিক দিতে ভুলো না।'}`,
      acts: [{label: chName(r.phy), run: () => openCh(r.phy)}, {label: chName(r.chem[0]), run: () => openCh(r.chem[0])}]};
  }
  function weakText(){
    const rows = allChapters().map(id => ({id, ...chStats(id)}));
    const tried = rows.filter(r => r.tried >= 2).map(r => ({...r, acc: r.right / r.tried})).sort((a, b) => a.acc - b.acc);
    const weak = tried.filter(r => r.acc < 0.7).slice(0, 3);
    const untried = rows.filter(r => !r.tried);
    if(!tried.length) return {text: 'এখনো যথেষ্ট প্রশ্ন চেষ্টা করোনি, তাই দুর্বলতা বলা যাচ্ছে না। আগে ১০টি মিশ্র প্রশ্ন করো, তারপর আমাকে আবার জিজ্ঞেস করো।', acts: [{label: 'মিশ্র অনুশীলন', run: mixQuiz}]};
    if(!weak.length) return {text: `যেসব অধ্যায় চেষ্টা করেছ সবগুলোতে ৭০ শতাংশের বেশি ঠিক, দারুণ! ${untried.length ? `এখনো ${bn(untried.length)}টি অধ্যায় চেষ্টা করোনি, যেমন ${chName(untried[0].id)}।` : ''}`,
      acts: untried.length ? [{label: chName(untried[0].id), run: () => openCh(untried[0].id)}] : []};
    const list = weak.map(r => `${chName(r.id)} (${bn(Math.round(r.acc * 100))}% ঠিক)`).join(', ');
    return {text: `তোমার দুর্বল অধ্যায়: ${list}। ${chName(weak[0].id)} দিয়ে শুরু করো: লেকচার শিট পড়ো, তারপর ভুল প্রশ্নগুলো আবার করো।`,
      acts: weak.map(r => ({label: chName(r.id), run: () => openCh(r.id)})).concat(wrongIds().length ? [{label: 'ভুলগুলো আবার করো', run: wrongQuiz}] : [])};
  }
  function progressText(){
    const vals = Object.values(S.last), right = vals.filter(Boolean).length, tried = vals.length;
    const total = allChapters().reduce((n, id) => n + allQ(id).length, 0);
    const days = Object.keys(S.done).length;
    const acc = tried ? Math.round(right / tried * 100) : 0;
    const last = S.history && S.history[0];
    let t = `তুমি ${bn(total)}টি প্রশ্নের মধ্যে ${bn(tried)}টি চেষ্টা করেছ, এর মধ্যে ${bn(right)}টি ঠিক, মানে ${bn(acc)} শতাংশ। রুটিনের ${bn(days)} দিন শেষ করেছ।`;
    if(last) t += ` শেষ অনুশীলন: ${last.title}, ${bn(last.total)}টির মধ্যে ${bn(last.right)}টি ঠিক।`;
    t += acc >= 80 ? ' খুব ভালো যাচ্ছে!' : tried ? ' প্রতিদিন একটু একটু করে করলেই উন্নতি হবে।' : ' চলো আজ থেকেই শুরু করি!';
    return {text: t, acts: [{label: 'দুর্বল অধ্যায় দেখাও', run: () => ask('আমি কোথায় দুর্বল?')}]};
  }
  const TIPS = [
    'পোমোডোরো পদ্ধতি চেষ্টা করো: ২৫ মিনিট মন দিয়ে পড়ো, ৫ মিনিট বিরতি। চারবার পর লম্বা বিরতি নাও।',
    'পড়ার পর বই বন্ধ করে নিজে নিজে মনে করার চেষ্টা করো। এটাই সবচেয়ে কাজের পড়া। তারপর MCQ দিয়ে যাচাই করো।',
    'সূত্র মুখস্থ না করে বুঝে নাও কোন রাশি কীসের উপর নির্ভর করে। একক আর মাত্রা মিলিয়ে দেখলে সূত্র ভুল হয় না।',
    'ভুল প্রশ্নগুলো ফেলে রেখো না। একদিন পর, তারপর তিনদিন পর আবার করো, তাহলে আর ভুলবে না।',
    'পদার্থ আর রসায়ন মিশিয়ে পড়ো। একটানা এক বিষয় পড়ার চেয়ে মিশিয়ে অনুশীলন পরীক্ষায় বেশি কাজে দেয়।',
    'রাতে অন্তত ৭ ঘণ্টা ঘুমাও। ঘুমের সময়েই মস্তিষ্ক পড়া পাকা করে।',
    'পরীক্ষার হলে আগে সহজ প্রশ্নগুলো করো, কঠিনগুলো দাগ দিয়ে পরে ফেরো। নেগেটিভ মার্ক থাকলে না জানলে আন্দাজে দাগিও না।'
  ];
  let tipI = Math.floor(Math.random() * TIPS.length);

  /* ---------- search the lecture notes and question bank ---------- */
  const STOP = new Set(('কী কি কে কেন কোন কোনো কিভাবে কীভাবে কাকে বলে বলো বল বলতে বুঝিয়ে বোঝাও বুঝাও দাও দেও আমাকে আমি আমার তুমি তোমার এর এটা এটি ওটা সেটা ' +
    'ও এবং আর বা না নয় হয় হলো হল হচ্ছে করে করো করা করতে করব করবো থেকে দিয়ে জন্য মধ্যে একটু একটা একটি সম্পর্কে নিয়ে ব্যাপারে মানে কাকে কত কতটা কোথায় ' +
    'এই সব সবগুলো দেখাও শুনাও শোনাও please what is the of a an tell me explain about how why define').split(/\s+/));
  const SUFFIX = /(গুলোর|গুলো|গুলি|দের|টির|টার|টা|টি|য়ের|য়ে|ের|এর|কে|তে|রা|র|ে|য়)$/;
  const SUP = {'²':'2','³':'3','¹':'1','⁰':'0','⁻':'-','₀':'0','₁':'1','₂':'2','₃':'3','₄':'4','ₓ':'x','ᵧ':'y'};
  const norm = s => toEn(String(s).toLowerCase()).replace(/[²³¹⁰⁻₀-₄ₓᵧ]/g, c => SUP[c])
    .replace(/প্রথম/g, '1ম').replace(/দ্বিতীয়/g, '2য়').replace(/তৃতীয়/g, '3য়').replace(/[।,.;:!?()\[\]{}"'“”‘’\/\\|<>~`@#$%^&*_+=…-]+/g, ' ');
  const stem = w => (w.length > 3 ? w.replace(SUFFIX, '') : w);
  const tokens = s => norm(s).split(/\s+/).filter(w => w && !STOP.has(w)).map(stem).filter(w => w.length >= 2 || /[a-z0-9]/.test(w));

  // English and everyday words students may say, mapped to chapters.
  const ALIAS = {
    'phy-1-1':'unit dimension measurement একক মাত্রা ভার্নিয়ার স্ক্রু ত্রুটি', 'phy-1-2':'vector ভেক্টর স্কেলার ডট ক্রস', 'phy-1-3':'motion kinematics গতি প্রক্ষেপ্য বেগ ত্বরণ',
    'phy-1-4':'newton force momentum নিউটন বল ভরবেগ ঘর্ষণ টর্ক', 'phy-1-5':'work energy power কাজ শক্তি ক্ষমতা', 'phy-1-6':'gravity gravitation মহাকর্ষ অভিকর্ষ কেপলার উপগ্রহ',
    'phy-1-7':'elasticity surface tension viscosity স্থিতিস্থাপকতা পৃষ্ঠটান সান্দ্রতা ইয়ং', 'phy-1-8':'shm oscillation pendulum সরল দোলক স্পন্দন', 'phy-1-9':'wave sound তরঙ্গ শব্দ ডপলার স্থির',
    'phy-1-10':'gas kinetic ideal গ্যাস গতিতত্ত্ব', 'phy-2-1':'thermodynamics heat entropy তাপ এনট্রপি কার্নো', 'phy-2-2':'electrostatics charge coulomb capacitor চার্জ কুলম্ব ধারক বিভব',
    'phy-2-3':'current electricity ohm resistance কারেন্ট রোধ ওহম কির্শফ', 'phy-2-4':'magnet magnetic চুম্বক চৌম্বক', 'phy-2-5':'induction ac transformer আবেশ ট্রান্সফর্মার পরিবর্তী',
    'phy-2-6':'lens mirror reflection refraction লেন্স দর্পণ প্রতিফলন প্রতিসরণ', 'phy-2-7':'interference diffraction polarization ব্যতিচার অপবর্তন সমবর্তন', 'phy-2-8':'relativity photoelectric আপেক্ষিকতা আলোকতড়িৎ ফটন',
    'phy-2-9':'atom nuclear radioactivity পরমাণু নিউক্লিয়ার তেজস্ক্রিয়', 'phy-2-10':'semiconductor diode transistor logic gate ডায়োড ট্রানজিস্টর গেট',
    'chem-1-1':'lab safety ল্যাব নিরাপত্তা টাইট্রেশন', 'chem-1-2':'qualitative quantum orbital solubility কোয়ান্টাম অরবিটাল দ্রাব্যতা', 'chem-1-3':'periodic bond hybridization পর্যায় সারণি বন্ধন সংকরণ',
    'chem-1-4':'equilibrium rate ph acid base সাম্যাবস্থা বিক্রিয়ার হার এসিড ক্ষার', 'chem-1-5':'food preservation soap কর্মমুখী সাবান খাদ্য সংরক্ষণ', 'chem-2-1':'environment gas pollution পরিবেশ দূষণ',
    'chem-2-2':'organic জৈব হাইড্রোকার্বন অ্যালকোহল', 'chem-2-3':'mole stoichiometry concentration মোল ঘনমাত্রা', 'chem-2-4':'electrochemistry cell electrolysis তড়িৎ বিশ্লেষণ কোষ', 'chem-2-5':'industry fertilizer cement অর্থনৈতিক সার সিমেন্ট'
  };

  // Every line we can answer from: chapter overview, key points, formulas, tips and question explanations.
  let INDEX = null;
  function buildIndex(){
    INDEX = { lines: [], chapters: [] };
    allChapters().forEach(id => {
      const L = (typeof LECTURES !== 'undefined' && LECTURES[id]) || {};
      INDEX.chapters.push({id, name: new Set(tokens(chName(id))), toks: new Set([...tokens(chName(id)), ...tokens(ALIAS[id] || '')])});
      const add = (kind, text) => { if(text) INDEX.lines.push({id, kind, text, toks: tokens(text)}); };
      add('o', L.o); (L.p || []).forEach(x => add('p', x)); (L.f || []).forEach(x => add('f', x)); add('t', L.t);
      allQ(id).forEach(q => add('q', `${q.q} উত্তর: ${q.o[q.a]}। ${q.e}`));
    });
  }
  const match = (a, b) => a === b || (a.length >= 3 && b.length >= 3 && (a.startsWith(b) || b.startsWith(a)));
  // Words that say what the student wants, not which topic: ignored when finding the chapter.
  const INTENT = new Set(tokens('সূত্র সূত্রগুলো formula ফর্মুলা সমীকরণ অনুশীলন practice প্র্যাকটিস mcq এমসিকিউ কুইজ quiz প্রশ্ন লেকচার শিট নোট pdf খোলো open পরীক্ষা টিপস tips কমন গুরুত্বপূর্ণ important ভিডিও video অধ্যায় chapter'));
  // Returns {id, rest}: the best chapter for the words, and the words the chapter name did not explain.
  function findChapter(qt){
    if(!INDEX) buildIndex();
    const words = qt.filter(t => !INTENT.has(t));
    if(!words.length) return {id: null, rest: [], byName: false};
    let best = null, bs = 0, bestRest = words, byName = false;
    INDEX.chapters.forEach(c => {
      const rest = words.filter(t => { for(const ct of c.toks) if(match(t, ct)) return false; return true; });
      const s = words.length - rest.length;
      if(s > bs){ bs = s; best = c.id; bestRest = rest;
        byName = words.filter(t => !rest.includes(t)).every(t => { for(const ct of c.name) if(match(t, ct)) return true; return false; }); }
    });
    return bs ? {id: best, rest: bestRest, byName} : {id: null, rest: words, byName: false};
  }
  function searchLines(qt, onlyId, boostId){
    if(!INDEX) buildIndex();
    const out = [];
    INDEX.lines.forEach(l => {
      if(onlyId && l.id !== onlyId) return;
      let s = 0; qt.forEach(t => { if(l.toks.some(x => match(t, x))) s++; });
      if(s) out.push({l, s: s / qt.length + (l.kind === 'p' || l.kind === 'f' ? 0.05 : 0) + (boostId && l.id === boostId ? 0.3 : 0)});
    });
    return out.sort((a, b) => b.s - a.s);
  }

  /* ---------- navigation helpers ---------- */
  function nav(view, arg){ toggle(false); go(view, arg); }
  function openCh(id, tab){ toggle(false); go('chapter', {id, tab: tab || 'lecture'}); }
  function mixQuiz(){ toggle(false); startQuiz({title: 'মিশ্র অনুশীলন', ids: allChapters(), limit: 10}); }
  function wrongQuiz(){ const w = wrongIds(); if(!w.length){ say('এখন কোনো ভুল প্রশ্ন বাকি নেই, দারুণ!'); return; } toggle(false); startQuiz({title: 'ভুল প্রশ্নের পুনরাবৃত্তি', only: w}); }
  function practiseCh(id){ toggle(false); startQuiz({title: `${chName(id)}: অনুশীলন`, ids: [id]}); }
  const curChapter = () => {
    if(cur && cur.view === 'chapter' && cur.arg) return cur.arg.id;
    if(cur && cur.view === 'quiz' && typeof quiz !== 'undefined' && quiz && quiz.qs[quiz.i]) return quiz.qs[quiz.i].ch;
    return null;
  };

  function explainCh(id){
    const L = LECTURES[id];
    say(`${chLabel(id)}।\n${L.o}\nমূল কথা: ${L.p.slice(0, 3).join(' ')}`,
      [{label: 'লেকচার শিট খোলো', run: () => openCh(id)}, {label: 'সূত্রগুলো বলো', run: () => formulas(id)}, {label: 'অনুশীলন করো', run: () => practiseCh(id)}]
        .concat(aiReady() ? [{label: 'AI থেকে বিস্তারিত', run: () => { me('আরও বিস্তারিত বলো'); askAI(`${chName(id)} অধ্যায়টা সহজ ভাষায় উদাহরণসহ বুঝিয়ে বলো।`, `অধ্যায়: ${chLabel(id)}।`); }}] : []));
  }
  function formulas(id){
    const L = LECTURES[id];
    say(`${chName(id)}, ${L.fl || 'গুরুত্বপূর্ণ সূত্র'}:\n${L.f.map((x, i) => `${bn(i + 1)}. ${x}`).join('\n')}`, [{label: 'অনুশীলন করো', run: () => practiseCh(id)}]);
  }
  function tipOf(id){ say(`${chName(id)} অধ্যায়ের পরীক্ষার টিপস: ${LECTURES[id].t}`); }

  /* ---------- the brain: understand the question and answer ---------- */
  const has = (q, ...words) => words.some(w => q.includes(w));
  function ask(text){
    me(text);
    const q = norm(text).replace(/\s+/g, ' ').trim();
    const id0 = curChapter();

    if(inExam()){ say('পরীক্ষা চলার সময় আমি সাহায্য করতে পারবো না, নিজে চেষ্টা করো। পরীক্ষা শেষ হলে সব ব্যাখ্যা দেখিয়ে দেব।', null, ['ঠিক আছে']); return; }
    if(has(q, 'চুপ', 'থামো', 'stop', 'থাম')){ stopSpeaking(); say('ঠিক আছে, থামলাম।', null, null, {silent: true}); return; }
    if(q === 'ঠিক আছে' || has(q, 'ধন্যবাদ', 'thank', 'thanks')){ say(`তোমাকেও ধন্যবাদ${firstName() ? ', ' + firstName() : ''}! পড়া চালিয়ে যাও, দরকার হলে আমি আছি।`); return; }
    if(/^(hi|hello|হাই|হ্যালো|আসসালামু|সালাম|নমস্কার|আদাব)/.test(q)){ greet(); return; }
    if(has(q, 'founder', 'ফাউন্ডার', 'প্রতিষ্ঠাতা', 'বানিয়েছে', 'বানাইছে', 'বানাইসে', 'বানিয়েছেন', 'তৈরি করেছে', 'তৈরি করেছেন', 'বানালো', 'কে বানাল', 'who made', 'who created', 'who built', 'owner', 'মালিক',
        'প্রফেল', 'profal', 'কুমার স্যার', 'kumar sir', 'স্যার সম্পর্কে', 'স্যারের সম্পর্কে', 'স্যার কে', 'শিক্ষক কে', 'kumar math কী', 'kumar math কি', 'কুমার ম্যাথ')){
      say(FOUNDER, [{label: 'ফোন করো', run: () => { location.href = 'tel:+8801304532777'; }}], ['তুমি কী পারো?', 'আজ কী পড়বো?']); return;
    }
    if(has(q, 'তুমি কী পারো', 'তুমি কি পারো', 'কী করতে পারো', 'কি করতে পারো', 'help', 'সাহায্য', 'কে তুমি', 'তুমি কে')){
      say('আমি যা পারি:\n১. আজকের রুটিনে কী পড়বে বলে দিই।\n২. তোমার দুর্বল অধ্যায় খুঁজে দিই।\n৩. যেকোনো অধ্যায় বা সূত্র বুঝিয়ে বলি, যেমন "ভেক্টর বুঝিয়ে বলো" বা "চল তড়িৎ এর সূত্র"।\n৪. অনুশীলনের সময় প্রশ্ন পড়ে শোনাই, হিন্ট আর ব্যাখ্যা দিই।\n৫. তোমার অগ্রগতি আর পরীক্ষার রেজাল্ট দেখাই।\n৬. নোটে না থাকা প্রশ্ন, অঙ্ক বা ধারণার উত্তর Google Gemini থেকে এনে বলি।\nআমাকে তৈরি করেছেন Kumar Math-এর প্রতিষ্ঠাতা প্রফেল কুমার। মাইক চেপে বাংলায় বললেই হবে।');
      return;
    }

    // Inside a practice question
    if(cur && cur.view === 'quiz' && typeof quiz !== 'undefined' && quiz){
      const qq = quiz.qs[quiz.i], pick = quiz.picks[quiz.i];
      if(has(q, 'পড়ে শোনাও', 'পড়ো', 'শোনাও', 'read', 'প্রশ্নটা', 'প্রশ্নটি')){
        say(`প্রশ্ন ${bn(quiz.i + 1)}: ${qq.q}\n${qq.o.map((o, k) => `${KEYS[k]}) ${o}`).join('\n')}`); return;
      }
      if(has(q, 'হিন্ট', 'hint', 'ইঙ্গিত', 'clue', 'সূত্র ধরিয়ে')){
        const L = LECTURES[qq.ch];
        const hits = searchLines(tokens(qq.q), qq.ch).filter(h => h.l.kind === 'p' || h.l.kind === 'f');
        say(`হিন্ট: ${hits.length ? hits[0].l.text : L.f[0]}\nএটা ${chName(qq.ch)} অধ্যায়ের প্রশ্ন। এবার নিজে উত্তর বের করো!`); return;
      }
      if(has(q, 'ব্যাখ্যা', 'explain', 'উত্তর', 'কেন', 'answer')){
        if(pick === null){ say('আগে নিজে একটা উত্তর দাগাও, তারপর আমি ব্যাখ্যা বলবো। আটকে গেলে হিন্ট চাও।', null, ['একটা হিন্ট দাও', 'প্রশ্নটা পড়ে শোনাও']); return; }
        say(`${pick === qq.a ? 'তোমার উত্তর ঠিক হয়েছে!' : `তোমার উত্তর ভুল। সঠিক উত্তর ${KEYS[qq.a]}) ${qq.o[qq.a]}।`}\n${qq.e}`,
          aiReady() ? [{label: 'AI থেকে বিস্তারিত', run: () => { me('আরও বিস্তারিত বুঝিয়ে বলো'); askAI(`এই MCQ-টির উত্তর কেন "${qq.o[qq.a]}" তা ধাপে ধাপে বুঝিয়ে বলো।`, `প্রশ্ন: ${qq.q}\nঅপশন: ${qq.o.map((o, k) => KEYS[k] + ') ' + o).join(', ')}\nসঠিক উত্তর: ${KEYS[qq.a]}) ${qq.o[qq.a]}\nশিক্ষার্থী দিয়েছে: ${KEYS[pick]}) ${qq.o[pick]}`); }}] : null); return;
      }
    }

    // Study guide intents
    const studyWord = has(q, 'পড়', 'পড়', 'ক্লাস', 'class', 'study', 'পরীক্ষা', 'কাজ', 'টাস্ক', 'task');
    if(has(q, 'রুটিন', 'routine', 'কী পড়ব', 'কি পড়ব', 'কী পড়ব', 'কি পড়ব') || (has(q, 'আজ', 'today') && studyWord)){
      if(has(q, 'রুটিন', 'routine') && !has(q, 'আজ', 'today')){ say('৩০ দিনের রুটিন খুলে দিচ্ছি।', [{label: 'রুটিন খোলো', run: () => nav('routine')}]); return; }
      const t = todayText(); say(t.text, t.acts); return;
    }
    if(has(q, 'দুর্বল', 'weak', 'কম পারি', 'পারি না', 'কোথায় ভুল')){ const t = weakText(); say(t.text, t.acts); return; }
    if(has(q, 'অগ্রগতি', 'progress', 'কেমন করছি', 'কতটা', 'কত দূর', 'কতদূর')){ const t = progressText(); say(t.text, t.acts); return; }
    if(has(q, 'রেজাল্ট', 'result', 'ফলাফল', 'মেধা', 'merit', 'লিডারবোর্ড', 'leaderboard', 'র‍্যাঙ্ক', 'rank', 'গ্রেড', 'পোর্টাল')){
      if(VIEWS.results) say('স্টুডেন্ট পোর্টাল খুলছি। সেখানে তোমার পরীক্ষার নম্বর, গ্রেড, মেধাক্রম আর লিডারবোর্ড দেখবে।', [{label: 'পোর্টাল খোলো', run: () => nav('results')}]);
      else say('অফলাইন পরীক্ষার রেজাল্ট দেখতে লগইন করতে হবে।');
      return;
    }
    if(has(q, 'ভুল', 'wrong', 'mistake')){ wrongIds().length ? say(`তোমার ${bn(wrongIds().length)}টি ভুল প্রশ্ন বাকি আছে। চলো আবার করি!`, [{label: 'ভুলগুলো আবার করো', run: wrongQuiz}]) : say('এখন কোনো ভুল প্রশ্ন বাকি নেই, দারুণ!'); return; }
    if(has(q, 'টিপস', 'tips', 'tip', 'কিভাবে পড়', 'কীভাবে পড়', 'মনোযোগ', 'focus', 'মন বসে না', 'ঘুম', 'motivation', 'অনুপ্রেরণা', 'ভয়', 'টেনশন')){
      if(id0 && has(q, 'পরীক্ষার টিপস') && LECTURES[id0]){ tipOf(id0); return; }
      tipI = (tipI + 1) % TIPS.length; say(TIPS[tipI], null, ['আরেকটা টিপস', 'আজ কী পড়বো?']); return;
    }
    if(has(q, 'ভিডিও', 'video')){ const id = findChapter(tokens(q)).id || id0; id ? say(`${chName(id)} অধ্যায়ের ভিডিও ক্লাস খুলছি।`, [{label: 'ভিডিও খোলো', run: () => openCh(id, 'video')}]) : say('কোন অধ্যায়ের ভিডিও দেখবে? যেমন বলো "ভেক্টরের ভিডিও"।'); return; }

    const qt = tokens(q);
    const fc = findChapter(qt), idQ = fc.id, pure = idQ && fc.rest.length === 0 && fc.byName;   // pure: only the chapter was named
    const id = idQ || id0;
    const wantsFormula = has(q, 'সূত্র', 'formula', 'ফর্মুলা', 'সমীকরণ');
    const wantsPractice = has(q, 'অনুশীলন', 'practice', 'প্র্যাকটিস', 'mcq', 'এমসিকিউ', 'কুইজ', 'quiz', 'পরীক্ষা নাও', 'প্রশ্ন দাও');
    const wantsLecture = has(q, 'লেকচার', 'শিট', 'নোট', 'pdf', 'খোলো', 'open');
    const wantsTip = has(q, 'পরীক্ষার টিপস', 'কমন', 'গুরুত্বপূর্ণ', 'important');

    if(wantsPractice){ id ? say(`${chName(id)} অধ্যায়ের অনুশীলন শুরু করছি।`, [{label: 'শুরু করো', run: () => practiseCh(id)}]) : say('১০টি মিশ্র প্রশ্ন দিয়ে অনুশীলন শুরু করতে পারো।', [{label: 'মিশ্র অনুশীলন', run: mixQuiz}]); return; }
    const generic = !idQ && fc.rest.length === 0;   // e.g. "সূত্রগুলো বলো" on a chapter page
    if(id && (pure || generic)){
      if(wantsFormula){ formulas(id); return; }
      if(wantsTip){ tipOf(id); return; }
      if(wantsLecture){ say(`${chName(id)} অধ্যায়ের লেকচার শিট খুলছি।`, [{label: 'খোলো', run: () => openCh(id)}]); return; }
      explainCh(id); return;
    }

    // A specific question: answer from the notes and question bank
    const hits = qt.length ? searchLines(qt, null, idQ || id0) : [];
    const need = aiReady() && navigator.onLine && qt.length >= 4 ? 0.85 : 0.6;   // long questions: only a close note match, else ask Gemini
    if(hits.length && hits[0].s >= need){
      const top = hits[0].l, more = hits.slice(1).find(h => h.l.id === top.id && h.s >= 0.5 && h.l.kind !== 'q' && h.l.text !== top.text);
      const body = top.kind === 'q' ? top.text.replace(/ উত্তর: /, '\nউত্তর: ') : top.text;
      say(`${body}${more ? '\n' + more.l.text : ''}\n(${chLabel(top.id)} থেকে)`,
        (aiReady() ? [{label: 'AI থেকে বিস্তারিত', run: () => { me('আরও বিস্তারিত বলো'); askAI(text, `Kumar Math নোটে আছে: "${body}"। এটা আরও সহজ করে, উদাহরণসহ বুঝিয়ে বলো।`); }}] : [])
          .concat([{label: 'অধ্যায়টা খোলো', run: () => openCh(top.id)}, {label: 'এর অনুশীলন', run: () => practiseCh(top.id)}]));
      return;
    }
    // Not in the notes: ask Gemini (logged in + online), otherwise explain what we can.
    if(aiReady() && navigator.onLine){ askAI(text, idQ ? `প্রশ্নটি সম্ভবত ${chLabel(idQ)} অধ্যায়ের।` : ''); return; }
    if(idQ){ explainCh(idQ); return; }
    say('এই প্রশ্নের উত্তর আমার নোটে খুঁজে পেলাম না। অধ্যায়ের নাম বা মূল শব্দটা বলো, যেমন "ভেক্টর বুঝিয়ে বলো" বা "পৃষ্ঠটান কাকে বলে"। কঠিন প্রশ্ন হলে ক্লাসে তোমার শিক্ষককে জিজ্ঞেস করো।',
      null, ['তুমি কী পারো?', 'আজ কী পড়বো?']);
  }

  /* ---------- follow the student around the app ---------- */
  const hiddenHere = () => !cur || cur.view === 'login' || cur.view === 'setup' || inExam();
  function onView(){
    const hide = hiddenHere();
    if(hide && open) toggle(false);
    fab.hidden = open || hide;
    if(hide) return;
    if(open){ chips(chipsFor()); return; }
    if(auto){ const t = screenTip(); if(t) speak(t); }
  }
  const _go = window.go;
  window.go = function(){ const r = _go.apply(this, arguments); try{ onView(); }catch(e){} return r; };
  // The quiz re-renders without go(); keep the button hidden during a timed exam.
  new MutationObserver(() => { const h = hiddenHere(); if(!open) fab.hidden = h; }).observe(document.getElementById('app'), {childList: true});
  onView();

  window.KUMAR_AI = { ask, speak, open: () => toggle(true), close: () => toggle(false) };
})();
