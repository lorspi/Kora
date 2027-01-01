/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface PopoverProps {
  /** Element it opens next to; it follows it while the page scrolls. */
  anchor: HTMLElement | null;
  onClose: (reason: 'escape' | 'outside') => void;
  children: React.ReactNode;
  className?: string;
  /** Cover the anchor (cell editors) instead of opening under it. */
  cover?: boolean;
  label?: string;
}

/** Floating card, kept inside the window. Closes on Escape or a click outside. */
export function Popover({ anchor, onClose, children, className = '', cover = false, label }: PopoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useLayoutEffect(() => {
    const place = () => {
      const card = ref.current;
      if (!anchor || !card) return;
      const a = anchor.getBoundingClientRect();
      const { offsetWidth: w, offsetHeight: h } = card;
      let top = cover ? a.top : a.bottom + 4;
      if (top + h > window.innerHeight - 8) top = cover ? window.innerHeight - h - 8 : Math.max(8, a.top - h - 4);
      const left = Math.max(8, Math.min(a.left, window.innerWidth - w - 8));
      setPos((p) => (p && p.left === left && p.top === top ? p : { left, top }));
    };
    place();
    const observer = new ResizeObserver(place);
    if (ref.current) observer.observe(ref.current);
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [anchor, cover]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (ref.current?.contains(target) || anchor?.contains(target)) return;
      // Fields that save on blur do it before they are gone
      const active = document.activeElement as HTMLElement | null;
      if (active && ref.current?.contains(active)) active.blur();
      closeRef.current('outside');
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Only this card: not the task panel or a dialog under it
      e.stopPropagation();
      closeRef.current('escape');
    };
    document.addEventListener('mousedown', onDown, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [anchor]);

  return createPortal(
    <div
      ref={ref}
      role="dialog"
      aria-label={label}
      style={{ left: pos?.left ?? -9999, top: pos?.top ?? -9999 }}
      // React events cross portals: what happens in the card isn't the grid's
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') closeRef.current('escape');
      }}
      onPaste={(e) => e.stopPropagation()}
      onCopy={(e) => e.stopPropagation()}
      onCut={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.stopPropagation()}
      className={`fixed z-[9990] bg-card border border-border rounded-xl shadow-card-hover text-xs text-foreground ${className}`}
    >
      {children}
    </div>,
    document.body
  );
}
