/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Data behind the team workload view (components/TeamLoad): which tasks each person
 * has, done and pending, in what order, and how their boxes are arranged in a tower.
 * Nothing here is stored: it all comes from the tasks, the lists and the activity log.
 */
import type { SystemUser, Task, TaskActivityLog, TaskList, TaskStatus } from '../types';
import { effortLevel } from './effort';
import { taskTurn } from './review';

/** Column of the tasks nobody has (or whose people left the project). */
export const UNASSIGNED = '__unassigned__';

export interface LoadTask {
  task: Task;
  list: TaskList;
  status?: TaskStatus;
  done: boolean;
  /** Pending, but already moved out of the first status of its list */
  started: boolean;
  /** When it was completed (0: unknown) */
  doneAt: number;
  overdue: boolean;
  /** Waits for a task that isn't done yet */
  blocked: boolean;
  /** It's with its reviewers, waiting for their review */
  inReview: boolean;
  /** Who has it now (lib/review), of those still in the project */
  people: string[];
  /** Completed share of its subtasks (0-1); null without subtasks */
  progress: number | null;
}

export interface PersonLoad {
  /** User id, or UNASSIGNED */
  id: string;
  user: SystemUser | null;
  /** Newest first */
  done: LoadTask[];
  /** What to do next, first */
  pending: LoadTask[];
}

export type LoadPeriod = 'today' | '7' | '30' | '90' | 'all';

/** YYYY-MM-DD in local time, like the due dates. */
export function localDay(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** Start of a period, counting today as one of its days. */
export function periodStart(period: LoadPeriod, now = new Date()): number {
  if (period === 'all') return 0;
  const days = period === 'today' ? 1 : Number(period);
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1)).getTime();
}

/**
 * Tasks don't store when they were completed: it's their last status change in the
 * activity log (or their last edit, if the log no longer has it).
 */
function lastStatusChanges(logs: TaskActivityLog[]): Map<string, number> {
  const at = new Map<string, number>();
  for (const log of logs) {
    if (!log.action.startsWith('cambió el estado')) continue;
    if (log.timestamp > (at.get(log.taskId) ?? 0)) at.set(log.taskId, log.timestamp);
  }
  return at;
}

export function buildLoadTasks(
  tasks: Task[],
  lists: TaskList[],
  logs: TaskActivityLog[],
  users: SystemUser[],
  now = new Date()
): LoadTask[] {
  const listById = new Map(lists.map((l) => [l.id, l]));
  const userIds = new Set(users.map((u) => u.id));
  const changes = lastStatusChanges(logs);
  const today = localDay(now);
  const statusOf = (t: Task) => listById.get(t.listId)?.statuses.find((s) => s.id === t.statusId);
  const pendingIds = new Set(tasks.filter((t) => listById.has(t.listId) && !statusOf(t)?.isCompleted).map((t) => t.id));

  const result: LoadTask[] = [];
  for (const task of tasks) {
    const list = listById.get(task.listId);
    if (!list) continue;
    const status = statusOf(task);
    const done = !!status?.isCompleted;
    const subtasks = task.subtasks ?? [];
    const turn = taskTurn(task, status, userIds);
    result.push({
      task,
      list,
      status,
      done,
      started: !done && !!status && list.statuses[0]?.id !== status.id,
      doneAt: done ? changes.get(task.id) ?? task.lastEditedAt ?? 0 : 0,
      overdue: !done && !!task.dueDate && task.dueDate < today,
      blocked: !done && (task.dependencies ?? []).some((id) => pendingIds.has(id)),
      inReview: turn.role === 'reviewers',
      people: turn.people,
      progress: subtasks.length ? subtasks.filter((s) => s.isCompleted).length / subtasks.length : null,
    });
  }
  return result;
}

const PRIORITY_RANK: Record<Task['priority'], number> = { urgent: 0, high: 1, medium: 2, low: 3 };

/**
 * What to do next: overdue or due within three days, then what's already started, then
 * by priority and date. What waits for another task goes last.
 */
export function compareNext(now = new Date()) {
  const soon = localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 3));
  const isSoon = (t: LoadTask) => !!t.task.dueDate && t.task.dueDate <= soon;
  const due = (t: LoadTask) => t.task.dueDate || '9999-12-31';
  return (a: LoadTask, b: LoadTask): number =>
    Number(a.blocked) - Number(b.blocked) ||
    Number(isSoon(b)) - Number(isSoon(a)) ||
    (isSoon(a) ? due(a).localeCompare(due(b)) : 0) ||
    Number(b.started) - Number(a.started) ||
    PRIORITY_RANK[a.task.priority] - PRIORITY_RANK[b.task.priority] ||
    due(a).localeCompare(due(b)) ||
    a.task.taskCode.localeCompare(b.task.taskCode);
}

/** Tasks of each user, plus the ones nobody has. A shared task is in all its people. */
export function groupByPerson(items: LoadTask[], users: SystemUser[], now = new Date()): PersonLoad[] {
  const groups = new Map<string, PersonLoad>(users.map((u) => [u.id, { id: u.id, user: u, done: [], pending: [] }]));
  groups.set(UNASSIGNED, { id: UNASSIGNED, user: null, done: [], pending: [] });
  for (const item of items) {
    for (const id of item.people.length ? item.people : [UNASSIGNED]) {
      const group = groups.get(id)!;
      (item.done ? group.done : group.pending).push(item);
    }
  }
  const byNext = compareNext(now);
  for (const group of groups.values()) {
    group.done.sort((a, b) => b.doneAt - a.doneAt || b.task.taskCode.localeCompare(a.task.taskCode));
    group.pending.sort(byNext);
  }
  return [...groups.values()];
}

/** Whole percentage; 100 only when everything is done, 0 only when nothing is. */
export function percent(done: number, total: number): number {
  if (!total || !done) return 0;
  if (done >= total) return 100;
  return Math.min(99, Math.max(1, Math.round((done / total) * 100)));
}

/** Units across a tower */
export const TOWER_UNITS = 6;

const EFFORT_UNITS = [1, 2, 3, 4, 6];

/** Width of a task's box, in units: by its effort (2 if it has none), or 1 for all. */
export function boxUnits(task: Task, byEffort: boolean): number {
  if (!byEffort) return 1;
  const level = effortLevel(task.effort);
  return level ? EFFORT_UNITS[level.rank - 1] : 2;
}

/**
 * Arrange boxes in rows, each in the first row with room. Rows beyond `maxRows` are left
 * out: `hidden` says how many tasks they hold.
 */
export function packRows(items: LoadTask[], byEffort: boolean, maxRows: number): { rows: LoadTask[][]; hidden: number } {
  const rows: { items: LoadTask[]; used: number }[] = [];
  for (const item of items) {
    const units = boxUnits(item.task, byEffort);
    let row = rows.find((r) => r.used + units <= TOWER_UNITS);
    if (!row) {
      row = { items: [], used: 0 };
      rows.push(row);
    }
    row.items.push(item);
    row.used += units;
  }
  return {
    rows: rows.slice(0, maxRows).map((r) => r.items),
    hidden: rows.slice(maxRows).reduce((n, r) => n + r.items.length, 0),
  };
}
