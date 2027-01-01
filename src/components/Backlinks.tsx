/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { CaretRight, LinkSimple } from '@phosphor-icons/react';
import { findBacklinks, type RefTarget } from '../lib/backlinks';
import type { RefItem } from '../lib/refSearch';
import { openDocKeepingTask, openRefRoute } from '../lib/richText';
import { RefLabel } from './RefLabel';

/**
 * Where a file or a task is mentioned: a button with a menu in the header of a file, or a
 * section that unfolds (`inline`) in the panel of a task. It is looked up when opened.
 */
export function Backlinks({ target, inline = false }: { target: RefTarget; inline?: boolean }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<RefItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const key = target.kind === 'doc' ? target.id : target.code;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setItems(null);
    setFailed(false);
    findBacklinks(target).then(
      (found) => !cancelled && setItems(found),
      () => !cancelled && setFailed(true)
    );
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, key]);

  useEffect(() => {
    if (!open || inline) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open, inline]);

  const list = (
    <>
      {failed ? (
        <p className="px-3 py-2 text-xs text-muted-foreground">No se pudieron leer los archivos del proyecto.</p>
      ) : items === null ? (
        <p className="px-3 py-2 text-xs text-muted-foreground">Buscando menciones…</p>
      ) : items.length === 0 ? (
        <p className="px-3 py-2 text-xs text-muted-foreground">Nada enlaza aquí todavía. Escribe [[ en una tarea o un archivo para enlazarlo.</p>
      ) : (
        items.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              if (!inline) setOpen(false);
              // From a task, a file opens with the task still beside it
              if (target.kind === 'task' && item.kind !== 'task') openDocKeepingTask(item.target, target.code);
              else openRefRoute(item.href);
            }}
            className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-xs hover:bg-accent transition-colors cursor-pointer"
          >
            <RefLabel item={item} />
          </button>
        ))
      )}
    </>
  );

  if (inline) {
    return (
      <div className="bg-secondary rounded-xl border border-border overflow-hidden">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="w-full px-4 py-2.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
        >
          <LinkSimple className="w-3.5 h-3.5" />
          Mencionada en
          {items && <span className="font-mono text-[10px]">{items.length}</span>}
          <CaretRight className={`w-3 h-3 ml-auto transition-transform ${open ? 'rotate-90' : ''}`} />
        </button>
        {open && <div className="pb-2 border-t border-border pt-1 max-h-60 overflow-y-auto">{list}</div>}
      </div>
    );
  }
  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Mencionado en"
        data-tooltip={open ? undefined : 'Mencionado en'}
        className={`p-2 border border-border rounded-xl transition-colors cursor-pointer ${open ? 'bg-accent text-foreground' : 'bg-card text-muted-foreground hover:text-foreground hover:bg-accent'}`}
      >
        <LinkSimple className="w-3.5 h-3.5" />
      </button>
      {open && (
        <div className="absolute top-full left-0 sm:left-auto sm:right-0 mt-1 w-72 max-w-[80vw] max-h-80 overflow-y-auto bg-card border border-border rounded-xl shadow-card-hover py-1 z-50">
          <div className="px-3 py-1 text-[9px] uppercase font-bold tracking-wider text-muted-foreground">Mencionado en</div>
          {list}
        </div>
      )}
    </div>
  );
}
