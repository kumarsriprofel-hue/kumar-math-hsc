/* Kumar Math: Class 4 (NCTB 2026) book course
   Chapter notes, chapter videos and 100-mark model tests from class4.json,
   shown on the Class 4 subject pages. */
(function(){
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const thumb = id => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
  let DATA = null, loading = null;
  const getData = () => DATA ? Promise.resolve(DATA) : (loading = loading || fetch('class4.json').then(r => r.json()).then(d => (DATA = d)).catch(() => { loading = null; return null; }));
  const isC4 = lv => lv === 'primary' && window.KM_LEARN && KM_LEARN.level() === 'primary' && KM_LEARN.grade() === 4;
  const chWord = sb => sb === 'bangla' ? tl('Lesson', 'পাঠ') : sb === 'english' ? tl('Unit', 'ইউনিট') : tl('Chapter', 'অধ্যায়');
  const chTitle = (sb, c) => sb === 'english' ? c.en : sb === 'bangla' ? c.bn : tl(c.en, c.bn);
  // which chapters the student has opened
  const seen = () => { try { return JSON.parse(localStorage.getItem('km-c4-read') || '{}'); } catch(e){ return {}; } };
  const markSeen = k => { const s = seen(); s[k] = 1; localStorage.setItem('km-c4-read', JSON.stringify(s)); };

  const css = document.createElement('style');
  css.textContent = `
  .c4box{display:flex;flex-direction:column;gap:12px}
  .c4top{display:flex;gap:10px;flex-wrap:wrap}
  .c4top .btn{flex:1 1 200px}
  .c4bar{height:8px;border-radius:99px;background:var(--line,#e6e8ef);overflow:hidden}
  .c4bar i{display:block;height:100%;background:linear-gradient(90deg,#2B8A3E,#69db7c);border-radius:99px}
  .c4list{display:flex;flex-direction:column;gap:8px}
  .c4ch{display:flex;align-items:center;gap:12px;text-align:left;width:100%;padding:12px 14px;border-radius:14px;border:1px solid var(--line,#e6e8ef);background:var(--card,#fff);color:inherit;font:inherit;cursor:pointer;transition:transform .15s,box-shadow .15s}
  .c4ch:hover{transform:translateY(-1px);box-shadow:0 6px 18px rgba(20,30,60,.08)}
  .c4ch .no{flex:none;width:38px;height:38px;border-radius:12px;display:grid;place-items:center;font-weight:800;background:#e9f7ec;color:#2B8A3E}
  .c4ch[data-done="1"] .no{background:#2B8A3E;color:#fff}
  .c4ch b{display:block;font-size:15px;line-height:1.35}
  .c4ch small{color:var(--muted,#667);font-size:12.5px}
  .c4ch .go{margin-left:auto;opacity:.5}
  .c4notes{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:9px;line-height:1.65;font-size:15.5px}
  .c4notes li::marker{color:#2B8A3E}
  .c4nav{display:flex;gap:10px;flex-wrap:wrap}
  .c4nav .btn{flex:1 1 140px}
  .c4paper{display:flex;flex-direction:column;gap:14px}
  .c4head{text-align:center;display:flex;flex-direction:column;gap:4px;padding:16px;border:2px solid var(--ink,#1b1f3b);border-radius:14px}
  .c4head h2{margin:0;font-size:19px}
  .c4head .meta{display:flex;justify-content:space-between;font-weight:700;font-size:14px;margin-top:6px}
  .c4sec{display:flex;flex-direction:column;gap:8px}
  .c4sec h3{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 10px;align-items:baseline;margin:0;font-size:16px;border-bottom:1px dashed var(--line,#ccd);padding-bottom:6px}
  .c4sec h3 span{font-size:13.5px;color:var(--muted,#667)}
  .c4stem{background:var(--soft,#f4f6fb);border-radius:12px;padding:12px 14px;line-height:1.7;font-size:15px}
  .c4q{display:grid;grid-template-columns:auto 1fr;gap:4px 10px;line-height:1.6;font-size:15px}
  .c4q .n{font-weight:800;color:#2B8A3E;min-width:22px}
  .c4q .ans{grid-column:2;display:none;background:#e9f7ec;color:#1d5e2b;border-radius:10px;padding:6px 10px;font-size:14.5px}
  .c4paper.show .c4q .ans,.c4q.open .ans{display:block}
  .c4q .rv{grid-column:2;justify-self:start;border:0;background:none;color:#2B8A3E;font:inherit;font-size:13px;font-weight:700;cursor:pointer;padding:0}
  .c4paper.show .c4q .rv{display:none}
  .c4match{display:flex;flex-wrap:wrap;gap:6px}
  .c4match span{border:1px solid var(--line,#dde);border-radius:99px;padding:4px 10px;font-size:13.5px}
  @media print{
    body *{visibility:hidden}
    .c4paper,.c4paper *{visibility:visible}
    .c4paper{position:absolute;left:0;top:0;width:100%;padding:0 12px}
    .c4paper .noprint{display:none!important}
    .c4q .rv{display:none!important}
  }`;
  document.head.appendChild(css);

  /* ---------- the Class 4 card on each subject page ---------- */
  function addBook(arg){
    if(!arg || !isC4(arg.lv)) return;
    getData().then(d => {
      if(!d || !cur || cur.view !== 'course' || cur.arg !== arg) return;
      const s = d.subjects[arg.sb]; if(!s) return;
      const read = seen(), done = s.chapters.filter(c => read[`${arg.sb}-${c.n}`]).length;
      const nv = s.chapters.reduce((a, c) => a + c.videos.length, 0) + (s.extra || []).length;
      const box = document.createElement('section');
      box.className = 'card c4box'; box.id = 'c4book';
      box.innerHTML = `
        <div class="sec-h"><span class="hi">📚</span><h2>${tl('Class 4 book (NCTB 2026)', 'চতুর্থ শ্রেণির বই (NCTB ২০২৬)')}</h2></div>
        <div class="muted">${tl(`${s.chapters.length} ${s.chapters.length === 1 ? 'chapter' : 'chapters'} with short notes and ${nv} video classes, plus a full 100-mark model test.`, `${bn(s.chapters.length)}টি ${chWord(arg.sb)}ের নোট, ${bn(nv)}টি ভিডিও ক্লাস আর ১০০ নম্বরের পূর্ণ মডেল টেস্ট।`)}</div>
        <div class="c4bar" title="${tl('Chapters read', 'পড়া অধ্যায়')}"><i style="width:${Math.round(100 * done / s.chapters.length)}%"></i></div>
        <small class="muted">${tl(`You have opened ${done} of ${s.chapters.length}`, `${bn(s.chapters.length)}টির মধ্যে ${bn(done)}টি পড়েছ`)}</small>
        <div class="c4top">${s.paper ? `<button class="btn hot" id="c4Paper">📝 ${tl('100-mark model test', '১০০ নম্বরের মডেল টেস্ট')}</button>` : ''}<button class="btn alt" id="c4Next">📖 ${done < s.chapters.length ? tl('Continue reading', 'পড়া চালিয়ে যাও') : tl('Read again', 'আবার পড়ো')}</button></div>
        <div class="c4list">${s.chapters.map(c => `<button class="c4ch" data-n="${c.n}" data-done="${read[`${arg.sb}-${c.n}`] ? 1 : 0}"><span class="no">${read[`${arg.sb}-${c.n}`] ? '✓' : bn(c.n)}</span><span><b>${E(chTitle(arg.sb, c))}</b><small>${chWord(arg.sb)} ${bn(c.n)} · 📒 ${tl('notes', 'নোট')}${c.videos.length ? ` · 🎬 ${bn(c.videos.length)}` : ''}</small></span><span class="go">›</span></button>`).join('')}</div>`;
      const hero = app.querySelector('.page-hero');
      const after = app.querySelector('.card.hello') || hero;
      if(after) after.after(box); else app.prepend(box);
      box.querySelectorAll('[data-n]').forEach(b => b.onclick = () => go('c4ch', {sb: arg.sb, n: +b.dataset.n}));
      const p = document.getElementById('c4Paper'); if(p) p.onclick = () => go('c4paper', {sb: arg.sb});
      document.getElementById('c4Next').onclick = () => { const c = s.chapters.find(c => !read[`${arg.sb}-${c.n}`]) || s.chapters[0]; go('c4ch', {sb: arg.sb, n: c.n}); };
      // the general video box: point to the chapter videos instead of "coming soon"
      const vb = document.getElementById('cVids');
      const fix = () => { if(vb && !vb.querySelector('[data-yv]') && (s.extra || []).length === 0) vb.innerHTML = `<div class="muted">${tl('Chapter-wise video classes are in the Class 4 book above: open any chapter.', 'অধ্যায়ভিত্তিক ভিডিও ক্লাস ওপরের চতুর্থ শ্রেণির বইয়ে আছে: যেকোনো অধ্যায় খোলো।')}</div>`; };
      if(vb){ setTimeout(fix, 1200); }
      if((s.extra || []).length && vb){
        const extra = document.createElement('div');
        extra.className = 'yv-grid'; extra.style.marginTop = '10px';
        extra.innerHTML = s.extra.map((v, i) => `<button class="yv" data-x="${i}"><span class="th" style="background-image:url('${thumb(v.yt)}')"></span><b>${E(v.title)}</b></button>`).join('');
        vb.after(extra);
        extra.querySelectorAll('[data-x]').forEach(b => b.onclick = () => go('watch', {yt: s.extra[+b.dataset.x].yt, list: s.extra.map(v => ({yt: v.yt, title: v.title}))}));
      }
    });
  }
  if(VIEWS.course){
    const prev = VIEWS.course;
    VIEWS.course = function(arg){ prev.apply(this, arguments); addBook(arg); };
  }

  const loadingHTML = () => `<div class="msg">${tl('Loading…', 'লোড হচ্ছে…')}</div>`;
  const failHTML = () => `<div class="msg err">${tl('Could not load the Class 4 book. Check the internet and try again.', 'চতুর্থ শ্রেণির বই লোড হয়নি। ইন্টারনেট দেখে আবার চেষ্টা করো।')}</div>`;

  /* ---------- one chapter: notes + videos ---------- */
  VIEWS.c4ch = function(arg){
    const {sb, n} = arg || {};
    app.innerHTML = loadingHTML();
    getData().then(d => {
      if(!cur || cur.view !== 'c4ch' || cur.arg !== arg) return;
      if(!d){ app.innerHTML = failHTML(); return; }
      const s = d.subjects[sb]; const i = s ? s.chapters.findIndex(c => c.n === n) : -1;
      if(i < 0){ go('home', undefined, false); return; }
      const c = s.chapters[i], pv = s.chapters[i - 1], nx = s.chapters[i + 1];
      markSeen(`${sb}-${n}`);
      const vlist = c.videos.map(v => ({yt: v.yt, title: v.title}));
      app.innerHTML = `
      <section class="page-hero" style="--c:#2B8A3E"><span class="pic">📒</span><div style="min-width:0">
        <div class="eyebrow">${tl('Class 4', 'চতুর্থ শ্রেণি')} · ${E(sb === 'english' ? s.en : tl(s.en, s.bn))} · ${chWord(sb)} ${bn(n)}</div>
        <h1>${E(chTitle(sb, c))}</h1>
        <p>${E(sb === 'english' ? c.bn : sb === 'bangla' ? c.en : (KM_LANG === 'bn' ? c.en : c.bn))}</p></div>
      </section>
      <section class="card" style="display:flex;flex-direction:column;gap:12px">
        <div class="sec-h"><span class="hi">📝</span><h2>${tl('Chapter notes', 'অধ্যায়ের নোট')}</h2></div>
        <ul class="c4notes">${c.notes.map(x => `<li>${E(x)}</li>`).join('')}</ul>
        <small class="muted">${tl('Short notes by Kumar Math, following the NCTB 2026 book. Read the textbook too.', 'NCTB ২০২৬ বই অনুসারে Kumar Math-এর সংক্ষিপ্ত নোট। পাঠ্যবইও পড়বে।')}</small>
      </section>
      ${c.videos.length ? `<section class="card" style="display:flex;flex-direction:column;gap:12px">
        <div class="sec-h"><span class="hi">🎬</span><h2>${tl('Video classes', 'ভিডিও ক্লাস')}</h2></div>
        <div class="yv-grid">${c.videos.map((v, j) => `<button class="yv" data-yv="${j}"><span class="th" style="background-image:url('${thumb(v.yt)}')"><em>${E(v.by)}</em></span><b>${E(v.title)}</b></button>`).join('')}</div>
        <small class="muted">${tl('Free lessons from Bangladeshi YouTube teachers, played inside Kumar Math.', 'বাংলাদেশি YouTube শিক্ষকদের ফ্রি ক্লাস, Kumar Math-এর ভেতরেই চলে।')}</small>
      </section>` : ''}
      <section class="card" style="display:flex;flex-direction:column;gap:12px">
        <div class="sec-h"><span class="hi">🤖</span><h2>${tl('Practise with Kumar AI', 'Kumar AI-এর সাথে অনুশীলন')}</h2></div>
        <div class="chiprow"><button id="c4Explain">${tl('Explain this chapter simply', 'অধ্যায়টা সহজ করে বোঝাও')}</button><button id="c4Quiz">${tl('Ask me 5 questions', 'আমাকে ৫টি প্রশ্ন করো')}</button><button id="c4Hard">${tl('What is hard here?', 'কঠিন জায়গা কোনটা?')}</button></div>
      </section>
      <div class="c4nav">${pv ? `<button class="btn alt" id="c4Prev">← ${E(chTitle(sb, pv))}</button>` : ''}${nx ? `<button class="btn" id="c4Nx">${E(chTitle(sb, nx))} →</button>` : (s.paper ? `<button class="btn hot" id="c4P">📝 ${tl('Take the model test', 'মডেল টেস্ট দাও')}</button>` : '')}</div>`;
      app.querySelectorAll('[data-yv]').forEach(b => b.onclick = () => go('watch', {yt: vlist[+b.dataset.yv].yt, list: vlist}));
      const name = `${tl('Class 4', 'চতুর্থ শ্রেণি')} ${sb === 'english' ? s.en : tl(s.en, s.bn)}, ${chWord(sb)} ${n}: ${chTitle(sb, c)}`;
      const ask = q => { if(window.KUMAR_AI) KUMAR_AI.askNow(q); };
      document.getElementById('c4Explain').onclick = () => ask(tl(`Explain "${name}" simply for a class 4 student in Bangladesh, with examples.`, `"${name}" চতুর্থ শ্রেণির শিক্ষার্থীর জন্য উদাহরণসহ সহজ করে বুঝিয়ে দাও।`));
      document.getElementById('c4Quiz').onclick = () => ask(tl(`Ask me 5 exam-style questions from "${name}" one by one and check my answers.`, `"${name}" থেকে পরীক্ষার মতো ৫টি প্রশ্ন একটা একটা করে করো এবং আমার উত্তর যাচাই করো।`));
      document.getElementById('c4Hard').onclick = () => ask(tl(`What do class 4 students usually find hard in "${name}"? Teach me those parts.`, `"${name}"-এ চতুর্থ শ্রেণির শিক্ষার্থীরা সাধারণত কোথায় ভুল করে? সেগুলো শিখিয়ে দাও।`));
      const to = m => go('c4ch', {sb, n: m});
      const a = document.getElementById('c4Prev'); if(a) a.onclick = () => to(pv.n);
      const b = document.getElementById('c4Nx'); if(b) b.onclick = () => to(nx.n);
      const p = document.getElementById('c4P'); if(p) p.onclick = () => go('c4paper', {sb});
    });
  };

  /* ---------- 100-mark model test ---------- */
  VIEWS.c4paper = function(arg){
    const {sb} = arg || {};
    app.innerHTML = loadingHTML();
    getData().then(d => {
      if(!cur || cur.view !== 'c4paper' || cur.arg !== arg) return;
      if(!d){ app.innerHTML = failHTML(); return; }
      const s = d.subjects[sb]; const p = s && s.paper;
      if(!p){ go('home', undefined, false); return; }
      const eng = sb === 'english';
      const num = k => eng ? String(k) : bn(k);
      let total = 0;
      const secs = p.sections.map(sec => {
        let k = 0;
        // the right-hand column of a matching question, in a fixed jumbled order
        const right = sec.match ? sec.q.filter(q => q.a).map(q => q.a) : [];
        const jumbled = right.map((x, i) => right[(i * 2 + 1) % right.length]);
        const uniq = [...new Set(jumbled.concat(right))];
        const body = sec.q.map(q => {
          if(q.stem) return `<div class="c4stem">${E(q.stem)}</div>`;
          k++; total++;
          return `<div class="c4q"><span class="n">${num(k)}.</span><span>${E(q.q)}</span><button class="rv noprint" type="button">${eng ? 'Show answer' : 'উত্তর দেখো'}</button><div class="ans">✓ ${E(q.a)}</div></div>`;
        }).join('');
        return `<section class="c4sec"><h3>${E(sec.h)}<span>${E(sec.m)}</span></h3>${sec.match ? `<div class="c4match"><b>${eng ? 'Right side:' : 'ডান পাশ:'}</b>${uniq.map(x => `<span>${E(x)}</span>`).join('')}</div>` : ''}${body}</section>`;
      }).join('');
      app.innerHTML = `
      <div class="c4paper card" id="c4P">
        <div class="c4head">
          <small>${eng ? 'Kumar Math™ · Class 4 · NCTB 2026 pattern' : 'Kumar Math™ · চতুর্থ শ্রেণি · NCTB ২০২৬ প্রশ্নের ধরন'}</small>
          <h2>${E(p.title)}</h2>
          <div class="meta"><span>${eng ? 'Time' : 'সময়'}: ${E(p.time)}</span><span>${eng ? 'Full marks' : 'পূর্ণমান'}: ${num(p.full)}</span></div>
          <small class="muted">${eng ? `${total} questions · answer all` : `মোট ${bn(total)}টি প্রশ্ন · সব প্রশ্নের উত্তর দাও`}</small>
        </div>
        <div class="c4nav noprint"><button class="btn hot" id="c4Show">👁️ ${eng ? 'Show all answers' : 'সব উত্তর দেখো'}</button><button class="btn alt" id="c4Print">🖨️ ${eng ? 'Print / save PDF' : 'প্রিন্ট / PDF'}</button><button class="btn alt" id="c4AI">🤖 ${eng ? 'Check my answer with AI' : 'AI দিয়ে উত্তর যাচাই'}</button></div>
        <div class="msg noprint">${eng ? 'Write your answers on paper first, then tap "Show answer" under each question to check.' : 'আগে খাতায় উত্তর লেখো, তারপর প্রতিটি প্রশ্নের নিচে "উত্তর দেখো" চেপে মিলিয়ে নাও।'}</div>
        ${secs}
      </div>`;
      const box = document.getElementById('c4P');
      box.querySelectorAll('.rv').forEach(b => b.onclick = () => b.parentElement.classList.toggle('open'));
      const sh = document.getElementById('c4Show');
      sh.onclick = () => { const on = box.classList.toggle('show'); sh.innerHTML = '👁️ ' + (on ? (eng ? 'Hide answers' : 'উত্তর লুকাও') : (eng ? 'Show all answers' : 'সব উত্তর দেখো')); };
      document.getElementById('c4Print').onclick = () => window.print();
      document.getElementById('c4AI').onclick = () => { if(window.KUMAR_AI) KUMAR_AI.askNow(eng ? `I am doing the Class 4 ${s.en} model test. I will send you my answer; check it, give marks and show the correct answer.` : `আমি চতুর্থ শ্রেণির ${s.bn} মডেল টেস্ট দিচ্ছি। আমি আমার উত্তর পাঠাব; তুমি যাচাই করে নম্বর দাও এবং সঠিক উত্তর দেখাও।`); };
    });
  };

  window.KM_CLASS4 = {data: getData};
})();
