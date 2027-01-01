/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Search of what can be linked with "[[": tasks, documents, boards and databases. */
import type { DocMetadata, Task } from '../types';
import { docKind, type DocKind } from './docKinds';
import { docRefMarkdown, docRoute, refTitle, taskRefMarkdown, taskRoute } from './richText';
import { normalizeText } from './database';

export interface RefItem {
  key: string;
  kind: DocKind | 'task';
  /** Text of the link */
  title: string;
  /** Folder of a file, or nothing */
  detail?: string;
  href: string;
  markdown: string;
  /** Doc id or task code */
  target: string;
}

export function docRefItem(doc: DocMetadata): RefItem {
  return {
    key: `doc-${doc.id}`, kind: docKind(doc), title: refTitle(doc.title) || 'Documento', detail: doc.folder,
    href: docRoute(doc.id), markdown: docRefMarkdown(doc), target: doc.id,
  };
}

export function taskRefItem(task: Task): RefItem {
  return {
    key: `task-${task.id}`, kind: 'task', title: `${task.taskCode} ${refTitle(task.title)}`.trim(),
    href: taskRoute(task.taskCode), markdown: taskRefMarkdown(task), target: task.taskCode,
  };
}

/** Best matches, files and tasks most recently edited first, sharing the room between both. */
export function refSuggestions(query: string, docs: DocMetadata[], tasks: Task[], limit = 8): RefItem[] {
  const q = normalizeText(query);
  const foundDocs = docs
    .filter((d) => !q || normalizeText(d.title).includes(q) || normalizeText(d.filename).includes(q))
    .sort((a, b) => (b.editedAt ?? b.createdAt) - (a.editedAt ?? a.createdAt));
  const foundTasks = tasks
    .filter((t) => !q || normalizeText(`${t.taskCode} ${t.title}`).includes(q))
    .sort((a, b) => (b.lastEditedAt ?? 0) - (a.lastEditedAt ?? 0));
  const half = Math.ceil(limit / 2);
  const docCount = Math.min(foundDocs.length, Math.max(half, limit - foundTasks.length));
  return [...foundDocs.slice(0, docCount).map(docRefItem), ...foundTasks.slice(0, limit - docCount).map(taskRefItem)];
}
