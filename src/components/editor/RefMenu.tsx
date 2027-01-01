/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** "[[" in a document: links a task, document, board or database. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Editor } from '@tiptap/core';
import { useProjectStore } from '../../store';
import { refSuggestions, type RefItem } from '../../lib/refSearch';
import { RefLabel } from '../RefLabel';

const MAX_HEIGHT = 300;
const GAP = 4;

export function RefMenu({ editor }: { editor: Editor }) {
  const docs = useProjectStore((s) => s.docs);
  const tasks = useProjectStore((s) => s.tasks);
  const openId = useProjectStore((s) => s.selectedDocId);
  const [trigger, setTrigger] = useState<{ query: string; top?: number; bottom?: number; left: number } | null>(null);
  const [selected, setSelected] = useState(0);
  /** Start of a "[[" closed with Escape: it doesn't open again. */
  const dismissed = useRef<number | null>(null);

  const items = useMemo(() => (trigger ? refSuggestions(trigger.query, docs.filter((d) => d.id !== openId), tasks) : []), [trigger, docs, tasks, openId]);

  useEffect(() => {
    const update = () => {
      const { $from, empty } = editor.state.selection;
      const before = $from.parent.textBetween(0, $from.parentOffset, undefined, '\uFFFC');
      const match = empty && editor.isFocused && !$from.parent.type.spec.code ? /\[\[([^\]\n]{0,60})$/.exec(before) : null;
      const start = match ? $from.pos - match[0].length : null;
      if (!match || start === dismissed.current) {
        if (!match) dismissed.current = null;
        setTrigger(null);
        return;
      }
      const at = editor.view.coordsAtPos($from.pos);
      const below = window.innerHeight - at.bottom;
      const left = Math.min(at.left, window.innerWidth - 330);
      setSelected(0);
      setTrigger({ query: match[1], left, ...(below < MAX_HEIGHT + GAP && at.top > below ? { bottom: window.innerHeight - at.top + GAP } : { top: at.bottom + GAP }) });
    };
    const close = () => setTrigger(null);
    editor.on('selectionUpdate', update);
    editor.on('update', update);
    editor.on('blur', close);
    return () => {
      editor.off('selectionUpdate', update);
      editor.off('update', update);
      editor.off('blur', close);
    };
  }, [editor]);

  const query = trigger?.query ?? '';
  const pick = useCallback(
    (item: RefItem) => {
      const { pos } = editor.state.selection.$from;
      editor
        .chain()
        .focus()
        .insertContentAt({ from: pos - query.length - 2, to: pos }, [
          { type: 'text', text: item.title, marks: [{ type: 'link', attrs: { href: item.href } }] },
          { type: 'text', text: ' ' },
        ])
        .run();
      setTrigger(null);
    },
    [editor, query]
  );

  const open = !!trigger && items.length > 0;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') setSelected((i) => (i + 1) % items.length);
      else if (e.key === 'ArrowUp') setSelected((i) => (i - 1 + items.length) % items.length);
      else if (e.key === 'Enter' || e.key === 'Tab') pick(items[Math.min(selected, items.length - 1)]);
      else if (e.key === 'Escape') {
        dismissed.current = editor.state.selection.$from.pos - query.length - 2;
        setTrigger(null);
      } else return;
      e.preventDefault();
      e.stopPropagation();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [open, items, selected, pick, editor, query]);

  if (!open) return null;
  return (
    <div
      role="listbox"
      aria-label="Enlazar tarea o archivo"
      className="fixed z-[9999] w-80 max-h-[300px] overflow-y-auto bg-card border border-border rounded-xl shadow-card-hover py-1.5 animate-fade-in"
      style={{ top: trigger!.top, bottom: trigger!.bottom, left: trigger!.left }}
    >
      <p className="px-3 py-1 text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Enlazar tarea o archivo</p>
      {items.map((item, i) => (
        <button
          key={item.key}
          role="option"
          aria-selected={i === selected}
          onMouseDown={(e) => {
            e.preventDefault();
            pick(item);
          }}
          onMouseEnter={() => setSelected(i)}
          className={`w-full flex items-center gap-2 px-3 py-1.5 text-left text-xs cursor-pointer ${i === selected ? 'bg-accent' : ''}`}
        >
          <RefLabel item={item} />
        </button>
      ))}
    </div>
  );
}
