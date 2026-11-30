/* Kumar Math people: original flat-style characters drawn in SVG (no stock images).
   Poses: stand (arms: down, point, wave, tablet, laptop, book, cert) and sit (laptop, think).
   Scenes: hero (classroom with a board), together (study group), cert (certificate), end (welcome).
   Characters slide in when their scene scrolls into view. */
(function(){
  'use strict';
  const C = {orange: '#F47A2B', orangeD: '#DE6418', teal: '#0F6466', tealL: '#1A8587', dark: '#1F2433', shoe: '#0F5C5C', ink: '#1B1B1F', screen: '#E6EBF2', screenE: '#A3B1C2', white: '#FFFFFF'};
  const SK = ['#8D5524', '#C68642', '#E0AC69', '#6B3E26', '#A86B3C'];
  const P = (d, fill, extra) => `<path d="${d}" fill="${fill}" ${extra || ''}/>`;
  const L = (d, color, w) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const O = (cx, cy, r, fill) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;

  // hair drawn behind (back) and on top of the head (front); head centre hx,hy
  function hair(style, hx, hy, color, part){
    const h = color;
    if(style === 'long') return part === 'back' ? P(`M${hx - 16} ${hy - 2} Q${hx - 19} ${hy + 26} ${hx - 12} ${hy + 34} L${hx + 12} ${hy + 34} Q${hx + 19} ${hy + 26} ${hx + 16} ${hy - 2} Z`, h)
      : P(`M${hx - 16} ${hy + 2} Q${hx - 16} ${hy - 19} ${hx} ${hy - 18} Q${hx + 17} ${hy - 19} ${hx + 16} ${hy + 4} Q${hx + 9} ${hy - 7} ${hx - 3} ${hy - 9} Q${hx - 11} ${hy - 6} ${hx - 16} ${hy + 2} Z`, h);
    if(style === 'afro') return part === 'back' ? O(hx, hy - 4, 23, h) + [[-17, -12], [-8, -22], [5, -24], [17, -15], [21, -2], [-21, -1]].map(([x, y]) => O(hx + x, hy + y, 8, h)).join('') : '';
    if(style === 'curly') return part === 'back' ? [[-15, -4], [-11, -14], [-2, -19], [8, -18], [15, -10], [17, 1], [-17, 6], [-14, 14]].map(([x, y]) => O(hx + x, hy + y, 7.5, h)).join('')
      : [[-8, -15], [1, -17], [9, -14]].map(([x, y]) => O(hx + x, hy + y, 6, h)).join('');
    if(style === 'bun') return part === 'back' ? O(hx + 2, hy - 21, 8, h) : P(`M${hx - 15} ${hy + 1} Q${hx - 15} ${hy - 17} ${hx} ${hy - 16} Q${hx + 16} ${hy - 17} ${hx + 15} ${hy + 2} Q${hx + 8} ${hy - 7} ${hx - 2} ${hy - 8} Q${hx - 10} ${hy - 6} ${hx - 15} ${hy + 1} Z`, h);
    // short
    return part === 'back' ? '' : P(`M${hx - 15} ${hy + 1} Q${hx - 16} ${hy - 17} ${hx} ${hy - 16} Q${hx + 16} ${hy - 16} ${hx + 15} ${hy + 1} Q${hx + 14} ${hy - 6} ${hx + 6} ${hy - 7} Q${hx - 8} ${hy - 9} ${hx - 15} ${hy + 1} Z`, h);
  }
  function face(hx, hy, skin, look){
    const dx = look === 'right' ? 3 : 0;
    return O(hx, hy, 15, skin) + O(hx - 15, hy + 2, 3.2, skin) + O(hx + 15, hy + 2, 3.2, skin)
      + O(hx - 5 + dx, hy + 1, 1.7, C.ink) + O(hx + 5 + dx, hy + 1, 1.7, C.ink)
      + L(`M${hx - 4 + dx} ${hy + 7} Q${hx + dx} ${hy + 10} ${hx + 4 + dx} ${hy + 7}`, C.ink, 1.5);
  }
  const laptopProp = (x, y, w) => `<path d="M${x} ${y} L${x - 4} ${y - w * .72} L${x + w * .82} ${y - w * .76} L${x + w} ${y} Z" fill="${C.screen}" stroke="${C.screenE}" stroke-width="2"/>${O(x + w * .45, y - w * .38, 2.4, C.screenE)}${L(`M${x - 6} ${y + 1} L${x + w + 4} ${y + 1}`, C.screenE, 4)}`;

  /* standing person, feet on y=200, body centre x=60 */
  function stand(o){
    const {skin, hairC = C.ink, style = 'short', top = C.orange, pants = C.dark, arms = 'down', look} = o;
    const hx = 60, hy = 42;
    let s = hair(style, hx, hy, hairC, 'back');
    s += L('M53 120 L51 194', pants, 15) + L('M67 120 L70 194', pants, 15);
    s += `<ellipse cx="48" cy="199" rx="11" ry="5" fill="${C.shoe}"/><ellipse cx="73" cy="199" rx="11" ry="5" fill="${C.shoe}"/>`;
    s += P('M43 69 Q60 60 77 69 L79 123 Q60 130 41 123 Z', top) + P('M60 64 L60 126', 'none', `stroke="${C.orangeD}" stroke-opacity=".18" stroke-width="2"`);
    s += `<rect x="55.5" y="53" width="9" height="11" rx="3" fill="${skin}"/>`;
    s += face(hx, hy, skin, look) + hair(style, hx, hy, hairC, 'front');
    const hand = (x, y) => O(x, y, 5.2, skin);
    const leftDown = L('M45 73 Q37 96 39 115', top, 12) + hand(39, 119);
    const rightDown = L('M75 73 Q83 96 81 115', top, 12) + hand(81, 119);
    if(arms === 'point') s += leftDown + L('M75 73 Q96 72 111 60', top, 12) + hand(114, 58) + L('M116 57 L146 40', '#5B3A1E', 3);
    else if(arms === 'wave') s += leftDown + L('M75 73 Q94 62 92 40', top, 12) + hand(92, 35) + L('M98 26 Q103 30 101 36 M86 24 Q83 28 85 32', C.orange, 2);
    else if(arms === 'tablet') s += rightDown + L('M45 73 Q34 98 50 104', top, 12) + `<rect x="38" y="84" width="23" height="30" rx="3" fill="${C.white}" stroke="#CBD5E1" stroke-width="2"/>` + hand(52, 104);
    else if(arms === 'laptop') s += L('M45 73 Q42 96 55 101', top, 12) + L('M75 73 Q79 96 67 101', top, 12) + laptopProp(40, 103, 42) + hand(56, 101) + hand(66, 101);
    else if(arms === 'book') s += L('M45 73 Q40 94 52 100', top, 12) + L('M75 73 Q80 94 68 100', top, 12) + `<rect x="47" y="80" width="27" height="33" rx="3" fill="#2B6CB0"/><rect x="50" y="83" width="21" height="27" rx="2" fill="#4A90D9"/>` + hand(52, 100) + hand(68, 100);
    else if(arms === 'cert') s += L('M45 73 Q40 92 46 100', top, 12) + L('M75 73 Q80 92 74 100', top, 12)
      + `<rect x="34" y="78" width="52" height="38" rx="3" fill="#FFF8E7" stroke="#D4A63A" stroke-width="3"/><path d="M42 89 H78 M46 97 H74 M50 104 H70" stroke="#C9A14A" stroke-width="2.4" stroke-linecap="round"/>${O(76, 110, 6, '#F59E0B')}<path d="M73 114 L71 123 L76 119 L80 123 L79 114" fill="#E0731A"/>` + hand(45, 101) + hand(75, 101);
    else s += leftDown + rightDown;
    return s;
  }
  /* sitting person on a chair (chair on the left), facing right; feet on y=200 */
  function sit(o){
    const {skin, hairC = C.ink, style = 'short', top = C.orange, pants = C.dark, pose = 'laptop'} = o;
    const hx = 50, hy = 44;
    let s = L('M28 66 L33 128', C.teal, 7) + L('M27 129 L84 129', C.teal, 8) + L('M35 133 L31 198', C.teal, 5) + L('M78 133 L84 198', C.teal, 5);
    s += hair(style, hx, hy, hairC, 'back');
    s += L('M44 123 L88 126', pants, 15) + L('M54 124 L93 128', pants, 15) + L('M88 126 L90 191', pants, 14) + L('M93 128 L98 191', pants, 14);
    s += `<ellipse cx="94" cy="197" rx="11" ry="5" fill="${C.shoe}"/><ellipse cx="102" cy="197" rx="11" ry="5" fill="${C.shoe}"/>`;
    s += P('M35 70 Q50 61 65 70 L65 125 Q50 131 35 125 Z', top);
    s += `<rect x="45.5" y="55" width="9" height="11" rx="3" fill="${skin}"/>`;
    s += face(hx, hy, skin, 'right') + hair(style, hx, hy, hairC, 'front');
    const hand = (x, y) => O(x, y, 5.2, skin);
    if(pose === 'think') s += `<rect x="70" y="112" width="30" height="8" rx="2" fill="#4A90D9"/>` + L('M38 75 Q46 104 74 112', top, 12) + hand(76, 112) + L('M62 75 Q78 88 64 64', top, 12) + hand(62, 61) + `<text x="76" y="26" font-family="Space Grotesk,sans-serif" font-weight="700" font-size="18" fill="${C.orange}">?</text>`;
    else s += laptopProp(73, 122, 32) + L('M38 75 Q46 104 72 114', top, 12) + L('M62 75 Q74 98 87 111', top, 12) + hand(74, 114) + hand(89, 111);
    return s;
  }
  const person = (o, x, y, sc) => `<g transform="translate(${x} ${y}) scale(${sc})">${o.sit ? sit(o) : stand(o)}</g>`;
  // wrap: slide-in direction and delay; inner bob for a little life
  const anim = (inner, dx, d, bob) => `<g class="kp-c" style="--dx:${dx}px;--d:${d}s"><g class="${bob ? 'kp-bob' : ''}" style="--bd:${(d * 1.7) % 3}s">${inner}</g></g>`;

  const PEOPLE = {
    teacher: {skin: SK[3], style: 'short', top: C.tealL, arms: 'point', look: 'right'},
    curly: {skin: SK[0], style: 'curly', sit: true},
    bun: {skin: SK[2], style: 'bun', sit: true},
    long: {skin: SK[1], style: 'long', arms: 'laptop'},
    afro: {skin: SK[4], style: 'afro', sit: true, pose: 'think'}
  };

  function board(x, y, w, h){
    return `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" fill="#fff" stroke="#E2E8F0" stroke-width="4"/>
      <rect x="${x}" y="${y}" width="${w}" height="30" rx="16" fill="#F1F5F9"/><rect x="${x}" y="${y + 18}" width="${w}" height="12" fill="#F1F5F9"/>
      ${[0, 1, 2].map(i => O(x + 20 + i * 14, y + 15, 4, ['#F87171', '#FBBF24', '#34D399'][i])).join('')}
      ${O(x + 48, y + 66, 22, '#FFF1E6')}<text x="${x + 48}" y="${y + 76}" text-anchor="middle" font-family="Space Grotesk,sans-serif" font-weight="700" font-size="28" fill="${C.orange}">π</text>
      <text x="${x + 84}" y="${y + 64}" font-family="Space Grotesk,sans-serif" font-weight="700" font-size="19" fill="#1E2062">x² + y² = r²</text>
      ${[[84, 82, 120, C.orange], [84, 98, 80, C.teal], [24, 124, 150, '#CBD5E1'], [24, 140, 110, C.orange], [24, 156, 160, '#CBD5E1'], [24, 172, 90, C.teal], [24, 188, 130, '#CBD5E1']].map(([dx, dy, ww, c]) => `<rect x="${x + dx}" y="${y + dy}" width="${ww}" height="7" rx="3.5" fill="${c}"/>`).join('')}
      <g transform="translate(${x + w - 130} ${y + 118})"><path d="M0 70 H110 M10 80 V0" stroke="#94A3B8" stroke-width="2"/><path d="M10 66 Q40 64 55 40 T108 6" fill="none" stroke="${C.tealL}" stroke-width="3.5" stroke-linecap="round"/>${O(55, 40, 4, C.orange)}</g>
    </g>`;
  }
  const gear = (x, y, r) => `<g opacity=".08" fill="#1E2062">${O(x, y, r, '#1E2062')}${Array.from({length: 8}, (_, i) => `<rect x="${x - r * .18}" y="${y - r * 1.28}" width="${r * .36}" height="${r * .5}" rx="3" transform="rotate(${i * 45} ${x} ${y})"/>`).join('')}</g>`;

  const SCENES = {
    hero: () => `<svg class="kp-scene" viewBox="0 0 690 400" role="img" aria-label="${tl('A teacher and students learning together', 'শিক্ষক ও শিক্ষার্থীরা একসাথে শিখছে')}">
      ${gear(110, 70, 26)}${gear(600, 60, 20)}${gear(560, 300, 16)}
      <ellipse cx="345" cy="390" rx="330" ry="10" fill="#1E2062" opacity=".06"/>
      ${anim(board(150, 26, 370, 236), 0, 0)}
      <rect x="320" y="262" width="30" height="40" fill="#CBD5E1"/><rect x="290" y="300" width="90" height="8" rx="4" fill="#CBD5E1"/>
      ${anim(person(PEOPLE.long, 566, 220, .83), 80, .5, true)}
      ${anim(person(PEOPLE.teacher, 168, 176, 1.04), -90, .15)}
      ${anim(person(PEOPLE.curly, -2, 196, .95), -90, .3, true)}
      ${anim(person(PEOPLE.bun, 338, 205, .9), 90, .4, true)}
      ${anim(person(PEOPLE.afro, 456, 196, .95), 90, .6, true)}
    </svg>`,
    together: () => `<svg class="kp-scene" viewBox="0 0 420 230" role="img" aria-label="${tl('Students studying together', 'শিক্ষার্থীরা একসাথে পড়ছে')}">
      ${gear(370, 40, 18)}<ellipse cx="210" cy="222" rx="200" ry="7" fill="#1E2062" opacity=".06"/>
      ${anim(person({skin: SK[1], style: 'bun', sit: true}, 0, 31, .95), -80, 0, true)}
      ${anim(person({skin: SK[3], style: 'short', arms: 'book', top: C.tealL}, 150, 20, 1), 0, .2)}
      ${anim(person({skin: SK[4], style: 'curly', sit: true, pose: 'think'}, 280, 31, .95), 80, .35, true)}
    </svg>`,
    cert: () => `<svg class="kp-scene" viewBox="0 0 320 230" role="img" aria-label="${tl('Students with a certificate', 'সার্টিফিকেট হাতে শিক্ষার্থী')}">
      ${gear(40, 40, 16)}<ellipse cx="160" cy="222" rx="150" ry="7" fill="#1E2062" opacity=".06"/>
      ${[[60, 30, '#F59E0B'], [250, 26, C.orange], [150, 12, '#34D399'], [280, 90, '#60A5FA'], [30, 110, '#F472B6']].map(([x, y, c], i) => `<g class="kp-c" style="--dx:0px;--d:${.5 + i * .08}s"><path d="M${x} ${y} l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3 l8 -3 z" fill="${c}"/></g>`).join('')}
      ${anim(person({skin: SK[2], style: 'long', arms: 'cert'}, 40, 22, 1), -80, 0, true)}
      ${anim(person({skin: SK[0], style: 'afro', arms: 'wave'}, 170, 22, 1), 80, .2, true)}
    </svg>`,
    end: () => `<svg class="kp-scene" viewBox="0 0 520 230" role="img" aria-label="${tl('Teacher welcoming students', 'শিক্ষক শিক্ষার্থীদের স্বাগত জানাচ্ছেন')}">
      ${gear(470, 50, 20)}<ellipse cx="260" cy="222" rx="250" ry="7" fill="#1E2062" opacity=".06"/>
      ${anim(person({skin: SK[2], style: 'curly', arms: 'tablet'}, 10, 22, 1), -90, 0, true)}
      ${anim(person({skin: SK[3], style: 'short', arms: 'wave', top: C.tealL}, 140, 14, 1.04), -40, .15)}
      ${anim(person({skin: SK[1], style: 'bun', arms: 'book'}, 270, 22, 1), 40, .3, true)}
      ${anim(person({skin: SK[4], style: 'afro', arms: 'laptop'}, 390, 22, 1), 90, .45, true)}
    </svg>`
  };

  const css = document.createElement('style');
  css.textContent = `
.kp-scene{display:block;width:100%;height:auto;overflow:visible}
.kp-c{opacity:0}
.kp-scene.in .kp-c{animation:kpIn .9s cubic-bezier(.2,.8,.2,1) var(--d,0s) both}
.kp-scene.in .kp-bob{animation:kpBob 4.5s ease-in-out calc(1.2s + var(--bd,0s)) infinite}
@keyframes kpIn{from{opacity:0;transform:translateX(var(--dx,0px)) translateY(10px)}to{opacity:1;transform:none}}
@keyframes kpBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
@media (prefers-reduced-motion:reduce){.kp-c{opacity:1}.kp-scene.in .kp-c,.kp-scene.in .kp-bob{animation:none}}
`;
  document.head.appendChild(css);

  // start the slide-in when a scene scrolls into view
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } }), {threshold: .25}) : null;
  function watch(root){ (root || document).querySelectorAll('.kp-scene:not(.in)').forEach(s => io ? io.observe(s) : s.classList.add('in')); }

  window.KM_PEOPLE = {scene: name => SCENES[name] ? SCENES[name]() : '', watch, stand, sit};
})();
