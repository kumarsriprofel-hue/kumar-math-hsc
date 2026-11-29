/* Kumar Math HSC: offline exam results, student results portal and leaderboards.
   Teacher adds marks for offline model tests (correct / wrong per subject, negative marking);
   each student sees their own results, rank, grade and tips, plus merit lists and an overall leaderboard.
   Data: Firestore collection `exams` (read: any signed-in user; write: teacher only — see firestore.rules).
   Uses globals from index.html (app, go, cur, esc, bn, SUBJECTS, chName, chCode, paperName). */
(function(){
  let api = null, examsCache = null, regStudents = null;

  /* ---------- grading (HSC scale, as on the Knowledge Matrix result sheet) ---------- */
  const GRADES = [[80, 'A+', 5], [70, 'A', 4], [60, 'A-', 3.5], [50, 'B', 3], [40, 'C', 2], [33, 'D', 1], [0, 'F', 0]];
  const gradeOf = p => GRADES.find(g => p >= g[0]) || GRADES[GRADES.length - 1];
  const num = v => { const n = Number(String(v ?? '').replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d)).trim()); return Number.isFinite(n) ? n : NaN; };
  const fmt = n => bn((Math.round(n * 100) / 100).toString());
  const fmt1 = n => bn((Math.round(n * 100) / 100).toFixed(2).replace(/\.?0+$/, ''));
  const SUBJ_NAME = k => (typeof SUBJECTS !== 'undefined' && SUBJECTS[k]) ? SUBJECTS[k].name : k;
  const gradeTag = g => `<span class="pill ${g[1] === 'F' ? 'weak' : (g[2] >= 4 ? 'good' : '')}">${esc(g[1])}</span>`;

  function scoreRow(exam, row){
    let total = 0, max = 0, took = false; const per = {};
    (exam.subjects || []).forEach(s => {
      max += s.total;
      const r = (row.m || {})[s.key];
      if(!r){ per[s.key] = null; return; }
      took = true;
      const c = r.c || 0, w = r.w || 0, skip = Math.max(0, s.total - c - w);
      const sc = c - (exam.neg || 0) * w;
      per[s.key] = {c, w, skip, score: sc, pct: s.total ? sc / s.total * 100 : 0, grade: gradeOf(s.total ? sc / s.total * 100 : 0)};
      total += sc;
    });
    const pct = max ? total / max * 100 : 0;
    return {per, total, max, pct, grade: gradeOf(pct), took};
  }
  function ranked(exam){
    const rows = Object.entries(exam.results || {}).map(([rid, r]) => Object.assign({rid}, r, scoreRow(exam, r)))
      .filter(r => r.took).sort((a, b) => b.total - a.total);
    rows.forEach((r, i) => { r.rank = (i > 0 && Math.abs(rows[i - 1].total - r.total) < 1e-9) ? rows[i - 1].rank : i + 1; });
    return rows;
  }
  function tipsFor(exam, r){
    const tips = [], neg = exam.neg || 0;
    let wrong = 0, skip = 0;
    (exam.subjects || []).forEach(s => { const p = r.per[s.key]; if(p){ wrong += p.w; skip += p.skip; } });
    if(neg && wrong * neg >= 1) tips.push(`${bn(wrong)}টি ভুলে ${fmt1(wrong * neg)} নম্বর কাটা গেছে। একেবারে নিশ্চিত না হলে আন্দাজে দাগাবে না, প্রতিটি অপশন মিলিয়ে দেখো।`);
    if(skip >= 4) tips.push(`${bn(skip)}টি প্রশ্ন বাদ গেছে। ভুলে মাত্র ${fmt1(neg)} কাটা যায়, তাই দুটি অপশন বাদ দিতে পারলে উত্তর দেওয়াই লাভজনক।`);
    const took = (exam.subjects || []).filter(s => r.per[s.key]);
    if(took.length >= 2){
      const sorted = took.slice().sort((a, b) => r.per[a.key].pct - r.per[b.key].pct);
      const lo = sorted[0], hi = sorted[sorted.length - 1];
      const gap = r.per[hi.key].score - r.per[lo.key].score;
      if(gap >= 4) tips.push(`${SUBJ_NAME(lo.key)}-তে ${SUBJ_NAME(hi.key)}-এর চেয়ে ${fmt1(gap)} নম্বর কম। আগামী সপ্তাহে ${SUBJ_NAME(lo.key)}-তে প্রতিদিন অতিরিক্ত ৩০ মিনিট দাও।`);
    }
    took.forEach(s => { if(r.per[s.key].pct < 33) tips.push(`${SUBJ_NAME(s.key)}-তে পাস নম্বরের (৩৩%) নিচে। অধ্যায়ের লেকচার শিট আবার পড়ে অনুশীলন করো।`); });
    if(!tips.length) tips.push('চমৎকার! এই ধারা বজায় রাখো এবং পরের অধ্যায়ের প্রস্তুতি শুরু করো।');
    return tips;
  }

  /* ---------- data ---------- */
  async function loadExams(force){
    if(examsCache && !force) return examsCache;
    const snap = await api.timeout(api.db.collection('exams').orderBy('date', 'desc').limit(200).get(), 10000);
    if(!snap) throw new Error('timeout');
    examsCache = snap.docs.map(d => Object.assign({id: d.id}, d.data()));
    return examsCache;
  }
  async function loadRegistered(){
    if(regStudents) return regStudents;
    const snap = await api.db.collection('students').orderBy('lastSeen', 'desc').limit(1000).get();
    const me = api.user() && api.user().uid;
    regStudents = snap.docs.map(d => ({uid: d.id, name: d.data().name || '', batch: d.data().batch || ''})).filter(s => s.uid !== me && s.name);
    return regStudents;
  }
  const participantKey = r => r.uid ? 'u:' + r.uid : 'n:' + String(r.name || '').trim().toLowerCase();

  /* ---------- styles ---------- */
  const css = document.createElement('style');
  css.textContent = `
  .xcard{display:flex;flex-direction:column;gap:10px}
  .xhead{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap}
  .xhead h3{margin:0}
  .xsub{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px}
  .xsub > div{background:var(--soft);border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:2px}
  .xsub b{font-family:var(--font-display);font-size:20px;color:var(--navy);font-variant-numeric:tabular-nums}
  .xbig{font-family:var(--font-display);font-size:30px;font-weight:700;color:var(--navy);font-variant-numeric:tabular-nums}
  .lb{width:100%;border-collapse:collapse;font-size:14px;min-width:480px}
  .lb th{background:var(--navy);color:var(--surface);text-align:left;padding:7px 10px;font-weight:600}
  .lb td{border-bottom:1px solid var(--line);padding:7px 10px;vertical-align:middle;font-variant-numeric:tabular-nums}
  .lb tr.me td{background:var(--soft);font-weight:700}
  .lb td.rk{font-family:var(--font-display);font-weight:700;color:var(--accent);width:44px}
  .tips{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:4px}
  .xform{display:flex;flex-direction:column;gap:12px}
  .xrow{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end}
  .xrow .field{flex:1 1 160px}
  .xrow select,.xform select{font:inherit;border:1px solid var(--line);border-radius:10px;padding:8px 12px;min-height:44px;background:var(--surface);color:var(--ink);max-width:100%}
  .marks{width:100%;border-collapse:collapse;font-size:14px}
  .marks th{text-align:left;padding:6px;color:var(--muted);font-weight:600;font-size:13px}
  .marks td{padding:4px 6px;border-top:1px solid var(--line);vertical-align:middle}
  .marks input{font:inherit;width:64px;border:1px solid var(--line);border-radius:8px;padding:6px 8px;min-height:40px;background:var(--surface);color:var(--ink)}
  .marks input.nm{width:150px}
  .marks .calc{font-size:13px;color:var(--muted);white-space:nowrap}
  .marks .bad{color:var(--bad);font-weight:700}
  .linkpill{font-size:12px;color:var(--good)}
  .unlinked{font-size:12px;color:var(--accent)}`;
  document.head.appendChild(css);

  /* ---------- home card ---------- */
  function homeCard(after){
    const box = document.createElement('section');
    box.className = 'card hello';
    box.innerHTML = `<b>পরীক্ষার ফলাফল ও মেধাতালিকা</b>
      <div class="actions" style="justify-content:flex-start">
        <button class="btn hot" id="toRes">আমার ফলাফল</button>
        ${api.isTeacher() ? '<button class="btn alt" id="toExamAdmin">পরীক্ষার নম্বর দাও</button>' : ''}
      </div>`;
    after.after(box);
    document.getElementById('toRes').onclick = () => go('results');
    const t = document.getElementById('toExamAdmin'); if(t) t.onclick = () => go('examAdmin');
  }

  /* ---------- student portal ---------- */
  function resultCard(exam, r, n){
    const subs = (exam.subjects || []).map(s => {
      const p = r.per[s.key];
      if(!p) return `<div><span class="msg">${esc(SUBJ_NAME(s.key))}</span><b>—</b><span class="msg">অংশ নাওনি</span></div>`;
      return `<div><span class="msg">${esc(SUBJ_NAME(s.key))}${s.ch ? ' · ' + chCode(s.ch) : ''}</span>
        <b>${fmt(p.score)}<span class="msg">/${bn(s.total)}</span> ${gradeTag(p.grade)}</b>
        <span class="msg">${bn(p.c)} সঠিক · ${bn(p.w)} ভুল · ${bn(p.skip)} বাদ</span></div>`;
    }).join('');
    const chLinks = (exam.subjects || []).filter(s => s.ch && r.per[s.key] && r.per[s.key].pct < 60)
      .map(s => `<button class="btn alt" data-ch="${esc(s.ch)}">${esc(chName(s.ch))}: লেকচার শিট</button>`).join('');
    return `<section class="card xcard">
      <div class="xhead"><div><h3>${esc(exam.title || '')}</h3><div class="msg">${esc(dateStr(exam.date))} · ভুলে −${fmt1(exam.neg || 0)}</div></div>
        <div style="text-align:right"><div class="xbig">${fmt(r.total)}<span class="msg">/${bn(r.max)}</span></div>
        <div>${gradeTag(r.grade)} <span class="msg">GPA ${fmt1(r.grade[2])} · ${fmt1(r.pct)}%</span></div></div></div>
      <div class="msg">মেধাক্রম <b style="color:var(--accent)">${bn(r.rank)}</b> / ${bn(n)}</div>
      <div class="xsub">${subs}</div>
      <div><b style="color:var(--navy)">উন্নতির কৌশল</b><ul class="tips">${tipsFor(exam, r).map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>
      ${chLinks ? `<div class="actions" style="justify-content:flex-start">${chLinks}</div>` : ''}
    </section>`;
  }
  function meritTable(exam, rows, meUid){
    const subs = exam.subjects || [];
    return `<div class="tablewrap"><table class="lb">
      <thead><tr><th>মেধা</th><th>নাম</th>${subs.map(s => `<th>${esc(SUBJ_NAME(s.key))}</th>`).join('')}<th>মোট</th><th>গ্রেড</th></tr></thead>
      <tbody>${rows.map(r => `<tr class="${meUid && r.uid === meUid ? 'me' : ''}"><td class="rk">${bn(r.rank)}${r.rank <= 3 ? ['', ' 🥇', ' 🥈', ' 🥉'][r.rank] : ''}</td>
        <td>${esc(r.name || '')}</td>${subs.map(s => `<td>${r.per[s.key] ? fmt(r.per[s.key].score) : '—'}</td>`).join('')}
        <td><b>${fmt(r.total)}</b>/${bn(r.max)}</td><td>${gradeTag(r.grade)}</td></tr>`).join('')}</tbody>
    </table></div>`;
  }
  function overallBoard(exams){
    const agg = {};
    exams.forEach(ex => ranked(ex).forEach(r => {
      const k = participantKey(r);
      const a = agg[k] || (agg[k] = {name: r.name, uid: r.uid || null, n: 0, pctSum: 0, best: 0, golds: 0});
      a.n++; a.pctSum += r.pct; a.best = Math.max(a.best, r.pct); if(r.rank === 1) a.golds++;
      if(r.name) a.name = r.name;
    }));
    const list = Object.values(agg).map(a => Object.assign(a, {avg: a.pctSum / a.n})).sort((x, y) => y.avg - x.avg || y.n - x.n);
    list.forEach((a, i) => { a.rank = (i > 0 && Math.abs(list[i - 1].avg - a.avg) < 1e-9) ? list[i - 1].rank : i + 1; });
    return list;
  }

  function install(a){
    api = a;

    VIEWS.results = async function(arg){
      const tab = (arg && arg.tab) || 'mine';
      app.innerHTML = `
      <section style="display:flex;flex-direction:column;gap:6px">
        <div class="eyebrow">স্টুডেন্ট পোর্টাল</div>
        <h1>পরীক্ষার ফলাফল ও মেধাতালিকা</h1>
      </section>
      <div class="tabs" role="group" aria-label="ফলাফলের অংশ">
        <button class="tab" data-t="mine" aria-pressed="${tab === 'mine'}">আমার ফলাফল</button>
        <button class="tab" data-t="exam" aria-pressed="${tab === 'exam'}">পরীক্ষাভিত্তিক মেধাতালিকা</button>
        <button class="tab" data-t="overall" aria-pressed="${tab === 'overall'}">সামগ্রিক লিডারবোর্ড</button>
      </div>
      <div id="resBox"><section class="card empty"><div class="muted">ফলাফল আসছে…</div></section></div>`;
      app.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { cur.arg = {tab: b.dataset.t}; VIEWS.results(cur.arg); });
      let exams;
      try{ exams = await loadExams(true); }
      catch(e){ const b = document.getElementById('resBox'); if(b) b.innerHTML = '<section class="card"><div class="msg err">ফলাফল আনা যায়নি। ইন্টারনেট সংযোগ চালু করে আবার খোলো।</div></section>'; return; }
      const box = document.getElementById('resBox'); if(!box || !cur || cur.view !== 'results') return;
      const me = api.user() && api.user().uid;
      if(!exams.length){ box.innerHTML = '<section class="card empty"><div class="muted">এখনো কোনো পরীক্ষার ফলাফল প্রকাশ হয়নি।</div></section>'; return; }

      if(tab === 'mine'){
        const mine = exams.map(ex => { const rows = ranked(ex); const r = rows.find(x => x.uid === me); return r ? {ex, r, n: rows.length} : null; }).filter(Boolean);
        if(!mine.length){
          box.innerHTML = `<section class="card empty"><div class="muted">তোমার নামে এখনো কোনো ফলাফল যুক্ত হয়নি। শিক্ষককে বলো অ্যাপে তোমার অ্যাকাউন্টের সাথে ফলাফল যুক্ত করতে।</div></section>`;
          return;
        }
        const avg = mine.reduce((s, m) => s + m.r.pct, 0) / mine.length;
        const best = mine.reduce((b, m) => Math.min(b, m.r.rank), 99);
        const trend = mine.length >= 2 ? mine[0].r.pct - mine[1].r.pct : null;
        box.innerHTML = `<section class="card stats">
            <div class="stat"><b>${bn(mine.length)}</b><span>পরীক্ষা দিয়েছ</span></div>
            <div class="stat"><b>${fmt1(avg)}%</b><span>গড় নম্বর</span></div>
            <div class="stat"><b>${gradeTag(gradeOf(avg))}</b><span>গড় গ্রেড</span></div>
            <div class="stat"><b>${bn(best)}</b><span>সেরা মেধাক্রম</span></div>
            ${trend === null ? '' : `<div class="stat"><b style="color:${trend >= 0 ? 'var(--good)' : 'var(--bad)'}">${trend >= 0 ? '▲' : '▼'} ${fmt1(Math.abs(trend))}%</b><span>আগের পরীক্ষার তুলনায়</span></div>`}
          </section>` + mine.map(m => resultCard(m.ex, m.r, m.n)).join('');
        box.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => go('chapter', {id: b.dataset.ch, tab: 'lecture'}));
      } else if(tab === 'exam'){
        box.innerHTML = exams.map(ex => {
          const rows = ranked(ex); if(!rows.length) return '';
          const avg = rows.reduce((s, r) => s + r.total, 0) / rows.length;
          return `<section class="card xcard"><div class="xhead"><div><h3>${esc(ex.title || '')}</h3><div class="msg">${esc(dateStr(ex.date))} · ${bn(rows.length)} জন · গড় ${fmt1(avg)}/${bn(rows[0].max)} · সর্বোচ্চ ${fmt(rows[0].total)}</div></div></div>${meritTable(ex, rows, me)}</section>`;
        }).join('') || '<section class="card empty"><div class="muted">কোনো মেধাতালিকা নেই।</div></section>';
      } else {
        const list = overallBoard(exams);
        box.innerHTML = `<section class="card xcard"><div class="msg">সব পরীক্ষার গড় শতকরা নম্বর অনুযায়ী।</div>
          <div class="tablewrap"><table class="lb"><thead><tr><th>মেধা</th><th>নাম</th><th>পরীক্ষা</th><th>গড় %</th><th>গ্রেড</th><th>সেরা %</th><th>প্রথম</th></tr></thead>
          <tbody>${list.map(a => `<tr class="${me && a.uid === me ? 'me' : ''}"><td class="rk">${bn(a.rank)}${a.rank <= 3 ? ['', ' 🥇', ' 🥈', ' 🥉'][a.rank] : ''}</td><td>${esc(a.name || '')}</td><td>${bn(a.n)}</td><td><b>${fmt1(a.avg)}%</b></td><td>${gradeTag(gradeOf(a.avg))}</td><td>${fmt1(a.best)}%</td><td>${a.golds ? bn(a.golds) + ' বার' : '—'}</td></tr>`).join('')}</tbody></table></div></section>`;
      }
    };

    /* ---------- teacher: list of offline exams ---------- */
    VIEWS.examAdmin = async function(){
      if(!api.isTeacher()){ go('home'); return; }
      app.innerHTML = `
      <section style="display:flex;flex-direction:column;gap:6px">
        <div class="eyebrow">শুধু শিক্ষকের জন্য</div>
        <h1>অফলাইন পরীক্ষার নম্বর</h1>
        <div class="muted">ক্লাসে নেওয়া মডেল টেস্টের নম্বর এখানে দাও। শিক্ষার্থীরা সাথে সাথে নিজের ফলাফল, মেধাক্রম ও কৌশল দেখবে।</div>
      </section>
      <div class="actions" style="justify-content:flex-start"><button class="btn hot" id="newExam">নতুন পরীক্ষা যোগ করো</button></div>
      <div id="exList" class="chlist"><section class="card empty"><div class="muted">লোড হচ্ছে…</div></section></div>`;
      document.getElementById('newExam').onclick = () => go('examEdit', null);
      let exams;
      try{ exams = await loadExams(true); }catch(e){ document.getElementById('exList').innerHTML = '<div class="msg err">তালিকা আনা যায়নি। ইন্টারনেট ও Firebase নিয়ম দেখো।</div>'; return; }
      const box = document.getElementById('exList'); if(!box) return;
      box.innerHTML = exams.length ? exams.map(ex => { const rows = ranked(ex); return `<button class="st" data-id="${esc(ex.id)}">
          <div class="top"><b>${esc(ex.title || '')}</b><span class="msg">${esc(dateStr(ex.date))}</span></div>
          <div class="nums"><span><b>${bn(rows.length)}</b> জন</span><span>${(ex.subjects || []).map(s => esc(SUBJ_NAME(s.key)) + ' ' + bn(s.total)).join(' · ')}</span><span>ভুলে −${fmt1(ex.neg || 0)}</span>
          ${Object.values(ex.results || {}).some(r => !r.uid) ? '<span class="unlinked">কিছু নাম অ্যাকাউন্টে যুক্ত নয়</span>' : ''}</div>
        </button>`; }).join('') : '<section class="card empty"><div class="muted">এখনো কোনো পরীক্ষা নেই। "নতুন পরীক্ষা যোগ করো" চাপো।</div></section>';
      box.querySelectorAll('[data-id]').forEach(b => b.onclick = () => go('examEdit', b.dataset.id));
    };

    /* ---------- teacher: create / edit one exam ---------- */
    VIEWS.examEdit = async function(examId){
      if(!api.isTeacher()){ go('home'); return; }
      app.innerHTML = '<section class="card empty"><div class="muted">লোড হচ্ছে…</div></section>';
      let exam = null, reg = [];
      try{
        const [exs, rs] = await Promise.all([loadExams(false), loadRegistered()]);
        reg = rs; exam = examId ? exs.find(e => e.id === examId) : null;
      }catch(e){ app.innerHTML = '<section class="card"><div class="msg err">লোড করা যায়নি। ইন্টারনেট চালু করে আবার চেষ্টা করো।</div></section>'; return; }
      if(!cur || cur.view !== 'examEdit') return;
      const today = new Date(); const iso = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
      const st = exam ? JSON.parse(JSON.stringify(exam)) : {title: '', date: iso, neg: 0.25, subjects: [{key: 'phy', total: 20, ch: ''}, {key: 'chem', total: 20, ch: ''}], results: {}};
      // rows kept in order for editing
      let rows = Object.entries(st.results || {}).map(([rid, r]) => Object.assign({rid}, r));
      const regById = Object.fromEntries(reg.map(s => [s.uid, s]));
      const chOpts = (subj, sel) => '<option value="">অধ্যায় (ইচ্ছা হলে)</option>' + [1, 2].map(p =>
        SUBJECTS[subj].papers[p].map((_, i) => { const id = `${subj}-${p}-${i + 1}`; return `<option value="${id}" ${sel === id ? 'selected' : ''}>${chCode(id)} ${esc(chName(id))}</option>`; }).join('')).join('');
      const subjOn = k => st.subjects.find(s => s.key === k);

      app.innerHTML = `
      <section style="display:flex;flex-direction:column;gap:6px">
        <div class="eyebrow">শুধু শিক্ষকের জন্য</div>
        <h1>${exam ? 'পরীক্ষা সম্পাদনা' : 'নতুন পরীক্ষা'}</h1>
      </section>
      <section class="card xform">
        <div class="xrow">
          <div class="field" style="flex:2 1 260px"><label for="exTitle">পরীক্ষার নাম *</label><input id="exTitle" maxlength="120" placeholder="যেমন: মডেল টেস্ট ১ (পদার্থ) ও ৬ (রসায়ন)" value="${esc(st.title)}"></div>
          <div class="field"><label for="exDate">তারিখ</label><input id="exDate" type="date" value="${esc(st.date || iso)}"></div>
          <div class="field"><label for="exNeg">প্রতি ভুলে কাটা</label><select id="exNeg">${[0, 0.25, 0.5, 1].map(v => `<option value="${v}" ${Number(st.neg) === v ? 'selected' : ''}>${v ? '−' + fmt1(v) : 'নেগেটিভ নেই'}</option>`).join('')}</select></div>
        </div>
        ${['phy', 'chem'].map(k => { const s = subjOn(k); return `<div class="xrow">
          <label style="display:flex;gap:8px;align-items:center;min-height:44px;font-weight:600"><input type="checkbox" class="chk" id="on_${k}" ${s ? 'checked' : ''}> ${esc(SUBJ_NAME(k))}</label>
          <div class="field" style="flex:0 1 120px"><label for="tot_${k}">মোট প্রশ্ন/নম্বর</label><input id="tot_${k}" type="number" min="1" max="200" inputmode="numeric" value="${s ? s.total : 20}"></div>
          <div class="field"><label for="ch_${k}">অধ্যায়</label><select id="ch_${k}">${chOpts(k, s && s.ch)}</select></div>
        </div>`; }).join('')}
      </section>
      <section class="card xform">
        <div class="xhead"><h2>শিক্ষার্থীদের নম্বর</h2><span class="msg">প্রতি বিষয়ে সঠিক ও ভুল সংখ্যা দাও; বাদ ও নম্বর নিজে হিসাব হবে।</span></div>
        <div class="xrow">
          <div class="field"><label for="addReg">অ্যাপে নিবন্ধিত শিক্ষার্থী</label><select id="addReg"><option value="">বেছে নাও…</option></select></div>
          <button class="btn alt" id="addRegBtn">যোগ করো</button>
          <button class="btn alt" id="addAllBtn">সবাইকে যোগ করো</button>
        </div>
        <div class="xrow">
          <div class="field"><label for="addName">অ্যাপে নেই এমন শিক্ষার্থী (নাম)</label><input id="addName" maxlength="80" placeholder="নাম লেখো"></div>
          <button class="btn alt" id="addNameBtn">নাম যোগ করো</button>
        </div>
        <div class="tablewrap" style="border:0"><table class="marks" id="marks"></table></div>
        <div class="msg" id="exMsg" role="status"></div>
        <div class="actions" style="justify-content:flex-start">
          <button class="btn hot" id="exSave">সেভ ও প্রকাশ করো</button>
          ${exam ? '<button class="btn danger" id="exDel">পরীক্ষা মুছে ফেলো</button>' : ''}
        </div>
      </section>`;

      const msg = (t, err) => { const m = document.getElementById('exMsg'); m.textContent = t; m.classList.toggle('err', !!err); };
      const activeSubs = () => ['phy', 'chem'].filter(k => document.getElementById('on_' + k).checked)
        .map(k => ({key: k, total: Math.max(1, Math.round(num(document.getElementById('tot_' + k).value)) || 20), ch: document.getElementById('ch_' + k).value || ''}));
      const fillRegSelect = () => {
        const used = new Set(rows.map(r => r.uid).filter(Boolean));
        document.getElementById('addReg').innerHTML = '<option value="">বেছে নাও…</option>' + reg.filter(s => !used.has(s.uid))
          .map(s => `<option value="${esc(s.uid)}">${esc(s.name)}${s.batch ? ' · ' + esc(s.batch) : ''}</option>`).join('');
      };
      const readTable = () => {
        // copy what the teacher typed back into rows before re-drawing
        document.querySelectorAll('#marks tr[data-rid]').forEach(tr => {
          const r = rows.find(x => x.rid === tr.dataset.rid); if(!r) return;
          const nm = tr.querySelector('input.nm'); if(nm) r.name = nm.value.trim();
          const link = tr.querySelector('select.lnk'); if(link && link.value){ r.uid = link.value; r.name = (regById[link.value] || {}).name || r.name; }
          r.m = r.m || {};
          tr.querySelectorAll('input[data-k]').forEach(inp => {
            const k = inp.dataset.k, f = inp.dataset.f; r.m[k] = r.m[k] || {};
            const v = inp.value.trim(); r.m[k][f] = v === '' ? '' : num(v);
          });
        });
      };
      const draw = () => {
        const subs = activeSubs();
        const t = document.getElementById('marks');
        if(!rows.length){ t.innerHTML = '<tr><td class="msg">এখনো কেউ যোগ হয়নি। উপর থেকে শিক্ষার্থী যোগ করো।</td></tr>'; fillRegSelect(); return; }
        t.innerHTML = `<thead><tr><th>নাম</th>${subs.map(s => `<th>${esc(SUBJ_NAME(s.key))}: সঠিক / ভুল</th>`).join('')}<th>মোট</th><th></th></tr></thead><tbody>` +
          rows.map(r => {
            const nameCell = r.uid ? `<b>${esc(r.name)}</b><div class="linkpill">✓ অ্যাপে যুক্ত</div>`
              : `<input class="nm" maxlength="80" value="${esc(r.name || '')}" aria-label="নাম"><div><select class="lnk" aria-label="অ্যাকাউন্টে যুক্ত করো"><option value="">অ্যাকাউন্টে যুক্ত করো…</option>${reg.filter(s => !rows.some(x => x.uid === s.uid)).map(s => `<option value="${esc(s.uid)}">${esc(s.name)}</option>`).join('')}</select></div>`;
            return `<tr data-rid="${esc(r.rid)}"><td>${nameCell}</td>` + subs.map(s => {
              const m = (r.m || {})[s.key] || {};
              return `<td><input data-k="${s.key}" data-f="c" inputmode="numeric" placeholder="সঠিক" aria-label="${esc(SUBJ_NAME(s.key))} সঠিক" value="${m.c ?? ''}"> <input data-k="${s.key}" data-f="w" inputmode="numeric" placeholder="ভুল" aria-label="${esc(SUBJ_NAME(s.key))} ভুল" value="${m.w ?? ''}"><div class="calc" data-calc="${s.key}"></div></td>`;
            }).join('') + `<td class="calc" data-tot></td><td><button class="btn alt" data-rm="${esc(r.rid)}" style="min-height:36px;padding:4px 10px" aria-label="সরাও">✕</button></td></tr>`;
          }).join('') + '</tbody>';
        t.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { readTable(); rows = rows.filter(x => x.rid !== b.dataset.rm); draw(); });
        t.querySelectorAll('input,select').forEach(i => i.oninput = i.onchange = () => { readTable(); calc(); if(i.classList.contains('lnk')) draw(); });
        fillRegSelect(); calc();
      };
      const calc = () => {
        const subs = activeSubs(), neg = Number(document.getElementById('exNeg').value);
        document.querySelectorAll('#marks tr[data-rid]').forEach(tr => {
          const r = rows.find(x => x.rid === tr.dataset.rid); if(!r) return;
          let tot = 0, any = false;
          subs.forEach(s => {
            const m = (r.m || {})[s.key] || {}, el = tr.querySelector(`[data-calc="${s.key}"]`);
            const c = m.c === '' || m.c === undefined ? null : m.c, w = m.w === '' || m.w === undefined ? 0 : m.w;
            if(c === null){ el.textContent = ''; return; }
            if(!(c >= 0 && w >= 0 && Number.isInteger(c) && Number.isInteger(w)) || c + w > s.total){ el.innerHTML = '<span class="bad">ভুল সংখ্যা</span>'; return; }
            const sc = c - neg * w; tot += sc; any = true;
            el.textContent = `বাদ ${bn(s.total - c - w)} · নম্বর ${fmt(sc)}`;
          });
          tr.querySelector('[data-tot]').textContent = any ? fmt(tot) : '';
        });
      };
      const newRid = () => 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      document.getElementById('addRegBtn').onclick = () => { const v = document.getElementById('addReg').value; if(!v) return; readTable(); const s = regById[v]; rows.push({rid: newRid(), uid: v, name: s.name, m: {}}); draw(); };
      document.getElementById('addAllBtn').onclick = () => { readTable(); reg.forEach(s => { if(!rows.some(r => r.uid === s.uid)) rows.push({rid: newRid(), uid: s.uid, name: s.name, m: {}}); }); draw(); };
      document.getElementById('addNameBtn').onclick = () => { const el = document.getElementById('addName'); const n = el.value.trim().replace(/\s+/g, ' '); if(!n) return; readTable(); rows.push({rid: newRid(), uid: null, name: n, m: {}}); el.value = ''; draw(); };
      ['phy', 'chem'].forEach(k => ['on_', 'tot_'].forEach(p => document.getElementById(p + k).onchange = () => { readTable(); draw(); }));
      document.getElementById('exNeg').onchange = calc;
      draw();

      document.getElementById('exSave').onclick = async e => {
        readTable();
        const title = document.getElementById('exTitle').value.trim();
        const date = document.getElementById('exDate').value || iso;
        const neg = Number(document.getElementById('exNeg').value);
        const subs = activeSubs();
        if(!title) return msg('পরীক্ষার নাম লেখো।', true);
        if(!subs.length) return msg('অন্তত একটি বিষয় বেছে নাও।', true);
        const results = {};
        for(const r of rows){
          if(!r.name) return msg('প্রতিটি সারিতে নাম থাকতে হবে।', true);
          const m = {};
          for(const s of subs){
            const x = (r.m || {})[s.key] || {};
            if(x.c === '' || x.c === undefined){ if(x.w !== '' && x.w !== undefined) return msg(`${r.name}: ${SUBJ_NAME(s.key)}-এ সঠিক সংখ্যা দাও।`, true); continue; }
            const c = x.c, w = x.w === '' || x.w === undefined ? 0 : x.w;
            if(!(Number.isInteger(c) && Number.isInteger(w) && c >= 0 && w >= 0) || c + w > s.total) return msg(`${r.name}: ${SUBJ_NAME(s.key)}-এ সঠিক + ভুল মোট প্রশ্নের (${bn(s.total)}) বেশি বা ভুল সংখ্যা।`, true);
            m[s.key] = {c, w};
          }
          results[r.rid] = {name: r.name.slice(0, 80), uid: r.uid || null, m};
        }
        const b = e.currentTarget; b.disabled = true; msg('সেভ হচ্ছে…');
        const doc = {title: title.slice(0, 120), date, neg, subjects: subs, results, updatedAt: api.TS()};
        try{
          const refx = exam ? api.db.collection('exams').doc(exam.id) : api.db.collection('exams').doc();
          if(!exam) doc.createdAt = api.TS();
          await api.timeout(refx.set(doc, {merge: false}), 8000);
          examsCache = null;
          msg('সেভ হয়েছে। শিক্ষার্থীরা এখন ফলাফল দেখতে পাবে।');
          setTimeout(() => { stack.pop(); go('examAdmin', undefined, false); }, 700);
        }catch(err){ b.disabled = false; msg('সেভ করা যায়নি। ইন্টারনেট ও Firebase নিয়ম দেখো।', true); }
      };
      const del = document.getElementById('exDel');
      if(del) del.onclick = async () => {
        if(!del.dataset.sure){ del.dataset.sure = '1'; del.textContent = 'নিশ্চিত? আবার চাপো'; return; }
        del.disabled = true;
        try{ await api.db.collection('exams').doc(exam.id).delete(); examsCache = null; stack.pop(); go('examAdmin', undefined, false); }
        catch(err){ del.disabled = false; msg('মুছতে পারিনি।', true); }
      };
    };
  }

  /* ---------- teacher: exams of one student, inside the dashboard ---------- */
  async function studentSection(uid, box){
    if(!box) return;
    try{
      const exams = await loadExams(true);
      const mine = exams.map(ex => { const rows = ranked(ex); const r = rows.find(x => x.uid === uid); return r ? {ex, r, n: rows.length} : null; }).filter(Boolean);
      box.innerHTML = `<section class="card" style="display:flex;flex-direction:column;gap:4px"><h3>অফলাইন পরীক্ষা</h3>` +
        (mine.length ? mine.map(m => `<div class="chrow" style="grid-template-columns:minmax(0,1fr) auto"><span>${esc(m.ex.title || '')} <span class="msg">${esc(dateStr(m.ex.date))} · মেধা ${bn(m.r.rank)}/${bn(m.n)}</span></span><span class="sc">${fmt(m.r.total)}/${bn(m.r.max)} ${gradeTag(m.r.grade)}</span></div>`).join('') : '<div class="muted">এখনো কোনো ফলাফল যুক্ত নেই।</div>') + '</section>';
    }catch(e){ box.innerHTML = ''; }
  }

  function dateStr(d){
    if(!d) return '';
    const p = String(d).split('-'); if(p.length !== 3) return String(d);
    return bn(Number(p[2])) + '/' + bn(Number(p[1])) + '/' + bn(p[0]);
  }

  window.KM_EXAMS = { install, homeCard, studentSection };
})();
