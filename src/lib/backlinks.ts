/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * "Mencionado en": the files and tasks that link to a file or a task. Computed when someone
 * asks for it, reading the files; their contents are kept until they are edited again.
 */
import { useProjectStore } from '../store';
import { docKind } from './docKinds';
import { docRefItem, taskRefItem, type RefItem } from './refSearch';

export type RefTarget = { kind: 'doc'; id: string } | { kind: 'task'; code: string };

const cache = new Map<string, { stamp: string; text: string }>();
/** Files read at once, so a big project in the cloud isn't hit all at the same time. */
const PARALLEL = 6;

/** Whether a text or file links to the target: by its route, or as the value of a database cell. */
export function mentions(text: string, target: RefTarget, isTable = false): boolean {
  const [id, route] = target.kind === 'doc' ? [target.id, '#/documentos/'] : [target.code, '#/tareas/'];
  for (let at = text.indexOf(route + id); at >= 0; at = text.indexOf(route + id, at + 1)) {
    const next = text[at + route.length + id.length];
    if (!next || !/[A-Za-z0-9_-]/.test(next)) return true;
  }
  return isTable && text.includes(JSON.stringify(id));
}

export async function findBacklinks(target: RefTarget): Promise<RefItem[]> {
  const { docs, tasks, logs, getDocContent } = useProjectStore.getState();
  const out: RefItem[] = [];

  const byNotes = new Set(logs.filter((l) => l.comment && mentions(l.comment.text, target)).map((l) => l.taskId));
  for (const t of tasks) {
    if (target.kind === 'task' && t.taskCode === target.code) continue;
    if (byNotes.has(t.id) || mentions(t.description || '', target)) out.push(taskRefItem(t));
  }

  const queue = docs.filter((d) => !(target.kind === 'doc' && d.id === target.id));
  const hits = new Set<string>();
  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      for (let d = queue.shift(); d; d = queue.shift()) {
        const stamp = `${d.folder ?? ''}/${d.filename}|${d.editedAt ?? d.createdAt}`;
        let entry = cache.get(d.id);
        if (entry?.stamp !== stamp) {
          entry = { stamp, text: await getDocContent(d.id) };
          cache.set(d.id, entry);
        }
        if (mentions(entry.text, target, docKind(d) === 'table')) hits.add(d.id);
      }
    })
  );
  return [...docs.filter((d) => hits.has(d.id)).map(docRefItem), ...out];
}
