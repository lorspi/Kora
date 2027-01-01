/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Mentions (@usuario) and document references in short texts: task notes, task
 * descriptions and document comments.
 *
 * On disk they stay plain, readable text:
 *   - A mention is "@" followed by a username of the project (usernames may hold
 *     spaces, so they are matched against the actual users, longest first).
 *   - A document reference is a regular Markdown link to the document's route:
 *     [Título](#/documentos/{docId}). Any Markdown viewer shows it as a link, and in
 *     Kora it opens the document (see lib/router). Boards and databases are in the same
 *     catalog, so they are referenced the same way.
 *   - A task reference is a link to the task's route: [TSK-001 Título](#/tareas/TSK-001).
 */
import React from 'react';
import type { DocMetadata, SystemUser, Task } from '../types';
import { splitLeadingEmoji } from './emoji';
import { docKind, type DocKind } from './docKinds';
import { useProjectStore } from '../store';

const KIND_EMOJI: Record<DocKind, string> = { doc: '📄', board: '🎨', table: '🗂️' };

/** Chip text of a document: its own leading emoji as icon, or the one of its kind. */
export function docChipText(title: string, kind: DocKind = 'doc'): string {
  const { icon, label } = splitLeadingEmoji(title || 'Documento');
  return `${icon || KIND_EMOJI[kind]} ${label}`;
}

export interface RichTextContext {
  users: SystemUser[];
  docs: DocMetadata[];
  activeUserId?: string | null;
}

/** Route link of a document reference. */
export function docRefMarkdown(doc: Pick<DocMetadata, 'id' | 'title'>): string {
  return `[${refTitle(doc.title) || 'Documento'}](${docRoute(doc.id)})`;
}

/** Route link of a task reference. */
export function taskRefMarkdown(task: Pick<Task, 'taskCode' | 'title'>): string {
  return `[${`${task.taskCode} ${refTitle(task.title)}`.trim()}](${taskRoute(task.taskCode)})`;
}

/** A title without the characters that would break the link, or be taken as formatting. */
export const refTitle = (title: string) => (title || '').replace(/[[\]\n*`~<>]/g, ' ').replace(/\s+/g, ' ').trim();
export const docRoute = (docId: string) => `#/documentos/${docId}`;
export const taskRoute = (taskCode: string) => `#/tareas/${taskCode}`;

/** What an internal route points at, or null if it isn't a document or a task. */
export function parseRefRoute(href: string): { kind: 'doc'; id: string } | { kind: 'task'; code: string } | null {
  const m = /^#\/(documentos|tareas)\/([A-Za-z0-9_-]+)$/.exec(href.trim());
  if (!m) return null;
  return m[1] === 'documentos' ? { kind: 'doc', id: m[2] } : { kind: 'task', code: m[2] };
}

export function findTaskByCode<T extends Pick<Task, 'taskCode'>>(tasks: T[], code: string): T | undefined {
  return tasks.find((t) => t.taskCode.toUpperCase() === code.toUpperCase());
}

/** Open a document or task reference inside Kora. Returns whether it was one. */
export function openRefRoute(href: string): boolean {
  const ref = parseRefRoute(href);
  if (!ref) return false;
  const s = useProjectStore.getState();
  if (ref.kind === 'task') {
    const task = findTaskByCode(s.tasks, ref.code);
    // The task opens beside what is on screen
    if (task) s.setSelectedTask(task.id);
  } else if (s.docs.some((d) => d.id === ref.id)) s.setSelectedDoc(ref.id);
  return true;
}

const REF_RE = /\[([^\]\n]*)\]\(#\/(documentos|tareas)\/([A-Za-z0-9_-]+)\)/g;

export type RichToken =
  | { kind: 'text'; text: string }
  | { kind: 'doc'; docId: string; label: string; doc?: DocMetadata }
  | { kind: 'task'; code: string; label: string }
  | { kind: 'mention'; user: SystemUser; text: string };

function isWordChar(ch: string | undefined): boolean {
  return !!ch && /[\p{L}\p{N}_]/u.test(ch);
}

/** Split plain text into text and mention tokens. */
function tokenizeMentions(text: string, users: SystemUser[]): RichToken[] {
  if (!text.includes('@') || users.length === 0) return text ? [{ kind: 'text', text }] : [];
  const byLength = [...users].filter((u) => u.username).sort((a, b) => b.username.length - a.username.length);
  const out: RichToken[] = [];
  let buf = '';
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '@' && !isWordChar(text[i - 1])) {
      const rest = text.slice(i + 1).toLowerCase();
      const user = byLength.find((u) => rest.startsWith(u.username) && !isWordChar(rest[u.username.length]));
      if (user) {
        if (buf) out.push({ kind: 'text', text: buf });
        buf = '';
        out.push({ kind: 'mention', user, text: text.slice(i, i + 1 + user.username.length) });
        i += 1 + user.username.length;
        continue;
      }
    }
    buf += ch;
    i++;
  }
  if (buf) out.push({ kind: 'text', text: buf });
  return out;
}

/** Split a text into plain text, document references and mentions. */
export function tokenizeRichText(text: string, ctx: Pick<RichTextContext, 'users' | 'docs'>): RichToken[] {
  const out: RichToken[] = [];
  let last = 0;
  for (const m of text.matchAll(REF_RE)) {
    const start = m.index ?? 0;
    if (start > last) out.push(...tokenizeMentions(text.slice(last, start), ctx.users));
    if (m[2] === 'tareas') out.push({ kind: 'task', code: m[3], label: m[1] });
    else out.push({ kind: 'doc', docId: m[3], label: m[1], doc: ctx.docs.find((d) => d.id === m[3]) });
    last = start + m[0].length;
  }
  if (last < text.length) out.push(...tokenizeMentions(text.slice(last), ctx.users));
  return out;
}

/** Users mentioned in a text. */
export function mentionedUserIds(text: string, users: SystemUser[]): string[] {
  const ids = new Set<string>();
  tokenizeMentions(text, users).forEach((t) => {
    if (t.kind === 'mention') ids.add(t.user.id);
  });
  return [...ids];
}

const docChipClass =
  'kora-doc-ref inline-flex items-center gap-1 align-baseline px-1.5 py-px rounded-md border text-[0.95em] font-semibold no-underline cursor-pointer';

/** A task and whether its status is a completed one. */
export function taskStatusOf(code: string) {
  const { tasks, lists } = useProjectStore.getState();
  const task = findTaskByCode(tasks, code);
  const status = task && lists.find((l) => l.id === task.listId)?.statuses.find((s) => s.id === task.statusId);
  return { task, status };
}

const taskChipTone = (found: boolean) =>
  found ? 'border-bento-green/30 bg-bento-green-light text-bento-green hover:border-bento-green' : 'border-border bg-secondary text-muted-foreground line-through cursor-default';

/** Chip of a task: the color of its status, its code and its title, always up to date. */
export function TaskChip({ code, label }: { code: string; label?: string }) {
  // Follow the task and its status
  useProjectStore((s) => s.tasks);
  useProjectStore((s) => s.lists);
  const { task, status } = taskStatusOf(code);
  return (
    <a
      href={taskRoute(code)}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        openRefRoute(taskRoute(code));
      }}
      className={`${docChipClass} max-w-full ${taskChipTone(!!task)}`}
      data-tooltip={task ? `${task.title}${status ? ` · ${status.name}` : ''}` : 'La tarea ya no existe'}
    >
      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: status?.color ?? 'currentColor' }} />
      <span className={`truncate ${status?.isCompleted ? 'line-through opacity-80' : ''}`}>{task ? `${task.taskCode} ${task.title}` : label || code}</span>
    </a>
  );
}

/** Chip for a mention; stronger when it mentions the person reading. */
export function MentionChip({ user, isMe }: { user: SystemUser; isMe: boolean }) {
  return (
    <span
      className={`kora-mention inline-flex items-center px-1 rounded font-semibold ${
        isMe ? 'bg-bento-yellow-light text-bento-orange' : 'bg-bento-blue-light text-bento-blue'
      }`}
      data-tooltip={isMe ? 'Te mencionaron' : `@${user.username}`}
    >
      @{user.name}
    </span>
  );
}

/**
 * Render a note or comment with its mentions and document references. Line breaks
 * are kept (the container should use whitespace-pre-line or pre-wrap).
 */
export function RichText({
  text,
  ctx,
  onOpenDoc,
}: {
  text: string;
  ctx: RichTextContext;
  onOpenDoc?: (docId: string) => void;
}) {
  const tokens = tokenizeRichText(text, ctx);
  return (
    <>
      {tokens.map((t, i) => {
        if (t.kind === 'text') return <React.Fragment key={i}>{t.text}</React.Fragment>;
        if (t.kind === 'mention') return <MentionChip key={i} user={t.user} isMe={t.user.id === ctx.activeUserId} />;
        if (t.kind === 'task') return <TaskChip key={i} code={t.code} label={t.label} />;
        if (!t.doc) {
          return (
            <span key={i} className={`${docChipClass} border-border bg-secondary text-muted-foreground line-through cursor-default`} data-tooltip="El documento ya no existe">
              {docChipText(t.label)}
            </span>
          );
        }
        return (
          <a
            key={i}
            href={`#/documentos/${t.docId}`}
            onClick={(e) => {
              if (!onOpenDoc) return;
              e.preventDefault();
              e.stopPropagation();
              onOpenDoc(t.docId);
            }}
            className={`${docChipClass} border-bento-blue/30 bg-bento-blue-light text-bento-blue hover:border-bento-blue`}
            data-tooltip="Abrir documento"
          >
            {docChipText(t.doc.title || t.label, docKind(t.doc))}
          </a>
        );
      })}
    </>
  );
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * HTML for the references and mentions of a Markdown text rendered as HTML (task
 * descriptions, see lib/markdown). Runs on the raw Markdown before the rest of the
 * conversion; the emitted tags don't contain Markdown syntax.
 */
export function richTextToHtml(markdown: string, ctx: RichTextContext): string {
  return tokenizeRichText(markdown, ctx)
    .map((t) => {
      if (t.kind === 'text') return t.text;
      if (t.kind === 'mention') {
        const me = t.user.id === ctx.activeUserId;
        return `<span class="kora-mention inline-flex items-center px-1 rounded font-semibold ${me ? 'bg-bento-yellow-light text-bento-orange' : 'bg-bento-blue-light text-bento-blue'}">@${escapeHtml(t.user.name)}</span>`;
      }
      if (t.kind === 'task') {
        const { task, status } = taskStatusOf(t.code);
        const text = task ? `${task.taskCode} ${task.title}` : t.label;
        return `<a href="${taskRoute(escapeHtml(t.code))}" data-task-ref="${escapeHtml(t.code)}" class="${docChipClass} ${taskChipTone(!!task)}">${status?.isCompleted ? '☑' : '☐'} ${escapeHtml(text)}</a>`;
      }
      if (!t.doc) {
        return `<span class="${docChipClass} border-border bg-secondary text-muted-foreground line-through cursor-default">${escapeHtml(docChipText(t.label))}</span>`;
      }
      return `<a href="#/documentos/${escapeHtml(t.docId)}" data-doc-ref="${escapeHtml(t.docId)}" class="${docChipClass} border-bento-blue/30 bg-bento-blue-light text-bento-blue hover:border-bento-blue">${escapeHtml(docChipText(t.doc.title || t.label, docKind(t.doc)))}</a>`;
    })
    .join('');
}

/**
 * Open a document from a task while keeping that task open in the side panel: the
 * document takes the main area and the task stays on the right (see lib/router).
 */
export function openDocKeepingTask(docId: string, taskCode?: string | null) {
  window.location.hash = `#/documentos/${encodeURIComponent(docId)}${taskCode ? `?tarea=${encodeURIComponent(taskCode)}` : ''}`;
}
