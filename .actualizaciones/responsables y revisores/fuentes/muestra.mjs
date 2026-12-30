// Abre la app con el proyecto ficticio de datos.mjs, en oscuro, en la vista "Carga del equipo".
// Necesita la app en http://localhost:5199/ (o APP=…) y Playwright (el de tike-marca/web, o PLAYWRIGHT_FROM=<package.json>).
import { createRequire } from 'node:module';
import { construir } from './datos.mjs';
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? 'E:/GitHub/tike-marca/web/package.json')('playwright');
const APP = process.env.APP ?? 'http://localhost:5199/';

export async function abrirMuestra(viewport = { width: 1440, height: 1000 }, datos = {}) {
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, colorScheme: 'dark', locale: 'es-CO' });
// La carpeta del proyecto vive en el almacenamiento privado del navegador, no en el disco
await ctx.addInitScript(() => {
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('proyecto', { create: true });
  // La animación de completar se queda puesta el tiempo de fotografiarla
  const espera = window.setTimeout; window.setTimeout = (f, ms, ...a) => espera(f, ms === 1500 ? 20000 : ms, ...a);
  for (const m of ['queryPermission', 'requestPermission']) FileSystemHandle.prototype[m] = async () => 'granted';
});
// Sin el aviso de "nueva versión" en las capturas
await ctx.route('**/raw.githubusercontent.com/**', (r) => r.abort());
const p = await ctx.newPage();
p.on('pageerror', (e) => console.log('ERROR', e.message));
await p.goto(APP);
await p.getByText('Vincular Nuevo Proyecto').click({ timeout: 60000 });
await p.getByText('Carpeta del Computador').click();
await p.getByPlaceholder('Ej. juan, maria, carlos').fill('laura');
await p.getByPlaceholder('Ej. Juan Pérez').fill('Laura Méndez');
await p.getByPlaceholder('Mínimo 4').fill('muestra1');
await p.keyboard.press('Enter');
await p.getByPlaceholder('Ej. Plan').fill('Café Origen');
await p.evaluate(() => document.querySelector('form').requestSubmit());
await p.getByText('Con Datos de Ejemplo').click();
await p.getByRole('button', { name: 'Carga del equipo' }).click();
await p.waitForSelector('[data-box]');

const leer = () => p.evaluate(async () => {
  const r = await (await navigator.storage.getDirectory()).getDirectoryHandle('proyecto');
  return JSON.parse(await (await (await (await r.getDirectoryHandle('users')).getFileHandle('users.json')).getFile()).text());
});
const users = await leer();
const { avatares, tasks } = construir(users.find((u) => u.username === 'laura').id, datos);
await p.evaluate(async ({ users, tasks }) => {
  const r = await (await navigator.storage.getDirectory()).getDirectoryHandle('proyecto');
  const put = async (dir, name, data) => { const w = await (await (await r.getDirectoryHandle(dir)).getFileHandle(name, { create: true })).createWritable(); await w.write(JSON.stringify(data)); await w.close(); };
  const t = await r.getDirectoryHandle('tasks');
  const old = []; for await (const k of t.keys()) old.push(k);
  for (const k of old) await t.removeEntry(k);
  for (const x of tasks) await put('tasks', `task-${x.id}.json`, x);
  await put('users', 'users.json', users);
  await put('activity', 'logs.json', []);
  await put('trash', 'items.json', []);
}, { users: users.map((u) => ({ ...u, ...avatares[u.id] })), tasks });
// Kora relee la carpeta cada 7 segundos
await p.waitForFunction(() => document.querySelectorAll('[data-box="muestra-1"]').length === 2 && document.querySelector('main img[src^="data:image/svg"]'), null, { timeout: 30000 });
await p.waitForTimeout(2000);
return { p, browser };
}
