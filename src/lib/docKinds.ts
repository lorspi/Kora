/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * The kinds of file the documents view holds, told apart by their extension. They all share
 * the catalog (/docs/info.json), so routes, trash, locks and references work the same:
 *
 *   doc    .md           A Markdown document (TipTap editor)
 *   board  .excalidraw   A whiteboard, in Excalidraw's own format
 *   table  .tabla.json   A database: typed columns, rows and views (lib/database)
 */
import type { DocMetadata } from '../types';

export type DocKind = 'doc' | 'board' | 'table';

export const DOC_KINDS: Record<DocKind, { ext: string; label: string; newTitle: string; mime: string }> = {
  doc: { ext: '.md', label: 'Documento', newTitle: 'Nuevo documento', mime: 'text/markdown' },
  board: { ext: '.excalidraw', label: 'Pizarra', newTitle: 'Nueva pizarra', mime: 'application/vnd.excalidraw+json' },
  table: { ext: '.tabla.json', label: 'Base de datos', newTitle: 'Nueva base de datos', mime: 'application/json' },
};

const KINDS = Object.keys(DOC_KINDS) as DocKind[];

/** The kind of a file name, or null if the documents view doesn't handle it. */
export function kindOfFilename(filename: string): DocKind | null {
  const lower = filename.toLowerCase();
  return KINDS.find((k) => lower.endsWith(DOC_KINDS[k].ext)) ?? null;
}

export function docKind(doc: Pick<DocMetadata, 'filename'>): DocKind {
  return kindOfFilename(doc.filename) ?? 'doc';
}

/** A file name without the extension of its kind. */
export function stripDocExt(filename: string): string {
  const kind = kindOfFilename(filename);
  return kind ? filename.slice(0, -DOC_KINDS[kind].ext.length) : filename;
}

/** Title of a file found on disk. */
export function titleFromFilename(filename: string): string {
  return stripDocExt(filename).replace(/[-_]/g, ' ');
}

/** File name (without extension) for a title. */
export function slugForTitle(title: string): string {
  return (
    title
      .trim()
      .replace(/[<>:"/\\|?*]/g, '_')
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-+|-+$/g, '') || 'untitled'
  );
}

/** `base + ext`, numbered if that name is taken. */
export function uniqueFilename(base: string, ext: string, taken: Iterable<string>): string {
  const names = new Set(Array.from(taken, (n) => n.toLowerCase()));
  let name = `${base}${ext}`;
  for (let i = 1; names.has(name.toLowerCase()); i++) name = `${base}-${i}${ext}`;
  return name;
}

// ─── Folders (paths relative to /docs, like "Clientes/2026") ───────────────────

export function docPath(doc: Pick<DocMetadata, 'folder' | 'filename'>): string {
  return doc.folder ? `/docs/${doc.folder}/${doc.filename}` : `/docs/${doc.filename}`;
}

export function sanitizeFolderName(name: string): string {
  return name
    .trim()
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    // Windows drops trailing dots, and a leading one would hide the folder
    .replace(/^[-.]+|[-.]+$/g, '');
}

export const folderName = (folder: string) => folder.slice(folder.lastIndexOf('/') + 1);
export const parentFolder = (folder: string) => (folder.includes('/') ? folder.slice(0, folder.lastIndexOf('/')) : null);
export const joinFolder = (parent: string | null | undefined, name: string) => [parent, name].filter(Boolean).join('/');
/** Whether `folder` is `ancestor` or is inside it. */
export const isInFolder = (folder: string | null | undefined, ancestor: string) =>
  !!folder && (folder === ancestor || folder.startsWith(`${ancestor}/`));
/** "A/B/C" → ["A", "A/B", "A/B/C"] */
export const folderTrail = (folder: string) => folder.split('/').map((_, i, parts) => parts.slice(0, i + 1).join('/'));

/** Folders of /docs that aren't the user's. */
export const isSystemFolder = (path: string) => path.split('/').some((p) => p.startsWith('.')) || path === 'media' || path.startsWith('media/');
