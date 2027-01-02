// Genera las piezas de piezas/*.html en ..  ·  node render.mjs [carrusel|historia|video|guia] [--cuadros 1,5,9 → solo esos instantes del video, en %TEMP%]
// Método tomado de tike-marca/redes/fuentes. Necesita ffmpeg y Playwright (el de tike-marca/web, o PLAYWRIGHT_FROM=<package.json>).
import { createRequire } from 'node:module';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), OUT = join(here, '..'), FPS = 30, PAGES = 6;
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? 'E:/GitHub/tike-marca/web/package.json')('playwright');
const args = process.argv.slice(2), ci = args.indexOf('--cuadros'), cuadros = ci >= 0 ? args[ci + 1].split(',').map(Number) : null;
const filtro = args[0]?.startsWith('--') ? '' : args[0] ?? '';
const browser = await chromium.launch();
const abrir = async (f) => {
  const p = await browser.newPage({ viewport: { width: 1920, height: 1920 } });
  p.on('pageerror', (e) => console.log('ERROR', f, e.message));
  await p.goto(pathToFileURL(join(here, 'piezas', f)).href, { waitUntil: 'networkidle' });
  await p.evaluate(async () => { document.body.classList.add('render'); await document.fonts.ready; });
  return p;
};
for (const f of readdirSync(join(here, 'piezas')).filter((x) => x.endsWith('.html') && x.includes(filtro))) {
  const p = await abrir(f);
  for (const el of await p.$$('[data-out]')) { const o = join(OUT, await el.getAttribute('data-out')); mkdirSync(dirname(o), { recursive: true }); await el.screenshot({ path: o }); console.log('✓', o.slice(OUT.length + 1)); }
  const v = await p.$('[data-video]'); if (!v) continue;
  const caja = await v.boundingBox();
  const foto = async (q, t, o = {}) => { await q.evaluate((t) => window.at(t), t); return q.screenshot({ type: 'jpeg', quality: 96, clip: caja, ...o }); };
  if (cuadros) { for (const t of cuadros) await foto(p, t, { path: join(process.env.CUADROS ?? tmpdir(), `cuadro-${String(t).padStart(5, '0')}.jpg`) }); continue; }
  const o = join(OUT, await v.getAttribute('data-video')), dur = +(await v.getAttribute('data-dur')), suelto = await v.getAttribute('data-audio');
  // Un audio (data-audio) o varios, cada uno en su instante (window.AUDIO); todos al mismo volumen
  const audios = suelto ? [[suelto, +(await v.getAttribute('data-audio-at')) * 1000]] : await p.evaluate(() => window.AUDIO);
  // Van una detrás de otra, cada una rellena de silencio hasta donde empieza la siguiente (amix con ocho entradas daba un audio vacío)
  const mezcla = audios.map(([, ms], i) => `[${i + 1}:a]loudnorm=I=-16:TP=-1.5,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo${i ? '' : `,adelay=${ms}:all=1`}${audios[i + 1] ? `,apad=whole_dur=${(audios[i + 1][1] - (i ? ms : 0)) / 1000}` : ''}[a${i}]`).join(';') + `;${audios.map((_, i) => `[a${i}]`).join('')}concat=n=${audios.length}:v=0:a=1,apad[a]`;
  mkdirSync(dirname(o), { recursive: true });
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', ...audios.flatMap(([a]) => ['-i', join(here, 'piezas', a)]),
    '-filter_complex', mezcla, '-map', '0:v', '-map', '[a]', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', String(dur),
    '-vf', 'scale=in_range=full:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-movflags', '+faststart', o], { stdio: ['pipe', 'inherit', 'inherit'] });
  const fin = new Promise((ok, mal) => ff.on('close', (c) => (c ? mal(new Error('ffmpeg ' + c)) : ok())));
  const pags = [p, ...(await Promise.all(Array.from({ length: PAGES - 1 }, () => abrir(f))))];
  // Los cuadros seguidos idénticos (misma firma de window.at) se fotografían una sola vez
  const n = Math.round(dur * FPS), firmas = await p.evaluate(([n, f]) => Array.from({ length: n }, (_, i) => window.at(i / f) ?? i), [n, FPS]);
  const grupos = []; firmas.forEach((x, i) => { if (i && x === firmas[i - 1]) grupos.at(-1)[1]++; else grupos.push([i, 1]); });
  for (let i = 0; i < grupos.length; i += PAGES) {
    const g = grupos.slice(i, i + PAGES), fotos = await Promise.all(g.map(([c], j) => foto(pags[j], c / FPS)));
    for (let j = 0; j < g.length; j++) for (let r = 0; r < g[j][1]; r++) if (!ff.stdin.write(fotos[j])) await new Promise((ok) => ff.stdin.once('drain', ok));
  }
  const extra = await p.evaluate(() => ({ srt: window.SRT, caps: window.CAPITULOS }));
  if (extra.srt) { writeFileSync(o.replace('.mp4', '.srt'), extra.srt); console.log(extra.caps); }
  ff.stdin.end(); await fin; console.log('✓', o.slice(OUT.length + 1), dur, 's');
}
await browser.close();
