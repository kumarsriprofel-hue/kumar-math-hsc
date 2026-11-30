/* Kumar Math Community: one group chat for every student, the teacher and Kumar AI,
   plus 24-hour stories (like Instagram) for progress, teaching tips and teacher announcements.
   Data lives in Firestore: chat (messages), stories, media (full photos / voice notes, loaded only when opened),
   chatMute (teacher's mute list). Songs are original tunes made in the browser (no copyright, no download). */
(function(){
  'use strict';
  if(typeof VIEWS === 'undefined') return;
  const A = () => window.KM_ACCOUNT && KM_ACCOUNT.api;
  const DB = () => A() && A().db;
  const ME = () => A() && A().user && A().user();
  const PROF = () => (A() && A().profile && A().profile()) || {};
  const TEACHER = () => !!(A() && A().isTeacher && A().isTeacher());
  const TS = () => firebase.firestore.FieldValue.serverTimestamp();
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const myName = () => (PROF().name || (ME() && ME().displayName) || 'Student').trim().slice(0, 40);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DAY = 864e5;
  const hue = s => { let h = 0; for(const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  const initial = n => (String(n || '?').trim().charAt(0) || '?').toUpperCase();
  const avatar = (name, role, cls = '') => role === 'ai' ? `<span class="cm-av ai ${cls}">🤖</span>` : role === 'teacher' ? `<span class="cm-av t ${cls}">π</span>` : `<span class="cm-av ${cls}" style="--h:${hue(name)}">${E(initial(name))}</span>`;
  const msOf = v => v && v.toMillis ? v.toMillis() : (typeof v === 'number' ? v : Date.now());
  const ago = ms => { const s = Math.max(1, (Date.now() - ms) / 1000); return s < 60 ? tl('now', 'এখন') : s < 3600 ? bn(Math.floor(s / 60)) + tl('m', ' মি') : s < DAY / 1000 ? bn(Math.floor(s / 3600)) + tl('h', ' ঘ') : bn(Math.floor(s / 86400)) + tl('d', ' দিন'); };
  const clock = ms => new Date(ms).toLocaleTimeString(KM_LANG === 'bn' ? 'bn-BD' : 'en-GB', {hour: 'numeric', minute: '2-digit'});
  const dayName = ms => { const d = new Date(ms), t = new Date(); const y = new Date(Date.now() - DAY); return d.toDateString() === t.toDateString() ? tl('Today', 'আজ') : d.toDateString() === y.toDateString() ? tl('Yesterday', 'গতকাল') : d.toLocaleDateString(KM_LANG === 'bn' ? 'bn-BD' : 'en-GB', {day: 'numeric', month: 'short'}); };
  function toast(t){ const d = document.createElement('div'); d.className = 'cm-toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2600); }
  // simple word filter (the teacher can still delete anything)
  const BAD = /\b(fuck|shit|bitch|bastard|asshole|dick|slut|whore)\b|চুদ|মাগি|খানকি|শুয়োর|হারামি|বাল\b/i;
  const PHONE = /(\+?88)?0?1[3-9]\d{8}/;

  /* ================= songs: original tunes made with WebAudio ================= */
  const SONGS = [
    {id: 'lofi', en: 'Lo-fi Focus', bn: 'লো-ফাই ফোকাস', bpm: 76, ch: [[57, 60, 64, 67], [53, 57, 60, 64], [48, 52, 55, 59], [55, 59, 62, 65]], st: {pad: 1, arp: 0, bass: 1, kick: 1, hat: 1, snare: 1, mel: 1, wob: 1}, scale: [69, 72, 74, 76, 79]},
    {id: 'sunrise', en: 'Sunrise Study', bn: 'সকালের পড়া', bpm: 104, ch: [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]], st: {pad: 1, arp: 1, bass: 1, kick: 0, hat: 1, snare: 0, mel: 0}, scale: [72, 74, 76, 79, 81]},
    {id: 'victory', en: 'Victory March', bn: 'বিজয়ের সুর', bpm: 118, ch: [[60, 64, 67], [65, 69, 72], [67, 71, 74], [60, 64, 67]], st: {pad: 1, arp: 1, bass: 1, kick: 1, hat: 1, snare: 1, mel: 1}, scale: [72, 76, 79, 84, 81]},
    {id: 'rain', en: 'Calm Rain', bn: 'শান্ত বৃষ্টি', bpm: 64, ch: [[52, 55, 59, 62], [48, 52, 55, 59], [50, 53, 57, 60], [47, 50, 55, 59]], st: {pad: 1, arp: 0, bass: 0, kick: 0, hat: 0, snare: 0, mel: 1, rain: 1}, scale: [64, 67, 69, 71, 74]},
    {id: 'hype', en: 'Exam Hype', bn: 'পরীক্ষার জোশ', bpm: 128, ch: [[57, 60, 64], [57, 60, 64], [53, 57, 60], [55, 59, 62]], st: {pad: 0, arp: 1, bass: 1, kick: 2, hat: 1, snare: 1, mel: 0}, scale: [69, 72, 76, 79, 81]},
    {id: 'dream', en: 'Dream Big', bn: 'বড় স্বপ্ন', bpm: 90, ch: [[53, 57, 60, 64], [55, 59, 62], [52, 55, 59, 62], [57, 60, 64]], st: {pad: 1, arp: 1, bass: 1, kick: 1, hat: 0, snare: 0, mel: 1}, scale: [72, 74, 77, 79, 81]}
  ];
  const songName = id => { const s = SONGS.find(x => x.id === id); return s ? tl(s.en, s.bn) : ''; };
  let AC = null, playing = null;
  function stopSong(){ if(playing){ playing.stop(); playing = null; } }
  function playSong(id){
    stopSong();
    const S = SONGS.find(x => x.id === id); if(!S) return;
    try{ AC = AC || new (window.AudioContext || window.webkitAudioContext)(); }catch(e){ return; }
    if(AC.state === 'suspended') AC.resume();
    const out = AC.createGain(); out.gain.value = 0; out.gain.linearRampToValueAtTime(.2, AC.currentTime + 1.2);
    const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = S.st.wob ? 2400 : 5200; lp.connect(out); out.connect(AC.destination);
    const f = m => 440 * Math.pow(2, (m - 69) / 12);
    const note = (m, t, dur, type, vol, atk = .01) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f(m); if(S.st.wob) o.detune.value = Math.sin(t * 3) * 8; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g); g.connect(lp); o.start(t); o.stop(t + dur + .05); };
    let noiseBuf = null; const noise = () => { if(noiseBuf) return noiseBuf; noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = noiseBuf.getChannelData(0); for(let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return noiseBuf; };
    const hit = (t, freq, dur, vol, type) => { const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noise(); fl.type = type; fl.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(fl); fl.connect(g); g.connect(out); s.start(t); s.stop(t + dur + .02); };
    const kick = t => { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + .18); g.gain.setValueAtTime(.9, t); g.gain.exponentialRampToValueAtTime(.001, t + .3); o.connect(g); g.connect(out); o.start(t); o.stop(t + .32); };
    let rainSrc = null;
    if(S.st.rain){ rainSrc = AC.createBufferSource(); rainSrc.buffer = noise(); rainSrc.loop = true; const fl = AC.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = 1800; fl.Q.value = .4; const g = AC.createGain(); g.gain.value = .09; rainSrc.connect(fl); fl.connect(g); g.connect(out); rainSrc.start(); }
    // a fixed little melody for each song (same every time)
    let seed = hue(S.id) + 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const motif = Array.from({length: 16}, () => rnd() < .55 ? S.scale[Math.floor(rnd() * S.scale.length)] : 0);
    const beat = 60 / S.bpm; let step = 0, next = AC.currentTime + .1;
    const tick = () => {
      while(next < AC.currentTime + .25){
        const bar = Math.floor(step / 8) % S.ch.length, e = step % 8, chord = S.ch[bar], t = next;
        if(e === 0 && S.st.pad) chord.forEach(m => note(m, t, beat * 4.2, 'triangle', .05, .35));
        if(S.st.bass && (e === 0 || e === 4)) note(chord[0] - 24, t, beat * 1.6, 'sine', .22);
        if(S.st.arp) note(chord[(e) % chord.length] + 12, t, beat * .45, 'sine', .07);
        if(S.st.mel && motif[step % 16]) note(motif[step % 16], t, beat * .9, S.st.wob ? 'triangle' : 'sine', .07, .02);
        if(S.st.kick === 2 ? e % 2 === 0 : (S.st.kick && (e === 0 || e === 5))) kick(t);
        if(S.st.snare && (e === 2 || e === 6)) hit(t, 1500, .16, .22, 'bandpass');
        if(S.st.hat && e % 2 === 1) hit(t, 7500, .05, .12, 'highpass');
        next += beat / 2; step++;
      }
    };
    tick(); const iv = setInterval(tick, 60);
    playing = {id, stop(){ clearInterval(iv); const t = AC.currentTime; out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t); out.gain.linearRampToValueAtTime(0, t + .3); setTimeout(() => { out.disconnect(); if(rainSrc) try{ rainSrc.stop(); }catch(e){} }, 400); }};
  }

  /* ================= styles ================= */
  const css = document.createElement('style');
  css.textContent = `
.cm-toast{position:fixed;left:50%;bottom:calc(150px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:60;background:#14163A;color:#fff;padding:10px 16px;border-radius:999px;font-weight:700;font-size:14px;box-shadow:0 10px 30px rgba(0,0,0,.25);max-width:90vw;text-align:center}
.cm-av{flex:none;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font:700 15px var(--font-logo);color:#fff;background:linear-gradient(135deg,hsl(var(--h) 70% 55%),hsl(calc(var(--h) + 40) 70% 42%))}
.cm-av.t{background:linear-gradient(135deg,#F47916,#1E205A);font-family:Georgia,serif;font-size:18px}
.cm-av.ai{background:linear-gradient(135deg,#7C5CFF,#22D3EE);font-size:17px}
/* stories strip */
.st-strip{display:flex;gap:14px;overflow-x:auto;padding:4px 2px 8px;scrollbar-width:none;scroll-snap-type:x proximity}
.st-strip::-webkit-scrollbar{display:none}
.st-r{flex:none;width:72px;display:flex;flex-direction:column;align-items:center;gap:5px;border:0;background:none;padding:0;color:var(--ink);font:700 11.5px var(--font-body);scroll-snap-align:start;cursor:pointer}
.st-r .ring{position:relative;width:66px;height:66px;border-radius:50%;padding:3px;background:conic-gradient(from 210deg,#F47916,#FF3D77,#7C5CFF,#1E205A,#F47916)}
.st-r.seen .ring{background:#C9CCDD}
.st-r.ann .ring{background:conic-gradient(#FFD166,#F47916,#FFD166,#F59E0B,#FFD166)}
.st-r .ring>.cm-av{width:100%;height:100%;font-size:24px;box-shadow:0 0 0 3px var(--bg)}
.st-r .ring>.cm-av.t{font-size:28px}
.st-r small{max-width:72px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.st-r .plus{position:absolute;right:-1px;bottom:-1px;width:22px;height:22px;border-radius:50%;background:var(--brand);color:#fff;display:grid;place-items:center;font:800 16px/1 var(--font-body);box-shadow:0 0 0 3px var(--bg)}
.st-r .badge{position:absolute;left:50%;bottom:-6px;transform:translateX(-50%);background:#F47916;color:#fff;font-size:9.5px;font-weight:800;padding:1px 6px;border-radius:999px;box-shadow:0 0 0 2px var(--bg);white-space:nowrap}
/* chat */
.cm-page{display:flex;flex-direction:column;gap:10px}
.cm-head{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:18px;background:var(--grad);color:#fff;box-shadow:var(--shadow)}
.cm-head .gav{flex:none;width:44px;height:44px;border-radius:14px;background:#fff;display:grid;place-items:center;padding:4px}
.cm-head .gav img{width:100%;height:auto}
.cm-head b{display:block;font:700 16px var(--font-logo)}
.cm-head small{display:block;font-size:12px;opacity:.9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cm-head .hb{margin-left:auto;border:0;background:rgba(255,255,255,.16);color:#fff;border-radius:12px;padding:8px 10px;font-weight:800;font-size:12.5px;white-space:nowrap}
.cm-pin{display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:14px;background:#FFF6E8;border:1px solid #FBD9A8;color:#7A3E00;font-size:13.5px;cursor:pointer}
.cm-pin b{white-space:nowrap}.cm-pin span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.cm-box{display:flex;flex-direction:column;border-radius:20px;background:var(--surface);border:1px solid var(--line);overflow:hidden;box-shadow:var(--shadow-sm)}
.cm-list{flex:1;overflow-y:auto;padding:12px 10px 6px;display:flex;flex-direction:column;gap:3px;background:radial-gradient(circle at 10% 0%,rgba(124,92,255,.06),transparent 40%),radial-gradient(circle at 100% 100%,rgba(244,121,22,.06),transparent 40%);overscroll-behavior:contain}
.cm-day{align-self:center;margin:10px 0 6px;padding:3px 12px;border-radius:999px;background:var(--soft);color:var(--muted);font-size:11.5px;font-weight:800}
.cm-m{display:flex;gap:8px;align-items:flex-end;max-width:88%;animation:cmIn .25s ease-out}
@keyframes cmIn{from{opacity:0;transform:translateY(6px)}}
.cm-m.me{align-self:flex-end;flex-direction:row-reverse}
.cm-m.cont .cm-av{visibility:hidden}
.cm-b{position:relative;min-width:0;padding:8px 12px 6px;border-radius:18px 18px 18px 6px;background:var(--surface-2);border:1px solid var(--line);font-size:14.5px;line-height:1.45;overflow-wrap:anywhere;user-select:text}
.cm-m.me .cm-b{border-radius:18px 18px 6px 18px;background:linear-gradient(135deg,#FF9A3D,#F47916);color:#fff;border-color:transparent}
.cm-m.teacher .cm-b{background:linear-gradient(135deg,#25238A,#1E205A);color:#fff;border-color:transparent}
.cm-m.ai .cm-b{background:linear-gradient(135deg,#F1EDFF,#E6FBFF);border-color:#D9D0FF}
.cm-nm{display:flex;gap:6px;align-items:center;font-size:12px;font-weight:800;margin-bottom:2px;color:hsl(var(--h,250) 60% 42%)}
.cm-m.teacher .cm-nm,.cm-m.me .cm-nm{color:#FFE2C2}
.cm-m.ai .cm-nm{color:#5B3FD9}
.cm-tag{font-size:10px;font-weight:800;padding:1px 6px;border-radius:999px;background:#F47916;color:#fff}
.cm-m.ai .cm-tag{background:#7C5CFF}
.cm-tm{display:block;text-align:right;font-size:10.5px;opacity:.65;margin-top:2px}
.cm-q{border-left:3px solid currentColor;opacity:.85;padding:3px 8px;margin:2px 0 6px;border-radius:6px;background:rgba(0,0,0,.05);font-size:12.5px;cursor:pointer}
.cm-q b{display:block;font-size:11.5px}
.cm-img{display:block;margin:4px 0 2px;max-width:220px;width:100%;border-radius:12px;cursor:zoom-in;background:#ddd;min-height:90px;object-fit:cover}
.cm-voice{display:flex;align-items:center;gap:8px;min-width:170px}
.cm-voice button{width:34px;height:34px;border-radius:50%;border:0;background:rgba(0,0,0,.12);color:inherit;font-size:15px}
.cm-voice .wv{flex:1;height:22px;background:repeating-linear-gradient(90deg,currentColor 0 2px,transparent 2px 5px);opacity:.45;mask:linear-gradient(90deg,#000 var(--p,0%),rgba(0,0,0,.4) var(--p,0%))}
.cm-rx{display:flex;gap:4px;flex-wrap:wrap;margin-top:3px}
.cm-rx button{border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:999px;padding:0 7px;font-size:12px;line-height:22px}
.cm-rx button.mine{border-color:#F47916;background:#FFF2E5}
.cm-doubt{display:inline-flex;gap:4px;font-size:11px;font-weight:800;padding:1px 7px;border-radius:999px;background:#FDECEC;color:#B91C1C;margin-bottom:3px}
.cm-doubt.ok{background:#E5F6EA;color:#15803D}
.cm-poll{display:flex;flex-direction:column;gap:6px;min-width:210px;margin-top:4px}
.cm-poll button{position:relative;overflow:hidden;text-align:left;border:1.5px solid var(--line);background:var(--surface);color:var(--ink);border-radius:12px;padding:7px 10px;font:700 13.5px var(--font-body)}
.cm-poll button i{position:absolute;inset:0 auto 0 0;background:rgba(79,70,229,.14);width:var(--w,0%);transition:width .4s}
.cm-poll button span{position:relative;display:flex;justify-content:space-between;gap:8px}
.cm-poll button.v{border-color:var(--brand)}
.cm-typing{align-self:flex-start;display:flex;gap:8px;align-items:center;font-size:12.5px;color:var(--muted);padding:4px 6px}
.cm-typing i{width:6px;height:6px;border-radius:50%;background:#7C5CFF;animation:cmDot 1s infinite}
.cm-typing i:nth-child(2){animation-delay:.15s}.cm-typing i:nth-child(3){animation-delay:.3s}
@keyframes cmDot{50%{transform:translateY(-4px);opacity:.4}}
.cm-reply{display:flex;align-items:center;gap:8px;padding:6px 12px;background:var(--soft);font-size:12.5px;border-top:1px solid var(--line)}
.cm-reply span{flex:1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.cm-reply button{border:0;background:none;font-size:16px;color:var(--muted)}
.cm-comp{display:flex;align-items:flex-end;gap:6px;padding:8px;border-top:1px solid var(--line);background:var(--surface)}
.cm-comp textarea{flex:1;min-width:0;resize:none;max-height:110px;border:1.5px solid var(--line);border-radius:20px;padding:9px 14px;font:15px/1.35 var(--font-body);background:var(--surface-2);color:var(--ink)}
.cm-comp .ib{flex:none;width:42px;height:42px;border-radius:50%;border:0;background:var(--soft);color:var(--ink);font-size:19px;display:grid;place-items:center}
.cm-comp .ib.ai.on{background:linear-gradient(135deg,#7C5CFF,#22D3EE);color:#fff;box-shadow:0 0 0 3px rgba(124,92,255,.25)}
.cm-comp .ib.send{background:var(--grad-hot);color:#fff}
.cm-comp .ib.rec{background:#EF4444;color:#fff;animation:cmPulse 1s infinite}
@keyframes cmPulse{50%{box-shadow:0 0 0 8px rgba(239,68,68,.2)}}
.cm-more{border:0;background:none;color:var(--brand);font-weight:800;font-size:13px;align-self:center;padding:6px}
.cm-sheet-bg{position:fixed;inset:0;z-index:55;background:rgba(10,12,40,.45);display:flex;align-items:flex-end;justify-content:center;animation:cmFade .2s}
@keyframes cmFade{from{opacity:0}}
.cm-sheet{width:min(520px,100%);max-height:85vh;overflow:auto;background:var(--surface);border-radius:24px 24px 0 0;padding:14px 16px calc(18px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:8px;animation:cmUp .25s cubic-bezier(.2,.8,.2,1)}
@keyframes cmUp{from{transform:translateY(40px);opacity:.5}}
.cm-sheet .grab{align-self:center;width:42px;height:5px;border-radius:9px;background:var(--line)}
.cm-sheet .emo{display:flex;justify-content:space-around;font-size:28px;padding:4px 0 8px}
.cm-sheet .emo button{border:0;background:none;font-size:30px;transition:transform .15s}
.cm-sheet .emo button:active{transform:scale(1.4)}
.cm-sheet .it{display:flex;gap:12px;align-items:center;border:0;background:none;text-align:left;padding:11px 6px;border-radius:12px;font:700 15px var(--font-body);color:var(--ink)}
.cm-sheet .it:hover{background:var(--soft)}
.cm-sheet .it.bad{color:var(--bad)}
.cm-sheet input,.cm-sheet textarea{border:1.5px solid var(--line);border-radius:12px;padding:10px 12px;font:15px var(--font-body);background:var(--surface-2);color:var(--ink)}
.cm-big{position:fixed;inset:0;z-index:70;background:rgba(0,0,0,.92);display:grid;place-items:center}
.cm-big img{max-width:96vw;max-height:90vh;border-radius:8px}
.cm-heart{position:absolute;pointer-events:none;font-size:46px;animation:cmHeart .8s ease-out forwards;z-index:5}
@keyframes cmHeart{0%{transform:translate(-50%,-50%) scale(.3);opacity:0}30%{transform:translate(-50%,-50%) scale(1.25);opacity:1}100%{transform:translate(-50%,-90%) scale(1);opacity:0}}
.cm-rules{display:flex;flex-direction:column;gap:10px}
.cm-rules li{margin:4px 0}
/* full-screen story viewer and maker */
body.km-st .bar,body.km-st .kn,body.km-st .kai-fab,body.km-st .kb-fab,body.km-st .km-mascot,body.km-st .km-mback,body.km-st .km-mbub,body.km-st .kf{display:none!important}
body.km-st{overflow:hidden}
body.km-chat .kb-fab{display:none!important}
.sv{position:fixed;inset:0;z-index:50;background:#000;display:flex;justify-content:center;touch-action:none;user-select:none;-webkit-user-select:none}
.sv-card{position:relative;width:min(100vw,calc(100dvh * 9 / 16));height:100dvh;overflow:hidden;background:#111}
@media (min-width:600px){.sv-card{height:calc(100dvh - 24px);margin-top:12px;border-radius:18px}}
.sv-bars{position:absolute;left:8px;right:8px;top:8px;z-index:4;display:flex;gap:4px}
.sv-bars i{flex:1;height:3px;border-radius:3px;background:rgba(255,255,255,.35);overflow:hidden}
.sv-bars i b{display:block;height:100%;width:0;background:#fff}
.sv-top{position:absolute;left:10px;right:10px;top:20px;z-index:4;display:flex;align-items:center;gap:9px;color:#fff;text-shadow:0 1px 4px rgba(0,0,0,.5)}
.sv-top b{font-size:14px}.sv-top small{opacity:.85;font-size:12px}
.sv-top .sng{display:flex;align-items:center;gap:5px;font-size:11.5px;font-weight:700;opacity:.95;max-width:46vw;white-space:nowrap;overflow:hidden}
.sv-top button{border:0;background:rgba(0,0,0,.25);color:#fff;width:34px;height:34px;border-radius:50%;font-size:16px;flex:none}
.sv-top .sp{margin-left:auto}
.sv-body{position:absolute;inset:0;display:flex;align-items:center;justify-content:center}
.sv-body>img{width:100%;height:100%;object-fit:contain;background:#000}
.sv-body iframe{width:100%;height:62%;border:0}
.sv-txt{padding:26px;text-align:center;color:#fff;font-size:clamp(22px,6.5vw,34px);font-weight:800;line-height:1.3;text-shadow:0 2px 12px rgba(0,0,0,.25);overflow-wrap:anywhere;white-space:pre-wrap}
.sv-cap{position:absolute;left:0;right:0;bottom:92px;z-index:3;padding:10px 18px;color:#fff;text-align:center;font-weight:700;font-size:16px;background:linear-gradient(transparent,rgba(0,0,0,.55));white-space:pre-wrap}
.sv-ann{white-space:nowrap;position:absolute;left:50%;top:66px;transform:translateX(-50%);z-index:4;background:#FFD166;color:#5A3300;font-weight:800;font-size:12px;padding:4px 12px;border-radius:999px;box-shadow:0 4px 14px rgba(0,0,0,.25)}
.sv-bot{position:absolute;left:0;right:0;bottom:0;z-index:4;display:flex;gap:10px;align-items:center;padding:12px 12px calc(14px + env(safe-area-inset-bottom,0px))}
.sv-bot input{flex:1;min-width:0;border:1.5px solid rgba(255,255,255,.6);background:rgba(0,0,0,.2);color:#fff;border-radius:999px;padding:11px 16px;font:15px var(--font-body)}
.sv-bot input::placeholder{color:rgba(255,255,255,.8)}
.sv-bot button{border:0;background:none;color:#fff;font-size:27px;width:44px;height:44px;flex:none;transition:transform .15s}
.sv-bot button.liked{animation:cmPop .35s}
@keyframes cmPop{50%{transform:scale(1.35)}}
.sv-bot .vw{font-size:14px;font-weight:800;width:auto;padding:0 12px;border-radius:999px;background:rgba(255,255,255,.16);height:40px}
.sv-tap{position:absolute;top:70px;bottom:90px;z-index:2;width:35%}.sv-tap.l{left:0}.sv-tap.r{right:0;width:65%}
.sv-prog{display:flex;flex-direction:column;align-items:center;gap:14px;padding:24px;color:#fff;text-align:center;width:100%}
.sv-prog .big{font:700 clamp(54px,18vw,86px)/1 var(--font-logo)}
.sv-prog .tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;width:100%}
.sv-prog .tiles div{background:rgba(255,255,255,.16);border-radius:16px;padding:12px 6px;font-weight:800;font-size:13px}
.sv-prog .tiles b{display:block;font:700 24px var(--font-logo)}
.sv-prog .brand{display:flex;align-items:center;gap:8px;font:700 13px var(--font-logo);letter-spacing:.24em;opacity:.95}
.sv-prog .brand img{height:26px;background:#fff;border-radius:8px;padding:2px 5px}
.sm{position:fixed;inset:0;z-index:50;background:#0d0f2a;display:flex;flex-direction:column;align-items:center;overflow-y:auto}
.sm-in{width:min(100%,480px);display:flex;flex-direction:column;gap:12px;padding:12px 14px 30px}
.sm-top{display:flex;align-items:center;gap:10px;color:#fff}
.sm-top b{font:700 18px var(--font-logo)}
.sm-top button{border:0;background:rgba(255,255,255,.12);color:#fff;border-radius:12px;padding:8px 12px;font-weight:800}
.sm-top .post{margin-left:auto;background:var(--grad-hot)}
.sm-tabs{display:flex;gap:6px;overflow-x:auto}
.sm-tabs button{flex:none;border:0;border-radius:999px;padding:8px 14px;font:800 13.5px var(--font-body);background:rgba(255,255,255,.1);color:#fff}
.sm-tabs button[aria-pressed="true"]{background:#fff;color:#1E205A}
.sm-pv{position:relative;width:min(100%,300px);aspect-ratio:9/16;align-self:center;border-radius:20px;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center}
.sm-pv .sv-txt{font-size:22px}
.sm-pv>img{width:100%;height:100%;object-fit:cover}
.sm-pv .sv-cap{bottom:12px;font-size:13px}
.sm-pv .sv-prog .big{font-size:56px}.sm-pv .sv-prog .tiles b{font-size:18px}.sm-pv .sv-prog{gap:10px;padding:14px}
.sm-lb{color:#C9CCF0;font-size:12.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase}
.sm-in textarea,.sm-in input[type=text],.sm-in input[type=url]{width:100%;border:1.5px solid rgba(255,255,255,.2);background:rgba(255,255,255,.07);color:#fff;border-radius:14px;padding:11px 13px;font:15px var(--font-body);resize:none}
.sm-sw{display:flex;gap:8px;flex-wrap:wrap}
.sm-sw button{width:36px;height:36px;border-radius:50%;border:3px solid transparent;cursor:pointer}
.sm-sw button[aria-pressed="true"]{border-color:#fff;transform:scale(1.1)}
.sm-ft{display:flex;gap:6px;flex-wrap:wrap}
.sm-ft button,.sm-songs button{border:1.5px solid rgba(255,255,255,.2);background:rgba(255,255,255,.06);color:#fff;border-radius:999px;padding:7px 13px;font-weight:700;font-size:13px}
.sm-ft button[aria-pressed="true"],.sm-songs button[aria-pressed="true"]{background:#fff;color:#1E205A;border-color:#fff}
.sm-songs{display:flex;gap:6px;flex-wrap:wrap}
.sm-chk{display:flex;gap:10px;align-items:center;color:#fff;font-weight:700;font-size:14px;background:rgba(255,209,102,.12);border:1px solid rgba(255,209,102,.4);padding:10px 12px;border-radius:14px}
.sm-chk select{margin-left:auto;border-radius:10px;padding:5px;font-weight:700}
.sm-pick{border:2px dashed rgba(255,255,255,.35);background:none;color:#fff;border-radius:16px;padding:16px;font-weight:800;font-size:15px}
.cm-home{display:flex;flex-direction:column;gap:10px}
.cm-last{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:16px;background:var(--surface-2);border:1px solid var(--line);cursor:pointer;text-align:left;width:100%;font:inherit;color:inherit}
.cm-last .tx{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:14px}
.cm-hh{display:flex;align-items:center;gap:10px}
.cm-hh b{font:700 17px var(--font-logo);color:var(--ink)}
.cm-hh .go{margin-left:auto;border:0;background:var(--brand-soft);color:var(--brand);font:800 13px var(--font-body);padding:7px 12px;border-radius:999px;white-space:nowrap}
.cm-unread{flex:none;min-width:22px;height:22px;border-radius:999px;background:#EF4444;color:#fff;font:800 12px/22px var(--font-body);text-align:center;padding:0 6px}
.kn .cm-dot{position:absolute;top:2px;right:calc(50% - 22px);min-width:18px;height:18px;border-radius:999px;background:#EF4444;color:#fff;font:800 10.5px/18px var(--font-body);padding:0 4px;box-shadow:0 0 0 2px var(--surface)}
.kn button{position:relative}
`;
  document.head.appendChild(css);

  /* ================= image + media helpers ================= */
  const fileToJpeg = (file, max, maxBytes) => new Promise((res, rej) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      let w = im.naturalWidth, h = im.naturalHeight; const k = Math.min(1, max / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(im, 0, 0, w, h);
      URL.revokeObjectURL(url);
      let q = .8, d = cv.toDataURL('image/jpeg', q);
      while(d.length > maxBytes && q > .35){ q -= .1; d = cv.toDataURL('image/jpeg', q); }
      const t = document.createElement('canvas'), tk = Math.min(1, 220 / Math.max(w, h)); t.width = Math.round(w * tk); t.height = Math.round(h * tk); t.getContext('2d').drawImage(cv, 0, 0, t.width, t.height);
      res({data: d, thumb: t.toDataURL('image/jpeg', .6), w, h});
    };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('img')); };
    im.src = url;
  });
  const pickFile = accept => new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => res(i.files && i.files[0]); i.click(); });
  const mediaCache = {};
  const getMedia = id => mediaCache[id] ? Promise.resolve(mediaCache[id]) : DB().collection('media').doc(id).get().then(s => (mediaCache[id] = s.exists ? s.data().data : ''));
  const ytId = u => { const m = String(u || '').match(/(?:youtu\.be\/|v=|shorts\/|embed\/|live\/)([\w-]{11})/); return m ? m[1] : (/^[\w-]{11}$/.test(u) ? u : ''); };

  function sheet(html, wire){
    const bg = document.createElement('div'); bg.className = 'cm-sheet-bg';
    bg.innerHTML = `<div class="cm-sheet" role="dialog"><span class="grab"></span>${html}</div>`;
    const close = () => bg.remove();
    bg.onclick = e => { if(e.target === bg) close(); };
    document.body.appendChild(bg);
    if(wire) wire(bg.firstElementChild, close);
    return close;
  }
  const needLogin = () => {
    app.innerHTML = `<section class="page-hero" style="--c:#7C5CFF"><span class="pic">💬</span><div><div class="eyebrow">Kumar Math ${tl('Community', 'কমিউনিটি')}</div><h1>${tl('Log in to join the group', 'গ্রুপে যোগ দিতে লগইন করো')}</h1><p>${tl('Chat with classmates, your teacher and Kumar AI. Share stories of your progress.', 'সহপাঠী, শিক্ষক আর Kumar AI-এর সাথে চ্যাট করো। তোমার অগ্রগতির স্টোরি শেয়ার করো।')}</p></div></section>
      <section class="card" style="display:flex;flex-direction:column;gap:12px;align-items:flex-start"><div class="muted">${tl('The group is only for logged-in Kumar Math students.', 'গ্রুপটি শুধু লগইন করা Kumar Math শিক্ষার্থীদের জন্য।')}</div>${VIEWS.login ? `<button class="btn hot" id="cmLogin">${tl('Log in', 'লগইন করো')}</button>` : ''}</section>`;
    const b = document.getElementById('cmLogin'); if(b) b.onclick = () => go('login');
  };

  /* ================= live data (one listener each, shared by every screen) ================= */
  let MSGS = [], STORIES = [], muted = null, msgUnsub = null, stUnsub = null, lastUid = null, olderDone = false, aiBusy = false;
  const listeners = new Set();
  const emit = () => listeners.forEach(f => { try{ f(); }catch(e){ console.warn(e); } });
  const seenKey = 'km-chat-seen', storySeenKey = 'km-story-seen';
  const storySeen = () => { try{ return JSON.parse(localStorage.getItem(storySeenKey) || '{}'); }catch(e){ return {}; } };
  const unread = () => { const t = +localStorage.getItem(seenKey) || 0, me = ME() && ME().uid; return MSGS.filter(m => m.at > t && m.uid !== me && m.role !== 'ai').length; };
  function startLive(){
    const u = ME(); if(!u || !DB()){ return; }
    if(lastUid === u.uid && msgUnsub) return;
    stopLive(); lastUid = u.uid;
    msgUnsub = DB().collection('chat').orderBy('at', 'desc').limit(60).onSnapshot(s => {
      const live = s.docs.map(d => ({id: d.id, ...d.data({serverTimestamps: 'estimate'})})).map(m => ({...m, at: msOf(m.at)}));
      const older = MSGS.filter(m => !live.some(x => x.id === m.id) && live.length && m.at < live[live.length - 1].at);
      MSGS = live.concat(older).sort((a, b) => a.at - b.at);
      emit(); badge();
    }, e => console.warn('chat', e.code));
    stUnsub = DB().collection('stories').where('exp', '>', Date.now()).orderBy('exp').limit(120).onSnapshot(s => {
      STORIES = s.docs.map(d => ({id: d.id, ...d.data({serverTimestamps: 'estimate'})})).map(x => ({...x, at: msOf(x.at)})).filter(x => x.exp > Date.now()).sort((a, b) => a.at - b.at);
      emit();
    }, e => console.warn('stories', e.code));
    DB().collection('chatMute').doc(u.uid).onSnapshot(s => { muted = s.exists && (s.data().until || 0) > Date.now() ? s.data() : null; emit(); }, () => {});
  }
  function stopLive(){ [msgUnsub, stUnsub].forEach(f => f && f()); msgUnsub = stUnsub = null; MSGS = []; STORIES = []; }
  function badge(){
    const b = document.querySelector('.kn [data-tab="community"]'); if(!b) return;
    let d = b.querySelector('.cm-dot'); const n = cur && cur.view === 'community' ? 0 : unread();
    if(!n){ if(d) d.remove(); return; }
    if(!d){ d = document.createElement('span'); d.className = 'cm-dot'; b.appendChild(d); }
    d.textContent = n > 99 ? '99+' : bn(n);
  }
  // start once the student is logged in
  const waitAuth = setInterval(() => { if(window.firebase && firebase.apps && firebase.apps.length){ clearInterval(waitAuth); firebase.auth().onAuthStateChanged(u => { if(u) startLive(); else { stopLive(); lastUid = null; emit(); } }); } }, 500);

  /* ================= sending ================= */
  let lastSend = 0;
  function canPost(){
    if(!ME()){ toast(tl('Log in first.', 'আগে লগইন করো।')); return false; }
    if(muted && !TEACHER()){ toast(tl('The teacher has paused your messages for a while.', 'শিক্ষক কিছুক্ষণের জন্য তোমার মেসেজ বন্ধ রেখেছেন।')); return false; }
    if(Date.now() - lastSend < 1200){ toast(tl('Slow down a little 🙂', 'একটু ধীরে 🙂')); return false; }
    return true;
  }
  const clean = t => String(t || '').replace(/\s+\n/g, '\n').trim().slice(0, 1000);
  function checkText(t){
    if(BAD.test(t)){ toast(tl('Please keep the group kind and clean.', 'গ্রুপে ভদ্র ভাষা ব্যবহার করো।')); return false; }
    if(PHONE.test(t.replace(/[\s-]/g, '')) && !TEACHER()){ toast(tl('For safety, don\'t share phone numbers in the group.', 'নিরাপত্তার জন্য গ্রুপে ফোন নম্বর দিও না।')); return false; }
    return true;
  }
  async function send(m){
    const u = ME();
    const doc = Object.assign({uid: u.uid, name: myName(), role: TEACHER() ? 'teacher' : 'student', batch: String(PROF().batch || '').slice(0, 40), at: TS(), re: {}}, m);
    lastSend = Date.now();
    const ref = await DB().collection('chat').add(doc);
    localStorage.setItem(seenKey, String(Date.now()));
    return ref;
  }
  async function sendMedia(kind, data){
    const ref = DB().collection('media').doc();
    await ref.set({uid: ME().uid, kind, data, at: TS()});
    mediaCache[ref.id] = data;
    return ref.id;
  }
  // Kumar AI answers inside the group
  const wantsAI = t => /(^|\s)@(ai|kumar|কুমার|এআই)\b/i.test(t);
  async function aiReply(q, replyTo, image){
    if(aiBusy) return; aiBusy = true; emit();
    try{
      const recent = MSGS.slice(-10).map(m => `${m.role === 'ai' ? 'Kumar AI' : m.name}${m.role === 'teacher' ? ' (teacher)' : ''}: ${(m.text || (m.poll ? 'Poll: ' + m.poll.q : '[photo/voice]')).slice(0, 220)}`).join('\n');
      const prompt = `You are Kumar AI, the friendly study helper inside the "Kumar Math" student group chat in Bangladesh (students from Class 1 to HSC and admission). ${myName()} asked you something. Reply in the same language as the question (Bangla or English). Be warm and clear, like a good older brother/sister teacher. Keep it short (under 120 words) unless a math/science problem needs step-by-step working. Use plain text with line breaks, no LaTeX, no markdown headings; you may use **bold** and simple bullets. If the message is not about studies, answer briefly and kindly guide them back to studying. Never share personal data.\n\nRecent chat:\n${recent}\n\nQuestion from ${myName()}: ${q || '(see the photo)'}\n\nReturn JSON: {"reply": "..."}`;
      let img = null;
      if(image){ const m = image.match(/^data:(.*?);base64,(.*)$/); if(m) img = {mimeType: m[1], data: m[2]}; }
      const r = await KUMAR_AI.genJSON(prompt, {temperature: .5, image: img});
      const text = clean(r && r.reply).slice(0, 2000);
      if(text) await DB().collection('chat').add({uid: ME().uid, name: 'Kumar AI', role: 'ai', askedBy: myName(), text, at: TS(), re: {}, replyTo: replyTo || null});
    }catch(e){
      toast(e && /login/.test(e.message) ? tl('Log in to use Kumar AI.', 'Kumar AI ব্যবহারে লগইন করো।') : tl('Kumar AI could not answer now. Try again later.', 'Kumar AI এখন উত্তর দিতে পারছে না। পরে আবার চেষ্টা করো।'));
    }finally{ aiBusy = false; emit(); }
  }

  /* ================= stories strip (used on Home and in the community page) ================= */
  function groups(){
    const me = ME() && ME().uid, seen = storySeen(), by = {};
    STORIES.forEach(s => { (by[s.uid] = by[s.uid] || {uid: s.uid, name: s.name, role: s.role, items: []}).items.push(s); });
    const list = Object.values(by).map(g => ({...g, ann: g.items.some(s => s.ann), unseen: g.items.some(s => !seen[s.id]), last: g.items[g.items.length - 1].at}));
    list.sort((a, b) => (b.uid === me) - (a.uid === me) || b.ann - a.ann || b.unseen - a.unseen || b.last - a.last);
    return list;
  }
  function stripHTML(){
    const me = ME(); const gs = groups(); const mine = me && gs.find(g => g.uid === me.uid);
    return `<div class="st-strip" role="list">
      <button class="st-r" data-new="1" role="listitem"><span class="ring" style="background:${mine ? '' : 'var(--line)'}">${avatar(myName(), TEACHER() ? 'teacher' : '')}<span class="plus">+</span></span><small>${tl('Your story', 'তোমার স্টোরি')}</small></button>
      ${gs.filter(g => !me || g.uid !== me.uid || true).map(g => `<button class="st-r ${g.unseen ? '' : 'seen'} ${g.ann ? 'ann' : ''}" data-su="${E(g.uid)}" role="listitem"><span class="ring">${avatar(g.name, g.role)}${g.ann ? `<span class="badge">📢</span>` : ''}</span><small>${E(me && g.uid === me.uid ? tl('You', 'তুমি') : g.name)}</small></button>`).join('')}
      ${!gs.length ? `<div class="muted" style="align-self:center;font-size:13px;min-width:180px">${tl('No stories yet. Be the first! ✨', 'এখনো কোনো স্টোরি নেই। তুমিই প্রথম হও! ✨')}</div>` : ''}
    </div>`;
  }
  function wireStrip(root){
    root.querySelectorAll('[data-new]').forEach(b => b.onclick = () => { if(!ME()) return go('login'); go('storyNew'); });
    root.querySelectorAll('[data-su]').forEach(b => b.onclick = () => go('story', {uid: b.dataset.su}));
  }

  /* ================= community page: stories + group chat ================= */
  let replyTo = null, aiOn = false, rec = null;
  VIEWS.community = function(){
    if(!ME()){ needLogin(); return; }
    startLive();
    if(!localStorage.getItem('km-cm-rules')) return rulesSheet();
    const pin = () => MSGS.filter(m => m.pinned).sort((a, b) => (b.pinnedAt || 0) - (a.pinnedAt || 0))[0];
    app.innerHTML = `<div class="cm-page">
      <section class="card" style="padding:12px 12px 6px"><div class="cm-hh" style="margin-bottom:8px"><span class="hi">✨</span><b>${tl('Stories', 'স্টোরি')}</b><button class="go" id="cmNewSt">＋ ${tl('Add story', 'স্টোরি দাও')}</button></div><div id="cmStrip">${stripHTML()}</div></section>
      <div class="cm-head"><span class="gav"><img src="assets/kumar-math-logo.png" alt=""></span><div style="min-width:0"><b>Kumar Math ${tl('Family', 'পরিবার')} 💬</b><small id="cmSub"></small></div><button class="hb" id="cmAIb">🤖 ${tl('Ask AI', 'AI-কে জিজ্ঞেস')}</button></div>
      <div id="cmPin"></div>
      <div class="cm-box" id="cmBox"><div class="cm-list" id="cmList" aria-live="polite"></div>
        <div id="cmRep"></div>
        <div class="cm-comp"><button class="ib" id="cmPlus" aria-label="${tl('Photo, poll, doubt', 'ছবি, পোল, প্রশ্ন')}">＋</button>
          <textarea id="cmIn" rows="1" maxlength="1000" placeholder="${tl('Message… (type @ai to ask Kumar AI)', 'মেসেজ লেখো… (@ai লিখলে Kumar AI উত্তর দেবে)')}"></textarea>
          <button class="ib ai" id="cmAI" aria-pressed="false" title="Kumar AI">🤖</button>
          <button class="ib send" id="cmSend" aria-label="${tl('Send', 'পাঠাও')}">🎤</button></div></div>
    </div>`;
    const list = document.getElementById('cmList'), input = document.getElementById('cmIn'), sendB = document.getElementById('cmSend'), box = document.getElementById('cmBox');
    // the chat box fills the screen below the app bar (scroll past the stories to reach it)
    const fit = () => { const nav = document.querySelector('.kn'), bar = document.querySelector('.bar'); const nh = nav && !nav.hidden ? nav.getBoundingClientRect().height : 0, bh = bar ? bar.getBoundingClientRect().height : 60; box.style.height = Math.max(380, innerHeight - nh - bh - 20) + 'px'; };
    fit(); addEventListener('resize', fit);
    wireStrip(document.getElementById('cmStrip'));
    document.getElementById('cmNewSt').onclick = () => go('storyNew');
    let stick = true, lastCount = 0, lastStories = '';
    list.addEventListener('scroll', () => { stick = list.scrollHeight - list.scrollTop - list.clientHeight < 80; });
    const render = () => {
      if(!document.getElementById('cmList')) { listeners.delete(render); removeEventListener('resize', fit); return; }
      const sk = STORIES.map(s => s.id + (storySeen()[s.id] ? 1 : 0)).join();
      if(sk !== lastStories){ lastStories = sk; const st = document.getElementById('cmStrip'); st.innerHTML = stripHTML(); wireStrip(st); }
      const people = new Set(MSGS.filter(m => m.role !== 'ai').map(m => m.uid)).size;
      document.getElementById('cmSub').textContent = `🤖 Kumar AI · 🧑‍🏫 ${tl('Teacher', 'শিক্ষক')} · ${bn(people)} ${tl('active members', 'সক্রিয় সদস্য')}`;
      const p = pin(); const pinEl = document.getElementById('cmPin');
      pinEl.innerHTML = p ? `<div class="cm-pin" data-jump="${p.id}"><b>📌 ${tl('Pinned', 'পিন করা')}</b><span>${E(p.text || (p.poll ? '📊 ' + p.poll.q : '📷'))}</span></div>` : '';
      const pj = pinEl.querySelector('[data-jump]'); if(pj) pj.onclick = () => jump(pj.dataset.jump);
      const before = list.scrollHeight - list.scrollTop;
      list.innerHTML = (MSGS.length >= 60 && !olderDone ? `<button class="cm-more" id="cmOlder">↑ ${tl('Earlier messages', 'আগের মেসেজ')}</button>` : '') + msgsHTML() + (aiBusy ? `<div class="cm-typing"><span class="cm-av ai" style="width:26px;height:26px;font-size:13px">🤖</span>${tl('Kumar AI is typing', 'Kumar AI লিখছে')} <i></i><i></i><i></i></div>` : '') + (muted && !TEACHER() ? `<div class="cm-day">🔇 ${tl('The teacher paused your messages for a while', 'শিক্ষক কিছুক্ষণ তোমার মেসেজ বন্ধ রেখেছেন')}</div>` : '');
      wireMsgs(list);
      const ob = document.getElementById('cmOlder'); if(ob) ob.onclick = loadOlder;
      if(stick || MSGS.length !== lastCount && MSGS.length && MSGS[MSGS.length - 1].uid === ME().uid) list.scrollTop = list.scrollHeight; else list.scrollTop = list.scrollHeight - before;
      lastCount = MSGS.length;
      localStorage.setItem(seenKey, String(Date.now())); badge();
    };
    listeners.add(render); render();
    if(!MSGS.length) list.innerHTML = `<div class="cm-day">${tl('Loading the group…', 'গ্রুপ লোড হচ্ছে…')}</div>`;
    // composer
    const grow = () => { input.style.height = 'auto'; input.style.height = Math.min(110, input.scrollHeight) + 'px'; sendB.textContent = input.value.trim() ? '➤' : '🎤'; };
    input.addEventListener('input', grow);
    input.addEventListener('keydown', e => { if(e.key === 'Enter' && !e.shiftKey && innerWidth > 700){ e.preventDefault(); doSend(); } });
    const aiB = document.getElementById('cmAI');
    const setAI = on => { aiOn = on; aiB.classList.toggle('on', on); aiB.setAttribute('aria-pressed', on); input.placeholder = on ? tl('Ask Kumar AI anything… everyone will see the answer', 'Kumar AI-কে যেকোনো প্রশ্ন করো… উত্তর সবাই দেখবে') : tl('Message… (type @ai to ask Kumar AI)', 'মেসেজ লেখো… (@ai লিখলে Kumar AI উত্তর দেবে)'); };
    aiB.onclick = () => { setAI(!aiOn); input.focus(); };
    document.getElementById('cmAIb').onclick = () => { setAI(true); input.focus(); };
    const doSend = async (extra) => {
      const t = clean(input.value);
      if(!t && !extra) return;
      if(t && !checkText(t)) return;
      if(!canPost()) return;
      const ask = aiOn || wantsAI(t);
      const {thumbFull, ...ext} = extra || {};
      const m = Object.assign({text: t}, ext);
      if(replyTo) m.replyTo = {id: replyTo.id, name: replyTo.name, text: (replyTo.text || (replyTo.media ? '📷' : '')).slice(0, 120)};
      input.value = ''; grow(); const rt = replyTo; setReply(null);
      stick = true;
      try{
        const ref = await send(m);
        if(ask){ setAI(false); aiReply(t, {id: ref.id, name: myName(), text: (t || '📷').slice(0, 120)}, thumbFull); }
        else if(rt && rt.role === 'ai'){ /* reply to AI: keep talking with it */ aiReply(t, {id: ref.id, name: myName(), text: t.slice(0, 120)}); }
      }catch(e){ toast(tl('Not sent. Check the internet.', 'পাঠানো যায়নি। ইন্টারনেট দেখো।')); input.value = t; grow(); }
    };
    sendB.onclick = () => { if(input.value.trim()) doSend(); else voice(sendB); };
    document.getElementById('cmPlus').onclick = () => sheet(`
      <button class="it" data-k="photo">📷 ${tl('Photo (a sum, notes, your work)', 'ছবি (অঙ্ক, নোট, তোমার কাজ)')}</button>
      <button class="it" data-k="doubt">❓ ${tl('Ask a doubt (marked for help)', 'প্রশ্ন / ডাউট করো (সাহায্যের জন্য চিহ্নিত)')}</button>
      <button class="it" data-k="poll">📊 ${tl('Make a poll', 'পোল বানাও')}</button>
      <button class="it" data-k="prog">📈 ${tl('Share my progress', 'আমার অগ্রগতি শেয়ার করো')}</button>
      <button class="it" data-k="story">✨ ${tl('Post a story', 'স্টোরি দাও')}</button>`, (s, close) => {
      s.querySelectorAll('[data-k]').forEach(b => b.onclick = async () => {
        close(); const k = b.dataset.k;
        if(k === 'photo'){
          if(!canPost()) return; const f = await pickFile('image/*'); if(!f) return;
          try{ toast(tl('Sending photo…', 'ছবি পাঠানো হচ্ছে…')); const im = await fileToJpeg(f, 1280, 600000); const id = await sendMedia('img', im.data); lastSend = 0; await doSend({media: id, thumb: im.thumb, thumbFull: im.data}); }catch(e){ toast(tl('Could not send the photo.', 'ছবি পাঠানো যায়নি।')); }
        } else if(k === 'doubt'){
          sheet(`<b>❓ ${tl('Ask a doubt', 'ডাউট জিজ্ঞেস করো')}</b><textarea id="dQ" rows="3" maxlength="600" placeholder="${tl('Write your question…', 'তোমার প্রশ্ন লেখো…')}"></textarea><label style="display:flex;gap:8px;align-items:center;font-weight:700"><input type="checkbox" id="dAI" checked> 🤖 ${tl('Also let Kumar AI answer', 'Kumar AI-ও উত্তর দিক')}</label><button class="btn hot" id="dGo">${tl('Ask the group', 'গ্রুপে জিজ্ঞেস করো')}</button>`, (s2, c2) => {
            s2.querySelector('#dGo').onclick = () => { const q = s2.querySelector('#dQ').value.trim(); if(!q) return; c2(); input.value = q; if(s2.querySelector('#dAI').checked) setAI(true); doSend({doubt: true}); };
          });
        } else if(k === 'poll'){
          sheet(`<b>📊 ${tl('New poll', 'নতুন পোল')}</b><input id="pQ" maxlength="140" placeholder="${tl('Question, e.g. Which chapter next?', 'প্রশ্ন, যেমন: পরের অধ্যায় কোনটা?')}">${[1, 2, 3, 4].map(i => `<input class="pO" maxlength="60" placeholder="${tl('Option', 'অপশন')} ${bn(i)}${i > 2 ? tl(' (optional)', ' (ইচ্ছা হলে)') : ''}">`).join('')}<button class="btn hot" id="pGo">${tl('Post poll', 'পোল দাও')}</button>`, (s2, c2) => {
            s2.querySelector('#pGo').onclick = () => { const q = s2.querySelector('#pQ').value.trim(), o = [...s2.querySelectorAll('.pO')].map(x => x.value.trim()).filter(Boolean); if(!q || o.length < 2) return toast(tl('Write a question and at least 2 options.', 'প্রশ্ন আর অন্তত ২টি অপশন লেখো।')); if(!checkText(q + ' ' + o.join(' '))) return; c2(); doSend({poll: {q, o}, votes: {}}); };
          });
        } else if(k === 'prog'){
          if(!canPost()) return; const p = progress();
          input.value = tl(`📈 My progress: 🔥 ${p.streak}-day streak · ✅ ${p.solved} questions solved · 🏅 ${p.certs} certificates${p.last ? ` · last quiz ${p.last}` : ''}. Let's keep going! 💪`, `📈 আমার অগ্রগতি: 🔥 টানা ${bn(p.streak)} দিন · ✅ ${bn(p.solved)}টি প্রশ্ন সমাধান · 🏅 ${bn(p.certs)}টি সার্টিফিকেট${p.last ? ` · শেষ কুইজ ${p.last}` : ''}। চলো এগিয়ে যাই! 💪`); grow(); input.focus();
        } else go('storyNew');
      });
    });
    const setReply = m => { replyTo = m; const r = document.getElementById('cmRep'); if(!r) return; r.innerHTML = m ? `<div class="cm-reply">↩ <span><b>${E(m.role === 'ai' ? 'Kumar AI' : m.name)}</b>: ${E(m.text || (m.media ? '📷' : m.poll ? '📊 ' + m.poll.q : '🎤'))}</span><button aria-label="${tl('Cancel', 'বাতিল')}">✕</button></div>` : ''; if(m){ r.querySelector('button').onclick = () => setReply(null); input.focus(); } };
    VIEWS.community._reply = setReply;
    if(VIEWS.community._prefill){ input.value = VIEWS.community._prefill; VIEWS.community._prefill = ''; grow(); }
  };
  function rulesSheet(){
    app.innerHTML = `<section class="page-hero" style="--c:#7C5CFF"><span class="pic">💬</span><div><div class="eyebrow">Kumar Math ${tl('Community', 'কমিউনিটি')}</div><h1>${tl('Welcome to the family!', 'পরিবারে স্বাগতম!')}</h1><p>${tl('One group for all students, the teacher and Kumar AI.', 'সব শিক্ষার্থী, শিক্ষক আর Kumar AI-এর এক গ্রুপ।')}</p></div></section>
    <section class="card cm-rules"><b>${tl('Group rules', 'গ্রুপের নিয়ম')}</b><ul>
      <li>🤝 ${tl('Be kind. Help each other; no bad words, no bullying.', 'ভদ্র থাকো। একে অপরকে সাহায্য করো; গালি বা কাউকে হেয় করা নয়।')}</li>
      <li>📚 ${tl('Talk about studies, progress and doubts.', 'পড়াশোনা, অগ্রগতি আর প্রশ্ন নিয়ে কথা বলো।')}</li>
      <li>🔒 ${tl('Never share phone numbers, addresses or passwords.', 'ফোন নম্বর, ঠিকানা বা পাসওয়ার্ড কখনো দেবে না।')}</li>
      <li>🧑‍🏫 ${tl('The teacher can see everything and remove posts.', 'শিক্ষক সব দেখতে পারেন এবং পোস্ট সরাতে পারেন।')}</li>
      <li>🤖 ${tl('Type @ai or tap 🤖 and Kumar AI answers for everyone.', '@ai লেখো বা 🤖 চাপো, Kumar AI সবার জন্য উত্তর দেবে।')}</li>
      <li>✨ ${tl('Stories disappear after 24 hours.', 'স্টোরি ২৪ ঘণ্টা পর মুছে যায়।')}</li></ul>
      <button class="btn hot" id="cmOk">${tl('I agree, open the group', 'রাজি, গ্রুপ খোলো')}</button></section>`;
    document.getElementById('cmOk').onclick = () => { localStorage.setItem('km-cm-rules', '1'); VIEWS.community(); };
  }
  async function loadOlder(){
    if(!MSGS.length) return;
    const oldest = MSGS[0];
    const s = await DB().collection('chat').orderBy('at', 'desc').startAfter(firebase.firestore.Timestamp.fromMillis(oldest.at)).limit(40).get();
    const more = s.docs.map(d => ({id: d.id, ...d.data()})).map(m => ({...m, at: msOf(m.at)}));
    if(more.length < 40) olderDone = true;
    MSGS = more.concat(MSGS).sort((a, b) => a.at - b.at); emit();
  }
  function jump(id){ const el = document.querySelector(`[data-m="${CSS.escape(id)}"]`); if(el){ el.scrollIntoView({block: 'center', behavior: 'smooth'}); el.querySelector('.cm-b').animate([{boxShadow: '0 0 0 4px #F47916'}, {boxShadow: '0 0 0 0 transparent'}], {duration: 1400}); } }
  const fmt = t => E(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener nofollow">$1</a>').replace(/\n/g, '<br>');
  function msgsHTML(){
    const me = ME().uid; let out = '', prevDay = '', prev = null;
    MSGS.forEach(m => {
      const d = dayName(m.at); if(d !== prevDay){ out += `<div class="cm-day">${d}</div>`; prevDay = d; prev = null; }
      const mine = m.uid === me && m.role !== 'ai', cont = prev && prev.uid === m.uid && prev.role === m.role && m.at - prev.at < 3e5;
      const re = m.re || {}, counts = {}; Object.values(re).forEach(e => counts[e] = (counts[e] || 0) + 1);
      const poll = m.poll ? (() => { const v = m.votes || {}, tot = Object.keys(v).length, mv = v[me]; return `<div class="cm-poll"><b>📊 ${E(m.poll.q)}</b>${m.poll.o.map((o, i) => { const n = Object.values(v).filter(x => x === i).length, pc = tot ? Math.round(100 * n / tot) : 0; return `<button data-vote="${i}" class="${mv === i ? 'v' : ''}" style="--w:${mv != null ? pc : 0}%"><i></i><span>${mv === i ? '✓ ' : ''}${E(o)}${mv != null ? `<em>${bn(pc)}%</em>` : ''}</span></button>`; }).join('')}<small style="opacity:.7">${bn(tot)} ${tl('votes', 'ভোট')}</small></div>`; })() : '';
      out += `<div class="cm-m ${mine ? 'me' : ''} ${m.role} ${cont ? 'cont' : ''}" data-m="${E(m.id)}">${mine ? '' : avatar(m.name, m.role)}
        <div class="cm-b" style="--h:${hue(m.name)}">
          ${!mine && !cont ? `<div class="cm-nm">${E(m.role === 'ai' ? 'Kumar AI' : m.name)}${m.role === 'teacher' ? `<span class="cm-tag">${tl('Teacher', 'শিক্ষক')}</span>` : m.role === 'ai' ? `<span class="cm-tag">AI</span>` : ''}</div>` : ''}
          ${m.doubt ? `<div class="cm-doubt ${m.solved ? 'ok' : ''}">${m.solved ? '✅ ' + tl('Solved', 'সমাধান হয়েছে') : '❓ ' + tl('Doubt', 'প্রশ্ন')}</div>` : ''}
          ${m.replyTo ? `<div class="cm-q" data-jump="${E(m.replyTo.id)}"><b>${E(m.replyTo.name)}</b>${E(m.replyTo.text)}</div>` : ''}
          ${m.story ? `<div class="cm-q">✨ ${tl('Replied to a story', 'স্টোরিতে উত্তর')}: ${E(m.story.text || '')}</div>` : ''}
          ${m.media ? `<img class="cm-img" data-big="${E(m.media)}" src="${E(m.thumb || '')}" alt="${tl('Photo', 'ছবি')}">` : ''}
          ${m.voice ? `<div class="cm-voice" data-voice="${E(m.voice)}"><button aria-label="${tl('Play', 'চালাও')}">▶</button><span class="wv"></span><small>${bn(m.dur || 0)}″</small></div>` : ''}
          ${m.text ? `<div>${fmt(m.text)}</div>` : ''}${poll}
          ${m.role === 'ai' && m.askedBy ? `<small style="opacity:.6;font-size:11px">${tl('asked by', 'জিজ্ঞেস করেছে')} ${E(m.askedBy)}</small>` : ''}
          <span class="cm-tm">${m.pinned ? '📌 ' : ''}${clock(m.at)}</span>
          ${Object.keys(counts).length ? `<div class="cm-rx">${Object.entries(counts).map(([e, n]) => `<button data-rx="${E(e)}" class="${re[me] === e ? 'mine' : ''}">${E(e)} ${n > 1 ? bn(n) : ''}</button>`).join('')}</div>` : ''}
        </div></div>`;
      prev = m;
    });
    return out || `<div class="cm-day">👋 ${tl('Say hello to everyone!', 'সবাইকে হ্যালো বলো!')}</div>`;
  }
  const react = (m, e) => { const me = ME().uid; const was = (m.re || {})[me]; DB().collection('chat').doc(m.id).update({['re.' + me]: was === e ? firebase.firestore.FieldValue.delete() : e}).catch(() => toast(tl('Could not react.', 'রিঅ্যাক্ট করা যায়নি।'))); };
  function wireMsgs(list){
    const byId = id => MSGS.find(m => m.id === id);
    list.querySelectorAll('[data-m]').forEach(el => {
      const m = byId(el.dataset.m); if(!m) return;
      const b = el.querySelector('.cm-b');
      let t = null, lastTap = 0;
      b.addEventListener('pointerdown', e => { if(e.target.closest('button,a,img,.cm-q')) return; t = setTimeout(() => { t = null; menu(m); }, 480); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => { if(t){ clearTimeout(t); t = null; } }));
      b.addEventListener('click', e => { if(e.target.closest('button,a,img,.cm-q')) return; const now = Date.now(); if(now - lastTap < 320){ react(m, '❤️'); heart(b); } else setTimeout(() => {}, 0); lastTap = now; });
      b.addEventListener('contextmenu', e => { e.preventDefault(); menu(m); });
      b.querySelectorAll('[data-rx]').forEach(x => x.onclick = () => react(m, x.dataset.rx));
      b.querySelectorAll('[data-vote]').forEach(x => x.onclick = () => DB().collection('chat').doc(m.id).update({['votes.' + ME().uid]: +x.dataset.vote}).catch(() => {}));
      b.querySelectorAll('[data-jump]').forEach(x => x.onclick = () => jump(x.dataset.jump));
      const im = b.querySelector('[data-big]'); if(im) im.onclick = () => bigImg(im.dataset.big, im.src);
      const vc = b.querySelector('[data-voice]'); if(vc) vc.querySelector('button').onclick = () => playVoice(vc);
    });
  }
  function heart(el){ if(reduce) return; const h = document.createElement('span'); h.className = 'cm-heart'; h.textContent = '❤️'; h.style.left = '50%'; h.style.top = '50%'; el.appendChild(h); setTimeout(() => h.remove(), 800); }
  async function bigImg(id, thumb){
    const d = document.createElement('div'); d.className = 'cm-big'; d.innerHTML = `<img src="${E(thumb)}" alt="">`; d.onclick = () => d.remove(); document.body.appendChild(d);
    try{ const full = await getMedia(id); if(full && d.isConnected) d.querySelector('img').src = full; }catch(e){}
  }
  let voiceEl = null;
  async function playVoice(box){
    const btn = box.querySelector('button');
    if(voiceEl && voiceEl._box === box && !voiceEl.paused){ voiceEl.pause(); btn.textContent = '▶'; return; }
    if(voiceEl) voiceEl.pause();
    btn.textContent = '…';
    const src = await getMedia(box.dataset.voice).catch(() => '');
    if(!src){ btn.textContent = '▶'; return; }
    voiceEl = new Audio(src); voiceEl._box = box;
    voiceEl.ontimeupdate = () => box.querySelector('.wv').style.setProperty('--p', (100 * voiceEl.currentTime / (voiceEl.duration || 1)) + '%');
    voiceEl.onended = () => { btn.textContent = '▶'; box.querySelector('.wv').style.setProperty('--p', '0%'); };
    voiceEl.play().then(() => { btn.textContent = '⏸'; }).catch(() => { btn.textContent = '▶'; });
  }
  async function voice(btn){
    if(rec){ rec.stop(); return; }
    if(!canPost()) return;
    if(!navigator.mediaDevices || !window.MediaRecorder) return toast(tl('Voice notes are not supported on this phone.', 'এই ফোনে ভয়েস নোট চলে না।'));
    let stream; try{ stream = await navigator.mediaDevices.getUserMedia({audio: true}); }catch(e){ return toast(tl('Allow the microphone to send a voice note.', 'ভয়েস নোট পাঠাতে মাইক্রোফোনের অনুমতি দাও।')); }
    const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
    const r = new MediaRecorder(stream, type ? {mimeType: type, audioBitsPerSecond: 24000} : undefined), chunks = [], t0 = Date.now();
    rec = r; btn.classList.add('rec'); btn.textContent = '⏹'; toast(tl('Recording… tap ⏹ to send (max 45 s)', 'রেকর্ড হচ্ছে… পাঠাতে ⏹ চাপো (সর্বোচ্চ ৪৫ সে.)'));
    const cap = setTimeout(() => r.state === 'recording' && r.stop(), 45000);
    r.ondataavailable = e => e.data.size && chunks.push(e.data);
    r.onstop = async () => {
      clearTimeout(cap); stream.getTracks().forEach(t => t.stop()); rec = null; btn.classList.remove('rec'); btn.textContent = '🎤';
      const dur = Math.round((Date.now() - t0) / 1000); if(dur < 1) return;
      const blob = new Blob(chunks, {type: r.mimeType || 'audio/webm'});
      if(blob.size > 650000) return toast(tl('Too long. Keep voice notes short.', 'অনেক লম্বা। ভয়েস নোট ছোট রাখো।'));
      const data = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(blob); });
      try{ const id = await sendMedia('voice', data); lastSend = 0; await send({text: '', voice: id, dur, ...(replyTo ? {replyTo: {id: replyTo.id, name: replyTo.name, text: (replyTo.text || '').slice(0, 120)}} : {})}); VIEWS.community._reply && VIEWS.community._reply(null); }
      catch(e){ toast(tl('Voice note not sent.', 'ভয়েস নোট পাঠানো যায়নি।')); }
    };
    r.start();
  }
  function menu(m){
    const me = ME().uid, own = m.uid === me && m.role !== 'ai', T = TEACHER();
    if(navigator.vibrate) navigator.vibrate(12);
    sheet(`<div class="emo">${['❤️', '👍', '😂', '😮', '🎉', '🙏', '💯'].map(e => `<button data-e="${e}">${e}</button>`).join('')}</div>
      <button class="it" data-a="reply">↩ ${tl('Reply', 'উত্তর দাও')}</button>
      <button class="it" data-a="ai">🤖 ${tl('Ask Kumar AI about this', 'এ নিয়ে Kumar AI-কে জিজ্ঞেস')}</button>
      ${m.text ? `<button class="it" data-a="copy">📋 ${tl('Copy text', 'লেখা কপি')}</button>` : ''}
      ${m.doubt && (own || T) ? `<button class="it" data-a="solve">✅ ${m.solved ? tl('Mark as not solved', 'সমাধান হয়নি করো') : tl('Mark as solved', 'সমাধান হয়েছে')}</button>` : ''}
      ${T ? `<button class="it" data-a="pin">📌 ${m.pinned ? tl('Unpin', 'পিন সরাও') : tl('Pin for everyone', 'সবার জন্য পিন')}</button>` : ''}
      ${T && m.role === 'student' ? `<button class="it" data-a="mute">🔇 ${tl('Pause this student for 24 h', 'এই শিক্ষার্থীকে ২৪ ঘণ্টা বন্ধ রাখো')}</button><button class="it" data-a="unmute">🔈 ${tl('Let this student post again', 'আবার পোস্ট করতে দাও')}</button>` : ''}
      ${own || T ? `<button class="it bad" data-a="del">🗑️ ${tl('Delete for everyone', 'সবার জন্য মুছে ফেলো')}</button>` : ''}`, (s, close) => {
      s.querySelectorAll('[data-e]').forEach(b => b.onclick = () => { close(); react(m, b.dataset.e); });
      s.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
        close(); const a = b.dataset.a, ref = DB().collection('chat').doc(m.id);
        try{
          if(a === 'reply') VIEWS.community._reply && VIEWS.community._reply(m);
          else if(a === 'ai'){ if(canPost()){ const q = tl(`Explain this: "${(m.text || (m.poll && m.poll.q) || 'the photo').slice(0, 400)}"`, `এটা বুঝিয়ে দাও: "${(m.text || (m.poll && m.poll.q) || 'ছবিটি').slice(0, 400)}"`); let img = null; if(m.media) img = await getMedia(m.media).catch(() => null); aiReply(q, {id: m.id, name: m.name, text: (m.text || '📷').slice(0, 120)}, img); } }
          else if(a === 'copy') navigator.clipboard && navigator.clipboard.writeText(m.text).then(() => toast(tl('Copied', 'কপি হয়েছে')));
          else if(a === 'solve') await ref.update({solved: !m.solved});
          else if(a === 'pin') await ref.update({pinned: !m.pinned, pinnedAt: Date.now()});
          else if(a === 'mute'){ await DB().collection('chatMute').doc(m.uid).set({name: m.name, until: Date.now() + DAY, by: myName()}); toast(tl(`${m.name} is paused for 24 hours.`, `${m.name} ২৪ ঘণ্টার জন্য বন্ধ।`)); }
          else if(a === 'unmute'){ await DB().collection('chatMute').doc(m.uid).delete(); toast(tl('Done.', 'হয়েছে।')); }
          else if(a === 'del'){ if(!confirm(tl('Delete this message for everyone?', 'মেসেজটি সবার জন্য মুছবে?'))) return; await ref.delete(); if(m.media) DB().collection('media').doc(m.media).delete().catch(() => {}); if(m.voice) DB().collection('media').doc(m.voice).delete().catch(() => {}); }
        }catch(e){ toast(tl('Not allowed or offline.', 'অনুমতি নেই বা ইন্টারনেট নেই।')); }
      });
    });
  }

  /* ================= progress numbers for stories ================= */
  function progress(){
    const h = (S.history || [])[0];
    return {streak: window.KM_UI ? KM_UI.streak() : 1, solved: Object.keys(S.last || {}).length, certs: Object.keys(S.ach || {}).length, last: h ? `${bn(h.right)}/${bn(h.total)}` : '', lastTitle: h ? h.title : ''};
  }

  /* ================= story viewer ================= */
  const BGS = ['linear-gradient(160deg,#1E205A,#4F46E5 60%,#F47916)', 'linear-gradient(160deg,#F47916,#FF3D77)', 'linear-gradient(160deg,#0EA5E9,#7C5CFF)', 'linear-gradient(160deg,#16A34A,#0EA5E9)', 'linear-gradient(160deg,#111827,#374151)', 'linear-gradient(160deg,#F59E0B,#EF4444)', 'linear-gradient(160deg,#EC4899,#8B5CF6)', 'radial-gradient(circle at 30% 20%,#FFB27A,#F47916 40%,#1E205A)'];
  const FONTS = [{id: 'bold', en: 'Bold', bn: 'বোল্ড', css: '800 1em var(--font-body)'}, {id: 'logo', en: 'Modern', bn: 'আধুনিক', css: '700 1em var(--font-logo)'}, {id: 'serif', en: 'Classic', bn: 'ক্লাসিক', css: '600 1em Georgia,serif'}, {id: 'hand', en: 'Fancy', bn: 'সুন্দর', css: '400 1.25em "Great Vibes","Hind Siliguri",cursive'}];
  const fontCss = id => (FONTS.find(f => f.id === id) || FONTS[0]).css;
  function storyBody(s, img){
    if(s.kind === 'photo') return `<img src="${E(img || s.thumb || '')}" alt="">${s.text ? `<div class="sv-cap">${E(s.text)}</div>` : ''}`;
    if(s.kind === 'video') return `<div style="width:100%;height:100%;display:flex;flex-direction:column;justify-content:center;background:${BGS[s.bg || 0]}"><iframe src="https://www.youtube-nocookie.com/embed/${E(s.yt)}?rel=0&playsinline=1&autoplay=1&modestbranding=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>${s.text ? `<div class="sv-txt" style="font-size:18px;font:${fontCss(s.font)};font-size:19px">${E(s.text)}</div>` : ''}</div>`;
    if(s.kind === 'progress'){ const p = s.stats || {}; return `<div style="width:100%;height:100%;display:flex;align-items:center;background:${BGS[s.bg || 0]}"><div class="sv-prog"><div class="brand"><img src="assets/kumar-math-logo.png" alt="">KUMAR MATH</div><div style="font-size:15px;font-weight:800;opacity:.9">${E(s.name)}</div><div class="big">🔥 ${bn(p.streak || 0)}</div><div style="font-weight:800">${tl('days in a row', 'দিন টানা পড়া')}</div><div class="tiles"><div><b>${bn(p.solved || 0)}</b>${tl('solved', 'সমাধান')}</div><div><b>${bn(p.certs || 0)}</b>${tl('certificates', 'সার্টিফিকেট')}</div><div><b>${E(p.last || '–')}</b>${tl('last quiz', 'শেষ কুইজ')}</div></div>${s.text ? `<div class="sv-txt" style="font:${fontCss(s.font)};font-size:22px;padding:6px">${E(s.text)}</div>` : ''}</div></div>`; }
    return `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:${BGS[s.bg || 0]}"><div class="sv-txt" style="font:${fontCss(s.font)};font-size:clamp(22px,6.5vw,34px)">${E(s.text)}</div></div>`;
  }
  VIEWS.story = function(arg){
    if(!ME()){ needLogin(); return; }
    startLive();
    document.body.classList.add('km-st');
    const gs = () => groups();
    let gi = Math.max(0, gs().findIndex(g => g.uid === (arg && arg.uid))), si = -1, timer = null, t0 = 0, paused = false, left = 0, raf = null, songOn = localStorage.getItem('km-story-mute') !== '1';
    const DUR = 6500;
    app.innerHTML = `<div class="sv" id="sv"><div class="sv-card" id="svCard"></div></div>`;
    const card = document.getElementById('svCard');
    let gone = false;
    const exit = () => { if(gone) return; gone = true; stopSong(); cancelAnimationFrame(raf); document.body.classList.remove('km-st'); listeners.delete(onData); if(cur && cur.view === 'story') history.back(); };
    const seenMark = s => { const m = storySeen(); m[s.id] = 1; localStorage.setItem(storySeenKey, JSON.stringify(m)); if(s.uid !== ME().uid && !(s.views || {})[ME().uid]) DB().collection('stories').doc(s.id).update({['views.' + ME().uid]: myName()}).catch(() => {}); };
    const show = async (g, i) => {
      const G = gs()[g]; if(!G){ exit(); return; }
      gi = g; si = i; const s = G.items[i];
      const own = s.uid === ME().uid, T = TEACHER(), liked = !!(s.likes || {})[ME().uid];
      card.innerHTML = `<div class="sv-body" id="svBody">${storyBody(s)}</div>
        <div class="sv-bars">${G.items.map((x, k) => `<i><b style="width:${k < i ? 100 : 0}%"></b></i>`).join('')}</div>
        <div class="sv-top">${avatar(s.name, s.role)}<div style="min-width:0"><b>${E(own ? tl('Your story', 'তোমার স্টোরি') : s.name)}</b> <small>${ago(s.at)}</small>${s.song ? `<div class="sng">🎵 ${E(songName(s.song))} · Kumar Math Beats</div>` : ''}</div>
          <span class="sp"></span>${s.song ? `<button id="svSnd" aria-label="${tl('Sound', 'শব্দ')}">${songOn ? '🔊' : '🔇'}</button>` : ''}${own || T ? `<button id="svDel" aria-label="${tl('Delete', 'মুছে ফেলো')}">🗑️</button>` : ''}<button id="svX" aria-label="${tl('Close', 'বন্ধ')}">✕</button></div>
        ${s.ann ? `<div class="sv-ann">📢 ${tl('Announcement from the teacher', 'শিক্ষকের ঘোষণা')}</div>` : ''}
        <div class="sv-tap l" id="svL"></div><div class="sv-tap r" id="svR"></div>
        <div class="sv-bot">${own ? `<button class="vw" id="svViews">👁 ${bn(Object.keys(s.views || {}).length)} · ❤️ ${bn(Object.keys(s.likes || {}).length)}</button><span style="flex:1"></span><button id="svShare" aria-label="${tl('Share to group', 'গ্রুপে শেয়ার')}" style="font-size:22px">💬</button>`
          : `<input id="svRep" maxlength="300" placeholder="${tl(`Reply to ${s.name}…`, `${s.name}-কে উত্তর দাও…`)}"><button id="svLike" class="${liked ? 'liked' : ''}" aria-label="${tl('Like', 'লাইক')}">${liked ? '❤️' : '🤍'}</button>`}</div>`;
      if(s.kind === 'photo'){ getMedia(s.media).then(d => { const im = card.querySelector('#svBody img'); if(d && im && si === i && gi === g) im.src = d; }).catch(() => {}); }
      seenMark(s);
      if(s.song && songOn && (!playing || playing.id !== s.song)) playSong(s.song); else if(!s.song) stopSong();
      // controls
      card.querySelector('#svX').onclick = exit;
      const snd = card.querySelector('#svSnd'); if(snd) snd.onclick = () => { songOn = !songOn; localStorage.setItem('km-story-mute', songOn ? '0' : '1'); snd.textContent = songOn ? '🔊' : '🔇'; songOn ? playSong(s.song) : stopSong(); };
      const del = card.querySelector('#svDel'); if(del) del.onclick = async () => { paused = true; if(confirm(tl('Delete this story?', 'স্টোরিটি মুছবে?'))){ await DB().collection('stories').doc(s.id).delete().catch(() => {}); if(s.media) DB().collection('media').doc(s.media).delete().catch(() => {}); next(); } else paused = false; };
      const lk = card.querySelector('#svLike'); if(lk) lk.onclick = () => like(s, lk);
      const rp = card.querySelector('#svRep');
      if(rp){ rp.onfocus = () => paused = true; rp.onblur = () => paused = false;
        rp.onkeydown = async e => { if(e.key !== 'Enter') return; const t = clean(rp.value); if(!t || !checkText(t) || !canPost()) return; rp.value = ''; rp.blur();
          try{ await send({text: `@${s.name} ${t}`, story: {id: s.id, text: (s.text || (s.kind === 'progress' ? '📈' : s.kind === 'photo' ? '📷' : '🎬')).slice(0, 80)}}); toast(tl('Reply sent to the group 💬', 'উত্তর গ্রুপে পাঠানো হয়েছে 💬')); }catch(er){ toast(tl('Not sent.', 'পাঠানো যায়নি।')); } }; }
      const vw = card.querySelector('#svViews'); if(vw) vw.onclick = () => { paused = true; const v = s.views || {}, l = s.likes || {}; const close = sheet(`<b>👁 ${tl('Seen by', 'দেখেছে')} ${bn(Object.keys(v).length)}</b>${Object.entries(v).map(([u, n]) => `<div class="it">${avatar(n, '')}<span>${E(n)}</span>${l[u] ? '<span style="margin-left:auto">❤️</span>' : ''}</div>`).join('') || `<div class="muted">${tl('No views yet.', 'এখনো কেউ দেখেনি।')}</div>`}`); const bg = document.querySelector('.cm-sheet-bg:last-child'); if(bg) bg.addEventListener('click', e => { if(e.target === bg) paused = false; }); };
      const sh = card.querySelector('#svShare'); if(sh) sh.onclick = async () => { if(!canPost()) return; try{ await send({text: tl('✨ I posted a new story! Check it out at the top of the group.', '✨ আমি নতুন স্টোরি দিয়েছি! গ্রুপের ওপরে দেখো।'), story: {id: s.id, text: (s.text || '').slice(0, 80)}}); toast(tl('Shared to the group', 'গ্রুপে শেয়ার হয়েছে')); }catch(e){} };
      // double tap = like, hold = pause, tap sides = prev / next
      let downAt = 0, lastTap = 0;
      ['svL', 'svR'].forEach(idn => { const z = card.querySelector('#' + idn);
        z.onpointerdown = () => { downAt = Date.now(); paused = true; };
        z.onpointerup = e => { const held = Date.now() - downAt > 260; paused = false; if(held) return;
          const now = Date.now(); if(now - lastTap < 300 && !own){ like(s, card.querySelector('#svLike'), true); burst(e); lastTap = 0; return; } lastTap = now;
          setTimeout(() => { if(lastTap === now) idn === 'svL' ? prev() : next(); }, 280); };
        z.onpointercancel = () => { paused = false; }; });
      left = s.kind === 'video' ? 0 : DUR; t0 = performance.now();
    };
    const burst = e => { const h = document.createElement('span'); h.className = 'cm-heart'; h.textContent = '❤️'; h.style.fontSize = '90px'; const r = card.getBoundingClientRect(); h.style.left = (e.clientX - r.left) + 'px'; h.style.top = (e.clientY - r.top) + 'px'; card.appendChild(h); setTimeout(() => h.remove(), 800); };
    const like = (s, btn, only) => { const me = ME().uid, on = !(s.likes || {})[me]; if(only && !on) return; s.likes = Object.assign({}, s.likes, {[me]: on || undefined}); if(btn){ btn.textContent = on ? '❤️' : '🤍'; btn.classList.toggle('liked', on); }
      DB().collection('stories').doc(s.id).update({['likes.' + me]: on ? true : firebase.firestore.FieldValue.delete()}).catch(() => {}); };
    const next = () => { const G = gs()[gi]; if(G && si + 1 < G.items.length) show(gi, si + 1); else if(gi + 1 < gs().length) show(gi + 1, 0); else exit(); };
    const prev = () => { if(si > 0) show(gi, si - 1); else if(gi > 0){ const G = gs()[gi - 1]; show(gi - 1, G.items.length - 1); } else show(gi, 0); };
    const loop = now => {
      raf = requestAnimationFrame(loop);
      if(!document.getElementById('svCard')){ cancelAnimationFrame(raf); stopSong(); document.body.classList.remove('km-st'); return; }
      if(paused || !left){ t0 = now - (DUR - left); return; }
      const p = Math.min(1, (now - t0) / DUR); left = DUR * (1 - p);
      const bar = card.querySelectorAll('.sv-bars b')[si]; if(bar) bar.style.width = (p * 100) + '%';
      if(p >= 1){ left = 0; next(); }
    };
    const onData = () => { if(si < 0 && gs().length){ show(gi, Math.max(0, gs()[gi].items.findIndex(x => !storySeen()[x.id]))); } };
    listeners.add(onData);
    if(gs().length) onData(); else card.innerHTML = `<div class="sv-body"><div class="sv-txt" style="font-size:18px">${tl('Loading…', 'লোড হচ্ছে…')}</div></div>`;
    raf = requestAnimationFrame(loop);
    setTimeout(() => { if(si < 0 && !gs().length && document.getElementById('svCard')) exit(); }, 6000);
  };

  /* ================= story maker ================= */
  VIEWS.storyNew = function(){
    if(!ME()){ needLogin(); return; }
    startLive();
    document.body.classList.add('km-st');
    const T = TEACHER(), p = progress();
    const st = {kind: 'text', text: '', bg: 0, font: 'bold', song: '', img: null, yt: '', ann: T, days: 1};
    app.innerHTML = `<div class="sm" id="sm"><div class="sm-in">
      <div class="sm-top"><button id="smX">✕</button><b>${tl('New story', 'নতুন স্টোরি')}</b><button class="post" id="smGo">${tl('Share', 'শেয়ার')} ➤</button></div>
      <div class="sm-tabs" role="group">${[['text', '✍️ ' + tl('Text', 'লেখা')], ['progress', '📈 ' + tl('My progress', 'আমার অগ্রগতি')], ['photo', '📷 ' + tl('Photo', 'ছবি')], ['video', '🎬 ' + tl('Video / reel', 'ভিডিও / রিল')]].map(([k, l]) => `<button data-kind="${k}" aria-pressed="${k === 'text'}">${l}</button>`).join('')}</div>
      <div class="sm-pv" id="smPv"></div>
      <div id="smCtl" style="display:flex;flex-direction:column;gap:10px"></div>
      <div class="sm-lb">🎵 ${tl('Add a song', 'গান যোগ করো')}</div>
      <div class="sm-songs">${[['', tl('No music', 'গান নেই')]].concat(SONGS.map(s => [s.id, tl(s.en, s.bn)])).map(([id, n]) => `<button data-song="${id}" aria-pressed="${id === ''}">${id ? '▶ ' : ''}${E(n)}</button>`).join('')}</div>
      ${T ? `<label class="sm-chk"><input type="checkbox" id="smAnn" checked> 📢 ${tl('Teacher announcement (golden ring, first for everyone)', 'শিক্ষকের ঘোষণা (সোনালি রিং, সবার আগে)')}<select id="smDays"><option value="1">24 ${tl('h', 'ঘণ্টা')}</option><option value="3">3 ${tl('days', 'দিন')}</option><option value="7">7 ${tl('days', 'দিন')}</option></select></label>` : ''}
      <div style="color:#9EA3D6;font-size:12.5px">${tl('Stories are seen by every logged-in Kumar Math student and disappear after 24 hours. Songs are original Kumar Math tunes.', 'স্টোরি সব লগইন করা Kumar Math শিক্ষার্থী দেখতে পায় এবং ২৪ ঘণ্টা পর মুছে যায়। গানগুলো Kumar Math-এর নিজস্ব সুর।')}</div>
    </div></div>`;
    const pv = document.getElementById('smPv'), ctl = document.getElementById('smCtl');
    const preview = () => { const s = {...st, name: myName(), stats: p, thumb: st.img && st.img.data}; pv.style.background = st.kind === 'photo' && !st.img ? '#222' : ''; pv.innerHTML = st.kind === 'photo' && !st.img ? `<div class="sv-txt" style="font-size:16px">📷 ${tl('Choose a photo', 'একটি ছবি বেছে নাও')}</div>` : st.kind === 'video' && !st.yt ? `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:${BGS[st.bg]}"><div class="sv-txt" style="font-size:16px">🎬 ${tl('Paste a YouTube / Shorts link', 'YouTube / Shorts লিংক দাও')}</div></div>` : st.kind === 'video' ? `<div style="width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:${BGS[st.bg]}"><img src="https://i.ytimg.com/vi/${E(st.yt)}/hqdefault.jpg" style="width:92%;height:auto;border-radius:12px" alt=""><div class="sv-txt" style="font:${fontCss(st.font)};font-size:17px;padding:4px 12px">${E(st.text)}</div></div>` : storyBody(s, st.img && st.img.data); };
    const swatches = () => `<div class="sm-lb">${tl('Background', 'ব্যাকগ্রাউন্ড')}</div><div class="sm-sw">${BGS.map((b, i) => `<button data-bg="${i}" style="background:${b}" aria-pressed="${i === st.bg}" aria-label="${tl('Background', 'ব্যাকগ্রাউন্ড')} ${i + 1}"></button>`).join('')}</div>
      <div class="sm-lb">${tl('Text style', 'লেখার ধরন')}</div><div class="sm-ft">${FONTS.map(f => `<button data-font="${f.id}" aria-pressed="${f.id === st.font}">${tl(f.en, f.bn)}</button>`).join('')}</div>`;
    const ideas = {text: [tl('Today I learned… 💡', 'আজ শিখলাম… 💡'), tl('Study tip: solve 10 MCQs every morning ☀️', 'টিপস: প্রতিদিন সকালে ১০টি MCQ ☀️'), tl('Finished a full chapter today! 🎉', 'আজ একটা পুরো অধ্যায় শেষ! 🎉')], progress: [tl('Never giving up 💪', 'হার মানবো না 💪'), tl('One step closer to my goal 🎯', 'লক্ষ্যের আরও কাছে 🎯')]};
    const controls = () => {
      const k = st.kind;
      ctl.innerHTML = (k === 'photo' ? `<button class="sm-pick" id="smPick">📷 ${st.img ? tl('Change photo', 'ছবি বদলাও') : tl('Choose or take a photo', 'ছবি বেছে নাও বা তোলো')}</button>` : '')
        + (k === 'video' ? `<input type="url" id="smYt" placeholder="https://youtube.com/shorts/…" value="${st.yt ? 'https://youtu.be/' + E(st.yt) : ''}"><div style="color:#9EA3D6;font-size:12.5px">${tl('Upload your teaching or study video to YouTube (Public or Unlisted), then paste the link.', 'তোমার পড়ানোর বা পড়ার ভিডিও YouTube-এ দাও (Public বা Unlisted), তারপর লিংক দাও।')}</div>` : '')
        + `<textarea id="smT" rows="${k === 'text' ? 3 : 2}" maxlength="300" placeholder="${k === 'text' ? tl('Write something… a tip, a goal, what you learned', 'কিছু লেখো… টিপস, লক্ষ্য, কী শিখলে') : tl('Add a caption (optional)', 'ক্যাপশন দাও (ইচ্ছা হলে)')}">${E(st.text)}</textarea>`
        + (ideas[k] ? `<div class="sm-ft">${ideas[k].map(t => `<button data-idea="${E(t)}">${E(t)}</button>`).join('')}</div>` : '')
        + (k !== 'photo' ? swatches() : '');
      const ta = ctl.querySelector('#smT'); ta.oninput = () => { st.text = ta.value; preview(); };
      ctl.querySelectorAll('[data-idea]').forEach(b => b.onclick = () => { st.text = b.dataset.idea; ta.value = st.text; preview(); });
      ctl.querySelectorAll('[data-bg]').forEach(b => b.onclick = () => { st.bg = +b.dataset.bg; ctl.querySelectorAll('[data-bg]').forEach(x => x.setAttribute('aria-pressed', x === b)); preview(); });
      ctl.querySelectorAll('[data-font]').forEach(b => b.onclick = () => { st.font = b.dataset.font; ctl.querySelectorAll('[data-font]').forEach(x => x.setAttribute('aria-pressed', x === b)); preview(); });
      const pk = ctl.querySelector('#smPick'); if(pk) pk.onclick = async () => { const f = await pickFile('image/*'); if(!f) return; try{ st.img = await fileToJpeg(f, 1080, 650000); controls(); preview(); }catch(e){ toast(tl('Could not open that photo.', 'ছবিটি খোলা গেল না।')); } };
      const yt = ctl.querySelector('#smYt'); if(yt) yt.oninput = () => { st.yt = ytId(yt.value.trim()); preview(); };
    };
    document.querySelectorAll('[data-kind]').forEach(b => b.onclick = () => { st.kind = b.dataset.kind; document.querySelectorAll('[data-kind]').forEach(x => x.setAttribute('aria-pressed', x === b)); if(st.kind === 'progress' && !st.text) st.text = ideas.progress[0]; controls(); preview(); });
    document.querySelectorAll('[data-song]').forEach(b => b.onclick = () => { st.song = b.dataset.song; document.querySelectorAll('[data-song]').forEach(x => x.setAttribute('aria-pressed', x === b)); st.song ? playSong(st.song) : stopSong(); });
    const close = () => { stopSong(); document.body.classList.remove('km-st'); if(cur && cur.view === 'storyNew') history.back(); };
    document.getElementById('smX').onclick = close;
    const goB = document.getElementById('smGo');
    goB.onclick = async () => {
      if(!canPost()) return;
      const text = clean(st.text).slice(0, 300);
      if(st.kind === 'text' && !text) return toast(tl('Write something first.', 'আগে কিছু লেখো।'));
      if(st.kind === 'photo' && !st.img) return toast(tl('Choose a photo first.', 'আগে ছবি বেছে নাও।'));
      if(st.kind === 'video' && !st.yt) return toast(tl('Paste a YouTube link.', 'YouTube লিংক দাও।'));
      if(text && !checkText(text)) return;
      goB.disabled = true; goB.textContent = '…';
      try{
        const ann = T && document.getElementById('smAnn') && document.getElementById('smAnn').checked;
        const days = ann ? +document.getElementById('smDays').value : 1;
        const doc = {uid: ME().uid, name: myName(), role: T ? 'teacher' : 'student', kind: st.kind, text, bg: st.bg, font: st.font, song: st.song, at: TS(), exp: Date.now() + days * DAY, likes: {}, views: {}, ann: !!ann};
        if(st.kind === 'photo'){ doc.media = await sendMedia('img', st.img.data); doc.thumb = st.img.thumb; }
        if(st.kind === 'video') doc.yt = st.yt;
        if(st.kind === 'progress') doc.stats = {streak: p.streak, solved: p.solved, certs: p.certs, last: p.last};
        await DB().collection('stories').add(doc); lastSend = Date.now();
        toast(tl('Story shared! ✨', 'স্টোরি শেয়ার হয়েছে! ✨'));
        close();
      }catch(e){ goB.disabled = false; goB.textContent = tl('Share', 'শেয়ার') + ' ➤'; toast(tl('Could not share. Check the internet.', 'শেয়ার করা যায়নি। ইন্টারনেট দেখো।')); }
    };
    controls(); preview();
  };

  /* ================= on the Home screen: stories + latest chat ================= */
  if(VIEWS.home){
    const homePrev = VIEWS.home;
    VIEWS.home = function(){
      homePrev.apply(this, arguments);
      if(!ME()) return;
      startLive();
      const sec = document.createElement('section'); sec.className = 'card cm-home'; sec.id = 'cmHome';
      const draw = () => {
        if(!document.getElementById('cmHome')){ listeners.delete(draw); return; }
        const last = [...MSGS].reverse().find(m => m.text || m.media || m.poll || m.voice), n = unread();
        sec.innerHTML = `<div class="cm-hh"><span class="hi">💬</span><b>${tl('Kumar Math Family', 'Kumar Math পরিবার')}</b><button class="go" id="cmOpen">${tl('Open chat', 'চ্যাট খোলো')} ›</button></div>${stripHTML()}
          <button class="cm-last" id="cmLast">${last ? avatar(last.role === 'ai' ? 'Kumar AI' : last.name, last.role) : '<span class="cm-av ai">🤖</span>'}<span class="tx">${last ? `<b>${E(last.role === 'ai' ? 'Kumar AI' : last.name)}:</b> ${E(last.text || (last.media ? '📷 ' + tl('Photo', 'ছবি') : last.poll ? '📊 ' + last.poll.q : '🎤 ' + tl('Voice note', 'ভয়েস নোট')))}` : tl('Say hi to your classmates, teacher and Kumar AI 👋', 'সহপাঠী, শিক্ষক আর Kumar AI-কে হাই বলো 👋')}</span>${n ? `<span class="cm-unread">${n > 99 ? '99+' : bn(n)}</span>` : '›'}</button>`;
        wireStrip(sec);
        sec.querySelector('#cmOpen').onclick = sec.querySelector('#cmLast').onclick = () => go('community');
      };
      const hero = app.querySelector('.hero, .home-hero, section');
      if(hero) hero.after(sec); else app.prepend(sec);
      listeners.add(draw); draw();
    };
  }

  const goPrev = window.go;
  window.go = function(v){ document.body.classList.toggle('km-chat', v === 'community'); if(v !== 'story' && v !== 'storyNew'){ document.body.classList.remove('km-st'); stopSong(); } return goPrev.apply(this, arguments); };
  addEventListener('popstate', () => setTimeout(() => { document.body.classList.toggle('km-chat', !!cur && cur.view === 'community'); if(!cur || (cur.view !== 'story' && cur.view !== 'storyNew')){ document.body.classList.remove('km-st'); stopSong(); } badge(); }, 0));

  window.KM_COMMUNITY = {open: () => go('community'), playSong, stopSong, songs: SONGS};
})();
