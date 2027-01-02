// Pantallas de la app real para la ventana de la landing → ../demo/<característica>-<paso>.webp y ../demo/<característica>.json
//   1) En la rama main de Kora: npx vite --port=5199
//   2) Solo para «equipo», en cloudflare-backend: npx wrangler dev --port 8799 --ip 127.0.0.1 --var ADMIN_TOKEN:prueba-local-123456
//   3) node pantallas.mjs [tareas documentos bases pizarras enlaces comentarios equipo carga revisores avatares datos]
//   Al terminar une las posiciones de cada escena en ../demo/marcas.js
// Usa el proyecto ficticio de .actualizaciones y necesita ffmpeg y Playwright (ver muestra.mjs).
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirMuestra } from '../.actualizaciones/responsables y revisores/fuentes/muestra.mjs';
import { abrirMuestra as abrirEjemplo } from '../.actualizaciones/bases de datos y pizarras/fuentes/muestra.mjs'; // con las tareas del propio proyecto de ejemplo, a las que apuntan los enlaces

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../demo'), VISTA = { width: 1600, height: 900 }, APP = process.env.APP ?? 'http://localhost:5199/';
mkdirSync(OUT, { recursive: true });
const TAREA = 'Probar el pago con tarjeta';

/** foto(paso, { marca: locator }) guarda la pantalla y dónde está cada cosa señalada */
function camara(id, p) {
  const pasos = {};
  return {
    async foto(paso, marcas = {}, pagina = p) {
      const png = await pagina.screenshot({ type: 'png' });
      const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'png_pipe', '-i', '-', '-vf', 'scale=2400:-1:flags=lanczos', '-c:v', 'libwebp', '-quality', '80', join(OUT, `${id}-${paso}.webp`)], { input: png });
      if (r.status) throw new Error(String(r.stderr));
      const m = {};
      for (const [k, l] of Object.entries(marcas)) { const b = Array.isArray(l) ? { x: l[0], y: l[1], width: l[2], height: l[3] } : await l.boundingBox({ timeout: 4000 }); m[k] = [b.x, b.y, b.width, b.height].map(Math.round); }
      pasos[paso] = m; console.log('✓', id, paso);
    },
    guarda() { writeFileSync(join(OUT, id + '.json'), JSON.stringify(pasos)); },
  };
}
const quieto = async (p, ms = 700) => { await p.mouse.move(790, 3); await p.waitForTimeout(ms); };
const menu = (p, n) => p.locator('#app-sidebar').getByRole('button', { name: n }).first();
const boton = (p, n) => p.getByRole('button', { name: n, exact: true }).first();
const abrirDoc = async (p, n) => { await menu(p, 'Documentos').click(); await p.waitForTimeout(500); await p.locator('main').getByText(n, { exact: true }).last().click(); await p.waitForSelector('.ProseMirror'); await p.waitForTimeout(1500); };
// El editor necesita un momento entre el clic y las teclas para saber dónde quedó el cursor
const alFinal = async (p, l) => { const b = await l.boundingBox(); await p.mouse.click(b.x + Math.min(b.width - 4, 120), b.y + b.height / 2); await p.waitForTimeout(500); await p.keyboard.press('End'); await p.waitForTimeout(400); };
const grupo = (p, n) => p.getByRole('group', { name: n, exact: true }).locator('xpath=..').last();

const ESCENAS = {
  async tareas() {
    const { p, browser } = await abrirMuestra(VISTA); const c = camara('tareas', p);
    await menu(p, 'Lanzamiento v1.0').click(); await quieto(p);
    const nueva = p.getByPlaceholder('Título de la nueva tarea...');
    await c.foto('lista', { nueva, crear: boton(p, 'Crear') });
    await nueva.fill('Enviar muestras a tres cafeterías'); await quieto(p, 300); await c.foto('escribe', { crear: boton(p, 'Crear') });
    await boton(p, 'Crear').click(); await quieto(p);
    await c.foto('creada', { fila: p.locator('main [draggable=true]').filter({ hasText: 'Enviar muestras' }), kanban: boton(p, 'Kanban') });
    await boton(p, 'Kanban').click(); await quieto(p); await c.foto('kanban', { tabla: boton(p, 'Tabla') });
    await boton(p, 'Tabla').click(); await quieto(p); await c.foto('tabla');
    c.guarda(); await browser.close();
  },
  async documentos() {
    const m = await abrirEjemplo(VISTA), { p, browser } = m; const c = camara('documentos', p);
    await menu(p, 'Documentos').click(); await quieto(p, 1500);
    await c.foto('todos', { carpeta: p.locator('main').getByText('Diseño', { exact: true }).first() });
    await p.locator('main').getByText('Diseño', { exact: true }).first().click(); await quieto(p, 1500);
    await c.foto('carpeta', { dentro: p.locator('main').getByText('Investigación', { exact: true }).locator('xpath=ancestor::*[contains(@class,"border")][1]'), doc: m.archivo('Guía de escritura') });
    await abrirDoc(p, 'Guía de escritura'); await quieto(p);
    const linea = p.locator('.ProseMirror p').filter({ hasText: 'Cómo le hablamos' }).first();
    await c.foto('abierto', { linea });
    await alFinal(p, linea); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    await p.keyboard.type('/'); await p.waitForTimeout(600);
    const opcion = p.getByText('Lista de tareas', { exact: true }).last();
    await c.foto('barra', { opcion });
    await opcion.click(); await p.waitForTimeout(300);
    await p.keyboard.type('Revisar los textos de bienvenida'); await p.keyboard.press('Enter'); await p.keyboard.type('Compartir la guía con el equipo'); await quieto(p);
    await c.foto('casillas', { casillas: p.locator('.ProseMirror ul[data-type="taskList"]').first() });
    await abrirDoc(p, '📐 Arquitectura de la app').catch(() => abrirDoc(p, 'Arquitectura de la app')); await quieto(p, 2500);
    await c.foto('diagrama');
    c.guarda(); await browser.close();
  },
  async bases() {
    const m = await abrirEjemplo(VISTA), { p, browser, vista } = m; const c = camara('bases', p);
    await m.abrirCarpeta('Compras'); await m.abrirTabla('Proveedores'); await quieto(p);
    const cab = (id) => p.locator(`[data-header="${id}"]`), fila = await p.locator('[role=grid] [data-row]').filter({ hasText: 'Altos de Atitlán' }).boundingBox(), col = await cab('precio').boundingBox(), celda = [col.x, fila.y, col.width, fila.height];
    await c.foto('tabla', { celda });
    await p.mouse.click(celda[0] + 60, celda[1] + 18); await p.keyboard.type('10,9'); await p.waitForTimeout(300); await p.keyboard.press('Enter'); await quieto(p);
    await c.foto('escrita', { celda, estado: vista('Por estado') });
    await vista('Por estado').click(); await quieto(p); await c.foto('estado', { cafe: vista('Café, del más barato') });
    await vista('Café, del más barato').click(); await quieto(p);
    await c.foto('cafe', { orden: [1234, 78, 199, 28], promedio: p.getByLabel('Cálculo de Precio por kg') });
    c.guarda(); await browser.close();
  },
  async pizarras() {
    const m = await abrirEjemplo(VISTA), { p, browser } = m; const c = camara('pizarras', p), rombo = [943, 457];
    await m.abrirCarpeta('Diseño'); await m.abrirPizarra('Viaje de la suscripción'); await quieto(p);
    const enlazar = p.getByRole('button', { name: 'Enlazar tarea o archivo' });
    await c.foto('dibujo', { forma: [rombo[0] - 90, rombo[1] - 20, 80, 52] });
    await p.mouse.click(rombo[0] - 50, rombo[1]); await p.waitForTimeout(500); await c.foto('elegida', { enlazar });
    await enlazar.click(); await p.waitForTimeout(300); await p.keyboard.type('prototipo'); await p.waitForTimeout(400);
    const opcion = p.getByRole('option').first(); await c.foto('buscar', { opcion });
    await opcion.click(); await p.waitForTimeout(500); await p.mouse.click(700, 800); await quieto(p, 6000);
    await c.foto('enlazada', { icono: [1018, 362, 34, 34] });
    await p.mouse.move(1035, 378); await p.waitForTimeout(300); await p.mouse.click(1035, 378); await quieto(p, 1800); await c.foto('abierta');
    c.guarda(); await browser.close();
  },
  async enlaces() {
    const m = await abrirEjemplo(VISTA), { p, browser } = m; const c = camara('enlaces', p);
    await m.archivo('Hoja de ruta').click(); await p.waitForSelector('.ProseMirror'); await p.waitForTimeout(2000);
    await p.locator('.ProseMirror li').last().click(); await p.keyboard.press('Control+End'); await p.waitForTimeout(300);
    await p.keyboard.type('Los proveedores están en [['); await p.waitForTimeout(600); await quieto(p, 300);
    const lista = p.getByRole('listbox', { name: 'Enlazar tarea o archivo' }), opcion = lista.getByRole('option').filter({ hasText: 'Proveedores' }), linea = p.locator('.ProseMirror p').filter({ hasText: 'Los proveedores' });
    await c.foto('corchetes', { lista, opcion });
    await opcion.click(); await quieto(p); await c.foto('enlace', { enlace: linea.getByText('Proveedores').last() });
    await p.keyboard.press('Control+s'); await p.waitForTimeout(1500);
    await m.abrirCarpeta('Compras'); await m.abrirTabla('Proveedores'); await p.getByLabel('Mencionado en').click(); await p.waitForTimeout(900);
    const sale = p.getByText('Mencionado en', { exact: true }).locator('xpath=..');
    await c.foto('mencionado', { sale, tarea: sale.getByRole('button').filter({ hasText: 'TSK-' }).first() });
    await sale.getByRole('button').filter({ hasText: 'TSK-' }).first().click(); await quieto(p, 1500); await c.foto('tarea');
    c.guarda(); await browser.close();
  },
  async comentarios() {
    const { p, browser } = await abrirMuestra(VISTA); const c = camara('comentarios', p);
    await abrirDoc(p, 'Guía de escritura'); await quieto(p);
    const frase = p.locator('.ProseMirror li').filter({ hasText: 'Frases cortas' }).first();
    await c.foto('doc', { frase });
    await frase.click({ clickCount: 3 }); await p.waitForTimeout(700);
    const comentar = p.locator('button:visible').filter({ hasText: /^Comentar$/ }).first();
    await c.foto('seleccion', { comentar, frase });
    await comentar.dispatchEvent('mousedown'); await p.waitForTimeout(700);
    const caja = p.getByPlaceholder('Escribe un comentario…'); await caja.click(); await p.keyboard.type('@Dieg', { delay: 40 }); await p.waitForTimeout(500);
    const diego = p.getByText('Diego Rivas', { exact: true }).last();
    await c.foto('mencion', { diego, caja });
    await p.keyboard.press('Enter'); await p.keyboard.type('¿la usamos también en los avisos de envío?'); await p.waitForTimeout(400);
    const publicar = p.getByLabel('Comentarios', { exact: true }).last().getByRole('button', { name: 'Comentar', exact: true });
    await c.foto('escrito', { publicar, caja });
    await publicar.click(); await quieto(p, 900);
    await c.foto('hilo', { hilo: p.getByText('¿la usamos también').locator('xpath=ancestor::div[contains(@class,"rounded")][1]') });
    c.guarda(); await browser.close();
  },
  async equipo() {
    // Dos navegadores en el mismo proyecto de Cloudflare (backend local)
    const { chromium } = await import('../.actualizaciones/responsables y revisores/fuentes/muestra.mjs').then(async () => { const { createRequire } = await import('node:module'); return createRequire(process.env.PLAYWRIGHT_FROM ?? 'E:/GitHub/tike-marca/web/package.json')('playwright'); });
    const { construir } = await import('../.actualizaciones/responsables y revisores/fuentes/datos.mjs');
    const browser = await chromium.launch(), NUBE = 'http://127.0.0.1:8799', CLAVE = 'prueba-local-123456', espacio = 'landing-' + Date.now();
    const pagina = async () => { const x = await browser.newContext({ viewport: VISTA, deviceScaleFactor: 2, colorScheme: 'dark', locale: 'es-CO', bypassCSP: true }); await x.route('**/raw.githubusercontent.com/**', (r) => r.abort()); const p = await x.newPage(); p.on('pageerror', (e) => console.log('ERROR', e.message)); return p; };
    const api = (ruta, o = {}) => fetch(`${NUBE}${ruta}`, { ...o, headers: { Authorization: `Bearer ${CLAVE}`, 'X-Kora-Space': espacio, ...o.headers } });
    const L = await pagina(); await L.goto(APP);
    const conectar = async (p) => {
      await p.getByText('Vincular Nuevo Proyecto').click(); await p.getByText('Nube con Cloudflare').click();
      const ya = p.getByText(/Ya (lo )?(tengo|desplegué)/).first(); if (await ya.count()) await ya.click().catch(() => {});
      await p.getByPlaceholder('Ej. Marketing 2026').fill('Café Origen'); await p.getByPlaceholder('https://kora-backend.tu-cuenta.workers.dev').fill(NUBE);
      await p.locator('input[type=password]').first().fill(CLAVE);
      const mas = p.getByText(/avanzad/i).first(); if (await mas.count()) await mas.click(); await p.getByPlaceholder('default').fill(espacio);
      await p.getByRole('button', { name: /^Conectar/ }).click();
    };
    await conectar(L);
    await L.getByPlaceholder('Ej. juan, maria, carlos').fill('laura'); await L.getByPlaceholder('Ej. Juan Pérez').fill('Laura Méndez'); await L.getByPlaceholder('Mínimo 4').fill('muestra1'); await L.keyboard.press('Enter');
    const nom = L.getByPlaceholder('Ej. Plan'); await nom.waitFor(); await nom.fill('Café Origen'); await L.evaluate(() => document.querySelector('form').requestSubmit());
    await L.getByText('Con Datos de Ejemplo').click(); await menu(L, 'Documentos').waitFor({ timeout: 60000 });
    // Los mismos personajes que en el resto: se cambian desde la propia app
    const { avatares } = construir('laura');
    await L.evaluate(async (a) => { const { useProjectStore: U } = await import('/src/store/index.ts'); const s = U.getState(); for (const u of s.users) { const x = a[u.id] ?? a.laura; await U.getState().updateUser(u.id, x); } }, avatares);
    const D = await pagina(); await D.goto(APP); await conectar(D);
    await D.getByPlaceholder('Tu usuario registrado en este proyecto').waitFor({ timeout: 30000 }); await D.getByPlaceholder('Tu usuario registrado en este proyecto').fill('diego'); await D.getByPlaceholder('Ingresar contraseña').fill('kora1234'); await D.keyboard.press('Enter');
    await menu(D, 'Documentos').waitFor({ timeout: 30000 });
    const c = camara('equipo', L);
    for (const p of [L, D]) await abrirDoc(p, 'Guía de escritura');
    await L.waitForTimeout(3000); await quieto(L);
    const li = (p, t) => p.locator('.ProseMirror li').filter({ hasText: t }).first();
    await c.foto('juntos', { quien: [1050, 20, 520, 60] });
    await alFinal(D, li(D, 'Evitamos')); await D.keyboard.press('Enter'); await D.waitForTimeout(1500); await L.mouse.move(790, 3);
    const TEXTO = ['Saludamos por ', 'el nombre, ', 'siempre.'];
    for (let i = 0; i < TEXTO.length; i++) { await D.keyboard.type(TEXTO[i], { delay: 25 }); await L.waitForTimeout(1300); await c.foto('diego' + i, { linea: li(L, 'Saludamos') }); }
    await alFinal(L, li(L, 'Frases cortas')); await L.keyboard.type(' Y un saludo al empezar.', { delay: 25 }); await quieto(L, 1200);
    await c.foto('laura', { linea: li(L, 'Frases cortas') });
    c.guarda(); await browser.close();
  },
  async carga() {
    const { p, browser } = await abrirMuestra(VISTA); const c = camara('carga', p); await quieto(p);
    const torres = p.getByLabel('Tareas por persona'), caja = (n, i = 0) => p.locator(`[data-box="muestra-${n}"]`).nth(i), persona = (n) => torres.locator(`button[aria-label^="${n}"]`);
    await c.foto('general', { compartida: caja(9), laura: persona('Laura'), diego: persona('Diego'), torres });
    await caja(9).hover(); await p.waitForTimeout(900); await c.foto('compartida', { caja: caja(9) });
    await persona('Diego').click(); await quieto(p); await c.foto('diego', { lista: p.locator('main section').nth(1) });
    await boton(p, 'Ajustar gráfica').click(); await p.waitForTimeout(300); await p.getByLabel('Pendientes por persona').click(); await p.getByRole('option', { name: 'Solo las 3 siguientes' }).click(); await p.keyboard.press('Escape');
    await persona('Laura').click(); await quieto(p); await c.foto('tres', { torres, ajustar: boton(p, 'Ajustar gráfica') });
    c.guarda(); await browser.close();
  },
  async revisores() {
    const { p, browser } = await abrirMuestra(VISTA, { inicio: true }); const c = camara('revisores', p);
    await menu(p, 'Lanzamiento v1.0').click(); await quieto(p);
    await p.locator('main h4:visible').filter({ hasText: TAREA }).first().click(); await p.waitForTimeout(700);
    await grupo(p, 'Revisores').evaluate((e) => e.scrollIntoView({ block: 'center' })); await quieto(p);
    const laura = grupo(p, 'Revisores').getByText('Laura Méndez'), estado = p.getByText('Estado de Tarea').locator('xpath=..');
    const m = () => ({ estado: estado.getByRole('button').first(), rev: grupo(p, 'Revisores'), resp: grupo(p, 'Equipo Responsable') });
    await c.foto('panel', { laura, ...m() });
    await laura.click(); await quieto(p); await c.foto('elegida', m());
    await estado.getByRole('button').first().click(); await p.waitForTimeout(300); const op = p.getByRole('option', { name: 'En revisión', exact: true }); await c.foto('estado', { opcion: op });
    await op.click(); await quieto(p); await c.foto('revision', m());
    await menu(p, 'Carga del equipo').click(); await p.waitForSelector('[data-box]'); await quieto(p); await c.foto('torre', { cajas: p.locator('[data-box="muestra-8"]') });
    c.guarda(); await browser.close();
  },
  async avatares() {
    const { p, browser } = await abrirMuestra(VISTA); const c = camara('avatares', p);
    await menu(p, 'Inicio').click(); await p.waitForTimeout(500);
    const editar = p.locator('main button[data-tooltip="Editar"]').first(); await editar.evaluate((e) => e.scrollIntoView({ block: 'start' })); await p.locator('main .overflow-y-auto').first().evaluate((e) => e.scrollBy(0, -140)).catch(() => {}); await quieto(p);
    await c.foto('usuarios', { editar }); await editar.click(); await quieto(p);
    const forma = (n) => p.locator('main button[aria-pressed]').nth(n), sorpresa = p.getByRole('button', { name: 'Sorpréndeme' });
    await c.foto('editor', { forma: forma(4), expresion: forma(13), sorpresa });
    await forma(4).click(); await quieto(p, 300); await c.foto('forma'); await forma(13).click(); await quieto(p, 300); await c.foto('expresion', { sorpresa });
    await p.evaluate(() => { let n = 7; Math.random = () => (n = (n * 16807) % 2147483647) / 2147483647; }); // el mismo azar cada vez
    for (let i = 0; i < 4; i++) { await sorpresa.click(); await quieto(p, 300); await c.foto('sorpresa' + i); }
    c.guarda(); await browser.close();
  },
  async datos() {
    // Los archivos de verdad que escribe Kora, vistos en un explorador cualquiera
    const { p, browser } = await abrirMuestra(VISTA); const c = camara('datos', p);
    const { arbol, tarea, doc, tabla } = await p.evaluate(async () => {
      const r = await (await navigator.storage.getDirectory()).getDirectoryHandle('proyecto');
      const lee = async (ruta, f) => { let d = r; for (const x of ruta.split('/')) d = await d.getDirectoryHandle(x); return (await (await d.getFileHandle(f)).getFile()).text(); };
      const anda = async (d, n) => { const o = []; for await (const [k, h] of d.entries()) o.push([n, k, h.kind === 'directory', h.kind === 'directory' ? await anda(h, n + 1) : null]); return o.sort((a, b) => b[2] - a[2] || a[1].localeCompare(b[1], 'es', { numeric: true })); };
      return { arbol: await anda(r, 0), tarea: await lee('tasks', 'task-muestra-9.json'), doc: await lee('docs', 'guia-de-escritura.md'), tabla: await lee('docs/Compras', 'proveedores.tabla.json') };
    });
    await menu(p, 'Documentos').click(); await quieto(p, 1200); await c.foto('app', { chip: p.locator('#app-sidebar').getByText('Carpeta Local') });
    const PLEGADAS = ['activity', 'attachments', 'images', 'lists', 'Reuniones'], lineas = []; const plano = (o) => o.forEach(([n, k, dir, h]) => { lineas.push([n, k, dir]); if (dir) { const v = PLEGADAS.includes(k) ? [] : k === 'tasks' ? h.slice(6, 10) : h; plano(v); if (v.length && v.length < h.length) lineas.push([n + 1, `… y ${h.length - v.length} más`, false]); } });
    plano(arbol); const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const color = (s) => esc(s).replace(/"([^"]+)":/g, '<b>"$1"</b>:').replace(/: ?("[^"]*"|\d+)/g, ': <i>$1</i>'), json = color(JSON.stringify(JSON.parse(tarea), null, 2));
    const filas = color(tabla.slice(tabla.indexOf('"rows"')));
    const q = await browser.contexts()[0].newPage(); await q.setViewportSize(VISTA);
    const pinta = (abierto, texto) => q.setContent(`<style>*{box-sizing:border-box;margin:0}body{background:#111317;color:#f4f3f1;font:21px/1.62 Consolas,monospace;display:grid;grid-template-columns:560px 1fr;height:900px;overflow:hidden}aside{background:#1a1d23;border-right:1px solid #2f343e;padding:26px 0;font-size:19px;line-height:30px}aside div{padding-right:20px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#a3a9b5}aside .d{color:#f4f3f1;font-weight:700}aside .on{background:#33290a;color:#febe00}header{font:700 20px Sen,"Segoe UI",sans-serif;padding:0 28px 18px;color:#f4f3f1}main{padding:34px 44px}main p{color:#a3a9b5;margin-bottom:22px;font-size:19px}pre{font:inherit;white-space:pre-wrap}pre b{color:#6db3f7;font-weight:400}pre i{color:#8fd6a5;font-style:normal}</style><aside><header>Mi carpeta / Café Origen</header>${lineas.map(([n, k, d]) => `<div class="${d ? 'd' : ''} ${k === abierto ? 'on' : ''}" style="padding-left:${28 + n * 28}px">${d ? (PLEGADAS.includes(k) ? '▸ ' : '▾ ') : '  '}${esc(k)}${d ? '/' : ''}</div>`).join('')}</aside><main>${abierto ? `<p>${abierto}</p>` : ''}<pre>${texto}</pre></main>`);
    await pinta('', ''); await c.foto('carpeta', { json: q.getByText('task-muestra-9.json'), md: q.getByText('guia-de-escritura.md') }, q);
    const md = q.getByText('guia-de-escritura.md').first(), nombre = q.getByText('proveedores.tabla.json').first();
    await pinta('task-muestra-9.json', json); await c.foto('json', { tabla: nombre }, q);
    await pinta('proveedores.tabla.json', filas); await c.foto('tabla', { md }, q);
    await pinta('guia-de-escritura.md', esc(doc)); await c.foto('md', {}, q);
    c.guarda(); await browser.close();
  },
};
const pedidas = process.argv.slice(2);
for (const id of pedidas.length ? pedidas : Object.keys(ESCENAS)) await ESCENAS[id]();
const marcas = Object.fromEntries(readdirSync(OUT).filter((f) => f.endsWith('.json')).map((f) => [f.slice(0, -5), JSON.parse(readFileSync(join(OUT, f), 'utf8'))]));
writeFileSync(join(OUT, 'marcas.js'), '// Generado por .herramientas/pantallas.mjs: posición [x, y, ancho, alto] de cada cosa en pantallas de 1600×900\nwindow.MARCAS = ' + JSON.stringify(marcas) + ';\n');
