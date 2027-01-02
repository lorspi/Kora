// Pantallas de la app para la guía, en orden, con la posición de lo que se señala → pasos/*.jpg y pasos/pasos.js
// Primero, en la raíz de Kora: npx vite --port=5199
import { writeFileSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
import { abrirMuestra } from '../muestra.mjs';
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'pasos');
const m = await abrirMuestra({ width: 1600, height: 900 }), { p, quieto, carpeta, archivo, vista } = m;
const pasos = {};
const foto = async (nombre, marcas = {}) => {
  await p.screenshot({ path: join(OUT, nombre + '.jpg'), type: 'jpeg', quality: 94 });
  const r = {}; for (const [k, l] of Object.entries(marcas)) { const b = Array.isArray(l) ? { x: l[0], y: l[1], width: l[2], height: l[3] } : await l.boundingBox({ timeout: 5000 }); if (!b) throw new Error(`${nombre}: no se ve ${k}`); r[k] = [b.x, b.y, b.width, b.height].map(Math.round); }
  pasos[nombre] = r; console.log('✓', nombre);
};
const cab = (id) => p.locator(`[data-header="${id}"]`), celdaDe = async (texto, id) => { const f = p.locator('[role=grid] [data-row]').filter({ hasText: texto }).first(), a = await f.boundingBox(), b = await cab(id).boundingBox(); return [b.x, a.y, b.width, a.height]; };
const clicEn = ([x, y, w, h]) => p.mouse.click(x + w / 2, y + h / 2);

// 2 · Crear una base de datos
await m.arbol.getByText('Documentos', { exact: true }).click(); await p.waitForTimeout(500);
await quieto(1200);
// El menú de la carpeta, desde su tarjeta
const tarjeta = p.locator('main').getByText('Compras', { exact: true }).first().locator('xpath=ancestor::*[.//button[@aria-label="Más opciones"]][1]'), opciones = tarjeta.getByLabel('Más opciones');
await tarjeta.hover(); await p.waitForTimeout(300);
await foto('docs', { compras: tarjeta, menu: opciones });
await opciones.click(); await p.waitForTimeout(300);
await foto('menu', { nueva: p.getByText('Nueva base de datos…') });
await p.keyboard.press('Escape'); await p.waitForTimeout(200);
await m.abrirCarpeta('Compras'); await m.abrirTabla('Proveedores'); await quieto();
const cabs = async () => { const a = await cab('proveedor').boundingBox(), b = await cab('proxima').boundingBox(); return [a.x, a.y, b.x + b.width - a.x, a.height]; };
await foto('tabla', { cabeceras: await cabs(), precio: cab('precio'), proxima: cab('proxima'), proveedor: cab('proveedor'), celda: await celdaDe('Cajas Andinas', 'precio'), vistas: p.getByRole('tablist', { name: 'Vistas' }), estado: vista('Por estado') });
await clicEn(pasos.tabla.celda); await p.keyboard.type('7,5'); await p.waitForTimeout(250);
await foto('escribe', { celda: pasos.tabla.celda });
await p.keyboard.press('Enter'); await p.waitForTimeout(300); await quieto();
await foto('escrita', { celda: pasos.tabla.celda, nueva: p.getByText('Nueva fila').first() });
await p.getByText('Nueva fila').first().click(); await p.waitForTimeout(400); await p.keyboard.press('Escape');
const r8 = await p.locator('[role=grid] [data-row]').nth(7).boundingBox(), cp = await cab('proveedor').boundingBox();
await clicEn([cp.x, r8.y, cp.width, r8.height]); await p.waitForTimeout(200);
await m.pegar('Molinos del Norte\tPor contactar\tCafé tostado\tColombia\t14,2\r\nFinca El Mirador\tPor contactar\tCafé verde\tColombia\t10,4\r\nEtiquetas Luna\tActivo\tImprenta\tColombia\t'); await p.waitForTimeout(500); await quieto();
await foto('pegadas', { filas: [cp.x, r8.y, 740, r8.height * 3] });
// Vuelve a como estaba: pegado, fila nueva y precio
for (let i = 0; i < 3; i++) { await p.getByLabel('Deshacer').click(); await p.waitForTimeout(200); }
// 3 · Vistas
await vista('Por estado').click(); await quieto(); await foto('estado', { vista: vista('Por estado') , cafe: vista('Café, del más barato') });
await vista('Café, del más barato').click(); await quieto();
await foto('cafe', { vista: vista('Café, del más barato'), filtro: p.getByRole('button', { name: /^Filtrar/ }), orden: p.getByRole('button', { name: /^Ordenar/ }), precio: cab('precio'), promedio: p.getByLabel('Cálculo de Precio por kg'), conteo: p.getByLabel('Cálculo de Proveedor') });
// 4 · Pizarra
await m.abrirCarpeta('Diseño'); await m.abrirPizarra('Viaje de la suscripción'); await quieto();
const lienzo = await p.locator('.excalidraw').boundingBox(), boton = p.getByRole('button', { name: 'Enlazar tarea o archivo' });
await foto('pizarra', { lienzo: [lienzo.x, lienzo.y, lienzo.width, lienzo.height], boton });
writeFileSync(join(OUT, 'pasos.js'), 'window.PASOS = ' + JSON.stringify(pasos, null, 1));
// El rombo "¿Elige un plan?" es la única forma sin enlace: su centro, según el zoom ajustado, se mide en la captura
const rombo = (process.env.ROMBO ?? '943,457').split(',').map(Number);
await p.mouse.click(rombo[0] - 50, rombo[1]); await p.waitForTimeout(500);
await foto('elegida', { boton });
await boton.click(); await p.waitForTimeout(400); await p.keyboard.type('prototipo'); await p.waitForTimeout(400);
await foto('buscar', { opcion: p.getByRole('option').first() });
await p.getByRole('option').first().click(); await p.waitForTimeout(600); await p.mouse.click(700, 800); await quieto();
await foto('enlazada', { icono: [rombo[0] + 70, rombo[1] - 75, 40, 40] });
await p.waitForTimeout(1800);
// 5 · Corchetes en un comentario de una tarea y "Mencionado en"
await archivo('Hoja de ruta').click(); await p.waitForSelector('.ProseMirror'); await p.waitForTimeout(2000);
await p.locator('.ProseMirror li').last().scrollIntoViewIfNeeded(); await p.locator('.ProseMirror li').last().click(); await p.keyboard.press('Control+End'); await p.waitForTimeout(200);
await p.keyboard.type('Los proveedores están en '); await p.waitForTimeout(400); await p.evaluate(() => [...document.querySelectorAll('.ProseMirror p')].pop().scrollIntoView({ block: 'center' })); await p.waitForTimeout(400);
await foto('doc', { linea: p.locator('.ProseMirror p').filter({ hasText: 'Los proveedores están' }) });
await p.mouse.move(800, 5); await p.keyboard.type('[['); await p.waitForTimeout(500);
const lista = p.getByRole('listbox', { name: 'Enlazar tarea o archivo' });
await foto('corchetes', { lista, opcion: lista.getByRole('option').filter({ hasText: 'Proveedores' }) });
await lista.getByRole('option').filter({ hasText: 'Proveedores' }).click(); await p.waitForTimeout(700); await foto('enlace', { linea: p.locator('.ProseMirror p').filter({ hasText: 'Los proveedores están' }) });
await p.keyboard.press('Control+s'); await p.waitForTimeout(1500);
await p.evaluate(() => { location.hash = '#/documentos/demo-doc-9'; }); await p.waitForSelector('[role=grid]'); await vista('Todos').click(); await p.waitForTimeout(600);
await p.getByLabel('Mencionado en').click(); await p.waitForTimeout(900);
await foto('mencionado', { boton: p.getByLabel('Mencionado en'), lista: p.getByText('Mencionado en', { exact: true }).locator('xpath=..') });
await p.keyboard.press('Escape');
// 6 · Carpetas
await m.abrirCarpeta('Diseño'); await quieto(1200);
const inv = p.locator('main').getByText('Investigación', { exact: true }).locator('xpath=ancestor::*[contains(@class,"border")][1]');
await foto('carpetas', { arbol: m.arbol, dentro: inv, diseno: carpeta('Diseño'), investigacion: carpeta('Investigación') });
await m.abrirCarpeta('Investigación'); await quieto(1000); await foto('dentro', { investigacion: carpeta('Investigación') });
await m.abrirCarpeta('Diseño'); await quieto(800);
await foto('antes', { guia: archivo('Guía de escritura'), diseno: carpeta('Diseño') });
await archivo('Guía de escritura').dragTo(carpeta('Diseño')); await p.waitForTimeout(1000);
await quieto(600); await foto('movida', { guia: archivo('Guía de escritura') });
writeFileSync(join(OUT, 'pasos.js'), 'window.PASOS = ' + JSON.stringify(pasos, null, 1));
await m.browser.close();
