// caja({ ok, rev, c, p, otro }): una tarea. ok: hecha · rev: por revisar · c: color · p: subtareas hechas (0-1) · otro: color de con quién se comparte
const OJO = '<path d="M1.5 12S5.5 5 12 5s10.500 7 10.500 7-4 7-10.500 7S1.500 12 1.500 12z"/><circle cx="12" cy="12" r="3.200"/>', CHULO = '<path d="M4.5 12.800l4.800 4.700L19.500 7"/>';
const caja = ({ ok, rev, c = 'porhacer', p = 0, otro } = {}, extra = '') =>
  `<div class="bx${ok ? ' ok' : ''}${rev ? ' rev' : ''}" ${extra} style="--c:var(--${c});--p:${p};${otro ? `--otro:var(--${otro})` : ''}"><svg viewBox="0 0 24 24">${rev ? OJO : CHULO}</svg>${otro ? '<i></i>' : ''}</div>`;
const H = (otro) => ({ ok: true, otro }), C = (p, otro) => ({ c: 'curso', p, otro }), P = (otro) => ({ otro }), R = () => ({ rev: true, c: 'revision', p: 1 });
const torre = (s, cajas, n = 6) => `<div class="torre" style="--s:${s}px;--n:${n}">${cajas.map((x) => (x ? caja(x) : '<span></span>')).join('')}</div>`;
// Iconos de los tipos de archivo. ficha(tipo, px): cuadro de color con su icono
const ICO = {
  tabla: ['#10b981', '<rect x="3" y="4" width="18" height="16" rx="2.500"/><path d="M3 9.500h18M3 14.800h18M9.500 9.500V20"/>'],
  pizarra: ['#a78bfa', '<rect x="2.500" y="4" width="7.500" height="6" rx="1.500"/><path d="M17.500 13l4 4-4 4-4-4zM10 7h4.500a3 3 0 0 1 3 3v2M15.500 10.200l2 2 2-2"/>'],
  carpeta: ['#febe00', '<path d="M3 7a2 2 0 0 1 2-2h4l2.500 2.500H19a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'],
  tarea: ['#308ce8', '<rect x="4" y="4" width="16" height="16" rx="3.500"/><path d="M8 12.300l2.800 2.700L16 9.500"/>'],
  nota: ['#f38c26', '<path d="M6 3h8l5 5v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 12h7M8 16h5"/>'],
};
const icono = (t, s, c = ICO[t][0]) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="${c}" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" style="flex:none;display:block">${ICO[t][1]}</svg>`;
const ficha = (t, s) => `<div class="ficha" style="--k:${ICO[t][0]};width:${s}px;height:${s}px;border-radius:${s * .24}px">${icono(t, s * .56)}</div>`;
const rama = (t, x, n) => `<div class="rama" style="margin-left:${n * 74}px">${icono(t, 60)}<span>${x}</span></div>`;
document.querySelectorAll('[data-html]').forEach((e) => { e.innerHTML = eval(e.dataset.html); });
