/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Databases (/docs/**.tabla.json): typed columns, rows and saved views. Pure functions, without
 * React or the store.
 *
 * The file is meant to be read (and edited) by people and other tools: a column's id comes from
 * its first name ("proveedor"), select options are stored by name, and every row is on its own
 * line, so a change to a row changes one line of the file.
 *
 *   { "type": "kora-tabla", "version": 1,
 *     "columns": [ { "id": "nombre", "name": "Nombre", "type": "text" }, ... ],
 *     "views":   [ { "id": "...", "name": "Todo", "filters": [], "sorts": [], ... } ],
 *     "rows":    [ { "id": "...", "cells": { "nombre": "Papelera Sur", ... } }, ... ] }
 */

export type ColumnType = 'text' | 'number' | 'select' | 'multiselect' | 'date' | 'checkbox' | 'person' | 'url' | 'task' | 'doc';

export type NumberFormat = 'plain' | 'currency' | 'percent';
export type Calc = 'none' | 'count' | 'empty' | 'unique' | 'sum' | 'avg' | 'min' | 'max' | 'checked';

export interface SelectOption {
  name: string;
  color: string;
}

export interface DbColumn {
  id: string;
  name: string;
  type: ColumnType;
  width?: number;
  /** select and multiselect */
  options?: SelectOption[];
  /** number */
  format?: NumberFormat;
  currency?: string;
  /** Calculation shown under the column */
  calc?: Calc;
}

/**
 * text, url, select: string · number: number · checkbox: boolean · date: "2027-01-31" ·
 * multiselect, person (user ids), task (codes), doc (ids): string[]. Empty cells are left out.
 */
export type CellValue = string | number | boolean | string[];

export interface DbRow {
  id: string;
  cells: Record<string, CellValue>;
}

export type FilterOp = 'contains' | 'notContains' | 'is' | 'isNot' | 'gt' | 'lt' | 'empty' | 'notEmpty';

export interface DbFilter {
  column: string;
  op: FilterOp;
  value?: string;
}

export interface DbSort {
  column: string;
  desc?: boolean;
}

export interface DbView {
  id: string;
  name: string;
  /** Rows must match every filter, or any of them */
  match: 'all' | 'any';
  filters: DbFilter[];
  sorts: DbSort[];
  groupBy?: string;
  hidden: string[];
  /** Show the whole text of the cells, in as many lines as it takes */
  wrap?: boolean;
}

export interface Database {
  columns: DbColumn[];
  views: DbView[];
  rows: DbRow[];
}

/** What a cell needs from the project to be shown, compared or searched as text. */
export interface DbContext {
  users: { id: string; name: string; username: string }[];
  tasks: { id: string; taskCode: string; title: string }[];
  docs: { id: string; title: string }[];
}

export const COLUMN_TYPES: { type: ColumnType; label: string; description: string }[] = [
  { type: 'text', label: 'Texto', description: 'Texto libre, con @menciones y [[enlaces' },
  { type: 'number', label: 'Número', description: 'Cantidades, dinero o porcentajes' },
  { type: 'select', label: 'Selección', description: 'Una opción de una lista' },
  { type: 'multiselect', label: 'Selección múltiple', description: 'Varias opciones de una lista' },
  { type: 'date', label: 'Fecha', description: 'Un día del calendario' },
  { type: 'checkbox', label: 'Casilla', description: 'Sí o no' },
  { type: 'person', label: 'Persona', description: 'Miembros del proyecto' },
  { type: 'url', label: 'Enlace', description: 'Web, correo o teléfono' },
  { type: 'task', label: 'Tarea', description: 'Tareas del proyecto, con su estado' },
  { type: 'doc', label: 'Archivo', description: 'Documentos, pizarras o bases de datos' },
];

export const OPTION_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#64748b'];

const LIST_TYPES: ColumnType[] = ['multiselect', 'person', 'task', 'doc'];
export const isListType = (t: ColumnType) => LIST_TYPES.includes(t);

export const normalizeText = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

export const newId = () => crypto.randomUUID().slice(0, 8);

/** A readable, unique id for a new column. */
export function columnIdFor(name: string, columns: DbColumn[]): string {
  const base = normalizeText(name).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'columna';
  // Keys like "__proto__" can't come out of this, but "constructor" can
  const safe = base in {} ? `${base}_` : base;
  let id = safe;
  for (let i = 2; columns.some((c) => c.id === id); i++) id = `${safe}_${i}`;
  return id;
}

export function newView(name: string): DbView {
  return { id: newId(), name, match: 'all', filters: [], sorts: [], hidden: [] };
}

export function newDatabase(): Database {
  return {
    columns: [
      { id: 'nombre', name: 'Nombre', type: 'text', width: 240 },
      { id: 'categoria', name: 'Categoría', type: 'select', options: [] },
      { id: 'notas', name: 'Notas', type: 'text', width: 260 },
    ],
    views: [newView('Todo')],
    rows: [1, 2, 3].map(() => ({ id: newId(), cells: {} })),
  };
}

// ─── File ──────────────────────────────────────────────────────────────────────

export function serializeDatabase(db: Database): string {
  const lines = (items: unknown[]) => (items.length ? `[\n${items.map((i) => `    ${JSON.stringify(i)}`).join(',\n')}\n  ]` : '[]');
  return `{\n  "type": "kora-tabla",\n  "version": 1,\n  "columns": ${lines(db.columns)},\n  "views": ${lines(db.views)},\n  "rows": ${lines(db.rows)}\n}\n`;
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const arr = (v: unknown): any[] => (Array.isArray(v) ? v : []);

/**
 * Reads a database file. Tolerates what someone may have left out when editing it by hand, but
 * throws if it isn't a database, or a newer version, so it is never saved over.
 */
export function parseDatabase(text: string): Database {
  if (!text.trim()) throw new Error('El archivo está vacío.');
  const raw = JSON.parse(text);
  if (!raw || raw.type !== 'kora-tabla' || !Array.isArray(raw.columns) || !Array.isArray(raw.rows)) {
    throw new Error('El archivo no es una base de datos de Kora.');
  }
  if (Number(raw.version) > 1) throw new Error('La base de datos se creó con una versión más reciente de Kora.');

  const columns: DbColumn[] = [];
  for (const c of arr(raw.columns)) {
    if (!c || !str(c.id) || columns.some((o) => o.id === c.id)) continue;
    const type: ColumnType = COLUMN_TYPES.some((t) => t.type === c.type) ? c.type : 'text';
    columns.push({
      ...c,
      name: str(c.name) || c.id,
      type,
      ...(type === 'select' || type === 'multiselect'
        ? { options: arr(c.options).filter((o) => str(o?.name)).map((o) => ({ name: o.name, color: str(o.color) || OPTION_COLORS[7] })) }
        : {}),
    });
  }
  const known = (id: unknown) => columns.some((c) => c.id === id);
  const views: DbView[] = arr(raw.views).filter((v) => v && str(v.id)).map((v) => ({
    ...v,
    name: str(v.name) || 'Vista',
    match: v.match === 'any' ? 'any' : 'all',
    filters: arr(v.filters).filter((f) => known(f?.column)),
    sorts: arr(v.sorts).filter((s) => known(s?.column)),
    groupBy: known(v.groupBy) ? v.groupBy : undefined,
    hidden: arr(v.hidden).filter(known),
  }));
  const ids = new Set<string>();
  const rows: DbRow[] = arr(raw.rows).filter((r) => r && typeof r === 'object').map((r) => {
    let id = str(r.id);
    if (!id || ids.has(id) || id.includes('|')) id = newId();
    ids.add(id);
    return { ...r, id, cells: r.cells && typeof r.cells === 'object' ? r.cells : {} };
  });
  return { columns, views: views.length ? views : [newView('Todo')], rows };
}

// ─── Values ────────────────────────────────────────────────────────────────────

export function isEmpty(v: CellValue | undefined | null): boolean {
  return v === undefined || v === null || v === '' || v === false || (Array.isArray(v) && v.length === 0);
}

export const asList = (v: CellValue | undefined): string[] => (Array.isArray(v) ? v.map(String) : isEmpty(v) ? [] : [String(v)]);

export function formatNumber(n: number, col: Pick<DbColumn, 'format' | 'currency'>): string {
  if (col.format === 'currency') {
    try {
      return new Intl.NumberFormat('es', { style: 'currency', currency: col.currency || 'USD', maximumFractionDigits: 2, minimumFractionDigits: Number.isInteger(n) ? 0 : 2, useGrouping: 'always' as any }).format(n);
    } catch {
      return `${n} ${col.currency}`;
    }
  }
  const text = new Intl.NumberFormat('es', { maximumFractionDigits: 6, useGrouping: 'always' as any }).format(n);
  return col.format === 'percent' ? `${text} %` : text;
}

/**
 * A number typed or pasted by a person: "1.234,50", "1,234.50", "$ 90" or "15 %". With a single
 * separator, three digits after it mean thousands only when it is a dot ("1.500" is 1500).
 */
export function parseNumber(text: string): number | undefined {
  let t = text.replace(/[^\d.,+\-eE]/g, '').replace(/[eE](?![+-]?\d)/g, '');
  if (!/\d/.test(t)) return undefined;
  const comma = t.lastIndexOf(',');
  const dot = t.lastIndexOf('.');
  if (comma >= 0 && dot >= 0) t = comma > dot ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  else if (comma >= 0) t = t.indexOf(',') !== comma ? t.replace(/,/g, '') : t.replace(',', '.');
  else if (dot >= 0 && (t.indexOf('.') !== dot || /^[+-]?[1-9]\d{0,2}\.\d{3}$/.test(t))) t = t.replace(/\./g, '');
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

const pad = (n: number | string) => String(n).padStart(2, '0');

/** "2027-01-31" from that, "31/01/2027" or "31-1-27" (day first). */
export function parseDate(text: string): string | undefined {
  const t = text.trim();
  let y: number, m: number, d: number;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t);
  const local = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(t);
  if (iso) [y, m, d] = [+iso[1], +iso[2], +iso[3]];
  else if (local) [d, m, y] = [+local[1], +local[2], +local[3] < 100 ? 2000 + +local[3] : +local[3]];
  else return undefined;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return undefined;
  return `${String(y).padStart(4, '0')}-${pad(m)}-${pad(d)}`;
}

export function formatDate(value: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return value;
  return new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** A cell as plain text: what is copied, exported, searched and sorted. */
export function cellText(v: CellValue | undefined, col: DbColumn, ctx: DbContext): string {
  if (isEmpty(v)) return '';
  switch (col.type) {
    case 'checkbox': return v === true ? 'Sí' : '';
    case 'person': return asList(v).map((id) => ctx.users.find((u) => u.id === id)?.name ?? id).join(', ');
    case 'doc': return asList(v).map((id) => ctx.docs.find((d) => d.id === id)?.title ?? id).join(', ');
    default: return Array.isArray(v) ? v.join(', ') : String(v);
  }
}

/** Text to look for when searching: tasks are found by title too. */
export function searchText(v: CellValue | undefined, col: DbColumn, ctx: DbContext): string {
  if (col.type === 'task') return asList(v).map((c) => `${c} ${ctx.tasks.find((t) => t.taskCode === c)?.title ?? ''}`).join(', ');
  return cellText(v, col, ctx);
}

const splitList = (text: string) => text.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);

/**
 * The value of a text typed, pasted or imported into a column. Names that aren't in a select's
 * options are added to `col.options` of the returned column.
 */
export function valueFromText(text: string, col: DbColumn, ctx: DbContext): { value: CellValue | undefined; column: DbColumn } {
  const t = text.trim();
  const same = (value: CellValue | undefined) => ({ value: isEmpty(value) ? undefined : value, column: col });
  if (!t) return same(undefined);
  const find = <T,>(items: T[], name: string, keys: (i: T) => string[]) => items.find((i) => keys(i).some((k) => normalizeText(k) === normalizeText(name)));
  switch (col.type) {
    case 'number': return same(parseNumber(t));
    case 'date': return same(parseDate(t));
    case 'checkbox': return same(/^(s[ií]|true|verdadero|x|1|yes|✓|✔|☑)$/i.test(t));
    case 'person':
      return same(splitList(t).flatMap((n) => find(ctx.users, n.replace(/^@/, ''), (u) => [u.name, u.username, u.id])?.id ?? []));
    case 'task':
      return same(splitList(t).flatMap((n) => find(ctx.tasks, n, (k) => [k.taskCode, k.title, k.id])?.taskCode ?? []));
    case 'doc':
      return same(splitList(t).flatMap((n) => find(ctx.docs, n, (d) => [d.title, d.id])?.id ?? []));
    case 'select':
    case 'multiselect': {
      let column = col;
      const names = (col.type === 'select' ? [t] : splitList(t)).map((name) => {
        const option = find(column.options ?? [], name, (o) => [o.name]);
        if (option) return option.name;
        column = addOption(column, name);
        return name;
      });
      return { value: col.type === 'select' ? names[0] : Array.from(new Set(names)), column };
    }
    default: return same(text);
  }
}

export function addOption(col: DbColumn, name: string): DbColumn {
  const options = col.options ?? [];
  if (options.some((o) => o.name === name)) return col;
  return { ...col, options: [...options, { name, color: OPTION_COLORS[options.length % OPTION_COLORS.length] }] };
}

// ─── Changes (each returns a new database) ─────────────────────────────────────

export function setCell(db: Database, rowId: string, colId: string, value: CellValue | undefined): Database {
  return {
    ...db,
    rows: db.rows.map((r) => {
      if (r.id !== rowId) return r;
      const cells = { ...r.cells };
      if (isEmpty(value)) delete cells[colId];
      else cells[colId] = value!;
      return { ...r, cells };
    }),
  };
}

export const replaceColumn = (db: Database, col: DbColumn): Database => ({ ...db, columns: db.columns.map((c) => (c.id === col.id ? col : c)) });
export const replaceView = (db: Database, view: DbView): Database => ({ ...db, views: db.views.map((v) => (v.id === view.id ? view : v)) });

/** Change a column's type, converting its values through their text. */
export function changeColumnType(db: Database, colId: string, type: ColumnType, ctx: DbContext): Database {
  const old = db.columns.find((c) => c.id === colId);
  if (!old || old.type === type) return db;
  let column: DbColumn = { id: old.id, name: old.name, type, ...(old.width ? { width: old.width } : {}) };
  if (type === 'select' || type === 'multiselect') column.options = old.options ?? [];
  const rows = db.rows.map((r) => {
    if (isEmpty(r.cells[colId])) return r;
    const res = valueFromText(cellText(r.cells[colId], old, ctx), column, ctx);
    column = res.column;
    const cells = { ...r.cells };
    if (res.value === undefined) delete cells[colId];
    else cells[colId] = res.value;
    return { ...r, cells };
  });
  // Filters may not make sense for the new type
  const views = db.views.map((v) => ({ ...v, filters: v.filters.filter((f) => f.column !== colId) }));
  return { columns: db.columns.map((c) => (c.id === colId ? column : c)), rows, views };
}

/** How many values a change of type would lose. */
export function lostByTypeChange(db: Database, colId: string, type: ColumnType, ctx: DbContext): number {
  const next = changeColumnType(db, colId, type, ctx);
  return db.rows.filter((r, i) => !isEmpty(r.cells[colId]) && isEmpty(next.rows[i].cells[colId])).length;
}

export function deleteColumn(db: Database, colId: string): Database {
  return {
    columns: db.columns.filter((c) => c.id !== colId),
    rows: db.rows.map((r) => {
      if (!(colId in r.cells)) return r;
      const { [colId]: _gone, ...cells } = r.cells;
      return { ...r, cells };
    }),
    views: db.views.map((v) => ({
      ...v,
      filters: v.filters.filter((f) => f.column !== colId),
      sorts: v.sorts.filter((s) => s.column !== colId),
      hidden: v.hidden.filter((h) => h !== colId),
      groupBy: v.groupBy === colId ? undefined : v.groupBy,
    })),
  };
}

/** Rename (or delete, without `to`) an option of a select, in its cells and filters too. */
export function renameOption(db: Database, colId: string, from: string, to?: string): Database {
  const swap = (v: CellValue | undefined) => {
    if (Array.isArray(v)) return Array.from(new Set(v.flatMap((n) => (n === from ? (to ? [to] : []) : [n]))));
    return v === from ? to : v;
  };
  return {
    columns: db.columns.map((c) => {
      if (c.id !== colId) return c;
      const options = (c.options ?? []).flatMap((o) => (o.name === from ? (to ? [{ ...o, name: to }] : []) : [o]));
      return { ...c, options: options.filter((o, i) => options.findIndex((p) => p.name === o.name) === i) };
    }),
    rows: db.rows.map((r) => {
      const value = swap(r.cells[colId]);
      if (value === r.cells[colId]) return r;
      const cells = { ...r.cells };
      if (isEmpty(value)) delete cells[colId];
      else cells[colId] = value!;
      return { ...r, cells };
    }),
    views: db.views.map((v) => ({
      ...v,
      filters: v.filters.flatMap((f) => (f.column === colId && f.value === from ? (to ? [{ ...f, value: to }] : []) : [f])),
    })),
  };
}

// ─── Views ─────────────────────────────────────────────────────────────────────

export const FILTER_LABELS: Record<FilterOp, string> = {
  contains: 'contiene',
  notContains: 'no contiene',
  is: 'es',
  isNot: 'no es',
  gt: 'mayor que',
  lt: 'menor que',
  empty: 'está vacío',
  notEmpty: 'no está vacío',
};

export function filterOps(type: ColumnType): FilterOp[] {
  switch (type) {
    case 'number':
    case 'date': return ['is', 'isNot', 'gt', 'lt', 'empty', 'notEmpty'];
    case 'checkbox': return ['notEmpty', 'empty'];
    case 'select':
    case 'multiselect':
    case 'person':
    case 'task':
    case 'doc': return ['is', 'isNot', 'empty', 'notEmpty'];
    default: return ['contains', 'notContains', 'is', 'isNot', 'empty', 'notEmpty'];
  }
}

export function filterLabel(op: FilterOp, type: ColumnType): string {
  if (type === 'checkbox') return op === 'empty' ? 'no está marcada' : 'está marcada';
  if (type === 'date' && op === 'gt') return 'después del';
  if (type === 'date' && op === 'lt') return 'antes del';
  if (isListType(type) && op === 'is') return 'incluye';
  if (isListType(type) && op === 'isNot') return 'no incluye';
  return FILTER_LABELS[op];
}

/** A filter still without a value doesn't filter. */
export const filterReady = (f: DbFilter) => f.op === 'empty' || f.op === 'notEmpty' || !!f.value?.trim();

function matches(row: DbRow, f: DbFilter, col: DbColumn, ctx: DbContext): boolean {
  const v = row.cells[col.id];
  if (f.op === 'empty') return isEmpty(v);
  if (f.op === 'notEmpty') return !isEmpty(v);
  const wanted = f.value ?? '';
  if (col.type === 'number') {
    const n = parseNumber(wanted);
    if (n === undefined) return true;
    if (f.op === 'isNot') return v !== n;
    if (typeof v !== 'number') return false;
    return f.op === 'gt' ? v > n : f.op === 'lt' ? v < n : v === n;
  }
  if (col.type === 'date') {
    if (f.op === 'isNot') return v !== wanted;
    if (isEmpty(v)) return false;
    return f.op === 'gt' ? String(v) > wanted : f.op === 'lt' ? String(v) < wanted : v === wanted;
  }
  if (isListType(col.type)) return asList(v).includes(wanted) === (f.op === 'is');
  const text = normalizeText(cellText(v, col, ctx));
  const q = normalizeText(wanted);
  switch (f.op) {
    case 'contains': return text.includes(q);
    case 'notContains': return !text.includes(q);
    case 'isNot': return text !== q;
    default: return text === q;
  }
}

const collator = new Intl.Collator('es', { sensitivity: 'base', numeric: true });

function compare(a: DbRow, b: DbRow, col: DbColumn, ctx: DbContext, desc: boolean): number {
  const va = a.cells[col.id];
  const vb = b.cells[col.id];
  // Empty cells go last either way (an unticked box is a value)
  if (col.type !== 'checkbox' && (isEmpty(va) || isEmpty(vb))) return Number(isEmpty(va)) - Number(isEmpty(vb));
  let order: number;
  if (col.type === 'number') order = Number(va) - Number(vb);
  else if (col.type === 'checkbox') order = Number(!!va) - Number(!!vb);
  else if (col.type === 'select') {
    const index = (v: CellValue | undefined) => (col.options ?? []).findIndex((o) => o.name === v);
    order = index(va) - index(vb);
  } else order = collator.compare(cellText(va, col, ctx), cellText(vb, col, ctx));
  return desc ? -order : order;
}

/** The rows a view shows, in order. `query` searches every column. */
export function viewRows(db: Database, view: DbView, ctx: DbContext, query = ''): DbRow[] {
  const byId = new Map(db.columns.map((c) => [c.id, c]));
  const filters = view.filters.filter((f) => byId.has(f.column) && filterReady(f));
  const q = normalizeText(query);
  let rows = db.rows;
  if (filters.length) {
    const test = (r: DbRow) => (f: DbFilter) => matches(r, f, byId.get(f.column)!, ctx);
    rows = rows.filter((r) => (view.match === 'any' ? filters.some(test(r)) : filters.every(test(r))));
  }
  if (q) rows = rows.filter((r) => db.columns.some((c) => normalizeText(searchText(r.cells[c.id], c, ctx)).includes(q)));
  const sorts = view.sorts.filter((s) => byId.has(s.column));
  if (sorts.length) {
    rows = [...rows].sort((a, b) => {
      for (const s of sorts) {
        const order = compare(a, b, byId.get(s.column)!, ctx, !!s.desc);
        if (order) return order;
      }
      return 0;
    });
  }
  return rows;
}

export interface RowGroup {
  /** Value shared by the rows (null: empty) */
  key: string | null;
  rows: DbRow[];
}

/** Rows split by the values of a column. A row with several values is in each of their groups. */
export function groupRows(rows: DbRow[], col: DbColumn, ctx: DbContext): RowGroup[] {
  const groups = new Map<string | null, DbRow[]>();
  if (col.type === 'select' || col.type === 'multiselect') (col.options ?? []).forEach((o) => groups.set(o.name, []));
  for (const r of rows) {
    const v = r.cells[col.id];
    const keys: (string | null)[] = col.type === 'checkbox' ? [v ? 'true' : null] : isEmpty(v) ? [null] : asList(v);
    for (const k of keys) groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  const out = Array.from(groups, ([key, list]) => ({ key, rows: list })).filter((g) => g.rows.length > 0);
  const ordered = col.type !== 'select' && col.type !== 'multiselect';
  const text = (k: string) => (col.type === 'number' ? k : cellText(isListType(col.type) ? [k] : k, col, ctx));
  return out.sort((a, b) => {
    if (a.key === null || b.key === null) return Number(a.key === null) - Number(b.key === null);
    if (!ordered) return 0;
    return col.type === 'number' ? Number(a.key) - Number(b.key) : collator.compare(text(a.key), text(b.key));
  });
}

export const CALC_LABELS: Record<Calc, string> = {
  none: 'Ninguno', count: 'Con valor', empty: 'Vacías', unique: 'Valores únicos', sum: 'Suma', avg: 'Promedio', min: 'Mínimo', max: 'Máximo', checked: 'Marcadas',
};

export function calcsFor(type: ColumnType): Calc[] {
  if (type === 'number') return ['none', 'sum', 'avg', 'min', 'max', 'count', 'empty'];
  if (type === 'date') return ['none', 'min', 'max', 'count', 'empty'];
  if (type === 'checkbox') return ['none', 'checked'];
  return ['none', 'count', 'empty', 'unique'];
}

export function calculate(rows: DbRow[], col: DbColumn): string {
  const values = rows.map((r) => r.cells[col.id]).filter((v) => !isEmpty(v)) as CellValue[];
  const numbers = values.filter((v): v is number => typeof v === 'number');
  // Adds of decimals like 0.1 + 0.2 without their binary noise
  const round = (n: number) => Number(n.toPrecision(14));
  switch (col.calc) {
    case 'count': return String(values.length);
    case 'empty': return String(rows.length - values.length);
    case 'unique': return String(new Set(values.flatMap((v) => asList(v))).size);
    case 'checked': return `${values.length} de ${rows.length}`;
    case 'sum': return formatNumber(round(numbers.reduce((a, b) => a + b, 0)), col);
    case 'avg': return numbers.length ? formatNumber(Number((numbers.reduce((a, b) => a + b, 0) / numbers.length).toFixed(2)), col) : '–';
    case 'min':
    case 'max': {
      const sorted = col.type === 'date' ? (values as string[]).slice().sort() : numbers.slice().sort((a, b) => a - b);
      const v = col.calc === 'min' ? sorted[0] : sorted[sorted.length - 1];
      return v === undefined ? '–' : typeof v === 'number' ? formatNumber(v, col) : formatDate(v);
    }
    default: return '';
  }
}

// ─── CSV and clipboard ─────────────────────────────────────────────────────────

/** Rows of a CSV or of cells copied from a spreadsheet (tabs). */
export function parseDelimited(text: string, delimiter?: string): string[][] {
  const src = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const firstLine = src.slice(0, src.indexOf('\n') < 0 ? undefined : src.indexOf('\n'));
  const count = (d: string) => firstLine.split(d).length;
  const sep = delimiter ?? ['\t', ';', ','].reduce((best, d) => (count(d) > count(best) ? d : best), ',');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (src[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

const quote = (s: string, sep: string) => (s.includes(sep) || /["\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
export const toDelimited = (rows: string[][], sep: string) => rows.map((r) => r.map((c) => quote(c, sep)).join(sep)).join('\n');

export function databaseToCsv(db: Database, rows: DbRow[], columns: DbColumn[], ctx: DbContext): string {
  // Spreadsheets run text starting with these as a formula: a quote keeps it as text
  const safe = (s: string, col: DbColumn) => (col.type !== 'number' && /^[=+\-@\t]/.test(s) ? `'${s}` : s);
  // "1.234" would be read back as a thousand and something (see parseNumber)
  const exact = (s: string) => (/^-?[1-9]\d{0,2}\.\d{3}$/.test(s) ? `${s}0` : s);
  const data = rows.map((r) =>
    columns.map((c) => {
      const s = cellText(r.cells[c.id], c, ctx);
      return c.type === 'number' ? exact(s) : safe(s, c);
    })
  );
  return `\uFEFF${toDelimited([columns.map((c) => c.name), ...data], ',')}\n`;
}

/** A new database from a CSV: the first row names the columns, whose types are guessed. */
export function databaseFromCsv(text: string, ctx: DbContext): Database {
  const [header = [], ...lines] = parseDelimited(text).filter((r) => r.some((c) => c.trim()));
  if (!header.length) throw new Error('El archivo CSV está vacío.');
  const width = Math.max(header.length, ...lines.map((l) => l.length));
  const columns: DbColumn[] = [];
  for (let i = 0; i < width; i++) {
    const values = lines.map((l) => (l[i] ?? '').trim()).filter(Boolean);
    const every = (test: (v: string) => boolean) => values.length > 0 && values.every(test);
    // Codes like "007" or phone numbers stay as text
    const numeric = (v: string) => /^[+-]?[\d.,]+$/.test(v) && !/^0\d/.test(v) && v.replace(/\D/g, '').length < 15 && parseNumber(v) !== undefined;
    const distinct = new Set(values);
    const type: ColumnType = every((v) => parseDate(v) !== undefined) ? 'date'
      : every(numeric) ? 'number'
        : every((v) => /^(https?:\/\/|www\.)\S+$|^\S+@\S+\.\S+$/i.test(v)) ? 'url'
          : every((v) => /^(s[ií]|no|true|false)$/i.test(v)) ? 'checkbox'
            : i > 0 && values.length >= 4 && distinct.size <= Math.min(12, values.length / 2) && every((v) => v.length <= 40) ? 'select'
              : 'text';
    const name = (header[i] ?? '').trim() || `Columna ${i + 1}`;
    columns.push({ id: columnIdFor(name, columns), name, type, ...(type === 'select' ? { options: [] } : {}) });
  }
  const rows = lines.map((l) => {
    const cells: Record<string, CellValue> = {};
    columns.forEach((col, i) => {
      const res = valueFromText(l[i] ?? '', col, ctx);
      columns[i] = res.column;
      if (res.value !== undefined) cells[col.id] = res.value;
    });
    return { id: newId(), cells };
  });
  return { columns, views: [newView('Todo')], rows };
}

/** Adds the rows of a CSV: each column goes to the one with its name, or to a new one. */
export function appendCsv(db: Database, text: string, ctx: DbContext): { db: Database; added: number } {
  const csv = databaseFromCsv(text, ctx);
  const columns = [...db.columns];
  const target = csv.columns.map((c) => {
    const at = columns.findIndex((o) => normalizeText(o.name) === normalizeText(c.name));
    if (at >= 0) return at;
    columns.push({ ...c, id: columnIdFor(c.name, columns) });
    return columns.length - 1;
  });
  const rows = csv.rows.map((r) => {
    const cells: Record<string, CellValue> = {};
    csv.columns.forEach((from, i) => {
      const v = r.cells[from.id];
      if (isEmpty(v)) return;
      const to = columns[target[i]];
      const res = from.type === to.type && from.type !== 'select' ? { value: v, column: to } : valueFromText(cellText(v, from, ctx), to, ctx);
      columns[target[i]] = res.column;
      if (res.value !== undefined) cells[to.id] = res.value;
    });
    return { id: r.id, cells };
  });
  return { db: { ...db, columns, rows: [...db.rows, ...rows] }, added: rows.length };
}
