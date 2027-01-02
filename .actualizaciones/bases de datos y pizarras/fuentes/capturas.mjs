// Capturas de la app real con el proyecto de ejemplo → ../capturas/
//   1) En la raíz de Kora: npx vite --port=5199
//   2) node capturas.mjs
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirMuestra } from './muestra.mjs';

const here = dirname(fileURLToPath(import.meta.url)), OUT = join(here, '../capturas');
mkdirSync(OUT, { recursive: true });
const m = await abrirMuestra(), { p, quieto } = m;
const shot = async (name, o = {}) => { await p.screenshot({ path: join(OUT, name + '.png'), ...o }); console.log('✓', name); };

await m.abrirCarpeta('Diseño'); await m.abrirCarpeta('Compras');
await m.abrirTabla('Proveedores'); await quieto(); await shot('01-base-de-datos');
await m.vista('Por estado').click(); await quieto(); await shot('02-por-estado');
await m.vista('Café, del más barato').click(); await quieto(); await shot('03-solo-cafe');
// Recorte de la tabla para las piezas: las primeras columnas de "Por estado"
await m.vista('Por estado').click(); await quieto();
const g = await p.locator('[role=grid]').boundingBox(); await shot('08-tabla', { clip: { x: g.x, y: g.y, width: 690, height: 480 } });
await m.abrirPizarra('Viaje de la suscripción'); await quieto(); await shot('04-pizarra');
const c = await p.locator('.excalidraw').boundingBox(); await shot('09-dibujo', { clip: { x: c.x + 40, y: c.y + 190, width: c.width - 60, height: 400 } });
await m.abrirCarpeta('Diseño'); await quieto(); await p.waitForTimeout(800); await shot('05-carpetas');
await m.archivo('Hoja de ruta').click(); await p.waitForSelector('.ProseMirror'); await p.waitForTimeout(1500);
await p.evaluate(() => { const n = [...document.querySelectorAll('.ProseMirror p')].pop(), r = document.createRange(); r.selectNodeContents(n); r.collapse(false); document.querySelector('.ProseMirror').focus(); getSelection().removeAllRanges(); getSelection().addRange(r); n.scrollIntoView({ block: 'center' }); });
await p.keyboard.type(' Ver [['); await p.waitForTimeout(600); await shot('06-enlazar');
await p.keyboard.press('Escape'); for (let i = 0; i < 7; i++) await p.keyboard.press('Backspace');
await p.setViewportSize({ width: 412, height: 892 }); await p.waitForTimeout(600);
await p.evaluate(() => { location.hash = '#/documentos/demo-doc-9'; }); await p.waitForSelector('[role=grid]'); await p.waitForTimeout(900); await shot('07-celular');
await m.browser.close();
