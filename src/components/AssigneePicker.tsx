/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Inline editor of a task's people for the task list, Kanban and table views: the avatars
 * of its assignees and reviewers (faded: the group whose turn it isn't) plus a (+) button
 * (shown on row hover, always on touch screens) that opens a checklist of the team. Each
 * toggle saves immediately.
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Check, Eye, MagnifyingGlass } from '@phosphor-icons/react';
import { useProjectStore } from '../store';
import { useUI } from '../lib/ui';
import { isReviewStatus, taskTurn } from '../lib/review';
import type { Task } from '../types';
import { UserAvatar, isBlobatar, stackMargin } from './UserAvatar';

const POPOVER_WIDTH = 224;
const POPOVER_MAX_HEIGHT = 280;
const POPOVER_GAP = 4;
/** Show a filter box once the team is big enough to need one. */
const SEARCH_THRESHOLD = 6;

type Role = 'assignees' | 'reviewers';
const ROLES: { value: Role; label: string }[] = [
  { value: 'assignees', label: 'Responsables' },
  { value: 'reviewers', label: 'Revisores' },
];
const peopleOf = (task: Task): Record<Role, string[]> => ({ assignees: task.assignees, reviewers: task.reviewers ?? [] });

interface AssigneePickerProps {
  task: Task;
  /** 'sm' for Kanban cards, 'md' for list rows and the table. */
  size?: 'sm' | 'md';
  /** e.g. while another user is editing the task. */
  disabled?: boolean;
  /** Text shown when nobody is assigned (the table shows "Libre"). */
  emptyLabel?: string;
}

export default function AssigneePicker({ task, size = 'md', disabled = false, emptyLabel }: AssigneePickerProps) {
  const users = useProjectStore((s) => s.users);
  const list = useProjectStore((s) => s.lists.find((l) => l.id === task.listId));
  const updateTask = useProjectStore((s) => s.updateTask);
  const { toast } = useUI();

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  // Local selection so quick successive toggles don't read a not-yet-saved task.
  const [selected, setSelected] = useState(() => peopleOf(task));
  const [role, setRole] = useState<Role>('assignees');
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    if (!open) setSelected(peopleOf(task));
  }, [open, task.assignees, task.reviewers]);

  // Position next to the (+) button; open upwards when there's no room below.
  useLayoutEffect(() => {
    if (!open || !buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - POPOVER_WIDTH - 8));
    const spaceBelow = window.innerHeight - rect.bottom;
    if (spaceBelow < POPOVER_MAX_HEIGHT + POPOVER_GAP && rect.top > spaceBelow) {
      setPos({ bottom: window.innerHeight - rect.top + POPOVER_GAP, left });
    } else {
      setPos({ top: rect.bottom + POPOVER_GAP, left });
    }
  }, [open]);

  // Close on outside click, Escape, or when the page scrolls/resizes under it.
  useEffect(() => {
    if (!open) return;
    const close = () => { setOpen(false); setQuery(''); };
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (popoverRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      close();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    const onScroll = (e: Event) => {
      if (popoverRef.current?.contains(e.target as Node)) return;
      close();
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  const visibleUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? users.filter((u) => u.name.toLowerCase().includes(q)) : users;
  }, [users, query]);

  const toggle = (userId: string) => {
    const next = selected[role].includes(userId) ? selected[role].filter((id) => id !== userId) : [...selected[role], userId];
    setSelected({ ...selected, [role]: next });
    // Saves run one after another so the last toggle always wins.
    saveQueue.current = saveQueue.current
      .then(async () => {
        const current = useProjectStore.getState().tasks.find((t) => t.id === task.id);
        if (current) await updateTask({ ...current, [role]: next });
      })
      .catch(() => toast(role === 'reviewers' ? 'No se pudo actualizar los revisores' : 'No se pudo actualizar los responsables', 'error'));
  };

  const shown = open ? selected : peopleOf(task);
  const withReview = !!list?.statuses.some(isReviewStatus) || shown.reviewers.length > 0;
  const activeLabel = ROLES.find((r) => r.value === role)!.label;
  const buttonLabel = withReview ? 'Asignar responsables y revisores' : 'Asignar responsables';
  const turn = taskTurn(shown, list?.statuses.find((s) => s.id === task.statusId), new Set(users.map((u) => u.id)));
  const groups = ROLES.map((r) => ({
    ...r,
    people: shown[r.value].map((id) => users.find((u) => u.id === id)).filter((u): u is NonNullable<typeof u> => !!u),
  })).filter((g) => g.people.length > 0);
  const avatarClass = size === 'sm'
    ? 'w-4 h-4 border text-[7px]'
    : 'w-5 h-5 border-2 text-[8px]';
  const plusClass = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';

  return (
    // Stop clicks here from opening the task (row/card click handlers).
    <div className="inline-flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
      {groups.map((group) => (
        <div
          key={group.value}
          role="group"
          aria-label={group.label}
          className={`flex items-center transition-opacity ${turn.people.length > 0 && turn.role !== group.value ? 'opacity-40' : ''}`}
        >
          {group.value === 'reviewers' && <Eye className="w-3 h-3 mr-0.5 text-muted-foreground shrink-0" />}
          {group.people.map((u, i, people) => (
            <UserAvatar
              key={u.id}
              user={u}
              className={`${avatarClass} border-card ${stackMargin(i, isBlobatar(people[i - 1]), isBlobatar(u), size === 'sm' ? '-ml-1' : '-ml-1.5')}`}
              data-tooltip={group.value === 'reviewers' ? `${u.name} (revisa)` : u.name}
            />
          ))}
        </div>
      ))}
      {groups.length === 0 && emptyLabel && (
        <span className="text-[10px] text-muted-foreground italic">{emptyLabel}</span>
      )}
      {!disabled && (
        <button
          ref={buttonRef}
          type="button"
          onClick={() => { setRole('assignees'); setOpen((o) => !o); }}
          draggable={false}
          aria-label={buttonLabel}
          aria-expanded={open}
          data-tooltip={buttonLabel}
          className={`${plusClass} rounded-full border border-dashed border-muted-foreground/50 text-muted-foreground hover:text-foreground hover:border-foreground hover:bg-accent flex items-center justify-center shrink-0 transition-opacity cursor-pointer focus-visible:opacity-100 pointer-coarse:opacity-100 ${
            open ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          <Plus className={size === 'sm' ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
        </button>
      )}

      {open && pos && createPortal(
        <div
          ref={popoverRef}
          role="dialog"
          aria-label={withReview ? 'Responsables y revisores' : 'Responsables'}
          // Portal events still bubble through React ancestors (row/card clicks).
          onClick={(e) => e.stopPropagation()}
          style={{ position: 'fixed', top: pos.top, bottom: pos.bottom, left: pos.left, width: POPOVER_WIDTH, maxHeight: POPOVER_MAX_HEIGHT, zIndex: 9999 }}
          className="bg-card border border-border rounded-xl shadow-card-hover py-1.5 flex flex-col animate-fade-in font-body"
        >
          {withReview ? (
            <div className="flex gap-1 px-2 pt-0.5 pb-1.5 shrink-0">
              {ROLES.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  aria-pressed={role === r.value}
                  onClick={() => setRole(r.value)}
                  className={`flex-1 px-1.5 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                    role === r.value ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:text-foreground hover:bg-accent'
                  }`}
                >
                  {r.label}{selected[r.value].length > 0 && ` (${selected[r.value].length})`}
                </button>
              ))}
            </div>
          ) : (
            <div className="px-3 py-1.5 shrink-0">
              <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Responsables</span>
            </div>
          )}
          {users.length > SEARCH_THRESHOLD && (
            <div className="px-2 pb-1.5 shrink-0">
              <div className="flex items-center gap-1.5 bg-secondary border border-input rounded-lg px-2">
                <MagnifyingGlass className="w-3 h-3 text-muted-foreground shrink-0" />
                <input
                  autoFocus
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar…"
                  className="w-full bg-transparent py-1 text-xs text-foreground placeholder-muted-foreground focus:outline-none"
                />
              </div>
            </div>
          )}
          <div className="overflow-y-auto" role="group" aria-label={activeLabel}>
            {visibleUsers.map((u) => {
              const checked = selected[role].includes(u.id);
              return (
                <button
                  key={u.id}
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={checked}
                  onClick={() => toggle(u.id)}
                  className="w-full flex items-center gap-2.5 px-3 py-1.5 text-left hover:bg-accent transition-colors cursor-pointer"
                >
                  <span className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                    checked ? 'bg-primary border-primary text-primary-foreground' : 'border-border'
                  }`}>
                    {checked && <Check className="w-2.5 h-2.5" weight="bold" />}
                  </span>
                  <UserAvatar user={u} className="w-5 h-5 text-[8px]" />
                  <span className="text-xs text-foreground truncate">{u.name}</span>
                </button>
              );
            })}
            {visibleUsers.length === 0 && (
              <p className="px-3 py-2 text-[10px] text-muted-foreground text-center">
                {users.length === 0 ? 'No hay miembros en el equipo.' : 'Sin resultados.'}
              </p>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
