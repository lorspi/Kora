// caja({ ok, c, p, otro }): una tarea. ok: hecha · c: color · p: subtareas hechas (0-1) · otro: color de con quién se comparte
const caja = ({ ok, c = 'porhacer', p = 0, otro } = {}, extra = '') =>
  `<div class="bx${ok ? ' ok' : ''}" ${extra} style="--c:var(--${c});--p:${p};${otro ? `--otro:var(--${otro})` : ''}"><svg viewBox="0 0 24 24"><path d="M4.5 12.8l4.8 4.7L19.5 7"/></svg>${otro ? '<i></i>' : ''}</div>`;
const H = (otro) => ({ ok: true, otro }), C = (p, otro) => ({ c: 'curso', p, otro }), P = (otro) => ({ otro });
const torre = (s, cajas, n = 6) => `<div class="torre" style="--s:${s}px;--n:${n}">${cajas.map((x) => (x ? caja(x) : '<span></span>')).join('')}</div>`;
document.querySelectorAll('[data-html]').forEach((e) => { e.innerHTML = eval(e.dataset.html); });
