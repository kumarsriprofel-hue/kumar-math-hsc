/* Kumar Math HSC: student list with join codes, offline exam results, student portal,
   merit lists, overall leaderboard and everyone's progress.

   Firestore collections (see login-setup/firestore.rules):
     roster/{rid}      {name, batch, uid|null, claimPin?}  read: signed-in · write: teacher · a student may set uid once with the right code
     rosterPins/{rid}  {pin}                               teacher only (the 6-digit join code)
     exams/{id}        {title, date, neg, subjects[], results{rowId: {name, rid?, uid?, m{phy:{c,w}}}}}  read: signed-in · write: teacher
     progress/{uid}    {name, batch, tried, right, total, days, updatedAt}  read: signed-in · write: that student (written by account.js)
   Uses globals from index.html (app, go, cur, stack, esc, bn, SUBJECTS, chName, chCode). */
(function(){
  let api = null, regStudents = null;

  /* ---------- grading (HSC scale, as on the Knowledge Matrix result sheet) ---------- */
  const GRADES = [[80, 'A+', 5], [70, 'A', 4], [60, 'A-', 3.5], [50, 'B', 3], [40, 'C', 2], [33, 'D', 1], [0, 'F', 0]];
  const gradeOf = p => GRADES.find(g => p >= g[0]) || GRADES[GRADES.length - 1];
  const num = v => { const n = Number(String(v ?? '').replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d)).trim()); return Number.isFinite(n) ? n : NaN; };
  const fmt = n => bn((Math.round(n * 100) / 100).toString());
  const fmt1 = n => bn((Math.round(n * 100) / 100).toFixed(2).replace(/\.?0+$/, ''));
  const SUBJ_NAME = k => (typeof SUBJECTS !== 'undefined' && SUBJECTS[k]) ? SUBJECTS[k].name : k;
  const gradeTag = g => `<span class="pill ${g[1] === 'F' ? 'weak' : (g[2] >= 4 ? 'good' : '')}">${esc(g[1])}</span>`;
  const medal = r => r <= 3 ? ['', ' 🥇', ' 🥈', ' 🥉'][r] : '';
  const me = () => api.user() && api.user().uid;

  function scoreRow(exam, row){
    let total = 0, max = 0, took = false; const per = {};
    (exam.subjects || []).forEach(s => {
      max += s.total;
      const r = (row.m || {})[s.key];
      if(!r){ per[s.key] = null; return; }
      took = true;
      const c = r.c || 0, w = r.w || 0, skip = Math.max(0, s.total - c - w);
      const sc = c - (exam.neg || 0) * w, p = s.total ? sc / s.total * 100 : 0;
      per[s.key] = {c, w, skip, score: sc, pct: p, grade: gradeOf(p)};
      total += sc;
    });
    const pct = max ? total / max * 100 : 0;
    return {per, total, max, pct, grade: gradeOf(pct), took};
  }
  function ranked(exam){
    const rows = Object.entries(exam.results || {}).map(([rowId, r]) => Object.assign({rowId}, r, scoreRow(exam, r)))
      .filter(r => r.took).sort((a, b) => b.total - a.total);
    rows.forEach((r, i) => { r.rank = (i > 0 && Math.abs(rows[i - 1].total - r.total) < 1e-9) ? rows[i - 1].rank : i + 1; });
    return rows;
  }
  function tipsFor(exam, r){
    const tips = [], neg = exam.neg || 0;
    let wrong = 0, skip = 0;
    (exam.subjects || []).forEach(s => { const p = r.per[s.key]; if(p){ wrong += p.w; skip += p.skip; } });
    if(neg && wrong * neg >= 1) tips.push(tl(`You lost ${fmt1(wrong * neg)} marks for ${bn(wrong)} wrong answers. Don't guess unless you are sure; check every option.`, `${bn(wrong)}টি ভুলে ${fmt1(wrong * neg)} নম্বর কাটা গেছে। একেবারে নিশ্চিত না হলে আন্দাজে দাগাবে না, প্রতিটি অপশন মিলিয়ে দেখো।`));
    if(skip >= 4) tips.push(tl(`You skipped ${bn(skip)} questions. A wrong answer only costs ${fmt1(neg)}, so if you can rule out two options, answering pays off.`, `${bn(skip)}টি প্রশ্ন বাদ গেছে। ভুলে মাত্র ${fmt1(neg)} কাটা যায়, তাই দুটি অপশন বাদ দিতে পারলে উত্তর দেওয়াই লাভজনক।`));
    const took = (exam.subjects || []).filter(s => r.per[s.key]);
    if(took.length >= 2){
      const sorted = took.slice().sort((a, b) => r.per[a.key].pct - r.per[b.key].pct);
      const lo = sorted[0], hi = sorted[sorted.length - 1], gap = r.per[hi.key].score - r.per[lo.key].score;
      if(gap >= 4) tips.push(tl(`${SUBJ_NAME(lo.key)} is ${fmt1(gap)} marks behind ${SUBJ_NAME(hi.key)}. Next week, give ${SUBJ_NAME(lo.key)} an extra 30 minutes a day.`, `${SUBJ_NAME(lo.key)}-তে ${SUBJ_NAME(hi.key)}-এর চেয়ে ${fmt1(gap)} নম্বর কম। আগামী সপ্তাহে ${SUBJ_NAME(lo.key)}-তে প্রতিদিন অতিরিক্ত ৩০ মিনিট দাও।`));
    }
    took.forEach(s => { if(r.per[s.key].pct < 33) tips.push(tl(`${SUBJ_NAME(s.key)} is below the pass mark (33%). Re-read the lecture sheet and practise.`, `${SUBJ_NAME(s.key)}-তে পাস নম্বরের (৩৩%) নিচে। অধ্যায়ের লেকচার শিট আবার পড়ে অনুশীলন করো।`)); });
    if(!tips.length) tips.push('' + tl(`Excellent! Keep it up and start preparing the next chapter.`,`চমৎকার! এই ধারা বজায় রাখো এবং পরের অধ্যায়ের প্রস্তুতি শুরু করো।`) + '');
    return tips;
  }

  /* ---------- data ---------- */
  async function getAll(col, order){
    let q = api.db.collection(col); if(order) q = q.orderBy(order[0], order[1]); q = q.limit(1000);
    const snap = await api.timeout(q.get(), 10000);
    if(!snap) throw new Error('timeout');
    return snap.docs.map(d => Object.assign({id: d.id}, d.data()));
  }
  const loadExams = () => getAll('exams', ['date', 'desc']);
  const loadRoster = async () => (await getAll('roster')).sort((a, b) => String(a.name).localeCompare(String(b.name), 'bn'));
  const loadProgress = () => getAll('progress');
  async function loadPins(){ const list = await getAll('rosterPins'); return Object.fromEntries(list.map(p => [p.id, p.pin])); }
  async function loadRegistered(){
    if(regStudents) return regStudents;
    const list = await getAll('students', ['lastSeen', 'desc']);
    regStudents = list.filter(s => s.id !== me() && s.name).map(s => ({uid: s.id, name: s.name, batch: s.batch || ''}));
    return regStudents;
  }
  const newPin = () => String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));

  // One identity per student across exams: roster entry if there is one, else the app account, else the typed name.
  function identity(row, rosterByUid){
    if(row.rid) return 'r:' + row.rid;
    if(row.uid) return rosterByUid[row.uid] ? 'r:' + rosterByUid[row.uid] : 'u:' + row.uid;
    return 'n:' + String(row.name || '').trim().toLowerCase();
  }
  function isMine(row, myRids){ return (row.uid && row.uid === me()) || (row.rid && myRids.has(row.rid)); }

  /* ---------- styles ---------- */
  const css = document.createElement('style');
  css.textContent = `
  .xcard{display:flex;flex-direction:column;gap:10px}
  .xhead{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap}
  .xhead h3,.xhead h2{margin:0}
  .xsub{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px}
  .xsub > div{background:var(--soft);border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:2px}
  .xsub b{font-family:var(--font-display);font-size:20px;color:var(--navy);font-variant-numeric:tabular-nums}
  .xbig{font-family:var(--font-display);font-size:30px;font-weight:700;color:var(--navy);font-variant-numeric:tabular-nums}
  .lb{width:100%;border-collapse:collapse;font-size:14px;min-width:520px}
  .lb th{background:var(--navy);color:var(--surface);text-align:left;padding:7px 10px;font-weight:600}
  .lb td{border-bottom:1px solid var(--line);padding:7px 10px;vertical-align:middle;font-variant-numeric:tabular-nums}
  .lb tr.me td{background:var(--soft);font-weight:700}
  .lb td.rk{font-family:var(--font-display);font-weight:700;color:var(--accent);width:44px}
  .lb .bar{display:block;height:6px;border-radius:99px;background:var(--soft);margin-top:3px;min-width:60px}
  .lb .bar i{display:block;height:100%;border-radius:99px;background:var(--accent-fill)}
  .tips{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:4px}
  .xform{display:flex;flex-direction:column;gap:12px}
  .xrow{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end}
  .xrow .field{flex:1 1 160px}
  .xrow select,.xform select{font:inherit;border:1px solid var(--line);border-radius:10px;padding:8px 12px;min-height:44px;background:var(--surface);color:var(--ink);max-width:100%}
  .xform textarea{font:inherit;border:1px solid var(--line);border-radius:10px;padding:8px 12px;background:var(--surface);color:var(--ink);min-height:110px}
  .marks{width:100%;border-collapse:collapse;font-size:14px}
  .marks th{text-align:left;padding:6px;color:var(--muted);font-weight:600;font-size:13px}
  .marks td{padding:4px 6px;border-top:1px solid var(--line);vertical-align:middle}
  .marks input{font:inherit;width:64px;border:1px solid var(--line);border-radius:8px;padding:6px 8px;min-height:40px;background:var(--surface);color:var(--ink)}
  .marks .calc{font-size:13px;color:var(--muted);white-space:nowrap}
  .marks .bad{color:var(--bad);font-weight:700}
  .pin{font-family:var(--font-display);font-weight:700;font-size:18px;letter-spacing:.12em;color:var(--navy)}
  .linkpill{font-size:12px;color:var(--good)}
  .waitpill{font-size:12px;color:var(--accent)}`;
  document.head.appendChild(css);

  /* ---------- home card ---------- */
  function homeCard(after){
    const box = document.createElement('section');
    box.className = 'card hello';
    box.innerHTML = `<b>${tl(`Results, merit lists and class progress`,`ফলাফল, মেধাতালিকা ও সবার অগ্রগতি`)}</b>
      <div class="actions" style="justify-content:flex-start">
        <button class="btn hot" id="toRes">${tl(`Student portal`,`স্টুডেন্ট পোর্টাল`)}</button>
        ${api.isTeacher() ? '<button class="btn alt" id="toExamAdmin">' + tl(`Enter exam marks`,`পরীক্ষার নম্বর দাও`) + '</button><button class="btn alt" id="toRoster">' + tl(`Student list & codes`,`শিক্ষার্থী তালিকা ও কোড`) + '</button>' : ''}
      </div>`;
    after.after(box);
    document.getElementById('toRes').onclick = () => go('results');
    const t = document.getElementById('toExamAdmin'); if(t) t.onclick = () => go('examAdmin');
    const r = document.getElementById('toRoster'); if(r) r.onclick = () => go('roster');
  }

  /* ---------- student: join your name with the teacher's code ---------- */
  function claimFormHTML(roster){
    const open = roster.filter(r => !r.uid);
    if(!open.length) return '';
    return `<section class="card xform" id="claimBox">
      <h3>${tl(`Is your name on your teacher's list?`,`শিক্ষকের তালিকায় তোমার নাম আছে?`)}</h3>
      <div class="muted">${tl(`Pick your name and enter the 6-digit code from your teacher. All your past exam results will move to your account.`,`নাম বেছে নিয়ে শিক্ষকের দেওয়া ৬ অঙ্কের কোড দাও। তাহলে তোমার আগের সব পরীক্ষার ফলাফল তোমার অ্যাকাউন্টে চলে আসবে।`)}</div>
      <div class="xrow">
        <div class="field"><label for="clName">${tl(`Your name`,`তোমার নাম`)}</label><select id="clName"><option value="">${tl(`Choose…`,`বেছে নাও…`)}</option>${open.map(r => `<option value="${esc(r.id)}">${esc(r.name)}${r.batch ? ' · ' + esc(r.batch) : ''}</option>`).join('')}</select></div>
        <div class="field" style="flex:0 1 160px"><label for="clPin">${tl(`Code`,`কোড`)}</label><input id="clPin" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></div>
        <button class="btn hot" id="clGo">${tl(`Link`,`যুক্ত করো`)}</button>
      </div>
      <div class="msg" id="clMsg" role="status"></div>
    </section>`;
  }
  function wireClaim(after){
    const b = document.getElementById('clGo'); if(!b) return;
    b.onclick = async () => {
      const say = (t, err) => { const m = document.getElementById('clMsg'); m.textContent = t; m.classList.toggle('err', !!err); };
      const rid = document.getElementById('clName').value;
      const pin = String(document.getElementById('clPin').value).replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d)).trim();
      if(!rid) return say('' + tl(`Choose your name.`,`তোমার নাম বেছে নাও।`) + '', true);
      if(!/^\d{6}$/.test(pin)) return say('' + tl(`Enter the 6-digit code.`,`৬ অঙ্কের কোডটি দাও।`) + '', true);
      b.disabled = true; say('' + tl(`Linking…`,`যুক্ত হচ্ছে…`) + '');
      try{
        await api.timeout(api.db.collection('roster').doc(rid).update({uid: me(), claimPin: pin}), 8000);
        say('' + tl(`Linked!`,`যুক্ত হয়েছে!`) + ''); setTimeout(after, 500);
      }catch(e){ b.disabled = false; say('' + tl(`The code did not match, or someone already linked this name. Ask your teacher.`,`কোড মেলেনি, অথবা নামটি আগেই অন্য কেউ যুক্ত করেছে। শিক্ষককে জিজ্ঞেস করো।`) + '', true); }
    };
  }

  /* ---------- student portal ---------- */
  function resultCard(exam, r, n){
    const subs = (exam.subjects || []).map(s => {
      const p = r.per[s.key];
      if(!p) return `<div><span class="msg">${esc(SUBJ_NAME(s.key))}</span><b>—</b><span class="msg">${tl(`did not take`,`অংশ নাওনি`)}</span></div>`;
      return `<div><span class="msg">${esc(SUBJ_NAME(s.key))}${s.ch ? ' · ' + chCode(s.ch) : ''}</span>
        <b>${fmt(p.score)}<span class="msg">/${bn(s.total)}</span> ${gradeTag(p.grade)}</b>
        <span class="msg">${tl(`${bn(p.c)} right · ${bn(p.w)} wrong · ${bn(p.skip)} skipped`,`${bn(p.c)} সঠিক · ${bn(p.w)} ভুল · ${bn(p.skip)} বাদ`)}</span></div>`;
    }).join('');
    const chLinks = (exam.subjects || []).filter(s => s.ch && r.per[s.key] && r.per[s.key].pct < 60)
      .map(s => `<button class="btn alt" data-ch="${esc(s.ch)}">${esc(chName(s.ch))}${tl(`: lecture sheet`,`: লেকচার শিট`)}</button>`).join('');
    return `<section class="card xcard">
      <div class="xhead"><div><h3>${esc(exam.title || '')}</h3><div class="msg">${esc(dateStr(exam.date))} · ${tl(`−${fmt1(exam.neg || 0)} per wrong`,`ভুলে −${fmt1(exam.neg || 0)}`)}</div></div>
        <div style="text-align:right"><div class="xbig">${fmt(r.total)}<span class="msg">/${bn(r.max)}</span></div>
        <div>${gradeTag(r.grade)} <span class="msg">GPA ${fmt1(r.grade[2])} · ${fmt1(r.pct)}%</span></div></div></div>
      <div class="msg">${tl(`Rank`,`মেধাক্রম`)} <b style="color:var(--accent)">${bn(r.rank)}</b> / ${bn(n)}</div>
      <div class="xsub">${subs}</div>
      <div><b style="color:var(--navy)">${tl(`How to improve`,`উন্নতির কৌশল`)}</b><ul class="tips">${tipsFor(exam, r).map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>
      ${chLinks ? `<div class="actions" style="justify-content:flex-start">${chLinks}</div>` : ''}
    </section>`;
  }
  function meritTable(exam, rows, myRids){
    const subs = exam.subjects || [];
    return `<div class="tablewrap"><table class="lb">
      <thead><tr><th>${tl(`Rank`,`মেধা`)}</th><th>${tl(`Name`,`নাম`)}</th>${subs.map(s => `<th>${esc(SUBJ_NAME(s.key))}</th>`).join('')}<th>${tl(`Total`,`মোট`)}</th><th>${tl(`Grade`,`গ্রেড`)}</th></tr></thead>
      <tbody>${rows.map(r => `<tr class="${isMine(r, myRids) ? 'me' : ''}"><td class="rk">${bn(r.rank)}${medal(r.rank)}</td>
        <td>${esc(r.name || '')}</td>${subs.map(s => `<td>${r.per[s.key] ? fmt(r.per[s.key].score) : '—'}</td>`).join('')}
        <td><b>${fmt(r.total)}</b>/${bn(r.max)}</td><td>${gradeTag(r.grade)}</td></tr>`).join('')}</tbody>
    </table></div>`;
  }
  // Everyone: roster students, app students and names typed into exams, with exam averages and app practice.
  function everyone(exams, roster, progress){
    const rosterByUid = {}; roster.forEach(r => { if(r.uid) rosterByUid[r.uid] = r.id; });
    const P = {};
    const person = k => P[k] || (P[k] = {key: k, name: '', batch: '', uids: new Set(), rids: new Set(), n: 0, pctSum: 0, best: 0, golds: 0, prac: null});
    roster.forEach(r => { const p = person('r:' + r.id); p.name = r.name; p.batch = r.batch || ''; p.rids.add(r.id); if(r.uid) p.uids.add(r.uid); });
    exams.forEach(ex => ranked(ex).forEach(r => {
      const p = person(identity(r, rosterByUid));
      if(!p.name) p.name = r.name || ''; if(r.uid) p.uids.add(r.uid); if(r.rid) p.rids.add(r.rid);
      p.n++; p.pctSum += r.pct; p.best = Math.max(p.best, r.pct); if(r.rank === 1) p.golds++;
    }));
    progress.forEach(g => {
      const p = person(rosterByUid[g.id] ? 'r:' + rosterByUid[g.id] : 'u:' + g.id);
      if(!p.name) p.name = g.name || ''; if(!p.batch) p.batch = g.batch || ''; p.uids.add(g.id);
      p.prac = {tried: g.tried || 0, right: g.right || 0, total: g.total || 0, days: g.days || 0, at: g.updatedAt};
    });
    return Object.values(P).filter(p => p.name).map(p => Object.assign(p, {avg: p.n ? p.pctSum / p.n : null}));
  }

  function install(a){
    api = a;

    VIEWS.results = async function(arg){
      const tab = (arg && arg.tab) || 'mine';
      app.innerHTML = `
      <section style="display:flex;flex-direction:column;gap:6px">
        <div class="eyebrow">${tl(`Student portal`,`স্টুডেন্ট পোর্টাল`)}</div>
        <h1>${tl(`Results, merit lists and progress`,`ফলাফল, মেধাতালিকা ও অগ্রগতি`)}</h1>
      </section>
      <div class="tabs" role="group" aria-label="${tl(`Portal sections`,`পোর্টালের অংশ`)}">
        <button class="tab" data-t="mine" aria-pressed="${tab === 'mine'}">${tl(`My results`,`আমার ফলাফল`)}</button>
        <button class="tab" data-t="exam" aria-pressed="${tab === 'exam'}">${tl(`Merit lists`,`মেধাতালিকা`)}</button>
        <button class="tab" data-t="overall" aria-pressed="${tab === 'overall'}">${tl(`Leaderboard`,`লিডারবোর্ড`)}</button>
        <button class="tab" data-t="all" aria-pressed="${tab === 'all'}">${tl(`Everyone's progress`,`সবার অগ্রগতি`)}</button>
      </div>
      <div id="resBox"><section class="card empty"><div class="muted">${tl(`Loading…`,`লোড হচ্ছে…`)}</div></section></div>`;
      app.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { cur.arg = {tab: b.dataset.t}; VIEWS.results(cur.arg); });
      let exams, roster, progress;
      try{ [exams, roster, progress] = await Promise.all([loadExams(), loadRoster(), loadProgress()]); }
      catch(e){ const b = document.getElementById('resBox'); if(b) b.innerHTML = '<section class="card"><div class="msg err">' + tl(`Could not load data. Turn on the internet and open again.`,`তথ্য আনা যায়নি। ইন্টারনেট সংযোগ চালু করে আবার খোলো।`) + '</div></section>'; return; }
      const box = document.getElementById('resBox'); if(!box || !cur || cur.view !== 'results') return;
      const myRids = new Set(roster.filter(r => r.uid && r.uid === me()).map(r => r.id));
      const again = () => VIEWS.results({tab});

      if(tab === 'mine'){
        const mine = exams.map(ex => { const rows = ranked(ex); const r = rows.find(x => isMine(x, myRids)); return r ? {ex, r, n: rows.length} : null; }).filter(Boolean);
        const claim = myRids.size ? '' : claimFormHTML(roster);
        if(!mine.length){
          box.innerHTML = claim + `<section class="card empty"><div class="muted">${tl(`No exam results under your name yet.`,`তোমার নামে এখনো কোনো পরীক্ষার ফলাফল নেই।`)}${claim ? '' : '' + tl(` Ask your teacher to add you to the student list.`,` শিক্ষককে বলো তোমাকে শিক্ষার্থী তালিকায় যোগ করতে।`) + ''}</div></section>`;
          wireClaim(again); return;
        }
        const avg = mine.reduce((s, m) => s + m.r.pct, 0) / mine.length;
        const best = mine.reduce((b, m) => Math.min(b, m.r.rank), 99);
        const trend = mine.length >= 2 ? mine[0].r.pct - mine[1].r.pct : null;
        box.innerHTML = claim + `<section class="card stats">
            <div class="stat"><b>${bn(mine.length)}</b><span>${tl(`tests taken`,`পরীক্ষা দিয়েছ`)}</span></div>
            <div class="stat"><b>${fmt1(avg)}%</b><span>${tl(`average`,`গড় নম্বর`)}</span></div>
            <div class="stat"><b>${gradeTag(gradeOf(avg))}</b><span>${tl(`average grade`,`গড় গ্রেড`)}</span></div>
            <div class="stat"><b>${bn(best)}</b><span>${tl(`best rank`,`সেরা মেধাক্রম`)}</span></div>
            ${trend === null ? '' : `<div class="stat"><b style="color:${trend >= 0 ? 'var(--good)' : 'var(--bad)'}">${trend >= 0 ? '▲' : '▼'} ${fmt1(Math.abs(trend))}%</b><span>${tl(`vs previous test`,`আগের পরীক্ষার তুলনায়`)}</span></div>`}
          </section>` + mine.map(m => resultCard(m.ex, m.r, m.n)).join('');
        wireClaim(again);
        box.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => go('chapter', {id: b.dataset.ch, tab: 'lecture'}));
      } else if(tab === 'exam'){
        box.innerHTML = exams.map(ex => {
          const rows = ranked(ex); if(!rows.length) return '';
          const avg = rows.reduce((s, r) => s + r.total, 0) / rows.length;
          return `<section class="card xcard"><div class="xhead"><div><h3>${esc(ex.title || '')}</h3><div class="msg">${esc(dateStr(ex.date))} · ${tl(`${bn(rows.length)} students · average ${fmt1(avg)}/${bn(rows[0].max)} · highest ${fmt(rows[0].total)}`,`${bn(rows.length)} জন · গড় ${fmt1(avg)}/${bn(rows[0].max)} · সর্বোচ্চ ${fmt(rows[0].total)}`)}</div></div></div>${meritTable(ex, rows, myRids)}</section>`;
        }).join('') || '<section class="card empty"><div class="muted">' + tl(`No exam results published yet.`,`এখনো কোনো পরীক্ষার ফলাফল প্রকাশ হয়নি।`) + '</div></section>';
      } else if(tab === 'overall'){
        const list = everyone(exams, roster, progress).filter(p => p.n).sort((x, y) => y.avg - x.avg || y.n - x.n);
        list.forEach((a, i) => { a.rank = (i > 0 && Math.abs(list[i - 1].avg - a.avg) < 1e-9) ? list[i - 1].rank : i + 1; });
        const mineP = p => p.uids.has(me()) || [...p.rids].some(r => myRids.has(r));
        box.innerHTML = list.length ? `<section class="card xcard"><div class="msg">${tl(`Ranked by average percentage across all tests.`,`সব পরীক্ষার গড় শতকরা নম্বর অনুযায়ী।`)}</div>
          <div class="tablewrap"><table class="lb"><thead><tr><th>${tl(`Rank`,`মেধা`)}</th><th>${tl(`Name`,`নাম`)}</th><th>${tl(`Tests`,`পরীক্ষা`)}</th><th>${tl(`Avg %`,`গড় %`)}</th><th>${tl(`Grade`,`গ্রেড`)}</th><th>${tl(`Best %`,`সেরা %`)}</th><th>${tl(`1st places`,`প্রথম`)}</th></tr></thead>
          <tbody>${list.map(a => `<tr class="${mineP(a) ? 'me' : ''}"><td class="rk">${bn(a.rank)}${medal(a.rank)}</td><td>${esc(a.name)}</td><td>${bn(a.n)}</td><td><b>${fmt1(a.avg)}%</b></td><td>${gradeTag(gradeOf(a.avg))}</td><td>${fmt1(a.best)}%</td><td>${a.golds ? bn(a.golds) + tl('×',' বার') : '—'}</td></tr>`).join('')}</tbody></table></div></section>`
          : '<section class="card empty"><div class="muted">' + tl(`No exam results published yet.`,`এখনো কোনো পরীক্ষার ফলাফল প্রকাশ হয়নি।`) + '</div></section>';
      } else {
        const list = everyone(exams, roster, progress).sort((x, y) => (y.avg ?? -1) - (x.avg ?? -1) || ((y.prac || {}).tried || 0) - ((x.prac || {}).tried || 0));
        const mineP = p => p.uids.has(me()) || [...p.rids].some(r => myRids.has(r));
        const week = Date.now() - 7 * 86400000;
        const seen = v => v && v.toMillis ? v.toMillis() : (typeof v === 'number' ? v : 0);
        box.innerHTML = list.length ? `<section class="card xcard">
          <div class="msg">${tl(`Each student's app practice, routine and offline test average. Your row is highlighted.`,`প্রত্যেক শিক্ষার্থীর অ্যাপে অনুশীলন, রুটিন ও অফলাইন পরীক্ষার গড়। নিজের সারি হাইলাইট করা।`)}</div>
          <div class="tablewrap"><table class="lb"><thead><tr><th>${tl(`Name`,`নাম`)}</th><th>${tl(`Batch`,`ব্যাচ`)}</th><th>${tl(`Practice`,`অনুশীলন`)}</th><th>${tl(`Correct`,`সঠিক`)}</th><th>${tl(`Routine`,`রুটিন`)}</th><th>${tl(`Test avg`,`পরীক্ষা গড়`)}</th><th>${tl(`Active`,`সক্রিয়`)}</th></tr></thead>
          <tbody>${list.map(p => { const g = p.prac; const acc = g && g.tried ? g.right / g.tried * 100 : null; const cov = g && g.total ? g.tried / g.total * 100 : 0;
            return `<tr class="${mineP(p) ? 'me' : ''}"><td>${esc(p.name)}</td><td>${esc(p.batch || '—')}</td>
              <td>${g ? `${bn(g.tried)}/${bn(g.total)} ${tl(`Qs`,`প্রশ্ন`)}<span class="bar"><i style="width:${Math.round(cov)}%"></i></span>` : '<span class="msg">' + tl(`not on app`,`অ্যাপে নেই`) + '</span>'}</td>
              <td>${acc === null ? '—' : fmt1(acc) + '%'}</td><td>${g ? bn(g.days) + '/' + bn(30) + tl(' days',' দিন') : '—'}</td>
              <td>${p.avg === null ? '—' : `<b>${fmt1(p.avg)}%</b> ${gradeTag(gradeOf(p.avg))}`}</td>
              <td>${g && seen(g.at) > week ? '<span class="linkpill">' + tl(`this week`,`এই সপ্তাহে`) + '</span>' : '<span class="msg">—</span>'}</td></tr>`; }).join('')}</tbody></table></div></section>`
          : '<section class="card empty"><div class="muted">' + tl(`No students yet.`,`এখনো কোনো শিক্ষার্থী নেই।`) + '</div></section>';
      }
    };

    /* ---------- teacher: student list with join codes ---------- */
    VIEWS.roster = async function(){
      if(!api.isTeacher()){ go('home'); return; }
      app.innerHTML = `
      <section style="display:flex;flex-direction:column;gap:6px">
        <div class="eyebrow">${tl(`Teachers only`,`শুধু শিক্ষকের জন্য`)}</div>
        <h1>${tl(`Student list & codes`,`শিক্ষার্থী তালিকা ও কোড`)}</h1>
        <div class="muted">${tl(`Each name gets a 6-digit code. When a student logs in with Gmail, picks their name in the Student portal and enters the code, all their results link to their account.`,`প্রত্যেক নামের জন্য একটি ৬ অঙ্কের কোড তৈরি হয়। শিক্ষার্থী নিজের Gmail দিয়ে লগইন করে স্টুডেন্ট পোর্টালে নাম বেছে কোড দিলে তার সব ফলাফল তার অ্যাকাউন্টে যুক্ত হয়।`)}</div>
      </section>
      <section class="card xform">
        <h2>${tl(`Add new students`,`নতুন শিক্ষার্থী যোগ করো`)}</h2>
        <div class="field"><label for="rsNames">${tl(`Names (one per line)`,`নাম (প্রতি লাইনে একটি)`)}</label><textarea id="rsNames" placeholder="শাহাব&#10;জাহিদ"></textarea></div>
        <div class="xrow"><div class="field"><label for="rsBatch">${tl(`Batch (optional)`,`ব্যাচ (ইচ্ছা হলে)`)}</label><input id="rsBatch" maxlength="40" placeholder="${tl(`e.g. HSC 2027`,`যেমন: HSC 2027`)}"></div>
          <button class="btn hot" id="rsAdd">${tl(`Add`,`যোগ করো`)}</button></div>
        <div class="msg" id="rsMsg" role="status"></div>
      </section>
      <section class="card xform"><div class="xhead"><h2>${tl(`List`,`তালিকা`)}</h2><button class="btn alt" id="rsCopy">${tl(`Copy all codes`,`সব কোড কপি করো`)}</button></div><div id="rsList"><div class="muted">${tl(`Loading…`,`লোড হচ্ছে…`)}</div></div></section>`;
      const say = (t, err) => { const m = document.getElementById('rsMsg'); m.textContent = t; m.classList.toggle('err', !!err); };
      let roster = [], pins = {}, reg = [];
      const draw = () => {
        const box = document.getElementById('rsList'); if(!box) return;
        const regName = Object.fromEntries(reg.map(s => [s.uid, s.name]));
        const linkedUids = new Set(roster.map(r => r.uid).filter(Boolean));
        box.innerHTML = roster.length ? `<div class="tablewrap" style="border:0"><table class="marks"><thead><tr><th>${tl(`Name`,`নাম`)}</th><th>${tl(`Code`,`কোড`)}</th><th>${tl(`Status`,`অবস্থা`)}</th><th></th></tr></thead><tbody>${roster.map(r => `
          <tr data-id="${esc(r.id)}"><td><b>${esc(r.name)}</b>${r.batch ? `<div class="msg">${esc(r.batch)}</div>` : ''}</td>
          <td><span class="pin">${esc(pins[r.id] || '——')}</span></td>
          <td>${r.uid ? `<span class="linkpill">✓ ${tl('linked','যুক্ত')}${regName[r.uid] ? ': ' + esc(regName[r.uid]) : ''}</span>` : `<span class="waitpill">${tl(`not linked`,`যুক্ত হয়নি`)}</span><div><select class="lnk" aria-label="${tl(`Link to an account`,`অ্যাকাউন্টে যুক্ত করো`)}"><option value="">${tl(`Link manually…`,`নিজে যুক্ত করো…`)}</option>${reg.filter(s => !linkedUids.has(s.uid)).map(s => `<option value="${esc(s.uid)}">${esc(s.name)}</option>`).join('')}</select></div>`}</td>
          <td style="white-space:nowrap">${r.uid ? '<button class="btn alt" data-unlink style="min-height:36px;padding:4px 10px">' + tl(`Unlink`,`যুক্তি বাতিল`) + '</button>' : ''} <button class="btn alt" data-del style="min-height:36px;padding:4px 10px" aria-label="' + tl(`Delete`,`মুছে ফেলো`) + '">✕</button></td></tr>`).join('')}</tbody></table></div>`
          : '<div class="muted">' + tl(`No one yet. Add names above.`,`এখনো কেউ নেই। উপরে নাম লিখে যোগ করো।`) + '</div>';
        box.querySelectorAll('tr[data-id]').forEach(tr => {
          const id = tr.dataset.id;
          const lnk = tr.querySelector('select.lnk'); if(lnk) lnk.onchange = async () => { if(!lnk.value) return; try{ await api.db.collection('roster').doc(id).update({uid: lnk.value}); refresh(); }catch(e){ say('' + tl(`Could not link.`,`যুক্ত করা যায়নি।`) + '', true); } };
          const ul = tr.querySelector('[data-unlink]'); if(ul) ul.onclick = async () => { try{ await api.db.collection('roster').doc(id).update({uid: null, claimPin: null}); refresh(); }catch(e){ say('' + tl(`Could not unlink.`,`বাতিল করা যায়নি।`) + '', true); } };
          const del = tr.querySelector('[data-del]'); del.onclick = async () => {
            if(!del.dataset.sure){ del.dataset.sure = '1'; del.textContent = tl('Sure?','নিশ্চিত?'); return; }
            try{ await api.db.collection('roster').doc(id).delete(); await api.db.collection('rosterPins').doc(id).delete(); refresh(); }catch(e){ say('' + tl(`Could not delete.`,`মুছতে পারিনি।`) + '', true); }
          };
        });
      };
      const refresh = async () => {
        try{ [roster, pins, reg] = await Promise.all([loadRoster(), loadPins(), (regStudents = null, loadRegistered())]); draw(); }
        catch(e){ const b = document.getElementById('rsList'); if(b) b.innerHTML = '<div class="msg err">' + tl(`Could not load. Check the internet and Firebase rules.`,`লোড করা যায়নি। ইন্টারনেট ও Firebase নিয়ম দেখো।`) + '</div>'; }
      };
      document.getElementById('rsAdd').onclick = async e => {
        const names = document.getElementById('rsNames').value.split(/\n+/).map(s => s.trim().replace(/\s+/g, ' ')).filter(Boolean).slice(0, 200);
        const batch = document.getElementById('rsBatch').value.trim().slice(0, 40);
        if(!names.length) return say('' + tl(`Write at least one name.`,`অন্তত একটি নাম লেখো।`) + '', true);
        const b = e.currentTarget; b.disabled = true; say('' + tl(`Adding…`,`যোগ হচ্ছে…`) + '');
        try{
          await addRosterNames(names, batch);
          document.getElementById('rsNames').value = ''; say(tl(`${bn(names.length)} added.`,`${bn(names.length)} জন যোগ হয়েছে।`)); await refresh();
        }catch(err){ say('' + tl(`Could not add. Turn on the internet and try again.`,`যোগ করা যায়নি। ইন্টারনেট চালু করে আবার চেষ্টা করো।`) + '', true); }
        b.disabled = false;
      };
      document.getElementById('rsCopy').onclick = async () => {
        const text = 'Kumar Math HSC অ্যাপ: https://kumarsriprofel-hue.github.io/kumar-math-hsc/#results\nGmail দিয়ে লগইন করে ' + tl(`Student portal`,`স্টুডেন্ট পোর্টাল`) + 'ে নিজের নাম বেছে কোড দাও।\n\n' +
          roster.filter(r => !r.uid).map(r => `${r.name}: ${pins[r.id] || ''}`).join('\n');
        try{ await navigator.clipboard.writeText(text); say('' + tl(`Copied. You can send it on WhatsApp.`,`কপি হয়েছে। WhatsApp-এ পাঠাতে পারো।`) + ''); }
        catch(e){ say('' + tl(`Could not copy. Please note the codes down.`,`কপি করা গেল না। কোডগুলো দেখে লিখে নাও।`) + '', true); }
      };
      refresh();
    };

    /* ---------- teacher: list of offline exams ---------- */
    VIEWS.examAdmin = async function(){
      if(!api.isTeacher()){ go('home'); return; }
      app.innerHTML = `
      <section style="display:flex;flex-direction:column;gap:6px">
        <div class="eyebrow">${tl(`Teachers only`,`শুধু শিক্ষকের জন্য`)}</div>
        <h1>${tl(`Offline exam marks`,`অফলাইন পরীক্ষার নম্বর`)}</h1>
        <div class="muted">${tl(`Enter marks from tests taken in class. Students instantly see their result, rank and tips.`,`ক্লাসে নেওয়া মডেল টেস্টের নম্বর এখানে দাও। শিক্ষার্থীরা সাথে সাথে নিজের ফলাফল, মেধাক্রম ও কৌশল দেখবে।`)}</div>
      </section>
      <div class="actions" style="justify-content:flex-start"><button class="btn hot" id="newExam">${tl(`Add new exam`,`নতুন পরীক্ষা যোগ করো`)}</button><button class="btn alt" id="toRoster2">${tl(`Student list & codes`,`শিক্ষার্থী তালিকা ও কোড`)}</button></div>
      <div id="exList" class="chlist"><section class="card empty"><div class="muted">${tl(`Loading…`,`লোড হচ্ছে…`)}</div></section></div>`;
      document.getElementById('newExam').onclick = () => go('examEdit', null);
      document.getElementById('toRoster2').onclick = () => go('roster');
      let exams;
      try{ exams = await loadExams(); }catch(e){ document.getElementById('exList').innerHTML = '<div class="msg err">' + tl(`Could not load the list. Check the internet and Firebase rules.`,`তালিকা আনা যায়নি। ইন্টারনেট ও Firebase নিয়ম দেখো।`) + '</div>'; return; }
      const box = document.getElementById('exList'); if(!box) return;
      box.innerHTML = exams.length ? exams.map(ex => { const rows = ranked(ex); return `<button class="st" data-id="${esc(ex.id)}">
          <div class="top"><b>${esc(ex.title || '')}</b><span class="msg">${esc(dateStr(ex.date))}</span></div>
          <div class="nums"><span><b>${bn(rows.length)}</b> ${tl(`students`,`জন`)}</span><span>${(ex.subjects || []).map(s => esc(SUBJ_NAME(s.key)) + ' ' + bn(s.total)).join(' · ')}</span><span>${tl(`−${fmt1(ex.neg || 0)} per wrong`,`ভুলে −${fmt1(ex.neg || 0)}`)}</span></div>
        </button>`; }).join('') : '<section class="card empty"><div class="muted">' + tl(`No exams yet. Tap "Add new exam".`,`এখনো কোনো পরীক্ষা নেই। "নতুন পরীক্ষা যোগ করো" চাপো।`) + '</div></section>';
      box.querySelectorAll('[data-id]').forEach(b => b.onclick = () => go('examEdit', b.dataset.id));
    };

    /* ---------- teacher: create / edit one exam ---------- */
    VIEWS.examEdit = async function(examId){
      if(!api.isTeacher()){ go('home'); return; }
      app.innerHTML = '<section class="card empty"><div class="muted">' + tl(`Loading…`,`লোড হচ্ছে…`) + '</div></section>';
      let exam = null, roster = [], reg = [];
      try{
        const [exs, rs, rg] = await Promise.all([loadExams(), loadRoster(), (regStudents = null, loadRegistered())]);
        roster = rs; reg = rg; exam = examId ? exs.find(e => e.id === examId) : null;
      }catch(e){ app.innerHTML = '<section class="card"><div class="msg err">' + tl(`Could not load. Turn on the internet and try again.`,`লোড করা যায়নি। ইন্টারনেট চালু করে আবার চেষ্টা করো।`) + '</div></section>'; return; }
      if(!cur || cur.view !== 'examEdit') return;
      const today = new Date(); const iso = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
      const st = exam ? JSON.parse(JSON.stringify(exam)) : {title: '', date: iso, neg: 0.25, subjects: [{key: 'phy', total: 20, ch: ''}, {key: 'chem', total: 20, ch: ''}], results: {}};
      let rows = Object.entries(st.results || {}).map(([rowId, r]) => Object.assign({rowId}, r));
      const rosterById = Object.fromEntries(roster.map(r => [r.id, r]));
      const rosterUids = new Set(roster.map(r => r.uid).filter(Boolean));
      const regOnly = reg.filter(s => !rosterUids.has(s.uid));   // app accounts not on the student list
      const chOpts = (subj, sel) => '<option value="">' + tl(`Chapter (optional)`,`অধ্যায় (ইচ্ছা হলে)`) + '</option>' + [1, 2].map(p =>
        SUBJECTS[subj].papers[p].map((_, i) => { const id = `${subj}-${p}-${i + 1}`; return `<option value="${id}" ${sel === id ? 'selected' : ''}>${chCode(id)} ${esc(chName(id))}</option>`; }).join('')).join('');
      const subjOn = k => st.subjects.find(s => s.key === k);

      app.innerHTML = `
      <section style="display:flex;flex-direction:column;gap:6px">
        <div class="eyebrow">${tl(`Teachers only`,`শুধু শিক্ষকের জন্য`)}</div>
        <h1>${exam ? tl('Edit exam','পরীক্ষা সম্পাদনা') : tl('New exam','নতুন পরীক্ষা')}</h1>
      </section>
      <section class="card xform">
        <div class="xrow">
          <div class="field" style="flex:2 1 260px"><label for="exTitle">${tl(`Exam name *`,`পরীক্ষার নাম *`)}</label><input id="exTitle" maxlength="120" placeholder="${tl(`e.g. Model Test 1 (Physics) & 6 (Chemistry)`,`যেমন: মডেল টেস্ট ১ (পদার্থ) ও ৬ (রসায়ন)`)}" value="${esc(st.title)}"></div>
          <div class="field"><label for="exDate">${tl(`Date`,`তারিখ`)}</label><input id="exDate" type="date" value="${esc(st.date || iso)}"></div>
          <div class="field"><label for="exNeg">${tl(`Minus per wrong`,`প্রতি ভুলে কাটা`)}</label><select id="exNeg">${[0, 0.25, 0.5, 1].map(v => `<option value="${v}" ${Number(st.neg) === v ? 'selected' : ''}>${v ? '−' + fmt1(v) : '' + tl(`No negative`,`নেগেটিভ নেই`) + ''}</option>`).join('')}</select></div>
        </div>
        ${['phy', 'chem'].map(k => { const s = subjOn(k); return `<div class="xrow">
          <label style="display:flex;gap:8px;align-items:center;min-height:44px;font-weight:600"><input type="checkbox" class="chk" id="on_${k}" ${s ? 'checked' : ''}> ${esc(SUBJ_NAME(k))}</label>
          <div class="field" style="flex:0 1 120px"><label for="tot_${k}">${tl(`Total questions`,`মোট প্রশ্ন/নম্বর`)}</label><input id="tot_${k}" type="number" min="1" max="200" inputmode="numeric" value="${s ? s.total : 20}"></div>
          <div class="field"><label for="ch_${k}">${tl(`Chapter`,`অধ্যায়`)}</label><select id="ch_${k}">${chOpts(k, s && s.ch)}</select></div>
        </div>`; }).join('')}
      </section>
      <section class="card xform">
        <div class="xhead"><h2>${tl(`Students' marks`,`শিক্ষার্থীদের নম্বর`)}</h2><span class="msg">${tl(`Enter right and wrong counts per subject; skipped and marks are calculated.`,`প্রতি বিষয়ে সঠিক ও ভুল সংখ্যা দাও; বাদ ও নম্বর নিজে হিসাব হবে।`)}</span></div>
        <div class="xrow">
          <div class="field"><label for="addOne">${tl(`Student`,`শিক্ষার্থী`)}</label><select id="addOne"></select></div>
          <button class="btn alt" id="addOneBtn">${tl(`Add`,`যোগ করো`)}</button>
          <button class="btn alt" id="addAllBtn">${tl(`Add everyone`,`সবাইকে যোগ করো`)}</button>
        </div>
        <div class="xrow">
          <div class="field"><label for="addName">${tl(`New name not on the list`,`তালিকায় নেই এমন নতুন নাম`)}</label><input id="addName" maxlength="80" placeholder="${tl(`Write a name (added to the list with a code)`,`নাম লেখো (তালিকায় যোগ হবে, কোডসহ)`)}"></div>
          <button class="btn alt" id="addNameBtn">${tl(`Add name`,`নাম যোগ করো`)}</button>
        </div>
        <div class="tablewrap" style="border:0"><table class="marks" id="marks"></table></div>
        <div class="msg" id="exMsg" role="status"></div>
        <div class="actions" style="justify-content:flex-start">
          <button class="btn hot" id="exSave">${tl(`Save & publish`,`সেভ ও প্রকাশ করো`)}</button>
          ${exam ? '<button class="btn danger" id="exDel">' + tl(`Delete exam`,`পরীক্ষা মুছে ফেলো`) + '</button>' : ''}
        </div>
      </section>`;

      const msg = (t, err) => { const m = document.getElementById('exMsg'); m.textContent = t; m.classList.toggle('err', !!err); };
      const activeSubs = () => ['phy', 'chem'].filter(k => document.getElementById('on_' + k).checked)
        .map(k => ({key: k, total: Math.max(1, Math.round(num(document.getElementById('tot_' + k).value)) || 20), ch: document.getElementById('ch_' + k).value || ''}));
      const used = () => ({rids: new Set(rows.map(r => r.rid).filter(Boolean)), uids: new Set(rows.map(r => r.uid).filter(Boolean))});
      const fillAdd = () => {
        const u = used();
        const opts = roster.filter(r => !u.rids.has(r.id)).map(r => `<option value="r:${esc(r.id)}">${esc(r.name)}${r.batch ? ' · ' + esc(r.batch) : ''}</option>`).join('') +
          regOnly.filter(s => !u.uids.has(s.uid)).map(s => `<option value="u:${esc(s.uid)}">${esc(s.name)}${tl(` (app)`,` (অ্যাপ)`)}</option>`).join('');
        document.getElementById('addOne').innerHTML = '<option value="">' + tl('Choose…','বেছে নাও…') + '</option>' + opts;
      };
      const addFrom = v => {
        if(v.startsWith('r:')){ const r = rosterById[v.slice(2)]; if(r) rows.push({rowId: newId(), rid: r.id, uid: r.uid || null, name: r.name, m: {}}); }
        else if(v.startsWith('u:')){ const s = reg.find(x => x.uid === v.slice(2)); if(s) rows.push({rowId: newId(), rid: null, uid: s.uid, name: s.name, m: {}}); }
      };
      const readTable = () => {
        document.querySelectorAll('#marks tr[data-row]').forEach(tr => {
          const r = rows.find(x => x.rowId === tr.dataset.row); if(!r) return;
          r.m = r.m || {};
          tr.querySelectorAll('input[data-k]').forEach(inp => {
            const k = inp.dataset.k, f = inp.dataset.f; r.m[k] = r.m[k] || {};
            const v = inp.value.trim(); r.m[k][f] = v === '' ? '' : num(v);
          });
        });
      };
      const draw = () => {
        const subs = activeSubs(), t = document.getElementById('marks');
        fillAdd();
        if(!rows.length){ t.innerHTML = '<tr><td class="msg">' + tl(`No one added yet. Add students above.`,`এখনো কেউ যোগ হয়নি। উপর থেকে শিক্ষার্থী যোগ করো।`) + '</td></tr>'; return; }
        t.innerHTML = `<thead><tr><th>নাম</th>${subs.map(s => `<th>${esc(SUBJ_NAME(s.key))}${tl(`: right / wrong`,`: সঠিক / ভুল`)}</th>`).join('')}<th>মোট</th><th></th></tr></thead><tbody>` +
          rows.map(r => `<tr data-row="${esc(r.rowId)}"><td><b>${esc(r.name)}</b><div class="${r.rid || r.uid ? 'linkpill' : 'waitpill'}">${r.rid ? tl('on list','তালিকায় আছে') : (r.uid ? tl('app account','অ্যাপ অ্যাকাউন্ট') : tl('new: added to the list when saved','নতুন: সেভ করলে তালিকায় যোগ হবে'))}</div></td>` +
            subs.map(s => { const m = (r.m || {})[s.key] || {};
              return `<td><input data-k="${s.key}" data-f="c" inputmode="numeric" placeholder="${tl(`right`,`সঠিক`)}" aria-label="${esc(r.name)} ${esc(SUBJ_NAME(s.key))} ${tl(`right`,`সঠিক`)}" value="${m.c ?? ''}"> <input data-k="${s.key}" data-f="w" inputmode="numeric" placeholder="${tl(`wrong`,`ভুল`)}" aria-label="${esc(r.name)} ${esc(SUBJ_NAME(s.key))} ${tl(`wrong`,`ভুল`)}" value="${m.w ?? ''}"><div class="calc" data-calc="${s.key}"></div></td>`; }).join('') +
            `<td class="calc" data-tot></td><td><button class="btn alt" data-rm="${esc(r.rowId)}" style="min-height:36px;padding:4px 10px" aria-label="${tl(`Remove`,`সরাও`)}">✕</button></td></tr>`).join('') + '</tbody>';
        t.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { readTable(); rows = rows.filter(x => x.rowId !== b.dataset.rm); draw(); });
        t.querySelectorAll('input').forEach(i => i.oninput = () => { readTable(); calc(); });
        calc();
      };
      const calc = () => {
        const subs = activeSubs(), neg = Number(document.getElementById('exNeg').value);
        document.querySelectorAll('#marks tr[data-row]').forEach(tr => {
          const r = rows.find(x => x.rowId === tr.dataset.row); if(!r) return;
          let tot = 0, any = false;
          subs.forEach(s => {
            const m = (r.m || {})[s.key] || {}, el = tr.querySelector(`[data-calc="${s.key}"]`);
            const c = m.c === '' || m.c === undefined ? null : m.c, w = m.w === '' || m.w === undefined ? 0 : m.w;
            if(c === null){ el.textContent = ''; return; }
            if(!(c >= 0 && w >= 0 && Number.isInteger(c) && Number.isInteger(w)) || c + w > s.total){ el.innerHTML = '<span class="bad">' + tl(`invalid`,`ভুল সংখ্যা`) + '</span>'; return; }
            const sc = c - neg * w; tot += sc; any = true;
            el.textContent = `${tl(`skipped ${bn(s.total - c - w)} · marks ${fmt(sc)}`,`বাদ ${bn(s.total - c - w)} · নম্বর ${fmt(sc)}`)}`;
          });
          tr.querySelector('[data-tot]').textContent = any ? fmt(tot) : '';
        });
      };
      document.getElementById('addOneBtn').onclick = () => { const v = document.getElementById('addOne').value; if(!v) return; readTable(); addFrom(v); draw(); };
      document.getElementById('addAllBtn').onclick = () => { readTable(); [...document.getElementById('addOne').options].map(o => o.value).filter(Boolean).forEach(addFrom); draw(); };
      document.getElementById('addNameBtn').onclick = () => { const el = document.getElementById('addName'); const n = el.value.trim().replace(/\s+/g, ' '); if(!n) return; readTable(); rows.push({rowId: newId(), rid: null, uid: null, name: n.slice(0, 80), m: {}}); el.value = ''; draw(); };
      ['phy', 'chem'].forEach(k => ['on_', 'tot_'].forEach(p => document.getElementById(p + k).onchange = () => { readTable(); draw(); }));
      document.getElementById('exNeg').onchange = calc;
      draw();

      document.getElementById('exSave').onclick = async e => {
        readTable();
        const title = document.getElementById('exTitle').value.trim();
        const date = document.getElementById('exDate').value || iso;
        const neg = Number(document.getElementById('exNeg').value);
        const subs = activeSubs();
        if(!title) return msg('' + tl(`Write the exam name.`,`পরীক্ষার নাম লেখো।`) + '', true);
        if(!subs.length) return msg('' + tl(`Choose at least one subject.`,`অন্তত একটি বিষয় বেছে নাও।`) + '', true);
        for(const r of rows){
          for(const s of subs){
            const x = (r.m || {})[s.key] || {};
            if(x.c === '' || x.c === undefined){ if(x.w !== '' && x.w !== undefined) return msg(tl(`${r.name}: enter the right count for ${SUBJ_NAME(s.key)}.`,`${r.name}: ${SUBJ_NAME(s.key)}-এ সঠিক সংখ্যা দাও।`), true); continue; }
            const c = x.c, w = x.w === '' || x.w === undefined ? 0 : x.w;
            if(!(Number.isInteger(c) && Number.isInteger(w) && c >= 0 && w >= 0) || c + w > s.total) return msg(tl(`${r.name}: in ${SUBJ_NAME(s.key)}, right + wrong is more than ${bn(s.total)} or invalid.`,`${r.name}: ${SUBJ_NAME(s.key)}-এ সঠিক + ভুল মোট প্রশ্নের (${bn(s.total)}) বেশি বা ভুল সংখ্যা।`), true);
          }
        }
        const b = e.currentTarget; b.disabled = true; msg('' + tl(`Saving…`,`সেভ হচ্ছে…`) + '');
        try{
          // New names join the student list (with a join code) first
          const fresh = rows.filter(r => !r.rid && !r.uid);
          if(fresh.length){ const ids = await addRosterNames(fresh.map(r => r.name), ''); fresh.forEach((r, i) => { r.rid = ids[i]; }); }
          const results = {};
          rows.forEach(r => {
            const m = {};
            subs.forEach(s => { const x = (r.m || {})[s.key] || {}; if(x.c === '' || x.c === undefined) return; m[s.key] = {c: x.c, w: x.w === '' || x.w === undefined ? 0 : x.w}; });
            results[r.rowId] = {name: r.name.slice(0, 80), rid: r.rid || null, uid: r.uid || null, m};
          });
          const doc = {title: title.slice(0, 120), date, neg, subjects: subs, results, updatedAt: api.TS()};
          const refx = exam ? api.db.collection('exams').doc(exam.id) : api.db.collection('exams').doc();
          if(!exam) doc.createdAt = api.TS();
          await api.timeout(refx.set(doc), 8000);
          msg('' + tl(`Saved. Students can see the results now.`,`সেভ হয়েছে। শিক্ষার্থীরা এখন ফলাফল দেখতে পাবে।`) + '');
          setTimeout(() => { stack.pop(); go('examAdmin', undefined, false); }, 700);
        }catch(err){ b.disabled = false; msg('' + tl(`Could not save. Check the internet and Firebase rules.`,`সেভ করা যায়নি। ইন্টারনেট ও Firebase নিয়ম দেখো।`) + '', true); }
      };
      const del = document.getElementById('exDel');
      if(del) del.onclick = async () => {
        if(!del.dataset.sure){ del.dataset.sure = '1'; del.textContent = '' + tl(`Sure? Tap again`,`নিশ্চিত? আবার চাপো`) + ''; return; }
        del.disabled = true;
        try{ await api.db.collection('exams').doc(exam.id).delete(); stack.pop(); go('examAdmin', undefined, false); }
        catch(err){ del.disabled = false; msg('' + tl(`Could not delete.`,`মুছতে পারিনি।`) + '', true); }
      };
    };
  }

  /* ---------- helpers ---------- */
  const newId = () => 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  async function addRosterNames(names, batch){
    const ids = [];
    for(const name of names){
      const ref = api.db.collection('roster').doc();
      await api.timeout(ref.set({name: name.slice(0, 80), batch: batch || '', uid: null, createdAt: api.TS()}), 8000);
      await api.timeout(api.db.collection('rosterPins').doc(ref.id).set({pin: newPin()}), 8000);
      ids.push(ref.id);
    }
    return ids;
  }

  /* ---------- teacher: exams of one student, inside the dashboard ---------- */
  async function studentSection(uid, box){
    if(!box) return;
    try{
      const [exams, roster] = await Promise.all([loadExams(), loadRoster()]);
      const rids = new Set(roster.filter(r => r.uid === uid).map(r => r.id));
      const mine = exams.map(ex => { const rows = ranked(ex); const r = rows.find(x => x.uid === uid || (x.rid && rids.has(x.rid))); return r ? {ex, r, n: rows.length} : null; }).filter(Boolean);
      box.innerHTML = `<section class="card" style="display:flex;flex-direction:column;gap:4px"><h3>${tl(`Offline tests`,`অফলাইন পরীক্ষা`)}</h3>` +
        (mine.length ? mine.map(m => `<div class="chrow" style="grid-template-columns:minmax(0,1fr) auto"><span>${esc(m.ex.title || '')} <span class="msg">${tl(`${esc(dateStr(m.ex.date))} · rank ${bn(m.r.rank)}/${bn(m.n)}`,`${esc(dateStr(m.ex.date))} · মেধা ${bn(m.r.rank)}/${bn(m.n)}`)}</span></span><span class="sc">${fmt(m.r.total)}/${bn(m.r.max)} ${gradeTag(m.r.grade)}</span></div>`).join('') : '<div class="muted">' + tl(`No results linked yet.`,`এখনো কোনো ফলাফল যুক্ত নেই।`) + '</div>') + '</section>';
    }catch(e){ box.innerHTML = ''; }
  }

  function dateStr(d){
    if(!d) return '';
    const p = String(d).split('-'); if(p.length !== 3) return String(d);
    return bn(Number(p[2])) + '/' + bn(Number(p[1])) + '/' + bn(p[0]);
  }

  window.KM_EXAMS = { install, homeCard, studentSection };
})();
