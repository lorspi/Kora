/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { MagnifyingGlass } from '@phosphor-icons/react';
import { useProjectStore } from '../store';
import { refSuggestions, type RefItem } from '../lib/refSearch';
import { RefLabel } from './RefLabel';

/** Dialog to choose a task or a file to link. */
export function RefPicker({ title, exclude, onPick, onClose }: { title: string; exclude?: string; onPick: (item: RefItem) => void; onClose: () => void }) {
  const docs = useProjectStore((s) => s.docs);
  const tasks = useProjectStore((s) => s.tasks);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const items = useMemo(() => refSuggestions(query, docs.filter((d) => d.id !== exclude), tasks, 12), [query, docs, tasks, exclude]);

  return createPortal(
    <div className="fixed inset-0 z-[9998] flex items-start justify-center pt-[15vh] px-4 bg-foreground/20 backdrop-blur-[2px] animate-fade-in" onMouseDown={onClose}>
      <div role="dialog" aria-label={title} className="w-full max-w-md bg-card border border-border rounded-2xl shadow-card-hover overflow-hidden" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 px-4 border-b border-border">
          <MagnifyingGlass className="w-4 h-4 text-muted-foreground shrink-0" />
          <input
            autoFocus
            value={query}
            placeholder={title}
            aria-label={title}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelected(0);
            }}
            onKeyDown={(e) => {
              e.stopPropagation();
              e.nativeEvent.stopPropagation();
              if (e.key === 'ArrowDown') setSelected((i) => Math.min(i + 1, items.length - 1));
              else if (e.key === 'ArrowUp') setSelected((i) => Math.max(i - 1, 0));
              else if (e.key === 'Enter') items[selected] && onPick(items[selected]);
              else if (e.key === 'Escape') onClose();
              else return;
              e.preventDefault();
            }}
            className="flex-1 bg-transparent py-3 text-sm text-foreground placeholder-muted-foreground focus:outline-none"
          />
        </div>
        <div role="listbox" className="max-h-80 overflow-y-auto py-1">
          {items.map((item, i) => (
            <button
              key={item.key}
              role="option"
              aria-selected={i === selected}
              onMouseEnter={() => setSelected(i)}
              onClick={() => onPick(item)}
              className={`w-full flex items-center gap-2 px-4 py-2 text-left text-xs cursor-pointer ${i === selected ? 'bg-accent' : ''}`}
            >
              <RefLabel item={item} />
            </button>
          ))}
          {items.length === 0 && <p className="px-4 py-6 text-center text-xs text-muted-foreground">No hay tareas ni archivos con ese nombre.</p>}
        </div>
      </div>
    </div>,
    document.body
  );
}
