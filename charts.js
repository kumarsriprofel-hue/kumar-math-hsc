/* Small SVG charts for results and progress: line (trend over tests) and horizontal bars (compare batches,
   subjects, grades). Colours follow the data-viz reference palette (blue, orange, aqua), tuned for light and dark.
   Every mark has a hover/tap tooltip (data-tip); text uses the ink colours, never the series colour. */
(function(){
  'use strict';
  const css = document.createElement('style');
  css.textContent = `
:root{--s1:#2a78d6;--s2:#eb6834;--s3:#1baf7a}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--s1:#3987e5;--s2:#d95926;--s3:#199e70}}
:root[data-theme="dark"]{--s1:#3987e5;--s2:#d95926;--s3:#199e70}
.kc{display:flex;flex-direction:column;gap:8px;min-width:0}
.kc-h{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap}
.kc-h b{color:var(--navy);font-size:15px}
.kc svg{width:100%;height:auto;display:block;overflow:visible;max-height:300px}
.kc .gr{stroke:var(--line);stroke-width:1}
.kc .ax{fill:var(--muted);font:600 11px var(--font-body)}
.kc .hit{fill:transparent;cursor:pointer}
.kc-legend{display:flex;gap:14px;flex-wrap:wrap;font-size:12.5px;color:var(--muted);font-weight:700}
.kc-legend i{display:inline-block;width:16px;height:4px;border-radius:2px;vertical-align:middle;margin-right:6px}
.kbars{display:flex;flex-direction:column;gap:9px}
.kbar{display:grid;grid-template-columns:minmax(70px,34%) minmax(0,1fr) auto;gap:10px;align-items:center;font-size:13.5px}
.kbar .l{color:var(--ink);font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.kbar .t{height:12px;border-radius:4px;background:var(--soft);overflow:hidden;cursor:pointer}
.kbar .t i{display:block;height:100%;border-radius:0 4px 4px 0;min-width:2px}
.kbar .v{color:var(--ink);font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap}
.kbar .v small{color:var(--muted);font-weight:600}
.kc-tip{position:fixed;z-index:90;pointer-events:none;background:var(--ink);color:var(--bg);font:600 12.5px/1.4 var(--font-body);padding:7px 10px;border-radius:10px;max-width:250px;box-shadow:0 8px 24px rgba(0,0,0,.25);opacity:0;transition:opacity .12s}
.kc-tip.on{opacity:1}
.kc-empty{color:var(--muted);font-size:14px;padding:8px 0}
`;
  document.head.appendChild(css);

  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const N = v => (typeof bn === 'function' ? bn(v) : String(v));
  const R1 = v => Math.round(v * 10) / 10;

  /* ---------- tooltip (mouse hover and tap) ---------- */
  const tip = document.createElement('div'); tip.className = 'kc-tip'; tip.setAttribute('role', 'status');
  document.addEventListener('DOMContentLoaded', () => document.body.appendChild(tip));
  if(document.body) document.body.appendChild(tip);
  let hideT = null;
  function show(el, x, y){
    tip.textContent = el.getAttribute('data-tip'); tip.classList.add('on');
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + 'px';
    tip.style.top = Math.max(8, y - h - 14) + 'px';
    clearTimeout(hideT);
  }
  const hide = () => { hideT = setTimeout(() => tip.classList.remove('on'), 80); };
  document.addEventListener('pointerover', e => { const el = e.target.closest && e.target.closest('.kc [data-tip]'); if(el) show(el, e.clientX, e.clientY); });
  document.addEventListener('pointermove', e => { const el = e.target.closest && e.target.closest('.kc [data-tip]'); if(el) show(el, e.clientX, e.clientY); });
  document.addEventListener('pointerout', e => { if(e.target.closest && e.target.closest('.kc [data-tip]')) hide(); });
  document.addEventListener('pointerdown', e => { const el = e.target.closest && e.target.closest('.kc [data-tip]'); if(el) show(el, e.clientX, e.clientY); else tip.classList.remove('on'); });
  addEventListener('scroll', () => tip.classList.remove('on'), {passive: true});

  /* ---------- line: values over a sequence (tests), 0..max ---------- */
  // labels: [{short, full}], series: [{name, color, values:[number|null]}]
  function line({title, note, labels, series, max = 100, unit = '%'}){
    const n = labels.length;
    if(!n || !series.some(s => s.values.some(v => v !== null && v !== undefined))) return '';
    const W = 420, H = 210, L = 38, Rm = 14, T = 12, B = 30;
    const x = i => n === 1 ? (L + (W - L - Rm) / 2) : L + i * (W - L - Rm) / (n - 1);
    const y = v => T + (1 - Math.max(0, Math.min(max, v)) / max) * (H - T - B);
    const ticks = [0, 25, 50, 75, 100].map(p => p * max / 100);
    let g = ticks.map(t => `<line class="gr" x1="${L}" x2="${W - Rm}" y1="${y(t)}" y2="${y(t)}"/><text class="ax" x="${L - 6}" y="${y(t) + 4}" text-anchor="end">${N(R1(t))}${unit}</text>`).join('');
    const step = Math.max(1, Math.ceil(n / 6));
    g += labels.map((lb, i) => (i % step === 0 || i === n - 1) ? `<text class="ax" x="${x(i)}" y="${H - 8}" text-anchor="middle">${E(lb.short)}</text>` : '').join('');
    series.forEach(s => {
      let d = '', pen = false;
      s.values.forEach((v, i) => { if(v === null || v === undefined){ pen = false; return; } d += (pen ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); pen = true; });
      g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
      s.values.forEach((v, i) => {
        if(v === null || v === undefined) return;
        g += `<circle cx="${x(i)}" cy="${y(v)}" r="4.5" fill="${s.color}" stroke="var(--surface)" stroke-width="2"/>`;
        g += `<circle class="hit" cx="${x(i)}" cy="${y(v)}" r="13" data-tip="${E(s.name)} · ${E(labels[i].full)}: ${N(R1(v))}${unit}"/>`;
      });
    });
    const legend = series.length > 1 ? `<div class="kc-legend">${series.map(s => `<span><i style="background:${s.color}"></i>${E(s.name)}</span>`).join('')}</div>` : '';
    return `<div class="kc">${title ? `<div class="kc-h"><b>${E(title)}</b>${note ? `<span class="msg">${E(note)}</span>` : ''}</div>` : ''}${legend}
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${E(title || '')}">${g}</svg></div>`;
  }

  /* ---------- horizontal bars: compare categories ---------- */
  // items: [{label, value, text?, sub?, tip?}]
  function bars({title, note, items, max, unit = '%', color = 'var(--s1)'}){
    if(!items.length) return '';
    const m = max || Math.max(1, ...items.map(i => i.value));
    return `<div class="kc">${title ? `<div class="kc-h"><b>${E(title)}</b>${note ? `<span class="msg">${E(note)}</span>` : ''}</div>` : ''}<div class="kbars">${items.map(i => {
      const w = Math.max(0, Math.min(100, i.value / m * 100));
      const txt = i.text ?? (N(R1(i.value)) + unit);
      return `<div class="kbar"><span class="l" title="${E(i.label)}">${E(i.label)}</span><span class="t" data-tip="${E(i.tip || (i.label + ': ' + txt + (i.sub ? ' · ' + i.sub : '')))}"><i style="width:${w}%;background:${i.color || color}"></i></span><span class="v">${E(txt)}${i.sub ? ` <small>${E(i.sub)}</small>` : ''}</span></div>`;
    }).join('')}</div></div>`;
  }

  window.KM_CHART = {line, bars};
})();
