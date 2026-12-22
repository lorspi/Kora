/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ArrowsClockwise, Shuffle } from '@phosphor-icons/react';
import type { SystemUser, UserAvatar as UserAvatarConfig } from '../types';
import { BLOBATAR_EXPRESSIONS, BLOBATAR_SHAPES, BLOBATAR_TONES, randomBlobatar, randomSeed } from '../lib/avatar';
import { UserAvatar } from './UserAvatar';

type Props = {
  /** El usuario con los cambios aún sin guardar (nombre, color). */
  user: Pick<SystemUser, 'id' | 'name' | 'avatarColor'>;
  value: UserAvatarConfig;
  onChange: (avatar: UserAvatarConfig) => void;
};

/** Elección entre la inicial y un blobatar, y personalización del blobatar. */
export default function AvatarEditor({ user, value, onChange }: Props) {
  const isBlob = value.style === 'blobatar';
  const set = (patch: Partial<UserAvatarConfig>) => onChange({ ...value, ...patch });

  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[10px] text-muted-foreground font-semibold">Avatar:</span>
        <div className="inline-flex rounded-lg border border-border bg-card p-0.5" role="radiogroup" aria-label="Tipo de avatar">
          {(
            [
              ['initials', 'Inicial'],
              ['blobatar', 'Blobatar'],
            ] as const
          ).map(([style, label]) => (
            <button
              key={style}
              type="button"
              role="radio"
              aria-checked={value.style === style}
              onClick={() => set({ style })}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                value.style === style ? 'bg-accent text-foreground' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {isBlob && (
          <>
            <button
              type="button"
              onClick={() => set({ seed: randomSeed() })}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer"
              data-tooltip="Cambia ojos y proporciones; mantiene forma, expresión y tono"
            >
              <ArrowsClockwise className="w-3.5 h-3.5" />
              Otra variante
            </button>
            <button
              type="button"
              onClick={() => onChange(randomBlobatar())}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer"
              data-tooltip="Todo al azar"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Sorpréndeme
            </button>
          </>
        )}
      </div>

      {isBlob && (
        <>
          <OptionRow label="Forma">
            {BLOBATAR_SHAPES.map((s) => (
              <Option key={s.id} label={s.label} selected={value.shape === s.id} onClick={() => set({ shape: s.id })}>
                <UserAvatar user={user} avatar={{ ...value, shape: s.id }} className="w-7 h-7" />
              </Option>
            ))}
          </OptionRow>
          <OptionRow label="Expresión">
            {BLOBATAR_EXPRESSIONS.map((e) => (
              <Option key={e.id} label={e.label} selected={value.expression === e.id} onClick={() => set({ expression: e.id })}>
                <UserAvatar user={user} avatar={{ ...value, expression: e.id }} className="w-7 h-7" />
              </Option>
            ))}
          </OptionRow>
          <OptionRow label="Tono">
            {BLOBATAR_TONES.map((t) => (
              <Option key={t.id} label={t.label} selected={value.tone === t.id} onClick={() => set({ tone: t.id })}>
                <UserAvatar user={user} avatar={{ ...value, tone: t.id }} className="w-7 h-7" />
              </Option>
            ))}
          </OptionRow>
          <p className="text-[10px] text-muted-foreground">El color del blobatar sigue al color del usuario.</p>
        </>
      )}
    </div>
  );
}

function OptionRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <span className="block text-[10px] text-muted-foreground font-semibold mb-1">{label}</span>
      <div className="flex flex-wrap gap-1">{children}</div>
    </div>
  );
}

function Option({
  label,
  selected,
  onClick,
  children,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      aria-label={label}
      data-tooltip={label}
      className={`p-0.5 rounded-full border-2 transition-all cursor-pointer hover:scale-110 ${
        selected ? 'border-foreground' : 'border-transparent hover:border-muted-foreground/50'
      }`}
    >
      {children}
    </button>
  );
}
