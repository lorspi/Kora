/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Avatares de usuario: la inicial sobre su color, o un blobatar.
 *
 * Los blobatares (https://blobatar.dev, MIT) se generan aquí mismo, en el
 * navegador: no se pide nada a ningún servidor, así que funcionan igual en
 * proyectos locales, sin conexión y en la nube. Son deterministas: la misma
 * semilla y las mismas opciones dan siempre el mismo dibujo, por eso basta con
 * guardar unas pocas opciones en el usuario (ver UserAvatar en types.ts).
 *
 * La versión de blobatar está fijada en package.json: una versión mayor nueva
 * podría dibujar distinto los rasgos no fijados (ojos, proporciones).
 */

import { blobatar } from 'blobatar';
import {
  happy, idle, love, mad, sad, scared, shy, sick, sleepy, smug, surprised, thinking, unsure, wink,
  type Expression,
} from 'blobatar/expression';
import type { BlobatarExpression, BlobatarShape, BlobatarTone, SystemUser, UserAvatar } from '../types';

/**
 * Formas del cuerpo. blobatar elige la forma por franjas del rasgo "shape"
 * (0–1); fijamos el centro de cada franja.
 */
export const BLOBATAR_SHAPES: { id: BlobatarShape; label: string; trait: number }[] = [
  { id: 'round', label: 'Redonda', trait: 0.11 },
  { id: 'organic', label: 'Orgánica', trait: 0.35 },
  { id: 'boxy', label: 'Cuadrada', trait: 0.54 },
  { id: 'capsule', label: 'Cápsula', trait: 0.65 },
  { id: 'nub', label: 'Con orejas', trait: 0.745 },
  { id: 'cloud', label: 'Nube', trait: 0.825 },
  { id: 'droplet', label: 'Gota', trait: 0.8875 },
  { id: 'hexagon', label: 'Hexágono', trait: 0.9325 },
  { id: 'sun', label: 'Sol', trait: 0.965 },
  { id: 'triangle', label: 'Triángulo', trait: 0.99 },
];

export const BLOBATAR_EXPRESSIONS: { id: BlobatarExpression; label: string; value: Expression }[] = [
  { id: 'idle', label: 'Tranquilo', value: idle },
  { id: 'happy', label: 'Feliz', value: happy },
  { id: 'love', label: 'Enamorado', value: love },
  { id: 'wink', label: 'Guiño', value: wink },
  { id: 'smug', label: 'Satisfecho', value: smug },
  { id: 'thinking', label: 'Pensando', value: thinking },
  { id: 'surprised', label: 'Sorprendido', value: surprised },
  { id: 'shy', label: 'Tímido', value: shy },
  { id: 'unsure', label: 'Dudoso', value: unsure },
  { id: 'sleepy', label: 'Con sueño', value: sleepy },
  { id: 'sad', label: 'Triste', value: sad },
  { id: 'scared', label: 'Asustado', value: scared },
  { id: 'mad', label: 'Enfadado', value: mad },
  { id: 'sick', label: 'Malito', value: sick },
];

/** Tonos del cuerpo. blobatar los elige por franjas del rasgo "tone" (0–1). */
export const BLOBATAR_TONES: { id: BlobatarTone; label: string; value: number }[] = [
  { id: 'pastel', label: 'Pastel', value: 0.1 },
  { id: 'pale', label: 'Suave', value: 0.28 },
  { id: 'mid', label: 'Medio', value: 0.49 },
  { id: 'deep', label: 'Intenso', value: 0.71 },
  { id: 'bright', label: 'Brillante', value: 0.865 },
  { id: 'ink', label: 'Oscuro', value: 0.965 },
];

/** Color de quien ya no está en el proyecto (comentarios y actividad antiguos). */
export const UNKNOWN_USER_COLOR = '#64748b';

/** Tono (0–360) de un color hexadecimal en el espacio OKLCh, el que usa blobatar. */
export function hexToOklchHue(hex: string): number | undefined {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((hex || '').trim());
  if (!m) return undefined;
  let h = m[1];
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const lin = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const [r, g, b] = lin;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const mm = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * mm + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * mm - 0.808675581 * s;
  // Un gris no tiene tono: que lo decida la semilla.
  if (Math.hypot(A, B) < 0.02) return undefined;
  const deg = (Math.atan2(B, A) * 180) / Math.PI;
  return deg < 0 ? deg + 360 : deg;
}

/** Lo que hace falta para dibujar el avatar de alguien (usuario o solo un nombre). */
export interface AvatarSubject {
  /** Semilla por defecto del blobatar: el id del usuario, o su nombre si ya no existe. */
  key: string;
  name: string;
  color: string;
  avatar?: UserAvatar;
}

export function subjectOf(user: Pick<SystemUser, 'id' | 'name' | 'avatarColor' | 'avatar'>): AvatarSubject {
  return { key: user.id, name: user.name, color: user.avatarColor || UNKNOWN_USER_COLOR, avatar: user.avatar };
}

export function initialOf(name: string): string {
  return (name || '?').trim().charAt(0).toUpperCase() || '?';
}

/**
 * Recorta el lienzo del SVG al dibujo, para que el blobatar ocupe todo el hueco
 * del avatar (blobatar deja margen alrededor del cuerpo). Calcula la caja real
 * de los trazados (blobatar solo usa comandos absolutos M L H V C Q Z, círculos
 * y `translate`) y la centra en un cuadrado.
 */
export function fitSvgToDrawing(svg: string): string {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const offsets: [number, number][] = [[0, 0]];
  const add = (x: number, y: number) => {
    const [dx, dy] = offsets[offsets.length - 1];
    x += dx; y += dy;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  };
  const STEPS = 12;
  for (const [tag] of svg.matchAll(/<\/g>|<(?:g|path|circle)\b[^>]*>/g)) {
    if (tag === '</g>') {
      if (offsets.length > 1) offsets.pop();
      continue;
    }
    const attr = (name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
    if (tag.startsWith('<g')) {
      const [dx, dy] = offsets[offsets.length - 1];
      const tr = /translate\(\s*([-\d.e]+)[\s,]+([-\d.e]+)\s*\)/.exec(attr('transform') ?? '');
      if (!tag.endsWith('/>')) offsets.push(tr ? [dx + Number(tr[1]), dy + Number(tr[2])] : [dx, dy]);
      continue;
    }
    if (tag.startsWith('<circle')) {
      const cx = Number(attr('cx')), cy = Number(attr('cy')), r = Number(attr('r'));
      if ([cx, cy, r].every(Number.isFinite)) { add(cx - r, cy - r); add(cx + r, cy + r); }
      continue;
    }
    const d = attr('d');
    if (!d) continue;
    let x = 0, y = 0, sx = 0, sy = 0;
    for (const [, cmd, args] of d.matchAll(/([MLHVCQZ])([^MLHVCQZ]*)/gi)) {
      const n = (args.match(/-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []).map(Number);
      switch (cmd) {
        case 'M': case 'L':
          for (let i = 0; i + 1 < n.length; i += 2) { x = n[i]; y = n[i + 1]; add(x, y); }
          if (cmd === 'M') { sx = x; sy = y; }
          break;
        case 'H': for (const v of n) { x = v; add(x, y); } break;
        case 'V': for (const v of n) { y = v; add(x, y); } break;
        case 'C':
          for (let i = 0; i + 5 < n.length; i += 6) {
            const [x1, y1, x2, y2, x3, y3] = n.slice(i, i + 6);
            for (let s = 1; s <= STEPS; s++) {
              const t = s / STEPS, u = 1 - t;
              add(u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
                  u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3);
            }
            x = x3; y = y3;
          }
          break;
        case 'Q':
          for (let i = 0; i + 3 < n.length; i += 4) {
            const [x1, y1, x2, y2] = n.slice(i, i + 4);
            for (let s = 1; s <= STEPS; s++) {
              const t = s / STEPS, u = 1 - t;
              add(u * u * x + 2 * u * t * x1 + t * t * x2, u * u * y + 2 * u * t * y1 + t * t * y2);
            }
            x = x2; y = y2;
          }
          break;
        case 'Z': x = sx; y = sy; break;
        default:
          // Un comando que no conocemos (una versión nueva de blobatar): mejor no recortar.
          return svg;
      }
    }
  }
  if (!Number.isFinite(minX) || maxX <= minX || maxY <= minY) return svg;
  // Un pelín de margen para el antialiasing del borde.
  const side = Math.max(maxX - minX, maxY - minY) * 1.02;
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const box = [cx - side / 2, cy - side / 2, side, side].map((v) => Number(v.toFixed(2))).join(' ');
  return svg.replace(/viewBox="[^"]*"/, `viewBox="${box}"`);
}

const cache = new Map<string, string>();
const CACHE_LIMIT = 500;

/**
 * El blobatar de alguien como data: URI (para un <img>). Se guarda en memoria:
 * las listas pintan el mismo avatar muchas veces.
 */
export function blobatarUri(subject: AvatarSubject, avatar: UserAvatar = subject.avatar ?? { style: 'blobatar' }): string {
  const seed = avatar.seed || subject.key;
  const key = `${seed}|${subject.color}|${avatar.shape ?? ''}|${avatar.expression ?? ''}|${avatar.tone ?? ''}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const shape = BLOBATAR_SHAPES.find((s) => s.id === avatar.shape);
  const expression = BLOBATAR_EXPRESSIONS.find((e) => e.id === avatar.expression);
  const tone = BLOBATAR_TONES.find((t) => t.id === avatar.tone);
  // Sin fondo: el cuerpo se dibuja directamente sobre la superficie.
  const svg = blobatar(seed, {
    hue: hexToOklchHue(subject.color),
    tone: tone?.value,
    traits: shape ? { shape: shape.trait } : undefined,
    expression: expression?.value,
  });
  const uri = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(fitSvgToDrawing(svg));
  if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value as string);
  cache.set(key, uri);
  return uri;
}

/** Una semilla nueva al azar, para "Otra variante". */
export function randomSeed(): string {
  return Math.random().toString(36).slice(2, 10);
}

/** Un blobatar al azar completo (forma, expresión, tono y variante). */
export function randomBlobatar(): UserAvatar {
  const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
  return {
    style: 'blobatar',
    seed: randomSeed(),
    shape: pick(BLOBATAR_SHAPES).id,
    expression: pick(BLOBATAR_EXPRESSIONS).id,
    tone: pick(BLOBATAR_TONES).id,
  };
}
