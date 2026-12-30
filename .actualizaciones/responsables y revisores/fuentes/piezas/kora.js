// caja({ ok, rev, c, p, otro }): una tarea. ok: hecha · rev: por revisar · c: color · p: subtareas hechas (0-1) · otro: color de con quién se comparte
const OJO = '<path d="M1.5 12S5.5 5 12 5s10.500 7 10.500 7-4 7-10.500 7S1.500 12 1.500 12z"/><circle cx="12" cy="12" r="3.200"/>', CHULO = '<path d="M4.5 12.800l4.800 4.700L19.500 7"/>';
const caja = ({ ok, rev, c = 'porhacer', p = 0, otro } = {}, extra = '') =>
  `<div class="bx${ok ? ' ok' : ''}${rev ? ' rev' : ''}" ${extra} style="--c:var(--${c});--p:${p};${otro ? `--otro:var(--${otro})` : ''}"><svg viewBox="0 0 24 24">${rev ? OJO : CHULO}</svg>${otro ? '<i></i>' : ''}</div>`;
const H = (otro) => ({ ok: true, otro }), C = (p, otro) => ({ c: 'curso', p, otro }), P = (otro) => ({ otro }), R = () => ({ rev: true, c: 'revision', p: 1 });
const torre = (s, cajas, n = 6) => `<div class="torre" style="--s:${s}px;--n:${n}">${cajas.map((x) => (x ? caja(x) : '<span></span>')).join('')}</div>`;
document.querySelectorAll('[data-html]').forEach((e) => { e.innerHTML = eval(e.dataset.html); });
