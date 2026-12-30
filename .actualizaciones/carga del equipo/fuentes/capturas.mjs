// Capturas de la app real con el proyecto ficticio de datos.mjs → ../capturas/
//   1) En la raíz de Kora: npx vite --port=5199
//   2) node capturas.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirMuestra } from './muestra.mjs';

const here = dirname(fileURLToPath(import.meta.url)), OUT = join(here, '../capturas');
mkdirSync(OUT, { recursive: true });
const { p, browser } = await abrirMuestra();

const shot = async (name, target = p) => { await target.screenshot({ path: join(OUT, name + '.png') }); console.log('✓', name); };
const quieto = async () => { await p.mouse.move(5, 995); await p.waitForTimeout(500); };
const caja = (id) => p.locator(`[data-box="${id}"]`).first();
const torres = p.getByLabel('Tareas por persona');

await quieto(); await shot('01-vista-general');
await caja('muestra-8').hover(); await p.waitForTimeout(900); await shot('02-tarea-compartida');
await quieto();
await shot('08-torres', torres);
// Los personajes, para las piezas
for (const [nombre, archivo] of [['Laura', 'laura'], ['Ana', 'ana'], ['Diego', 'diego'], ['Valeria', 'valeria']]) {
  const src = await torres.locator(`button[aria-label^="${nombre}"] img`).getAttribute('src');
  const [cab, datos] = [src.slice(0, src.indexOf(',')), src.slice(src.indexOf(',') + 1)];
  writeFileSync(join(here, `assets/${archivo}.svg`), cab.includes('base64') ? Buffer.from(datos, 'base64') : decodeURIComponent(datos));
}
await caja('muestra-8').click(); await p.waitForTimeout(700); await quieto(); await shot('03-tarea-abierta');
await p.goBack(); await p.waitForTimeout(400);
// "Solo las 3 siguientes"
await p.getByRole('button', { name: 'Ajustar gráfica' }).click();
await p.waitForTimeout(200); await shot('04-ajustes');
await p.getByLabel('Pendientes por persona').click(); await p.getByRole('option', { name: 'Solo las 3 siguientes' }).click();
await p.getByLabel('Qué tareas mostrar').click(); await p.getByRole('option', { name: 'Solo pendientes' }).click();
await quieto(); await shot('05-solo-las-3-siguientes');
await p.getByLabel('Qué tareas mostrar').click(); await p.getByRole('option', { name: 'Hechas y pendientes' }).click();
await p.getByRole('button', { name: 'Ajustar gráfica' }).click();
await p.getByLabel('Pendientes por persona').click(); await p.getByRole('option', { name: 'Todas', exact: true }).click();
await p.getByLabel('Color de las cajas').click(); await p.getByRole('option', { name: 'Lista' }).click();
await p.getByLabel('Tamaño de las cajas').click(); await p.getByRole('option', { name: 'Según el esfuerzo' }).click();
await p.keyboard.press('Escape'); await quieto(); await shot('06-por-lista-y-esfuerzo');
await p.evaluate(() => localStorage.removeItem('kora-team-load'));
await p.setViewportSize({ width: 412, height: 892 });
await p.getByLabel('Abrir menú').first().click(); await p.getByRole('button', { name: 'Inicio', exact: true }).click();
await p.getByLabel('Abrir menú').first().click(); await p.getByRole('button', { name: 'Carga del equipo' }).click();
await p.waitForTimeout(700);
await torres.evaluate((e) => e.scrollIntoView({ block: 'start' })); await p.waitForTimeout(300); await shot('07-celular');
await browser.close();
