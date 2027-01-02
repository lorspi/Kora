// Narración de guion.json, un audio por capítulo, con la voz T01 de Tike (gasta 1 petición gratis por capítulo; salta los que ya existen).
import { readFileSync, existsSync } from 'node:fs'; import { spawn } from 'node:child_process'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const aqui = dirname(fileURLToPath(import.meta.url)), FISH = 'E:/GitHub/Fish Audio - S3 Pro';
await Promise.all(JSON.parse(readFileSync(join(aqui, 'guion.json'), 'utf8')).map((c) => { const out = join(aqui, `voz/${c.id}.mp3`); return existsSync(out) || new Promise((r) => spawn('node', [`${FISH}/scripts/tts.mjs`, '--config', `${FISH}/tike/voz.json`, '--env', `${FISH}/.env`, '--text', c.texto, '--out', out], { stdio: 'inherit' }).on('close', r)); }));
