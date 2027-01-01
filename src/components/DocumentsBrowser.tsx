/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Documents view: the folders of /docs and their documents as a grid of cards with a
 * preview, like the projects home of Nori. Besides documents there are boards and databases
 * (see lib/docKinds), each with its own editor. Folders are shown above the files and can hold
 * other folders; files and folders are dragged onto a folder (here or in the sidebar) to move
 * them, files onto the trash to delete them or among the others to arrange them, and both have
 * context menus. The documents can also be shown as a
 * list, and each one shows who is editing it right now.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FileText,
  FilePlus,
  PaintBrush,
  Table,
  FolderSimple,
  FolderOpen,
  FolderSimplePlus,
  CaretRight,
  DotsThree,
  Plus,
  DownloadSimple,
  ArrowClockwise,
  File,
  ClockCounterClockwise,
  HandGrabbing,
  SortAscending,
  SquaresFour,
  Rows,
} from '@phosphor-icons/react';
import { useUI } from '../lib/ui';
import { useProjectStore, isDocLockAlive } from '../store';
import { DocMetadata } from '../types';
import { isCloudAdapter } from '../lib/records';
import type { DocEditor } from '../lib/docPresence';
import { markdownToHtml } from '../lib/markdown';
import { splitLeadingEmoji } from '../lib/emoji';
import { DOC_KINDS, docKind, folderName, folderTrail, isInFolder, parentFolder, titleFromFilename, type DocKind } from '../lib/docKinds';
import { databaseFromCsv, newDatabase, parseDatabase, serializeDatabase } from '../lib/database';
import { EMPTY_BOARD, parseBoard } from '../lib/board';
import { DocKindIcon } from './RefLabel';
import { downloadText } from './DocFileHeader';
import { BoardPreview, TablePreview } from './DocFilePreview';
import { ContextMenu, ContextMenuItem } from './ContextMenu';
import { MenuButton, MenuButtonItem } from './MenuButton';
import { Dropdown } from './Dropdown';
import { UserAvatar, isBlobatar, stackMargin } from './UserAvatar';

// ─── Dragging documents into folders ──────────────────────────────────────────

/** Drop target while a doc card is dragged: a folder name, the root of /docs or the trash */
export type DocDropTarget = string;
export const DOCS_ROOT = '__root__';
export const DOCS_TRASH = '__trash__';
/** dataTransfer type that marks the drag of a doc card (not a file from the system) */
export const DOC_DRAG_TYPE = 'application/x-kora-doc';
const FOLDER_DRAG_TYPE = 'application/x-kora-folder';
/** Folder being dragged: while it is over something the browser doesn't tell what is dragged. */
let draggedFolder: string | null = null;

/** Props that let a folder be dragged onto another one */
export const folderDrag = (folder: string) => ({
  draggable: true,
  onDragStart: (e: React.DragEvent) => {
    draggedFolder = folder;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData(FOLDER_DRAG_TYPE, folder);
  },
  onDragEnd: () => {
    draggedFolder = null;
  },
});

/** Whether the dragged folder can go there: not into itself, where it is already or the trash */
const folderFits = (target: DocDropTarget) =>
  !!draggedFolder &&
  target !== DOCS_TRASH &&
  (target === DOCS_ROOT ? parentFolder(draggedFolder) !== null : !isInFolder(target, draggedFolder) && parentFolder(draggedFolder) !== target);

/** Drop zones for doc cards and folders, shared by the documents view and the sidebar */
export function useDocDrop() {
  const moveDocToFolder = useProjectStore((s) => s.moveDocToFolder);
  const moveDocFolder = useProjectStore((s) => s.moveDocFolder);
  const deleteDoc = useProjectStore((s) => s.deleteDoc);
  const { toast } = useUI();
  const [dropTarget, setDropTarget] = useState<DocDropTarget | null>(null);

  // A drag that ends anywhere clears the highlight
  useEffect(() => {
    const clear = () => setDropTarget(null);
    window.addEventListener('dragend', clear);
    window.addEventListener('drop', clear);
    return () => {
      window.removeEventListener('dragend', clear);
      window.removeEventListener('drop', clear);
    };
  }, []);

  const moveDoc = useCallback(
    async (docId: string, target: DocDropTarget) => {
      const doc = useProjectStore.getState().docs.find((d) => d.id === docId);
      if (!doc) return;
      if (target === DOCS_TRASH) {
        try {
          await deleteDoc(docId);
          toast(`"${doc.title}" se movió a la papelera`, 'success');
        } catch {
          toast('No se pudo borrar el documento', 'error');
        }
        return;
      }
      const folder = target === DOCS_ROOT ? null : target;
      if ((doc.folder ?? null) === folder) return;
      try {
        await moveDocToFolder(docId, folder);
        toast(
          folder ? `"${doc.title}" se movió a "${folderName(folder)}"` : `"${doc.title}" se movió a la raíz de Documentos`,
          'success'
        );
      } catch {
        toast('No se pudo mover el documento', 'error');
      }
    },
    [moveDocToFolder, deleteDoc, toast]
  );

  const moveFolder = useCallback(
    async (folder: string, target: DocDropTarget) => {
      try {
        const moved = await moveDocFolder(folder, target === DOCS_ROOT ? null : target);
        if (!moved) return;
        toast(target === DOCS_ROOT ? `"${folderName(folder)}" se movió a la raíz de Documentos` : `"${folderName(folder)}" se movió a "${folderName(target)}"`, 'success');
      } catch (err: any) {
        toast(err?.message || 'No se pudo mover la carpeta', 'error');
      }
    },
    [moveDocFolder, toast]
  );

  /** Props that turn an element into a place where a doc card or a folder can be dropped */
  const dropZone = (target: DocDropTarget) => ({
    onDragOver: (e: React.DragEvent) => {
      const isFolder = e.dataTransfer.types.includes(FOLDER_DRAG_TYPE) && folderFits(target);
      if (!isFolder && !e.dataTransfer.types.includes(DOC_DRAG_TYPE)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (dropTarget !== target) setDropTarget(target);
    },
    onDragLeave: (e: React.DragEvent) => {
      if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
      setDropTarget((prev) => (prev === target ? null : prev));
    },
    onDrop: (e: React.DragEvent) => {
      const id = e.dataTransfer.getData(DOC_DRAG_TYPE);
      const folder = e.dataTransfer.getData(FOLDER_DRAG_TYPE);
      if (!id && !(folder && folderFits(target))) return;
      e.preventDefault();
      e.stopPropagation();
      setDropTarget(null);
      draggedFolder = null;
      if (id) moveDoc(id, target);
      else moveFolder(folder, target);
    },
  });

  // Highlight of a drop zone while a doc is dragged over it
  const dropClass = (target: DocDropTarget) =>
    dropTarget === target
      ? target === DOCS_ROOT
        ? 'bg-bento-orange/10 ring-1 ring-bento-orange/40'
        : target === DOCS_TRASH
          ? 'bg-destructive/10 text-destructive ring-1 ring-destructive/40'
          : 'bg-bento-yellow/10 ring-1 ring-bento-yellow/50'
      : '';

  return { dropZone, dropClass, dropTarget, moveDoc };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatRelative(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const mins = Math.floor(diffMs / 60000);
  const hours = Math.floor(diffMs / 3600000);
  const days = Math.floor(diffMs / 86400000);
  if (mins < 1) return 'ahora mismo';
  if (mins < 60) return `hace ${mins} min`;
  if (hours < 24) return `hace ${hours} h`;
  if (days < 7) return `hace ${days} d`;
  return new Date(timestamp).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
}

const docTime = (d: DocMetadata) => d.editedAt ?? d.createdAt;

// ─── Order of the documents ───────────────────────────────────────────────────

/** How the documents view sorts the docs: most recently edited first, by title or as arranged */
type DocSort = 'recent' | 'alphabetical' | 'manual';
const DOC_SORT_KEY = 'kora-doc-sort';

function getDocSort(): DocSort {
  try {
    const stored = localStorage.getItem(DOC_SORT_KEY);
    return stored === 'manual' || stored === 'alphabetical' ? stored : 'recent';
  } catch {
    return 'recent';
  }
}

function setDocSortPreference(sort: DocSort) {
  try {
    localStorage.setItem(DOC_SORT_KEY, sort);
  } catch {}
}

const SORT_OPTIONS: { value: DocSort; label: string; description: string; Icon: React.ElementType }[] = [
  {
    value: 'recent',
    label: 'Última edición',
    description: 'Los documentos editados más recientemente primero',
    Icon: ClockCounterClockwise,
  },
  {
    value: 'alphabetical',
    label: 'Alfabético',
    description: 'Los documentos por título, de la A a la Z',
    Icon: SortAscending,
  },
  {
    value: 'manual',
    label: 'Orden manual',
    description: 'Arrastra los documentos para ordenarlos a tu gusto',
    Icon: HandGrabbing,
  },
];

const titleCollator = new Intl.Collator('es', { sensitivity: 'base', numeric: true });

/**
 * Docs in manual order. Those never arranged (new, imported or just moved to the folder) go
 * first, most recently edited first, so they don't get lost at the end of the list.
 */
function sortDocsManually(docs: DocMetadata[]): DocMetadata[] {
  return [...docs].sort((a, b) => {
    if (a.order === undefined || b.order === undefined) {
      if (a.order === undefined && b.order === undefined) return docTime(b) - docTime(a);
      return a.order === undefined ? -1 : 1;
    }
    return a.order - b.order;
  });
}

function sortDocs(docs: DocMetadata[], sort: DocSort): DocMetadata[] {
  if (sort === 'manual') return sortDocsManually(docs);
  if (sort === 'alphabetical') return [...docs].sort((a, b) => titleCollator.compare(a.title, b.title));
  return [...docs].sort((a, b) => docTime(b) - docTime(a));
}

// Where a dragged card would land among the others (manual order)
type ReorderTarget = { id: string; side: 'before' | 'after' };

// ─── Grid or list ─────────────────────────────────────────────────────────────

type DocLayout = 'grid' | 'list';
const DOC_LAYOUT_KEY = 'kora-doc-layout';

function getDocLayout(): DocLayout {
  try {
    return localStorage.getItem(DOC_LAYOUT_KEY) === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

function setDocLayoutPreference(layout: DocLayout) {
  try {
    localStorage.setItem(DOC_LAYOUT_KEY, layout);
  } catch {}
}

// ─── Who is editing each document ─────────────────────────────────────────────

/**
 * Other people with each document open right now: the collaborative sessions of a cloud
 * project, plus the editing locks (local projects, or older Kora versions in the cloud).
 */
function useDocEditors(): Record<string, DocEditor[]> {
  const { adapter, activeUser, docLocks, users } = useProjectStore();
  const [cloud, setCloud] = useState<Record<string, DocEditor[]>>({});

  useEffect(() => {
    setCloud({});
    if (!isCloudAdapter(adapter)) return;
    let closed = false;
    let unsubscribe = () => {};
    import('../lib/docPresence').then(({ subscribeDocEditors }) => {
      if (!closed) unsubscribe = subscribeDocEditors(adapter, setCloud);
    });
    return () => {
      closed = true;
      unsubscribe();
    };
  }, [adapter]);

  // Every lock is read while this view is open (see backgroundReload); start right away.
  useEffect(() => {
    useProjectStore.getState().backgroundReload();
  }, []);

  return useMemo(() => {
    const byDoc: Record<string, DocEditor[]> = {};
    const add = (docId: string, userId: string, name: string, color: string) => {
      if (userId === activeUser?.id) return;
      const user = users.find((u) => u.id === userId);
      const list = (byDoc[docId] ||= []);
      if (!list.some((e) => e.userId === userId)) {
        list.push({ userId, name: user?.name || name, color: user?.avatarColor || color });
      }
    };
    Object.entries(cloud).forEach(([docId, list]) => list.forEach((e) => add(docId, e.userId, e.name, e.color)));
    Object.entries(docLocks).forEach(([docId, lock]) => {
      if (isDocLockAlive(docId, lock)) add(docId, lock.userId, lock.username, '#64748b');
    });
    return byDoc;
  }, [cloud, docLocks, users, activeUser?.id]);
}

/** Avatars of the people editing a document right now */
function EditingNow({ editors }: { editors?: DocEditor[] }) {
  const users = useProjectStore((s) => s.users);
  if (!editors || editors.length === 0) return null;
  const names = editors.map((e) => e.name).join(', ');
  const shown = editors.slice(0, 3).map((e) => ({ ...e, user: users.find((u) => u.id === e.userId) }));
  const lastIsBlob = isBlobatar(shown[shown.length - 1]?.user);
  return (
    <div
      className="flex items-center shrink-0"
      data-tooltip={`Editando ahora: ${names}`}
      aria-label={`Editando ahora: ${names}`}
    >
      {shown.map((e, i) => (
        <UserAvatar
          key={e.userId}
          user={e.user}
          name={e.name}
          color={e.color}
          className={`w-5 h-5 text-[9px] ring-2 ring-card ${stackMargin(i, isBlobatar(shown[i - 1]?.user), isBlobatar(e.user), '-ml-1.5')}`}
        />
      ))}
      {editors.length > 3 && (
        <span className={`w-5 h-5 rounded-full ring-2 ring-card bg-secondary ${lastIsBlob ? 'ml-0.5' : '-ml-1.5'} flex items-center justify-center text-[8px] font-bold text-muted-foreground`}>
          +{editors.length - 3}
        </span>
      )}
    </div>
  );
}

/** Title of an imported Markdown file: its first heading, or the file name */
function titleFromMarkdown(content: string, filename: string): string {
  const heading = content.match(/^#\s+(.+)$/m)?.[1]?.trim();
  return (heading || filename.replace(/\.(md|markdown|txt)$/i, '').replace(/[-_]+/g, ' ')).slice(0, 120);
}

// Contents already read, so the previews don't read every file again on each render
const previewCache = new Map<string, string>();
const previewKey = (d: DocMetadata) => `${d.id}|${d.folder ?? ''}|${d.filename}|${docTime(d)}`;

/** Markdown of the preview: no media and no raw HTML */
function previewHtml(content: string): string {
  const text = content
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/<video[\s\S]*?<\/video>/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .split('\n')
    .slice(0, 60)
    .join('\n');
  return markdownToHtml(text);
}

// ─── Documents view ───────────────────────────────────────────────────────────

export default function DocumentsBrowser() {
  const {
    docs,
    users,
    docFolders,
    docsFolder,
    setShowDocs,
    setSelectedDoc,
    createDoc,
    getDocContent,
    saveDocContent,
    scanDocuments,
    renameDocFolder,
    reorderDocs,
    tasks,
  } = useProjectStore();
  const { toast, prompt } = useUI();
  const { dropZone, dropClass, dropTarget, moveDoc } = useDocDrop();

  const currentFolder = docsFolder;
  const openFolder = (folder: string | null) => setShowDocs(true, folder);

  const [sort, setSort] = useState<DocSort>(getDocSort);
  const changeSort = (next: DocSort) => {
    setSort(next);
    setDocSortPreference(next);
  };
  const [layout, setLayout] = useState<DocLayout>(getDocLayout);
  const changeLayout = (next: DocLayout) => {
    setLayout(next);
    setDocLayoutPreference(next);
  };
  const editorsByDoc = useDocEditors();
  const visibleDocs = useMemo(
    () => sortDocs(docs.filter((d) => (d.folder ?? null) === currentFolder), sort),
    [docs, currentFolder, sort]
  );
  const subfolders = useMemo(() => docFolders.filter((f) => parentFolder(f) === currentFolder), [docFolders, currentFolder]);

  const { createFile, createFolder, folderMenuItems, trashDoc } = useDocFolderActions();

  // ── Creating and importing ──────────────────────────────────────────────────
  const fileInputRef = useRef<HTMLInputElement>(null);

  const importFiles = async (files: globalThis.File[]) => {
    const folder = currentFolder ?? undefined;
    const readers: [RegExp, (text: string, name: string) => { title: string; content: string; kind: DocKind }][] = [
      [/\.(md|markdown|txt)$/i, (text, name) => ({ title: titleFromMarkdown(text, name), content: text, kind: 'doc' })],
      [/\.tabla\.json$/i, (text, name) => ({ title: titleFromFilename(name), content: serializeDatabase(parseDatabase(text)), kind: 'table' })],
      [/\.(csv|tsv)$/i, (text, name) => ({ title: titleFromFilename(name.replace(/\.\w+$/, '')), content: serializeDatabase(databaseFromCsv(text, { users, docs, tasks })), kind: 'table' })],
      [/\.excalidraw$/i, (text, name) => {
        parseBoard(text);
        return { title: titleFromFilename(name), content: text, kind: 'board' };
      }],
    ];
    const known = files.flatMap((file) => {
      const reader = readers.find(([pattern]) => pattern.test(file.name))?.[1];
      return reader ? [{ file, reader }] : [];
    });
    if (known.length === 0) {
      toast('Se pueden importar archivos .md, .csv, .excalidraw y .tabla.json', 'error');
      return;
    }
    let imported = 0;
    for (const { file, reader } of known) {
      try {
        const { title, content, kind } = reader(await file.text(), file.name);
        // A single file opens right away, several stay in the grid
        await createDoc(title.slice(0, 120), content, folder, known.length === 1, kind);
        imported++;
      } catch {
        toast(`No se pudo importar "${file.name}"`, 'error');
      }
    }
    if (imported > 1) toast(`Se importaron ${imported} archivos`, 'success');
    if (known.length < files.length) toast('Se omitieron los archivos de otros tipos', 'info');
  };

  const handleScan = async () => {
    try {
      const found = await scanDocuments();
      toast(found > 0 ? `Se detectaron ${found} archivo(s) nuevo(s)` : 'No se encontraron archivos nuevos', found > 0 ? 'success' : 'info');
    } catch {
      toast('Error al escanear documentos', 'error');
    }
  };

  const where = currentFolder ? `Se guarda en la carpeta "${folderName(currentFolder)}"` : null;
  const createItems: MenuButtonItem[] = [
    { label: 'Documento', description: where ?? 'Texto con formato, en Markdown', Icon: FilePlus, onSelect: () => createFile('doc', currentFolder) },
    { label: 'Pizarra', description: 'Dibujos, diagramas, notas e imágenes', Icon: PaintBrush, onSelect: () => createFile('board', currentFolder) },
    { label: 'Base de datos', description: 'Una tabla con columnas de cada tipo, filtros y vistas', Icon: Table, onSelect: () => createFile('table', currentFolder) },
    { label: 'Importar archivos', description: 'Markdown, CSV, Excalidraw o bases de datos de Kora', Icon: DownloadSimple, onSelect: () => fileInputRef.current?.click() },
    { label: 'Carpeta', description: 'Para agrupar archivos y otras carpetas', Icon: FolderSimplePlus, separatorBefore: true, onSelect: () => createFolder(currentFolder) },
  ];

  // Files dragged from the system onto the window
  const [draggingFile, setDraggingFile] = useState(false);
  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
    const handleEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth++;
      setDraggingFile(true);
    };
    const handleLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDraggingFile(false);
    };
    const handleOver = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const handleDrop = (e: DragEvent) => {
      depth = 0;
      setDraggingFile(false);
      if (!hasFiles(e)) return;
      e.preventDefault();
      const files = Array.from(e.dataTransfer?.files ?? []);
      if (files.length > 0) importFiles(files);
    };
    const handleEnd = () => {
      depth = 0;
      setDraggingFile(false);
    };
    window.addEventListener('dragenter', handleEnter);
    window.addEventListener('dragleave', handleLeave);
    window.addEventListener('dragover', handleOver);
    window.addEventListener('drop', handleDrop);
    window.addEventListener('dragend', handleEnd);
    return () => {
      window.removeEventListener('dragenter', handleEnter);
      window.removeEventListener('dragleave', handleLeave);
      window.removeEventListener('dragover', handleOver);
      window.removeEventListener('drop', handleDrop);
      window.removeEventListener('dragend', handleEnd);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentFolder]);

  // ── Folders ─────────────────────────────────────────────────────────────────
  const [folderMenu, setFolderMenu] = useState<{ x: number; y: number; folder: string } | null>(null);
  const closeFolderMenu = useCallback(() => setFolderMenu(null), []);
  // ── Document actions ────────────────────────────────────────────────────────
  const [menu, setMenu] = useState<{ x: number; y: number; doc: DocMetadata } | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [reorderTarget, setReorderTarget] = useState<ReorderTarget | null>(null);

  /**
   * Puts the dragged doc before or after another one. Arranging docs switches the view to the
   * manual order, starting from the order on screen.
   */
  const reorderDoc = async (id: string, { id: targetId, side }: ReorderTarget) => {
    const current = visibleDocs.map((d) => d.id);
    const ids = current.filter((other) => other !== id);
    let at = ids.indexOf(targetId);
    if (at < 0 || !current.includes(id)) return;
    if (side === 'after') at++;
    ids.splice(at, 0, id);
    if (ids.every((other, i) => other === current[i])) return;
    if (sort !== 'manual') {
      changeSort('manual');
      toast('Orden manual activado: los documentos se quedan donde los dejes', 'success');
    }
    try {
      await reorderDocs(ids);
    } catch {
      toast('No se pudo guardar el orden de los documentos', 'error');
    }
  };

  const docDrag = (doc: DocMetadata) => ({
    draggable: true,
    onDragStart: (e: React.DragEvent) => {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData(DOC_DRAG_TYPE, doc.id);
      e.dataTransfer.setData('text/plain', doc.title);
      setDraggedId(doc.id);
    },
    onDragEnd: () => {
      setDraggedId(null);
      setReorderTarget(null);
    },
    // Another card dragged over this one: it would land on the side of the cursor (the grid
    // takes the drop, so it also works in the gap between cards). In the list, above or below.
    onDragOver: (e: React.DragEvent) => {
      if (!draggedId || !e.dataTransfer.types.includes(DOC_DRAG_TYPE)) return;
      if (draggedId === doc.id) {
        if (reorderTarget) setReorderTarget(null);
        return;
      }
      const rect = e.currentTarget.getBoundingClientRect();
      const before = layout === 'list' ? e.clientY < rect.top + rect.height / 2 : e.clientX < rect.left + rect.width / 2;
      const side = before ? 'before' : 'after';
      if (reorderTarget?.id !== doc.id || reorderTarget.side !== side) setReorderTarget({ id: doc.id, side });
    },
  });

  /** Props of the grid of documents, where a dragged card is dropped among the others */
  const reorderZone = {
    onDragOver: (e: React.DragEvent) => {
      if (!draggedId || !e.dataTransfer.types.includes(DOC_DRAG_TYPE)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
    },
    onDragLeave: (e: React.DragEvent) => {
      if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
      setReorderTarget(null);
    },
    onDrop: (e: React.DragEvent) => {
      const id = e.dataTransfer.getData(DOC_DRAG_TYPE);
      if (!id) return;
      e.preventDefault();
      const target = reorderTarget;
      setReorderTarget(null);
      setDraggedId(null);
      if (target && target.id !== id) reorderDoc(id, target);
    },
  };

  const handleRename = async (doc: DocMetadata) => {
    const title = (await prompt({ title: 'Renombrar', defaultValue: doc.title, confirmLabel: 'Renombrar' }))?.trim();
    if (!title || title === doc.title) return;
    try {
      await saveDocContent(doc.id, title.slice(0, 120), await getDocContent(doc.id));
      toast(`Renombrado a "${title}"`, 'success');
    } catch {
      toast('No se pudo renombrar el documento', 'error');
    }
  };

  const handleDuplicate = async (doc: DocMetadata) => {
    try {
      const copy = await createDoc(`${doc.title} (copia)`, await getDocContent(doc.id), doc.folder, false, docKind(doc));
      toast(`Archivo duplicado: "${copy.title}"`, 'success');
    } catch {
      toast('No se pudo duplicar el documento', 'error');
    }
  };

  const handleDownload = async (doc: DocMetadata) => {
    try {
      const content = await getDocContent(doc.id);
      downloadText(content, doc.filename, DOC_KINDS[docKind(doc)].mime);
      toast(`Archivo descargado: ${doc.filename}`, 'success');
    } catch {
      toast('No se pudo descargar el documento', 'error');
    }
  };

  const buildMenuItems = (doc: DocMetadata): ContextMenuItem[] => [
    { label: 'Abrir', onSelect: () => setSelectedDoc(doc.id) },
    { label: 'Descargar', onSelect: () => handleDownload(doc) },
    'separator',
    { label: 'Renombrar…', onSelect: () => handleRename(doc) },
    { label: 'Duplicar', onSelect: () => handleDuplicate(doc) },
    ...(doc.folder ? [{ label: 'Sacar de la carpeta', onSelect: () => moveDoc(doc.id, DOCS_ROOT) } as ContextMenuItem] : []),
    'separator',
    { label: 'Borrar', danger: true, onSelect: () => trashDoc(doc) },
  ];

  const editorName = (doc: DocMetadata) => users.find((u) => u.id === doc.editedBy)?.name;

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 bg-background select-none">
      <div className="max-w-6xl mx-auto space-y-8 animate-fade-in">
        {/* Header */}
        <div className="border-b border-border pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {currentFolder ? (
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-black text-foreground font-heading flex items-center gap-2 min-w-0">
                <button
                  onClick={() => openFolder(null)}
                  {...dropZone(DOCS_ROOT)}
                  className={`-mx-1.5 px-1.5 rounded-lg text-muted-foreground hover:text-foreground transition-colors cursor-pointer shrink-0 ${dropClass(DOCS_ROOT)}`}
                  data-tooltip="Volver a Documentos (suelta aquí un archivo o una carpeta para llevarlo a la raíz)"
                >
                  Documentos
                </button>
                {folderTrail(currentFolder).slice(0, -1).map((path) => (
                  <React.Fragment key={path}>
                    <CaretRight className="w-4 h-4 text-muted-foreground shrink-0" weight="bold" />
                    <button
                      onClick={() => openFolder(path)}
                      {...dropZone(path)}
                      className={`-mx-1 px-1 rounded-lg min-w-8 truncate text-muted-foreground hover:text-foreground transition-colors cursor-pointer ${dropClass(path)}`}
                    >
                      {folderName(path)}
                    </button>
                  </React.Fragment>
                ))}
                <CaretRight className="w-4 h-4 text-muted-foreground shrink-0" weight="bold" />
                <FolderOpen className="w-6 h-6 text-bento-yellow shrink-0" weight="fill" />
                <FolderTitleInput
                  key={currentFolder}
                  name={folderName(currentFolder)}
                  onRename={async (name) => {
                    try {
                      const renamed = await renameDocFolder(currentFolder, name);
                      if (renamed) toast(`Carpeta renombrada a "${folderName(renamed)}"`, 'success');
                    } catch (err: any) {
                      toast(err?.message || 'No se pudo renombrar la carpeta', 'error');
                    }
                  }}
                />
              </h1>
              <p className="text-muted-foreground text-xs mt-1.5 leading-normal max-w-xl">
                Lo que crees o importes aquí se guarda en esta carpeta (/docs/{currentFolder}). Arrastra un archivo o una carpeta sobre
                otra, o sobre la ruta de arriba, para moverlo.
              </p>
            </div>
          ) : (
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-black text-foreground font-heading">Documentos</h1>
              <p className="text-muted-foreground text-xs mt-1.5 leading-normal max-w-xl">
                Documentos, pizarras y bases de datos, guardados como archivos en la carpeta /docs del proyecto. Haz clic en uno para
                abrirlo, arrástralo entre los demás para ordenarlo, sobre una carpeta para guardarlo en ella o a la Papelera para borrarlo.
              </p>
            </div>
          )}
        </div>

        {/* Create or import */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <MenuButton
              label="Crear"
              Icon={Plus}
              items={createItems}
              primary
              title="Documento, pizarra, base de datos, carpeta o importar"
            />
            <button
              onClick={handleScan}
              data-tooltip="Busca en la carpeta /docs archivos agregados desde fuera de Kora"
              className="h-8 px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap bg-card border-border text-foreground hover:bg-accent"
            >
              <ArrowClockwise className="w-4 h-4 text-bento-blue" />
              Escanear archivos
            </button>
          </div>
          <p className="text-[11px] text-muted-foreground">
            {currentFolder
              ? 'También puedes arrastrar archivos .md, .csv o .excalidraw a cualquier parte de la ventana; se guardarán en esta carpeta.'
              : 'También puedes arrastrar archivos .md, .csv o .excalidraw a cualquier parte de la ventana para importarlos.'}
          </p>
          <input
            type="file"
            ref={fileInputRef}
            multiple
            accept=".md,.markdown,.txt,.csv,.tsv,.json,.excalidraw"
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = '';
              if (files.length > 0) importFiles(files);
            }}
          />
        </section>

        {/* Folders */}
        {subfolders.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">
              Carpetas <span className="font-mono">({subfolders.length})</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {subfolders.map((folder) => (
                <FolderCard
                  key={folder}
                  folder={folder}
                  files={docs.filter((d) => isInFolder(d.folder, folder)).length}
                  folders={docFolders.filter((f) => f !== folder && isInFolder(f, folder)).length}
                  dropProps={{ ...folderDrag(folder), ...dropZone(folder) }}
                  isDropTarget={dropTarget === folder}
                  onOpen={() => openFolder(folder)}
                  onOpenMenu={(x, y) => setFolderMenu({ x, y, folder })}
                />
              ))}
            </div>
          </section>
        )}

        {/* Documents, most recently edited first, by title or in the user's order */}
        <section className="space-y-3 pb-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">
              {currentFolder ? 'Archivos en esta carpeta' : 'Mis archivos'} <span className="font-mono">({visibleDocs.length})</span>
            </h2>
            <div className="flex items-center gap-2">
              {visibleDocs.length > 1 && (
                <Dropdown
                  value={sort}
                  options={SORT_OPTIONS.map(({ Icon, ...o }) => ({
                    ...o,
                    icon: <Icon className="w-3.5 h-3.5 text-muted-foreground shrink-0" />,
                  }))}
                  onChange={changeSort}
                  size="sm"
                  menuClassName="w-44"
                  optionClassName=""
                  title="Orden de los documentos"
                  ariaLabel="Orden de los documentos"
                />
              )}
              {visibleDocs.length > 0 && (
                <div className="flex items-center p-0.5 rounded-lg border border-border bg-card" role="group" aria-label="Vista de los documentos">
                  {([
                    { value: 'grid', label: 'Cuadrícula', Icon: SquaresFour },
                    { value: 'list', label: 'Lista', Icon: Rows },
                  ] as const).map(({ value, label, Icon }) => (
                    <button
                      key={value}
                      onClick={() => changeLayout(value)}
                      aria-pressed={layout === value}
                      aria-label={`Vista de ${label.toLowerCase()}`}
                      data-tooltip={`Vista de ${label.toLowerCase()}`}
                      className={`p-1 rounded-md transition-colors cursor-pointer ${
                        layout === value ? 'bg-accent text-foreground' : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <Icon className="w-4 h-4" weight={layout === value ? 'fill' : 'regular'} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          {visibleDocs.length === 0 && subfolders.length > 0 ? (
            <p className="text-xs text-muted-foreground py-4">Aquí solo hay carpetas.</p>
          ) : visibleDocs.length === 0 ? (
            <div className="text-center py-16 px-6 border border-dashed border-border rounded-2xl">
              {currentFolder ? (
                <>
                  <FolderOpen className="w-12 h-12 mx-auto mb-3 text-bento-yellow opacity-40" />
                  <p className="text-sm font-semibold text-foreground">Carpeta vacía</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Crea o importa un archivo o una carpeta aquí, o arrástralos hasta esta carpeta en la barra lateral.
                  </p>
                </>
              ) : (
                <>
                  <FileText className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-30" />
                  <p className="text-sm font-semibold text-foreground">
                    Aún no tienes documentos
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">Crea un documento, una pizarra o una base de datos, o importa un archivo para empezar.</p>
                </>
              )}
            </div>
          ) : layout === 'list' ? (
            <div {...reorderZone} className="border border-border rounded-2xl bg-card">
              {visibleDocs.map((doc) => (
                <DocRow
                  key={doc.id}
                  doc={doc}
                  editor={editorName(doc)}
                  editingNow={editorsByDoc[doc.id]}
                  dragProps={docDrag(doc)}
                  dragging={draggedId === doc.id}
                  dropSide={draggedId && reorderTarget?.id === doc.id ? reorderTarget.side : null}
                  onOpen={() => setSelectedDoc(doc.id)}
                  onOpenMenu={(x, y) => setMenu({ x, y, doc })}
                />
              ))}
            </div>
          ) : (
            <div {...reorderZone} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {visibleDocs.map((doc) => (
                <DocCard
                  key={doc.id}
                  doc={doc}
                  editor={editorName(doc)}
                  editingNow={editorsByDoc[doc.id]}
                  loadContent={getDocContent}
                  dragProps={docDrag(doc)}
                  dragging={draggedId === doc.id}
                  dropSide={draggedId && reorderTarget?.id === doc.id ? reorderTarget.side : null}
                  onOpen={() => setSelectedDoc(doc.id)}
                  onOpenMenu={(x, y) => setMenu({ x, y, doc })}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      {draggingFile && (
        <div className="fixed inset-0 z-40 p-4 bg-background/70 backdrop-blur-[2px] pointer-events-none animate-fade-in">
          <div className="h-full rounded-2xl border-2 border-dashed border-bento-blue bg-bento-blue-light/60 flex flex-col items-center justify-center gap-3 text-center">
            <div className="w-14 h-14 rounded-2xl bg-bento-blue text-white flex items-center justify-center shadow-card">
              <DownloadSimple className="w-7 h-7" />
            </div>
            <p className="text-base font-bold text-foreground font-heading">Suelta los archivos para importarlos</p>
            <p className="text-xs text-muted-foreground">
              {currentFolder
                ? `Markdown, CSV, Excalidraw o bases de datos · se guardarán en la carpeta "${folderName(currentFolder)}"`
                : 'Markdown, CSV, Excalidraw o bases de datos'}
            </p>
          </div>
        </div>
      )}

      {menu && <ContextMenu x={menu.x} y={menu.y} items={buildMenuItems(menu.doc)} onClose={closeMenu} />}
      {folderMenu && (
        <ContextMenu x={folderMenu.x} y={folderMenu.y} items={folderMenuItems(folderMenu.folder)} onClose={closeFolderMenu} />
      )}
    </div>
  );
}

// ─── Folder actions (documents view and sidebar) ──────────────────────────────

export function useDocFolderActions() {
  const docs = useProjectStore((s) => s.docs);
  const docFolders = useProjectStore((s) => s.docFolders);
  const { createDoc, deleteDoc, createDocFolder, renameDocFolder, deleteDocFolder, setShowDocs } = useProjectStore.getState();
  const { toast, confirm, prompt } = useUI();

  const createFile = async (kind: DocKind, folder: string | null) => {
    const { label, newTitle } = DOC_KINDS[kind];
    const title = (await prompt({ title: newTitle, placeholder: 'Título', defaultValue: newTitle, confirmLabel: 'Crear' }))?.trim().slice(0, 120);
    if (!title) return;
    const content = kind === 'board' ? EMPTY_BOARD : kind === 'table' ? serializeDatabase(newDatabase()) : `# ${title}\n\nEscribe contenido en Markdown aquí...\n`;
    try {
      await createDoc(title, content, folder ?? undefined, true, kind);
    } catch {
      toast(`No se pudo crear: ${label.toLowerCase()}`, 'error');
    }
  };

  const createFolder = async (parent: string | null) => {
    const name = (await prompt({
      title: parent ? `Nueva carpeta en "${folderName(parent)}"` : 'Nueva carpeta',
      placeholder: 'Nombre de la carpeta',
      defaultValue: 'Nueva carpeta',
      confirmLabel: 'Crear',
    }))?.trim();
    if (!name) return;
    try {
      await createDocFolder(name.slice(0, 60), parent);
      toast('Carpeta creada', 'success');
    } catch (err: any) {
      toast(err?.message || 'Error al crear carpeta', 'error');
    }
  };

  const renameFolder = async (folder: string) => {
    const current = folderName(folder);
    const name = (await prompt({ title: 'Renombrar carpeta', defaultValue: current, confirmLabel: 'Renombrar' }))?.trim();
    if (!name || name === current) return;
    try {
      const renamed = await renameDocFolder(folder, name.slice(0, 60));
      if (!renamed) return;
      toast(`Carpeta renombrada a "${folderName(renamed)}"`, 'success');
    } catch (err: any) {
      toast(err?.message || 'No se pudo renombrar la carpeta', 'error');
    }
  };

  const deleteFolder = async (folder: string) => {
    const parent = parentFolder(folder);
    const name = folderName(folder);
    const empty = !docs.some((d) => isInFolder(d.folder, folder)) && !docFolders.some((f) => f !== folder && isInFolder(f, folder));
    const destination = parent ? `a la carpeta "${folderName(parent)}"` : 'a la raíz de Documentos';
    const ok = await confirm({
      title: 'Eliminar carpeta',
      message: empty
        ? `¿Eliminar la carpeta "${name}"? Está vacía.`
        : `¿Eliminar la carpeta "${name}"? Lo que contiene pasará ${destination}; no se borra ningún archivo.`,
      confirmLabel: 'Eliminar carpeta',
      variant: 'danger',
    });
    if (ok !== true) return;
    try {
      await deleteDocFolder(folder);
      toast(`Carpeta "${name}" eliminada`, 'success');
    } catch (err: any) {
      toast(err?.message || 'No se pudo eliminar la carpeta', 'error');
    }
  };

  const trashDoc = async (doc: DocMetadata) => {
    try {
      await deleteDoc(doc.id);
      toast(`"${doc.title}" se movió a la papelera`, 'success');
    } catch {
      toast('No se pudo borrar el archivo', 'error');
    }
  };

  const createItems = (folder: string | null): ContextMenuItem[] => [
    { label: 'Nuevo documento…', onSelect: () => createFile('doc', folder) },
    { label: 'Nueva pizarra…', onSelect: () => createFile('board', folder) },
    { label: 'Nueva base de datos…', onSelect: () => createFile('table', folder) },
    { label: 'Nueva carpeta…', onSelect: () => createFolder(folder) },
  ];

  const folderMenuItems = (folder: string): ContextMenuItem[] => [
    { label: 'Abrir', onSelect: () => setShowDocs(true, folder) },
    'separator',
    ...createItems(folder),
    'separator',
    { label: 'Renombrar…', onSelect: () => renameFolder(folder) },
    { label: 'Eliminar carpeta', danger: true, onSelect: () => deleteFolder(folder) },
  ];

  return { createFile, createFolder, createItems, folderMenuItems, trashDoc };
}

// ─── Document card ────────────────────────────────────────────────────────────

interface DocCardProps {
  doc: DocMetadata;
  editor?: string;
  /** People editing the document right now */
  editingNow?: DocEditor[];
  loadContent: (docId: string) => Promise<string>;
  /** Native drag props, to drop the card on a folder */
  dragProps: React.HTMLAttributes<HTMLDivElement> & { draggable: boolean };
  dragging: boolean;
  /** Side where the dragged card would land, next to this one (manual order) */
  dropSide: 'before' | 'after' | null;
  onOpen: () => void;
  onOpenMenu: (x: number, y: number) => void;
}

function DocCard({ doc, editor, editingNow, loadContent, dragProps, dragging, dropSide, onOpen, onOpenMenu }: DocCardProps) {
  return (
    <div
      {...dragProps}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onOpen();
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        onOpenMenu(e.clientX, e.clientY);
      }}
      className={`relative group border border-border bg-card hover:border-bento-orange/50 hover:shadow-card-hover rounded-2xl transition-all duration-300 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        dragging ? 'opacity-50' : ''
      }`}
    >
      {/* Where the dragged card would land: a bar in the gap on that side */}
      {dropSide && (
        <span
          className={`absolute -top-1 -bottom-1 w-1 rounded-full bg-bento-orange pointer-events-none ${
            dropSide === 'before' ? '-left-2.5' : '-right-2.5'
          }`}
        />
      )}
      <DocThumbnail doc={doc} loadContent={loadContent} />
      <div className="p-3 flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-foreground text-sm font-heading flex items-center gap-1.5">
            {docKind(doc) !== 'doc' && <DocKindIcon kind={docKind(doc)} />}
            <span className="truncate">{doc.title}</span>
          </h3>
          <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
            Editado {formatRelative(docTime(doc))}
            {editor ? ` · ${editor}` : ''}
          </p>
        </div>
        <div className="pt-0.5">
          <EditingNow editors={editingNow} />
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            const rect = e.currentTarget.getBoundingClientRect();
            onOpenMenu(rect.left, rect.bottom + 4);
          }}
          className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-colors shrink-0 cursor-pointer"
          data-tooltip="Más opciones"
          aria-label="Más opciones"
        >
          <DotsThree className="w-4 h-4" weight="bold" />
        </button>
      </div>
    </div>
  );
}

/** A document as a row of the list view */
function DocRow({ doc, editor, editingNow, dragProps, dragging, dropSide, onOpen, onOpenMenu }: Omit<DocCardProps, 'loadContent'>) {
  const edited = `Editado ${formatRelative(docTime(doc))}${editor ? ` · ${editor}` : ''}`;
  const { icon, label } = splitLeadingEmoji(doc.title);
  return (
    <div
      {...dragProps}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onOpen();
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        onOpenMenu(e.clientX, e.clientY);
      }}
      className={`relative group flex items-center gap-3 pl-4 pr-2 py-2.5 border-b border-border last:border-b-0 first:rounded-t-2xl last:rounded-b-2xl hover:bg-accent transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        dragging ? 'opacity-50' : ''
      }`}
    >
      {/* Where the dragged row would land: a bar on that edge */}
      {dropSide && (
        <span
          className={`absolute left-2 right-2 h-0.5 rounded-full bg-bento-orange pointer-events-none ${
            dropSide === 'before' ? '-top-px' : '-bottom-px'
          }`}
        />
      )}
      {icon ? (
        <span className="w-5 h-5 shrink-0 flex items-center justify-center text-base leading-none" aria-hidden="true">
          {icon}
        </span>
      ) : (
        <DocKindIcon kind={docKind(doc)} className="w-5 h-5" />
      )}
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold text-foreground text-sm truncate font-heading">{label}</h3>
        <p className="sm:hidden text-[11px] text-muted-foreground truncate">{edited}</p>
      </div>
      <span className="hidden sm:block text-[11px] text-muted-foreground truncate max-w-[40%] text-right">{edited}</span>
      <EditingNow editors={editingNow} />
      <button
        onClick={(e) => {
          e.stopPropagation();
          const rect = e.currentTarget.getBoundingClientRect();
          onOpenMenu(rect.left, rect.bottom + 4);
        }}
        className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-card transition-colors shrink-0 cursor-pointer"
        data-tooltip="Más opciones"
        aria-label="Más opciones"
      >
        <DotsThree className="w-4 h-4" weight="bold" />
      </button>
    </div>
  );
}

/** First lines of the document, drawn as a small page; or a small drawing of the board or table */
function DocThumbnail({ doc, loadContent }: { doc: DocMetadata; loadContent: (docId: string) => Promise<string> }) {
  const key = previewKey(doc);
  const [content, setContent] = useState<string | null>(() => previewCache.get(key) ?? null);

  useEffect(() => {
    const cached = previewCache.get(key);
    if (cached !== undefined) {
      setContent(cached);
      return;
    }
    let cancelled = false;
    loadContent(doc.id)
      .then((text) => {
        previewCache.set(key, text);
        if (!cancelled) setContent(text);
      })
      .catch(() => {
        if (!cancelled) setContent('');
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const kind = docKind(doc);
  const html = useMemo(() => (content && kind === 'doc' ? previewHtml(content) : ''), [content, kind]);

  return (
    <div className="relative aspect-video border-b border-border bg-secondary rounded-t-2xl overflow-hidden" aria-hidden="true">
      <div className="absolute inset-x-4 top-3 bottom-0 rounded-t-lg bg-card border border-b-0 border-border shadow-card overflow-hidden transition-transform duration-300 group-hover:-translate-y-1">
        {content === null ? (
          <div className="p-3 space-y-2 animate-pulse">
            <div className="h-2.5 w-2/3 rounded bg-muted" />
            <div className="h-1.5 w-full rounded bg-muted" />
            <div className="h-1.5 w-5/6 rounded bg-muted" />
            <div className="h-1.5 w-4/6 rounded bg-muted" />
          </div>
        ) : kind === 'table' ? (
          <TablePreview content={content} />
        ) : kind === 'board' ? (
          <BoardPreview content={content} />
        ) : html ? (
          <div
            className="w-[200%] origin-top-left scale-50 px-6 pt-1 pb-4 pointer-events-none [&_h1]:mt-2"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <div className="h-full flex flex-col items-center justify-center gap-1.5 text-muted-foreground">
            <FileText className="w-8 h-8 opacity-30" />
            <span className="text-[10px] italic">Documento vacío</span>
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 h-8 bg-linear-to-t from-card to-transparent pointer-events-none" />
      </div>
    </div>
  );
}

// ─── Folder title ─────────────────────────────────────────────────────────────

// Name of the open folder, renamed in place: Enter or leaving the field saves,
// Escape restores the current name
function FolderTitleInput({ name, onRename }: { name: string; onRename: (name: string) => void }) {
  const [draft, setDraft] = useState(name);

  // Keep the field in sync when the folder is renamed elsewhere (sidebar, another user)
  useEffect(() => setDraft(name), [name]);

  const commit = () => {
    const next = draft.trim();
    if (!next) setDraft(name);
    else if (next !== name) onRename(next);
  };

  return (
    <input
      type="text"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.currentTarget.blur();
        } else if (e.key === 'Escape') {
          setDraft(name);
          // Blur after the reset so the current name is kept
          const input = e.currentTarget;
          requestAnimationFrame(() => input.blur());
        }
      }}
      size={Math.max(4, draft.length + 1)}
      maxLength={60}
      spellCheck={false}
      data-tooltip="Clic para renombrar la carpeta"
      aria-label="Nombre de la carpeta"
      className="min-w-0 max-w-full bg-transparent border-0 text-foreground text-xl sm:text-2xl font-black font-heading hover:bg-accent focus:bg-card -ml-1 px-1.5 py-0.5 rounded-xl focus:outline-none transition-colors focus:ring-1 focus:ring-ring truncate"
    />
  );
}

// ─── Folder card ──────────────────────────────────────────────────────────────

interface FolderCardProps {
  folder: string;
  /** What it holds, at any depth */
  files: number;
  folders: number;
  dropProps: React.HTMLAttributes<HTMLDivElement> & { draggable: boolean };
  isDropTarget: boolean;
  onOpen: () => void;
  onOpenMenu: (x: number, y: number) => void;
}

function FolderCard({ folder, files, folders, dropProps, isDropTarget, onOpen, onOpenMenu }: FolderCardProps) {
  return (
    <div
      {...dropProps}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onOpen();
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        onOpenMenu(e.clientX, e.clientY);
      }}
      className={`group h-14 pl-3 pr-2 flex items-center gap-3 border rounded-xl transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        isDropTarget
          ? 'border-bento-yellow bg-bento-yellow/10 ring-2 ring-bento-yellow/40'
          : 'border-border bg-card hover:border-bento-yellow/60 hover:shadow-card-hover'
      }`}
    >
      {isDropTarget ? (
        <FolderOpen className="w-6 h-6 shrink-0 text-bento-yellow" weight="fill" />
      ) : (
        <FolderSimple className="w-6 h-6 shrink-0 text-bento-yellow" weight="fill" />
      )}
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold text-foreground text-sm truncate font-heading">{folderName(folder)}</h3>
        <p className="text-[11px] text-muted-foreground truncate flex items-center gap-1">
          <File className="w-3 h-3 shrink-0" />
          {[files && `${files} ${files === 1 ? 'archivo' : 'archivos'}`, folders && `${folders} ${folders === 1 ? 'carpeta' : 'carpetas'}`].filter(Boolean).join(' · ') || 'Vacía'}
        </p>
      </div>
      <button
        onClick={(e) => {
          e.stopPropagation();
          const rect = e.currentTarget.getBoundingClientRect();
          onOpenMenu(rect.left, rect.bottom + 4);
        }}
        className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-colors shrink-0 cursor-pointer"
        data-tooltip="Más opciones"
        aria-label="Más opciones"
      >
        <DotsThree className="w-4 h-4" weight="bold" />
      </button>
    </div>
  );
}
