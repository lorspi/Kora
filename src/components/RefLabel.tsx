/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CheckSquare, FileText, PaintBrush, Table } from '@phosphor-icons/react';
import type { DocKind } from '../lib/docKinds';
import type { RefItem } from '../lib/refSearch';
import { splitLeadingEmoji } from '../lib/emoji';

/** Icon of each kind of file, in the color the whole app uses for it. */
export function DocKindIcon({ kind, className = 'w-4 h-4' }: { kind: DocKind; className?: string }) {
  if (kind === 'board') return <PaintBrush className={`${className} shrink-0 text-violet-500`} />;
  if (kind === 'table') return <Table className={`${className} shrink-0 text-bento-green`} />;
  return <FileText className={`${className} shrink-0 text-bento-orange`} />;
}

/** A task or file in a list of suggestions. */
export function RefLabel({ item }: { item: RefItem }) {
  const { icon, label } = splitLeadingEmoji(item.title);
  return (
    <>
      {item.kind === 'task' ? (
        <CheckSquare className="w-4 h-4 shrink-0 text-bento-blue" />
      ) : icon ? (
        <span className="w-4 text-center shrink-0">{icon}</span>
      ) : (
        <DocKindIcon kind={item.kind} />
      )}
      <span className="truncate font-semibold text-foreground">{label}</span>
      {item.detail && <span className="truncate text-[10px] text-muted-foreground">{item.detail}</span>}
    </>
  );
}
