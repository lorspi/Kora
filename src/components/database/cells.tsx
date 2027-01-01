/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** How each type of cell looks. */
import React, { useMemo } from 'react';
import {
  ArrowSquareOut, Calendar, CheckCircle, CheckSquare, File, Hash, LinkSimple, ListChecks, TextT, Users, CaretCircleDown,
} from '@phosphor-icons/react';
import { useProjectStore } from '../../store';
import { asList, formatDate, formatNumber, isEmpty, type CellValue, type ColumnType, type DbColumn, type DbContext, type SelectOption } from '../../lib/database';
import { docKind } from '../../lib/docKinds';
import { openRefRoute, docRoute, RichText, TaskChip } from '../../lib/richText';
import { splitLeadingEmoji } from '../../lib/emoji';
import { DocKindIcon } from '../RefLabel';
import { UserAvatar } from '../UserAvatar';

const TYPE_ICONS: Record<ColumnType, React.ElementType> = {
  text: TextT, number: Hash, select: CaretCircleDown, multiselect: ListChecks, date: Calendar, checkbox: CheckSquare,
  person: Users, url: LinkSimple, task: CheckCircle, doc: File,
};

export function TypeIcon({ type, className = 'w-3.5 h-3.5' }: { type: ColumnType; className?: string }) {
  const Icon = TYPE_ICONS[type];
  return <Icon className={`${className} shrink-0`} />;
}

/** What cells need to be shown, edited and compared. */
export function useDbContext(): DbContext {
  const users = useProjectStore((s) => s.users);
  const tasks = useProjectStore((s) => s.tasks);
  const docs = useProjectStore((s) => s.docs);
  return useMemo(() => ({ users, tasks, docs }), [users, tasks, docs]);
}

export function OptionPill({ option, children }: { option: SelectOption; children?: React.ReactNode }) {
  return (
    <span
      className="inline-flex items-center gap-1 max-w-full px-2 py-0.5 rounded-md text-[11px] font-semibold text-foreground leading-snug"
      style={{ backgroundColor: `color-mix(in srgb, ${option.color} 22%, transparent)` }}
    >
      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: option.color }} />
      <span className="truncate">{option.name}</span>
      {children}
    </span>
  );
}

export const optionOf = (col: DbColumn, name: string): SelectOption => col.options?.find((o) => o.name === name) ?? { name, color: '#64748b' };

/** Address a "url" cell opens: a web page, an email or a phone number. Nothing else. */
export function hrefOf(value: string): string | null {
  const v = value.trim();
  if (/^(https?:\/\/|mailto:|tel:)/i.test(v)) return v;
  if (/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(v)) return `mailto:${v}`;
  if (/^\+?[\d\s().-]{6,20}$/.test(v)) return `tel:${v.replace(/[^\d+]/g, '')}`;
  if (/^[^\s/:]+\.[a-z]{2,}([/?#:]\S*)?$/i.test(v)) return `https://${v}`;
  return null;
}

export function PersonLabel({ id }: { id: string }) {
  const user = useProjectStore((s) => s.users.find((u) => u.id === id));
  return (
    <span className="inline-flex items-center gap-1 max-w-full text-xs">
      <UserAvatar user={user} name={user?.name ?? '?'} className="w-5 h-5 text-[9px]" />
      <span className={`truncate ${user ? '' : 'text-muted-foreground italic'}`}>{user?.name ?? 'Usuario eliminado'}</span>
    </span>
  );
}

export function DocChip({ id }: { id: string }) {
  const doc = useProjectStore((s) => s.docs.find((d) => d.id === id));
  if (!doc) return <span className="text-xs text-muted-foreground line-through">Archivo eliminado</span>;
  const { icon, label } = splitLeadingEmoji(doc.title);
  return (
    <a
      href={docRoute(id)}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        openRefRoute(docRoute(id));
      }}
      data-tooltip="Abrir archivo"
      className="inline-flex items-center gap-1 max-w-full px-1.5 py-px rounded-md border border-border bg-secondary text-xs font-semibold hover:border-bento-blue"
    >
      {icon ? <span>{icon}</span> : <DocKindIcon kind={docKind(doc)} className="w-3.5 h-3.5" />}
      <span className="truncate">{label}</span>
    </a>
  );
}

function TextCell({ text }: { text: string }) {
  const users = useProjectStore((s) => s.users);
  const docs = useProjectStore((s) => s.docs);
  const me = useProjectStore((s) => s.activeUser?.id);
  return <RichText text={text} ctx={{ users, docs, activeUserId: me }} onOpenDoc={(id) => openRefRoute(docRoute(id))} />;
}

/** The value of a cell. With `wrap` it takes all the lines it needs. */
export function CellContent({ col, value, wrap }: { col: DbColumn; value: CellValue | undefined; wrap?: boolean }) {
  const line = wrap ? 'whitespace-pre-wrap break-words min-w-0' : 'truncate';
  const list = `flex items-center gap-1 min-w-0 ${wrap ? 'flex-wrap' : 'overflow-hidden'}`;
  if (isEmpty(value)) return null;
  switch (col.type) {
    case 'number':
      return <span className={`${line} block w-full text-right tabular-nums`}>{typeof value === 'number' ? formatNumber(value, col) : String(value)}</span>;
    case 'date':
      return <span className={line}>{formatDate(String(value))}</span>;
    case 'select':
      return <OptionPill option={optionOf(col, String(value))} />;
    case 'multiselect':
      return <div className={list}>{asList(value).map((n) => <OptionPill key={n} option={optionOf(col, n)} />)}</div>;
    case 'person':
      return <div className={`${list} gap-2`}>{asList(value).map((id) => <PersonLabel key={id} id={id} />)}</div>;
    case 'task':
      return <div className={list}>{asList(value).map((c) => <TaskChip key={c} code={c} />)}</div>;
    case 'doc':
      return <div className={list}>{asList(value).map((id) => <DocChip key={id} id={id} />)}</div>;
    case 'url': {
      const href = hrefOf(String(value));
      if (!href) return <span className={line}>{String(value)}</span>;
      return (
        <a href={href} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className={`${line} text-bento-blue hover:underline`} data-tooltip="Abrir enlace">
          {String(value).replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '')}
          <ArrowSquareOut className="inline w-3 h-3 ml-1 align-[-1px]" />
        </a>
      );
    }
    case 'checkbox':
      return null;
    default: {
      const text = String(value);
      return <span className={`${line} leading-snug`}>{/[@[]/.test(text) ? <TextCell text={text} /> : text}</span>;
    }
  }
}
