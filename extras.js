/* Kumar Math extras: 3D front page (illustration, numbers, pre-order courses), footer, Founder page,
   student ID card, skills / exam targets with signed certificates. Loaded after learn.js, before ui.js.
   Everything here runs on the phone: the card and certificates are drawn on a canvas and downloaded as PNG. */
(function(){
  'use strict';
  if(typeof VIEWS === 'undefined') return;

  const API = () => (window.KM_ACCOUNT && KM_ACCOUNT.api) || null;
  const user = () => { const a = API(); return a && a.user ? a.user() : null; };
  const prof = () => { const a = API(); return (a && a.profile && a.profile()) || {}; };
  const myName = () => (prof().name || (user() && user().displayName) || '').trim();
  const WA = '8801304532777', PHONE = '+8801304532777', SITE = 'https://kumarsriprofel-hue.github.io/', APP_URL = 'https://kumarsriprofel-hue.github.io/kumar-math-hsc/';
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const hash = s => { let h = 2166136261; for(const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
  const code = (s, n) => { let h = hash(s), out = ''; const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; for(let i = 0; i < n; i++){ out += A[h % 32]; h = Math.floor(h / 32) || hash(out + s); } return out; };
  const loadImg = (src, cors) => new Promise(res => { const im = new Image(); if(cors) im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });

  /* ---------- styles ---------- */
  const css = document.createElement('style');
  css.textContent = `
/* 3D hero illustration */
.hub-hero{display:grid;grid-template-columns:minmax(0,1fr);align-items:start}
.hub-hero .art{display:none}
.hv{position:relative;perspective:1000px;margin:22px 0 34px;min-height:170px}
.hv-stage{position:relative;background:#fff;border-radius:22px;padding:10px;transform:rotateY(-10deg) rotateX(7deg) rotateZ(-1deg);transform-style:preserve-3d;
  box-shadow:0 2px 0 rgba(255,255,255,.6) inset,18px 28px 50px rgba(8,6,60,.45),4px 6px 0 rgba(0,0,0,.06)}
.hv-stage::after{content:"";position:absolute;inset:0;border-radius:22px;background:linear-gradient(115deg,rgba(255,255,255,.45),rgba(255,255,255,0) 40%);pointer-events:none}
.hv-stage img{display:block;width:100%;height:auto;border-radius:14px}
.hv-chip{position:absolute;display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:16px;background:rgba(255,255,255,.96);color:#14163A;font-size:12.5px;line-height:1.2;
  box-shadow:0 14px 28px rgba(8,6,60,.32),0 2px 0 #fff inset;transform:translateZ(60px)}
.hv-chip i{font-style:normal;width:32px;height:32px;border-radius:11px;display:grid;place-items:center;font-size:17px;background:linear-gradient(135deg,#FFE3C9,#FFC48F);box-shadow:inset 0 -3px 0 rgba(0,0,0,.08)}
.hv-chip b{display:block;font-size:13px}.hv-chip small{color:#5A5E80}
.hv-chip.c1{left:-8px;top:-18px}.hv-chip.c2{right:-8px;top:-12px}.hv-chip.c3{right:6%;bottom:-30px}
.hv-chip.c2 i{background:linear-gradient(135deg,#DCE7FF,#A9C2FF)}.hv-chip.c3 i{background:linear-gradient(135deg,#D7F7E6,#94E2B9)}
@media (prefers-reduced-motion:no-preference){
  .hv-stage{animation:hvFloat 6s ease-in-out infinite}
  .hv-chip{animation:hvBob 4.5s ease-in-out infinite}.hv-chip.c2{animation-delay:-1.5s}.hv-chip.c3{animation-delay:-3s}
}
@keyframes hvFloat{0%,100%{transform:rotateY(-10deg) rotateX(7deg) rotateZ(-1deg) translateY(0)}50%{transform:rotateY(-6deg) rotateX(4deg) rotateZ(0) translateY(-8px)}}
@keyframes hvBob{0%,100%{translate:0 0}50%{translate:0 -7px}}
@media (min-width:760px){
  .hub-hero{grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);column-gap:26px}
  .hub-hero > *:not(.hv){grid-column:1}
  .hub-hero .hv{grid-column:2;grid-row:1 / span 6;align-self:center}
}
/* numbers */
.kstats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.kstat{border-radius:18px;padding:14px 10px;text-align:center;background:var(--surface);border:1px solid color-mix(in srgb,var(--line) 70%,transparent);box-shadow:0 10px 22px rgba(20,24,70,.08),inset 0 -4px 0 color-mix(in srgb,var(--c) 30%,transparent)}
.kstat b{display:block;font-size:22px;font-weight:800;color:var(--navy);font-variant-numeric:tabular-nums}
.kstat small{color:var(--muted);font-size:11.5px;font-weight:700}
.kstat i{font-style:normal;font-size:22px;display:block;margin-bottom:2px;filter:drop-shadow(0 4px 4px rgba(0,0,0,.15))}
@media (max-width:420px){.kstats{grid-template-columns:repeat(2,minmax(0,1fr))}}
/* pre-order courses */
.crs-row{display:flex;gap:14px;overflow-x:auto;padding:6px 2px 14px;margin:-6px -2px 0;scroll-snap-type:x mandatory;scrollbar-width:none}
.crs-row::-webkit-scrollbar{display:none}
.crs{flex:0 0 250px;scroll-snap-align:start;display:flex;flex-direction:column;border-radius:22px;overflow:hidden;background:var(--surface);border:1px solid color-mix(in srgb,var(--line) 70%,transparent);box-shadow:0 12px 26px rgba(20,24,70,.1)}
.crs-th{position:relative;height:132px;display:grid;place-items:center;background:linear-gradient(135deg,var(--c),color-mix(in srgb,var(--c) 50%,#1E1B4B));overflow:hidden}
.crs-th::before{content:"";position:absolute;width:170px;height:170px;border-radius:50%;background:rgba(255,255,255,.12);right:-50px;top:-60px}
.crs-th span{font-size:58px;filter:drop-shadow(0 10px 10px rgba(0,0,0,.35));transform:perspective(400px) rotateX(10deg) rotateY(-14deg)}
.crs-tag{position:absolute;left:10px;top:10px;font-size:11px;font-weight:800;color:#fff;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.3);padding:3px 9px;border-radius:999px}
.crs-b{display:flex;flex-direction:column;gap:7px;padding:14px;flex:1}
.crs-b b{color:var(--navy);line-height:1.3}
.crs-b .meta{font-size:12.5px;color:var(--muted);font-weight:600}
.crs-b .pr{display:flex;align-items:baseline;gap:8px;margin-top:auto}
.crs-b .pr strong{font-size:20px;color:var(--ink)}
.crs-b .pr s{color:var(--muted);font-size:13px}
.crs-b .pr em{font-style:normal;font-size:11.5px;font-weight:800;color:var(--good);background:var(--good-bg);padding:2px 7px;border-radius:999px}
.crs-b .acts{display:flex;gap:8px}
.crs-b .acts .btn{flex:1;min-height:42px;padding:8px 10px;font-size:14px}
.crs-b .acts .bell{flex:0 0 44px;padding:0}
.crs-b .acts .bell[aria-pressed="true"]{background:var(--brand-soft);color:var(--brand)}
/* promo blocks (Figma: Get Student ID card) */
.promo{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:center;border-radius:24px;padding:20px;background:linear-gradient(150deg,color-mix(in srgb,var(--c) 12%,var(--surface)),var(--surface) 70%);border:1px solid color-mix(in srgb,var(--c) 25%,var(--line));box-shadow:var(--shadow-sm)}
.promo ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}
.promo li{display:flex;gap:10px;align-items:center;font-size:14.5px}
.promo li i{font-style:normal;flex:none;width:34px;height:34px;border-radius:11px;display:grid;place-items:center;background:var(--surface);box-shadow:0 6px 14px rgba(20,24,70,.12)}
.promo .pill{align-self:flex-start}
.kp-card{border-radius:20px;background:linear-gradient(180deg,#fff,color-mix(in srgb,var(--c) 8%,#fff));padding:14px 10px 6px;box-shadow:0 14px 30px rgba(20,24,70,.12),inset 0 -4px 0 color-mix(in srgb,var(--c) 20%,transparent);overflow:hidden}
.hv-stage .kp-scene{border-radius:14px;background:linear-gradient(180deg,#FBFCFF,#EEF1FB)}
@media (min-width:700px){.promo{grid-template-columns:1fr 1fr}}
/* footer */
.kf{max-width:880px;margin:0 auto;padding:22px max(16px,env(safe-area-inset-left,0px)) 28px;display:flex;flex-direction:column;gap:14px;border-top:1px solid var(--line);color:var(--muted);font-size:13.5px}
body.has-nav .kf{padding-bottom:110px}
body.has-nav main{padding-bottom:28px!important}
.kf-top{display:flex;gap:14px;align-items:center;flex-wrap:wrap;justify-content:space-between}
.kf-brand{display:flex;gap:10px;align-items:center}
.kf-brand img{width:64px;height:auto}
.kf-brand b{color:var(--navy);display:block;font-size:15px}
.kf-links{display:flex;flex-wrap:wrap;gap:8px 16px}
.kf a,.kf button.lnk{color:var(--brand);font-weight:700;text-decoration:none;background:none;border:0;padding:0;font-size:13.5px;cursor:pointer}
.kf-founder{display:flex;gap:12px;align-items:center;border-radius:16px;padding:10px 12px;background:var(--surface);border:1px solid var(--line);text-decoration:none!important}
.kf-founder img{width:44px;height:44px;border-radius:50%;object-fit:cover}
.kf-founder b{color:var(--navy);display:block}
.kf-founder small{color:var(--muted);font-weight:600}
/* founder page */
.fd-hero{position:relative;overflow:hidden;border-radius:28px;padding:26px 20px;color:#fff;background:radial-gradient(circle at 85% 20%,rgba(255,170,60,.35),transparent 40%),linear-gradient(135deg,#17153F,#3B32B8 60%,#6D5BFF);display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px;box-shadow:0 20px 44px rgba(59,50,184,.35)}
.fd-photo{width:132px;height:132px;border-radius:50%;object-fit:cover;border:5px solid rgba(255,255,255,.9);box-shadow:0 16px 34px rgba(0,0,0,.4),0 0 0 10px rgba(255,255,255,.12)}
.fd-hero h1{color:#fff;font-size:28px}
.fd-hero .role{opacity:.92;font-weight:600}
.fd-hero .chips{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
.fd-hero .chips span{font-size:12.5px;font-weight:700;padding:5px 11px;border-radius:999px;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.25)}
.fd-acts{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
.fd-acts a{display:inline-flex;align-items:center;gap:6px;text-decoration:none;font-weight:700;font-size:13.5px;padding:8px 14px;border-radius:999px;background:#fff;color:#2B2690}
.fd-acts a.hot{background:linear-gradient(135deg,#FF9A3D,#FF6A3D);color:#fff}
.skills{display:flex;flex-wrap:wrap;gap:8px}
.skills span{font-size:13.5px;font-weight:700;padding:7px 12px;border-radius:12px;background:var(--brand-soft);color:var(--brand)}
.skills span.t{background:color-mix(in srgb,#F97316 14%,var(--surface));color:var(--accent)}
.tline{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:0}
.tline li{position:relative;padding:0 0 16px 26px;border-left:2px solid var(--line);margin-left:8px}
.tline li:last-child{border-left-color:transparent}
.tline li::before{content:"";position:absolute;left:-8px;top:2px;width:14px;height:14px;border-radius:50%;background:var(--brand);box-shadow:0 0 0 4px var(--brand-soft)}
.tline b{color:var(--navy);display:block}
.tline small{color:var(--muted);font-weight:600}
.pj{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}
.pj div{border-radius:16px;padding:14px;background:var(--surface-2);border:1px solid var(--line)}
.pj b{color:var(--navy);display:block;margin-bottom:4px}
.pj small{color:var(--muted);font-size:13px;line-height:1.45}
/* student ID card, in the Kumar Math logo style: navy + orange gear with the photo where the π sits.
   Everything is sized in card-width units (cqw) so it scales like a real card */
.idc-wrap{perspective:1100px;display:flex;justify-content:center;container-type:inline-size}
.idc{position:relative;width:min(100%,460px);aspect-ratio:1.586;border-radius:5cqw;overflow:hidden;color:#fff;transform-style:preserve-3d;transition:transform .2s ease-out;container-type:inline-size;
  background:radial-gradient(circle at 18% 52%,rgba(244,121,22,.28),transparent 32%),linear-gradient(140deg,#262A72 0%,#1E205A 48%,#14163F 100%);
  box-shadow:0 30px 50px rgba(20,22,70,.45),0 2px 0 rgba(255,255,255,.2) inset;font-family:var(--font-body)}
@supports not (width:1cqw){.idc{border-radius:22px}}
.idc::before{content:"";position:absolute;inset:0;opacity:.07;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='76'%3E%3Cg fill='%23fff' font-family='Georgia,serif' font-size='17'%3E%3Ctext x='6' y='22'%3E%CF%80%3C/text%3E%3Ctext x='46' y='30'%3E%E2%88%9A%3C/text%3E%3Ctext x='86' y='18'%3E%E2%88%91%3C/text%3E%3Ctext x='22' y='62'%3E%C3%B7%3C/text%3E%3Ctext x='64' y='68'%3E%E2%88%9E%3C/text%3E%3Ctext x='100' y='54'%3E%CE%B8%3C/text%3E%3C/g%3E%3C/svg%3E");background-size:26cqw auto;pointer-events:none}
.idc::after{content:"";position:absolute;inset:0;background:linear-gradient(115deg,rgba(255,255,255,.22),rgba(255,255,255,0) 36%);pointer-events:none}
.idc-wm{position:absolute;right:-16cqw;top:-17cqw;width:56cqw;height:56cqw;opacity:.13;animation:idcSpin 40s linear infinite;pointer-events:none}
@keyframes idcSpin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.idc-wm,.idc-gear svg{animation:none}}
.idc-stripe{position:absolute;left:0;top:0;bottom:0;width:1.6cqw;background:linear-gradient(#FF9A3D,#F47916)}
.idc-top{position:absolute;left:5.5%;right:5%;top:5%;display:flex;align-items:center;gap:2.4cqw;z-index:1}
.idc-top img{height:9.5cqw;width:auto;background:#fff;border-radius:2.2cqw;padding:.6cqw 1.3cqw;box-shadow:0 1cqw 2cqw rgba(0,0,0,.2)}
.idc-top b{display:block;font-family:var(--font-logo);font-weight:700;letter-spacing:.32em;font-size:3.8cqw;line-height:1.15}
.idc-top small{display:block;letter-spacing:.28em;font-size:2.1cqw;font-weight:800;color:#FF9A3D}
.idc-yr{margin-left:auto;font-family:var(--font-logo);font-weight:700;font-size:2.4cqw;letter-spacing:.12em;padding:.8cqw 2cqw;border-radius:999px;border:1.5px solid rgba(255,154,61,.8);color:#FFB27A;white-space:nowrap}
.idc-gear{position:absolute;left:5%;top:25%;width:31cqw;height:31cqw;z-index:1}
.idc-gear svg{position:absolute;inset:0;width:100%;height:100%;filter:drop-shadow(0 1.2cqw 2cqw rgba(0,0,0,.35));animation:idcSpin 60s linear infinite}
.idc-ph{position:absolute;inset:20%;border-radius:50%;overflow:hidden;background:#fff;display:grid;place-items:center;font-family:var(--font-logo);font-size:9cqw;font-weight:700;color:#1E205A;box-shadow:0 0 0 .9cqw #fff}
.idc-ph img{width:100%;height:100%;object-fit:cover}
.idc-info{position:absolute;left:40%;right:5%;top:27%;z-index:1;min-width:0}
.idc-lb{font-size:1.9cqw;letter-spacing:.24em;font-weight:800;color:#FF9A3D;text-transform:uppercase}
.idc-nm{font-family:var(--font-logo);font-size:5.6cqw;font-weight:700;line-height:1.1;overflow-wrap:anywhere;margin:.4cqw 0 1.6cqw}
.idc-ln{font-size:2.9cqw;font-weight:600;line-height:1.35;opacity:.94;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.idc-id{display:inline-block;margin-top:1.2cqw;font-family:ui-monospace,Consolas,monospace;font-weight:800;font-size:3cqw;letter-spacing:.12em;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.22);border-radius:1.4cqw;padding:.5cqw 1.6cqw}
.idc-stats{position:absolute;left:40%;right:4%;bottom:17%;display:flex;gap:1.4cqw;flex-wrap:nowrap;z-index:1}
.idc-stats span{font-size:2.4cqw;font-weight:800;padding:.7cqw 1.7cqw;border-radius:999px;background:rgba(244,121,22,.18);border:1px solid rgba(255,154,61,.55);white-space:nowrap}
.idc-bot{position:absolute;left:0;right:0;bottom:0;height:12.5%;display:flex;justify-content:space-between;align-items:center;gap:2cqw;padding:0 4.5% 0 6%;background:#fff;color:#1E205A;font-size:2.3cqw;font-weight:800;letter-spacing:.14em;white-space:nowrap;z-index:1}
.idc-bot .idc-st{display:flex;align-items:center;gap:1.2cqw;letter-spacing:.06em}
.idc-bot .idc-st i{width:1.9cqw;height:1.9cqw;border-radius:50%;background:#22C55E;box-shadow:0 0 0 .5cqw rgba(34,197,94,.2)}
.idc-bot .tg em{font-style:normal;color:#F47916}
.idc-bar{height:5.4cqw;width:22cqw;flex:none}
@container (max-width:340px){.idc-bot .tg{display:none}}
/* skills and certificates */
.ach-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}
.ach{display:flex;flex-direction:column;gap:10px;border-radius:20px;padding:16px;background:var(--surface);border:1px solid color-mix(in srgb,var(--line) 70%,transparent);box-shadow:var(--shadow-sm)}
.ach.done{border-color:color-mix(in srgb,#F59E0B 45%,var(--line));background:linear-gradient(160deg,color-mix(in srgb,#F59E0B 12%,var(--surface)),var(--surface) 60%)}
.ach-h{display:flex;gap:12px;align-items:center}
.ach-h i{font-style:normal;flex:none;width:48px;height:48px;border-radius:16px;display:grid;place-items:center;font-size:24px;background:var(--brand-soft);box-shadow:inset 0 -4px 0 rgba(0,0,0,.06)}
.ach.done .ach-h i{background:linear-gradient(135deg,#FFE7A3,#F6B73C);box-shadow:0 8px 16px rgba(246,183,60,.4)}
.ach-h b{color:var(--navy);display:block;line-height:1.25}
.ach-h small{color:var(--muted);font-size:12.5px}
.ach .meter i{background:linear-gradient(90deg,#4F46E5,#7C5CFF)}
.ach.done .meter i{background:linear-gradient(90deg,#F59E0B,#F97316)}
.ach .row{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12.5px;font-weight:700;color:var(--muted)}
.cert-view{width:100%;border-radius:12px;box-shadow:0 18px 40px rgba(20,24,70,.25);background:#fff}
.km-toast{position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:70;background:var(--ink);color:var(--bg);padding:12px 18px;border-radius:16px;font-weight:700;box-shadow:var(--shadow-lg);max-width:min(92vw,420px);text-align:center}
`;
  document.head.appendChild(css);

  /* ---------- numbers for the front page ---------- */
  function stats(){
    const L = (window.KM_LEARN && KM_LEARN.levels) || [];
    const subjects = L.reduce((n, l) => n + l.subjects.length, 0);
    const mcq = typeof Q !== 'undefined' ? Object.values(Q).reduce((n, a) => n + a.length, 0) : 0;
    const tools = window.KM_TOOLS ? KM_TOOLS.list.length : 0;
    return [['🎓', 12, tl('classes + admission', 'ক্লাস + ভর্তি'), '#4F46E5'], ['📚', subjects, tl('subjects', 'বিষয়'), '#0EA5A4'], ['✅', mcq, tl('MCQs with answers', 'উত্তরসহ MCQ'), '#16A34A'], ['🧰', tools, tl('free tools', 'ফ্রি টুলস'), '#F97316']];
  }

  /* ---------- paid courses (pre-order). Edit them in content.json → "courses" ---------- */
  const DEFAULT_COURSES = [
    {id: 'hsc-phy', icon: '⚛️', color: '#4F46E5', en: 'HSC Physics Complete Course', bn: 'এইচএসসি পদার্থবিজ্ঞান সম্পূর্ণ কোর্স', level: 'HSC', lessons: 60, price: 1499, old: 2500, launch: 'January 2027', launchBn: 'জানুয়ারি ২০২৭'},
    {id: 'hsc-chem', icon: '🧪', color: '#0EA5A4', en: 'HSC Chemistry Complete Course', bn: 'এইচএসসি রসায়ন সম্পূর্ণ কোর্স', level: 'HSC', lessons: 55, price: 1499, old: 2500, launch: 'January 2027', launchBn: 'জানুয়ারি ২০২৭'},
    {id: 'hsc-hmath', icon: '📐', color: '#F97316', en: 'HSC Higher Math Complete Course', bn: 'এইচএসসি উচ্চতর গণিত সম্পূর্ণ কোর্স', level: 'HSC', lessons: 60, price: 1499, old: 2500, launch: 'February 2027', launchBn: 'ফেব্রুয়ারি ২০২৭'},
    {id: 'eng-adm', icon: '⚙️', color: '#DB2777', en: 'Engineering Admission (BUET, RUET, CUET, KUET)', bn: 'ইঞ্জিনিয়ারিং ভর্তি (বুয়েট, রুয়েট, চুয়েট, কুয়েট)', level: 'Admission', lessons: 80, price: 2999, old: 4500, launch: 'March 2027', launchBn: 'মার্চ ২০২৭'},
    {id: 'med-adm', icon: '🩺', color: '#16A34A', en: 'Medical Admission Course', bn: 'মেডিকেল ভর্তি কোর্স', level: 'Admission', lessons: 70, price: 2999, old: 4500, launch: 'March 2027', launchBn: 'মার্চ ২০২৭'},
    {id: 'ssc-sci', icon: '🔬', color: '#0284C7', en: 'SSC Science Complete Course', bn: 'এসএসসি বিজ্ঞান সম্পূর্ণ কোর্স', level: 'SSC', lessons: 50, price: 999, old: 1800, launch: 'February 2027', launchBn: 'ফেব্রুয়ারি ২০২৭'}
  ];
  let coursesP = null;
  const loadCourses = () => coursesP || (coursesP = fetch('content.json', {cache: 'no-cache'}).then(r => r.json()).then(j => Array.isArray(j.courses) && j.courses.length ? j.courses : DEFAULT_COURSES).catch(() => DEFAULT_COURSES));
  const taka = n => '৳' + bn(Number(n || 0).toLocaleString('en-IN'));
  let notify = []; try{ notify = JSON.parse(localStorage.getItem('km-notify') || '[]'); }catch(e){}
  function courseCard(c){
    const off = c.old && c.price ? Math.round((1 - c.price / c.old) * 100) : 0;
    return `<article class="crs" style="--c:${E(c.color || '#4F46E5')}">
      <div class="crs-th"><span aria-hidden="true">${E(c.icon || '📘')}</span><em class="crs-tag">🚀 ${tl('Launching', 'আসছে')} ${E(tl(c.launch || '', c.launchBn || c.launch || ''))}</em></div>
      <div class="crs-b"><b>${E(tl(c.en, c.bn || c.en))}</b>
        <span class="meta">${E(c.level || '')}${c.lessons ? ' · ' + tl(`${c.lessons} video lessons`, `${bn(c.lessons)}টি ভিডিও ক্লাস`) : ''} · ${tl('notes & tests', 'নোট ও টেস্ট')}</span>
        <div class="pr"><strong>${taka(c.price)}</strong>${c.old ? `<s>${taka(c.old)}</s>` : ''}${off ? `<em>${tl(`${off}% off`, `${bn(off)}% ছাড়`)}</em>` : ''}</div>
        <div class="acts"><button class="btn hot" data-pre="${E(c.id)}">${tl('Pre-order', 'প্রি-অর্ডার')}</button><button class="btn alt bell" data-bell="${E(c.id)}" aria-pressed="${notify.includes(c.id)}" aria-label="${tl('Notify me', 'আমাকে জানিও')}">🔔</button></div>
      </div></article>`;
  }
  function wireCourses(root, list){
    root.querySelectorAll('[data-pre]').forEach(b => b.onclick = () => {
      const c = list.find(x => x.id === b.dataset.pre); if(!c) return;
      const nm = myName(), u = user();
      const msg = `${tl('Hello Kumar Math! I want to pre-order', 'আসসালামু আলাইকুম, Kumar Math! আমি প্রি-অর্ডার করতে চাই')}: ${c.en} (${taka(c.price)}).` + (nm ? `\n${tl('Name', 'নাম')}: ${nm}` : '') + (prof().batch ? `\n${tl('Batch', 'ব্যাচ')}: ${prof().batch}` : '') + (u && u.email ? `\nEmail: ${u.email}` : '');
      window.open(`https://wa.me/${WA}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
    });
    root.querySelectorAll('[data-bell]').forEach(b => b.onclick = () => {
      const id = b.dataset.bell, on = !notify.includes(id);
      notify = on ? notify.concat(id) : notify.filter(x => x !== id);
      try{ localStorage.setItem('km-notify', JSON.stringify(notify)); }catch(e){}
      b.setAttribute('aria-pressed', on); toast(on ? tl('We\'ll remind you here when it launches.', 'কোর্স চালু হলে এখানে মনে করিয়ে দেব।') : tl('Reminder removed.', 'রিমাইন্ডার বন্ধ।'));
    });
  }
  function toast(t){
    const d = document.createElement('div'); d.className = 'km-toast'; d.setAttribute('role', 'status'); d.textContent = t; document.body.appendChild(d);
    setTimeout(() => d.remove(), 2800);
  }

  /* ---------- front page additions ---------- */
  const homePrev = VIEWS.home;
  VIEWS.home = function(arg){
    homePrev(arg);
    // 3D illustration inside the hero
    const hero = app.querySelector('.hub-hero');
    if(hero && !hero.querySelector('.hv')){
      const hv = document.createElement('div'); hv.className = 'hv'; hv.setAttribute('aria-hidden', 'true');
      hv.innerHTML = `<div class="hv-stage">${window.KM_PEOPLE ? KM_PEOPLE.scene('hero') : ''}</div>
        <div class="hv-chip c1"><i>🤖</i><span><b>${tl('AI tutor', 'AI শিক্ষক')}</b><small>${tl('talks with you', 'কথা বলে')}</small></span></div>
        <div class="hv-chip c2"><i>📷</i><span><b>${tl('Snap & solve', 'ছবি তুলে সমাধান')}</b><small>${tl('any book sum', 'বইয়ের যেকোনো অঙ্ক')}</small></span></div>
        <div class="hv-chip c3"><i>🏅</i><span><b>${tl('Certificates', 'সার্টিফিকেট')}</b><small>${tl('signed by the founder', 'প্রতিষ্ঠাতার স্বাক্ষরসহ')}</small></span></div>`;
      const tag = hero.querySelector('.hero-tag'); hero.insertBefore(hv, tag ? tag.nextSibling : hero.firstChild);
    }
    // numbers under the quick actions
    const quick = app.querySelector('.quick');
    if(quick){
      const st = document.createElement('section'); st.className = 'kstats'; st.setAttribute('aria-label', tl('Kumar Math in numbers', 'সংখ্যায় Kumar Math'));
      st.innerHTML = stats().map(([i, n, t, c]) => `<div class="kstat" style="--c:${c}"><i>${i}</i><b data-n="${n}">${bn(n)}${n >= 20 ? '+' : ''}</b><small>${t}</small></div>`).join('');
      quick.after(st);
    }
    // courses + student card + certificates, before the featured HSC banner
    const feat = app.querySelector('#featHsc');
    const block = document.createElement('div'); block.className = 'hub';
    block.innerHTML = `
      <section class="promo" style="--c:#0EA5A4">
        <div style="display:flex;flex-direction:column;gap:12px"><span class="pill">🤝 ${tl('Learn together', 'একসাথে শেখো')}</span><h2>${tl('Study smarter with friends and Kumar AI', 'বন্ধু আর Kumar AI-এর সাথে স্মার্টভাবে পড়ো')}</h2>
          <div class="muted" style="font-size:14.5px">${tl('Ask questions, practise together and climb the leaderboard.', 'প্রশ্ন করো, একসাথে অনুশীলন করো, লিডারবোর্ডে উঠে যাও।')}</div>
          <div class="actions" style="justify-content:flex-start"><button class="btn" id="tgAsk">🤖 ${tl('Ask Kumar AI', 'Kumar AI-কে জিজ্ঞেস করো')}</button><button class="btn alt" id="tgRes">🏆 ${tl('Leaderboard', 'লিডারবোর্ড')}</button></div></div>
        <div class="kp-card">${window.KM_PEOPLE ? KM_PEOPLE.scene('together') : ''}</div>
      </section>
      <section class="sec"><div class="rowhead"><h2>🚀 ${tl('Premium courses: pre-order', 'প্রিমিয়াম কোর্স: প্রি-অর্ডার')}</h2></div>
        <div class="muted" style="font-size:14px">${tl('Full video courses are launching soon. Pre-order now for the early-bird price.', 'পূর্ণ ভিডিও কোর্স শিগগিরই আসছে। এখনই প্রি-অর্ডার করলে আর্লি-বার্ড দাম।')}</div>
        <div class="crs-row" id="crsRow"><div class="muted">${tl('Loading…', 'লোড হচ্ছে…')}</div></div></section>
      <section class="promo" style="--c:#4F46E5">
        <div style="display:flex;flex-direction:column;gap:12px"><span class="pill">🪪 ${tl('For every student', 'সব শিক্ষার্থীর জন্য')}</span><h2>${tl('Get your Student ID card', 'তোমার স্টুডেন্ট আইডি কার্ড নাও')}</h2>
          <ul><li><i>🔐</i>${tl('Log in once and your card is ready', 'একবার লগইন করলেই কার্ড তৈরি')}</li><li><i>📊</i>${tl('Shows your class, streak and progress', 'তোমার ক্লাস, স্ট্রিক ও অগ্রগতি দেখায়')}</li><li><i>⬇️</i>${tl('Download it and share it', 'ডাউনলোড ও শেয়ার করো')}</li></ul>
          <div><button class="btn" id="toCard">🪪 ${tl('See my student card', 'আমার স্টুডেন্ট কার্ড দেখো')}</button></div></div>
        <div class="idc-wrap">${cardHTML(true)}</div>
      </section>
      <section class="promo" style="--c:#F59E0B">
        <div style="display:flex;flex-direction:column;gap:12px"><span class="pill">🏅 ${tl('Skills & certificates', 'দক্ষতা ও সার্টিফিকেট')}</span><h2>${tl('Complete a skill, earn a certificate', 'দক্ষতা অর্জন করো, সার্টিফিকেট নাও')}</h2>
          <ul><li><i>🎯</i>${tl('Set your exam target and reach it', 'পরীক্ষার লক্ষ্য ঠিক করো, পূরণ করো')}</li><li><i>✍️</i>${tl('Signed by founder Profal Kumar', 'প্রতিষ্ঠাতা প্রফেল কুমারের স্বাক্ষরসহ')}</li><li><i>⬇️</i>${tl('Download in high quality', 'হাই কোয়ালিটিতে ডাউনলোড')}</li></ul>
          <div><button class="btn hot" id="toAch">🏅 ${tl('My skills & certificates', 'আমার দক্ষতা ও সার্টিফিকেট')}</button></div></div>
        <div class="kp-card">${window.KM_PEOPLE ? KM_PEOPLE.scene('cert') : ''}</div>
      </section>`;
    if(feat) feat.before(block); else app.appendChild(block);
    document.getElementById('toCard').onclick = () => go('card');
    document.getElementById('tgAsk').onclick = () => { if(window.KUMAR_AI) KUMAR_AI.open(); };
    document.getElementById('tgRes').onclick = () => go(VIEWS.results ? 'results' : 'classes', VIEWS.results ? {tab: 'overall'} : undefined);
    document.getElementById('toAch').onclick = () => go('achieve');
    loadCourses().then(list => { const r = document.getElementById('crsRow'); if(!r) return; r.innerHTML = list.map(courseCard).join(''); wireCourses(r, list); });
    // end of the home page: welcome band with the characters, then the founder
    const endB = document.createElement('section'); endB.className = 'promo'; endB.style.setProperty('--c', '#F47A2B');
    endB.innerHTML = `<div class="kp-card">${window.KM_PEOPLE ? KM_PEOPLE.scene('end') : ''}</div>
      <div style="display:flex;flex-direction:column;gap:12px"><span class="pill">🎒 ${tl('Start today', 'আজই শুরু করো')}</span><h2>${tl('Your teacher and classmates are waiting', 'তোমার শিক্ষক ও সহপাঠীরা অপেক্ষা করছে')}</h2>
        <div class="muted" style="font-size:14.5px">${tl('Pick your class, take a quiz and earn your first certificate today.', 'ক্লাস বেছে নাও, একটা কুইজ দাও, আজই প্রথম সার্টিফিকেট নাও।')}</div>
        <div class="actions" style="justify-content:flex-start"><button class="btn hot" id="endCls">${tl('Pick my class', 'আমার ক্লাস বেছে নিই')}</button><button class="btn alt" id="endAch">🏅 ${tl('Certificates', 'সার্টিফিকেট')}</button></div></div>`;
    app.appendChild(endB);
    document.getElementById('endCls').onclick = () => go('classes');
    document.getElementById('endAch').onclick = () => go('achieve');
    // founder at the end of the home page
    const fd = document.createElement('section'); fd.className = 'promo'; fd.style.setProperty('--c', '#7C5CFF');
    fd.innerHTML = `<div style="display:flex;gap:14px;align-items:center"><img src="assets/founder.jpg" alt="" style="width:76px;height:76px;border-radius:50%;object-fit:cover;box-shadow:0 10px 22px rgba(0,0,0,.2)"><div><span class="pill">👨‍🏫 ${tl('Meet the founder', 'প্রতিষ্ঠাতা')}</span><h2 style="margin-top:6px">${tl('Profal Kumar', 'প্রফেল কুমার')}</h2><div class="muted" style="font-size:14px">${tl('Civil Engineering, RUET · teaching HSC students for 5 years', 'সিভিল ইঞ্জিনিয়ারিং, রুয়েট · ৫ বছর ধরে এইচএসসি শিক্ষার্থীদের পড়াচ্ছেন')}</div></div></div>
      <div class="actions" style="justify-content:flex-start"><button class="btn" id="toFounder">${tl('About the founder', 'প্রতিষ্ঠাতা সম্পর্কে')}</button><a class="btn alt" href="${SITE}" target="_blank" rel="noopener">🌐 ${tl('Founder website', 'প্রতিষ্ঠাতার ওয়েবসাইট')}</a></div>`;
    app.appendChild(fd);
    document.getElementById('toFounder').onclick = () => go('founder');
    const hs = app.querySelector('.hv .kp-scene'); if(hs) hs.classList.add('in');
    if(window.KM_PEOPLE) KM_PEOPLE.watch(app);
    checkAch(true);
  };

  /* ---------- footer on every screen ---------- */
  const foot = document.createElement('footer'); foot.className = 'kf';
  foot.innerHTML = `
    <div class="kf-top"><div class="kf-brand"><img src="assets/kumar-math-logo.png" alt="Kumar Math"><div><b>Kumar Math™</b><span>${tl('Be rational! Get real!', 'বি র‍্যাশনাল! গেট রিয়েল!')}</span></div></div>
      <a class="kf-founder" href="${SITE}" target="_blank" rel="noopener"><img src="assets/founder.jpg" alt=""><span><b>Profal Kumar</b><small>${tl('Founder · visit website ↗', 'প্রতিষ্ঠাতা · ওয়েবসাইট দেখো ↗')}</small></span></a></div>
    <div class="kf-links"><button class="lnk" data-f="founder">${tl('Founder', 'প্রতিষ্ঠাতা')}</button><button class="lnk" data-f="card">${tl('Student card', 'স্টুডেন্ট কার্ড')}</button><button class="lnk" data-f="achieve">${tl('Certificates', 'সার্টিফিকেট')}</button><button class="lnk" data-f="tools">${tl('Free tools', 'ফ্রি টুলস')}</button>
      <a href="${SITE}" target="_blank" rel="noopener">kumarsriprofel-hue.github.io</a><a href="https://wa.me/${WA}" target="_blank" rel="noopener">WhatsApp</a><a href="tel:${PHONE}">${tl('Call', 'কল')} 01304532777</a><a href="privacy.html" target="_blank" rel="noopener">${tl('Privacy', 'প্রাইভেসি')}</a></div>
    <div>© 2026 Kumar Math™. ${tl('All rights reserved.', 'সর্বস্বত্ব সংরক্ষিত।')} ${tl('Founded by', 'প্রতিষ্ঠাতা')} <a href="${SITE}" target="_blank" rel="noopener">Profal Kumar</a>.</div>`;
  document.getElementById('app').after(foot);
  foot.querySelectorAll('[data-f]').forEach(b => b.onclick = () => go(b.dataset.f));

  /* ---------- Founder page ---------- */
  VIEWS.founder = function(){
    const skills = ['AutoCAD', 'ETABS', 'HEC-RAS', 'PTV Vissim', 'SketchUp', 'AutoCAD Electrical & Mechanical', 'Python', 'Machine learning', 'Microsoft Excel', 'Microsoft Word', 'Microsoft PowerPoint'];
    const teach = [tl('Physics', 'পদার্থবিজ্ঞান'), tl('Chemistry', 'রসায়ন'), tl('Higher Math', 'উচ্চতর গণিত'), tl('Admission preparation', 'ভর্তি প্রস্তুতি')];
    app.innerHTML = `
    <section class="fd-hero">
      <img class="fd-photo" src="assets/founder.jpg" alt="${tl('Profal Kumar', 'প্রফেল কুমার')}" width="132" height="132">
      <div class="eyebrow" style="color:#FFD9B8">${tl('Founder of Kumar Math', 'Kumar Math-এর প্রতিষ্ঠাতা')}</div>
      <h1>${tl('Profal Kumar', 'প্রফেল কুমার')}</h1>
      <div class="role">${tl('Civil Engineering, RUET · Structural, water resources & traffic engineering', 'সিভিল ইঞ্জিনিয়ারিং, রুয়েট · স্ট্রাকচারাল, পানিসম্পদ ও ট্রাফিক ইঞ্জিনিয়ারিং')}</div>
      <div class="chips"><span>🎓 CGPA 3.77 / 4.00</span><span>👨‍🏫 ${tl('5 years teaching HSC', '৫ বছর এইচএসসি পড়ানো')}</span><span>🚀 ${tl('Founded Kumar Math in 2023', '২০২৩ সালে Kumar Math প্রতিষ্ঠা')}</span></div>
      <div class="fd-acts"><a class="hot" href="${SITE}" target="_blank" rel="noopener">🌐 ${tl('Visit website', 'ওয়েবসাইট দেখো')}</a><a href="https://wa.me/${WA}" target="_blank" rel="noopener">💬 WhatsApp</a><a href="tel:${PHONE}">📞 ${tl('Call', 'কল')}</a>
        <a href="mailto:kumarsriprofel@gmail.com">✉️ Email</a><a href="https://www.linkedin.com/in/kumarprofal3six" target="_blank" rel="noopener">in LinkedIn</a><a href="https://github.com/kumarsriprofel-hue" target="_blank" rel="noopener">⌘ GitHub</a><a href="https://www.facebook.com/profelkumer.PK/" target="_blank" rel="noopener">f Facebook</a></div>
    </section>
    <section class="card" style="display:flex;flex-direction:column;gap:10px"><div class="sec-h"><span class="hi">👋</span><h2>${tl('About', 'পরিচিতি')}</h2></div>
      <p style="margin:0">${tl('Civil Engineering undergraduate at Rajshahi University of Engineering and Technology (RUET), majoring in Structural Engineering with a minor in Water Resources Engineering.', 'রাজশাহী প্রকৌশল ও প্রযুক্তি বিশ্ববিদ্যালয়ের (রুয়েট) সিভিল ইঞ্জিনিয়ারিংয়ের শিক্ষার্থী; মেজর স্ট্রাকচারাল ইঞ্জিনিয়ারিং, মাইনর পানিসম্পদ প্রকৌশল।')}</p>
      <p style="margin:0">${tl('Loves technology and solving problems: designed multi-storied RC buildings in ETABS and AutoCAD, modelled flood risk with HEC-RAS, simulated traffic in PTV Vissim and used Python machine learning for engineering forecasting.', 'প্রযুক্তি আর সমস্যা সমাধান ভালোবাসেন: ETABS ও AutoCAD-এ বহুতল ভবনের নকশা, HEC-RAS-এ বন্যা ঝুঁকি মডেল, PTV Vissim-এ ট্রাফিক সিমুলেশন এবং পাইথন মেশিন লার্নিং দিয়ে প্রকৌশল পূর্বাভাস করেছেন।')}</p></section>
    <section class="card" style="display:flex;flex-direction:column;gap:10px"><div class="sec-h"><span class="hi">🧮</span><h2>${tl('Why Kumar Math', 'কেন Kumar Math')}</h2></div>
      <p style="margin:0">${tl('He started Kumar Math in 2023 to help HSC and university admission students in Bangladesh learn Higher Math, Physics and Chemistry the clear way: step by step, formula by formula. This app brings lectures, MCQ practice, routines, an AI tutor and free tools together for every student.', '২০২৩ সালে তিনি Kumar Math শুরু করেন, যাতে বাংলাদেশের এইচএসসি ও ভর্তি পরীক্ষার্থীরা উচ্চতর গণিত, পদার্থ ও রসায়ন পরিষ্কারভাবে শেখে: ধাপে ধাপে, সূত্র ধরে ধরে। এই অ্যাপে লেকচার, MCQ অনুশীলন, রুটিন, AI শিক্ষক আর ফ্রি টুলস সব শিক্ষার্থীর জন্য একসাথে।')}</p></section>
    <section class="card" style="display:flex;flex-direction:column;gap:12px"><div class="sec-h"><span class="hi">🛠️</span><h2>${tl('Skills', 'দক্ষতা')}</h2></div>
      <div class="skills">${teach.map(s => `<span class="t">${E(s)}</span>`).join('')}${skills.map(s => `<span>${E(s)}</span>`).join('')}</div></section>
    <section class="card" style="display:flex;flex-direction:column;gap:12px"><div class="sec-h"><span class="hi">📅</span><h2>${tl('Experience & education', 'অভিজ্ঞতা ও শিক্ষা')}</h2></div>
      <ul class="tline">
        <li><b>${tl('Founder & Teacher, Kumar Math', 'প্রতিষ্ঠাতা ও শিক্ষক, Kumar Math')}</b><small>${tl('Aug 2023 – present', 'আগস্ট ২০২৩ – বর্তমান')}</small></li>
        <li><b>GCI World 2026: Data Science Training in Python</b><small>Matsuo-Iwasawa Lab, The University of Tokyo · Sep – Nov 2026</small></li>
        <li><b>${tl('Industrial Attachment', 'ইন্ডাস্ট্রিয়াল অ্যাটাচমেন্ট')}</b><small>Rajshahi Design and Construction (RDC) · Feb – Apr 2026</small></li>
        <li><b>B.Sc. in Civil Engineering, RUET</b><small>CGPA 3.77 / 4.00 · Dec 2022 – present</small></li>
      </ul></section>
    <section class="card" style="display:flex;flex-direction:column;gap:12px"><div class="sec-h"><span class="hi">🏗️</span><h2>${tl('Projects & research', 'প্রজেক্ট ও গবেষণা')}</h2></div>
      <div class="pj">
        <div><b>Holcim HQ Dhaka: "The Breathing Ring"</b><small>Holcim Structural Excellence Awards 2026 · structure and sustainability strategy</small></div>
        <div><b>The Quiet Goodbye: Predicting Customer Churn</b><small>GCI World 2026 final assignment · Python machine learning</small></div>
        <div><b>FPTP Building, UTHM Malaysia</b><small>Design vs as-built ETABS structural study</small></div>
        <div><b>Sathmatha Intersection, Bogura</b><small>Traffic volume, level of service and signal optimisation</small></div>
        <div><b>Coastal embankment failure, Sundarbans</b><small>ICACE 2026 (CUET) paper · remote sensing, hydrodynamics and machine learning</small></div>
        <div><b>Polymer-modified bitumen pavements</b><small>International Conference on Civil Engineering 2026 (in progress)</small></div>
      </div></section>
    <a class="btn hot" href="${SITE}" target="_blank" rel="noopener" style="align-self:center">🌐 ${tl('See the full portfolio', 'পুরো পোর্টফোলিও দেখো')}: kumarsriprofel-hue.github.io</a>`;
  };

  /* ---------- student ID card ---------- */
  function cardData(sample){
    const u = user(), p = prof();
    if(sample || !u) return {name: tl('Your Name', 'তোমার নাম'), cls: tl('Class / batch', 'ক্লাস / ব্যাচ'), id: 'KM-26-XXXXXX', since: '', photo: '', init: '?', streak: 7, solved: 120, certs: 3, sample: true, yr: String(new Date().getFullYear())};
    const L = window.KM_LEARN, lv = L && L.levels.find(l => l.id === L.level());
    const g = L && L.grade && L.grade();
    const cls = [p.batch, lv ? (g ? tl(`Class ${g}`, `${bn(g)} শ্রেণি`) : tl(lv.short, lv.bn)) : ''].filter(Boolean).join(' · ') || tl('Kumar Math student', 'Kumar Math শিক্ষার্থী');
    const created = u.metadata && u.metadata.creationTime ? new Date(u.metadata.creationTime) : new Date();
    const yy = String(created.getFullYear()).slice(2);
    return {yr: String(created.getFullYear()), name: myName() || 'Student', cls, id: `KM-${yy}-${code(u.uid, 6)}`, since: created.toLocaleDateString(KM_LANG === 'bn' ? 'bn-BD' : 'en-GB', {month: 'short', year: 'numeric'}),
      photo: S.photo || u.photoURL || '', init: (myName() || '?').charAt(0).toUpperCase(), streak: window.KM_UI ? KM_UI.streak() : 1, solved: Object.keys(S.last || {}).length, certs: Object.keys(S.ach || {}).length};
  }
  // gear outline like the logo's: n teeth around a circle (also used to draw the downloadable card)
  const gearD = (cx, cy, rI, rO, n = 10) => {
    const P = Math.PI * 2 / n; let d = '';
    for(let i = 0; i < n; i++){
      const a = i * P - Math.PI / 2;
      [[a - P * .5, rI], [a - P * .37, rI], [a - P * .24, rI], [a - P * .15, rO], [a + P * .15, rO], [a + P * .24, rI], [a + P * .37, rI]]
        .forEach(([t, r], j) => { d += (i === 0 && j === 0 ? 'M' : 'L') + (cx + Math.cos(t) * r).toFixed(2) + ' ' + (cy + Math.sin(t) * r).toFixed(2) + ' '; });
    }
    return d + 'Z';
  };
  // a barcode made from the student ID (same ID, same bars)
  const barsOf = id => { const out = []; String(id).split('').forEach(ch => { let c = ch.charCodeAt(0); for(let k = 0; k < 5; k++){ out.push(1 + (c & 1) * 2); c >>= 1; } out.push(1); }); return out; };
  const barSVG = id => { let x = 0, s = ''; barsOf(id).forEach((w, i) => { if(i % 2 === 0) s += `<rect x="${x}" y="0" width="${w}" height="20"/>`; x += w + 1; }); return `<svg class="idc-bar" preserveAspectRatio="none" viewBox="0 0 ${x} 20" fill="#1E205A" aria-hidden="true">${s}</svg>`; };
  function cardHTML(sample){
    const d = cardData(sample);
    const gear = `<path d="${gearD(50, 50, 40, 49)}" fill="#F47916"/><circle cx="50" cy="50" r="31.5" fill="#fff"/>`;
    return `<div class="idc" ${sample ? 'aria-hidden="true"' : 'id="idCard"'}>
      <svg class="idc-wm" viewBox="0 0 100 100" aria-hidden="true"><path d="${gearD(50, 50, 38, 49)}" fill="#F47916"/><circle cx="50" cy="50" r="27" fill="#1E205A"/><text x="50" y="62" text-anchor="middle" font-family="Georgia,serif" font-size="34" font-weight="700" fill="#F47916">π</text></svg>
      <span class="idc-stripe"></span>
      <div class="idc-top"><img src="assets/kumar-math-logo.png" alt=""><div><b>KUMAR MATH</b><small>${tl('STUDENT ID CARD', 'স্টুডেন্ট আইডি কার্ড')}</small></div><span class="idc-yr">${E(d.yr)}</span></div>
      <div class="idc-gear"><svg viewBox="0 0 100 100" aria-hidden="true">${gear}</svg><div class="idc-ph">${d.photo ? `<img src="${E(d.photo)}" alt="" referrerpolicy="no-referrer">` : E(d.init)}</div></div>
      <div class="idc-info"><div class="idc-lb">${tl('Student', 'শিক্ষার্থী')}</div><div class="idc-nm">${E(d.name)}</div><div class="idc-ln">🎓 ${E(d.cls)}</div>${d.since ? `<div class="idc-ln">📅 ${tl('Member since', 'সদস্য')} ${E(d.since)}</div>` : ''}<div class="idc-id">${E(d.id)}</div></div>
      <div class="idc-stats"><span>🔥 ${bn(d.streak)} ${tl('days', 'দিন')}</span><span>✅ ${bn(d.solved)}</span><span>🏅 ${bn(d.certs)}</span></div>
      <div class="idc-bot"><span class="idc-st"><i></i>${tl('ACTIVE', 'সক্রিয়')}</span><span class="tg">BE RATIONAL! <em>●</em> GET REAL!</span>${barSVG(d.id)}</div></div>`;
  }
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  async function drawCard(){
    const d = cardData(false), W = 1012, H = 638, u = W / 100, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    if(document.fonts && document.fonts.ready) try{ await document.fonts.ready; }catch(e){}
    const LOGO = '"Space Grotesk", "Hind Siliguri", sans-serif', BODY = '"Plus Jakarta Sans", "Hind Siliguri", sans-serif';
    const gearAt = (x, y, s, rI, rO, fill) => { g.save(); g.translate(x, y); g.scale(s / 100, s / 100); g.fillStyle = fill; g.fill(new Path2D(gearD(50, 50, rI, rO))); g.restore(); };
    rr(g, 0, 0, W, H, 5 * u); g.clip();
    let gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#262A72'); gr.addColorStop(.48, '#1E205A'); gr.addColorStop(1, '#14163F'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    gr = g.createRadialGradient(W * .18, H * .52, 0, W * .18, H * .52, W * .32); gr.addColorStop(0, 'rgba(244,121,22,.28)'); gr.addColorStop(1, 'rgba(244,121,22,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // faint math symbols
    g.fillStyle = 'rgba(255,255,255,.07)'; g.font = `${2.2 * u}px Georgia, serif`;
    const sym = ['π', '√', '∑', '÷', '∞', 'θ'];
    for(let y = 0, r = 0; y < H; y += 6.4 * u, r++) for(let x = (r % 2) * 5 * u, k = r; x < W; x += 10 * u, k++) g.fillText(sym[k % 6], x + u, y + 4 * u);
    // big watermark gear top right
    g.globalAlpha = .13; gearAt(W - 40 * u, -17 * u, 56 * u, 38, 49, '#F47916');
    g.fillStyle = '#1E205A'; g.beginPath(); g.arc(W - 12 * u, 11 * u, 27 / 100 * 56 * u, 0, 7); g.fill();
    g.fillStyle = '#F47916'; g.font = `700 ${19 * u}px Georgia, serif`; g.textAlign = 'center'; g.fillText('π', W - 12 * u, 17.5 * u); g.textAlign = 'left'; g.globalAlpha = 1;
    // orange edge stripe
    gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#FF9A3D'); gr.addColorStop(1, '#F47916'); g.fillStyle = gr; g.fillRect(0, 0, 1.6 * u, H);
    const [logo, photo] = await Promise.all([loadImg('assets/kumar-math-logo.png'), d.photo ? loadImg(d.photo, true) : null]);
    // header
    const lh = 9.5 * u, lw = logo ? lh * .8 * logo.width / logo.height + 2.6 * u : lh;
    g.fillStyle = '#fff'; rr(g, 5.5 * u, 3.2 * u, lw, lh, 2.2 * u); g.fill();
    if(logo) g.drawImage(logo, 5.5 * u + 1.3 * u, 3.2 * u + lh * .1, lh * .8 * logo.width / logo.height, lh * .8);
    const tx0 = 5.5 * u + lw + 2.4 * u;
    g.fillStyle = '#fff'; g.font = `700 ${3.8 * u}px ${LOGO}`; if('letterSpacing' in g) g.letterSpacing = `${1.2 * u}px`; g.fillText('KUMAR MATH', tx0, 7.6 * u);
    g.fillStyle = '#FF9A3D'; g.font = `800 ${2.1 * u}px ${BODY}`; if('letterSpacing' in g) g.letterSpacing = `${.6 * u}px`; g.fillText(tl('STUDENT ID CARD', 'স্টুডেন্ট আইডি কার্ড'), tx0, 11 * u);
    if('letterSpacing' in g) g.letterSpacing = '0px';
    g.font = `700 ${2.4 * u}px ${LOGO}`; const yw = g.measureText(d.yr).width + 4 * u;
    g.strokeStyle = 'rgba(255,154,61,.8)'; g.lineWidth = 2; rr(g, W - 5 * u - yw, 5.4 * u, yw, 5 * u, 2.5 * u); g.stroke();
    g.fillStyle = '#FFB27A'; g.fillText(d.yr, W - 5 * u - yw + 2 * u, 8.8 * u);
    // the gear with the photo inside (like π in the logo)
    const gx = 5 * u, gy = .25 * H, gs = 31 * u, cx = gx + gs / 2, cy = gy + gs / 2, pr = gs * .3;
    g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 2 * u; g.shadowOffsetY = 1.2 * u; gearAt(gx, gy, gs, 40, 49, '#F47916'); g.restore();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, gs * .315, 0, 7); g.fill();
    g.save(); g.beginPath(); g.arc(cx, cy, pr, 0, 7); g.clip();
    let drawn = false;
    if(photo){ try{ g.drawImage(photo, cx - pr, cy - pr, pr * 2, pr * 2); g.getImageData(0, 0, 1, 1); drawn = true; }catch(e){ drawn = false; } }
    if(!drawn){ g.fillStyle = '#fff'; g.fillRect(cx - pr, cy - pr, pr * 2, pr * 2); g.fillStyle = '#1E205A'; g.font = `700 ${9 * u}px ${LOGO}`; g.textAlign = 'center'; g.fillText(d.init, cx, cy + 3.2 * u); g.textAlign = 'left'; }
    g.restore();
    // name and details
    const tx = .4 * W, maxW = .55 * W;
    g.fillStyle = '#FF9A3D'; g.font = `800 ${1.9 * u}px ${BODY}`; if('letterSpacing' in g) g.letterSpacing = `${.45 * u}px`; g.fillText(tl('STUDENT', 'শিক্ষার্থী'), tx, .27 * H + 2 * u); if('letterSpacing' in g) g.letterSpacing = '0px';
    let fs = 5.6 * u; g.font = `700 ${fs}px ${LOGO}`;
    while(g.measureText(d.name).width > maxW && fs > 3 * u){ fs -= 2; g.font = `700 ${fs}px ${LOGO}`; }
    g.fillStyle = '#fff'; g.fillText(d.name, tx, .27 * H + 2.4 * u + fs);
    let ly = .27 * H + 2.4 * u + fs + 4.6 * u;
    g.font = `600 ${2.9 * u}px ${BODY}`; g.globalAlpha = .94;
    const fit = s => { let t = s; while(g.measureText(t).width > maxW && t.length > 3) t = t.slice(0, -2); return t === s ? s : t + '…'; };
    g.fillText(fit('🎓 ' + d.cls), tx, ly); ly += 4 * u;
    if(d.since){ g.fillText(fit(`📅 ${tl('Member since', 'সদস্য')} ${d.since}`), tx, ly); ly += 4 * u; }
    g.globalAlpha = 1;
    g.font = `800 ${3 * u}px Consolas, ui-monospace, monospace`; if('letterSpacing' in g) g.letterSpacing = `${.36 * u}px`;
    const iw = g.measureText(d.id).width + 3.6 * u;
    g.fillStyle = 'rgba(255,255,255,.1)'; rr(g, tx, ly - 2.6 * u, iw, 5 * u, 1.4 * u); g.fill(); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#fff'; g.fillText(d.id, tx + 1.6 * u, ly + 1.1 * u); if('letterSpacing' in g) g.letterSpacing = '0px';
    // stats pills
    let x = tx; g.font = `800 ${2.4 * u}px ${BODY}`;
    [`🔥 ${bn(d.streak)} ${tl('days', 'দিন')}`, `✅ ${bn(d.solved)}`, `🏅 ${bn(d.certs)}`].forEach(s => {
      const w = g.measureText(s).width + 3.4 * u, y = H * .83 - 4.6 * u;
      g.fillStyle = 'rgba(244,121,22,.18)'; rr(g, x, y, w, 4.6 * u, 2.3 * u); g.fill(); g.strokeStyle = 'rgba(255,154,61,.55)'; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = '#fff'; g.fillText(s, x + 1.7 * u, y + 3.2 * u); x += w + 1.4 * u; });
    // white footer: status, tagline, barcode
    const fy = H * .875, fh = H - fy, my = fy + fh / 2;
    g.fillStyle = '#fff'; g.fillRect(0, fy, W, fh);
    g.fillStyle = '#22C55E'; g.beginPath(); g.arc(6 * u + .95 * u, my, .95 * u, 0, 7); g.fill();
    g.fillStyle = '#1E205A'; g.font = `800 ${2.3 * u}px ${BODY}`; g.fillText(tl('ACTIVE', 'সক্রিয়'), 6 * u + 3.1 * u, my + .85 * u);
    if('letterSpacing' in g) g.letterSpacing = `${.32 * u}px`;
    const t1 = 'BE RATIONAL! ', t2 = '● ', t3 = 'GET REAL!';
    const tw = g.measureText(t1 + t2 + t3).width; let tg = W / 2 - tw / 2 + 2 * u;
    g.fillText(t1, tg, my + .85 * u); tg += g.measureText(t1).width; g.fillStyle = '#F47916'; g.fillText(t2, tg, my + .85 * u); tg += g.measureText(t2).width; g.fillStyle = '#1E205A'; g.fillText(t3, tg, my + .85 * u);
    if('letterSpacing' in g) g.letterSpacing = '0px';
    const bars = barsOf(d.id), bw = bars.reduce((a, w) => a + w + 1, 0), bh = 6 * u, scale = Math.min(.5 * u, 22 * u / bw);
    let bx = W - 4.5 * u - bw * scale;
    bars.forEach((w, i) => { if(i % 2 === 0) g.fillRect(bx, my - bh / 2, w * scale, bh); bx += (w + 1) * scale; });
    // gloss
    gr = g.createLinearGradient(0, 0, W * .5, H * .6); gr.addColorStop(0, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    return cv;
  }
  // student's own photo for the ID card: choose / take a photo, crop to a square, keep it small (saved with the progress)
  function pickPhoto(after){
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = () => {
      const f = inp.files && inp.files[0]; if(!f) return;
      const url = URL.createObjectURL(f), im = new Image();
      im.onload = () => {
        const s = Math.min(im.naturalWidth, im.naturalHeight), size = 320, cv = document.createElement('canvas'); cv.width = cv.height = size;
        // centre crop, a little higher than centre so faces are not cut
        const sx = (im.naturalWidth - s) / 2, sy = Math.max(0, (im.naturalHeight - s) * .35);
        cv.getContext('2d').drawImage(im, sx, sy, s, s, 0, 0, size, size);
        URL.revokeObjectURL(url);
        S.photo = cv.toDataURL('image/jpeg', .82); save();
        toast(tl('Photo added to your card.', 'কার্ডে তোমার ছবি যোগ হয়েছে।'));
        after && after();
      };
      im.onerror = () => { URL.revokeObjectURL(url); toast(tl('Could not open that photo.', 'ছবিটি খোলা গেল না।')); };
      im.src = url;
    };
    inp.click();
  }
  function downloadCanvas(cv, name){
    const a = document.createElement('a');
    cv.toBlob(b => { a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }, 'image/png');
  }
  async function shareCanvas(cv, name, text){
    const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
    const file = new File([blob], name, {type: 'image/png'});
    if(navigator.canShare && navigator.canShare({files: [file]})){ try{ await navigator.share({files: [file], text}); return; }catch(e){ if(e && e.name === 'AbortError') return; } }
    downloadCanvas(cv, name);
  }
  function tilt(el){
    if(!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    el.onpointermove = e => { const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; el.style.transform = `rotateY(${x * 16}deg) rotateX(${-y * 12}deg)`; };
    el.onpointerleave = () => { el.style.transform = ''; };
  }
  VIEWS.card = function(){
    if(!user()){
      app.innerHTML = `<section class="page-hero" style="--c:#4F46E5"><span class="pic">🪪</span><div><div class="eyebrow">${tl('Student card', 'স্টুডেন্ট কার্ড')}</div><h1>${tl('Log in to get your card', 'কার্ড পেতে লগইন করো')}</h1></div></section>
        <div class="idc-wrap">${cardHTML(true)}</div>
        <section class="card" style="display:flex;flex-direction:column;gap:12px;align-items:flex-start"><div class="muted">${tl('Your Kumar Math student ID card is made automatically when you log in with Google.', 'Google দিয়ে লগইন করলেই তোমার Kumar Math স্টুডেন্ট আইডি কার্ড তৈরি হবে।')}</div>${VIEWS.login ? `<button class="btn hot" id="cLogin">${tl('Log in', 'লগইন করো')}</button>` : ''}</section>`;
      const b = document.getElementById('cLogin'); if(b) b.onclick = () => go('login');
      return;
    }
    checkAch(false);
    app.innerHTML = `<section class="page-hero" style="--c:#4F46E5"><span class="pic">🪪</span><div><div class="eyebrow">Kumar Math™</div><h1>${tl('My student ID card', 'আমার স্টুডেন্ট আইডি কার্ড')}</h1><p>${tl('Tilt it, download it, share it.', 'নাড়িয়ে দেখো, ডাউনলোড ও শেয়ার করো।')}</p></div></section>
      <div class="idc-wrap">${cardHTML(false)}</div>
      <div class="actions" style="justify-content:center"><button class="btn" id="cPh">📷 ${S.photo ? tl('Change my photo', 'ছবি বদলাও') : tl('Upload my photo', 'আমার ছবি দাও')}</button>${S.photo ? `<button class="btn alt" id="cPhX">${tl('Remove photo', 'ছবি সরাও')}</button>` : ''}</div>
      <div class="actions" style="justify-content:center"><button class="btn hot" id="cDl">⬇️ ${tl('Download card', 'কার্ড ডাউনলোড')}</button><button class="btn alt" id="cSh">📤 ${tl('Share', 'শেয়ার')}</button><button class="btn alt" id="cAch">🏅 ${tl('My certificates', 'আমার সার্টিফিকেট')}</button></div>
      <div class="msg" style="text-align:center">${tl('Change your name or batch in your profile; the card updates by itself.', 'নাম বা ব্যাচ বদলাতে প্রোফাইলে যাও; কার্ড নিজে থেকেই বদলাবে।')}</div>`;
    tilt(document.getElementById('idCard'));
    document.getElementById('cPh').onclick = () => pickPhoto(() => VIEWS.card());
    const px = document.getElementById('cPhX'); if(px) px.onclick = () => { delete S.photo; save(); toast(tl('Photo removed.', 'ছবি সরানো হয়েছে।')); VIEWS.card(); };
    const d = cardData(false);
    document.getElementById('cDl').onclick = async () => downloadCanvas(await drawCard(), `KumarMath-StudentCard-${d.id}.png`);
    document.getElementById('cSh').onclick = async () => shareCanvas(await drawCard(), `KumarMath-StudentCard-${d.id}.png`, tl('My Kumar Math student card', 'আমার Kumar Math স্টুডেন্ট কার্ড') + ' · ' + APP_URL);
    document.getElementById('cAch').onclick = () => go('achieve');
  };
  // card on the profile page too
  if(VIEWS.profile){
    const profPrev = VIEWS.profile;
    VIEWS.profile = function(){
      profPrev.apply(this, arguments);
      if(!user()) return;
      const s = document.createElement('section'); s.className = 'card'; s.style.cssText = 'display:flex;flex-direction:column;gap:14px';
      s.innerHTML = `<div class="sec-h"><span class="hi">🪪</span><h2>${tl('My student card', 'আমার স্টুডেন্ট কার্ড')}</h2></div><div class="idc-wrap">${cardHTML(false)}</div>
        <div class="actions" style="justify-content:flex-start"><button class="btn alt" id="pPhoto">📷 ${S.photo ? tl('Change my photo', 'ছবি বদলাও') : tl('Upload my photo', 'আমার ছবি দাও')}</button><button class="btn" id="pCard">${tl('Open & download', 'খোলো ও ডাউনলোড')}</button><button class="btn hot" id="pAch">🏅 ${tl('Skills & certificates', 'দক্ষতা ও সার্টিফিকেট')}</button></div>`;
      const first = app.querySelector('.who'); if(first) first.after(s); else app.prepend(s);
      tilt(s.querySelector('.idc'));
      document.getElementById('pCard').onclick = () => go('card');
      document.getElementById('pPhoto').onclick = () => pickPhoto(() => VIEWS.profile());
      document.getElementById('pAch').onclick = () => go('achieve');
    };
  }

  /* ---------- skills, learning goals, exam target ---------- */
  const histAI = () => (S.history || []).filter(h => /\(AI\)/.test(h.title || ''));
  const paper = (s, p) => typeof groupStats === 'function' ? groupStats(chaptersOf(s, p)) : {total: 0, right: 0, tried: 0};
  function achList(){
    const tried = Object.keys(S.last || {}).length, right = Object.values(S.last || {}).filter(Boolean).length;
    const best = (S.history || []).filter(h => h.total >= 10).reduce((m, h) => Math.max(m, h.right / h.total * 100), 0);
    const bestTest = (S.history || []).filter(h => h.total >= 20).reduce((m, h) => Math.max(m, h.right / h.total * 100), 0);
    const chBest = typeof subjChapters === 'function' ? [...subjChapters('phy'), ...subjChapters('chem')].reduce((m, id) => { const s = chStats(id); return Math.max(m, s.total ? s.right / s.total * 100 : 0); }, 0) : 0;
    const aiq = S.aiq || {};
    const aiGood = Object.values(aiq).reduce((n, v) => n + v, 0);
    const streak = window.KM_UI ? KM_UI.streak() : 0;
    const T = S.target || null;
    const list = [
      {id: 'q20', icon: '🌱', en: 'Getting Started', bn: 'শুরুর ধাপ', d: tl('Answer 20 practice questions', '২০টি অনুশীলনী প্রশ্নের উত্তর দাও'), cur: tried, goal: 20, cert: 'answering their first 20 practice questions on Kumar Math'},
      {id: 'q100', icon: '💪', en: 'Practice Champion', bn: 'অনুশীলন চ্যাম্পিয়ন', d: tl('Answer 100 practice questions', '১০০টি প্রশ্নের উত্তর দাও'), cur: tried, goal: 100, cert: 'answering 100 practice questions on Kumar Math'},
      {id: 'acc80', icon: '🎯', en: 'Accuracy Star', bn: 'নির্ভুলতার তারকা', d: tl('Keep 80%+ correct over at least 50 answers', 'অন্তত ৫০টি উত্তরে ৮০%+ সঠিক রাখো'), cur: tried >= 50 ? Math.round(right / tried * 100) : Math.min(79, Math.round(tried / 50 * 79)), goal: 80, unit: '%', cert: 'keeping 80% or more answers correct across their practice'},
      {id: 'chmaster', icon: '📖', en: 'Chapter Master', bn: 'অধ্যায় মাস্টার', d: tl('Get every question right in one chapter', 'একটি অধ্যায়ের সব প্রশ্ন সঠিক করো'), cur: Math.round(chBest), goal: 100, unit: '%', cert: 'answering every question of a chapter correctly'},
      ...[['phy', 1, 'Physics 1st Paper Skill', 'পদার্থবিজ্ঞান ১ম পত্র দক্ষতা'], ['phy', 2, 'Physics 2nd Paper Skill', 'পদার্থবিজ্ঞান ২য় পত্র দক্ষতা'], ['chem', 1, 'Chemistry 1st Paper Skill', 'রসায়ন ১ম পত্র দক্ষতা'], ['chem', 2, 'Chemistry 2nd Paper Skill', 'রসায়ন ২য় পত্র দক্ষতা']]
        .map(([s, p, en, b]) => { const g = paper(s, p), need = Math.ceil(g.total * .8); return {id: `${s}${p}`, icon: s === 'phy' ? '⚛️' : '🧪', en, bn: b, d: tl('Get 80% of all its questions right', 'এর সব প্রশ্নের ৮০% সঠিক করো'), cur: g.right, goal: need || 1, cert: `mastering ${en.replace(' Skill', '')} (HSC) with 80% or more correct answers`}; }),
      {id: 'test80', icon: '🏆', en: 'Test Topper', bn: 'টেস্ট টপার', d: tl('Score 80%+ in a test of 20+ questions', '২০+ প্রশ্নের টেস্টে ৮০%+ পাও'), cur: Math.round(bestTest), goal: 80, unit: '%', cert: 'scoring 80% or more in a full test'},
      {id: 'ai5', icon: '🤖', en: 'AI Quiz Explorer', bn: 'AI কুইজ এক্সপ্লোরার', d: tl('Pass 5 AI quizzes with 70%+', '৭০%+ নম্বরে ৫টি AI কুইজ পাস করো'), cur: aiGood, goal: 5, cert: 'passing 5 AI practice quizzes with 70% or more'},
      {id: 'routine30', icon: '🗓️', en: '30-Day Routine Finisher', bn: '৩০ দিনের রুটিন সম্পন্ন', d: tl('Finish the 30-day study routine', '৩০ দিনের রুটিন শেষ করো'), cur: Object.keys(S.done || {}).length, goal: 30, cert: 'completing the 30-day HSC study routine'},
      {id: 'streak7', icon: '🔥', en: '7-Day Streak', bn: '৭ দিনের স্ট্রিক', d: tl('Study 7 days in a row', 'টানা ৭ দিন পড়ো'), cur: streak, goal: 7, cert: 'studying 7 days in a row'}
    ];
    // a skill for each subject the student has passed AI quizzes in
    Object.entries(aiq).forEach(([subj, n]) => list.push({id: 'sk-' + code(subj, 5), icon: '⭐', en: `${subj} Skill`, bn: `${subj} দক্ষতা`, d: tl(`Pass 3 AI quizzes in ${subj} with 70%+`, `${subj}-এ ৭০%+ নম্বরে ৩টি AI কুইজ পাস করো`), cur: n, goal: 3, cert: `building ${subj} skills by passing 3 AI quizzes with 70% or more`}));
    if(T && T.pct) list.unshift({id: 'target-' + code(T.name + T.pct, 4), icon: '🎯', en: `Target reached: ${T.name || 'My exam'}`, bn: `লক্ষ্য পূরণ: ${T.name || 'আমার পরীক্ষা'}`, d: tl(`Score ${T.pct}%+ in a test of 10+ questions`, `১০+ প্রশ্নের টেস্টে ${bn(T.pct)}%+ পাও`), cur: Math.round(best), goal: T.pct, unit: '%', target: true, cert: `reaching their exam target of ${T.pct}% for ${T.name || 'their exam'}`});
    list.forEach(a => { a.done = a.cur >= a.goal; });
    return list;
  }
  function checkAch(quiet){
    S.ach = S.ach || {};
    let fresh = [];
    achList().forEach(a => { if(a.done && !S.ach[a.id]){ S.ach[a.id] = {t: Date.now(), en: a.en, cert: a.cert}; fresh.push(a); } });
    if(fresh.length){ try{ save(); }catch(e){} if(!quiet || fresh.length) toast(tl(`🎉 Certificate unlocked: ${fresh[0].en}`, `🎉 নতুন সার্টিফিকেট: ${fresh[0].bn}`)); }
    return fresh;
  }
  // count passed AI quizzes per subject when a result screen opens
  const goPrev = window.go;
  window.go = function(view){
    const r = goPrev.apply(this, arguments);
    try{
      if(view === 'result' && typeof quiz !== 'undefined' && quiz && quiz.qs && quiz.qs[0] && quiz.qs[0].ai && !quiz._counted){
        quiz._counted = true;
        const right = quiz.qs.filter((q, j) => quiz.picks[j] === q.a).length;
        if(right / quiz.qs.length >= .7){ const subj = String(quiz.qs[0].label || 'Subject').replace(/\s*·\s*AI$/, ''); S.aiq = S.aiq || {}; S.aiq[subj] = (S.aiq[subj] || 0) + 1; save(); }
      }
      if(view === 'result') checkAch(false);
    }catch(e){}
    return r;
  };

  VIEWS.achieve = function(){
    checkAch(true);
    const list = achList(), done = list.filter(a => a.done).length, T = S.target || {};
    app.innerHTML = `
    <section class="page-hero" style="--c:#D97706"><span class="pic">🏅</span><div><div class="eyebrow">${tl('Skills & certificates', 'দক্ষতা ও সার্টিফিকেট')}</div>
      <h1>${tl(`${done} of ${list.length} completed`, `${bn(list.length)}টির মধ্যে ${bn(done)}টি সম্পন্ন`)}</h1><p>${tl('Complete a skill to unlock a Kumar Math certificate signed by the founder.', 'দক্ষতা সম্পন্ন করলে প্রতিষ্ঠাতার স্বাক্ষরসহ Kumar Math সার্টিফিকেট পাবে।')}</p></div></section>
    <section class="card xform"><div class="sec-h"><span class="hi">🎯</span><h2>${tl('My exam target', 'আমার পরীক্ষার লক্ষ্য')}</h2></div>
      <div class="xrow"><div class="field"><label for="tgName">${tl('Exam', 'পরীক্ষা')}</label><input id="tgName" maxlength="60" value="${E(T.name || '')}" placeholder="${tl('e.g. HSC 2027 test exam', 'যেমন: HSC ২০২৭ টেস্ট পরীক্ষা')}"></div>
        <div class="field" style="flex:0 1 140px"><label for="tgPct">${tl('Target score %', 'লক্ষ্য নম্বর %')}</label><input id="tgPct" type="number" min="40" max="100" inputmode="numeric" value="${E(T.pct || '')}" placeholder="80"></div>
        <button class="btn" id="tgSave">${tl('Save target', 'লক্ষ্য সেভ করো')}</button></div>
      <div class="msg">${tl('Reach it in any practice test of 10+ questions to earn a "Target reached" certificate.', '১০+ প্রশ্নের যেকোনো টেস্টে লক্ষ্য পূরণ করলে "লক্ষ্য পূরণ" সার্টিফিকেট পাবে।')}</div></section>
    <div class="ach-grid">${list.map(a => `<div class="ach ${a.done ? 'done' : ''}">
      <div class="ach-h"><i>${a.icon}</i><div style="min-width:0"><b>${E(tl(a.en, a.bn))}</b><small>${E(a.d)}</small></div></div>
      <span class="meter"><i style="width:${Math.max(2, Math.min(100, a.cur / a.goal * 100))}%"></i></span>
      <div class="row"><span>${bn(Math.min(a.cur, a.goal))}${a.unit || ''} / ${bn(a.goal)}${a.unit || ''}</span>${a.done ? `<button class="btn hot" data-cert="${E(a.id)}" style="min-height:38px;padding:6px 12px">🎓 ${tl('Certificate', 'সার্টিফিকেট')}</button>` : `<span>${tl('in progress', 'চলছে')}</span>`}</div></div>`).join('')}</div>
    <div class="msg">${tl('Skills come from your practice on this app. Log in so they are saved to your account.', 'দক্ষতাগুলো এই অ্যাপে তোমার অনুশীলন থেকে হিসাব হয়। লগইন করলে অ্যাকাউন্টে সেভ থাকবে।')}</div>`;
    document.getElementById('tgSave').onclick = () => {
      const name = document.getElementById('tgName').value.trim().slice(0, 60), pct = Math.round(Number(document.getElementById('tgPct').value));
      if(!(pct >= 40 && pct <= 100)) { toast(tl('Choose a target between 40 and 100%.', '৪০ থেকে ১০০%-এর মধ্যে লক্ষ্য দাও।')); return; }
      S.target = {name, pct}; save(); toast(tl('Target saved. You can do it!', 'লক্ষ্য সেভ হয়েছে। তুমি পারবে!')); VIEWS.achieve();
    };
    app.querySelectorAll('[data-cert]').forEach(b => b.onclick = () => go('cert', {id: b.dataset.cert}));
  };

  /* ---------- certificate ---------- */
  async function drawCert(a, name, when){
    const W = 2000, H = 1414, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    try{ await Promise.all(['700 60px Cinzel', '400 60px "Great Vibes"', '600 40px "Plus Jakarta Sans"'].map(f => document.fonts.load(f))); }catch(e){}
    const [logo, sig, ph] = await Promise.all([loadImg('assets/kumar-math-logo.png'), loadImg('assets/signature.png'), loadImg('assets/founder.jpg')]);
    // paper
    let gr = g.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, W * .7); gr.addColorStop(0, '#FFFEFA'); gr.addColorStop(1, '#F5EEDC'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // guilloche watermark
    g.save(); g.globalAlpha = .07; g.strokeStyle = '#2B2690'; g.lineWidth = 1.4;
    for(let k = 0; k < 36; k++){ g.beginPath(); for(let t = 0; t <= Math.PI * 2 + .01; t += .02){ const r = 330 + 60 * Math.sin(6 * t + k * .35); const x = W / 2 + r * Math.cos(t), y = H / 2 + 20 + r * .62 * Math.sin(t); t ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    g.restore();
    // borders
    g.fillStyle = '#1E1B5E'; g.fillRect(0, 0, W, 34); g.fillRect(0, H - 34, W, 34); g.fillRect(0, 0, 34, H); g.fillRect(W - 34, 0, 34, H);
    g.strokeStyle = '#C9A14A'; g.lineWidth = 6; g.strokeRect(62, 62, W - 124, H - 124);
    g.strokeStyle = '#1E1B5E'; g.lineWidth = 2; g.strokeRect(80, 80, W - 160, H - 160);
    // corner ornaments
    const corner = (x, y, sx, sy) => { g.save(); g.translate(x, y); g.scale(sx, sy); g.fillStyle = '#C9A14A';
      g.beginPath(); g.moveTo(0, 0); g.lineTo(150, 0); g.lineTo(150, 14); g.lineTo(14, 14); g.lineTo(14, 150); g.lineTo(0, 150); g.closePath(); g.fill();
      g.fillStyle = '#FF7A1A'; g.beginPath(); g.moveTo(34, 34); g.lineTo(90, 34); g.lineTo(34, 90); g.closePath(); g.fill(); g.restore(); };
    corner(96, 96, 1, 1); corner(W - 96, 96, -1, 1); corner(96, H - 96, 1, -1); corner(W - 96, H - 96, -1, -1);
    // header
    if(logo){ const lw = 300, lh = lw * logo.height / logo.width; g.drawImage(logo, W / 2 - lw / 2, 120, lw, lh); }
    g.textAlign = 'center'; g.fillStyle = '#1E1B5E'; g.font = '700 92px Cinzel, Georgia, serif'; g.fillText('CERTIFICATE', W / 2, 470);
    g.fillStyle = '#C9A14A'; g.font = '700 40px Cinzel, Georgia, serif'; g.fillText('O F   A C H I E V E M E N T', W / 2, 530);
    g.fillStyle = '#444'; g.font = '500 34px "Plus Jakarta Sans", sans-serif'; g.fillText('This certificate is proudly presented to', W / 2, 615);
    // name
    let fs = 130; g.font = `400 ${fs}px "Great Vibes", "Hind Siliguri", cursive`; while(g.measureText(name).width > 1300 && fs > 70){ fs -= 4; g.font = `400 ${fs}px "Great Vibes", "Hind Siliguri", cursive`; }
    g.fillStyle = '#1E1B5E'; g.fillText(name, W / 2, 760);
    gr = g.createLinearGradient(W / 2 - 520, 0, W / 2 + 520, 0); gr.addColorStop(0, 'rgba(201,161,74,0)'); gr.addColorStop(.5, '#C9A14A'); gr.addColorStop(1, 'rgba(201,161,74,0)');
    g.fillStyle = gr; g.fillRect(W / 2 - 520, 790, 1040, 4);
    // achievement text (wrapped)
    g.fillStyle = '#333'; g.font = '500 36px "Plus Jakarta Sans", sans-serif';
    const words = `for successfully earning the skill “${a.en}” by ${a.cert}.`.split(' '); let line = '', y = 870;
    words.forEach(w => { const t = line ? line + ' ' + w : w; if(g.measureText(t).width > 1350){ g.fillText(line, W / 2, y); line = w; y += 52; } else line = t; }); g.fillText(line, W / 2, y);
    // seal
    const sx = W / 2, sy = 1150;
    g.save(); g.translate(sx, sy); g.fillStyle = '#C9A14A';
    g.beginPath(); for(let i = 0; i < 48; i++){ const r = i % 2 ? 112 : 128, t = i / 48 * Math.PI * 2; i ? g.lineTo(r * Math.cos(t), r * Math.sin(t)) : g.moveTo(r * Math.cos(t), r * Math.sin(t)); } g.closePath(); g.fill();
    g.fillStyle = '#1E1B5E'; g.beginPath(); g.arc(0, 0, 100, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#E9CF8E'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 86, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#E9CF8E'; g.font = '700 24px Cinzel, Georgia, serif'; g.fillText('KUMAR MATH', 0, -22); g.font = '700 54px Georgia, serif'; g.fillText('★', 0, 32); g.font = '700 20px Cinzel, Georgia, serif'; g.fillText('VERIFIED', 0, 64);
    g.restore();
    // date (left) and signature (right)
    const d = new Date(when || Date.now()).toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric'});
    g.fillStyle = '#1E1B5E'; g.font = '600 38px "Plus Jakarta Sans", sans-serif'; g.fillText(d, 520, 1180);
    g.fillStyle = '#1E1B5E'; g.fillRect(340, 1200, 360, 3); g.fillStyle = '#555'; g.font = '600 28px "Plus Jakarta Sans", sans-serif'; g.fillText('Date', 520, 1240);
    if(sig){ const sw = 250, sh = sw * sig.height / sig.width; g.drawImage(sig, 1480 - sw / 2, 1195 - sh + 30, sw, sh); }
    g.fillStyle = '#1E1B5E'; g.fillRect(1300, 1200, 360, 3); g.font = '700 30px "Plus Jakarta Sans", sans-serif'; g.fillText('Profal Kumar', 1480, 1240);
    g.fillStyle = '#555'; g.font = '600 24px "Plus Jakarta Sans", sans-serif'; g.fillText('Founder, Kumar Math', 1480, 1274);
    // footer
    const u = user(), id = 'KMC-' + code((u ? u.uid : name) + a.id, 4) + '-' + code(a.id + (u ? u.uid : name), 4);
    g.fillStyle = '#777'; g.font = '600 22px "Plus Jakarta Sans", sans-serif';
    g.fillText(`Certificate ID ${id}  ·  Kumar Math™  ·  kumarsriprofel-hue.github.io/kumar-math-hsc`, W / 2, H - 110);
    g.textAlign = 'left';
    return {cv, id};
  }
  VIEWS.cert = async function({id} = {}){
    const a = achList().find(x => x.id === id), saved = (S.ach || {})[id];
    if(!a || !(a.done || saved)){ go('achieve', undefined, false); return; }
    const nm = myName();
    app.innerHTML = `<section class="page-hero" style="--c:#D97706"><span class="pic">🎓</span><div><div class="eyebrow">${tl('Certificate', 'সার্টিফিকেট')}</div><h1>${E(tl(a.en, a.bn))}</h1></div></section>
      ${nm ? '' : `<section class="card xform"><div class="field"><label for="crName">${tl('Name on the certificate', 'সার্টিফিকেটে নাম')}</label><input id="crName" maxlength="60" placeholder="${tl('Your full name', 'তোমার পুরো নাম')}"></div><div class="msg">${tl('Log in to have your account name added automatically.', 'লগইন করলে অ্যাকাউন্টের নাম নিজে থেকে বসবে।')}</div><button class="btn" id="crGo">${tl('Make certificate', 'সার্টিফিকেট তৈরি করো')}</button></section>`}
      <div id="crBox"><div class="muted">${tl('Preparing your certificate…', 'সার্টিফিকেট তৈরি হচ্ছে…')}</div></div>`;
    const make = async name => {
      const {cv, id: cid} = await drawCert(a, name, saved && saved.t);
      const box = document.getElementById('crBox'); if(!box) return;
      box.innerHTML = ''; const img = new Image(); img.className = 'cert-view'; img.alt = tl('Your certificate', 'তোমার সার্টিফিকেট'); img.src = cv.toDataURL('image/jpeg', .9); box.appendChild(img);
      const acts = document.createElement('div'); acts.className = 'actions'; acts.style.cssText = 'justify-content:center;margin-top:14px';
      acts.innerHTML = `<button class="btn hot" id="crDl">⬇️ ${tl('Download certificate', 'সার্টিফিকেট ডাউনলোড')}</button><button class="btn alt" id="crSh">📤 ${tl('Share', 'শেয়ার')}</button>`;
      box.appendChild(acts);
      const fn = `KumarMath-Certificate-${cid}.png`;
      document.getElementById('crDl').onclick = () => downloadCanvas(cv, fn);
      document.getElementById('crSh').onclick = () => shareCanvas(cv, fn, tl(`I earned the "${a.en}" certificate on Kumar Math!`, `আমি Kumar Math-এ "${a.bn}" সার্টিফিকেট পেয়েছি!`) + ' ' + APP_URL);
    };
    if(nm) make(nm);
    else document.getElementById('crGo').onclick = () => { const v = document.getElementById('crName').value.trim(); if(v) make(v); };
  };

  window.KM_EXTRAS = {achList, checkAch, drawCard, drawCert};
})();
