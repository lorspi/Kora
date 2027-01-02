// Abre la app con el proyecto de ejemplo de Kora ("Con Datos de Ejemplo"), en oscuro y con los avatares de las piezas.
// Necesita la app en http://localhost:5199/ (o APP=…) y Playwright (el de tike-marca/web, o PLAYWRIGHT_FROM=<package.json>).
import { createRequire } from 'node:module';
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? 'E:/GitHub/tike-marca/web/package.json')('playwright');
const APP = process.env.APP ?? 'http://localhost:5199/';
const AVATARES = {
  laura: { avatarColor: '#8b5cf6', avatar: { style: 'blobatar', seed: 'laura', shape: 'cloud', expression: 'happy', tone: 'mid' } },
  ana: { avatarColor: '#ec4899', avatar: { style: 'blobatar', seed: 'ana', shape: 'droplet', expression: 'wink', tone: 'mid' } },
  diego: { avatarColor: '#0ea5e9', avatar: { style: 'blobatar', seed: 'diego', shape: 'boxy', expression: 'idle', tone: 'mid' } },
  valeria: { avatarColor: '#f97316', avatar: { style: 'blobatar', seed: 'valeria', shape: 'sun', expression: 'love', tone: 'mid' } },
};

export async function abrirMuestra(viewport = { width: 1440, height: 900 }) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, colorScheme: 'dark', locale: 'es-CO' });
  // La carpeta del proyecto vive en el almacenamiento privado del navegador, no en el disco
  await ctx.addInitScript(() => {
    window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('proyecto', { create: true });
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
  await p.waitForSelector('[role=tree]');
  await p.waitForTimeout(1000);
  await p.evaluate(async (avatares) => {
    const r = await (await navigator.storage.getDirectory()).getDirectoryHandle('proyecto');
    const h = await (await r.getDirectoryHandle('users')).getFileHandle('users.json');
    const users = JSON.parse(await (await h.getFile()).text());
    const w = await h.createWritable(); await w.write(JSON.stringify(users.map((u) => ({ ...u, ...avatares[u.username] })))); await w.close();
  }, AVATARES);
  // Kora relee la carpeta cada 7 segundos
  await p.waitForSelector('#app-sidebar img[src^="data:image/svg"]', { timeout: 30000 });
  await p.waitForTimeout(500);

  const arbol = p.locator('#app-sidebar [role=tree]');
  const ayudas = {
    p, browser, arbol,
    carpeta: (n) => arbol.locator(`[role=treeitem][aria-label="${n}"] > div`).first(),
    archivo: (n) => arbol.locator('button[role=treeitem]').filter({ hasText: n }).first(),
    celda: (fila, col) => p.locator('[role=grid] [data-row]').nth(fila).locator('[data-cell]').nth(col),
    vista: (n) => p.getByRole('tab', { name: n }).first(),
    quieto: async (ms = 700) => { await p.mouse.move(viewport.width / 2, 3); await p.waitForTimeout(ms); },
    async abrirCarpeta(n) { await ayudas.carpeta(n).locator('button').nth(1).click(); await p.waitForTimeout(400); },
    async abrirPizarra(n) { await ayudas.archivo(n).click(); await p.waitForSelector('.excalidraw canvas'); await p.waitForTimeout(2500); },
    async abrirTabla(n) { await ayudas.archivo(n).click(); await p.waitForSelector('[role=grid]'); await p.waitForTimeout(700); },
    pegar: (texto) => p.evaluate((t) => { const d = new DataTransfer(); d.setData('text/plain', t); (document.activeElement ?? document.body).dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: d })); }, texto),
  };
  return ayudas;
}
