/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Editor of a cell, over it. Enter and Tab save and move on; Escape leaves it as it was. */
import React, { useMemo, useRef, useState } from 'react';
import { Check, MagnifyingGlass, Plus, X } from '@phosphor-icons/react';
import { useProjectStore } from '../../store';
import { asList, isListType, normalizeText, parseDate, type CellValue, type DbColumn, type DbContext } from '../../lib/database';
import { docKind } from '../../lib/docKinds';
import MentionTextarea from '../MentionTextarea';
import { Popover } from '../Popover';
import { DocKindIcon } from '../RefLabel';
import { UserAvatar } from '../UserAvatar';
import { OptionPill, optionOf } from './cells';

export type Move = 'down' | 'right' | 'left' | 'stay';

interface EditorProps {
  col: DbColumn;
  value: CellValue | undefined;
  /** Text typed on the cell to start editing: it replaces the value */
  initial?: string;
  anchor: HTMLElement;
  ctx: DbContext;
  /** The file being edited isn't offered in its own "Archivo" columns */
  docId: string;
  /** A text is converted to the type of the column by the grid. */
  onCommit: (value: { text: string } | { value: CellValue | undefined }, move: Move) => void;
  onCancel: () => void;
}

interface Choice {
  id: string;
  search: string;
  label: React.ReactNode;
}

const MAX_CHOICES = 60;

export function CellEditor(props: EditorProps) {
  const { col } = props;
  if (col.type === 'select' || isListType(col.type)) return <ListEditor {...props} />;
  return <TextEditor {...props} />;
}

function TextEditor({ col, value, initial, anchor, onCommit, onCancel }: EditorProps) {
  const users = useProjectStore((s) => s.users);
  const docs = useProjectStore((s) => s.docs);
  const isDate = col.type === 'date';
  const start = isDate ? String(value ?? '') : initial ?? (typeof value === 'number' ? String(value).replace('.', ',') : String(value ?? ''));
  const [text, setText] = useState(start);
  const done = useRef(false);

  const commit = (move: Move, next = text) => {
    if (done.current) return;
    done.current = true;
    // Untouched: the same value, so it isn't a change
    if (next === start && initial === undefined) onCommit({ value }, move);
    else if (isDate) onCommit({ value: parseDate(next) }, move);
    else onCommit({ text: next }, move);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      commit('down');
    } else if (e.key === 'Tab') {
      e.preventDefault();
      commit(e.shiftKey ? 'left' : 'right');
    }
  };
  const width = Math.max(anchor.offsetWidth, isDate ? 200 : col.type === 'text' ? 280 : 160);
  const field = 'w-full bg-transparent px-2.5 py-2 text-xs text-foreground focus:outline-none';

  return (
    <Popover anchor={anchor} cover label={`Editar ${col.name}`} onClose={(reason) => (reason === 'escape' ? onCancel() : commit('stay'))} className="ring-2 ring-bento-blue/60">
      <div style={{ width }}>
        {col.type === 'text' ? (
          <MentionTextarea
            autoFocus
            value={text}
            onValueChange={setText}
            users={users}
            docs={docs}
            rows={Math.min(8, Math.max(2, text.split('\n').length))}
            aria-label={col.name}
            onKeyDown={onKeyDown}
            onFocus={(e) => e.currentTarget.setSelectionRange(text.length, text.length)}
            className={`${field} resize-y min-h-9 block`}
          />
        ) : (
          <input
            autoFocus
            type={isDate ? 'date' : 'text'}
            inputMode={col.type === 'number' ? 'decimal' : undefined}
            value={text}
            aria-label={col.name}
            placeholder={col.type === 'url' ? 'https://…, correo o teléfono' : undefined}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            onFocus={(e) => initial === undefined && !isDate && e.currentTarget.select()}
            className={`${field} ${col.type === 'number' ? 'text-right tabular-nums' : ''}`}
          />
        )}
        {isDate && (
          <div className="flex justify-between border-t border-border p-1">
            <button
              onClick={() => {
                const d = new Date();
                commit('stay', `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`);
              }}
              className="px-2 py-1 rounded-lg hover:bg-accent font-semibold cursor-pointer"
            >
              Hoy
            </button>
            <button onClick={() => commit('stay', '')} className="px-2 py-1 rounded-lg hover:bg-accent text-muted-foreground cursor-pointer">Borrar</button>
          </div>
        )}
      </div>
    </Popover>
  );
}

/** Things a list column can hold, as choices. */
export function useChoices(col: DbColumn, docId: string): Choice[] {
  const users = useProjectStore((s) => s.users);
  const tasks = useProjectStore((s) => s.tasks);
  const docs = useProjectStore((s) => s.docs);
  return useMemo(() => {
    switch (col.type) {
      case 'person':
        return users.map((u) => ({
          id: u.id, search: `${u.name} ${u.username}`,
          label: <><UserAvatar user={u} className="w-5 h-5 text-[9px]" /><span className="truncate">{u.name}</span></>,
        }));
      case 'task':
        return [...tasks].sort((a, b) => (b.lastEditedAt ?? 0) - (a.lastEditedAt ?? 0)).map((t) => ({
          id: t.taskCode, search: `${t.taskCode} ${t.title}`,
          label: <><span className="font-mono text-[10px] text-muted-foreground shrink-0">{t.taskCode}</span><span className="truncate">{t.title}</span></>,
        }));
      case 'doc':
        return docs.filter((d) => d.id !== docId).map((d) => ({
          id: d.id, search: `${d.title} ${d.folder ?? ''}`,
          label: <><DocKindIcon kind={docKind(d)} /><span className="truncate">{d.title}</span>{d.folder && <span className="truncate text-[10px] text-muted-foreground">{d.folder}</span>}</>,
        }));
      default:
        return (col.options ?? []).map((o) => ({ id: o.name, search: o.name, label: <OptionPill option={o} /> }));
    }
  }, [col, users, tasks, docs, docId]);
}

function ListEditor({ col, value, initial, anchor, docId, onCommit, onCancel }: EditorProps) {
  const single = col.type === 'select';
  const creates = single || col.type === 'multiselect';
  const choices = useChoices(col, docId);
  const [draft, setDraft] = useState(() => asList(value));
  const [query, setQuery] = useState(initial ?? '');
  const [selected, setSelected] = useState(0);
  const done = useRef(false);

  const q = normalizeText(query);
  const found = useMemo(() => choices.filter((c) => !q || normalizeText(c.search).includes(q)).slice(0, MAX_CHOICES), [choices, q]);
  // A new option can't have commas: they separate the values when copying and exporting
  const newName = query.replace(/[,;\n]/g, ' ').trim();
  const canCreate = creates && !!newName && !choices.some((c) => normalizeText(c.id) === normalizeText(newName)) && !draft.some((d) => normalizeText(d) === normalizeText(newName));
  const count = found.length + (canCreate ? 1 : 0);

  const finish = (next: string[], move: Move) => {
    if (done.current) return;
    done.current = true;
    onCommit({ value: single ? next[0] : next }, move);
  };
  const choose = (id: string) => {
    if (single) {
      finish(draft[0] === id ? [] : [id], 'stay');
      return;
    }
    setDraft((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]));
    setQuery('');
    setSelected(0);
  };
  const pick = (i: number) => {
    if (i < found.length) choose(found[i].id);
    else if (canCreate) choose(newName);
  };
  const labelOf = (id: string) => (creates ? null : choices.find((c) => c.id === id)?.label ?? <span className="text-muted-foreground line-through">{id}</span>);

  return (
    <Popover anchor={anchor} cover label={`Editar ${col.name}`} onClose={(reason) => (reason === 'escape' && single ? onCancel() : finish(draft, 'stay'))} className="ring-2 ring-bento-blue/60">
      <div style={{ width: Math.max(anchor.offsetWidth, 260) }}>
        {draft.length > 0 && (
          <div className="flex flex-wrap gap-1 px-2 pt-2 max-h-28 overflow-y-auto">
            {draft.map((id) => {
              const remove = (
                <button aria-label={`Quitar ${id}`} onClick={() => (single ? finish([], 'stay') : setDraft((d) => d.filter((x) => x !== id)))} className="text-muted-foreground hover:text-foreground cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              );
              return creates ? (
                <OptionPill key={id} option={optionOf(col, id)}>{remove}</OptionPill>
              ) : (
                <span key={id} className="inline-flex items-center gap-1 max-w-full px-1.5 py-0.5 rounded-md bg-secondary border border-border">{labelOf(id)}{remove}</span>
              );
            })}
          </div>
        )}
        <div className="flex items-center gap-2 px-2.5 border-b border-border">
          <MagnifyingGlass className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
          <input
            autoFocus
            value={query}
            aria-label={`Buscar en ${col.name}`}
            placeholder={creates ? 'Busca o crea una opción' : 'Buscar'}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelected(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') setSelected((i) => Math.min(i + 1, count - 1));
              else if (e.key === 'ArrowUp') setSelected((i) => Math.max(i - 1, 0));
              else if (e.key === 'Enter') count ? pick(selected) : finish(draft, 'stay');
              else if (e.key === 'Tab') finish(draft, e.shiftKey ? 'left' : 'right');
              else if (e.key === 'Backspace' && !query && !single) setDraft((d) => d.slice(0, -1));
              else return;
              e.preventDefault();
            }}
            className="flex-1 min-w-0 bg-transparent py-2 text-xs focus:outline-none placeholder-muted-foreground"
          />
        </div>
        <div role="listbox" aria-multiselectable={!single} className="max-h-60 overflow-y-auto py-1">
          {found.map((c, i) => (
            <button
              key={c.id}
              role="option"
              aria-selected={draft.includes(c.id)}
              onMouseEnter={() => setSelected(i)}
              onClick={() => choose(c.id)}
              className={`w-full flex items-center gap-2 px-2.5 py-1.5 text-left cursor-pointer ${i === selected ? 'bg-accent' : ''}`}
            >
              <span className="flex-1 flex items-center gap-2 min-w-0">{c.label}</span>
              {draft.includes(c.id) && <Check className="w-3.5 h-3.5 text-bento-blue shrink-0" weight="bold" />}
            </button>
          ))}
          {canCreate && (
            <button
              role="option"
              aria-selected={false}
              onMouseEnter={() => setSelected(found.length)}
              onClick={() => choose(newName)}
              className={`w-full flex items-center gap-2 px-2.5 py-1.5 text-left cursor-pointer ${selected === found.length ? 'bg-accent' : ''}`}
            >
              <Plus className="w-3.5 h-3.5 text-bento-blue" /> Crear «<b className="truncate">{newName}</b>»
            </button>
          )}
          {count === 0 && <p className="px-3 py-3 text-center text-muted-foreground">{creates && !query ? 'Escribe para crear la primera opción' : 'Sin resultados'}</p>}
        </div>
      </div>
    </Popover>
  );
}
