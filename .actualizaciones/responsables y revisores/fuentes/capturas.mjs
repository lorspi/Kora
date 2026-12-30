// Capturas de la app real con el proyecto ficticio de datos.mjs → ../capturas/
//   1) En la raíz de Kora: npx vite --port=5199
//   2) node capturas.mjs
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirMuestra } from './muestra.mjs';

const here = dirname(fileURLToPath(import.meta.url)), OUT = join(here, '../capturas');
mkdirSync(OUT, { recursive: true });
const { p, browser } = await abrirMuestra();
const TAREA = 'Probar el pago con tarjeta';
const shot = async (name, target = p) => { await target.screenshot({ path: join(OUT, name + '.png') }); console.log('✓', name); };
const quieto = async () => { await p.mouse.move(5, 995); await p.waitForTimeout(600); };
const menu = (n) => p.locator('#app-sidebar').getByRole('button', { name: n }).first();
const centrar = (l) => l.evaluate((e) => e.scrollIntoView({ block: 'center' }));

await quieto(); await shot('04-carga-del-equipo');
await shot('08-torres', p.getByLabel('Tareas por persona'));
await p.locator('[data-box="muestra-8"]').hover(); await p.waitForTimeout(900); await shot('05-por-revisar');
await menu('Lanzamiento v1.0').click(); await quieto();
const titulo = p.locator('main h4:visible').filter({ hasText: TAREA }).first();
await centrar(titulo); await quieto(); await shot('01-lista');
await titulo.click(); await p.waitForTimeout(700);
const revisores = p.getByRole('group', { name: 'Revisores', exact: true }).last();
await centrar(revisores); await quieto(); await shot('02-panel');
await shot('09-detalles', p.getByText('Estado de Tarea').locator('xpath=ancestor::*[contains(@class,"grid")][1]'));
await p.goBack(); await p.waitForTimeout(400);
await p.getByRole('button', { name: 'Kanban', exact: true }).click(); await p.waitForTimeout(400);
const tarjeta = p.locator('main [draggable=true]').filter({ hasText: TAREA });
await tarjeta.scrollIntoViewIfNeeded(); await tarjeta.hover();
await tarjeta.getByRole('button', { name: 'Asignar responsables y revisores' }).click();
await p.getByRole('button', { name: /^Revisores/ }).click(); await quieto(); await shot('03-kanban');
await p.keyboard.press('Escape');
await p.getByRole('button', { name: 'Config', exact: true }).click(); await quieto(); await shot('06-estados');
await p.setViewportSize({ width: 412, height: 892 });
await p.getByRole('button', { name: 'Lista', exact: true }).click(); await p.waitForTimeout(500);
await centrar(p.locator('main h4:visible').filter({ hasText: TAREA }).first()); await quieto(); await shot('07-celular');
await browser.close();
