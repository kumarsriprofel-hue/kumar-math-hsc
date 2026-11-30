/* Kumar Math video classes: the teacher pastes a YouTube link for any class, subject or HSC chapter;
   students watch it inside the app. Videos stay on YouTube (free, unlimited); the app stores only a small link record.
   Stored in Firestore "exams" with kind:'video' (teacher writes, signed-in students read), so no rule change is needed.
   Also: the "App capacity" card on the teacher dashboard and the Teacher guide page. */
(function(){
  'use strict';
  if(typeof VIEWS === 'undefined') return;
  const API = () => (window.KM_ACCOUNT && KM_ACCOUNT.api) || null;
  const isT = () => { const a = API(); return !!(a && a.isTeacher && a.isTeacher()); };
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const LV = () => (window.KM_LEARN && KM_LEARN.levels) || [];
  const HSC_CH = {physics: 'phy', chemistry: 'chem'};          // HSC subjects that have chapters with lecture sheets
  const ORD = ['', '১ম', '২য়', '৩য়', '৪র্থ', '৫ম', '৬ষ্ঠ', '৭ম', '৮ম', '৯ম', '১০ম', '১১শ', '১২শ'];
  const gName = g => tl(`Class ${g}`, `${ORD[g] || bn(g)} শ্রেণি`);

  /* ---------- YouTube links ---------- */
  function ytId(u){
    const s = String(u || '').trim();
    const m = s.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([A-Za-z0-9_-]{11})/);
    return m ? m[1] : (/^[A-Za-z0-9_-]{11}$/.test(s) ? s : '');
  }
  const thumb = id => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  async function ytTitle(id){
    try{ const r = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent('https://www.youtube.com/watch?v=' + id)}&format=json`); if(!r.ok) return ''; const j = await r.json(); return String(j.title || ''); }catch(e){ return ''; }
  }

  /* ---------- load videos (cached on the phone for offline / fast start) ---------- */
  let VIDS = [];
  try{ VIDS = JSON.parse(localStorage.getItem('km-videos') || '[]'); }catch(e){}
  let loadP = null;
  // teacher-made courses and class levels (kind:'course'), shown in the class lists for everyone
  let COURSES = [];
  try{ COURSES = JSON.parse(localStorage.getItem('km-courses') || '[]'); }catch(e){}
  let applied = '';
  function applyCourses(){
    const L = LV(); if(!L.length) return false;
    const sig = JSON.stringify(COURSES.map(c => [c.id, c.en, c.bn, c.icon, c.level, c.newLevel, c.grade, c.tools, c.hidden, c.order]));
    if(sig === applied) return false;
    applied = sig;
    for(let i = L.length - 1; i >= 0; i--){ if(L[i].custom) L.splice(i, 1); else L[i].subjects = L[i].subjects.filter(s => !s.custom); }
    COURSES.filter(c => !c.hidden).sort((x, y) => (x.order || 0) - (y.order || 0)).forEach(c => {
      let lv = L.find(l => l.id === c.level);
      if(!lv && c.newLevel && c.newLevel.en){
        const lid = 'cl-' + c.newLevel.en.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30);
        lv = L.find(l => l.id === lid);
        if(!lv){ lv = {id: lid, en: c.newLevel.en, bn: c.newLevel.bn || c.newLevel.en, short: c.newLevel.en, color: c.newLevel.color || '#0EA5A4', icon: c.newLevel.icon || '🌟', subjects: [], custom: true}; L.push(lv); }
      }
      if(!lv) return;
      lv.subjects.push({id: 'c-' + c.id, en: c.en, bn: c.bn || c.en, icon: c.icon || '📘', tools: Array.isArray(c.tools) && c.tools.length ? c.tools : ['wiki', 'khan'], grade: +c.grade || 0, custom: true});
    });
    return true;
  }
  function redrawLists(){ if(cur && ['home', 'classes', 'level'].includes(cur.view)) try{ VIEWS[cur.view](cur.arg); }catch(e){} }
  if(applyCourses() && COURSES.length) redrawLists();

  function load(force){
    const a = API(); if(!a || !a.db || !a.user || !a.user()) return Promise.resolve(VIDS);
    if(loadP && !force) return loadP;
    loadP = a.timeout(a.db.collection('exams').where('kind', 'in', ['video', 'course']).get(), 10000).then(snap => {
      if(!snap) return VIDS;
      const docs = snap.docs.map(d => Object.assign({id: d.id}, d.data()));
      VIDS = docs.filter(v => v.kind === 'video' && v.yt).sort((x, y) => (x.order || 0) - (y.order || 0));
      COURSES = docs.filter(v => v.kind === 'course' && v.en);
      try{ localStorage.setItem('km-videos', JSON.stringify(VIDS)); localStorage.setItem('km-courses', JSON.stringify(COURSES)); }catch(e){}
      merge(); if(applyCourses()) redrawLists(); refreshOpen();
      return VIDS;
    }).catch(() => { loadP = null; return VIDS; });
    return loadP;
  }
  const forCourse = (lv, sb, g) => VIDS.filter(v => v.level === lv && v.subject === sb && !v.chapter && (!v.grade || !g || +v.grade === +g));
  const forChapter = ch => VIDS.filter(v => v.chapter === ch);
  // HSC chapter pages read LESSONS (content.json); add the teacher's online videos there too
  function merge(){
    if(typeof LESSONS === 'undefined' || !LESSONS) return;
    Object.keys(LESSONS).forEach(k => { if(LESSONS[k] && Array.isArray(LESSONS[k].videos)) LESSONS[k].videos = LESSONS[k].videos.filter(v => !v.fs); });
    VIDS.filter(v => v.chapter).forEach(v => { const L = LESSONS[v.chapter] || (LESSONS[v.chapter] = {}); L.videos = (L.videos || []).concat({title: v.title, url: 'https://youtu.be/' + v.yt, fs: true}); });
  }
  function refreshOpen(){
    if(!cur) return;
    if(cur.view === 'course') fillCourse(cur.arg);
    if(cur.view === 'chapter' && cur.arg && cur.arg.tab === 'video' && typeof refreshVideoList === 'function') refreshVideoList();
  }

  /* ---------- styles ---------- */
  const css = document.createElement('style');
  css.textContent = `
.yv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}
.yv{display:flex;flex-direction:column;text-align:left;border:1px solid color-mix(in srgb,var(--line) 70%,transparent);background:var(--surface);border-radius:18px;overflow:hidden;padding:0;box-shadow:var(--shadow-sm);color:var(--ink)}
.yv:hover{transform:translateY(-2px);box-shadow:var(--shadow)}
.yv .th{position:relative;aspect-ratio:16/9;background:#000 center/cover no-repeat}
.yv .th::after{content:"";position:absolute;left:50%;top:50%;width:54px;height:38px;margin:-19px 0 0 -27px;border-radius:12px;background:rgba(255,0,0,.9) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M9 7l8 5-8 5z' fill='white'/%3E%3C/svg%3E") center/26px no-repeat;box-shadow:0 6px 16px rgba(0,0,0,.35)}
.yv .th em{position:absolute;left:8px;top:8px;font-style:normal;font-size:11px;font-weight:800;color:#fff;background:rgba(0,0,0,.55);padding:2px 8px;border-radius:999px}
.yv b{display:block;padding:10px 12px 12px;font-size:14px;line-height:1.35;color:var(--navy)}
.yv-player{position:relative;width:100%;aspect-ratio:16/9;border-radius:18px;overflow:hidden;background:#000;box-shadow:var(--shadow)}
.yv-player iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.yv-list{display:flex;flex-direction:column;gap:10px}
.yv-row{display:grid;grid-template-columns:120px minmax(0,1fr);gap:12px;align-items:center;text-align:left;border:1px solid var(--line);border-radius:14px;padding:8px;background:var(--surface);color:var(--ink)}
.yv-row[aria-current="true"]{border-color:var(--brand);background:var(--brand-soft)}
.yv-row img{width:120px;aspect-ratio:16/9;object-fit:cover;border-radius:10px;background:#000}
.yv-row b{font-size:14px;color:var(--navy);line-height:1.35}
.yv-row small{display:block;color:var(--muted);font-size:12px;margin-top:2px}
.yv-adm{display:grid;grid-template-columns:96px minmax(0,1fr);gap:8px 12px;align-items:center;padding:10px;border:1px solid var(--line);border-radius:14px;background:var(--surface)}
.yv-adm > div:last-child{grid-column:1 / -1;justify-content:flex-start!important}
@media (min-width:640px){.yv-adm{grid-template-columns:96px minmax(0,1fr) auto}.yv-adm > div:last-child{grid-column:auto;justify-content:flex-end!important}}
.yv-adm img{width:96px;aspect-ratio:16/9;object-fit:cover;border-radius:8px}
.yv-adm b{color:var(--navy);font-size:14px}
.yv-adm small{display:block;color:var(--muted);font-size:12px}
.cap{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px}
.cap > div{border-radius:16px;padding:12px 14px;background:var(--surface-2);border:1px solid var(--line);display:flex;flex-direction:column;gap:6px}
.cap b{font-size:20px;color:var(--navy)}
.cap small{color:var(--muted);font-size:12.5px;line-height:1.4}
.gd h3{margin-top:6px}
.gd ol{margin:0;padding-left:22px;display:flex;flex-direction:column;gap:6px}
.gd code{background:var(--soft);padding:1px 6px;border-radius:6px;font-size:13px}
`;
  document.head.appendChild(css);

  /* ---------- student: videos on the subject page and the in-app player ---------- */
  const card = (v, i, tag) => `<button class="yv" data-yv="${E(v.yt)}"><span class="th" style="background-image:url('${thumb(v.yt)}')">${tag ? `<em>${E(tag)}</em>` : ''}</span><b>${bn(i + 1)}. ${E(v.title || tl('Video class', 'ভিডিও ক্লাস'))}</b></button>`;
  function fillCourse(arg){
    const box = document.getElementById('cVids'); if(!box || !arg) return;
    const g = window.KM_LEARN && KM_LEARN.level() === arg.lv ? KM_LEARN.grade() : 0;
    const online = forCourse(arg.lv, arg.sb, g);
    // videos from content.json (older way), shown too
    fetch('content.json', {cache: 'no-cache'}).then(r => r.json()).catch(() => ({})).then(c => {
      const old = (((c.subjects || {})[`${arg.lv}-${arg.sb}`] || {}).videos || []).map(x => ({title: x.title, yt: ytId(x.url), url: x.url})).filter(x => x.yt || /^https:\/\//.test(x.url || ''));
      const list = online.concat(old.filter(o => o.yt && !online.some(v => v.yt === o.yt)));
      const others = old.filter(o => !o.yt);
      if(!document.getElementById('cVids')) return;
      box.className = '';
      box.innerHTML = list.length || others.length
        ? `<div class="yv-grid">${list.map((v, i) => card(v, i, v.grade ? gName(v.grade) : '')).join('')}</div>${others.map(o => `<a class="btn alt" href="${E(o.url)}" target="_blank" rel="noopener">${E(o.title)} ↗</a>`).join('')}`
        : `<div class="muted">${tl('Video classes for this subject are coming soon. Meanwhile ask Kumar AI or take an AI quiz.', 'এই বিষয়ের ভিডিও ক্লাস শিগগিরই আসছে। ততক্ষণ Kumar AI-কে জিজ্ঞেস করো বা AI কুইজ দাও।')}</div>`;
      box.querySelectorAll('[data-yv]').forEach(b => b.onclick = () => go('watch', {yt: b.dataset.yv, list: list.map(v => ({yt: v.yt, title: v.title}))}));
    });
  }
  if(VIEWS.course){
    const coursePrev = VIEWS.course;
    VIEWS.course = function(arg){ coursePrev.apply(this, arguments); fillCourse(arg); load(); };
  }
  VIEWS.watch = function({yt, list = [], title} = {}){
    const id = ytId(yt); if(!id){ go('home', undefined, false); return; }
    const all = list.length ? list : [{yt: id, title: title || ''}];
    const i = Math.max(0, all.findIndex(v => v.yt === id)), v = all[i];
    app.innerHTML = `
      <section style="display:flex;flex-direction:column;gap:6px"><div class="eyebrow">🎬 ${tl('Video class', 'ভিডিও ক্লাস')}${all.length > 1 ? ` · ${bn(i + 1)}/${bn(all.length)}` : ''}</div><h2>${E(v.title || tl('Video class', 'ভিডিও ক্লাস'))}</h2></section>
      <div class="yv-player"><iframe src="https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&playsinline=1&autoplay=1" title="${E(v.title || 'Video')}" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
      <div class="actions" style="justify-content:flex-start">${i > 0 ? `<button class="btn alt" id="yvPrev">← ${tl('Previous', 'আগের')}</button>` : ''}${i < all.length - 1 ? `<button class="btn" id="yvNext">${tl('Next video', 'পরের ভিডিও')} →</button>` : ''}<button class="btn alt" id="yvAsk">🤖 ${tl('Ask Kumar AI about it', 'Kumar AI-কে জিজ্ঞেস করো')}</button></div>
      ${all.length > 1 ? `<section class="card" style="display:flex;flex-direction:column;gap:10px"><h3>${tl('All videos in this course', 'এই কোর্সের সব ভিডিও')}</h3><div class="yv-list">${all.map((x, j) => `<button class="yv-row" data-j="${j}" aria-current="${j === i}"><img src="${thumb(x.yt)}" alt="" loading="lazy"><span><b>${bn(j + 1)}. ${E(x.title || tl('Video class', 'ভিডিও ক্লাস'))}</b>${j === i ? `<small>▶ ${tl('Playing now', 'এখন চলছে')}</small>` : ''}</span></button>`).join('')}</div></section>` : ''}
      <div class="msg">${tl('Video plays from YouTube inside Kumar Math.', 'ভিডিও YouTube থেকে Kumar Math-এর ভেতরে চলে।')} <a href="https://youtu.be/${id}" target="_blank" rel="noopener">${tl('Open in YouTube', 'YouTube-এ খোলো')}</a></div>`;
    const to = j => { cur.arg = {yt: all[j].yt, list: all}; VIEWS.watch(cur.arg); scrollTo(0, 0); };
    const p = document.getElementById('yvPrev'); if(p) p.onclick = () => to(i - 1);
    const n = document.getElementById('yvNext'); if(n) n.onclick = () => to(i + 1);
    document.getElementById('yvAsk').onclick = () => { if(window.KUMAR_AI) KUMAR_AI.askNow(tl(`Explain the main ideas of the class "${v.title}" simply.`, `"${v.title}" ক্লাসের মূল বিষয়গুলো সহজ করে বুঝিয়ে দাও।`)); };
    app.querySelectorAll('[data-j]').forEach(b => b.onclick = () => to(+b.dataset.j));
  };
  // HSC chapter page: YouTube links play inside the app too
  if(typeof refreshVideoList === 'function'){
    const rvlPrev = refreshVideoList;
    window.refreshVideoList = function(){
      rvlPrev.apply(this, arguments);
      const box = document.getElementById('vlist'); if(!box || !cur || cur.view !== 'chapter') return;
      const all = typeof videosOf === 'function' ? videosOf(cur.arg.id) : [];
      const list = all.map(v => ({yt: ytId(v.url), title: v.title})).filter(v => v.yt);
      if(!list.length) return;
      const others = all.filter(v => !ytId(v.url) && /^https:\/\//.test(v.url || ''));
      box.innerHTML = `<div class="yv-grid">${list.map((v, i) => card(v, i)).join('')}</div>` + others.map(o => `<a class="btn alt" href="${E(o.url)}" target="_blank" rel="noopener">${E(o.title || 'Video')} ↗</a>`).join('');
      box.querySelectorAll('[data-yv]').forEach(b => b.onclick = () => go('watch', {yt: b.dataset.yv, list}));
    };
  }
  // keep LESSONS in step before each screen, and fetch the online list after login
  const goPrev = window.go;
  window.go = function(view){ try{ merge(); if(view === 'home' || view === 'subject' || view === 'chapter') load(); }catch(e){} return goPrev.apply(this, arguments); };

  /* ---------- teacher: add and manage videos ---------- */
  VIEWS.videos = async function(arg){
    if(!isT()){ go('home'); return; }
    const f = Object.assign({lv: 'hsc', g: '', sb: '', ch: ''}, arg || {});
    const L = LV(), lv = L.find(l => l.id === f.lv) || L[0];
    const sbs = lv ? lv.subjects : [];
    if(!sbs.find(s => s.id === f.sb)) f.sb = sbs[0] ? sbs[0].id : '';
    const chKey = lv && lv.id === 'hsc' ? HSC_CH[f.sb] : null;
    const chOpts = chKey && typeof SUBJECTS !== 'undefined' ? [1, 2].flatMap(p => SUBJECTS[chKey].papers[p].map((_, i) => `${chKey}-${p}-${i + 1}`)) : [];
    app.innerHTML = `
    <section class="page-hero" style="--c:#DC2626"><span class="pic">🎬</span><div style="min-width:0"><div class="eyebrow">${tl('Teachers only', 'শুধু শিক্ষকের জন্য')}</div>
      <h1>${tl('Video classes', 'ভিডিও ক্লাস')}</h1><p>${tl('Paste a YouTube link. Students watch it inside the app on that course.', 'YouTube লিংক দাও। শিক্ষার্থীরা সেই কোর্সে অ্যাপের ভেতরেই দেখবে।')}</p></div></section>
    <section class="card xform">
      <div class="xrow">
        <div class="field"><label for="vLv">${tl('Class level', 'লেভেল')}</label><select id="vLv">${L.map(l => `<option value="${l.id}" ${l.id === f.lv ? 'selected' : ''}>${E(tl(l.en, l.bn))}</option>`).join('')}</select></div>
        ${lv && lv.grades && lv.grades.length > 1 ? `<div class="field"><label for="vG">${tl('Class', 'শ্রেণি')}</label><select id="vG"><option value="">${tl('All classes', 'সব শ্রেণি')}</option>${lv.grades.map(g => `<option value="${g}" ${String(g) === String(f.g) ? 'selected' : ''}>${E(gName(g))}</option>`).join('')}</select></div>` : ''}
        <div class="field"><label for="vSb">${tl('Subject / course', 'বিষয় / কোর্স')}</label><select id="vSb">${sbs.map(s => `<option value="${s.id}" ${s.id === f.sb ? 'selected' : ''}>${E(tl(s.en, s.bn))}</option>`).join('')}</select></div>
        ${chOpts.length ? `<div class="field"><label for="vCh">${tl('Chapter (optional)', 'অধ্যায় (ইচ্ছা হলে)')}</label><select id="vCh"><option value="">${tl('Whole subject', 'পুরো বিষয়')}</option>${chOpts.map(id => `<option value="${id}" ${id === f.ch ? 'selected' : ''}>${chCode(id)} ${E(chName(id))}</option>`).join('')}</select></div>` : ''}
      </div>
      <div class="field"><label for="vUrl">${tl('YouTube link', 'YouTube লিংক')}</label><input id="vUrl" inputmode="url" placeholder="https://youtu.be/…  ${tl('or', 'অথবা')}  https://www.youtube.com/watch?v=…"></div>
      <div class="field"><label for="vTitle">${tl('Title (filled in from YouTube; you can change it)', 'শিরোনাম (YouTube থেকে নিজে আসবে; বদলাতে পারো)')}</label><input id="vTitle" maxlength="140"></div>
      <div class="actions" style="justify-content:flex-start"><button class="btn hot" id="vAdd">➕ ${tl('Add video', 'ভিডিও যোগ করো')}</button></div>
      <div class="msg" id="vMsg" role="status"></div>
      <div class="msg">${tl('Tip: upload the video to YouTube as "Public" or "Unlisted" (not Private), and keep "Allow embedding" on.', 'টিপস: YouTube-এ ভিডিও "Public" বা "Unlisted" রাখো (Private নয়), আর "Allow embedding" চালু রাখো।')}</div>
    </section>
    <section class="card xform"><div class="xhead"><h2>${tl('Videos in this course', 'এই কোর্সের ভিডিও')}</h2><span class="msg" id="vCount"></span></div><div id="vList" class="yv-list"><div class="muted">${tl('Loading…', 'লোড হচ্ছে…')}</div></div></section>`;
    const say = (t, err) => { const m = document.getElementById('vMsg'); m.textContent = t; m.classList.toggle('err', !!err); };
    const pick = () => ({lv: document.getElementById('vLv').value, g: (document.getElementById('vG') || {}).value || '', sb: document.getElementById('vSb').value, ch: (document.getElementById('vCh') || {}).value || ''});
    document.getElementById('vLv').onchange = () => { const p = pick(); cur.arg = {lv: p.lv}; VIEWS.videos(cur.arg); };
    ['vG', 'vSb', 'vCh'].forEach(id => { const el = document.getElementById(id); if(el) el.onchange = () => { const p = pick(); if(id === 'vSb') p.ch = ''; cur.arg = p; VIEWS.videos(cur.arg); }; });
    const urlEl = document.getElementById('vUrl'), titleEl = document.getElementById('vTitle');
    urlEl.onchange = urlEl.onblur = async () => { const id = ytId(urlEl.value); if(!id){ if(urlEl.value.trim()) say(tl('That is not a YouTube link.', 'এটি YouTube লিংক নয়।'), true); return; } say(''); if(!titleEl.value.trim()){ const t = await ytTitle(id); if(t && !titleEl.value.trim()) titleEl.value = t; } };
    const draw = () => {
      const p = pick();
      const list = VIDS.filter(v => v.level === p.lv && v.subject === p.sb && (p.ch ? v.chapter === p.ch : true) && (!p.g || !v.grade || String(v.grade) === p.g));
      document.getElementById('vCount').textContent = tl(`${list.length} videos · ${VIDS.length} in all courses`, `${bn(list.length)}টি ভিডিও · সব কোর্সে মোট ${bn(VIDS.length)}টি`);
      const box = document.getElementById('vList');
      box.innerHTML = list.length ? list.map((v, i) => `<div class="yv-adm" data-id="${E(v.id)}"><img src="${thumb(v.yt)}" alt="" loading="lazy"><div style="min-width:0"><b>${bn(i + 1)}. ${E(v.title)}</b><small>${v.chapter ? chCode(v.chapter) + ' ' + E(chName(v.chapter)) + ' · ' : ''}${v.grade ? E(gName(v.grade)) + ' · ' : ''}${E(v.date || '')}</small></div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end"><button class="btn alt" data-up style="min-height:36px;padding:4px 10px" aria-label="${tl('Move up', 'উপরে')}">▲</button><button class="btn alt" data-play style="min-height:36px;padding:4px 10px" aria-label="${tl('Play', 'চালাও')}">▶</button><button class="btn alt" data-edit style="min-height:36px;padding:4px 10px" aria-label="${tl('Rename', 'নাম বদলাও')}">✏️</button><button class="btn alt" data-del style="min-height:36px;padding:4px 10px" aria-label="${tl('Delete', 'মুছে ফেলো')}">✕</button></div></div>`).join('')
        : `<div class="muted">${tl('No videos here yet. Add the first one above.', 'এখানে এখনো কোনো ভিডিও নেই। উপরে প্রথমটি যোগ করো।')}</div>`;
      const a = API();
      box.querySelectorAll('[data-id]').forEach((row, i) => {
        const v = list[i], ref = a.db.collection('exams').doc(v.id);
        row.querySelector('[data-play]').onclick = () => go('watch', {yt: v.yt, list: list.map(x => ({yt: x.yt, title: x.title}))});
        row.querySelector('[data-edit]').onclick = async () => { const t = prompt(tl('New title', 'নতুন শিরোনাম'), v.title || ''); if(t === null || !t.trim()) return; try{ await ref.update({title: t.trim().slice(0, 140)}); await load(true); draw(); }catch(e){ say(tl('Could not rename.', 'নাম বদলানো যায়নি।'), true); } };
        row.querySelector('[data-up]').onclick = async () => { if(i === 0) return; const prev = list[i - 1]; try{ const b = a.db.batch(); b.update(ref, {order: prev.order || 0}); b.update(a.db.collection('exams').doc(prev.id), {order: v.order || 0}); await b.commit(); await load(true); draw(); }catch(e){ say(tl('Could not move.', 'সরানো যায়নি।'), true); } };
        const del = row.querySelector('[data-del]'); del.onclick = async () => { if(!del.dataset.sure){ del.dataset.sure = '1'; del.textContent = tl('Sure?', 'নিশ্চিত?'); return; } try{ await ref.delete(); await load(true); draw(); }catch(e){ say(tl('Could not delete.', 'মুছতে পারিনি।'), true); } };
      });
    };
    document.getElementById('vAdd').onclick = async e => {
      const p = pick(), id = ytId(urlEl.value);
      if(!id) return say(tl('Paste a YouTube video link first.', 'আগে একটি YouTube ভিডিও লিংক দাও।'), true);
      if(VIDS.some(v => v.yt === id && v.level === p.lv && v.subject === p.sb && (v.chapter || '') === p.ch)) return say(tl('This video is already in this course.', 'এই ভিডিও এই কোর্সে আগেই আছে।'), true);
      const b = e.currentTarget; b.disabled = true; say(tl('Adding…', 'যোগ হচ্ছে…'));
      let title = titleEl.value.trim(); if(!title) title = await ytTitle(id) || tl('Video class', 'ভিডিও ক্লাস');
      const t = new Date(), date = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
      try{
        const a = API();
        await a.timeout(a.db.collection('exams').doc().set({kind: 'video', yt: id, title: title.slice(0, 140), level: p.lv, grade: p.g ? +p.g : 0, subject: p.sb, chapter: p.ch || '', date, order: Date.now(), results: {}, subjects: [], createdAt: a.TS()}), 8000);
        urlEl.value = ''; titleEl.value = ''; say(tl('Added. Students can watch it now.', 'যোগ হয়েছে। শিক্ষার্থীরা এখন দেখতে পাবে।'));
        await load(true); draw();
      }catch(err){ say(tl('Could not add. Check the internet.', 'যোগ করা যায়নি। ইন্টারনেট দেখো।'), true); }
      b.disabled = false;
    };
    await load(true); if(cur && cur.view === 'videos') draw();
  };


  /* ---------- teacher: add your own courses and class levels ---------- */
  const ICONS = ['📘', '📗', '📙', '📕', '🧮', '➗', '📐', '🔬', '🧪', '⚛️', '🧬', '💻', '🐍', '🌍', '🗣️', '✍️', '🎨', '📈', '💹', '🏛️', '🎯', '🎓', '🩺', '⚙️', '🌟', '🎵', '🕌', '🛕'];
  VIEWS.courses = async function(){
    if(!isT()){ go('home'); return; }
    await load(true);
    const L = LV(), tools = window.KM_TOOLS ? KM_TOOLS.list : [];
    app.innerHTML = `
    <section class="page-hero" style="--c:#7C3AED"><span class="pic">📚</span><div style="min-width:0"><div class="eyebrow">${tl('Teachers only', 'শুধু শিক্ষকের জন্য')}</div>
      <h1>${tl('Courses & classes', 'কোর্স ও ক্লাস')}</h1><p>${tl('Add a new course to any class, or a whole new class level. It appears for every student with an AI tutor, AI quiz, videos and tools.', 'যেকোনো ক্লাসে নতুন কোর্স বা একদম নতুন লেভেল যোগ করো। সব শিক্ষার্থী AI শিক্ষক, AI কুইজ, ভিডিও ও টুলসসহ দেখবে।')}</p></div></section>
    <section class="card xform">
      <h2>${tl('Add a course', 'কোর্স যোগ করো')}</h2>
      <div class="xrow">
        <div class="field"><label for="cLv">${tl('Class level', 'লেভেল')}</label><select id="cLv">${L.map(l => `<option value="${l.id}">${E(tl(l.en, l.bn))}</option>`).join('')}<option value="__new">➕ ${tl('New class level…', 'নতুন লেভেল…')}</option></select></div>
        <div class="field" id="cGBox"><label for="cG">${tl('Class', 'শ্রেণি')}</label><select id="cG"></select></div>
      </div>
      <div class="xrow" id="cNewLv" hidden>
        <div class="field"><label for="cLvEn">${tl('New level name (English)', 'নতুন লেভেলের নাম (ইংরেজি)')}</label><input id="cLvEn" maxlength="50" placeholder="${tl('e.g. Job Preparation', 'যেমন: Job Preparation')}"></div>
        <div class="field"><label for="cLvBn">${tl('New level name (Bangla)', 'নতুন লেভেলের নাম (বাংলা)')}</label><input id="cLvBn" maxlength="50" placeholder="যেমন: চাকরির প্রস্তুতি"></div>
      </div>
      <div class="xrow">
        <div class="field"><label for="cEn">${tl('Course name (English) *', 'কোর্সের নাম (ইংরেজি) *')}</label><input id="cEn" maxlength="70" placeholder="${tl('e.g. BCS Preliminary', 'যেমন: BCS Preliminary')}"></div>
        <div class="field"><label for="cBn">${tl('Course name (Bangla)', 'কোর্সের নাম (বাংলা)')}</label><input id="cBn" maxlength="70" placeholder="যেমন: বিসিএস প্রিলিমিনারি"></div>
      </div>
      <div class="field"><label>${tl('Icon', 'আইকন')}</label><div class="chiprow" id="cIcons">${ICONS.map((i, k) => `<button type="button" data-icon="${i}" aria-pressed="${k === 0}" style="font-size:20px;min-width:44px">${i}</button>`).join('')}</div></div>
      <div class="field"><label>${tl('Free tools for this course (optional)', 'এই কোর্সের ফ্রি টুলস (ইচ্ছা হলে)')}</label><div class="chiprow" id="cTools">${tools.map(t => `<label style="display:flex;gap:6px;align-items:center;font-size:13.5px;border:1px solid var(--line);border-radius:999px;padding:4px 10px"><input type="checkbox" value="${t.id}"> ${E(tl(t.name, t.bn))}</label>`).join('')}</div></div>
      <div class="actions" style="justify-content:flex-start"><button class="btn hot" id="cAdd">➕ ${tl('Add course', 'কোর্স যোগ করো')}</button></div>
      <div class="msg" id="cMsg" role="status"></div>
    </section>
    <section class="card xform"><h2>${tl('Your courses', 'তোমার কোর্স')}</h2><div id="cList" class="yv-list"></div>
      <div class="msg">${tl('Built-in courses (Bangla, Physics, ICT…) are always there. Courses you add here can be hidden or deleted.', 'আগে থেকে থাকা কোর্সগুলো (বাংলা, পদার্থ, আইসিটি…) সবসময় থাকবে। এখানে যোগ করা কোর্স লুকানো বা মোছা যায়।')}</div></section>`;
    const say = (t, err) => { const m = document.getElementById('cMsg'); m.textContent = t; m.classList.toggle('err', !!err); };
    const lvSel = document.getElementById('cLv'), gSel = document.getElementById('cG');
    const syncLv = () => {
      const lv = L.find(l => l.id === lvSel.value);
      document.getElementById('cNewLv').hidden = lvSel.value !== '__new';
      const gs = lv && lv.grades ? lv.grades : [];
      document.getElementById('cGBox').hidden = gs.length < 2;
      gSel.innerHTML = `<option value="">${tl('All classes', 'সব শ্রেণি')}</option>` + gs.map(g => `<option value="${g}">${E(gName(g))}</option>`).join('');
    };
    lvSel.onchange = syncLv; syncLv();
    let icon = ICONS[0];
    app.querySelectorAll('[data-icon]').forEach(b => b.onclick = () => { icon = b.dataset.icon; app.querySelectorAll('[data-icon]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
    const draw = () => {
      const box = document.getElementById('cList');
      box.innerHTML = COURSES.length ? COURSES.slice().sort((x, y) => (x.order || 0) - (y.order || 0)).map(c => {
        const lv = L.find(l => l.id === c.level);
        const where = lv ? tl(lv.en, lv.bn) : (c.newLevel ? tl(c.newLevel.en, c.newLevel.bn || c.newLevel.en) + ' · ' + tl('new level', 'নতুন লেভেল') : '');
        return `<div class="yv-adm" data-cid="${E(c.id)}"><span style="font-size:34px;text-align:center">${E(c.icon || '📘')}</span><div style="min-width:0"><b>${E(tl(c.en, c.bn || c.en))}</b><small>${E(where)}${c.grade ? ' · ' + E(gName(c.grade)) : ''}${c.hidden ? ' · ' + tl('hidden', 'লুকানো') : ''}</small></div>
          <div style="display:flex;gap:4px;flex-wrap:wrap"><button class="btn alt" data-open style="min-height:36px;padding:4px 10px">${tl('Open', 'খোলো')}</button><button class="btn alt" data-hide style="min-height:36px;padding:4px 10px">${c.hidden ? tl('Show', 'দেখাও') : tl('Hide', 'লুকাও')}</button><button class="btn alt" data-del style="min-height:36px;padding:4px 10px" aria-label="${tl('Delete', 'মুছে ফেলো')}">✕</button></div></div>`;
      }).join('') : `<div class="muted">${tl('No courses added yet.', 'এখনো কোনো কোর্স যোগ করা হয়নি।')}</div>`;
      const a = API();
      box.querySelectorAll('[data-cid]').forEach(row => {
        const c = COURSES.find(x => x.id === row.dataset.cid), ref = a.db.collection('exams').doc(c.id);
        row.querySelector('[data-open]').onclick = () => { const lv = LV().find(l => l.subjects.some(s => s.id === 'c-' + c.id)); if(lv) go('course', {lv: lv.id, sb: 'c-' + c.id}); else say(tl('Show the course first.', 'আগে কোর্সটি দেখাও।'), true); };
        row.querySelector('[data-hide]').onclick = async () => { try{ await ref.update({hidden: !c.hidden}); await load(true); draw(); }catch(e){ say(tl('Could not change.', 'বদলানো যায়নি।'), true); } };
        const del = row.querySelector('[data-del]'); del.onclick = async () => { if(!del.dataset.sure){ del.dataset.sure = '1'; del.textContent = tl('Sure?', 'নিশ্চিত?'); return; } try{ await ref.delete(); await load(true); draw(); }catch(e){ say(tl('Could not delete.', 'মুছতে পারিনি।'), true); } };
      });
    };
    document.getElementById('cAdd').onclick = async e => {
      const en = document.getElementById('cEn').value.trim(), bnn = document.getElementById('cBn').value.trim();
      if(!en) return say(tl('Write the course name in English.', 'কোর্সের ইংরেজি নাম লেখো।'), true);
      const isNew = lvSel.value === '__new', lvEn = document.getElementById('cLvEn').value.trim(), lvBn = document.getElementById('cLvBn').value.trim();
      if(isNew && !lvEn) return say(tl('Write the new level name in English.', 'নতুন লেভেলের ইংরেজি নাম লেখো।'), true);
      const tsel = [...document.querySelectorAll('#cTools input:checked')].map(i => i.value);
      const b = e.currentTarget; b.disabled = true; say(tl('Adding…', 'যোগ হচ্ছে…'));
      try{
        const a = API();
        await a.timeout(a.db.collection('exams').doc().set({kind: 'course', en: en.slice(0, 70), bn: (bnn || en).slice(0, 70), icon, level: isNew ? '' : lvSel.value,
          newLevel: isNew ? {en: lvEn.slice(0, 50), bn: (lvBn || lvEn).slice(0, 50), icon} : null, grade: gSel.value ? +gSel.value : 0, tools: tsel.slice(0, 8), hidden: false,
          order: Date.now(), date: new Date().toISOString().slice(0, 10), results: {}, subjects: [], createdAt: a.TS()}), 8000);
        document.getElementById('cEn').value = ''; document.getElementById('cBn').value = '';
        document.querySelectorAll('#cTools input:checked').forEach(i => { i.checked = false; }); document.getElementById('cLvEn').value = ''; document.getElementById('cLvBn').value = '';
        say(tl('Added. Students can see it now. Add its videos in 🎬 Video classes.', 'যোগ হয়েছে। শিক্ষার্থীরা এখন দেখতে পাবে। এর ভিডিও 🎬 ভিডিও ক্লাস থেকে যোগ করো।'));
        await load(true); draw();
      }catch(err){ say(tl('Could not add. Check the internet.', 'যোগ করা যায়নি। ইন্টারনেট দেখো।'), true); }
      b.disabled = false;
    };
    draw();
  };

  /* ---------- teacher dashboard: video and guide tiles, app capacity ---------- */
  const GIB = 1024 * 1024 * 1024;
  async function capacity(box, students){
    const a = API(); if(!box || !a) return;
    let exams = [], roster = [], progress = [];
    try{ [exams, roster, progress] = await Promise.all(['exams', 'roster', 'progress'].map(c => a.timeout(a.db.collection(c).get(), 10000).then(s => s ? s.docs.map(d => d.data()) : []))); }catch(e){}
    const size = o => new Blob([JSON.stringify(o)]).size + 120;   // rough Firestore size per document
    const stu = (students || []), sStu = stu.reduce((n, s) => n + size(s), 0);
    const used = sStu + [exams, roster, progress].reduce((n, l) => n + l.reduce((m, d) => m + size(d), 0), 0);
    const avg = Math.max(4000, stu.length ? sStu / stu.length : 6000);   // a student who practises a lot grows to several KB
    const moreStudents = Math.max(0, Math.floor((GIB * .95 - used) / (avg + 600)));
    const week = Date.now() - 7 * 864e5, seen = s => { const v = s.lastSeen; return v && v.toMillis ? v.toMillis() : (typeof v === 'number' ? v : 0); };
    const active = stu.filter(s => seen(s) > week).length, today = stu.filter(s => seen(s) > Date.now() - 864e5).length;
    const portalReads = exams.length + roster.length + progress.length + 2;   // one Student portal visit reads every exam, list name and progress record
    const visits = Math.floor(50000 / Math.max(1, portalReads + 6));
    const mb = n => n < 1048576 ? bn((n / 1024).toFixed(0)) + ' KB' : bn((n / 1048576).toFixed(1)) + ' MB';
    const vids = exams.filter(d => d.kind === 'video').length;
    const el = document.createElement('section'); el.className = 'card xcard';
    el.innerHTML = `<div class="xhead"><h3>📦 ${tl('App capacity (free Firebase plan)', 'অ্যাপের ধারণক্ষমতা (ফ্রি Firebase প্ল্যান)')}</h3><a class="msg" href="https://console.firebase.google.com/project/kumar-math-hsc/usage" target="_blank" rel="noopener">${tl('Exact usage in Firebase ↗', 'Firebase-এ সঠিক ব্যবহার ↗')}</a></div>
      <div class="cap">
        <div><span class="msg">${tl('Students logged in', 'লগইন করা শিক্ষার্থী')}</span><b>${bn(stu.length)}</b><small>${tl(`${bn(active)} this week · ${bn(today)} today. Google login has no student limit.`, `এই সপ্তাহে ${bn(active)} জন · আজ ${bn(today)} জন। Google লগইনে শিক্ষার্থীর কোনো সীমা নেই।`)}</small></div>
        <div><span class="msg">${tl('Database space', 'ডাটাবেস জায়গা')}</span><b>${mb(used)} / 1 GB</b><span class="meter"><i style="width:${Math.max(1, Math.min(100, used / GIB * 100))}%"></i></span><small>${tl(`${(100 - used / GIB * 100).toFixed(2)}% free · room for about ${moreStudents.toLocaleString()} more students`, `${bn((100 - used / GIB * 100).toFixed(2))}% খালি · আরও প্রায় ${bn(moreStudents)} জন শিক্ষার্থীর জায়গা`)}</small></div>
        <div><span class="msg">${tl('Video classes', 'ভিডিও ক্লাস')}</span><b>${bn(vids)}</b><small>${tl('Videos stay on YouTube: unlimited and free. The app keeps only the link (under 1 KB each).', 'ভিডিও YouTube-এ থাকে: সীমাহীন ও ফ্রি। অ্যাপ শুধু লিংক রাখে (প্রতিটি ১ KB-এর কম)।')}</small></div>
        <div><span class="msg">${tl('Daily reading limit', 'দৈনিক পড়ার সীমা')}</span><b>50,000</b><small>${tl(`Each Student portal visit reads about ${portalReads} records now, so about ${visits.toLocaleString()} portal visits a day fit in the free limit. Resets every day.`, `এখন প্রতিবার স্টুডেন্ট পোর্টাল খুললে প্রায় ${bn(portalReads)}টি রেকর্ড পড়া হয়, তাই দিনে প্রায় ${bn(visits)} বার পোর্টাল খোলা যাবে। প্রতিদিন নতুন করে শুরু হয়।`)}</small></div>
        <div><span class="msg">${tl('Daily saving limit', 'দৈনিক সেভের সীমা')}</span><b>20,000</b><small>${tl('Saves of practice, results and teacher edits per day. Plenty for a few thousand active students.', 'প্রতিদিন অনুশীলন, ফলাফল ও শিক্ষকের সম্পাদনা সেভ। কয়েক হাজার সক্রিয় শিক্ষার্থীর জন্য যথেষ্ট।')}</small></div>
        <div><span class="msg">${tl('AI (Gemini)', 'AI (Gemini)')}</span><b>${tl('Free daily limit', 'ফ্রি দৈনিক সীমা')}</b><small>${tl('Kumar AI, quizzes and the solver share Google\'s free daily AI limit. If it runs out, students see "try again tomorrow".', 'Kumar AI, কুইজ ও সলভার Google-এর একই ফ্রি দৈনিক AI সীমা ব্যবহার করে। শেষ হলে শিক্ষার্থীরা "কাল আবার চেষ্টা করো" দেখবে।')}</small></div>
      </div>`;
    box.prepend(el);
  }
  if(window.KM_EXAMS && KM_EXAMS.teacherOverview){
    const ovPrev = KM_EXAMS.teacherOverview;
    KM_EXAMS.teacherOverview = async function(box, students){
      await ovPrev.apply(this, arguments);
      capacity(box, students);
      const tiles = document.querySelector('.tiles');
      if(tiles && !tiles.querySelector('[data-go="videos"]')){
        tiles.insertAdjacentHTML('afterbegin', `<button class="tile" data-go="videos"><span>🎬</span>${tl('Video classes', 'ভিডিও ক্লাস')}<small>${tl('add YouTube links', 'YouTube লিংক যোগ')}</small></button>`);
        tiles.insertAdjacentHTML('afterbegin', `<button class="tile" data-go="courses"><span>📚</span>${tl('Courses & classes', 'কোর্স ও ক্লাস')}<small>${tl('add your own', 'নিজের কোর্স যোগ')}</small></button>`);
        tiles.insertAdjacentHTML('beforeend', `<button class="tile" data-go="teacherHelp"><span>❓</span>${tl('Teacher guide', 'শিক্ষক গাইড')}<small>${tl('do it yourself', 'নিজে নিজে করো')}</small></button>`);
        tiles.querySelectorAll('[data-go="videos"],[data-go="teacherHelp"],[data-go="courses"]').forEach(b => b.onclick = () => go(b.dataset.go));
      }
    };
  }

  /* ---------- teacher guide ---------- */
  const GH = 'https://github.com/kumarsriprofel-hue/kumar-math-hsc';
  VIEWS.teacherHelp = function(){
    app.innerHTML = `
    <section class="page-hero" style="--c:#0EA5A4"><span class="pic">❓</span><div><div class="eyebrow">${tl('Teachers only', 'শুধু শিক্ষকের জন্য')}</div><h1>${tl('Teacher guide', 'শিক্ষক গাইড')}</h1><p>${tl('Everything you can do yourself, step by step.', 'নিজে নিজে যা যা করতে পারো, ধাপে ধাপে।')}</p></div></section>
    <section class="card gd"><h3>🎬 ${tl('Add a video class', 'ভিডিও ক্লাস যোগ করা')}</h3><ol>
      <li>${tl('Upload the video to YouTube (Public or Unlisted). Copy its link (Share → Copy link).', 'YouTube-এ ভিডিও আপলোড করো (Public বা Unlisted)। লিংক কপি করো (Share → Copy link)।')}</li>
      <li>${tl('In the app: Teacher dashboard → 🎬 Video classes.', 'অ্যাপে: শিক্ষক ড্যাশবোর্ড → 🎬 ভিডিও ক্লাস।')}</li>
      <li>${tl('Choose the class level, class, subject and (for HSC Physics/Chemistry) the chapter.', 'লেভেল, শ্রেণি, বিষয় এবং (এইচএসসি পদার্থ/রসায়নে) অধ্যায় বেছে নাও।')}</li>
      <li>${tl('Paste the link; the title fills in by itself. Tap "Add video". Students see it at once on that course.', 'লিংক পেস্ট করো; শিরোনাম নিজে আসবে। "ভিডিও যোগ করো" চাপো। শিক্ষার্থীরা সাথে সাথে সেই কোর্সে দেখবে।')}</li>
      <li>${tl('Use ▲ to change the order, ✏️ to rename and ✕ to delete.', 'ক্রম বদলাতে ▲, নাম বদলাতে ✏️, মুছতে ✕ চাপো।')}</li></ol></section>
    <section class="card gd"><h3>📚 ${tl('Add a new course or class level', 'নতুন কোর্স বা লেভেল যোগ করা')}</h3><ol>
      <li>${tl('Teacher dashboard → 📚 Courses & classes.', 'শিক্ষক ড্যাশবোর্ড → 📚 কোর্স ও ক্লাস।')}</li>
      <li>${tl('Pick the class level (or "➕ New class level…" and type its name), the class if needed, the course name in English and Bangla, an icon and its free tools.', 'লেভেল বেছে নাও (অথবা "➕ নতুন লেভেল…" দিয়ে নাম লেখো), দরকার হলে শ্রেণি, ইংরেজি ও বাংলায় কোর্সের নাম, আইকন ও ফ্রি টুলস।')}</li>
      <li>${tl('Tap "Add course". It appears at once with an AI tutor and AI quiz. Then add its videos in 🎬 Video classes.', '"কোর্স যোগ করো" চাপো। সাথে সাথে AI শিক্ষক ও AI কুইজসহ দেখা যাবে। তারপর 🎬 ভিডিও ক্লাস থেকে এর ভিডিও যোগ করো।')}</li>
      <li>${tl('Hide a course to take it off for a while, or ✕ to delete it.', 'কিছুদিন বন্ধ রাখতে "লুকাও", একেবারে মুছতে ✕।')}</li></ol></section>
    <section class="card gd"><h3>📝 ${tl('Exams, students and notices', 'পরীক্ষা, শিক্ষার্থী ও নোটিশ')}</h3><ol>
      <li>${tl('📝 Exam marks: add a test, tick subjects, add a whole batch, type right/wrong counts, Save. Tick "Draft" to hide it until ready.', '📝 পরীক্ষার নম্বর: পরীক্ষা যোগ করো, বিষয় টিক দাও, পুরো ব্যাচ যোগ করো, সঠিক/ভুল সংখ্যা লিখে সেভ করো। প্রস্তুত না হলে "খসড়া" টিক দাও।')}</li>
      <li>${tl('🗂️ Student list & codes: add names with a batch, then "Copy codes" and send them on WhatsApp. Students link their account with the code.', '🗂️ শিক্ষার্থী তালিকা ও কোড: ব্যাচসহ নাম যোগ করো, তারপর "কোড কপি" করে WhatsApp-এ পাঠাও। শিক্ষার্থীরা কোড দিয়ে অ্যাকাউন্ট যুক্ত করবে।')}</li>
      <li>${tl('Tick students and use "Move" to change their batch; ✏️ to fix a name; "New code" if a code leaked.', 'টিক দিয়ে "সরাও" চাপলে ব্যাচ বদলায়; ✏️ দিয়ে নাম ঠিক করো; কোড ফাঁস হলে "নতুন কোড"।')}</li>
      <li>${tl('📢 Notice board: write a notice, choose a batch or everyone, pin it if important.', '📢 নোটিশ বোর্ড: নোটিশ লেখো, ব্যাচ বা সবাই বেছে নাও, জরুরি হলে পিন করো।')}</li>
      <li>${tl('⬇ CSV buttons download merit lists and student lists for Excel: keep them as a backup.', '⬇ CSV বাটনে মেধাতালিকা ও শিক্ষার্থী তালিকা Excel-এর জন্য ডাউনলোড হয়: ব্যাকআপ হিসেবে রাখো।')}</li></ol></section>
    <section class="card gd"><h3>🚀 ${tl('Change course prices, names and launch dates', 'কোর্সের দাম, নাম ও চালুর তারিখ বদলানো')}</h3><ol>
      <li>${tl('Open', 'খোলো')} <a href="${GH}/edit/main/content.json" target="_blank" rel="noopener">${tl('content.json on GitHub ↗', 'GitHub-এ content.json ↗')}</a> ${tl('(log in to GitHub with your account).', '(নিজের GitHub অ্যাকাউন্টে লগইন করে)।')}</li>
      <li>${tl('Find', 'খুঁজে বের করো')} <code>"courses"</code>. ${tl('Change', 'বদলাও')} <code>"price"</code>, <code>"old"</code>, <code>"lessons"</code>, <code>"launch"</code>, <code>"en"</code>/<code>"bn"</code>. ${tl('Keep the quotes and commas exactly as they are.', 'উদ্ধৃতি চিহ্ন ও কমা যেমন আছে তেমন রাখো।')}</li>
      <li>${tl('Press "Commit changes". The app updates in about 1–2 minutes.', '"Commit changes" চাপো। ১–২ মিনিটে অ্যাপে বদল দেখা যাবে।')}</li></ol></section>
    <section class="card gd"><h3>📦 ${tl('Check how many students and how much space', 'কতজন শিক্ষার্থী ও কতটা জায়গা আছে দেখা')}</h3><ol>
      <li>${tl('Teacher dashboard → "App capacity" shows students logged in, database space used and the daily limits.', 'শিক্ষক ড্যাশবোর্ড → "অ্যাপের ধারণক্ষমতা"-তে লগইন করা শিক্ষার্থী, ব্যবহৃত জায়গা ও দৈনিক সীমা দেখা যায়।')}</li>
      <li>${tl('For exact numbers open', 'সঠিক হিসাবের জন্য খোলো')} <a href="https://console.firebase.google.com/project/kumar-math-hsc/usage" target="_blank" rel="noopener">Firebase → Usage ↗</a> ${tl('and', 'এবং')} <a href="https://console.firebase.google.com/project/kumar-math-hsc/authentication/users" target="_blank" rel="noopener">Authentication → Users ↗</a>.</li>
      <li>${tl('If you ever reach the free limits, upgrade Firebase to the Blaze (pay as you go) plan: small apps usually pay very little.', 'কখনো ফ্রি সীমা শেষ হলে Firebase-কে Blaze (যতটুকু ব্যবহার ততটুকু খরচ) প্ল্যানে নাও: ছোট অ্যাপে খরচ সাধারণত খুব কম।')}</li></ol></section>
    <section class="card gd"><h3>🛟 ${tl('If something goes wrong', 'সমস্যা হলে')}</h3><ol>
      <li>${tl('Video does not play: on YouTube make it Public/Unlisted and allow embedding.', 'ভিডিও চলে না: YouTube-এ Public/Unlisted করো আর embedding চালু রাখো।')}</li>
      <li>${tl('Students see old pages: ask them to close and reopen the app once (it updates itself).', 'শিক্ষার্থীরা পুরোনো পাতা দেখছে: অ্যাপ একবার বন্ধ করে আবার খুলতে বলো (নিজে আপডেট হয়)।')}</li>
      <li>${tl('A mistake in content.json: on GitHub open the file\'s "History" and restore the previous version.', 'content.json-এ ভুল হলে: GitHub-এ ফাইলের "History" খুলে আগের ভার্সন ফিরিয়ে আনো।')}</li></ol></section>`;
  };

  window.KM_VIDEOS = {load, forCourse, forChapter, ytId};
})();
