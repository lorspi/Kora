/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import type { SystemUser, UserAvatar as UserAvatarConfig } from '../types';
import { blobatarUri, initialOf, subjectOf, UNKNOWN_USER_COLOR, type AvatarSubject } from '../lib/avatar';

type Props = Omit<React.HTMLAttributes<HTMLElement>, 'color'> & {
  /** El usuario. Si no existe (ya no está en el proyecto), se usan `name` y `color`. */
  user?: Pick<SystemUser, 'id' | 'name' | 'avatarColor' | 'avatar'> | null;
  name?: string;
  color?: string;
  /** Para vistas previas: dibuja con esta configuración en lugar de la guardada. */
  avatar?: UserAvatarConfig;
  /** Tamaño y tamaño de letra, p. ej. "w-5 h-5 text-[9px]". */
  className?: string;
};

export function isBlobatar(user?: { avatar?: UserAvatarConfig } | null): boolean {
  return user?.avatar?.style === 'blobatar';
}

/**
 * Margen de un avatar dentro de una fila de avatares (responsables, quién edita).
 * Dos iniciales seguidas se solapan (`overlap`, p. ej. "-ml-1.5"); si alguno de
 * los dos es un blobatar, van separados: solapados se confundirían en una mancha.
 */
export function stackMargin(index: number, prevIsBlob: boolean, isBlob: boolean, overlap: string): string {
  if (index === 0) return '';
  return prevIsBlob || isBlob ? 'ml-0.5' : overlap;
}

/**
 * Avatar de un usuario: su inicial sobre su color o su blobatar, según lo que
 * haya elegido. Es el único sitio que sabe dibujar avatares.
 */
export const UserAvatar = React.memo(function UserAvatar({
  user,
  name,
  color,
  avatar,
  className = 'w-5 h-5 text-[9px]',
  style,
  ...rest
}: Props) {
  const subject: AvatarSubject = user
    ? subjectOf(user)
    : { key: name || '?', name: name || '?', color: color || UNKNOWN_USER_COLOR };
  const config = avatar ?? subject.avatar;

  if (config?.style === 'blobatar') {
    // El blobatar ocupa todo el hueco del círculo y va sin borde ni anillo:
    // esos separan círculos de color, y aquí rodearían un espacio vacío.
    const blobClass = className
      .split(/\s+/)
      .filter((c) => c && !/^(border|ring)(-|$)/.test(c))
      .join(' ');
    return (
      <img
        {...(rest as React.ImgHTMLAttributes<HTMLImageElement>)}
        src={blobatarUri(subject, config)}
        alt=""
        draggable={false}
        className={`shrink-0 select-none object-contain ${blobClass}`}
        style={style}
      />
    );
  }

  return (
    <span
      {...rest}
      className={`rounded-full inline-flex items-center justify-center font-bold text-white uppercase shrink-0 select-none ${className}`}
      style={{ backgroundColor: subject.color, ...style }}
    >
      {initialOf(subject.name)}
    </span>
  );
});
