/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Clock,
  Confetti,
  Eye,
  LockKey,
  SlidersHorizontal,
  UserCircleDashed,
  UsersThree,
  X,
} from '@phosphor-icons/react';
import { useProjectStore } from '../store';
import { useUI } from '../lib/ui';
import { EffortBadge, effortLevel } from '../lib/effort';
import { splitLeadingEmoji } from '../lib/emoji';
import {
  UNASSIGNED,
  boxUnits,
  buildLoadTasks,
  groupByPerson,
  packRows,
  percent,
  periodStart,
  type LoadPeriod,
  type LoadTask,
  type PersonLoad,
} from '../lib/workload';
import type { SystemUser, Task } from '../types';
import { Dropdown, type DropdownOption } from './Dropdown';
import { UserAvatar } from './UserAvatar';

// ── Preferences (kept in this browser) ───────────────────────────────────────

interface Prefs {
  period: LoadPeriod;
  show: 'both' | 'pending' | 'done';
  color: 'state' | 'priority' | 'list';
  size: 'same' | 'effort';
  /** How many pending tasks each tower shows (0: all that fit) */
  next: 0 | 3 | 10;
  sort: 'name' | 'pending' | 'progress';
  figures: boolean;
  unassigned: boolean;
}

const PREFS_KEY = 'kora-team-load';
const DEFAULT_PREFS: Prefs = {
  period: '30',
  show: 'both',
  color: 'state',
  size: 'same',
  next: 0,
  sort: 'name',
  figures: true,
  unassigned: true,
};

const PERIODS: DropdownOption<LoadPeriod>[] = [
  { value: 'today', label: 'Hechas hoy' },
  { value: '7', label: 'Hechas en 7 días' },
  { value: '30', label: 'Hechas en 30 días' },
  { value: '90', label: 'Hechas en 90 días' },
  { value: 'all', label: 'Hechas desde el inicio' },
];
const PERIOD_NOTES: Record<LoadPeriod, string> = {
  today: 'Hoy',
  '7': 'En los últimos 7 días',
  '30': 'En los últimos 30 días',
  '90': 'En los últimos 90 días',
  all: 'Desde el inicio',
};
const SHOW: DropdownOption<Prefs['show']>[] = [
  { value: 'both', label: 'Hechas y pendientes' },
  { value: 'pending', label: 'Solo pendientes' },
  { value: 'done', label: 'Solo hechas' },
];
const COLORS: DropdownOption<Prefs['color']>[] = [
  { value: 'state', label: 'Estado' },
  { value: 'priority', label: 'Prioridad' },
  { value: 'list', label: 'Lista' },
];
const SIZES: DropdownOption<Prefs['size']>[] = [
  { value: 'same', label: 'Todas iguales' },
  { value: 'effort', label: 'Según el esfuerzo' },
];
const NEXT: DropdownOption<Prefs['next']>[] = [
  { value: 3, label: 'Solo las 3 siguientes' },
  { value: 10, label: 'Solo las 10 siguientes' },
  { value: 0, label: 'Todas' },
];
const SORTS: DropdownOption<Prefs['sort']>[] = [
  { value: 'name', label: 'Yo primero, luego por nombre' },
  { value: 'pending', label: 'Más pendientes primero' },
  { value: 'progress', label: 'Más avance primero' },
];
const PRIORITIES: { value: Task['priority']; label: string; color: string }[] = [
  { value: 'urgent', label: 'Urgente', color: 'hsl(0 72% 55%)' },
  { value: 'high', label: 'Alta', color: 'hsl(var(--bento-orange))' },
  { value: 'medium', label: 'Media', color: 'hsl(var(--bento-blue))' },
  { value: 'low', label: 'Baja', color: 'hsl(var(--muted-foreground))' },
];

function loadPrefs(): Prefs {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
    const prefs = { ...DEFAULT_PREFS, ...saved };
    // A value from another version falls back to its default
    const known = (options: DropdownOption<any>[], key: keyof Prefs) => {
      if (!options.some((o) => o.value === prefs[key])) (prefs as any)[key] = DEFAULT_PREFS[key];
    };
    known(PERIODS, 'period');
    known(SHOW, 'show');
    known(COLORS, 'color');
    known(SIZES, 'size');
    known(NEXT, 'next');
    known(SORTS, 'sort');
    return prefs;
  } catch {
    return DEFAULT_PREFS;
  }
}

// ── Boxes ────────────────────────────────────────────────────────────────────

const UNIT = 24;
const BOX_GAP = 3;
const TOWER_WIDTH = 6 * UNIT + 5 * BOX_GAP;
/** Rows a tower shows before folding the rest into a "+N" */
const MAX_DONE_ROWS = 8;
const MAX_PENDING_ROWS = 10;
/** Rows of each group in the task lists before "Ver más" */
const LIST_STEP = 5;

const COLOR_DONE = 'hsl(var(--load-done))';
const COLOR_STARTED = 'hsl(var(--bento-blue))';
const COLOR_REVIEW = 'hsl(var(--bento-orange))';
const COLOR_TODO = 'hsl(var(--muted-foreground))';

function boxColor(item: LoadTask, by: Prefs['color']): string {
  if (by === 'priority') return PRIORITIES.find((p) => p.value === item.task.priority)?.color ?? COLOR_TODO;
  if (by === 'list') return item.list.color;
  return item.done ? COLOR_DONE : item.inReview ? COLOR_REVIEW : item.started ? COLOR_STARTED : COLOR_TODO;
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

function describe(item: LoadTask, nameOf: (id: string) => string): string {
  const { task } = item;
  const lines = [
    `${task.taskCode} · ${splitLeadingEmoji(item.list.name).label} · ${item.status?.name ?? 'Sin estado'}`,
    `Prioridad: ${PRIORITIES.find((p) => p.value === task.priority)?.label ?? task.priority}`,
  ];
  const effort = effortLevel(task.effort);
  if (effort) lines.push(`Esfuerzo: ${effort.label}`);
  if (item.progress !== null) {
    lines.push(`Subtareas: ${task.subtasks.filter((s) => s.isCompleted).length} de ${task.subtasks.length}`);
  }
  if (task.dueDate) lines.push(`Fecha límite: ${task.dueDate}${item.overdue ? ' (ya pasó)' : ''}`);
  if (item.blocked) lines.push('Espera a otra tarea');
  if (item.inReview) {
    const authors = task.assignees.map(nameOf).filter(Boolean).join(', ');
    lines.push(`Por revisar${authors ? `. Responsables: ${authors}` : ''}`);
  }
  if (item.people.length > 1) lines.push(`Compartida: ${item.people.map(nameOf).join(', ')}`);
  return lines.join('\n');
}

interface BoxProps {
  key?: React.Key;
  item: LoadTask;
  /** Whose tower it's in: the strip shows the other people */
  personId: string;
  users: Map<string, SystemUser>;
  prefs: Prefs;
  dimmed: boolean;
  selected: boolean;
  celebrate: boolean;
  onHover: (taskId: string | null) => void;
  onOpen: (taskId: string) => void;
}

function TaskBox({ item, personId, users, prefs, dimmed, selected, celebrate, onHover, onOpen }: BoxProps) {
  const { task, done, progress } = item;
  const units = boxUnits(task, prefs.size === 'effort');
  const color = boxColor(item, prefs.color);
  const others = item.people.filter((id) => id !== personId);
  const text = describe(item, (id) => users.get(id)?.name ?? '');
  return (
    <button
      type="button"
      data-box={task.id}
      onClick={() => onOpen(task.id)}
      onMouseEnter={() => onHover(task.id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(task.id)}
      onBlur={() => onHover(null)}
      data-tooltip-title={task.title}
      data-tooltip={text}
      aria-label={`${done ? 'Hecha' : 'Pendiente'}: ${task.title}. ${text.replace(/\n/g, '. ')}`}
      className={`relative shrink-0 rounded-[5px] overflow-hidden flex items-center justify-center cursor-pointer transition-[opacity,transform] duration-150 hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
        dimmed ? 'opacity-20' : ''
      } ${selected ? 'outline-2 outline-offset-1 outline-foreground' : ''} ${celebrate ? 'load-box-pop' : ''}`}
      style={{
        width: units * UNIT + (units - 1) * BOX_GAP,
        height: UNIT,
        // Done: a solid piece. Pending: a hollow one that its subtasks fill little by little.
        backgroundColor: done ? color : `color-mix(in srgb, ${color} 12%, hsl(var(--card)))`,
        boxShadow: done ? undefined : `inset 0 0 0 1.5px color-mix(in srgb, ${color} 65%, transparent)`,
      }}
    >
      {!done && !!progress && (
        <span
          className="absolute inset-x-0 bottom-0"
          style={{ height: `${progress * 100}%`, backgroundColor: `color-mix(in srgb, ${color} 45%, transparent)` }}
        />
      )}
      <span className={`relative ${others.length ? '-mt-1' : ''}`}>
        {done ? (
          <Check className="w-3 h-3 text-white" weight="bold" />
        ) : item.blocked ? (
          <LockKey className="w-3 h-3 text-foreground/70" weight="bold" />
        ) : item.overdue ? (
          <Clock className="w-3 h-3 text-foreground" weight="bold" />
        ) : item.inReview ? (
          <Eye className="w-3 h-3 text-foreground/70" weight="bold" />
        ) : null}
      </span>
      {others.length > 0 && (
        <span className="absolute inset-x-0 bottom-0 h-[6px] flex gap-px pt-px bg-card">
          {others.map((id) => (
            <span key={id} className="flex-1" style={{ backgroundColor: users.get(id)?.avatarColor }} />
          ))}
        </span>
      )}
    </button>
  );
}

function FoldedChip({ count, label, onClick }: { count: number; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full h-5 rounded-[5px] bg-secondary hover:bg-accent text-[10px] font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
      data-tooltip="Ver en la lista de abajo"
    >
      +{count} {label}
    </button>
  );
}

function ProgressBar({ value, className = 'h-1.5' }: { value: number; className?: string }) {
  return (
    <span className={`block w-full rounded-full overflow-hidden bg-muted ${className}`} aria-hidden="true">
      <span
        className="block h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none"
        style={{ width: `${value}%`, backgroundColor: COLOR_DONE }}
      />
    </span>
  );
}

// ── View ─────────────────────────────────────────────────────────────────────

export default function TeamLoad() {
  const { tasks, lists, users, logs, activeUser, locks, selectedTaskId, setSelectedTask, updateTask } = useProjectStore();
  const { toast } = useUI();

  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const setPref = <K extends keyof Prefs>(key: K, value: Prefs[K]) => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch { /* storage unavailable */ }
  };

  // Filters of this visit (they name people and lists of this project)
  const [person, setPerson] = useState('');
  const [listId, setListId] = useState('');
  const [priority, setPriority] = useState('');
  const [sharing, setSharing] = useState<'' | 'shared' | 'solo'>('');
  const filtered = !!(person || listId || priority || sharing);
  const clearFilters = () => {
    setPerson('');
    setListId('');
    setPriority('');
    setSharing('');
  };

  const [focusedPerson, setFocusedPerson] = useState<string | null>(activeUser?.id ?? null);
  /** Teammate whose tasks shared with the focused person are highlighted */
  const [partner, setPartner] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const detailRef = useRef<HTMLElement>(null);

  const userById = useMemo(() => new Map<string, SystemUser>(users.map((u) => [u.id, u])), [users]);
  const all = useMemo(() => buildLoadTasks(tasks, lists, logs, users), [tasks, lists, logs, users]);

  const items = useMemo(() => {
    const from = periodStart(prefs.period);
    return all.filter(
      (t) =>
        (!t.done || t.doneAt >= from) &&
        (!person || (person === UNASSIGNED ? t.people.length === 0 : t.people.includes(person))) &&
        (!listId || t.list.id === listId) &&
        (!priority || t.task.priority === priority) &&
        (!sharing || (sharing === 'shared') === t.people.length > 1) &&
        (prefs.unassigned || person === UNASSIGNED || t.people.length > 0)
    );
  }, [all, prefs.period, prefs.unassigned, person, listId, priority, sharing]);

  const columns = useMemo(() => {
    const pct = (g: PersonLoad) => percent(g.done.length, g.done.length + g.pending.length);
    return groupByPerson(items, users)
      .filter((g) => (person ? g.id === person : g.id !== UNASSIGNED || g.done.length + g.pending.length > 0))
      .sort((a, b) => {
        // The tasks nobody has always go last
        if (a.id === UNASSIGNED || b.id === UNASSIGNED) return a.id === UNASSIGNED ? 1 : -1;
        const byName =
          Number(b.id === activeUser?.id) - Number(a.id === activeUser?.id) || a.user!.name.localeCompare(b.user!.name);
        if (prefs.sort === 'pending') return b.pending.length - a.pending.length || byName;
        if (prefs.sort === 'progress') return pct(b) - pct(a) || byName;
        return byName;
      });
  }, [items, users, person, prefs.sort, activeUser?.id]);

  // Each shared task counts once for the team, though it's in several towers
  const done = items.filter((t) => t.done);
  const pending = items.filter((t) => !t.done);
  const shared = items.filter((t) => t.people.length > 1);
  const started = pending.filter((t) => t.started).length;
  const overdue = pending.filter((t) => t.overdue).length;
  const teamPercent = percent(done.length, items.length);

  const current = columns.find((c) => c.id === focusedPerson) ?? columns[0];
  const partners = useMemo(() => {
    const counts = new Map<string, number>();
    if (current && current.id !== UNASSIGNED) {
      for (const t of [...current.pending, ...current.done]) {
        for (const id of t.people) if (id !== current.id) counts.set(id, (counts.get(id) ?? 0) + 1);
      }
    }
    return [...counts].sort((a, b) => b[1] - a[1]);
  }, [current]);
  const activePartner = partner && partners.some(([id]) => id === partner) ? partner : null;

  const focusPerson = (id: string, scroll = false) => {
    setFocusedPerson(id);
    setPartner(null);
    if (scroll) detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  // ── Highlighting: a shared task lights up in every tower it's in ──
  const hoveredItem = hovered ? items.find((t) => t.task.id === hovered) : undefined;
  const isDimmed = (item: LoadTask): boolean => {
    if (hoveredItem && hoveredItem.people.length > 1) return item.task.id !== hoveredItem.task.id;
    if (activePartner && current) return !(item.people.includes(activePartner) && item.people.includes(current.id));
    return false;
  };

  const chartRef = useRef<HTMLDivElement>(null);
  const [link, setLink] = useState<{ d: string; width: number; height: number } | null>(null);
  const linkedId = hoveredItem && hoveredItem.people.length > 1 ? hoveredItem.task.id : null;
  useLayoutEffect(() => {
    const chart = chartRef.current;
    if (!linkedId || !chart) {
      setLink(null);
      return;
    }
    const base = chart.getBoundingClientRect();
    const points = Array.from(chart.querySelectorAll<HTMLElement>('[data-box]'))
      .filter((el) => el.dataset.box === linkedId)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2 - base.left, y: r.top - base.top };
      })
      .sort((a, b) => a.x - b.x);
    if (points.length < 2) {
      setLink(null);
      return;
    }
    const d = points
      .slice(1)
      .map((p, i) => {
        const from = points[i];
        const top = Math.max(2, Math.min(from.y, p.y) - 32);
        return `M${from.x},${from.y} C${from.x},${top} ${p.x},${top} ${p.x},${p.y}`;
      })
      .join(' ');
    setLink({ d, width: chart.scrollWidth, height: chart.scrollHeight });
  }, [linkedId, columns, prefs]);

  // ── A task that becomes done (here, in its panel or by a teammate) drops into place ──
  const [celebrated, setCelebrated] = useState<Set<string>>(new Set());
  const knownDone = useRef<Set<string> | null>(null);
  useEffect(() => {
    const now = new Set(all.filter((t) => t.done).map((t) => t.task.id));
    const before = knownDone.current;
    knownDone.current = now;
    if (!before) return;
    const fresh = [...now].filter((id) => !before.has(id));
    if (fresh.length) setCelebrated(new Set(fresh));
  }, [all]);
  useEffect(() => {
    if (!celebrated.size) return;
    const timer = setTimeout(() => setCelebrated(new Set()), 1500);
    return () => clearTimeout(timer);
  }, [celebrated]);

  const isLockedByOther = (taskId: string) => {
    const lock = locks[taskId];
    return !!lock && Date.now() < lock.expiresAt && lock.userId !== activeUser?.id;
  };

  const toggleDone = async (item: LoadTask) => {
    const target = item.list.statuses.find((s) => s.isCompleted !== item.done);
    if (!target || saving) return;
    setSaving(item.task.id);
    try {
      await updateTask({ ...item.task, statusId: target.id });
      if (!item.done) toast(`¡Hecha! ${item.task.title}`, 'success');
    } catch {
      toast('No se pudo cambiar el estado de la tarea', 'error');
    } finally {
      setSaving(null);
    }
  };

  const rowProps = (item: LoadTask) => ({
    item,
    personId: current?.id ?? '',
    users: userById,
    selected: selectedTaskId === item.task.id,
    locked: isLockedByOther(item.task.id) || saving === item.task.id,
    onHover: setHovered,
    onOpen: setSelectedTask,
    onToggle: toggleDone,
  });

  const personOptions: DropdownOption<string>[] = [
    { value: '', label: 'Todo el equipo' },
    ...[...users]
      .sort((a, b) => Number(b.id === activeUser?.id) - Number(a.id === activeUser?.id) || a.name.localeCompare(b.name))
      .map((u) => ({
        value: u.id,
        label: u.id === activeUser?.id ? `Solo yo (${u.name})` : u.name,
        icon: <UserAvatar user={u} className="w-4 h-4 text-[8px]" />,
      })),
    { value: UNASSIGNED, label: 'Sin asignar', separatorBefore: true },
  ];
  const filterMenu = { align: 'left' as const, optionClassName: 'py-1.5', menuClassName: 'w-52 max-h-72 overflow-y-auto' };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 bg-background">
      {/* A container: with a task open beside it, the view is narrower than the window */}
      <div className="@container max-w-6xl mx-auto space-y-5 animate-fade-in">
        <header>
          <h1 className="text-xl sm:text-2xl font-black text-foreground font-heading flex items-center gap-2">
            <UsersThree className="w-6 h-6 shrink-0" /> Carga del equipo
          </h1>
          <p className="text-muted-foreground text-xs mt-1.5 leading-normal">
            Cada caja es una tarea. Las pendientes están vacías y se vuelven sólidas al completarlas. Haz clic en una caja para
            abrirla, o en una persona para ver su lista.
          </p>
        </header>

        {/* Filters: one row, for everything below */}
        <div className="flex flex-wrap items-center gap-2">
          <Dropdown {...filterMenu} ariaLabel="Periodo de las tareas hechas" value={prefs.period} options={PERIODS} onChange={(v) => setPref('period', v)} />
          <Dropdown {...filterMenu} ariaLabel="Qué tareas mostrar" value={prefs.show} options={SHOW} onChange={(v) => setPref('show', v)} />
          <Dropdown {...filterMenu} ariaLabel="Persona" value={person} options={personOptions} onChange={setPerson} />
          <Dropdown
            {...filterMenu}
            ariaLabel="Lista"
            value={listId}
            options={[
              { value: '', label: 'Todas las listas' },
              ...lists.map((l) => ({
                value: l.id,
                label: l.name,
                icon: splitLeadingEmoji(l.name).icon ? undefined : (
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: l.color }} />
                ),
              })),
            ]}
            onChange={setListId}
          />
          <Dropdown
            {...filterMenu}
            ariaLabel="Prioridad"
            value={priority}
            options={[{ value: '', label: 'Toda prioridad' }, ...PRIORITIES.map((p) => ({ value: p.value as string, label: `Prioridad ${p.label.toLowerCase()}` }))]}
            onChange={setPriority}
          />
          <Dropdown
            {...filterMenu}
            ariaLabel="Compartidas o individuales"
            value={sharing}
            options={[
              { value: '' as const, label: 'Compartidas o no' },
              { value: 'shared' as const, label: 'Solo compartidas' },
              { value: 'solo' as const, label: 'Solo individuales' },
            ]}
            onChange={setSharing}
          />
          {filtered && (
            <button
              type="button"
              onClick={clearFilters}
              className="h-8 px-2 rounded-lg text-[11px] font-semibold text-muted-foreground hover:text-foreground hover:bg-accent flex items-center gap-1 transition-colors cursor-pointer"
            >
              <X className="w-3 h-3" /> Quitar filtros
            </button>
          )}
          <SettingsMenu prefs={prefs} setPref={setPref} />
        </div>

        {/* Figures */}
        {prefs.figures && (
          <div className="grid grid-cols-2 @2xl:grid-cols-4 gap-3">
            <Stat label="Avance" value={`${teamPercent}%`}>
              <ProgressBar value={teamPercent} />
            </Stat>
            <Stat label="Hechas" value={done.length}>
              {PERIOD_NOTES[prefs.period]}
            </Stat>
            <Stat label="Pendientes" value={pending.length}>
              {[`${started} en curso`, overdue ? `${overdue} con fecha pasada` : ''].filter(Boolean).join(' · ')}
            </Stat>
            <Stat label="Compartidas" value={shared.length}>
              {plural(shared.filter((t) => t.done).length, 'hecha', 'hechas')} en equipo
            </Stat>
          </div>
        )}

        {/* Towers */}
        <section aria-label="Tareas por persona" className="bg-card border border-border rounded-2xl shadow-card">
          <Legend prefs={prefs} lists={lists.filter((l) => items.some((t) => t.list.id === l.id))} hasShared={shared.length > 0} hasReview={pending.some((t) => t.inReview)} />
          {items.length === 0 && (
            <p className="px-5 pt-6 text-xs text-muted-foreground text-center">
              {all.length === 0 ? 'Todavía no hay tareas en el proyecto.' : 'No hay tareas con estos filtros.'}
            </p>
          )}
          <div className="overflow-x-auto">
            <div ref={chartRef} className="relative flex items-end gap-3 w-max min-w-full px-4 pt-10 pb-4">
              {columns.map((c) => (
                <PersonColumn
                  key={c.id}
                  load={c}
                  prefs={prefs}
                  isMe={c.id === activeUser?.id}
                  active={c.id === current?.id}
                  onSelect={(scroll) => focusPerson(c.id, scroll)}
                  renderBox={(item) => (
                    <TaskBox
                      key={item.task.id}
                      item={item}
                      personId={c.id}
                      users={userById}
                      prefs={prefs}
                      dimmed={isDimmed(item)}
                      selected={selectedTaskId === item.task.id}
                      celebrate={celebrated.has(item.task.id)}
                      onHover={setHovered}
                      onOpen={setSelectedTask}
                    />
                  )}
                />
              ))}
              {link && (
                <svg className="absolute left-0 top-0 pointer-events-none" width={link.width} height={link.height} aria-hidden="true">
                  <path d={link.d} fill="none" stroke="hsl(var(--foreground))" strokeWidth={2} strokeLinecap="round" />
                </svg>
              )}
            </div>
          </div>
        </section>

        {/* The chosen person's tasks, by name */}
        {current && (
          <section ref={detailRef} className="bg-card border border-border rounded-2xl shadow-card p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <PersonAvatar user={current.user} className="w-7 h-7 text-xs" />
              <h2 className="text-sm font-bold text-foreground font-heading">
                {current.id === activeUser?.id ? 'Tus tareas' : current.user ? `Tareas de ${current.user.name}` : 'Tareas sin asignar'}
              </h2>
              {partners.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto">
                  <span className="text-[10px] text-muted-foreground">Comparte con</span>
                  {partners.map(([id, count]) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={activePartner === id}
                      onClick={() => setPartner(activePartner === id ? null : id)}
                      data-tooltip={`Resaltar ${count === 1 ? 'la tarea que comparten' : `las ${count} tareas que comparten`}`}
                      className={`flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-full border text-[10px] font-semibold transition-colors cursor-pointer ${
                        activePartner === id
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-secondary text-foreground border-border hover:bg-accent'
                      }`}
                    >
                      <UserAvatar user={userById.get(id)} className="w-4 h-4 text-[8px]" />
                      {userById.get(id)?.name.split(' ')[0]} · {count}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className={`grid gap-5 ${prefs.show === 'both' ? '@3xl:grid-cols-2' : ''}`}>
              {prefs.show !== 'done' && (
                <TaskGroup
                  key={`p-${current.id}`}
                  title="Pendientes"
                  items={activePartner ? current.pending.filter((t) => t.people.includes(activePartner)) : current.pending}
                  empty={
                    current.done.length > 0 ? (
                      <span className="flex items-center gap-1.5 text-foreground font-semibold">
                        <Confetti className="w-4 h-4" weight="fill" style={{ color: COLOR_DONE }} /> ¡Todo hecho! No queda nada pendiente aquí.
                      </span>
                    ) : (
                      'Nada pendiente.'
                    )
                  }
                  highlightFirst
                  rowProps={rowProps}
                />
              )}
              {prefs.show !== 'pending' && (
                <TaskGroup
                  key={`d-${current.id}`}
                  title="Hechas"
                  items={activePartner ? current.done.filter((t) => t.people.includes(activePartner)) : current.done}
                  empty="Aún no hay tareas hechas en este periodo."
                  rowProps={rowProps}
                />
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

// ── Pieces ───────────────────────────────────────────────────────────────────

function Stat({ label, value, children }: { label: string; value: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="bg-card border border-border rounded-2xl p-4 shadow-card">
      <div className="text-[11px] font-semibold text-muted-foreground">{label}</div>
      <div className="text-2xl font-bold text-foreground mt-0.5">{value}</div>
      <div className="text-[10px] text-muted-foreground mt-1.5">{children}</div>
    </div>
  );
}

function PersonAvatar({ user, className }: { user: SystemUser | null; className: string }) {
  if (user) return <UserAvatar user={user} className={className} />;
  return (
    <span className={`rounded-full bg-muted text-muted-foreground inline-flex items-center justify-center shrink-0 ${className}`}>
      <UserCircleDashed className="w-2/3 h-2/3" />
    </span>
  );
}

interface PersonColumnProps {
  key?: React.Key;
  load: PersonLoad;
  prefs: Prefs;
  isMe: boolean;
  active: boolean;
  onSelect: (scroll: boolean) => void;
  renderBox: (item: LoadTask) => React.ReactNode;
}

/** A person's tower: the done tasks are its base and the pending ones go on top. */
function PersonColumn({ load, prefs, isMe, active, onSelect, renderBox }: PersonColumnProps) {
  const byEffort = prefs.size === 'effort';
  const nextPending = prefs.next ? load.pending.slice(0, prefs.next) : load.pending;
  const pendingRows = packRows(prefs.show === 'done' ? [] : nextPending, byEffort, MAX_PENDING_ROWS);
  const doneRows = packRows(prefs.show === 'pending' ? [] : load.done, byEffort, MAX_DONE_ROWS);
  const morePending = prefs.show === 'done' ? 0 : pendingRows.hidden + load.pending.length - nextPending.length;
  const total = load.done.length + load.pending.length;
  const pct = percent(load.done.length, total);
  const name = load.user ? load.user.name : 'Sin asignar';

  const renderRow = (row: LoadTask[], i: number) => (
    <div key={i} className="flex" style={{ gap: BOX_GAP }}>
      {row.map(renderBox)}
    </div>
  );

  return (
    <div className="flex flex-col items-center shrink-0 mx-auto" style={{ width: TOWER_WIDTH }}>
      <div className="flex flex-col w-full" style={{ gap: BOX_GAP }}>
        {morePending > 0 && <FoldedChip count={morePending} label={morePending === 1 ? 'pendiente' : 'pendientes'} onClick={() => onSelect(true)} />}
        {/* The next task to do rests on the done ones */}
        {[...pendingRows.rows].reverse().map(renderRow)}
        {pendingRows.rows.length > 0 && doneRows.rows.length > 0 && <span className="h-1" />}
        {doneRows.rows.map(renderRow)}
        {doneRows.hidden > 0 && <FoldedChip count={doneRows.hidden} label={doneRows.hidden === 1 ? 'hecha' : 'hechas'} onClick={() => onSelect(true)} />}
        {total === 0 && <span className="text-[10px] text-muted-foreground text-center pb-1">Sin tareas</span>}
      </div>
      <span className="w-full h-px bg-border mt-1.5" />
      <button
        type="button"
        onClick={() => onSelect(false)}
        aria-pressed={active}
        aria-label={`${name}: ${plural(load.done.length, 'hecha', 'hechas')}, ${plural(load.pending.length, 'pendiente', 'pendientes')}, ${pct}%`}
        className={`w-full mt-1.5 p-2 rounded-xl flex flex-col items-center gap-1 transition-colors cursor-pointer ${active ? 'bg-secondary' : 'hover:bg-accent/60'}`}
      >
        <PersonAvatar user={load.user} className="w-11 h-11 text-base" />
        <span className="text-xs font-bold text-foreground truncate max-w-full">{isMe ? `${name} (yo)` : name}</span>
        {prefs.figures && (
          <>
            <ProgressBar value={pct} />
            <span className="text-[10px] text-muted-foreground">
              <strong className="text-foreground">{pct}%</strong> · {load.done.length} de {total}
            </span>
          </>
        )}
      </button>
    </div>
  );
}

function Legend({ prefs, lists, hasShared, hasReview }: { prefs: Prefs; lists: { id: string; name: string; color: string }[]; hasShared: boolean; hasReview: boolean }) {
  const solid = (color: string) => <span className="w-3 h-3 rounded-[3px] shrink-0" style={{ backgroundColor: color }} />;
  const hollow = (color: string) => (
    <span
      className="w-3 h-3 rounded-[3px] shrink-0"
      style={{
        backgroundColor: `color-mix(in srgb, ${color} 12%, transparent)`,
        boxShadow: `inset 0 0 0 1.5px color-mix(in srgb, ${color} 65%, transparent)`,
      }}
    />
  );
  const entries: [React.ReactNode, string][] =
    prefs.color === 'state'
      ? [
          [solid(COLOR_DONE), 'Hecha'],
          [hollow(COLOR_STARTED), 'En curso'],
          [hollow(COLOR_TODO), 'Por empezar'],
        ]
      : [
          [solid(COLOR_TODO), 'Sólida: hecha'],
          [hollow(COLOR_TODO), 'Vacía: pendiente'],
          ...(prefs.color === 'priority'
            ? PRIORITIES.map((p): [React.ReactNode, string] => [solid(p.color), p.label])
            : lists.map((l): [React.ReactNode, string] => [solid(l.color), splitLeadingEmoji(l.name).label])),
        ];
  if (hasShared) {
    entries.push([
      <span className="w-3 h-3 rounded-[3px] shrink-0 bg-muted overflow-hidden flex items-end">
        <span className="flex-1 h-[5px] bg-bento-orange" />
        <span className="flex-1 h-[5px] bg-bento-blue" />
      </span>,
      'Compartida (color de la otra persona)',
    ]);
  }
  if (hasReview) {
    entries.push([
      <Eye className="w-3 h-3 shrink-0" weight="bold" style={{ color: prefs.color === 'state' ? COLOR_REVIEW : undefined }} />,
      'Por revisar',
    ]);
  }
  entries.push([<Clock className="w-3 h-3 text-foreground shrink-0" weight="bold" />, 'Fecha pasada']);
  entries.push([<LockKey className="w-3 h-3 text-foreground/70 shrink-0" weight="bold" />, 'Espera a otra']);
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5 px-4 sm:px-5 pt-4 text-[10px] text-muted-foreground">
      {entries.map(([key, label]) => (
        <span key={label} className="flex items-center gap-1.5">
          {key}
          {label}
        </span>
      ))}
    </div>
  );
}

interface TaskRowProps {
  key?: React.Key;
  item: LoadTask;
  personId: string;
  users: Map<string, SystemUser>;
  selected: boolean;
  locked: boolean;
  isNext?: boolean;
  onHover: (taskId: string | null) => void;
  onOpen: (taskId: string) => void;
  onToggle: (item: LoadTask) => void;
}

function TaskRow({ item, personId, users, selected, locked, isNext, onHover, onOpen, onToggle }: TaskRowProps) {
  const { task, done } = item;
  const others = item.people.filter((id) => id !== personId);
  return (
    <li
      onMouseEnter={() => onHover(task.id)}
      onMouseLeave={() => onHover(null)}
      className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl border border-border transition-colors ${
        selected ? 'bg-accent' : isNext ? 'bg-secondary' : 'hover:bg-accent/60'
      }`}
    >
      <button
        type="button"
        disabled={locked}
        onClick={() => onToggle(item)}
        aria-label={done ? `Volver a dejar pendiente: ${task.title}` : `Marcar como hecha: ${task.title}`}
        data-tooltip={done ? 'Volver a dejar pendiente' : 'Marcar como hecha'}
        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all hover:scale-105 active:scale-95 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
          done ? 'text-white' : 'text-transparent hover:text-muted-foreground'
        }`}
        style={done ? { backgroundColor: COLOR_DONE } : { boxShadow: 'inset 0 0 0 1.5px hsl(var(--muted-foreground) / 0.6)' }}
      >
        <Check className="w-3 h-3" weight="bold" />
      </button>
      <button type="button" onClick={() => onOpen(task.id)} className="flex-1 min-w-0 text-left cursor-pointer">
        {isNext && (
          <span className="flex items-center gap-1 text-[10px] font-bold text-bento-blue">
            <ArrowRight className="w-3 h-3" weight="bold" /> Siguiente
          </span>
        )}
        <span className={`block text-xs font-semibold truncate ${done ? 'text-muted-foreground' : 'text-foreground'}`}>{task.title}</span>
        <span className="block text-[10px] text-muted-foreground truncate">
          {[
            task.taskCode,
            item.status?.name,
            task.dueDate && !done ? (item.overdue ? `Fecha pasada: ${task.dueDate}` : `Para el ${task.dueDate}`) : '',
            item.inReview ? 'Por revisar' : '',
            item.blocked ? 'Espera a otra tarea' : '',
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </button>
      {!done && (
        <span className="hidden sm:inline-flex shrink-0">
          <EffortBadge effort={task.effort} compact />
        </span>
      )}
      {others.length > 0 && (
        <span className="flex gap-0.5 shrink-0" data-tooltip={`Compartida con ${others.map((id) => users.get(id)?.name).join(', ')}`}>
          {others.slice(0, 3).map((id) => (
            <UserAvatar key={id} user={users.get(id)} className="w-4 h-4 text-[8px]" />
          ))}
          {others.length > 3 && <span className="text-[10px] text-muted-foreground">+{others.length - 3}</span>}
        </span>
      )}
    </li>
  );
}

interface TaskGroupProps {
  key?: React.Key;
  title: string;
  items: LoadTask[];
  empty: React.ReactNode;
  highlightFirst?: boolean;
  rowProps: (item: LoadTask) => Omit<TaskRowProps, 'isNext' | 'key'>;
}

/** A few tasks at a time: the whole list at once is what this view avoids. */
function TaskGroup({ title, items, empty, highlightFirst, rowProps }: TaskGroupProps) {
  const [limit, setLimit] = useState(LIST_STEP);
  const rest = items.length - limit;
  return (
    <div className="min-w-0">
      <h3 className="text-xs font-bold text-foreground mb-2">
        {title} <span className="text-muted-foreground font-semibold">({items.length})</span>
      </h3>
      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground px-2.5 py-2">{empty}</p>
      ) : (
        <ul className="space-y-1">
          {items.slice(0, limit).map((item, i) => (
            <TaskRow key={item.task.id} {...rowProps(item)} isNext={highlightFirst && i === 0 && !item.blocked} />
          ))}
        </ul>
      )}
      {(rest > 0 || limit > LIST_STEP) && (
        <button
          type="button"
          onClick={() => setLimit(rest > 0 ? limit + LIST_STEP * 2 : LIST_STEP)}
          className="mt-1.5 px-2.5 py-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
        >
          {rest > 0 ? `Ver ${Math.min(rest, LIST_STEP * 2)} más` : 'Ver menos'}
        </button>
      )}
    </div>
  );
}

function SettingsMenu({ prefs, setPref }: { prefs: Prefs; setPref: <K extends keyof Prefs>(key: K, value: Prefs[K]) => void }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const field = <K extends 'color' | 'size' | 'next' | 'sort'>(label: string, key: K, options: DropdownOption<Prefs[K]>[]) => (
    <div className="space-y-1">
      <span className="block text-[10px] font-semibold text-muted-foreground">{label}</span>
      <Dropdown
        value={prefs[key]}
        options={options}
        onChange={(v) => setPref(key, v)}
        align="left"
        className="w-full"
        menuClassName="w-full"
        optionClassName="py-1.5"
        ariaLabel={label}
      />
    </div>
  );
  const toggle = (label: string, key: 'figures' | 'unassigned') => (
    <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
      <input type="checkbox" className="app-checkbox w-4 h-4" checked={prefs[key]} onChange={(e) => setPref(key, e.target.checked)} />
      {label}
    </label>
  );

  return (
    <div ref={rootRef} className="relative sm:ml-auto">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="h-8 px-2.5 rounded-lg bg-card border border-border text-[11px] font-semibold text-foreground hover:bg-accent flex items-center gap-1.5 transition-colors cursor-pointer"
      >
        <SlidersHorizontal className="w-3.5 h-3.5" /> Ajustar gráfica
      </button>
      {open && (
        <div className="absolute left-0 sm:left-auto sm:right-0 top-full mt-1 w-64 p-3 space-y-3 bg-popover border border-border rounded-xl shadow-card-hover z-40">
          {field('Pendientes por persona', 'next', NEXT)}
          {field('Color de las cajas', 'color', COLORS)}
          {field('Tamaño de las cajas', 'size', SIZES)}
          {field('Orden de las personas', 'sort', SORTS)}
          <div className="space-y-2 pt-1">
            {toggle('Cifras y porcentajes', 'figures')}
            {toggle('Tareas sin asignar', 'unassigned')}
          </div>
        </div>
      )}
    </div>
  );
}
