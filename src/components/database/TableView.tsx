/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * A database: a grid that is edited like a spreadsheet (arrows, typing on a cell, copying and
 * pasting ranges, undo) over typed columns and saved views. The model is lib/database.
 */
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowsDownUp, ArrowsOutSimple, ArrowUUpLeft, ArrowUUpRight, CaretDown, DotsSixVertical, Funnel, MagnifyingGlass, Plus, SlidersHorizontal, X,
} from '@phosphor-icons/react';
import { useUI } from '../../lib/ui';
import type { DocMetadata } from '../../types';
import { useDocFile } from '../../hooks/useDocFile';
import {
  appendCsv, CALC_LABELS, calcsFor, calculate, cellText, changeColumnType, columnIdFor, databaseToCsv, deleteColumn, filterReady, formatDate, formatNumber,
  groupRows, isEmpty, isListType, lostByTypeChange, newId, newView, parseDatabase, parseDelimited, renameOption, replaceColumn, replaceView, serializeDatabase,
  setCell, toDelimited, valueFromText, viewRows,
  type CellValue, type Database, type DbColumn, type DbRow, type DbView,
} from '../../lib/database';
import { ContextMenu, type ContextMenuItem } from '../ContextMenu';
import { DocFileError, DocFileHeader, downloadText } from '../DocFileHeader';
import { Popover } from '../Popover';
import { CellEditor, type Move } from './CellEditor';
import { CellContent, DocChip, OptionPill, optionOf, PersonLabel, TypeIcon, useDbContext } from './cells';
import { ColumnMenu, type ColumnActions } from './ColumnMenu';
import { RowPanel } from './RowPanel';
import { FilterPanel, LayoutPanel, newFilter, SortPanel, valueForKey } from './ViewPanels';
import { TaskChip } from '../../lib/richText';

const GUTTER = 56;
const DEFAULT_WIDTH = 180;
const MIN_WIDTH = 70;
const HISTORY = 100;
/** Rows drawn at once; more are added when the end comes into view. */
const PAGE = 150;

/** View each database was left in, while Kora is open. */
const lastView = new Map<string, string>();

/** A line of the grid. The same row can be in several groups, so it isn't just its id. */
interface Line {
  key: string;
  row: DbRow;
  group: string | null | undefined;
}

interface Cell {
  key: string;
  col: string;
}

interface Selection {
  anchor: Cell;
  focus: Cell;
}

/** Copied inside Kora: pasting it keeps the exact values, which their text may not. */
let clipboard: { text: string; types: string[]; cells: (CellValue | undefined)[][] } | null = null;

interface RowHandlers {
  mouseDown: (e: React.MouseEvent, line: Line, col: DbColumn) => void;
  mouseEnter: (e: React.MouseEvent, line: Line, col: DbColumn) => void;
  click: (e: React.MouseEvent, line: Line, col: DbColumn) => void;
  toggle: (line: Line, col: DbColumn) => void;
  menu: (e: React.MouseEvent, line: Line) => void;
  selectRow: (line: Line, extend: boolean) => void;
  open: (line: Line) => void;
  dragStart: (e: React.DragEvent, line: Line) => void;
}

const colVar = (i: number) => `var(--col-${i})`;

const GridRow = React.memo(function GridRow({ line, number, columns, wrap, readOnly, canDrag, from, to, focus, drop, handlers }: {
  line: Line;
  number: number;
  columns: DbColumn[];
  wrap: boolean;
  readOnly: boolean;
  canDrag: boolean;
  /** Selected columns of this row (-1: none) and the one with the focus */
  from: number;
  to: number;
  focus: number;
  drop: 'before' | 'after' | null;
  handlers: RowHandlers;
}) {
  return (
    <div
      role="row"
      aria-rowindex={number + 1}
      data-row={line.key}
      onContextMenu={(e) => handlers.menu(e, line)}
      className="group/row relative flex border-b border-border bg-card hover:bg-accent/40"
    >
      {drop && <span className={`absolute inset-x-0 h-0.5 bg-bento-blue z-10 pointer-events-none ${drop === 'before' ? '-top-px' : '-bottom-px'}`} />}
      <div
        role="rowheader"
        draggable={canDrag}
        onDragStart={(e) => handlers.dragStart(e, line)}
        onMouseDown={(e) => {
          if (e.button === 0 && !(e.target as HTMLElement).closest('button')) handlers.selectRow(line, e.shiftKey);
        }}
        style={{ width: GUTTER }}
        className={`shrink-0 flex items-center justify-between px-1 border-r border-border text-[10px] font-mono text-muted-foreground select-none ${canDrag ? 'cursor-grab' : ''}`}
      >
        <span className="flex-1 text-center group-hover/row:hidden">{number}</span>
        <span className="hidden group-hover/row:flex flex-1 justify-center">{canDrag ? <DotsSixVertical className="w-3.5 h-3.5" weight="bold" /> : number}</span>
        <button
          onClick={() => handlers.open(line)}
          aria-label={`Abrir la fila ${number}`}
          data-tooltip="Abrir fila"
          className="p-1 rounded opacity-0 group-hover/row:opacity-100 focus:opacity-100 hover:bg-card hover:text-foreground cursor-pointer"
        >
          <ArrowsOutSimple className="w-3 h-3" />
        </button>
      </div>
      {columns.map((col, i) => {
        const selected = i >= from && i <= to && from >= 0;
        return (
          <div
            key={col.id}
            role="gridcell"
            aria-selected={selected}
            aria-colindex={i + 1}
            data-cell={col.id}
            onMouseDown={(e) => handlers.mouseDown(e, line, col)}
            onMouseEnter={(e) => handlers.mouseEnter(e, line, col)}
            onClick={(e) => handlers.click(e, line, col)}
            style={{ width: colVar(i) }}
            className={`shrink-0 flex ${wrap ? 'items-start' : 'items-center h-9'} min-h-9 px-2 py-1.5 border-r border-border text-xs text-foreground overflow-hidden cursor-default select-none ${
              selected ? 'bg-bento-blue/10' : ''
            } ${focus === i ? 'outline-2 -outline-offset-2 outline-bento-blue' : ''}`}
          >
            {col.type === 'checkbox' ? (
              <input
                type="checkbox"
                tabIndex={-1}
                aria-label={`${col.name}, fila ${number}`}
                checked={line.row.cells[col.id] === true}
                disabled={readOnly}
                onChange={() => handlers.toggle(line, col)}
                className="w-4 h-4 mx-auto cursor-pointer"
              />
            ) : (
              <CellContent col={col} value={line.row.cells[col.id]} wrap={wrap} />
            )}
          </div>
        );
      })}
    </div>
  );
});

export default function TableView({ doc }: { doc: DocMetadata }) {
  const { toast, confirm, prompt } = useUI();
  const ctx = useDbContext();
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;

  const [db, setDb] = useState<Database | null>(null);
  const dbRef = useRef<Database | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  const file = useDocFile(
    doc.id,
    useCallback(() => {
      if (!dbRef.current) throw new Error('The database is not ready');
      return serializeDatabase(dbRef.current);
    }, [])
  );
  const readOnly = !!file.lockedBy;
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;

  // ── State of the screen ─────────────────────────────────────────────────────
  const [viewId, setViewId] = useState<string | null>(() => lastView.get(doc.id) ?? null);
  const [query, setQuery] = useState('');
  const [sel, setSel] = useState<Selection | null>(null);
  const [editing, setEditing] = useState<{ cell: Cell; anchor: HTMLElement; initial?: string; inPanel?: boolean } | null>(null);
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [panel, setPanel] = useState<{ kind: 'filter' | 'sort' | 'layout'; anchor: HTMLElement } | null>(null);
  const [colMenu, setColMenu] = useState<{ id: string; anchor: HTMLElement; isNew?: boolean } | null>(null);
  const [calcMenu, setCalcMenu] = useState<{ id: string; anchor: HTMLElement } | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; items: ContextMenuItem[] } | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [limit, setLimit] = useState(PAGE);
  const [dropCol, setDropCol] = useState<{ id: string; side: 'before' | 'after' } | null>(null);
  const [dropRow, setDropRow] = useState<{ key: string; side: 'before' | 'after' } | null>(null);
  /** Rows just added: shown even if the filters leave them out, until the view changes. */
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const gridRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const csvRef = useRef<HTMLInputElement>(null);

  // ── Load ────────────────────────────────────────────────────────────────────
  const history = useRef<{ past: Database[]; future: Database[] }>({ past: [], future: [] });
  const [, setHistoryTick] = useState(0);

  useEffect(() => {
    if (file.content === null) return;
    history.current = { past: [], future: [] };
    setEditing(null);
    setColMenu(null);
    try {
      dbRef.current = parseDatabase(file.content);
      setParseError(null);
    } catch (e: any) {
      dbRef.current = null;
      setParseError(e instanceof SyntaxError ? 'El contenido del archivo está dañado (no es un JSON válido).' : e?.message || 'No se pudo leer.');
    }
    setDb(dbRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.loadId]);

  // ── Changes ─────────────────────────────────────────────────────────────────
  const { changed } = file;
  const show = useCallback((next: Database) => {
    dbRef.current = next;
    setDb(next);
    setHistoryTick((n) => n + 1);
  }, []);
  /** Change the database. While someone else has it, only the view on screen can change. */
  const apply = useCallback(
    (next: Database, viewOnly = false) => {
      const current = dbRef.current;
      if (!current || next === current || (readOnlyRef.current && !viewOnly)) return;
      if (!readOnlyRef.current) {
        history.current = { past: [...history.current.past.slice(-HISTORY + 1), current], future: [] };
        changed();
      }
      show(next);
    },
    [changed, show]
  );
  const travel = useCallback(
    (from: 'past' | 'future', to: 'past' | 'future') => {
      const h = history.current;
      const next = h[from][h[from].length - 1];
      if (!next || !dbRef.current || readOnlyRef.current) return;
      history.current = { ...h, [from]: h[from].slice(0, -1), [to]: [...h[to], dbRef.current] } as typeof h;
      changed();
      show(next);
    },
    [changed, show]
  );
  const undo = () => travel('past', 'future');
  const redo = () => travel('future', 'past');

  const view = db?.views.find((v) => v.id === viewId) ?? db?.views[0];
  const setView = (next: DbView) => {
    setFresh(new Set());
    apply(replaceView(dbRef.current!, next), true);
  };
  const selectView = (id: string) => {
    lastView.set(doc.id, id);
    setViewId(id);
    setSel(null);
    setFresh(new Set());
    setLimit(PAGE);
  };

  // ── What is shown ───────────────────────────────────────────────────────────
  const columns = useMemo(() => (db && view ? db.columns.filter((c) => !view.hidden.includes(c.id)) : []), [db?.columns, view?.hidden]);
  const rows = useMemo(() => {
    if (!db || !view) return [];
    const found = viewRows(db, view, ctx, query);
    if (!fresh.size) return found;
    const shown = new Set(found.map((r) => r.id));
    const extra = db.rows.filter((r) => fresh.has(r.id) && !shown.has(r.id));
    return extra.length ? [...found, ...extra] : found;
  }, [db, view, ctx, query, fresh]);
  const groupCol = view?.groupBy ? db?.columns.find((c) => c.id === view.groupBy) : undefined;
  const groups = useMemo(() => (groupCol ? groupRows(rows, groupCol, ctx) : null), [rows, groupCol, ctx]);
  const lines = useMemo<Line[]>(() => {
    if (!groups) return rows.map((row) => ({ key: row.id, row, group: undefined }));
    return groups.flatMap((g) => (collapsed.has(String(g.key)) ? [] : g.rows.map((row) => ({ key: `${row.id}|${g.key}`, row, group: g.key }))));
  }, [rows, groups, collapsed]);

  const lineIndex = useMemo(() => new Map(lines.map((l, i) => [l.key, i])), [lines]);
  const colIndex = useMemo(() => new Map(columns.map((c, i) => [c.id, i])), [columns]);
  const rowOf = (key: string) => key.split('|')[0];
  /** Where a cell is now: its row may have moved to another group. */
  const locate = (cell: Cell): { r: number; c: number } | null => {
    const c = colIndex.get(cell.col);
    const r = lineIndex.get(cell.key) ?? lines.findIndex((l) => l.row.id === rowOf(cell.key));
    return c === undefined || r < 0 ? null : { r, c };
  };
  const anchorAt = sel && locate(sel.anchor);
  const focusAt = sel && locate(sel.focus);
  const range = anchorAt && focusAt
    ? { r1: Math.min(anchorAt.r, focusAt.r), r2: Math.max(anchorAt.r, focusAt.r), c1: Math.min(anchorAt.c, focusAt.c), c2: Math.max(anchorAt.c, focusAt.c) }
    : null;

  const canDrag = !readOnly && !view?.sorts.length && !groupCol && !query;

  // ── Selection and editing ───────────────────────────────────────────────────
  const focusGrid = () => gridRef.current?.focus({ preventScroll: true });
  const cellEl = (key: string, col: string) =>
    gridRef.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(key)}"] > [data-cell="${CSS.escape(col)}"]`) ?? null;

  const select = (r: number, c: number, extend = false) => {
    const line = lines[Math.max(0, Math.min(r, lines.length - 1))];
    const col = columns[Math.max(0, Math.min(c, columns.length - 1))];
    if (!line || !col) return;
    const cell = { key: line.key, col: col.id };
    if (r >= limit) setLimit(r + PAGE);
    setSel((s) => (extend && s ? { anchor: s.anchor, focus: cell } : { anchor: cell, focus: cell }));
  };

  // Keep the focused cell in sight, out from under the header, the footer and the gutter
  useLayoutEffect(() => {
    const box = scrollRef.current;
    const el = sel && cellEl(sel.focus.key, sel.focus.col);
    if (!box || !el) return;
    const b = box.getBoundingClientRect();
    const e = el.getBoundingClientRect();
    if (e.top < b.top + 36) box.scrollTop -= b.top + 36 - e.top;
    else if (e.bottom > b.bottom - 48) box.scrollTop += e.bottom - b.bottom + 48;
    if (e.left < b.left) box.scrollLeft -= b.left - e.left + 8;
    else if (e.right > b.right) box.scrollLeft += Math.min(e.right - b.right + 8, e.left - b.left);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel?.focus.key, sel?.focus.col]);

  const startEdit = (key: string, col: DbColumn, initial?: string) => {
    const anchor = cellEl(key, col.id);
    if (!readOnly && anchor && col.type !== 'checkbox') setEditing({ cell: { key, col: col.id }, anchor, initial });
  };

  const toggle = (rowId: string, col: DbColumn) => {
    const current = dbRef.current!.rows.find((r) => r.id === rowId)?.cells[col.id];
    apply(setCell(dbRef.current!, rowId, col.id, current !== true));
  };

  const commitEdit = (result: { text: string } | { value: CellValue | undefined }, move: Move) => {
    if (!editing || !dbRef.current) return;
    const { cell, inPanel } = editing;
    setEditing(null);
    const rowId = rowOf(cell.key);
    let next = dbRef.current;
    let col = next.columns.find((c) => c.id === cell.col);
    const before = next.rows.find((r) => r.id === rowId)?.cells[cell.col];
    if (!col) return;
    let value: CellValue | undefined;
    if ('text' in result) {
      value = valueFromText(result.text, col, ctx).value;
      if (col.type === 'number' && value === undefined && result.text.trim()) {
        toast(`"${result.text.trim()}" no es un número`, 'warning');
        value = before;
      }
    } else {
      value = result.value;
      if (col.type === 'select' || col.type === 'multiselect') {
        const names = Array.isArray(value) ? value : value ? [String(value)] : [];
        for (const name of names) col = valueFromText(name, col, ctx).column;
        next = replaceColumn(next, col);
      }
    }
    const same = JSON.stringify(isEmpty(value) ? null : value) === JSON.stringify(isEmpty(before) ? null : before);
    if (!same) apply(setCell(next, rowId, cell.col, value));
    if (inPanel) return;
    focusGrid();
    const at = locate(cell);
    if (at && move !== 'stay') select(at.r + (move === 'down' ? 1 : 0), at.c + (move === 'right' ? 1 : move === 'left' ? -1 : 0));
  };

  // ── Rows ────────────────────────────────────────────────────────────────────
  /** Values a new row needs to belong to the group and the filters it is added to. */
  const bornWith = (group?: string | null): Record<string, CellValue> => {
    const cells: Record<string, CellValue> = {};
    if (view!.match === 'all') {
      view!.filters.filter((f) => f.op === 'is' && filterReady(f)).forEach((f) => {
        const col = db!.columns.find((c) => c.id === f.column)!;
        const value = isListType(col.type) ? [f.value!] : valueFromText(f.value!, col, ctx).value;
        if (value !== undefined) cells[f.column] = value;
      });
    }
    if (groupCol && group) cells[groupCol.id] = valueForKey(group, groupCol.type);
    return cells;
  };
  const addRow = (at?: number, group?: string | null) => {
    if (!dbRef.current || readOnly) return;
    const row: DbRow = { id: newId(), cells: bornWith(group) };
    const list = [...dbRef.current.rows];
    list.splice(at ?? list.length, 0, row);
    setFresh((f) => new Set(f).add(row.id));
    apply({ ...dbRef.current, rows: list });
    const key = groupCol ? `${row.id}|${group ?? null}` : row.id;
    setLimit((l) => Math.max(l, lines.length + PAGE));
    setSel({ anchor: { key, col: columns[0].id }, focus: { key, col: columns[0].id } });
    focusGrid();
  };
  const deleteRows = (ids: string[]) => {
    const gone = new Set(ids);
    apply({ ...dbRef.current!, rows: dbRef.current!.rows.filter((r) => !gone.has(r.id)) });
    setSel(null);
    if (ids.length > 1) toast(`${ids.length} filas eliminadas. Ctrl+Z para deshacer`, 'info');
    focusGrid();
  };
  const duplicateRow = (row: DbRow) => {
    const list = dbRef.current!.rows;
    const at = list.findIndex((r) => r.id === row.id);
    const copy = { ...row, id: newId(), cells: { ...row.cells } };
    apply({ ...dbRef.current!, rows: [...list.slice(0, at + 1), copy, ...list.slice(at + 1)] });
  };
  const selectedRowIds = () => (range ? Array.from(new Set(lines.slice(range.r1, range.r2 + 1).map((l) => l.row.id))) : []);

  // ── Clipboard ───────────────────────────────────────────────────────────────
  const copy = (e: React.ClipboardEvent) => {
    if (!range || !e.clipboardData) return;
    e.preventDefault();
    const cols = columns.slice(range.c1, range.c2 + 1);
    const picked = lines.slice(range.r1, range.r2 + 1);
    const text = toDelimited(picked.map((l) => cols.map((c) => cellText(l.row.cells[c.id], c, ctx))), '\t');
    clipboard = { text, types: cols.map((c) => c.type), cells: picked.map((l) => cols.map((c) => l.row.cells[c.id])) };
    e.clipboardData.setData('text/plain', text);
  };
  const clearRange = () => {
    if (!range || readOnly) return;
    const ids = new Set(selectedRowIds());
    const cols = columns.slice(range.c1, range.c2 + 1).map((c) => c.id);
    const current = dbRef.current!;
    if (!current.rows.some((r) => ids.has(r.id) && cols.some((c) => !isEmpty(r.cells[c])))) return;
    apply({
      ...current,
      rows: current.rows.map((r) => (ids.has(r.id) ? { ...r, cells: Object.fromEntries(Object.entries(r.cells).filter(([k]) => !cols.includes(k))) } : r)),
    });
  };
  const paste = (e: React.ClipboardEvent) => {
    const text = e.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n');
    if (!range || readOnly || !text) return;
    e.preventDefault();
    const own = clipboard?.text === text ? clipboard : null;
    const data: string[][] = parseDelimited(text, '\t');
    if (!data.length) return;
    // One value over several cells fills them all
    const fill = data.length === 1 && data[0].length === 1;
    const height = fill ? range.r2 - range.r1 + 1 : data.length;
    const width = fill ? range.c2 - range.c1 + 1 : Math.max(...data.map((d) => d.length));
    const current = dbRef.current!;
    const cols = [...columns];
    const edits = new Map<string, Record<string, CellValue | undefined>>();
    const added: DbRow[] = [];
    let rejected = 0;
    for (let i = 0; i < height; i++) {
      let id = lines[range.r1 + i]?.row.id;
      if (!id) {
        const row = { id: newId(), cells: bornWith(lines[lines.length - 1]?.group) };
        added.push(row);
        id = row.id;
      }
      const cells = edits.get(id) ?? {};
      for (let j = 0; j < width; j++) {
        const at = range.c1 + j;
        if (at >= cols.length) break;
        const [si, sj] = fill ? [0, 0] : [i, j];
        const raw = data[si][sj] ?? '';
        if (own && own.types[sj] === cols[at].type && cols[at].type !== 'select' && cols[at].type !== 'multiselect') {
          cells[cols[at].id] = own.cells[si]?.[sj];
          continue;
        }
        const res = valueFromText(raw, cols[at], ctx);
        cols[at] = res.column;
        if (raw.trim() && res.value === undefined && cols[at].type !== 'checkbox') rejected++;
        cells[cols[at].id] = res.value;
      }
      edits.set(id, cells);
    }
    const write = (r: DbRow): DbRow => {
      const changes = edits.get(r.id);
      if (!changes) return r;
      const cells = { ...r.cells };
      for (const [k, v] of Object.entries(changes)) {
        if (isEmpty(v)) delete cells[k];
        else cells[k] = v!;
      }
      return { ...r, cells };
    };
    if (added.length) setFresh((f) => new Set([...f, ...added.map((r) => r.id)]));
    apply({
      ...current,
      columns: current.columns.map((c) => cols.find((n) => n.id === c.id) ?? c),
      rows: [...current.rows, ...added].map(write),
    });
    if (range.c1 + width > cols.length) toast('Se pegaron solo las columnas que caben', 'info');
    if (rejected) toast(`${rejected} ${rejected === 1 ? 'valor no encaja' : 'valores no encajan'} con el tipo de su columna y ${rejected === 1 ? 'quedó vacío' : 'quedaron vacíos'}. Ctrl+Z para deshacer`, 'warning');
  };

  // ── Keyboard ────────────────────────────────────────────────────────────────
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.target !== gridRef.current || e.nativeEvent.isComposing) return;
    const ctrl = e.ctrlKey || e.metaKey;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const handled = () => {
      e.preventDefault();
      e.stopPropagation();
    };
    if (ctrl && key === 'z') {
      handled();
      e.shiftKey ? redo() : undo();
      return;
    }
    if (ctrl && key === 'y') {
      handled();
      redo();
      return;
    }
    if (ctrl && key === 'a' && lines.length) {
      handled();
      setSel({ anchor: { key: lines[0].key, col: columns[0].id }, focus: { key: lines[lines.length - 1].key, col: columns[columns.length - 1].id } });
      return;
    }
    if (!focusAt) {
      if (/^Arrow|^Enter$/.test(key) && lines.length) {
        handled();
        select(0, 0);
      }
      return;
    }
    const { r, c } = focusAt;
    const line = lines[r];
    const col = columns[c];
    switch (key) {
      case 'ArrowUp': handled(); select(ctrl ? 0 : r - 1, c, e.shiftKey); return;
      case 'ArrowDown': handled(); select(ctrl ? lines.length - 1 : r + 1, c, e.shiftKey); return;
      case 'ArrowLeft': handled(); select(r, ctrl ? 0 : c - 1, e.shiftKey); return;
      case 'ArrowRight': handled(); select(r, ctrl ? columns.length - 1 : c + 1, e.shiftKey); return;
      case 'Home': handled(); select(ctrl ? 0 : r, 0, e.shiftKey); return;
      case 'End': handled(); select(ctrl ? lines.length - 1 : r, columns.length - 1, e.shiftKey); return;
      case 'PageUp': handled(); select(r - 12, c, e.shiftKey); return;
      case 'PageDown': handled(); select(r + 12, c, e.shiftKey); return;
      case 'Tab': {
        const at = r * columns.length + c + (e.shiftKey ? -1 : 1);
        // Out of the grid at its ends, so the keyboard isn't trapped in it
        if (at < 0 || at >= lines.length * columns.length) {
          setSel(null);
          return;
        }
        handled();
        select(Math.floor(at / columns.length), at % columns.length);
        return;
      }
      case 'Escape':
        handled();
        setSel(null);
        return;
      case 'Delete':
      case 'Backspace': handled(); clearRange(); return;
      case 'Enter':
      case 'F2':
        handled();
        if (key === 'Enter' && ctrl) setOpenRow(line.key);
        else if (col.type === 'checkbox') !readOnly && toggle(line.row.id, col);
        else startEdit(line.key, col);
        return;
    }
    if (key === ' ' && col.type === 'checkbox') {
      handled();
      if (!readOnly) toggle(line.row.id, col);
      return;
    }
    if (e.key.length === 1 && !ctrl && !e.altKey && !readOnly && col.type !== 'checkbox') {
      handled();
      startEdit(line.key, col, e.key);
    }
  };

  // ── Handlers of the rows: the same object always, so they don't draw again ──
  const wasSelected = useRef(false);
  const rowDrag = useRef<string | null>(null);
  const impl: RowHandlers = {
    mouseDown: (e, line, col) => {
      if (e.button === 2) {
        const at = { r: lineIndex.get(line.key)!, c: colIndex.get(col.id)! };
        const inside = range && at.r >= range.r1 && at.r <= range.r2 && at.c >= range.c1 && at.c <= range.c2;
        if (!inside) setSel({ anchor: { key: line.key, col: col.id }, focus: { key: line.key, col: col.id } });
        return;
      }
      if (e.button !== 0) return;
      const target = e.target as HTMLElement;
      if (target.closest('a, input')) return;
      e.preventDefault();
      focusGrid();
      wasSelected.current = !e.shiftKey && sel?.anchor.key === line.key && sel.anchor.col === col.id && sel.focus.key === line.key && sel.focus.col === col.id;
      const cell = { key: line.key, col: col.id };
      setSel((s) => (e.shiftKey && s ? { anchor: s.anchor, focus: cell } : { anchor: cell, focus: cell }));
    },
    mouseEnter: (e, line, col) => {
      if (e.buttons !== 1 || !sel || rowDrag.current || document.activeElement !== gridRef.current) return;
      wasSelected.current = false;
      setSel((s) => s && { anchor: s.anchor, focus: { key: line.key, col: col.id } });
    },
    // A click on the cell already selected edits it (so a double click does too)
    click: (e, line, col) => {
      if ((e.target as HTMLElement).closest('a, input') || !wasSelected.current) return;
      wasSelected.current = false;
      if (e.shiftKey) return;
      startEdit(line.key, col);
    },
    toggle: (line, col) => {
      toggle(line.row.id, col);
      focusGrid();
    },
    menu: (e, line) => {
      e.preventDefault();
      const selected = selectedRowIds();
      const ids = selected.includes(line.row.id) ? selected : [line.row.id];
      const at = dbRef.current!.rows.findIndex((r) => r.id === line.row.id);
      setMenu({
        x: e.clientX,
        y: e.clientY,
        items: [
          { label: 'Abrir fila', shortcut: 'Ctrl+Enter', onSelect: () => setOpenRow(line.key) },
          ...(readOnly
            ? []
            : ([
                'separator',
                { label: 'Insertar fila arriba', onSelect: () => addRow(at, line.group) },
                { label: 'Insertar fila debajo', onSelect: () => addRow(at + 1, line.group) },
                { label: 'Duplicar fila', onSelect: () => duplicateRow(line.row) },
                'separator',
                { label: ids.length > 1 ? `Eliminar ${ids.length} filas` : 'Eliminar fila', danger: true, onSelect: () => deleteRows(ids) },
              ] as ContextMenuItem[])),
        ],
      });
    },
    selectRow: (line, extend) => {
      focusGrid();
      const last = { key: line.key, col: columns[columns.length - 1].id };
      setSel((s) => ({ anchor: extend && s ? { key: s.anchor.key, col: columns[0].id } : { key: line.key, col: columns[0].id }, focus: last }));
    },
    open: (line) => setOpenRow(line.key),
    dragStart: (e, line) => {
      rowDrag.current = line.row.id;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('application/x-kora-row', line.row.id);
    },
  };
  const implRef = useRef(impl);
  implRef.current = impl;
  const handlers = useMemo<RowHandlers>(
    () => ({
      mouseDown: (...a) => implRef.current.mouseDown(...a),
      mouseEnter: (...a) => implRef.current.mouseEnter(...a),
      click: (...a) => implRef.current.click(...a),
      toggle: (...a) => implRef.current.toggle(...a),
      menu: (...a) => implRef.current.menu(...a),
      selectRow: (...a) => implRef.current.selectRow(...a),
      open: (...a) => implRef.current.open(...a),
      dragStart: (...a) => implRef.current.dragStart(...a),
    }),
    []
  );

  const rowDropProps = {
    onDragOver: (e: React.DragEvent) => {
      if (!rowDrag.current) return;
      e.preventDefault();
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-row]');
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const side = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
      setDropRow((d) => (d?.key === el.dataset.row && d?.side === side ? d : { key: el.dataset.row!, side }));
    },
    onDrop: (e: React.DragEvent) => {
      const id = rowDrag.current;
      if (!id) return;
      e.preventDefault();
      if (dropRow && dropRow.key !== id) {
        const current = dbRef.current!;
        const moved = current.rows.find((r) => r.id === id)!;
        const list = current.rows.filter((r) => r.id !== id);
        list.splice(list.findIndex((r) => r.id === dropRow.key) + (dropRow.side === 'after' ? 1 : 0), 0, moved);
        apply({ ...current, rows: list });
      }
      rowDrag.current = null;
      setDropRow(null);
    },
    onDragEnd: () => {
      rowDrag.current = null;
      setDropRow(null);
    },
  };

  // ── Columns ─────────────────────────────────────────────────────────────────
  const headerEl = (id: string) => gridRef.current?.querySelector<HTMLElement>(`[data-header="${CSS.escape(id)}"]`) ?? null;
  const addColumn = (at?: number) => {
    const current = dbRef.current!;
    const taken = new Set(current.columns.map((c) => c.name));
    let name = 'Nueva columna';
    for (let i = 2; taken.has(name); i++) name = `Nueva columna ${i}`;
    const col: DbColumn = { id: columnIdFor(name, current.columns), name, type: 'text' };
    const list = [...current.columns];
    list.splice(at ?? list.length, 0, col);
    apply({ ...current, columns: list });
    requestAnimationFrame(() => {
      const anchor = headerEl(col.id);
      anchor?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
      if (anchor) setColMenu({ id: col.id, anchor, isNew: true });
    });
  };
  const columnActions: ColumnActions = {
    update: (col) => apply(replaceColumn(dbRef.current!, col)),
    rename: (id, name) => {
      const col = dbRef.current!.columns.find((c) => c.id === id);
      if (col) apply(replaceColumn(dbRef.current!, { ...col, name }));
    },
    changeType: async (col, type) => {
      const named = replaceColumn(dbRef.current!, col);
      const lost = lostByTypeChange(named, col.id, type, ctx);
      if (lost > 0) {
        setColMenu(null);
        const ok = await confirm({
          title: 'Cambiar el tipo de la columna',
          message: `${lost === 1 ? '1 valor no se puede' : `${lost} valores no se pueden`} convertir al nuevo tipo y ${lost === 1 ? 'quedará vacío' : 'quedarán vacíos'}. Puedes deshacerlo con Ctrl+Z mientras no cierres el archivo.`,
          confirmLabel: 'Cambiar el tipo',
          variant: 'danger',
        });
        if (ok !== true || !dbRef.current) return;
      }
      apply(changeColumnType(replaceColumn(dbRef.current!, col), col.id, type, ctxRef.current));
    },
    renameOption: (col, from, to) => apply(renameOption(dbRef.current!, col.id, from, to)),
    sort: (col, desc) => setView({ ...view!, sorts: [{ column: col.id, desc: desc || undefined }] }),
    filter: (col) => {
      setView({ ...view!, filters: [...view!.filters, newFilter(dbRef.current!, col.id)] });
      const anchor = document.querySelector<HTMLElement>('[data-panel="filter"]');
      if (anchor) setPanel({ kind: 'filter', anchor });
    },
    group: (col) => setView({ ...view!, groupBy: view!.groupBy === col.id ? undefined : col.id }),
    hide: (col) => {
      if (columns.length <= 1) toast('La vista necesita al menos una columna', 'info');
      else setView({ ...view!, hidden: [...view!.hidden, col.id] });
    },
    insert: (col, side) => addColumn(dbRef.current!.columns.findIndex((c) => c.id === col.id) + (side === 'right' ? 1 : 0)),
    remove: async (col) => {
      const count = dbRef.current!.rows.filter((r) => !isEmpty(r.cells[col.id])).length;
      if (count > 0) {
        const ok = await confirm({
          title: 'Eliminar columna',
          message: `¿Eliminar la columna "${col.name}" y ${count === 1 ? 'su valor' : `sus ${count} valores`}? Puedes deshacerlo con Ctrl+Z mientras no cierres el archivo.`,
          confirmLabel: 'Eliminar columna',
          variant: 'danger',
        });
        if (ok !== true || !dbRef.current) return;
      }
      apply(deleteColumn(dbRef.current!, col.id));
      focusGrid();
    },
  };

  const startResize = (e: React.PointerEvent, col: DbColumn, i: number) => {
    e.preventDefault();
    e.stopPropagation();
    const start = e.clientX;
    const from = col.width ?? DEFAULT_WIDTH;
    let width = from;
    const move = (ev: PointerEvent) => {
      width = Math.max(MIN_WIDTH, Math.round(from + ev.clientX - start));
      // Straight to the style: nothing is drawn again until it ends
      gridRef.current?.style.setProperty(`--col-${i}`, `${width}px`);
    };
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      const current = dbRef.current?.columns.find((c) => c.id === col.id);
      if (current && width !== from) apply(replaceColumn(dbRef.current!, { ...current, width }), true);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
  };

  const colDrag = useRef<string | null>(null);
  const headerDrag = (col: DbColumn) => ({
    draggable: !readOnly,
    onDragStart: (e: React.DragEvent) => {
      colDrag.current = col.id;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('application/x-kora-column', col.id);
    },
    onDragOver: (e: React.DragEvent) => {
      if (!colDrag.current) return;
      e.preventDefault();
      const rect = e.currentTarget.getBoundingClientRect();
      const side = e.clientX < rect.left + rect.width / 2 ? 'before' : 'after';
      setDropCol((d) => (d?.id === col.id && d.side === side ? d : { id: col.id, side }));
    },
    onDrop: (e: React.DragEvent) => {
      const id = colDrag.current;
      if (!id) return;
      e.preventDefault();
      if (dropCol && id !== dropCol.id) {
        const current = dbRef.current!;
        const list = current.columns.filter((c) => c.id !== id);
        list.splice(list.findIndex((c) => c.id === dropCol.id) + (dropCol.side === 'after' ? 1 : 0), 0, current.columns.find((c) => c.id === id)!);
        apply({ ...current, columns: list });
      }
      colDrag.current = null;
      setDropCol(null);
    },
    onDragEnd: () => {
      colDrag.current = null;
      setDropCol(null);
    },
  });

  // ── Views ───────────────────────────────────────────────────────────────────
  const addView = (from?: DbView) => {
    const current = dbRef.current!;
    const next = from ? { ...from, id: newId(), name: `${from.name} (copia)` } : newView(`Vista ${current.views.length + 1}`);
    apply({ ...current, views: [...current.views, next] });
    selectView(next.id);
  };
  const viewMenu = (v: DbView): ContextMenuItem[] => [
    {
      label: 'Renombrar…',
      onSelect: async () => {
        const name = (await prompt({ title: 'Renombrar vista', defaultValue: v.name, confirmLabel: 'Renombrar' }))?.trim().slice(0, 60);
        const now = dbRef.current?.views.find((x) => x.id === v.id);
        if (name && now) apply(replaceView(dbRef.current!, { ...now, name }));
      },
    },
    { label: 'Duplicar', onSelect: () => addView(v) },
    'separator',
    {
      label: 'Eliminar vista',
      danger: true,
      disabled: db!.views.length <= 1,
      onSelect: () => {
        const views = dbRef.current!.views.filter((x) => x.id !== v.id);
        apply({ ...dbRef.current!, views });
        selectView(views[0].id);
      },
    },
  ];

  // ── CSV ─────────────────────────────────────────────────────────────────────
  const exportCsv = () => downloadText(databaseToCsv(db!, rows, columns, ctx), `${doc.filename.replace(/\.tabla\.json$/i, '')}.csv`, 'text/csv');
  const importCsv = async (csv: globalThis.File) => {
    try {
      const res = appendCsv(dbRef.current!, await csv.text(), ctx);
      apply(res.db);
      toast(`Se agregaron ${res.added} filas`, 'success');
    } catch (e: any) {
      toast(e?.message || 'No se pudo leer el archivo CSV', 'error');
    }
  };

  // More rows when the end of those drawn comes into view
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = endRef.current;
    if (!el || lines.length <= limit) return;
    const observer = new IntersectionObserver((entries) => entries[0].isIntersecting && setLimit((l) => l + PAGE), { root: scrollRef.current, rootMargin: '600px' });
    observer.observe(el);
    return () => observer.disconnect();
  }, [limit, lines.length]);

  // ── Drawing ─────────────────────────────────────────────────────────────────
  const error = file.loadError ?? parseError;
  const fileState = error ? { ...file, loadError: error } : file;

  if (error || !db || !view) {
    return (
      <div className="flex-1 flex flex-col h-full bg-background overflow-hidden">
        <DocFileHeader doc={doc} file={fileState} />
        {error ? <DocFileError message={error} /> : <div className="flex-1 flex items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>}
      </div>
    );
  }

  const style: Record<string, string> = {};
  columns.forEach((c, i) => (style[`--col-${i}`] = `${c.width ?? DEFAULT_WIDTH}px`));
  const width = GUTTER + 40 + columns.reduce((w, c) => w + (c.width ?? DEFAULT_WIDTH), 0);
  const editCol = editing && db.columns.find((c) => c.id === editing.cell.col);
  const menuCol = colMenu && db.columns.find((c) => c.id === colMenu.id);
  const calcCol = calcMenu && db.columns.find((c) => c.id === calcMenu.id);
  const openIndex = openRow ? lineIndex.get(openRow) ?? lines.findIndex((l) => l.row.id === rowOf(openRow)) : -1;
  const openLine = openIndex >= 0 ? lines[openIndex] : openRow ? { key: openRow, row: db.rows.find((r) => r.id === rowOf(openRow)), group: undefined } : null;
  const activeFilters = view.filters.filter(filterReady).length;

  const drawLines = (list: Line[], offset: number) =>
    list.slice(0, Math.max(0, limit - offset)).map((line, i) => {
      const at = offset + i;
      const inRange = !!range && at >= range.r1 && at <= range.r2;
      return (
        <GridRow
          key={line.key}
          line={line}
          number={at + 1}
          columns={columns}
          wrap={!!view.wrap}
          readOnly={readOnly}
          canDrag={canDrag}
          from={inRange ? range!.c1 : -1}
          to={inRange ? range!.c2 : -1}
          focus={focusAt?.r === at ? focusAt.c : -1}
          drop={dropRow?.key === line.key ? dropRow.side : null}
          handlers={handlers}
        />
      );
    });

  const groupLabel = (key: string | null) => {
    if (key === null) return <span className="text-muted-foreground">{groupCol!.type === 'checkbox' ? 'Sin marcar' : `Sin ${groupCol!.name.toLowerCase()}`}</span>;
    switch (groupCol!.type) {
      case 'select':
      case 'multiselect': return <OptionPill option={optionOf(groupCol!, key)} />;
      case 'person': return <PersonLabel id={key} />;
      case 'task': return <TaskChip code={key} />;
      case 'doc': return <DocChip id={key} />;
      case 'checkbox': return <span>Marcadas</span>;
      case 'date': return <span>{formatDate(key)}</span>;
      case 'number': return <span>{formatNumber(Number(key), groupCol!)}</span>;
      default: return <span className="truncate">{key}</span>;
    }
  };

  const addRowButton = (group?: string | null) =>
    !readOnly && (
      <button
        onClick={() => addRow(undefined, group)}
        className="sticky left-0 flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" /> Nueva fila
      </button>
    );

  const toolButton = (active: boolean) =>
    `h-7 px-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-30 disabled:cursor-default ${
      active ? 'bg-bento-blue-light text-bento-blue' : 'text-muted-foreground hover:text-foreground hover:bg-accent'
    }`;

  let offset = 0;
  return (
    <div className="flex-1 flex flex-col h-full bg-background overflow-hidden">
      <DocFileHeader
        doc={doc}
        file={file}
        menu={[
          { label: 'Exportar la vista a CSV', onSelect: exportCsv },
          { label: 'Agregar filas desde un CSV…', disabled: readOnly, onSelect: () => csvRef.current?.click() },
        ]}
      />
      <input
        ref={csvRef}
        type="file"
        accept=".csv,.tsv,text/csv"
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          e.target.value = '';
          if (picked) importCsv(picked);
        }}
      />

      {/* Views and what they show */}
      <div className="shrink-0 bg-card border-b border-border px-3 sm:px-5 py-1.5 flex flex-wrap items-center gap-x-4 gap-y-1">
        <div role="tablist" aria-label="Vistas" className="flex items-center gap-0.5 min-w-0 overflow-x-auto">
          {db.views.map((v) => {
            const active = v.id === view.id;
            return (
              <button
                key={v.id}
                role="tab"
                aria-selected={active}
                onClick={(e) => {
                  if (!active) selectView(v.id);
                  else if (!readOnly) {
                    const r = e.currentTarget.getBoundingClientRect();
                    setMenu({ x: r.left, y: r.bottom + 4, items: viewMenu(v) });
                  }
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  if (!readOnly) setMenu({ x: e.clientX, y: e.clientY, items: viewMenu(v) });
                }}
                className={`h-7 px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer ${active ? 'bg-accent text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
              >
                {v.name}
                {active && !readOnly && <CaretDown className="w-3 h-3 text-muted-foreground" />}
              </button>
            );
          })}
          {!readOnly && (
            <button onClick={() => addView()} aria-label="Nueva vista" data-tooltip="Nueva vista" className={toolButton(false)}><Plus className="w-3.5 h-3.5" /></button>
          )}
        </div>
        <div className="flex items-center gap-1 ml-auto flex-wrap">
          <div className="relative">
            <MagnifyingGlass className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
            <input
              value={query}
              aria-label="Buscar en la base de datos"
              placeholder="Buscar"
              onChange={(e) => {
                setQuery(e.target.value);
                setFresh(new Set());
              }}
              onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
              className="h-7 w-32 focus:w-48 transition-all pl-7 pr-6 rounded-lg bg-secondary border border-transparent text-xs focus:outline-none focus:border-ring placeholder-muted-foreground"
            />
            {query && <button onClick={() => setQuery('')} aria-label="Borrar la búsqueda" className="absolute right-1.5 top-1/2 -translate-y-1/2 text-muted-foreground cursor-pointer"><X className="w-3 h-3" /></button>}
          </div>
          <button data-panel="filter" onClick={(e) => setPanel(panel?.kind === 'filter' ? null : { kind: 'filter', anchor: e.currentTarget })} className={toolButton(activeFilters > 0)}>
            <Funnel className="w-3.5 h-3.5" /> Filtrar{activeFilters > 0 && ` (${activeFilters})`}
          </button>
          <button onClick={(e) => setPanel(panel?.kind === 'sort' ? null : { kind: 'sort', anchor: e.currentTarget })} className={toolButton(view.sorts.length > 0)}>
            <ArrowsDownUp className="w-3.5 h-3.5" /> Ordenar{view.sorts.length > 0 && ` (${view.sorts.length})`}
          </button>
          <button onClick={(e) => setPanel(panel?.kind === 'layout' ? null : { kind: 'layout', anchor: e.currentTarget })} className={toolButton(!!groupCol || view.hidden.length > 0)}>
            <SlidersHorizontal className="w-3.5 h-3.5" /> Vista
          </button>
          {!readOnly && (
            <>
              <span className="w-px h-4 bg-border mx-0.5" />
              <button onClick={undo} disabled={!history.current.past.length} aria-label="Deshacer" data-tooltip="Deshacer (Ctrl+Z)" className={toolButton(false)}><ArrowUUpLeft className="w-3.5 h-3.5" /></button>
              <button onClick={redo} disabled={!history.current.future.length} aria-label="Rehacer" data-tooltip="Rehacer (Ctrl+Y)" className={toolButton(false)}><ArrowUUpRight className="w-3.5 h-3.5" /></button>
            </>
          )}
        </div>
      </div>

      {/* Grid */}
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-auto">
        <div
          ref={gridRef}
          role="grid"
          aria-label={doc.title}
          aria-rowcount={lines.length + 1}
          aria-colcount={columns.length}
          aria-readonly={readOnly}
          tabIndex={0}
          onKeyDown={onKeyDown}
          onCopy={(e) => e.target === gridRef.current && copy(e)}
          onCut={(e) => {
            if (e.target !== gridRef.current) return;
            copy(e);
            clearRange();
          }}
          onPaste={(e) => e.target === gridRef.current && paste(e)}
          style={{ ...style, width }}
          className="min-h-full min-w-full flex flex-col focus:outline-none"
          {...rowDropProps}
        >
          <div role="row" className="sticky top-0 z-20 flex bg-secondary border-b border-border shrink-0">
            <div style={{ width: GUTTER }} className="shrink-0 border-r border-border" />
            {columns.map((col, i) => (
              <div
                key={col.id}
                role="columnheader"
                aria-sort={view.sorts[0]?.column === col.id ? (view.sorts[0].desc ? 'descending' : 'ascending') : undefined}
                data-header={col.id}
                {...headerDrag(col)}
                style={{ width: colVar(i) }}
                className="relative shrink-0 border-r border-border"
              >
                {dropCol?.id === col.id && <span className={`absolute inset-y-0 w-0.5 bg-bento-blue z-10 pointer-events-none ${dropCol.side === 'before' ? '-left-px' : '-right-px'}`} />}
                <button
                  onClick={(e) => setColMenu(colMenu?.id === col.id ? null : { id: col.id, anchor: e.currentTarget.parentElement! })}
                  className="w-full h-9 px-2 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-accent cursor-pointer"
                >
                  <TypeIcon type={col.type} /> <span className="truncate">{col.name}</span>
                </button>
                <span
                  onPointerDown={(e) => startResize(e, col, i)}
                  onDragStart={(e) => e.preventDefault()}
                  className="absolute -right-1 inset-y-0 w-2 z-10 cursor-col-resize hover:bg-bento-blue/40 touch-none"
                />
              </div>
            ))}
            {!readOnly && (
              <button onClick={() => addColumn()} aria-label="Agregar columna" data-tooltip="Agregar columna" className="w-10 h-9 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent cursor-pointer"><Plus className="w-3.5 h-3.5" /></button>
            )}
          </div>

          {groups
            ? groups.map((g) => {
                const id = String(g.key);
                const closed = collapsed.has(id);
                const start = offset;
                const list = closed ? [] : lines.slice(start, start + g.rows.length);
                offset += list.length;
                if (start > limit) return null;
                return (
                  <div key={id} role="rowgroup" className="border-b border-border">
                    <div className="sticky left-0 inline-flex items-center gap-2 h-10 px-3 text-xs font-semibold text-foreground">
                      <button
                        aria-expanded={!closed}
                        aria-label={closed ? 'Mostrar el grupo' : 'Ocultar el grupo'}
                        onClick={() => setCollapsed((c) => {
                          const next = new Set(c);
                          if (!next.delete(id)) next.add(id);
                          return next;
                        })}
                        className="p-1 rounded hover:bg-accent cursor-pointer"
                      >
                        <CaretDown className={`w-3 h-3 transition-transform ${closed ? '-rotate-90' : ''}`} />
                      </button>
                      {groupLabel(g.key)}
                      <span className="text-[10px] font-mono text-muted-foreground">{g.rows.length}</span>
                    </div>
                    {!closed && (
                      <div className="border-t border-border">
                        {drawLines(list, start)}
                        {addRowButton(g.key)}
                      </div>
                    )}
                  </div>
                );
              })
            : drawLines(lines, 0)}
          <div ref={endRef} />
          {lines.length === 0 && !groups?.length && (
            <p className="sticky left-0 w-fit px-4 py-6 text-xs text-muted-foreground">
              {db.rows.length ? 'Ninguna fila coincide con los filtros o la búsqueda.' : 'Aún no hay filas.'}
            </p>
          )}
          {(!groups || !groups.length) && addRowButton()}

          {/* Calculations */}
          <div className="sticky bottom-0 z-20 mt-auto flex bg-secondary border-t border-border shrink-0">
            <div style={{ width: GUTTER }} className="shrink-0 h-8 flex items-center justify-center text-[10px] font-mono text-muted-foreground" data-tooltip="Filas de esta vista">{rows.length}</div>
            {columns.map((col, i) => (
              <button
                key={col.id}
                disabled={readOnly}
                onClick={(e) => setCalcMenu(calcMenu?.id === col.id ? null : { id: col.id, anchor: e.currentTarget })}
                aria-label={`Cálculo de ${col.name}`}
                style={{ width: colVar(i) }}
                className="group/calc shrink-0 h-8 px-2 flex items-center justify-end gap-1.5 text-[11px] hover:bg-accent cursor-pointer disabled:cursor-default min-w-0"
              >
                {col.calc && col.calc !== 'none' ? (
                  <>
                    <span className="text-muted-foreground truncate">{CALC_LABELS[col.calc]}</span>
                    <b className="tabular-nums text-foreground whitespace-nowrap shrink-0">{calculate(rows, col)}</b>
                  </>
                ) : (
                  !readOnly && <span className="text-muted-foreground opacity-0 group-hover/calc:opacity-100 group-focus-visible/calc:opacity-100">Calcular</span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Floating pieces */}
      {panel && (
        <Popover anchor={panel.anchor} onClose={() => setPanel(null)} label="Opciones de la vista">
          {panel.kind === 'filter' ? <FilterPanel db={db} view={view} onChange={setView} /> : panel.kind === 'sort' ? <SortPanel db={db} view={view} onChange={setView} /> : <LayoutPanel db={db} view={view} onChange={setView} />}
        </Popover>
      )}
      {colMenu && menuCol && (
        <ColumnMenu
          key={menuCol.id}
          col={menuCol}
          anchor={colMenu.anchor}
          readOnly={readOnly}
          canDelete={db.columns.length > 1}
          isNew={!!colMenu.isNew}
          grouped={view.groupBy === menuCol.id}
          actions={columnActions}
          onClose={() => setColMenu(null)}
        />
      )}
      {calcMenu && calcCol && (
        <Popover anchor={calcMenu.anchor} onClose={() => setCalcMenu(null)} label="Cálculo" className="w-44 py-1">
          {calcsFor(calcCol.type).map((calc) => (
            <button
              key={calc}
              onClick={() => {
                apply(replaceColumn(dbRef.current!, { ...calcCol, calc: calc === 'none' ? undefined : calc }));
                setCalcMenu(null);
              }}
              className={`w-full px-3 py-1.5 text-left hover:bg-accent cursor-pointer ${(calcCol.calc ?? 'none') === calc ? 'font-bold text-bento-blue' : ''}`}
            >
              {CALC_LABELS[calc]}
            </button>
          ))}
        </Popover>
      )}
      {openLine?.row && (
        <RowPanel
          row={openLine.row}
          columns={db.columns}
          ctx={ctx}
          readOnly={readOnly}
          position={openIndex >= 0 ? `${openIndex + 1}/${lines.length}` : ''}
          onEdit={(col, anchor) => setEditing({ cell: { key: openLine.key, col: col.id }, anchor, inPanel: true })}
          onToggle={(col) => toggle(openLine.row!.id, col)}
          onMove={(step) => lines[openIndex + step] && setOpenRow(lines[openIndex + step].key)}
          onDelete={() => {
            setOpenRow(null);
            deleteRows([openLine.row!.id]);
          }}
          onClose={() => {
            setOpenRow(null);
            focusGrid();
          }}
        />
      )}
      {editing && editCol && (
        <CellEditor
          key={`${editing.cell.key}:${editing.cell.col}`}
          col={editCol}
          value={db.rows.find((r) => r.id === rowOf(editing.cell.key))?.cells[editing.cell.col]}
          initial={editing.initial}
          anchor={editing.anchor}
          ctx={ctx}
          docId={doc.id}
          onCommit={commitEdit}
          onCancel={() => {
            setEditing(null);
            if (!editing.inPanel) focusGrid();
          }}
        />
      )}
      {menu && <ContextMenu x={menu.x} y={menu.y} items={menu.items} onClose={() => setMenu(null)} />}
    </div>
  );
}
