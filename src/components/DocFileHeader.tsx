/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { CaretRight, CloudCheck, DotsThreeVertical, FolderSimple, ShieldWarning, Warning } from '@phosphor-icons/react';
import { useProjectStore } from '../store';
import { useUI } from '../lib/ui';
import type { DocMetadata } from '../types';
import type { DocFile } from '../hooks/useDocFile';
import { DOC_KINDS, docKind, docPath, folderName, folderTrail } from '../lib/docKinds';
import { Backlinks } from './Backlinks';
import { ContextMenu, type ContextMenuItem } from './ContextMenu';
import { DocKindIcon } from './RefLabel';

/** Where a file lives: "Documentos › Clientes › 2026", each one a link to its folder. */
export function DocBreadcrumb({ folder }: { folder?: string }) {
  const setShowDocs = useProjectStore((s) => s.setShowDocs);
  return (
    <nav aria-label="Ubicación" className="flex items-center gap-1 px-2 mb-0.5 text-[11px] font-semibold text-muted-foreground min-w-0 overflow-hidden">
      <button onClick={() => setShowDocs(true, null)} className="hover:text-foreground transition-colors cursor-pointer shrink-0" data-tooltip="Volver a Documentos">
        Documentos
      </button>
      {folder && folderTrail(folder).map((path) => (
        <React.Fragment key={path}>
          <CaretRight className="w-3 h-3 shrink-0" weight="bold" />
          <button onClick={() => setShowDocs(true, path)} className="flex items-center gap-1 min-w-0 hover:text-foreground transition-colors cursor-pointer" data-tooltip="Abrir la carpeta">
            <FolderSimple className="w-3.5 h-3.5 shrink-0 text-bento-yellow" weight="fill" />
            <span className="truncate">{folderName(path)}</span>
          </button>
        </React.Fragment>
      ))}
    </nav>
  );
}

/** Saves a text as a file of the computer. */
export function downloadText(text: string, filename: string, mime: string) {
  const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Header of a board or a database: place, title, state of the saving and actions. */
export function DocFileHeader({ doc, file, children, menu = [] }: { doc: DocMetadata; file: DocFile; children?: React.ReactNode; menu?: ContextMenuItem[] }) {
  const { deleteDoc, getDocContent, adapter } = useProjectStore();
  const { toast, confirm } = useUI();
  const [title, setTitle] = useState(doc.title);
  const [menuAt, setMenuAt] = useState<{ x: number; y: number } | null>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const kind = docKind(doc);
  const readOnly = !!file.lockedBy || !!file.loadError || file.content === null;

  useEffect(() => setTitle(doc.title), [doc.title]);

  const items: ContextMenuItem[] = [
    ...menu,
    {
      label: `Descargar archivo (${DOC_KINDS[kind].ext})`,
      onSelect: async () => {
        await file.save();
        downloadText(await getDocContent(doc.id), doc.filename, DOC_KINDS[kind].mime);
      },
    },
    'separator',
    {
      label: 'Mover a la papelera',
      danger: true,
      disabled: !!file.lockedBy,
      onSelect: async () => {
        const ok = await confirm({ title: 'Mover a la papelera', message: `¿Mover "${doc.title}" a la papelera? Podrás restaurarlo desde allí.`, confirmLabel: 'Mover a la papelera', variant: 'danger' });
        if (ok !== true) return;
        // What the trash keeps is the file: with the last changes in it
        if (!(await file.save()) && !file.loadError) {
          toast('No se pudieron guardar los últimos cambios', 'error');
          return;
        }
        await deleteDoc(doc.id);
        toast(`"${doc.title}" se movió a la papelera`, 'success');
      },
    },
  ];

  return (
    <>
      {file.lockedBy && (
        <div role="status" className="bg-bento-yellow-light border-b border-border p-3 flex items-center gap-2.5 text-bento-yellow text-xs font-semibold shrink-0 select-none">
          <ShieldWarning className="w-5 h-5 shrink-0" />
          Solo lectura: {file.lockedBy} está editando este archivo ahora mismo. Verás sus cambios a medida que se guarden.
        </div>
      )}
      <div className="bg-card border-b border-border px-3 sm:px-6 py-2.5 shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
        <div className="flex-1 min-w-0">
          <DocBreadcrumb folder={doc.folder} />
          <div className="flex items-center gap-1.5 pl-2">
            <DocKindIcon kind={kind} className="w-5 h-5" />
            <input
              type="text"
              aria-label="Título"
              value={title}
              disabled={readOnly}
              maxLength={120}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => {
                if (title.trim() && title.trim() !== doc.title) file.rename(title);
                else setTitle(doc.title);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
              }}
              data-tooltip={docPath(doc)}
              className="flex-1 min-w-0 bg-transparent border-0 text-base sm:text-lg font-bold text-foreground hover:bg-accent focus:bg-card px-1.5 py-0.5 rounded-xl focus:outline-none transition-colors focus:ring-1 focus:ring-ring font-heading disabled:opacity-60 disabled:hover:bg-transparent"
            />
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {!readOnly && (
            <div role="status" className="px-1 text-[11px] text-muted-foreground flex items-center gap-1.5 select-none whitespace-nowrap">
              {file.status === 'error' ? (
                <button onClick={() => file.save()} className="flex items-center gap-1.5 text-destructive font-semibold cursor-pointer">
                  <Warning className="w-3.5 h-3.5" /> No se guardó. Reintentar
                </button>
              ) : file.status === 'pending' ? (
                <><span className="w-3 h-3 border-b-2 border-muted-foreground rounded-full animate-spin" /> Guardando…</>
              ) : (
                <><CloudCheck className="w-3.5 h-3.5" /> Guardado</>
              )}
            </div>
          )}
          {children}
          {adapter && <Backlinks target={{ kind: 'doc', id: doc.id }} />}
          <button
            ref={menuButton}
            onClick={() => {
              const r = menuButton.current!.getBoundingClientRect();
              setMenuAt({ x: r.right - 200, y: r.bottom + 4 });
            }}
            aria-label="Más opciones"
            data-tooltip="Más opciones"
            className="p-2 bg-card border border-border text-muted-foreground hover:text-foreground rounded-xl hover:bg-accent transition-colors cursor-pointer"
          >
            <DotsThreeVertical className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      {menuAt && <ContextMenu x={menuAt.x} y={menuAt.y} items={items} onClose={() => setMenuAt(null)} />}
    </>
  );
}

/** Shown instead of the editor when the file can't be read, so it isn't saved over. */
export function DocFileError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center max-w-md space-y-3">
        <Warning className="w-10 h-10 mx-auto text-destructive" />
        <h2 className="text-sm font-bold text-foreground font-heading">No se pudo abrir el archivo</h2>
        <p className="text-xs text-muted-foreground leading-relaxed">{message} El archivo no se ha modificado.</p>
        {onRetry && <button onClick={onRetry} className="px-4 py-2 text-xs font-semibold rounded-xl bg-secondary hover:bg-accent border border-border cursor-pointer">Reintentar</button>}
      </div>
    </div>
  );
}
