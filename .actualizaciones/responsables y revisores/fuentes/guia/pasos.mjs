// Pantallas de la app para la guía, en orden, con la posición de lo que se señala → pasos/*.jpg y pasos/pasos.js
// Primero, en la raíz de Kora: npx vite --port=5199
import { writeFileSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
import { abrirMuestra } from '../muestra.mjs';
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'pasos');
const { p, browser } = await abrirMuestra({ width: 1600, height: 900 }, { inicio: true });
const pasos = {}, TAREA = 'Probar el pago con tarjeta';
const foto = async (nombre, marcas = {}) => {
  await p.screenshot({ path: join(OUT, nombre + '.jpg'), type: 'jpeg', quality: 94 });
  const r = {}; for (const [k, l] of Object.entries(marcas)) { const b = await l.boundingBox(); if (!b) throw new Error(`${nombre}: no se ve ${k}`); r[k] = [b.x, b.y, b.width, b.height].map(Math.round); }
  pasos[nombre] = r; console.log('✓', nombre);
};
const quieto = async () => { await p.mouse.move(790, 5); await p.waitForTimeout(700); };
const menu = (n) => p.locator('#app-sidebar').getByRole('button', { name: n });
const titulo = () => p.locator('main h4:visible').filter({ hasText: TAREA }).first();
const fila = () => titulo().locator('xpath=ancestor::div[@draggable][1]');
const panel = () => p.getByText('Nombre de la tarea').locator('xpath=ancestor::*[contains(@class,"border-l")][1]').first();
const grupo = (n) => p.getByRole('group', { name: n, exact: true }).locator('xpath=..').last();
const estado = () => p.getByText('Estado de Tarea').locator('xpath=..');
const cambiar = async (n, foto1) => { await estado().getByRole('button').first().click(); await p.waitForTimeout(250); const o = p.getByRole('option', { name: n, exact: true }); if (foto1) await foto(foto1, { opcion: o }); await o.click(); await quieto(); };
const marcas = () => ({ panel: panel(), estado: estado(), resp: grupo('Equipo Responsable'), rev: grupo('Revisores') });

await menu('Lanzamiento v1.0').click(); await quieto();
await titulo().scrollIntoViewIfNeeded(); await quieto();
await foto('lista', { fila: fila() });
await titulo().click(); await p.waitForTimeout(700);
await grupo('Revisores').evaluate((e) => e.scrollIntoView({ block: 'center' })); await quieto();
await foto('panel', { ...marcas(), laura: grupo('Revisores').getByText('Laura Méndez') });
await grupo('Revisores').getByText('Laura Méndez').click(); await quieto();
await foto('elegida', { ...marcas(), toca: p.getByText('Le toca ahora') });
await cambiar('En revisión', 'estado');
await foto('revision', { ...marcas(), toca: p.getByText('Le toca ahora') });
await cambiar('En progreso', 'devolver');
await foto('devuelta', { ...marcas(), toca: p.getByText('Le toca ahora') });
await cambiar('En revisión');
await cambiar('Listo', 'terminar');
await foto('lista-hecha', marcas());
await cambiar('En revisión');
await p.goBack(); await p.waitForTimeout(500);
await fila().evaluate((e) => e.scrollIntoView({ block: 'center' })); await quieto();
await foto('enlista', { fila: fila(), gente: fila().getByRole('group', { name: 'Revisores' }).locator('visible=true').locator('xpath=..') });

await menu('Carga del equipo').click(); await p.waitForSelector('[data-box]'); await quieto();
const torres = p.getByLabel('Tareas por persona'), persona = (n) => torres.locator(`button[aria-label^="${n}"]`), caja = p.locator('[data-box="muestra-8"]');
await foto('carga', { torres, laura: persona('Laura'), diego: persona('Diego'), caja, caja2: p.locator('[data-box="muestra-31"]'), leyenda: p.getByText('Por revisar', { exact: true }).first() });
await caja.hover(); await p.waitForTimeout(900); await foto('caja', { caja });
await quieto(); await p.locator('main section').nth(1).evaluate((e) => e.scrollIntoView({ block: 'end' })); await quieto();
await foto('tus-tareas', { fila: p.locator('li').filter({ hasText: TAREA }), lista: p.locator('main section').nth(1) });

await menu('Diseño').first().click(); await quieto();
const config = p.getByRole('button', { name: 'Config', exact: true });
await foto('diseno', { config });
await config.click(); await quieto();
const estadoCfg = p.locator('main input[value="Prototipo"]').locator('xpath=..'), boton = estadoCfg.getByRole('button', { name: 'Revisión', exact: true });
await foto('config', { fila: estadoCfg, boton });
await boton.click(); await quieto();
const guardar = p.getByRole('button', { name: 'Guardar Cambios' });
await foto('marcada', { fila: estadoCfg, guardar });
await guardar.click(); await p.waitForTimeout(400); await quieto(); await foto('guardada', { fila: estadoCfg });
writeFileSync(join(OUT, 'pasos.js'), 'window.PASOS = ' + JSON.stringify(pasos, null, 1));
await browser.close();
