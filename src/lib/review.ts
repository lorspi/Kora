/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Tasks that some people do and others review. A task keeps both groups (`assignees`
 * and `reviewers`) and its status says whose turn it is: nobody is ever reassigned.
 */
import type { SystemUser, Task, TaskList, TaskStatus } from '../types';

type People = Pick<Task, 'assignees' | 'reviewers'>;

/**
 * Whether tasks in this status are being reviewed. Lists made before the setting existed
 * have a "Revisión" status with the id 'review', which counts unless it's turned off.
 */
export function isReviewStatus(status?: TaskStatus): boolean {
  return !!status && !status.isCompleted && (status.isReview ?? status.id === 'review');
}

/**
 * Who has the task now: its reviewers while it's in review, and its assignees otherwise
 * (also once it's done: they did the work). People who left the project don't count, so
 * a review nobody can do stays with the assignees.
 */
export function taskTurn(
  task: People,
  status: TaskStatus | undefined,
  userIds: Set<string>
): { role: 'assignees' | 'reviewers'; people: string[] } {
  const present = (ids?: string[]) => [...new Set(ids ?? [])].filter((id) => userIds.has(id));
  const reviewers = isReviewStatus(status) ? present(task.reviewers) : [];
  return reviewers.length
    ? { role: 'reviewers', people: reviewers }
    : { role: 'assignees', people: present(task.assignees) };
}

/**
 * Activity log text of a status change. It must start with "cambió el estado": the
 * workload view reads from it when a task was completed.
 */
export function statusChangeText(list: TaskList | undefined, from: string, to: string, task: People, users: SystemUser[]): string {
  const before = list?.statuses.find((s) => s.id === from);
  const after = list?.statuses.find((s) => s.id === to);
  const text = `cambió el estado de "${before?.name || from}" a "${after?.name || to}"`;

  const names = (ids?: string[]) => users.filter((u) => ids?.includes(u.id)).map((u) => u.name).join(', ');
  const reviewers = names(task.reviewers);
  if (!reviewers || isReviewStatus(before) === isReviewStatus(after)) return text;
  if (isReviewStatus(after)) return `${text}: envió la tarea a revisión (${reviewers})`;
  if (after?.isCompleted) return `${text}: terminó la revisión`;
  const assignees = names(task.assignees);
  return `${text}: devolvió la tarea${assignees ? ` (${assignees})` : ''}`;
}
