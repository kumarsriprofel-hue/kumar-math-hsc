/* Kumar Math: student list with join codes, offline exam results, student portal with graphs,
   batch-wise and subject-wise results, leaderboards, notices, class analytics and teacher tools.

   Firestore collections (see login-setup/firestore.rules; no rule changes needed for this file):
     roster/{rid}      {name, batch, uid|null, claimPin?}  read: signed-in · write: teacher · a student may set uid once with the right code
     rosterPins/{rid}  {pin}                               teacher only (the 6-digit join code)
     exams/{id}        exam:   {title, date, neg, batch?, hidden?, subjects[{key,total,ch}], results{rowId: {name, rid?, uid?, m{key:{c,w}}}}}
                       notice: {kind:'notice', title, body, batch?, pinned?, date}            read: signed-in · write: teacher
     progress/{uid}    {name, batch, tried, right, total, days, updatedAt}  read: signed-in · write: that student
   Uses globals from index.html (app, go, cur, stack, esc, bn, SUBJECTS, chName, chCode) and charts.js (KM_CHART). */
(function(){
  let api = null, regStudents = null, docsP = null, docsAt = 0;

  /* ---------- grading (HSC scale, as on the Knowledge Matrix result sheet) ---------- */
  const GRADES = [[80, 'A+', 5], [70, 'A', 4], [60, 'A-', 3.5], [50, 'B', 3], [40, 'C', 2], [33, 'D', 1], [0, 'F', 0]];
  const gradeOf = p => GRADES.find(g => p >= g[0]) || GRADES[GRADES.length - 1];
  const num = v => { const n = Number(String(v ?? '').replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d)).trim()); return Number.isFinite(n) ? n : NaN; };
  const fmt = n => bn((Math.round(n * 100) / 100).toString());
  const fmt1 = n => bn((Math.round(n * 100) / 100).toFixed(2).replace(/\.?0+$/, ''));
  // Subjects an offline exam can have. phy and chem also have chapters (lecture sheets).
  const SUBJS = [['phy', 'Physics', 'পদার্থবিজ্ঞান'], ['chem', 'Chemistry', 'রসায়ন'], ['hmath', 'Higher Math', 'উচ্চতর গণিত'], ['gmath', 'General Math', 'সাধারণ গণিত'],
    ['bio', 'Biology', 'জীববিজ্ঞান'], ['ict', 'ICT', 'আইসিটি'], ['eng', 'English', 'ইংরেজি'], ['bangla', 'Bangla', 'বাংলা'], ['gk', 'General Knowledge', 'সাধারণ জ্ঞান']];
  const SUBJ_NAME = k => { if(typeof SUBJECTS !== 'undefined' && SUBJECTS[k]) return SUBJECTS[k].name; const s = SUBJS.find(x => x[0] === k); return s ? tl(s[1], s[2]) : k; };
  const hasChapters = k => typeof SUBJECTS !== 'undefined' && !!SUBJECTS[k];
  const gradeTag = g => `<span class="pill ${g[1] === 'F' ? 'weak' : (g[2] >= 4 ? 'good' : '')}">${esc(g[1])}</span>`;
  const medal = r => r <= 3 ? ['', ' 🥇', ' 🥈', ' 🥉'][r] : '';
  const me = () => api.user() && api.user().uid;
  const isT = () => !!(api && api.isTeacher());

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
  function rerank(rows){
    rows.sort((a, b) => b.total - a.total);
    rows.forEach((r, i) => { r.rank = (i > 0 && Math.abs(rows[i - 1].total - r.total) < 1e-9) ? rows[i - 1].rank : i + 1; });
    return rows;
  }
  function ranked(exam){
    return rerank(Object.entries(exam.results || {}).map(([rowId, r]) => Object.assign({rowId}, r, scoreRow(exam, r))).filter(r => r.took));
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
      const lo = sorted[0], hi = sorted[sorted.length - 1], gap = r.per[hi.key].pct - r.per[lo.key].pct;
      if(gap >= 15) tips.push(tl(`${SUBJ_NAME(lo.key)} is well behind ${SUBJ_NAME(hi.key)}. Next week, give ${SUBJ_NAME(lo.key)} an extra 30 minutes a day.`, `${SUBJ_NAME(lo.key)}-তে ${SUBJ_NAME(hi.key)}-এর চেয়ে অনেক কম। আগামী সপ্তাহে ${SUBJ_NAME(lo.key)}-তে প্রতিদিন অতিরিক্ত ৩০ মিনিট দাও।`));
    }
    took.forEach(s => { if(r.per[s.key].pct < 33) tips.push(tl(`${SUBJ_NAME(s.key)} is below the pass mark (33%). Re-read the lecture sheet and practise.`, `${SUBJ_NAME(s.key)}-তে পাস নম্বরের (৩৩%) নিচে। অধ্যায়ের লেকচার শিট আবার পড়ে অনুশীলন করো।`)); });
    if(!tips.length) tips.push(tl(`Excellent! Keep it up and start preparing the next chapter.`, `চমৎকার! এই ধারা বজায় রাখো এবং পরের অধ্যায়ের প্রস্তুতি শুরু করো।`));
    return tips;
  }

  /* ---------- data ---------- */
  async function getAll(col, order){
    let q = api.db.collection(col); if(order) q = q.orderBy(order[0], order[1]); q = q.limit(1000);
    const snap = await api.timeout(q.get(), 10000);
    if(!snap) throw new Error('timeout');
    return snap.docs.map(d => Object.assign({id: d.id}, d.data()));
  }
  // exams and notices share the "exams" collection; one read serves both for a few seconds
  function loadDocs(){
    if(docsP && Date.now() - docsAt < 15000) return docsP;
    docsAt = Date.now(); docsP = getAll('exams', ['date', 'desc']); docsP.catch(() => { docsP = null; });
    return docsP;
  }
  const changed = () => { docsP = null; };
  const loadExams = async () => (await loadDocs()).filter(d => !d.kind && (isT() || !d.hidden));
  const loadNotices = async () => (await loadDocs()).filter(d => d.kind === 'notice')
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.date || '').localeCompare(String(a.date || '')));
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
  const isoToday = () => { const t = new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };

  // One identity per student across exams: roster entry if there is one, else the app account, else the typed name.
  function identity(row, ridByUid){
    if(row.rid) return 'r:' + row.rid;
    if(row.uid) return ridByUid[row.uid] ? 'r:' + ridByUid[row.uid] : 'u:' + row.uid;
    return 'n:' + String(row.name || '').trim().toLowerCase();
  }
  function isMine(row, myRids){ return (row.uid && row.uid === me()) || (row.rid && myRids.has(row.rid)); }

  // Everything the analytics need, computed once per screen.
  function makeCtx(exams, roster, progress){
    exams = exams.slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));   // newest first
    const rosterById = Object.fromEntries(roster.map(r => [r.id, r]));
    const ridByUid = {}; roster.forEach(r => { if(r.uid) ridByUid[r.uid] = r.id; });
    const progById = Object.fromEntries(progress.map(p => [p.id, p]));
    const batchOf = row => {
      const rid = row.rid || (row.uid && ridByUid[row.uid]);
      if(rid && rosterById[rid] && rosterById[rid].batch) return rosterById[rid].batch;
      if(row.uid && progById[row.uid] && progById[row.uid].batch) return progById[row.uid].batch;
      return '';
    };
    const R = new Map(exams.map(e => [e.id, ranked(e).map(r => Object.assign(r, {batch: batchOf(r)}))]));
    const batches = [...new Set([...roster.map(r => r.batch), ...progress.map(p => p.batch), ...exams.map(e => e.batch)].map(b => String(b || '').trim()).filter(Boolean))].sort();
    const chrono = exams.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const myRids = new Set(roster.filter(r => r.uid && r.uid === me()).map(r => r.id));
    const myBatch = (() => { for(const rid of myRids){ if(rosterById[rid].batch) return rosterById[rid].batch; } const p = api.profile && api.profile(); return (p && p.batch) || ''; })();
    const subjKeys = [...new Set(exams.flatMap(e => (e.subjects || []).map(s => s.key)))];
    return {exams, chrono, roster, progress, rosterById, ridByUid, progById, batchOf, R, batches, myRids, myBatch, subjKeys};
  }
  // Rows of one exam, optionally only one batch (ranked again inside that batch)
  function rowsOf(c, ex, batch){
    const all = c.R.get(ex.id) || [];
    if(!batch) return all;
    return rerank(all.filter(r => r.batch === batch).map(r => Object.assign({}, r)));
  }
  function everyone(c, batch){
    const P = {};
    const person = k => P[k] || (P[k] = {key: k, name: '', batch: '', uids: new Set(), rids: new Set(), n: 0, pctSum: 0, best: 0, golds: 0, prac: null, subj: {}, byExam: {}});
    c.roster.forEach(r => { const p = person('r:' + r.id); p.name = r.name; p.batch = r.batch || ''; p.rids.add(r.id); if(r.uid) p.uids.add(r.uid); });
    c.exams.forEach(ex => (c.R.get(ex.id) || []).forEach(r => {
      const p = person(identity(r, c.ridByUid));
      if(!p.name) p.name = r.name || ''; if(!p.batch) p.batch = r.batch || '';
      if(r.uid) p.uids.add(r.uid); if(r.rid) p.rids.add(r.rid);
      p.n++; p.pctSum += r.pct; p.best = Math.max(p.best, r.pct); if(r.rank === 1) p.golds++;
      p.byExam[ex.id] = r.pct;
      (ex.subjects || []).forEach(s => { const q = r.per[s.key]; if(!q) return; const a = p.subj[s.key] || (p.subj[s.key] = {sum: 0, n: 0}); a.sum += q.pct; a.n++; });
    }));
    c.progress.forEach(g => {
      const p = person(c.ridByUid[g.id] ? 'r:' + c.ridByUid[g.id] : 'u:' + g.id);
      if(!p.name) p.name = g.name || ''; if(!p.batch) p.batch = g.batch || ''; p.uids.add(g.id);
      p.prac = {tried: g.tried || 0, right: g.right || 0, total: g.total || 0, days: g.days || 0, at: g.updatedAt};
    });
    return Object.values(P).filter(p => p.name && (!batch || p.batch === batch)).map(p => Object.assign(p, {avg: p.n ? p.pctSum / p.n : null}));
  }
  const avgOf = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
  const shortDate = d => { const p = String(d || '').split('-'); return p.length === 3 ? bn(+p[2]) + '/' + bn(+p[1]) : String(d || ''); };
  const examIn = (ex, batch) => !batch || !ex.batch || ex.batch === batch;

  /* ---------- charts ---------- */
  const CH = () => window.KM_CHART;
  function trendChart(c, batch){
    if(!CH()) return '';
    const ex = c.chrono.filter(e => examIn(e, batch) && rowsOf(c, e, batch).length);
    if(!ex.length) return '';
    const series = [{name: batch ? tl(`${batch} average`, `${batch} গড়`) : tl('Class average', 'ক্লাসের গড়'), color: 'var(--s1)', values: ex.map(e => avgOf(rowsOf(c, e, batch).map(r => r.pct)))}];
    series.push({name: tl('Highest', 'সর্বোচ্চ'), color: 'var(--s2)', values: ex.map(e => Math.max(...rowsOf(c, e, batch).map(r => r.pct)))});
    return CH().line({title: tl('Average and highest score in each test', 'প্রতিটি পরীক্ষার গড় ও সর্বোচ্চ নম্বর'), labels: ex.map(e => ({short: shortDate(e.date), full: e.title || ''})), series});
  }
  function batchChart(c){
    if(!CH() || c.batches.length < 1) return '';
    const items = c.batches.map(b => {
      const rows = c.exams.flatMap(e => (c.R.get(e.id) || []).filter(r => r.batch === b));
      const people = new Set(rows.map(r => identity(r, c.ridByUid)));
      return rows.length ? {label: b, value: avgOf(rows.map(r => r.pct)), sub: tl(`${bn(people.size)} students`, `${bn(people.size)} জন`)} : null;
    }).filter(Boolean).sort((a, b) => b.value - a.value);
    return items.length ? CH().bars({title: tl('Batch-wise average', 'ব্যাচ অনুযায়ী গড়'), note: tl('all tests', 'সব পরীক্ষা'), items, max: 100}) : '';
  }
  function subjectChart(c, batch, mineOnly){
    if(!CH()) return '';
    const items = c.subjKeys.map(k => {
      const cls = [], mine = [];
      c.exams.filter(e => examIn(e, batch)).forEach(e => rowsOf(c, e, batch).forEach(r => { const q = r.per[k]; if(!q) return; cls.push(q.pct); if(mineOnly && isMine(r, c.myRids)) mine.push(q.pct); }));
      if(mineOnly) return mine.length ? {label: SUBJ_NAME(k), value: avgOf(mine), sub: tl(`class ${fmt1(avgOf(cls))}%`, `ক্লাস ${fmt1(avgOf(cls))}%`)} : null;
      return cls.length ? {label: SUBJ_NAME(k), value: avgOf(cls)} : null;
    }).filter(Boolean);
    return items.length ? CH().bars({title: mineOnly ? tl('My average in each subject', 'প্রতি বিষয়ে আমার গড়') : tl('Subject-wise average', 'বিষয় অনুযায়ী গড়'), items, max: 100, color: 'var(--s3)'}) : '';
  }
  function gradeChart(rows, title){
    if(!CH() || !rows.length) return '';
    const items = GRADES.map(g => ({label: g[1], value: rows.filter(r => r.grade[1] === g[1]).length})).map(i => Object.assign(i, {text: bn(i.value), tip: `${i.label}: ${bn(i.value)} ${tl('students', 'জন')}`}));
    return CH().bars({title, items, unit: ''});
  }

  /* ---------- CSV download (opens in Excel / Google Sheets, Bangla safe) ---------- */
  function csv(name, rows){
    const s = rows.map(r => r.map(v => { v = String(v ?? ''); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + s], {type: 'text/csv;charset=utf-8'}));
    a.download = String(name).replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80) + '.csv';
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  const plain = n => String(Math.round(n * 100) / 100);

  /* ---------- styles ---------- */
  const css = document.createElement('style');
  css.textContent = `
  .xcard{display:flex;flex-direction:column;gap:12px}
  .xhead{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap}
  .xhead h3,.xhead h2{margin:0}
  .xsub{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px}
  .xsub > div{background:var(--surface-2);border:1px solid var(--line);border-radius:14px;padding:10px 12px;display:flex;flex-direction:column;gap:2px}
  .xsub b{font-size:20px;color:var(--navy);font-variant-numeric:tabular-nums}
  .xbig{font-size:30px;font-weight:800;color:var(--navy);font-variant-numeric:tabular-nums}
  .lb{width:100%;border-collapse:collapse;font-size:14px;min-width:520px}
  .lb th{background:var(--surface-2);color:var(--navy);text-align:left;padding:9px 10px;font-weight:800;border-bottom:1px solid var(--line)}
  .lb td{border-bottom:1px solid var(--line);padding:8px 10px;vertical-align:middle;font-variant-numeric:tabular-nums}
  .lb tr.me td{background:var(--brand-soft);font-weight:700}
  .lb td.rk{font-weight:800;color:var(--accent);width:52px;white-space:nowrap}
  .lb .bar{display:block;height:6px;border-radius:99px;background:var(--soft);margin-top:3px;min-width:60px}
  .lb .bar i{display:block;height:100%;border-radius:99px;background:var(--s1)}
  .tips{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:4px}
  .xform{display:flex;flex-direction:column;gap:12px}
  .xrow{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end}
  .xrow .field{flex:1 1 160px}
  .xrow .field{min-width:0}
  .xrow .field select,.xfilters select{width:100%}
  .xrow.off .field{display:none}
  .xrow select,.xform select,.xfilters select{font:inherit;border:1.5px solid var(--line);border-radius:12px;padding:8px 12px;min-height:44px;background:var(--surface);color:var(--ink);max-width:100%}
  .marks{width:100%;border-collapse:collapse;font-size:14px}
  .marks th{text-align:left;padding:6px;color:var(--muted);font-weight:700;font-size:13px}
  .marks td{padding:6px;border-top:1px solid var(--line);vertical-align:middle}
  .marks input{font:inherit;width:64px;border:1.5px solid var(--line);border-radius:10px;padding:6px 8px;min-height:40px;background:var(--surface);color:var(--ink)}
  .marks input.wide{width:100%;min-width:120px}
  .marks .calc{font-size:13px;color:var(--muted);white-space:nowrap}
  .marks .bad{color:var(--bad);font-weight:700}
  .pin{font-weight:800;font-size:18px;letter-spacing:.12em;color:var(--navy)}
  .linkpill{font-size:12px;color:var(--good);font-weight:700}
  .waitpill{font-size:12px;color:var(--accent);font-weight:700}
  .xfilters{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end}
  .xfilters .field{flex:1 1 150px}
  .xgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px}
  .podium{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;align-items:end}
  .podium > div{display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center;padding:14px 8px;border-radius:18px;background:var(--surface);border:1px solid var(--line);box-shadow:var(--shadow-sm);min-width:0}
  .podium .p1{order:2;padding-top:22px;background:linear-gradient(180deg,color-mix(in srgb,#F59E0B 18%,var(--surface)),var(--surface))}
  .podium .p2{order:1}.podium .p3{order:3}
  .podium .md{font-size:30px;line-height:1}
  .podium b{color:var(--navy);font-size:14px;overflow-wrap:anywhere}
  .podium .sc{font-weight:800;color:var(--ink)}
  .notice{display:flex;gap:12px;align-items:flex-start;border-radius:18px;padding:14px 16px;background:linear-gradient(135deg,color-mix(in srgb,#F59E0B 14%,var(--surface)),var(--surface));border:1px solid color-mix(in srgb,#F59E0B 35%,var(--line))}
  .notice .ni{font-size:22px;line-height:1.2}
  .notice b{color:var(--navy);display:block}
  .notice p{margin:2px 0 0;white-space:pre-line;font-size:14.5px}
  .notice small{color:var(--muted)}
  .attn{display:flex;flex-direction:column;gap:8px}
  .attn > div{display:flex;justify-content:space-between;gap:10px;align-items:center;padding:9px 12px;border-radius:12px;background:var(--surface-2);border:1px solid var(--line);font-size:14px}
  .attn b{color:var(--navy)}
  .tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px}
  .tile{display:flex;flex-direction:column;gap:8px;align-items:flex-start;text-align:left;border:1px solid color-mix(in srgb,var(--line) 70%,transparent);background:var(--surface);border-radius:18px;padding:14px;min-height:96px;box-shadow:var(--shadow-sm);color:var(--ink);font-weight:700}
  .tile:hover{transform:translateY(-2px);box-shadow:var(--shadow);border-color:var(--brand)}
  .tile span{width:42px;height:42px;border-radius:14px;display:grid;place-items:center;font-size:21px;background:var(--brand-soft)}
  .tile small{color:var(--muted);font-weight:600;font-size:12px}
  .rs-tools{display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end}`;
  document.head.appendChild(css);

  /* ---------- notices ---------- */
  function noticeHTML(n){
    return `<div class="notice"><span class="ni">${n.pinned ? '📌' : '📢'}</span><div style="min-width:0"><b>${esc(n.title || '')}</b>${n.body ? `<p>${esc(n.body)}</p>` : ''}<small>${esc(dateStr(n.date))}${n.batch ? ' · ' + esc(n.batch) : ''}</small></div></div>`;
  }
  const noticeFor = (n, batch) => !n.batch || !batch || n.batch === batch || isT();

  /* ---------- home card ---------- */
  function homeCard(after){
    const box = document.createElement('section');
    box.className = 'card hello';
    box.innerHTML = `<div id="homeNotice" style="display:flex;flex-direction:column;gap:8px"></div>
      <b>${tl(`Results, merit lists and class progress`,`ফলাফল, মেধাতালিকা ও সবার অগ্রগতি`)}</b>
      <div class="actions" style="justify-content:flex-start">
        <button class="btn hot" id="toRes">📊 ${tl(`Student portal`,`স্টুডেন্ট পোর্টাল`)}</button>
        ${isT() ? `<button class="btn" id="toDashH">🧑‍🏫 ${tl(`Teacher dashboard`,`শিক্ষক ড্যাশবোর্ড`)}</button>` : ''}
      </div>`;
    after.after(box);
    document.getElementById('toRes').onclick = () => go('results');
    const t = document.getElementById('toDashH'); if(t) t.onclick = () => go('teacher');
    loadNotices().then(list => {
      const el = document.getElementById('homeNotice'); if(!el) return;
      const p = api.profile && api.profile(), b = (p && p.batch) || '';
      el.innerHTML = list.filter(n => noticeFor(n, b)).slice(0, 2).map(noticeHTML).join('');
    }).catch(() => {});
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
      if(!rid) return say(tl(`Choose your name.`,`তোমার নাম বেছে নাও।`), true);
      if(!/^\d{6}$/.test(pin)) return say(tl(`Enter the 6-digit code.`,`৬ অঙ্কের কোডটি দাও।`), true);
      b.disabled = true; say(tl(`Linking…`,`যুক্ত হচ্ছে…`));
      try{
        await api.timeout(api.db.collection('roster').doc(rid).update({uid: me(), claimPin: pin}), 8000);
        say(tl(`Linked!`,`যুক্ত হয়েছে!`)); setTimeout(after, 500);
      }catch(e){ b.disabled = false; say(tl(`The code did not match, or someone already linked this name. Ask your teacher.`,`কোড মেলেনি, অথবা নামটি আগেই অন্য কেউ যুক্ত করেছে। শিক্ষককে জিজ্ঞেস করো।`), true); }
    };
  }

  /* ---------- student portal pieces ---------- */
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
      <div class="xhead"><div><h3>${esc(exam.title || '')}</h3><div class="msg">${esc(dateStr(exam.date))}${exam.batch ? ' · ' + esc(exam.batch) : ''} · ${tl(`−${fmt1(exam.neg || 0)} per wrong`,`ভুলে −${fmt1(exam.neg || 0)}`)}</div></div>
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
      <thead><tr><th>${tl(`Rank`,`মেধা`)}</th><th>${tl(`Name`,`নাম`)}</th><th>${tl(`Batch`,`ব্যাচ`)}</th>${subs.map(s => `<th>${esc(SUBJ_NAME(s.key))}</th>`).join('')}<th>${tl(`Total`,`মোট`)}</th><th>${tl(`Grade`,`গ্রেড`)}</th></tr></thead>
      <tbody>${rows.map(r => `<tr class="${isMine(r, myRids) ? 'me' : ''}"><td class="rk">${bn(r.rank)}${medal(r.rank)}</td>
        <td>${esc(r.name || '')}</td><td class="msg">${esc(r.batch || '—')}</td>${subs.map(s => `<td>${r.per[s.key] ? fmt(r.per[s.key].score) : '—'}</td>`).join('')}
        <td><b>${fmt(r.total)}</b>/${bn(r.max)}</td><td>${gradeTag(r.grade)}</td></tr>`).join('')}</tbody>
    </table></div>`;
  }
  function meritCSV(exam, rows){
    const subs = exam.subjects || [];
    csv(`${exam.title || 'exam'} ${exam.date || ''}`, [['Rank', 'Name', 'Batch', ...subs.flatMap(s => [SUBJ_NAME(s.key) + ' right', SUBJ_NAME(s.key) + ' wrong', SUBJ_NAME(s.key) + ' marks']), 'Total', 'Out of', 'Percent', 'Grade']]
      .concat(rows.map(r => [r.rank, r.name, r.batch, ...subs.flatMap(s => r.per[s.key] ? [r.per[s.key].c, r.per[s.key].w, plain(r.per[s.key].score)] : ['', '', '']), plain(r.total), r.max, plain(r.pct), r.grade[1]])));
  }
  function podium(list, val){
    const top = list.slice(0, 3); if(top.length < 2) return '';
    return `<div class="podium">${top.map((p, i) => `<div class="p${i + 1}"><span class="md">${['🥇', '🥈', '🥉'][i]}</span><b>${esc(p.name)}</b><span class="msg">${esc(p.batch || '')}</span><span class="sc">${fmt1(val(p))}%</span></div>`).join('')}</div>`;
  }
  const filterSel = (id, label, opts, val) => `<div class="field"><label for="${id}">${label}</label><select id="${id}">${opts.map(([v, t]) => `<option value="${esc(v)}" ${v === val ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>`;

  function install(a){
    api = a;

    /* ---------- student portal ---------- */
    VIEWS.results = async function(arg){
      const A = Object.assign({tab: 'mine', batch: '', subj: ''}, arg || {});
      const tab = A.tab;
      const T = [['mine', '🎯 ' + tl('My results', 'আমার ফলাফল')], ['stats', '📈 ' + tl('Class graphs', 'ক্লাসের গ্রাফ')], ['overall', '🏆 ' + tl('Leaderboard', 'লিডারবোর্ড')],
        ['exam', '📋 ' + tl('Merit lists', 'মেধাতালিকা')], ['all', '👥 ' + tl(`Everyone's progress`, 'সবার অগ্রগতি')]];
      app.innerHTML = `
      <section class="page-hero" style="--c:#4F46E5"><span class="pic">📊</span><div style="min-width:0">
        <div class="eyebrow">${tl(`Student portal`,`স্টুডেন্ট পোর্টাল`)}</div>
        <h1>${tl(`Results, graphs and leaderboard`,`ফলাফল, গ্রাফ ও লিডারবোর্ড`)}</h1></div></section>
      <div id="resNotices" style="display:flex;flex-direction:column;gap:8px"></div>
      <div class="tabs" role="group" aria-label="${tl(`Portal sections`,`পোর্টালের অংশ`)}">${T.map(([k, t]) => `<button class="tab" data-t="${k}" aria-pressed="${tab === k}">${t}</button>`).join('')}</div>
      <div id="resFilters"></div>
      <div id="resBox" style="display:flex;flex-direction:column;gap:16px"><section class="card empty"><div class="muted">${tl(`Loading…`,`লোড হচ্ছে…`)}</div></section></div>`;
      app.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { cur.arg = Object.assign({}, A, {tab: b.dataset.t}); VIEWS.results(cur.arg); });
      let c, notices;
      try{ const [exams, roster, progress, ns] = await Promise.all([loadExams(), loadRoster(), loadProgress(), loadNotices().catch(() => [])]); c = makeCtx(exams, roster, progress); notices = ns; }
      catch(e){ const b = document.getElementById('resBox'); if(b) b.innerHTML = '<section class="card"><div class="msg err">' + tl(`Could not load data. Turn on the internet and open again.`,`তথ্য আনা যায়নি। ইন্টারনেট সংযোগ চালু করে আবার খোলো।`) + '</div></section>'; return; }
      const box = document.getElementById('resBox'); if(!box || !cur || cur.view !== 'results') return;
      const nb = document.getElementById('resNotices'); nb.innerHTML = notices.filter(n => noticeFor(n, c.myBatch)).slice(0, 3).map(noticeHTML).join('');
      const again = () => VIEWS.results(A);
      const redo = patch => { cur.arg = Object.assign({}, A, patch); VIEWS.results(cur.arg); };
      // filters (batch for most tabs, subject for the leaderboard)
      if(tab !== 'mine'){
        const bOpts = [['', tl('All batches', 'সব ব্যাচ')]].concat(c.batches.map(b => [b, b]));
        const sOpts = [['', tl('All subjects (overall)', 'সব বিষয় (সামগ্রিক)')]].concat(c.subjKeys.map(k => [k, SUBJ_NAME(k)]));
        document.getElementById('resFilters').innerHTML = `<div class="xfilters">${c.batches.length ? filterSel('fBatch', tl('Batch', 'ব্যাচ'), bOpts, A.batch) : ''}${tab === 'overall' && c.subjKeys.length > 1 ? filterSel('fSubj', tl('Subject', 'বিষয়'), sOpts, A.subj) : ''}</div>`;
        const fb = document.getElementById('fBatch'); if(fb) fb.onchange = () => redo({batch: fb.value});
        const fs = document.getElementById('fSubj'); if(fs) fs.onchange = () => redo({subj: fs.value});
      }
      const B = A.batch && c.batches.includes(A.batch) ? A.batch : '';
      const noRes = '<section class="card empty"><div class="muted">' + tl(`No exam results published yet.`,`এখনো কোনো পরীক্ষার ফলাফল প্রকাশ হয়নি।`) + '</div></section>';

      if(tab === 'mine'){
        const mine = c.exams.map(ex => { const rows = c.R.get(ex.id) || []; const r = rows.find(x => isMine(x, c.myRids)); return r ? {ex, r, n: rows.length} : null; }).filter(Boolean);
        const claim = c.myRids.size ? '' : claimFormHTML(c.roster);
        if(!mine.length){
          box.innerHTML = claim + `<section class="card empty"><div class="muted">${tl(`No exam results under your name yet.`,`তোমার নামে এখনো কোনো পরীক্ষার ফলাফল নেই।`)}${claim ? '' : tl(` Ask your teacher to add you to the student list.`,` শিক্ষককে বলো তোমাকে শিক্ষার্থী তালিকায় যোগ করতে।`)}</div></section>`;
          wireClaim(again); return;
        }
        const avg = avgOf(mine.map(m => m.r.pct));
        const best = mine.reduce((b, m) => Math.min(b, m.r.rank), 99);
        const trend = mine.length >= 2 ? mine[0].r.pct - mine[1].r.pct : null;
        const chrono = mine.slice().reverse();
        const myLine = CH() ? CH().line({title: tl('My score in every test', 'প্রতিটি পরীক্ষায় আমার নম্বর'), labels: chrono.map(m => ({short: shortDate(m.ex.date), full: m.ex.title || ''})),
          series: [{name: tl('Me', 'আমি'), color: 'var(--s1)', values: chrono.map(m => m.r.pct)}, {name: tl('Class average', 'ক্লাসের গড়'), color: 'var(--s2)', values: chrono.map(m => avgOf((c.R.get(m.ex.id) || []).map(r => r.pct)))}]}) : '';
        box.innerHTML = claim + `<section class="card stats">
            <div class="stat"><b>${bn(mine.length)}</b><span>${tl(`tests taken`,`পরীক্ষা দিয়েছ`)}</span></div>
            <div class="stat"><b>${fmt1(avg)}%</b><span>${tl(`average`,`গড় নম্বর`)}</span></div>
            <div class="stat"><b>${gradeTag(gradeOf(avg))}</b><span>${tl(`average grade`,`গড় গ্রেড`)}</span></div>
            <div class="stat"><b>${bn(best)}</b><span>${tl(`best rank`,`সেরা মেধাক্রম`)}</span></div>
            ${trend === null ? '' : `<div class="stat"><b style="color:${trend >= 0 ? 'var(--good)' : 'var(--bad)'}">${trend >= 0 ? '▲' : '▼'} ${fmt1(Math.abs(trend))}%</b><span>${tl(`vs previous test`,`আগের পরীক্ষার তুলনায়`)}</span></div>`}
          </section>
          <div class="xgrid">${myLine ? `<section class="card">${myLine}</section>` : ''}${subjectChart(c, '', true) ? `<section class="card">${subjectChart(c, '', true)}</section>` : ''}</div>` + mine.map(m => resultCard(m.ex, m.r, m.n)).join('');
        wireClaim(again);
        box.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => go('chapter', {id: b.dataset.ch, tab: 'lecture'}));
      } else if(tab === 'stats'){
        const rowsAll = c.exams.filter(e => examIn(e, B)).flatMap(e => rowsOf(c, e, B));
        if(!rowsAll.length){ box.innerHTML = noRes; return; }
        const people = new Set(rowsAll.map(r => identity(r, c.ridByUid)));
        const latest = c.exams.find(e => examIn(e, B) && rowsOf(c, e, B).length);
        box.innerHTML = `<section class="card stats">
            <div class="stat"><b>${bn(c.exams.filter(e => examIn(e, B) && rowsOf(c, e, B).length).length)}</b><span>${tl('tests', 'পরীক্ষা')}</span></div>
            <div class="stat"><b>${bn(people.size)}</b><span>${tl('students with results', 'ফলাফলসহ শিক্ষার্থী')}</span></div>
            <div class="stat"><b>${fmt1(avgOf(rowsAll.map(r => r.pct)))}%</b><span>${tl('average score', 'গড় নম্বর')}</span></div>
            <div class="stat"><b>${fmt1(rowsAll.filter(r => r.pct >= 33).length / rowsAll.length * 100)}%</b><span>${tl('pass rate (33%+)', 'পাসের হার (৩৩%+)')}</span></div>
          </section>
          <div class="xgrid">
            <section class="card">${trendChart(c, B)}</section>
            ${!B && batchChart(c) ? `<section class="card">${batchChart(c)}</section>` : ''}
            ${subjectChart(c, B) ? `<section class="card">${subjectChart(c, B)}</section>` : ''}
            ${latest ? `<section class="card">${gradeChart(rowsOf(c, latest, B), tl(`Grades in the latest test: ${latest.title || ''}`, `সর্বশেষ পরীক্ষার গ্রেড: ${latest.title || ''}`))}</section>` : ''}
          </div>`;
      } else if(tab === 'exam'){
        const list = c.exams.filter(e => examIn(e, B)).map(ex => ({ex, rows: rowsOf(c, ex, B)})).filter(x => x.rows.length);
        box.innerHTML = list.map(({ex, rows}, i) => {
          const avg = avgOf(rows.map(r => r.total));
          return `<section class="card xcard"><div class="xhead"><div><h3>${esc(ex.title || '')}${ex.hidden ? ` <span class="pill weak">${tl('draft', 'খসড়া')}</span>` : ''}</h3><div class="msg">${esc(dateStr(ex.date))}${ex.batch ? ' · ' + esc(ex.batch) : ''} · ${tl(`${bn(rows.length)} students · average ${fmt1(avg)}/${bn(rows[0].max)} · highest ${fmt(rows[0].total)}`,`${bn(rows.length)} জন · গড় ${fmt1(avg)}/${bn(rows[0].max)} · সর্বোচ্চ ${fmt(rows[0].total)}`)}</div></div>
            ${isT() ? `<button class="btn alt" data-csv="${i}">⬇ CSV</button>` : ''}</div>
            ${meritTable(ex, rows, c.myRids)}
            <details><summary class="msg" style="cursor:pointer;font-weight:700">${tl('Grade chart', 'গ্রেডের গ্রাফ')}</summary>${gradeChart(rows, '')}</details></section>`;
        }).join('') || noRes;
        box.querySelectorAll('[data-csv]').forEach(b => b.onclick = () => { const x = list[+b.dataset.csv]; meritCSV(x.ex, x.rows); });
      } else if(tab === 'overall'){
        const S = A.subj && c.subjKeys.includes(A.subj) ? A.subj : '';
        const val = p => S ? (p.subj[S] ? p.subj[S].sum / p.subj[S].n : null) : p.avg;
        const list = everyone(c, B).filter(p => val(p) !== null).sort((x, y) => val(y) - val(x) || y.n - x.n);
        list.forEach((p, i) => { p.rank = (i > 0 && Math.abs(val(list[i - 1]) - val(p)) < 1e-9) ? list[i - 1].rank : i + 1; });
        const mineP = p => p.uids.has(me()) || [...p.rids].some(r => c.myRids.has(r));
        box.innerHTML = list.length ? `${podium(list, val)}<section class="card xcard"><div class="xhead"><div class="msg">${S ? tl(`Ranked by average percentage in ${SUBJ_NAME(S)}.`, `${SUBJ_NAME(S)}-এর গড় শতকরা নম্বর অনুযায়ী।`) : tl(`Ranked by average percentage across all tests.`,`সব পরীক্ষার গড় শতকরা নম্বর অনুযায়ী।`)}${B ? ' · ' + esc(B) : ''}</div>${isT() ? '<button class="btn alt" id="lbCsv">⬇ CSV</button>' : ''}</div>
          <div class="tablewrap"><table class="lb"><thead><tr><th>${tl(`Rank`,`মেধা`)}</th><th>${tl(`Name`,`নাম`)}</th><th>${tl(`Batch`,`ব্যাচ`)}</th><th>${tl(`Tests`,`পরীক্ষা`)}</th><th>${tl(`Avg %`,`গড় %`)}</th><th>${tl(`Grade`,`গ্রেড`)}</th>${S ? '' : `<th>${tl(`Best %`,`সেরা %`)}</th><th>${tl(`1st places`,`প্রথম`)}</th>`}</tr></thead>
          <tbody>${list.map(p => `<tr class="${mineP(p) ? 'me' : ''}"><td class="rk">${bn(p.rank)}${medal(p.rank)}</td><td>${esc(p.name)}</td><td class="msg">${esc(p.batch || '—')}</td><td>${bn(S ? p.subj[S].n : p.n)}</td><td><b>${fmt1(val(p))}%</b><span class="bar"><i style="width:${Math.max(0, Math.min(100, val(p)))}%"></i></span></td><td>${gradeTag(gradeOf(val(p)))}</td>${S ? '' : `<td>${fmt1(p.best)}%</td><td>${p.golds ? bn(p.golds) + tl('×', ' বার') : '—'}</td>`}</tr>`).join('')}</tbody></table></div></section>` : noRes;
        const lc = document.getElementById('lbCsv'); if(lc) lc.onclick = () => csv(`Leaderboard ${S ? SUBJ_NAME(S) : 'overall'} ${B}`, [['Rank', 'Name', 'Batch', 'Tests', 'Average %', 'Grade', 'Best %']].concat(list.map(p => [p.rank, p.name, p.batch, S ? p.subj[S].n : p.n, plain(val(p)), gradeOf(val(p))[1], plain(p.best)])));
      } else {
        const list = everyone(c, B).sort((x, y) => (y.avg ?? -1) - (x.avg ?? -1) || ((y.prac || {}).tried || 0) - ((x.prac || {}).tried || 0));
        const mineP = p => p.uids.has(me()) || [...p.rids].some(r => c.myRids.has(r));
        const week = Date.now() - 7 * 86400000;
        const seen = v => v && v.toMillis ? v.toMillis() : (typeof v === 'number' ? v : 0);
        box.innerHTML = list.length ? `<section class="card xcard">
          <div class="msg">${tl(`Each student's app practice, routine and offline test average. Your row is highlighted.`,`প্রত্যেক শিক্ষার্থীর অ্যাপে অনুশীলন, রুটিন ও অফলাইন পরীক্ষার গড়। নিজের সারি হাইলাইট করা।`)}</div>
          <div class="tablewrap"><table class="lb"><thead><tr><th>${tl(`Name`,`নাম`)}</th><th>${tl(`Batch`,`ব্যাচ`)}</th><th>${tl(`Practice`,`অনুশীলন`)}</th><th>${tl(`Correct`,`সঠিক`)}</th><th>${tl(`Routine`,`রুটিন`)}</th><th>${tl(`Test avg`,`পরীক্ষা গড়`)}</th><th>${tl(`Active`,`সক্রিয়`)}</th></tr></thead>
          <tbody>${list.map(p => { const g = p.prac; const acc = g && g.tried ? g.right / g.tried * 100 : null; const cov = g && g.total ? g.tried / g.total * 100 : 0;
            return `<tr class="${mineP(p) ? 'me' : ''}"><td>${esc(p.name)}</td><td>${esc(p.batch || '—')}</td>
              <td>${g ? `${bn(g.tried)}/${bn(g.total)} ${tl(`Qs`,`প্রশ্ন`)}<span class="bar"><i style="width:${Math.round(cov)}%"></i></span>` : `<span class="msg">${tl(`not on app`,`অ্যাপে নেই`)}</span>`}</td>
              <td>${acc === null ? '—' : fmt1(acc) + '%'}</td><td>${g ? bn(g.days) + '/' + bn(30) + tl(' days',' দিন') : '—'}</td>
              <td>${p.avg === null ? '—' : `<b>${fmt1(p.avg)}%</b> ${gradeTag(gradeOf(p.avg))}`}</td>
              <td>${g && seen(g.at) > week ? `<span class="linkpill">${tl(`this week`,`এই সপ্তাহে`)}</span>` : '<span class="msg">—</span>'}</td></tr>`; }).join('')}</tbody></table></div></section>`
          : '<section class="card empty"><div class="muted">' + tl(`No students yet.`,`এখনো কোনো শিক্ষার্থী নেই।`) + '</div></section>';
      }
    };

    /* ---------- teacher: notices ---------- */
    VIEWS.notices = async function(){
      if(!isT()){ go('home'); return; }
      app.innerHTML = `
      <section class="page-hero" style="--c:#D97706"><span class="pic">📢</span><div style="min-width:0"><div class="eyebrow">${tl('Teachers only', 'শুধু শিক্ষকের জন্য')}</div>
        <h1>${tl('Notice board', 'নোটিশ বোর্ড')}</h1><p>${tl('Students see notices on their home screen and in the Student portal.', 'শিক্ষার্থীরা হোম স্ক্রিনে ও স্টুডেন্ট পোর্টালে নোটিশ দেখবে।')}</p></div></section>
      <section class="card xform">
        <div class="field"><label for="nTitle">${tl('Title *', 'শিরোনাম *')}</label><input id="nTitle" maxlength="120" placeholder="${tl('e.g. Model test on Friday at 10 am', 'যেমন: শুক্রবার সকাল ১০টায় মডেল টেস্ট')}"></div>
        <div class="field"><label for="nBody">${tl('Message', 'বার্তা')}</label><textarea id="nBody" maxlength="1000"></textarea></div>
        <div class="xrow"><div class="field"><label for="nBatch">${tl('Only for batch (empty = everyone)', 'শুধু এই ব্যাচ (খালি = সবাই)')}</label><input id="nBatch" maxlength="40" list="nBatches"></div>
          <label style="display:flex;gap:8px;align-items:center;min-height:44px;font-weight:700"><input type="checkbox" class="chk" id="nPin"> 📌 ${tl('Pin to top', 'উপরে পিন করো')}</label>
          <button class="btn hot" id="nPost">${tl('Post notice', 'নোটিশ দাও')}</button></div>
        <datalist id="nBatches"></datalist>
        <div class="msg" id="nMsg" role="status"></div>
      </section>
      <div id="nList" style="display:flex;flex-direction:column;gap:10px"><div class="muted">${tl('Loading…', 'লোড হচ্ছে…')}</div></div>`;
      const say = (t, err) => { const m = document.getElementById('nMsg'); m.textContent = t; m.classList.toggle('err', !!err); };
      const draw = async () => {
        changed();
        let list = [], roster = [];
        try{ [list, roster] = await Promise.all([loadNotices(), loadRoster()]); }catch(e){ document.getElementById('nList').innerHTML = `<div class="msg err">${tl('Could not load.', 'লোড করা যায়নি।')}</div>`; return; }
        document.getElementById('nBatches').innerHTML = [...new Set(roster.map(r => r.batch).filter(Boolean))].map(b => `<option value="${esc(b)}">`).join('');
        const box = document.getElementById('nList'); if(!box) return;
        box.innerHTML = list.length ? list.map(n => `<div style="display:flex;gap:8px;align-items:flex-start"><div style="flex:1;min-width:0">${noticeHTML(n)}</div><button class="btn alt" data-ndel="${esc(n.id)}" aria-label="${tl('Delete', 'মুছে ফেলো')}">✕</button></div>`).join('')
          : `<section class="card empty"><div class="muted">${tl('No notices yet.', 'এখনো কোনো নোটিশ নেই।')}</div></section>`;
        box.querySelectorAll('[data-ndel]').forEach(b => b.onclick = async () => {
          if(!b.dataset.sure){ b.dataset.sure = '1'; b.textContent = tl('Sure?', 'নিশ্চিত?'); return; }
          try{ await api.db.collection('exams').doc(b.dataset.ndel).delete(); draw(); }catch(e){ say(tl('Could not delete.', 'মুছতে পারিনি।'), true); }
        });
      };
      document.getElementById('nPost').onclick = async e => {
        const title = document.getElementById('nTitle').value.trim(), body = document.getElementById('nBody').value.trim();
        if(!title) return say(tl('Write a title.', 'শিরোনাম লেখো।'), true);
        const b = e.currentTarget; b.disabled = true; say(tl('Posting…', 'পোস্ট হচ্ছে…'));
        try{
          await api.timeout(api.db.collection('exams').doc().set({kind: 'notice', title: title.slice(0, 120), body: body.slice(0, 1000), batch: document.getElementById('nBatch').value.trim().slice(0, 40),
            pinned: document.getElementById('nPin').checked, date: isoToday(), results: {}, subjects: [], createdAt: api.TS()}), 8000);
          document.getElementById('nTitle').value = ''; document.getElementById('nBody').value = ''; say(tl('Posted. Students can see it now.', 'পোস্ট হয়েছে। শিক্ষার্থীরা এখন দেখতে পাবে।')); draw();
        }catch(err){ say(tl('Could not post. Check the internet.', 'পোস্ট করা যায়নি। ইন্টারনেট দেখো।'), true); }
        b.disabled = false;
      };
      draw();
    };

    /* ---------- teacher: student list with join codes ---------- */
    VIEWS.roster = async function(arg){
      if(!isT()){ go('home'); return; }
      const st = Object.assign({q: '', batch: ''}, arg || {});
      app.innerHTML = `
      <section class="page-hero" style="--c:#0EA5A4"><span class="pic">🗂️</span><div style="min-width:0"><div class="eyebrow">${tl(`Teachers only`,`শুধু শিক্ষকের জন্য`)}</div>
        <h1>${tl(`Student list & codes`,`শিক্ষার্থী তালিকা ও কোড`)}</h1>
        <p>${tl(`Each name gets a 6-digit code. A student logs in with Gmail, picks their name in the Student portal and enters the code; all their results link to their account.`,`প্রত্যেক নামের জন্য ৬ অঙ্কের কোড তৈরি হয়। শিক্ষার্থী Gmail দিয়ে লগইন করে স্টুডেন্ট পোর্টালে নাম বেছে কোড দিলে সব ফলাফল তার অ্যাকাউন্টে যুক্ত হয়।`)}</p></div></section>
      <section class="card xform">
        <h2>${tl(`Add new students`,`নতুন শিক্ষার্থী যোগ করো`)}</h2>
        <div class="field"><label for="rsNames">${tl(`Names (one per line)`,`নাম (প্রতি লাইনে একটি)`)}</label><textarea id="rsNames" placeholder="শাহাব&#10;জাহিদ"></textarea></div>
        <div class="xrow"><div class="field"><label for="rsBatch">${tl(`Batch (optional)`,`ব্যাচ (ইচ্ছা হলে)`)}</label><input id="rsBatch" maxlength="40" list="rsBatches" placeholder="${tl(`e.g. HSC 2027`,`যেমন: HSC 2027`)}"></div>
          <button class="btn hot" id="rsAdd">${tl(`Add`,`যোগ করো`)}</button></div>
        <div class="msg" id="rsMsg" role="status"></div>
      </section>
      <section class="card xform">
        <div class="xhead"><h2>${tl(`List`,`তালিকা`)}</h2><div class="actions"><button class="btn alt" id="rsCopy">📋 ${tl(`Copy codes`,`কোড কপি`)}</button><button class="btn alt" id="rsCsv">⬇ CSV</button></div></div>
        <div class="xfilters"><div class="field"><label for="rsFind">${tl('Search', 'খোঁজো')}</label><input id="rsFind" type="search" value="${esc(st.q)}"></div><div class="field"><label for="rsFB">${tl('Batch', 'ব্যাচ')}</label><select id="rsFB"></select></div></div>
        <div class="rs-tools"><div class="field" style="flex:1 1 160px"><label for="rsMoveTo">${tl('Move ticked students to batch', 'টিক দেওয়াদের এই ব্যাচে সরাও')}</label><input id="rsMoveTo" maxlength="40" list="rsBatches"></div><button class="btn alt" id="rsMove">${tl('Move', 'সরাও')}</button></div>
        <datalist id="rsBatches"></datalist>
        <div id="rsList"><div class="muted">${tl(`Loading…`,`লোড হচ্ছে…`)}</div></div></section>`;
      const say = (t, err) => { const m = document.getElementById('rsMsg'); m.textContent = t; m.classList.toggle('err', !!err); m.scrollIntoView({block: 'nearest'}); };
      let roster = [], pins = {}, reg = [], editing = null;
      const shown = () => { const q = document.getElementById('rsFind').value.trim().toLowerCase(), b = document.getElementById('rsFB').value;
        return roster.filter(r => (!b || (b === '-' ? !r.batch : r.batch === b)) && (!q || String(r.name).toLowerCase().includes(q))); };
      const draw = () => {
        const box = document.getElementById('rsList'); if(!box) return;
        const batches = [...new Set(roster.map(r => r.batch).filter(Boolean))].sort();
        const fb = document.getElementById('rsFB'), keep = fb.value || st.batch;
        fb.innerHTML = `<option value="">${tl('All', 'সব')} (${bn(roster.length)})</option>` + batches.map(b => `<option value="${esc(b)}">${esc(b)} (${bn(roster.filter(r => r.batch === b).length)})</option>`).join('') + `<option value="-">${tl('No batch', 'ব্যাচ নেই')}</option>`;
        fb.value = keep;
        document.getElementById('rsBatches').innerHTML = batches.map(b => `<option value="${esc(b)}">`).join('');
        const regName = Object.fromEntries(reg.map(s => [s.uid, s.name]));
        const linkedUids = new Set(roster.map(r => r.uid).filter(Boolean));
        const rows = shown();
        box.innerHTML = rows.length ? `<div class="tablewrap" style="border:0;box-shadow:none"><table class="marks"><thead><tr><th><input type="checkbox" class="chk" id="rsAll" aria-label="${tl('Tick all', 'সব টিক')}"></th><th>${tl(`Name`,`নাম`)}</th><th>${tl(`Code`,`কোড`)}</th><th>${tl(`Status`,`অবস্থা`)}</th><th></th></tr></thead><tbody>${rows.map(r => editing === r.id ? `
          <tr data-id="${esc(r.id)}"><td></td><td colspan="3"><div class="xrow"><div class="field"><label>${tl('Name', 'নাম')}</label><input class="wide" id="edName" maxlength="80" value="${esc(r.name)}"></div><div class="field"><label>${tl('Batch', 'ব্যাচ')}</label><input class="wide" id="edBatch" maxlength="40" list="rsBatches" value="${esc(r.batch || '')}"></div></div></td>
          <td style="white-space:nowrap"><button class="btn" data-save style="min-height:38px">${tl('Save', 'সেভ')}</button> <button class="btn alt" data-cancel style="min-height:38px">✕</button></td></tr>` : `
          <tr data-id="${esc(r.id)}"><td><input type="checkbox" class="chk" data-tick aria-label="${esc(r.name)}"></td><td><b>${esc(r.name)}</b>${r.batch ? `<div class="msg">${esc(r.batch)}</div>` : ''}</td>
          <td><span class="pin">${esc(pins[r.id] || '——')}</span></td>
          <td>${r.uid ? `<span class="linkpill">✓ ${tl('linked','যুক্ত')}${regName[r.uid] ? ': ' + esc(regName[r.uid]) : ''}</span>` : `<span class="waitpill">${tl(`not linked`,`যুক্ত হয়নি`)}</span><div><select class="lnk" aria-label="${tl(`Link to an account`,`অ্যাকাউন্টে যুক্ত করো`)}"><option value="">${tl(`Link manually…`,`নিজে যুক্ত করো…`)}</option>${reg.filter(s => !linkedUids.has(s.uid)).map(s => `<option value="${esc(s.uid)}">${esc(s.name)}</option>`).join('')}</select></div>`}</td>
          <td style="white-space:nowrap"><button class="btn alt" data-edit style="min-height:36px;padding:4px 10px" aria-label="${tl('Edit', 'সম্পাদনা')}">✏️</button> ${r.uid ? `<button class="btn alt" data-unlink style="min-height:36px;padding:4px 10px">${tl(`Unlink`,`সংযোগ বাতিল`)}</button>` : `<button class="btn alt" data-pin style="min-height:36px;padding:4px 10px">${tl('New code', 'নতুন কোড')}</button>`} <button class="btn alt" data-del style="min-height:36px;padding:4px 10px" aria-label="${tl(`Delete`,`মুছে ফেলো`)}">✕</button></td></tr>`).join('')}</tbody></table></div>`
          : `<div class="muted">${roster.length ? tl('No one matches.', 'কেউ মেলেনি।') : tl(`No one yet. Add names above.`,`এখনো কেউ নেই। উপরে নাম লিখে যোগ করো।`)}</div>`;
        const all = document.getElementById('rsAll'); if(all) all.onchange = () => box.querySelectorAll('[data-tick]').forEach(t => { t.checked = all.checked; });
        box.querySelectorAll('tr[data-id]').forEach(tr => {
          const id = tr.dataset.id, doc = api.db.collection('roster').doc(id);
          const on = (sel, fn) => { const el = tr.querySelector(sel); if(el) el.onclick = fn; };
          const lnk = tr.querySelector('select.lnk'); if(lnk) lnk.onchange = async () => { if(!lnk.value) return; try{ await doc.update({uid: lnk.value}); refresh(); }catch(e){ say(tl(`Could not link.`,`যুক্ত করা যায়নি।`), true); } };
          on('[data-unlink]', async () => { try{ await doc.update({uid: null, claimPin: null}); refresh(); }catch(e){ say(tl(`Could not unlink.`,`বাতিল করা যায়নি।`), true); } });
          on('[data-edit]', () => { editing = id; draw(); const n = document.getElementById('edName'); if(n) n.focus(); });
          on('[data-cancel]', () => { editing = null; draw(); });
          on('[data-save]', async () => {
            const name = document.getElementById('edName').value.trim().replace(/\s+/g, ' ').slice(0, 80), batch = document.getElementById('edBatch').value.trim().slice(0, 40);
            if(!name) return say(tl('Write a name.', 'নাম লেখো।'), true);
            try{ await api.timeout(doc.update({name, batch}), 8000); editing = null; say(tl('Saved.', 'সেভ হয়েছে।')); refresh(); }catch(e){ say(tl('Could not save.', 'সেভ করা যায়নি।'), true); }
          });
          on('[data-pin]', async () => { try{ await api.db.collection('rosterPins').doc(id).set({pin: newPin()}); say(tl('New code made. The old code no longer works.', 'নতুন কোড তৈরি হয়েছে। পুরোনো কোড আর কাজ করবে না।')); refresh(); }catch(e){ say(tl('Could not make a new code.', 'নতুন কোড তৈরি করা যায়নি।'), true); } });
          const del = tr.querySelector('[data-del]'); if(del) del.onclick = async () => {
            if(!del.dataset.sure){ del.dataset.sure = '1'; del.textContent = tl('Sure?','নিশ্চিত?'); return; }
            try{ await doc.delete(); await api.db.collection('rosterPins').doc(id).delete(); refresh(); }catch(e){ say(tl(`Could not delete.`,`মুছতে পারিনি।`), true); }
          };
        });
      };
      const refresh = async () => {
        try{ [roster, pins, reg] = await Promise.all([loadRoster(), loadPins(), (regStudents = null, loadRegistered())]); draw(); }
        catch(e){ const b = document.getElementById('rsList'); if(b) b.innerHTML = '<div class="msg err">' + tl(`Could not load. Check the internet and Firebase rules.`,`লোড করা যায়নি। ইন্টারনেট ও Firebase নিয়ম দেখো।`) + '</div>'; }
      };
      document.getElementById('rsFind').oninput = draw;
      document.getElementById('rsFB').onchange = draw;
      document.getElementById('rsAdd').onclick = async e => {
        const names = document.getElementById('rsNames').value.split(/\n+/).map(s => s.trim().replace(/\s+/g, ' ')).filter(Boolean).slice(0, 200);
        const batch = document.getElementById('rsBatch').value.trim().slice(0, 40);
        if(!names.length) return say(tl(`Write at least one name.`,`অন্তত একটি নাম লেখো।`), true);
        const b = e.currentTarget; b.disabled = true; say(tl(`Adding…`,`যোগ হচ্ছে…`));
        try{ await addRosterNames(names, batch); document.getElementById('rsNames').value = ''; say(tl(`${bn(names.length)} added.`,`${bn(names.length)} জন যোগ হয়েছে।`)); await refresh(); }
        catch(err){ say(tl(`Could not add. Turn on the internet and try again.`,`যোগ করা যায়নি। ইন্টারনেট চালু করে আবার চেষ্টা করো।`), true); }
        b.disabled = false;
      };
      document.getElementById('rsMove').onclick = async e => {
        const to = document.getElementById('rsMoveTo').value.trim().slice(0, 40);
        const ids = [...document.querySelectorAll('#rsList tr[data-id]')].filter(tr => { const t = tr.querySelector('[data-tick]'); return t && t.checked; }).map(tr => tr.dataset.id);
        if(!ids.length) return say(tl('Tick the students to move first.', 'আগে যাদের সরাবে তাদের টিক দাও।'), true);
        const b = e.currentTarget; b.disabled = true;
        try{ const batch = api.db.batch(); ids.forEach(id => batch.update(api.db.collection('roster').doc(id), {batch: to})); await api.timeout(batch.commit(), 10000);
          say(tl(`${bn(ids.length)} moved to ${to || 'no batch'}.`, `${bn(ids.length)} জনকে ${to || 'ব্যাচহীন'}-এ সরানো হয়েছে।`)); await refresh(); }
        catch(err){ say(tl('Could not move.', 'সরানো যায়নি।'), true); }
        b.disabled = false;
      };
      document.getElementById('rsCopy').onclick = async () => {
        const text = 'Kumar Math: https://kumarsriprofel-hue.github.io/kumar-math-hsc/#results\n' + tl('Log in with Gmail, open the Student portal, pick your name and enter your code.', 'Gmail দিয়ে লগইন করে স্টুডেন্ট পোর্টালে নিজের নাম বেছে কোড দাও।') + '\n\n' +
          shown().filter(r => !r.uid).map(r => `${r.name}${r.batch ? ' (' + r.batch + ')' : ''}: ${pins[r.id] || ''}`).join('\n');
        try{ await navigator.clipboard.writeText(text); say(tl(`Copied. You can send it on WhatsApp.`,`কপি হয়েছে। WhatsApp-এ পাঠাতে পারো।`)); }
        catch(e){ say(tl(`Could not copy. Please note the codes down.`,`কপি করা গেল না। কোডগুলো দেখে লিখে নাও।`), true); }
      };
      document.getElementById('rsCsv').onclick = () => csv('Student list', [['Name', 'Batch', 'Code', 'Linked']].concat(shown().map(r => [r.name, r.batch || '', pins[r.id] || '', r.uid ? 'yes' : 'no'])));
      refresh();
    };

    /* ---------- teacher: list of offline exams ---------- */
    VIEWS.examAdmin = async function(){
      if(!isT()){ go('home'); return; }
      app.innerHTML = `
      <section class="page-hero" style="--c:#DB2777"><span class="pic">📝</span><div style="min-width:0"><div class="eyebrow">${tl(`Teachers only`,`শুধু শিক্ষকের জন্য`)}</div>
        <h1>${tl(`Offline exam marks`,`অফলাইন পরীক্ষার নম্বর`)}</h1>
        <p>${tl(`Enter marks from tests taken in class. Students instantly see their result, rank, graphs and tips.`,`ক্লাসে নেওয়া পরীক্ষার নম্বর দাও। শিক্ষার্থীরা সাথে সাথে ফলাফল, মেধাক্রম, গ্রাফ ও কৌশল দেখবে।`)}</p></div></section>
      <div class="actions" style="justify-content:flex-start"><button class="btn hot" id="newExam">➕ ${tl(`Add new exam`,`নতুন পরীক্ষা যোগ করো`)}</button><button class="btn alt" id="toRoster2">🗂️ ${tl(`Student list & codes`,`শিক্ষার্থী তালিকা ও কোড`)}</button></div>
      <div id="exList" class="chlist"><section class="card empty"><div class="muted">${tl(`Loading…`,`লোড হচ্ছে…`)}</div></section></div>`;
      document.getElementById('newExam').onclick = () => go('examEdit', null);
      document.getElementById('toRoster2').onclick = () => go('roster');
      let exams; changed();
      try{ exams = await loadExams(); }catch(e){ document.getElementById('exList').innerHTML = '<div class="msg err">' + tl(`Could not load the list. Check the internet and Firebase rules.`,`তালিকা আনা যায়নি। ইন্টারনেট ও Firebase নিয়ম দেখো।`) + '</div>'; return; }
      const box = document.getElementById('exList'); if(!box) return;
      box.innerHTML = exams.length ? exams.map(ex => { const rows = ranked(ex); return `<button class="st" data-id="${esc(ex.id)}">
          <div class="top"><b>${esc(ex.title || '')} ${ex.hidden ? `<span class="pill weak">${tl('draft: hidden', 'খসড়া: লুকানো')}</span>` : ''}</b><span class="msg">${esc(dateStr(ex.date))}</span></div>
          <div class="nums"><span><b>${bn(rows.length)}</b> ${tl(`students`,`জন`)}</span>${ex.batch ? `<span>${esc(ex.batch)}</span>` : ''}<span>${(ex.subjects || []).map(s => esc(SUBJ_NAME(s.key)) + ' ' + bn(s.total)).join(' · ')}</span><span>${tl(`−${fmt1(ex.neg || 0)} per wrong`,`ভুলে −${fmt1(ex.neg || 0)}`)}</span>${rows.length ? `<span>${tl('avg', 'গড়')} <b>${fmt1(avgOf(rows.map(r => r.pct)))}%</b></span>` : ''}</div>
        </button>`; }).join('') : '<section class="card empty"><div class="muted">' + tl(`No exams yet. Tap "Add new exam".`,`এখনো কোনো পরীক্ষা নেই। "নতুন পরীক্ষা যোগ করো" চাপো।`) + '</div></section>';
      box.querySelectorAll('[data-id]').forEach(b => b.onclick = () => go('examEdit', b.dataset.id));
    };

    /* ---------- teacher: create / edit one exam ---------- */
    VIEWS.examEdit = async function(examId){
      if(!isT()){ go('home'); return; }
      app.innerHTML = '<section class="card empty"><div class="muted">' + tl(`Loading…`,`লোড হচ্ছে…`) + '</div></section>';
      let exam = null, roster = [], reg = [];
      try{
        changed();
        const [exs, rs, rg] = await Promise.all([loadExams(), loadRoster(), (regStudents = null, loadRegistered())]);
        roster = rs; reg = rg; exam = examId ? exs.find(e => e.id === examId) : null;
      }catch(e){ app.innerHTML = '<section class="card"><div class="msg err">' + tl(`Could not load. Turn on the internet and try again.`,`লোড করা যায়নি। ইন্টারনেট চালু করে আবার চেষ্টা করো।`) + '</div></section>'; return; }
      if(!cur || cur.view !== 'examEdit') return;
      const iso = isoToday();
      const st = exam ? JSON.parse(JSON.stringify(exam)) : {title: '', date: iso, neg: 0.25, batch: '', hidden: false, subjects: [{key: 'phy', total: 20, ch: ''}, {key: 'chem', total: 20, ch: ''}], results: {}};
      let rows = Object.entries(st.results || {}).map(([rowId, r]) => Object.assign({rowId}, r));
      const rosterById = Object.fromEntries(roster.map(r => [r.id, r]));
      const rosterUids = new Set(roster.map(r => r.uid).filter(Boolean));
      const regOnly = reg.filter(s => !rosterUids.has(s.uid));   // app accounts not on the student list
      const batches = [...new Set(roster.map(r => r.batch).filter(Boolean))].sort();
      const chOpts = (subj, sel) => '<option value="">' + tl(`Chapter (optional)`,`অধ্যায় (ইচ্ছা হলে)`) + '</option>' + [1, 2].map(p =>
        SUBJECTS[subj].papers[p].map((_, i) => { const id = `${subj}-${p}-${i + 1}`; return `<option value="${id}" ${sel === id ? 'selected' : ''}>${chCode(id)} ${esc(chName(id))}</option>`; }).join('')).join('');
      const subjOn = k => st.subjects.find(s => s.key === k);
      const KEYS_ = [...new Set(SUBJS.map(s => s[0]).concat(st.subjects.map(s => s.key)))];

      app.innerHTML = `
      <section class="page-hero" style="--c:#DB2777"><span class="pic">📝</span><div style="min-width:0"><div class="eyebrow">${tl(`Teachers only`,`শুধু শিক্ষকের জন্য`)}</div>
        <h1>${exam ? tl('Edit exam','পরীক্ষা সম্পাদনা') : tl('New exam','নতুন পরীক্ষা')}</h1></div></section>
      <section class="card xform">
        <div class="xrow">
          <div class="field" style="flex:2 1 260px"><label for="exTitle">${tl(`Exam name *`,`পরীক্ষার নাম *`)}</label><input id="exTitle" maxlength="120" placeholder="${tl(`e.g. Model Test 1 (Physics) & 6 (Chemistry)`,`যেমন: মডেল টেস্ট ১ (পদার্থ) ও ৬ (রসায়ন)`)}" value="${esc(st.title)}"></div>
          <div class="field"><label for="exDate">${tl(`Date`,`তারিখ`)}</label><input id="exDate" type="date" value="${esc(st.date || iso)}"></div>
          <div class="field"><label for="exNeg">${tl(`Minus per wrong`,`প্রতি ভুলে কাটা`)}</label><select id="exNeg">${[0, 0.25, 0.5, 1].map(v => `<option value="${v}" ${Number(st.neg) === v ? 'selected' : ''}>${v ? '−' + fmt1(v) : tl(`No negative`,`নেগেটিভ নেই`)}</option>`).join('')}</select></div>
        </div>
        <div class="xrow">
          <div class="field"><label for="exBatch">${tl('Batch (empty = all batches)', 'ব্যাচ (খালি = সব ব্যাচ)')}</label><input id="exBatch" maxlength="40" list="exBatches" value="${esc(st.batch || '')}"><datalist id="exBatches">${batches.map(b => `<option value="${esc(b)}">`).join('')}</datalist></div>
          <label style="display:flex;gap:8px;align-items:center;min-height:44px;font-weight:700"><input type="checkbox" class="chk" id="exHidden" ${st.hidden ? 'checked' : ''}> ${tl('Draft: hide from students', 'খসড়া: শিক্ষার্থীদের থেকে লুকাও')}</label>
        </div>
        <div class="msg">${tl('Subjects in this exam (tick to include):', 'এই পরীক্ষার বিষয় (টিক দাও):')}</div>
        ${KEYS_.map(k => { const s = subjOn(k); return `<div class="xrow ${s ? '' : 'off'}" data-srow="${k}">
          <label style="display:flex;gap:8px;align-items:center;min-height:44px;font-weight:700;min-width:170px"><input type="checkbox" class="chk" id="on_${k}" ${s ? 'checked' : ''}> ${esc(SUBJ_NAME(k))}</label>
          <div class="field" style="flex:0 1 120px"><label for="tot_${k}">${tl(`Total questions`,`মোট প্রশ্ন/নম্বর`)}</label><input id="tot_${k}" type="number" min="1" max="200" inputmode="numeric" value="${s ? s.total : 20}"></div>
          ${hasChapters(k) ? `<div class="field"><label for="ch_${k}">${tl(`Chapter`,`অধ্যায়`)}</label><select id="ch_${k}">${chOpts(k, s && s.ch)}</select></div>` : ''}
        </div>`; }).join('')}
      </section>
      <section class="card xform">
        <div class="xhead"><h2>${tl(`Students' marks`,`শিক্ষার্থীদের নম্বর`)}</h2><span class="msg">${tl(`Enter right and wrong counts per subject; skipped and marks are calculated.`,`প্রতি বিষয়ে সঠিক ও ভুল সংখ্যা দাও; বাদ ও নম্বর নিজে হিসাব হবে।`)}</span></div>
        <div class="xrow">
          <div class="field"><label for="addOne">${tl(`Student`,`শিক্ষার্থী`)}</label><select id="addOne"></select></div>
          <button class="btn alt" id="addOneBtn">${tl(`Add`,`যোগ করো`)}</button>
          <button class="btn alt" id="addAllBtn">${tl(`Add everyone`,`সবাইকে যোগ করো`)}</button>
          ${batches.length ? `<div class="field" style="flex:0 1 180px"><label for="addBatch">${tl('Add a whole batch', 'পুরো ব্যাচ যোগ করো')}</label><select id="addBatch"><option value="">${tl('Choose…', 'বেছে নাও…')}</option>${batches.map(b => `<option value="${esc(b)}">${esc(b)}</option>`).join('')}</select></div>` : ''}
        </div>
        <div class="xrow">
          <div class="field"><label for="addName">${tl(`New name not on the list`,`তালিকায় নেই এমন নতুন নাম`)}</label><input id="addName" maxlength="80" placeholder="${tl(`Write a name (added to the list with a code)`,`নাম লেখো (তালিকায় যোগ হবে, কোডসহ)`)}"></div>
          <button class="btn alt" id="addNameBtn">${tl(`Add name`,`নাম যোগ করো`)}</button>
        </div>
        <div class="tablewrap" style="border:0;box-shadow:none"><table class="marks" id="marks"></table></div>
        <div class="msg" id="exMsg" role="status"></div>
        <div class="actions" style="justify-content:flex-start">
          <button class="btn hot" id="exSave">${tl(`Save & publish`,`সেভ ও প্রকাশ করো`)}</button>
          ${exam ? '<button class="btn danger" id="exDel">' + tl(`Delete exam`,`পরীক্ষা মুছে ফেলো`) + '</button>' : ''}
        </div>
      </section>`;

      const msg = (t, err) => { const m = document.getElementById('exMsg'); m.textContent = t; m.classList.toggle('err', !!err); };
      const activeSubs = () => KEYS_.filter(k => document.getElementById('on_' + k).checked)
        .map(k => ({key: k, total: Math.max(1, Math.round(num(document.getElementById('tot_' + k).value)) || 20), ch: (document.getElementById('ch_' + k) || {}).value || ''}));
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
        t.innerHTML = `<thead><tr><th>${tl('Name', 'নাম')}</th>${subs.map(s => `<th>${esc(SUBJ_NAME(s.key))}${tl(`: right / wrong`,`: সঠিক / ভুল`)}</th>`).join('')}<th>${tl('Total', 'মোট')}</th><th></th></tr></thead><tbody>` +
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
            el.textContent = tl(`skipped ${bn(s.total - c - w)} · marks ${fmt(sc)}`,`বাদ ${bn(s.total - c - w)} · নম্বর ${fmt(sc)}`);
          });
          tr.querySelector('[data-tot]').textContent = any ? fmt(tot) : '';
        });
      };
      document.getElementById('addOneBtn').onclick = () => { const v = document.getElementById('addOne').value; if(!v) return; readTable(); addFrom(v); draw(); };
      document.getElementById('addAllBtn').onclick = () => { readTable(); [...document.getElementById('addOne').options].map(o => o.value).filter(Boolean).forEach(addFrom); draw(); };
      const ab = document.getElementById('addBatch'); if(ab) ab.onchange = () => { if(!ab.value) return; readTable(); const u = used(); roster.filter(r => r.batch === ab.value && !u.rids.has(r.id)).forEach(r => addFrom('r:' + r.id)); ab.value = ''; draw(); };
      document.getElementById('addNameBtn').onclick = () => { const el = document.getElementById('addName'); const n = el.value.trim().replace(/\s+/g, ' '); if(!n) return; readTable(); rows.push({rowId: newId(), rid: null, uid: null, name: n.slice(0, 80), m: {}}); el.value = ''; draw(); };
      KEYS_.forEach(k => ['on_', 'tot_'].forEach(p => document.getElementById(p + k).onchange = () => {
        document.querySelector(`[data-srow="${k}"]`).classList.toggle('off', !document.getElementById('on_' + k).checked); readTable(); draw(); }));
      document.getElementById('exNeg').onchange = calc;
      draw();

      document.getElementById('exSave').onclick = async e => {
        readTable();
        const title = document.getElementById('exTitle').value.trim();
        const date = document.getElementById('exDate').value || iso;
        const neg = Number(document.getElementById('exNeg').value);
        const subs = activeSubs();
        if(!title) return msg(tl(`Write the exam name.`,`পরীক্ষার নাম লেখো।`), true);
        if(!subs.length) return msg(tl(`Choose at least one subject.`,`অন্তত একটি বিষয় বেছে নাও।`), true);
        for(const r of rows){
          for(const s of subs){
            const x = (r.m || {})[s.key] || {};
            if(x.c === '' || x.c === undefined){ if(x.w !== '' && x.w !== undefined) return msg(tl(`${r.name}: enter the right count for ${SUBJ_NAME(s.key)}.`,`${r.name}: ${SUBJ_NAME(s.key)}-এ সঠিক সংখ্যা দাও।`), true); continue; }
            const c = x.c, w = x.w === '' || x.w === undefined ? 0 : x.w;
            if(!(Number.isInteger(c) && Number.isInteger(w) && c >= 0 && w >= 0) || c + w > s.total) return msg(tl(`${r.name}: in ${SUBJ_NAME(s.key)}, right + wrong is more than ${bn(s.total)} or invalid.`,`${r.name}: ${SUBJ_NAME(s.key)}-এ সঠিক + ভুল মোট প্রশ্নের (${bn(s.total)}) বেশি বা ভুল সংখ্যা।`), true);
          }
        }
        const b = e.currentTarget; b.disabled = true; msg(tl(`Saving…`,`সেভ হচ্ছে…`));
        try{
          // New names join the student list (with a join code) first
          const fresh = rows.filter(r => !r.rid && !r.uid);
          if(fresh.length){ const ids = await addRosterNames(fresh.map(r => r.name), document.getElementById('exBatch').value.trim().slice(0, 40)); fresh.forEach((r, i) => { r.rid = ids[i]; }); }
          const results = {};
          rows.forEach(r => {
            const m = {};
            subs.forEach(s => { const x = (r.m || {})[s.key] || {}; if(x.c === '' || x.c === undefined) return; m[s.key] = {c: x.c, w: x.w === '' || x.w === undefined ? 0 : x.w}; });
            results[r.rowId] = {name: r.name.slice(0, 80), rid: r.rid || null, uid: r.uid || null, m};
          });
          const doc = {title: title.slice(0, 120), date, neg, batch: document.getElementById('exBatch').value.trim().slice(0, 40), hidden: document.getElementById('exHidden').checked,
            subjects: subs, results, updatedAt: api.TS()};
          const refx = exam ? api.db.collection('exams').doc(exam.id) : api.db.collection('exams').doc();
          if(!exam) doc.createdAt = api.TS();
          await api.timeout(refx.set(doc), 8000);
          changed();
          msg(doc.hidden ? tl('Saved as a draft. Students cannot see it yet.', 'খসড়া হিসেবে সেভ হয়েছে। শিক্ষার্থীরা এখনো দেখবে না।') : tl(`Saved. Students can see the results now.`,`সেভ হয়েছে। শিক্ষার্থীরা এখন ফলাফল দেখতে পাবে।`));
          setTimeout(() => { stack.pop(); go('examAdmin', undefined, false); }, 700);
        }catch(err){ b.disabled = false; msg(tl(`Could not save. Check the internet and Firebase rules.`,`সেভ করা যায়নি। ইন্টারনেট ও Firebase নিয়ম দেখো।`), true); }
      };
      const del = document.getElementById('exDel');
      if(del) del.onclick = async () => {
        if(!del.dataset.sure){ del.dataset.sure = '1'; del.textContent = tl(`Sure? Tap again`,`নিশ্চিত? আবার চাপো`); return; }
        del.disabled = true;
        try{ await api.db.collection('exams').doc(exam.id).delete(); changed(); stack.pop(); go('examAdmin', undefined, false); }
        catch(err){ del.disabled = false; msg(tl(`Could not delete.`,`মুছতে পারিনি।`), true); }
      };
    };
  }

  /* ---------- helpers ---------- */
  const newId = () => 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  async function addRosterNames(names, batch, uid){
    const ids = [];
    for(const name of names){
      const ref = api.db.collection('roster').doc();
      await api.timeout(ref.set({name: name.slice(0, 80), batch: batch || '', uid: uid || null, createdAt: api.TS()}), 8000);
      await api.timeout(api.db.collection('rosterPins').doc(ref.id).set({pin: newPin()}), 8000);
      ids.push(ref.id);
    }
    return ids;
  }

  /* ---------- teacher dashboard: overview with graphs and who needs help ---------- */
  async function teacherOverview(box, appStudents){
    if(!box) return;
    try{
      const [exams, roster, progress] = await Promise.all([loadExams(), loadRoster(), loadProgress()]);
      const c = makeCtx(exams, roster, progress);
      const people = everyone(c);
      const rowsAll = c.exams.flatMap(e => c.R.get(e.id) || []);
      const week = Date.now() - 7 * 86400000;
      const seen = s => { const v = s.lastSeen; return v && v.toMillis ? v.toMillis() : (typeof v === 'number' ? v : 0); };
      const active = (appStudents || []).filter(s => seen(s) > week).length;
      // who needs attention: low average, falling scores, or inactive on the app
      const attn = [];
      people.forEach(p => {
        const ids = c.chrono.filter(e => p.byExam[e.id] !== undefined).map(e => p.byExam[e.id]);
        if(p.avg !== null && p.avg < 40) attn.push({p, why: tl(`average ${fmt1(p.avg)}%`, `গড় ${fmt1(p.avg)}%`), w: 2});
        else if(ids.length >= 2 && ids[ids.length - 2] - ids[ids.length - 1] >= 15) attn.push({p, why: tl(`dropped ${fmt1(ids[ids.length - 2] - ids[ids.length - 1])}% in the last test`, `শেষ পরীক্ষায় ${fmt1(ids[ids.length - 2] - ids[ids.length - 1])}% কমেছে`), w: 1});
      });
      (appStudents || []).filter(s => seen(s) && seen(s) < Date.now() - 10 * 86400000).slice(0, 8)
        .forEach(s => attn.push({p: {name: s.name || '', batch: s.batch || ''}, why: tl('not opened the app for 10+ days', '১০+ দিন অ্যাপ খোলেনি'), w: 0}));
      const top = people.filter(p => p.avg !== null).sort((a, b) => b.avg - a.avg).slice(0, 5);
      box.innerHTML = `
        <section class="card stats">
          <div class="stat"><b>${bn(roster.length)}</b><span>${tl('on your student list', 'তালিকায় শিক্ষার্থী')}</span></div>
          <div class="stat"><b>${bn((appStudents || []).length)}</b><span>${tl('using the app', 'অ্যাপ ব্যবহার করছে')} · ${bn(active)} ${tl('this week', 'এই সপ্তাহে')}</span></div>
          <div class="stat"><b>${bn(c.exams.length)}</b><span>${tl('tests held', 'পরীক্ষা হয়েছে')}</span></div>
          <div class="stat"><b>${rowsAll.length ? fmt1(avgOf(rowsAll.map(r => r.pct))) + '%' : '—'}</b><span>${tl('class average', 'ক্লাসের গড়')}${rowsAll.length ? ' · ' + tl('pass', 'পাস') + ' ' + fmt1(rowsAll.filter(r => r.pct >= 33).length / rowsAll.length * 100) + '%' : ''}</span></div>
        </section>
        ${rowsAll.length ? `<div class="xgrid">
          <section class="card">${trendChart(c, '')}</section>
          ${batchChart(c) ? `<section class="card">${batchChart(c)}</section>` : ''}
          ${subjectChart(c, '') ? `<section class="card">${subjectChart(c, '')}</section>` : ''}
          ${c.exams[0] ? `<section class="card">${gradeChart(c.R.get(c.exams[0].id) || [], tl(`Grades in the latest test: ${c.exams[0].title || ''}`, `সর্বশেষ পরীক্ষার গ্রেড: ${c.exams[0].title || ''}`))}</section>` : ''}
        </div>` : ''}
        <div class="xgrid">
          <section class="card xcard"><h3>⚠️ ${tl('Needs attention', 'বিশেষ নজর দরকার')}</h3><div class="attn">${attn.sort((a, b) => b.w - a.w).slice(0, 12).map(a => `<div><span><b>${esc(a.p.name)}</b> <span class="msg">${esc(a.p.batch || '')}</span></span><span class="msg">${esc(a.why)}</span></div>`).join('') || `<div class="muted">${tl('Everyone is on track.', 'সবাই ঠিক পথে আছে।')}</div>`}</div></section>
          <section class="card xcard"><h3>🏆 ${tl('Top performers', 'সেরা শিক্ষার্থী')}</h3><div class="attn">${top.map((p, i) => `<div><span>${['🥇', '🥈', '🥉', '4', '5'][i]} <b>${esc(p.name)}</b> <span class="msg">${esc(p.batch || '')}</span></span><b>${fmt1(p.avg)}%</b></div>`).join('') || `<div class="muted">${tl('No test results yet.', 'এখনো কোনো ফলাফল নেই।')}</div>`}</div></section>
        </div>`;
    }catch(e){ box.innerHTML = `<section class="card"><div class="msg err">${tl('Could not load the overview. Check the internet.', 'ওভারভিউ লোড করা যায়নি। ইন্টারনেট দেখো।')}</div></section>`; }
  }

  /* ---------- teacher: one student's tests with a graph, and batch / list controls ---------- */
  async function studentSection(uid, box, info){
    if(!box) return;
    try{
      changed();
      const [exams, roster, progress] = await Promise.all([loadExams(), loadRoster(), loadProgress()]);
      const c = makeCtx(exams, roster, progress);
      const rid = c.ridByUid[uid], entry = rid ? c.rosterById[rid] : null;
      const mine = c.chrono.map(ex => { const rows = c.R.get(ex.id) || []; const r = rows.find(x => x.uid === uid || (rid && x.rid === rid)); return r ? {ex, r, n: rows.length} : null; }).filter(Boolean);
      const chart = mine.length && CH() ? CH().line({title: tl('Test scores', 'পরীক্ষার নম্বর'), labels: mine.map(m => ({short: shortDate(m.ex.date), full: m.ex.title || ''})),
        series: [{name: (info && info.name) || tl('Student', 'শিক্ষার্থী'), color: 'var(--s1)', values: mine.map(m => m.r.pct)}, {name: tl('Class average', 'ক্লাসের গড়'), color: 'var(--s2)', values: mine.map(m => avgOf((c.R.get(m.ex.id) || []).map(r => r.pct)))}]}) : '';
      const batches = c.batches;
      box.innerHTML = `
      <section class="card xform"><h3>🛠️ ${tl('Manage', 'ব্যবস্থাপনা')}</h3>
        <div class="msg">${entry ? tl(`On your student list as "${entry.name}"${entry.batch ? ', batch ' + entry.batch : ''}.`, `তোমার তালিকায় "${entry.name}" নামে আছে${entry.batch ? ', ব্যাচ ' + entry.batch : ''}।`) : tl('Not on your student list yet. Add them to group results by batch.', 'এখনো তোমার তালিকায় নেই। ব্যাচ অনুযায়ী ফলাফলের জন্য তালিকায় যোগ করো।')}</div>
        <div class="xrow"><div class="field"><label for="msBatch">${tl('Batch', 'ব্যাচ')}</label><input id="msBatch" maxlength="40" list="msBatches" value="${esc((entry && entry.batch) || (info && info.batch) || '')}"><datalist id="msBatches">${batches.map(b => `<option value="${esc(b)}">`).join('')}</datalist></div>
          <button class="btn" id="msSave">${entry ? tl('Change batch', 'ব্যাচ বদলাও') : tl('Add to student list', 'তালিকায় যোগ করো')}</button></div>
        <div class="msg" id="msMsg" role="status"></div></section>
      <section class="card xcard"><h3>📝 ${tl(`Offline tests`,`অফলাইন পরীক্ষা`)}</h3>${chart}
        ${mine.length ? mine.slice().reverse().map(m => `<div class="chrow" style="grid-template-columns:minmax(0,1fr) auto"><span>${esc(m.ex.title || '')} <span class="msg">${tl(`${esc(dateStr(m.ex.date))} · rank ${bn(m.r.rank)}/${bn(m.n)}`,`${esc(dateStr(m.ex.date))} · মেধা ${bn(m.r.rank)}/${bn(m.n)}`)}</span></span><span class="sc">${fmt(m.r.total)}/${bn(m.r.max)} ${gradeTag(m.r.grade)}</span></div>`).join('') : '<div class="muted">' + tl(`No results linked yet.`,`এখনো কোনো ফলাফল যুক্ত নেই।`) + '</div>'}</section>`;
      document.getElementById('msSave').onclick = async e => {
        const m = document.getElementById('msMsg'), b = e.currentTarget, batch = document.getElementById('msBatch').value.trim().slice(0, 40);
        b.disabled = true;
        try{
          if(entry) await api.timeout(api.db.collection('roster').doc(entry.id).update({batch}), 8000);
          else await addRosterNames([(info && info.name) || 'Student'], batch, uid);
          m.textContent = tl('Saved.', 'সেভ হয়েছে।'); m.classList.remove('err'); setTimeout(() => studentSection(uid, box, info), 600);
        }catch(err){ m.textContent = tl('Could not save.', 'সেভ করা যায়নি।'); m.classList.add('err'); b.disabled = false; }
      };
    }catch(e){ box.innerHTML = ''; }
  }

  function dateStr(d){
    if(!d) return '';
    const p = String(d).split('-'); if(p.length !== 3) return String(d);
    return bn(Number(p[2])) + '/' + bn(Number(p[1])) + '/' + bn(p[0]);
  }

  window.KM_EXAMS = { install, homeCard, studentSection, teacherOverview, csv };
})();
