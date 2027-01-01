/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** The folders and files of Documents in the sidebar, as a tree. */
import React, { useEffect, useMemo, useState } from 'react';
import { CaretRight, FileText, FolderOpen, FolderSimple, DotsThree } from '@phosphor-icons/react';
import { useProjectStore } from '../store';
import type { DocMetadata } from '../types';
import { docKind, folderName, folderTrail, parentFolder } from '../lib/docKinds';
import { splitLeadingEmoji } from '../lib/emoji';
import { DocKindIcon } from './RefLabel';
import { ContextMenu, type ContextMenuItem } from './ContextMenu';
import { DOC_DRAG_TYPE, DOCS_ROOT, folderDrag, useDocDrop, useDocFolderActions } from './DocumentsBrowser';

const OPEN_KEY = 'kora-docs-tree';
/** Files listed per folder; the rest are in the documents view. */
const MAX_FILES = 30;
const ROOT = '/';

function readOpen(): Set<string> {
  try {
    const stored = JSON.parse(localStorage.getItem(OPEN_KEY) || 'null');
    return new Set(Array.isArray(stored) ? stored : [ROOT]);
  } catch {
    return new Set([ROOT]);
  }
}

const collator = new Intl.Collator('es', { sensitivity: 'base', numeric: true });

export function DocTree() {
  const docs = useProjectStore((s) => s.docs);
  const docFolders = useProjectStore((s) => s.docFolders);
  const showDocs = useProjectStore((s) => s.showDocs);
  const docsFolder = useProjectStore((s) => s.docsFolder);
  const selectedDocId = useProjectStore((s) => s.selectedDocId);
  const setShowDocs = useProjectStore((s) => s.setShowDocs);
  const setSelectedDoc = useProjectStore((s) => s.setSelectedDoc);
  const { dropZone, dropClass } = useDocDrop();
  const { folderMenuItems, createItems, trashDoc } = useDocFolderActions();
  const [open, setOpen] = useState(readOpen);
  const [menu, setMenu] = useState<{ x: number; y: number; items: ContextMenuItem[] } | null>(null);

  const change = (update: (next: Set<string>) => void) =>
    setOpen((prev) => {
      const next = new Set(prev);
      update(next);
      try {
        localStorage.setItem(OPEN_KEY, JSON.stringify([...next]));
      } catch {}
      return next;
    });
  const toggle = (path: string) => change((s) => (s.has(path) ? s.delete(path) : s.add(path)));

  // What is open is always in sight
  const openDoc = selectedDocId && !showDocs ? docs.find((d) => d.id === selectedDocId) : undefined;
  const reveal = showDocs ? docsFolder && parentFolder(docsFolder) : openDoc?.folder;
  useEffect(() => {
    if (reveal) change((s) => [ROOT, ...folderTrail(reveal)].forEach((p) => s.add(p)));
  }, [reveal, selectedDocId]);

  const byFolder = useMemo(() => {
    const files = new Map<string, DocMetadata[]>();
    const folders = new Map<string, string[]>();
    docs.forEach((d) => files.set(d.folder ?? ROOT, [...(files.get(d.folder ?? ROOT) ?? []), d]));
    files.forEach((list) => list.sort((a, b) => collator.compare(a.title, b.title)));
    docFolders.forEach((f) => folders.set(parentFolder(f) ?? ROOT, [...(folders.get(parentFolder(f) ?? ROOT) ?? []), f]));
    return { files, folders };
  }, [docs, docFolders]);

  const openMenu = (e: React.MouseEvent, items: ContextMenuItem[]) => {
    e.preventDefault();
    e.stopPropagation();
    setMenu({ x: e.clientX, y: e.clientY, items });
  };
  const tone = (active: boolean) =>
    active ? 'bg-bento-orange-light text-bento-orange font-bold' : 'hover:bg-accent text-muted-foreground hover:text-foreground';
  const caret = (path: string, label: string) => (
    <button
      onClick={() => toggle(path)}
      aria-expanded={open.has(path)}
      aria-label={`${open.has(path) ? 'Contraer' : 'Desplegar'} ${label}`}
      className="w-4 h-5 flex items-center justify-center shrink-0 rounded hover:bg-accent/60 cursor-pointer"
    >
      <CaretRight className={`w-2.5 h-2.5 transition-transform ${open.has(path) ? 'rotate-90' : ''}`} weight="bold" />
    </button>
  );

  const level = (path: string): React.ReactNode => {
    const files = byFolder.files.get(path) ?? [];
    const folders = byFolder.folders.get(path) ?? [];
    return (
      <div role="group" className="ml-3 pl-1 border-l border-border py-0.5">
        {folders.map((folder) => {
          const active = showDocs && docsFolder === folder;
          const isOpen = open.has(folder);
          const Icon = isOpen ? FolderOpen : FolderSimple;
          const items = folderMenuItems(folder);
          return (
            <div key={folder} role="treeitem" aria-expanded={isOpen} aria-label={folderName(folder)}>
              <div
                {...dropZone(folder)}
                {...folderDrag(folder)}
                onContextMenu={(e) => openMenu(e, items)}
                className={`group/folder flex items-center rounded-lg pr-1 transition-colors ${tone(active)} ${dropClass(folder)}`}
              >
                {caret(folder, folderName(folder))}
                <button
                  onClick={() => {
                    setShowDocs(true, folder);
                    change((s) => s.add(folder));
                  }}
                  className="flex-1 min-w-0 flex items-center gap-1.5 py-1 text-left cursor-pointer"
                >
                  <Icon className="w-3.5 h-3.5 shrink-0 text-bento-yellow" weight="fill" />
                  <span className="text-xs font-semibold truncate">{folderName(folder)}</span>
                </button>
                <button
                  onClick={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    setMenu({ x: r.left, y: r.bottom + 4, items });
                  }}
                  aria-label={`Opciones de la carpeta ${folderName(folder)}`}
                  className="p-0.5 rounded opacity-0 group-hover/folder:opacity-100 focus:opacity-100 hover:bg-accent cursor-pointer"
                >
                  <DotsThree className="w-3.5 h-3.5" weight="bold" />
                </button>
              </div>
              {isOpen && level(folder)}
            </div>
          );
        })}
        {files.slice(0, MAX_FILES).map((doc) => {
          const { icon, label } = splitLeadingEmoji(doc.title);
          return (
            <button
              key={doc.id}
              role="treeitem"
              aria-current={openDoc?.id === doc.id ? 'page' : undefined}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData(DOC_DRAG_TYPE, doc.id);
                e.dataTransfer.setData('text/plain', doc.title);
              }}
              onClick={() => setSelectedDoc(doc.id)}
              onContextMenu={(e) =>
                openMenu(e, [
                  { label: 'Abrir', onSelect: () => setSelectedDoc(doc.id) },
                  'separator',
                  { label: 'Borrar', danger: true, onSelect: () => trashDoc(doc) },
                ])
              }
              className={`w-full flex items-center gap-1.5 pl-4 pr-1.5 py-1 rounded-lg text-left transition-colors cursor-pointer ${tone(openDoc?.id === doc.id)}`}
            >
              {icon ? <span className="w-3.5 text-center text-xs leading-none shrink-0" aria-hidden="true">{icon}</span> : <DocKindIcon kind={docKind(doc)} className="w-3.5 h-3.5" />}
              <span className="text-xs truncate">{label}</span>
            </button>
          );
        })}
        {files.length > MAX_FILES && (
          <button onClick={() => setShowDocs(true, path === ROOT ? null : path)} className="pl-4 py-1 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer">
            Ver los {files.length - MAX_FILES} restantes
          </button>
        )}
        {!files.length && !folders.length && <p className="pl-4 py-1 text-[10px] italic text-muted-foreground">Carpeta vacía</p>}
      </div>
    );
  };

  // With its branch folded, "Documentos" stands for what is open inside
  const atRoot = (showDocs && !docsFolder) || (!open.has(ROOT) && (showDocs || !!openDoc));
  return (
    <div role="tree" aria-label="Documentos">
      <div
        {...dropZone(DOCS_ROOT)}
        onContextMenu={(e) => openMenu(e, createItems(null))}
        className={`rounded-lg flex items-center pr-2.5 transition-colors ${atRoot ? 'bg-bento-orange-light text-bento-orange border-l-2 border-bento-orange font-bold' : 'hover:bg-accent text-muted-foreground hover:text-foreground'} ${dropClass(DOCS_ROOT)}`}
      >
        <button onClick={() => setShowDocs(true, null)} className="flex-1 min-w-0 flex items-center gap-2 pl-2.5 py-1.5 text-left cursor-pointer">
          <FileText className="w-3.5 h-3.5 shrink-0" />
          <span className="text-xs font-semibold flex-1">Documentos</span>
          {docs.length > 0 && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full border bg-secondary text-muted-foreground border-border">{docs.length}</span>}
        </button>
        {docs.length + docFolders.length > 0 && caret(ROOT, 'Documentos')}
      </div>
      {open.has(ROOT) && docs.length + docFolders.length > 0 && level(ROOT)}
      {menu && <ContextMenu x={menu.x} y={menu.y} items={menu.items} onClose={() => setMenu(null)} />}
    </div>
  );
}
