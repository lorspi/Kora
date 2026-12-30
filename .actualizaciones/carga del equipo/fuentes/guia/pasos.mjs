// Pantallas de la app para la guía, en orden, con la posición de lo que se señala → pasos/*.png y pasos/pasos.json
// Primero, en la raíz de Kora: npx vite --port=5199
import { writeFileSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
import { abrirMuestra } from '../muestra.mjs';
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'pasos');
const { p, browser } = await abrirMuestra({ width: 1600, height: 900 });
const pasos = {}, torres = p.getByLabel('Tareas por persona'), caja = (id, n = 0) => p.locator(`[data-box="${id}"]`).nth(n);
const persona = (n) => torres.locator(`button[aria-label^="${n}"]`);
const foto = async (nombre, marcas = {}) => {
  await p.screenshot({ path: join(OUT, nombre + '.jpg'), type: 'jpeg', quality: 94 });
  const r = {}; for (const [k, l] of Object.entries(marcas)) { const b = await l.boundingBox(); r[k] = [b.x, b.y, b.width, b.height].map(Math.round); }
  pasos[nombre] = r; console.log('✓', nombre);
};
const quieto = async () => { await p.mouse.move(790, 5); await p.waitForTimeout(500); };
const opcion = async (campo, op) => { await p.getByLabel(campo, { exact: true }).click(); await p.getByRole('option', { name: op, exact: true }).click(); await p.waitForTimeout(250); };
const menu = p.locator('#app-sidebar').getByRole('button', { name: 'Carga del equipo' }), ajustar = p.getByRole('button', { name: 'Ajustar gráfica' });
const cifras = (t) => p.locator('main .grid > div').filter({ hasText: t }).first();

await p.getByRole('button', { name: 'Inicio', exact: true }).click(); await quieto(); await foto('inicio', { menu });
await menu.click(); await quieto();
await foto('general', { menu, torres, avance: cifras('Avance'), hechas: cifras('Hechas'), pendientes: cifras('Pendientes'), compartidas: cifras('Compartidas'), laura: persona('Laura'), diego: persona('Diego'),
  caja: caja('muestra-8'), cajaDiego: caja('muestra-8', 1), gris: caja('muestra-10'), base1: caja('muestra-1'), ajustar });
await caja('muestra-8').hover(); await p.waitForTimeout(900); await foto('compartida', { caja: caja('muestra-8'), otra: caja('muestra-8', 1) });
await caja('muestra-9').click(); await p.waitForTimeout(700); await quieto(); await foto('abierta', { panel: p.getByText('Nombre de la tarea').locator('xpath=ancestor::*[contains(@class,"border-l")][1]').first(), cerrar: p.locator('button:has(svg)').last() });
await p.goBack(); await p.waitForTimeout(400);
await persona('Diego').click(); await quieto(); await foto('diego', { diego: persona('Diego'), lista: p.locator('main section').nth(1) });
await persona('Laura').click(); await quieto();
const marcar = p.getByLabel('Marcar como hecha: Probar el pago con tarjeta');
await foto('laura', { laura: persona('Laura'), marcar, fila: p.locator('li').filter({ hasText: 'Probar el pago con tarjeta' }) });
await marcar.click(); await p.waitForSelector('.load-box-pop'); await p.mouse.move(790, 5);
for (let i = 0; i <= 14; i++) {
  await p.evaluate((ms) => document.getAnimations().filter((a) => a.animationName === 'load-box-pop').forEach((a) => { a.pause(); a.currentTime = ms; }), i * 50);
  await foto('cae' + String(i).padStart(2, '0'));
}
await p.waitForTimeout(4500); await quieto(); await foto('hecha', { avance: cifras('Avance'), laura: persona('Laura'), caja: caja('muestra-8') });
await ajustar.click(); await p.waitForTimeout(250);
const tres = p.getByLabel('Pendientes por persona', { exact: true });
await foto('ajustes', { ajustar, campo: tres });
await tres.click(); await p.waitForTimeout(200); await foto('ajustes-abierto', { opcion: p.getByRole('option', { name: 'Solo las 3 siguientes' }) });
await p.getByRole('option', { name: 'Solo las 3 siguientes' }).click(); await p.keyboard.press('Escape'); await quieto();
await foto('tres', { torres, resumen: p.locator('[data-tooltip="Ver en la lista de abajo"]').first(), persona: p.getByLabel('Persona', { exact: true }), lista: p.getByLabel('Lista', { exact: true }), prioridad: p.getByLabel('Prioridad', { exact: true }) });
await ajustar.click(); await opcion('Pendientes por persona', 'Todas'); await p.keyboard.press('Escape');
await p.getByLabel('Lista', { exact: true }).click(); await p.waitForTimeout(200); await foto('filtro', { opcion: p.getByRole('option', { name: /Diseño/ }) });
await p.getByRole('option', { name: /Diseño/ }).click(); await quieto(); await foto('filtrada', { torres });
await p.getByText('Quitar filtros').click(); await ajustar.click();
await opcion('Color de las cajas', 'Lista'); await foto('color', { campo: p.getByLabel('Color de las cajas', { exact: true }) });
await opcion('Tamaño de las cajas', 'Según el esfuerzo'); await foto('tamano', { campo: p.getByLabel('Tamaño de las cajas', { exact: true }) });
await p.keyboard.press('Escape'); await quieto(); await foto('final', { torres });
writeFileSync(join(OUT, 'pasos.js'), 'window.PASOS = ' + JSON.stringify(pasos, null, 1));
await browser.close();
