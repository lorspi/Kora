/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** What a view shows: its filters, its order and its columns. */
import { ArrowDown, ArrowUp, Plus, X } from '@phosphor-icons/react';
import { filterLabel, filterOps, isListType, type Database, type DbFilter, type DbView, type FilterOp } from '../../lib/database';
import { useProjectStore } from '../../store';
import { fieldClass } from './ColumnMenu';
import { TypeIcon } from './cells';

interface PanelProps {
  db: Database;
  view: DbView;
  onChange: (view: DbView) => void;
}

const addClass = 'flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent cursor-pointer disabled:opacity-40';
const removeClass = 'p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-accent cursor-pointer shrink-0';

export const newFilter = (db: Database, columnId: string): DbFilter => ({ column: columnId, op: filterOps(db.columns.find((c) => c.id === columnId)!.type)[0], value: '' });

export function FilterPanel({ db, view, onChange }: PanelProps) {
  const users = useProjectStore((s) => s.users);
  const tasks = useProjectStore((s) => s.tasks);
  const docs = useProjectStore((s) => s.docs);
  const set = (i: number, f: DbFilter) => onChange({ ...view, filters: view.filters.map((x, j) => (j === i ? f : x)) });

  return (
    <div className="p-2.5 space-y-2 w-[min(520px,92vw)]">
      {view.filters.length > 1 && (
        <label className="flex items-center gap-2 text-muted-foreground">
          Mostrar las filas que cumplan
          <select value={view.match} aria-label="Cómo se combinan los filtros" onChange={(e) => onChange({ ...view, match: e.target.value as DbView['match'] })} className={fieldClass}>
            <option value="all">todos los filtros</option>
            <option value="any">alguno de los filtros</option>
          </select>
        </label>
      )}
      {view.filters.length === 0 && <p className="text-muted-foreground px-1 py-1">Esta vista muestra todas las filas.</p>}
      {view.filters.map((f, i) => {
        const col = db.columns.find((c) => c.id === f.column)!;
        const choices =
          col.type === 'select' || col.type === 'multiselect' ? (col.options ?? []).map((o) => [o.name, o.name])
            : col.type === 'person' ? users.map((u) => [u.id, u.name])
              : col.type === 'task' ? tasks.map((t) => [t.taskCode, `${t.taskCode} ${t.title}`])
                : col.type === 'doc' ? docs.map((d) => [d.id, d.title])
                  : null;
        const needsValue = f.op !== 'empty' && f.op !== 'notEmpty';
        return (
          <div key={i} className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
            <select aria-label="Columna del filtro" value={f.column} onChange={(e) => set(i, newFilter(db, e.target.value))} className={`${fieldClass} w-36`}>
              {db.columns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select aria-label="Condición" value={f.op} onChange={(e) => set(i, { ...f, op: e.target.value as FilterOp })} className={`${fieldClass} w-36`}>
              {filterOps(col.type).map((op) => <option key={op} value={op}>{filterLabel(op, col.type)}</option>)}
            </select>
            {needsValue && (choices ? (
              <select aria-label="Valor" value={f.value ?? ''} onChange={(e) => set(i, { ...f, value: e.target.value })} className={`${fieldClass} flex-1`}>
                <option value="">Elige…</option>
                {choices.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            ) : (
              <input aria-label="Valor" type={col.type === 'date' ? 'date' : 'text'} value={f.value ?? ''} placeholder="Valor" onChange={(e) => set(i, { ...f, value: e.target.value })} className={`${fieldClass} flex-1`} />
            ))}
            <button aria-label="Quitar filtro" onClick={() => onChange({ ...view, filters: view.filters.filter((_, j) => j !== i) })} className={`${removeClass} ${needsValue ? '' : 'ml-auto'}`}><X className="w-3.5 h-3.5" /></button>
          </div>
        );
      })}
      <button onClick={() => onChange({ ...view, filters: [...view.filters, newFilter(db, db.columns[0].id)] })} className={addClass}><Plus className="w-3.5 h-3.5" /> Agregar filtro</button>
    </div>
  );
}

export function SortPanel({ db, view, onChange }: PanelProps) {
  const free = db.columns.filter((c) => !view.sorts.some((s) => s.column === c.id));
  return (
    <div className="p-2.5 space-y-2 w-80 max-w-[92vw]">
      {view.sorts.length === 0 && <p className="text-muted-foreground px-1 py-1">Sin orden: las filas quedan donde las arrastres.</p>}
      {view.sorts.map((s, i) => (
        <div key={s.column} className="flex items-center gap-1.5">
          <select
            aria-label="Columna del orden"
            value={s.column}
            onChange={(e) => onChange({ ...view, sorts: view.sorts.map((x, j) => (j === i ? { ...x, column: e.target.value } : x)) })}
            className={`${fieldClass} flex-1`}
          >
            {db.columns.filter((c) => c.id === s.column || free.includes(c)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <button
            onClick={() => onChange({ ...view, sorts: view.sorts.map((x, j) => (j === i ? { ...x, desc: !x.desc } : x)) })}
            className={`${fieldClass} flex items-center gap-1 cursor-pointer whitespace-nowrap`}
          >
            {s.desc ? <ArrowDown className="w-3 h-3" /> : <ArrowUp className="w-3 h-3" />} {s.desc ? 'Descendente' : 'Ascendente'}
          </button>
          <button aria-label="Quitar orden" onClick={() => onChange({ ...view, sorts: view.sorts.filter((_, j) => j !== i) })} className={removeClass}><X className="w-3.5 h-3.5" /></button>
        </div>
      ))}
      <button disabled={!free.length} onClick={() => onChange({ ...view, sorts: [...view.sorts, { column: free[0].id }] })} className={addClass}><Plus className="w-3.5 h-3.5" /> Agregar orden</button>
    </div>
  );
}

export function LayoutPanel({ db, view, onChange }: PanelProps) {
  const visible = db.columns.length - view.hidden.length;
  return (
    <div className="p-2.5 w-64 space-y-2">
      <label className="flex items-center justify-between gap-2">
        Agrupar por
        <select aria-label="Agrupar por" value={view.groupBy ?? ''} onChange={(e) => onChange({ ...view, groupBy: e.target.value || undefined })} className={`${fieldClass} w-36`}>
          <option value="">Nada</option>
          {db.columns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <label className="flex items-center justify-between gap-2 cursor-pointer py-1">
        Mostrar el texto completo
        <input type="checkbox" checked={!!view.wrap} onChange={(e) => onChange({ ...view, wrap: e.target.checked || undefined })} />
      </label>
      <div className="border-t border-border pt-2 max-h-72 overflow-y-auto">
        <p className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground pb-1">Columnas visibles</p>
        {db.columns.map((c) => {
          const hidden = view.hidden.includes(c.id);
          return (
            <label key={c.id} className="flex items-center gap-2 py-1 cursor-pointer">
              <input
                type="checkbox"
                checked={!hidden}
                disabled={!hidden && visible <= 1}
                onChange={() => onChange({ ...view, hidden: hidden ? view.hidden.filter((h) => h !== c.id) : [...view.hidden, c.id] })}
              />
              <TypeIcon type={c.type} className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="truncate">{c.name}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

/** Value to group or filter by, for a new row to be born in the group or filter it is added to. */
export function valueForKey(key: string, type: Database['columns'][number]['type']) {
  if (type === 'checkbox') return true;
  if (type === 'number') return Number(key);
  return isListType(type) ? [key] : key;
}
