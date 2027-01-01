/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Boards (/docs/**.excalidraw), in Excalidraw's own format. In a local folder the images go
 * inside the file, so excalidraw.com and other tools open it complete. In the cloud each image
 * is a file of its own (a Firestore document holds 1 MiB at most): the board keeps its path in
 * `koraPath`, and they are put back when it opens.
 */
import type { StorageAdapter } from '../store';
import { isCloudAdapter } from './records';

const IMAGES = '/attachments/pizarras';
/** Binary files grow by a third as base64 in the cloud; leave room under 1 MiB. */
const MAX_CLOUD_IMAGE = 700_000;

export const EMPTY_BOARD = `${JSON.stringify(
  { type: 'excalidraw', version: 2, source: 'kora', elements: [], appState: { gridSize: 20, viewBackgroundColor: '#ffffff' }, files: {} },
  null,
  2
)}\n`;

interface BoardFile {
  id: string;
  mimeType: string;
  dataURL: string;
  koraPath?: string;
  [key: string]: unknown;
}

export interface BoardData {
  type: 'excalidraw';
  elements: any[];
  appState?: Record<string, any>;
  files?: Record<string, BoardFile>;
  [key: string]: unknown;
}

/** Throws if the text isn't a board, so it is never saved over. */
export function parseBoard(text: string): BoardData {
  if (!text.trim()) throw new Error('El archivo está vacío.');
  const raw = JSON.parse(text);
  if (raw?.type !== 'excalidraw' || !Array.isArray(raw.elements)) throw new Error('El archivo no es una pizarra de Excalidraw.');
  return raw;
}

const dataUrlToBlob = async (url: string) => (await fetch(url)).blob();
const blobToDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** The image, smaller if it wouldn't fit in the cloud. */
async function fitForCloud(blob: Blob): Promise<Blob> {
  if (blob.size <= MAX_CLOUD_IMAGE) return blob;
  const bitmap = await createImageBitmap(blob);
  let scale = 1;
  for (const quality of [0.85, 0.75, 0.7, 0.6, 0.5]) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const out = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
    if (out && out.size <= MAX_CLOUD_IMAGE) return out;
    scale *= 0.8;
  }
  throw new Error('La imagen es demasiado grande para guardarla en la nube.');
}

/** The text to save. `stored` remembers the images already written by this editor. */
export async function packBoard(json: string, adapter: StorageAdapter | null, stored: Map<string, string>): Promise<string> {
  const board = JSON.parse(json) as BoardData;
  if (isCloudAdapter(adapter) && board.files) {
    for (const file of Object.values(board.files)) {
      if (!file.dataURL) continue;
      let path = stored.get(file.id);
      if (!path) {
        path = `${IMAGES}/${file.id}`;
        await (adapter as StorageAdapter).writeBinaryFile(path, await fitForCloud(await dataUrlToBlob(file.dataURL)));
        stored.set(file.id, path);
      }
      file.koraPath = path;
      file.dataURL = '';
    }
  }
  return `${JSON.stringify(board, null, 2)}\n`;
}

/**
 * Puts back the images kept apart. Returns whether all of them could be read: if not, saving
 * keeps their entries (see `missing`), so they aren't lost for a failed connection.
 */
export async function unpackBoard(board: BoardData, adapter: StorageAdapter | null, stored: Map<string, string>): Promise<{ board: BoardData; missing: Record<string, BoardFile> }> {
  const files: Record<string, BoardFile> = {};
  const missing: Record<string, BoardFile> = {};
  await Promise.all(
    Object.entries(board.files ?? {}).map(async ([id, file]) => {
      if (!file.koraPath) {
        files[id] = file;
        return;
      }
      stored.set(id, file.koraPath);
      try {
        const blob = await adapter!.readBinaryFile(file.koraPath);
        const mimeType = blob.type || file.mimeType;
        const { koraPath: _path, ...rest } = file;
        files[id] = { ...rest, mimeType, dataURL: await blobToDataUrl(new Blob([blob], { type: mimeType })) };
      } catch (e) {
        console.warn(`Image of the board not found: ${file.koraPath}`, e);
        missing[id] = file;
      }
    })
  );
  return { board: { ...board, files }, missing };
}
