/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * TipTap-based document editor for Kora. Replaces the legacy contentEditable block
 * editor. Edits raw Markdown (the on-disk contract) via the conversion layer in
 * lib/tiptapMarkdown, and exposes an imperative handle so DocView can drive load,
 * save (getMarkdown) and attachment insertion while keeping its existing store
 * wiring (locks, save button, navigation guard, code mode) unchanged.
 */
import {
  forwardRef,
  useImperativeHandle,
  useEffect,
  useMemo,
  useState,
  useRef,
  useCallback,
} from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import type { Editor, AnyExtension } from '@tiptap/core';
import type { Transaction } from '@tiptap/pm/state';
import {
  TextB as Bold,
  TextItalic as Italic,
  TextUnderline as Underline,
  TextStrikethrough as Strikethrough,
  Code,
  Link as LinkIcon,
  Check,
  TextT as Type,
  TextHOne as Heading1,
  TextHTwo as Heading2,
  TextHThree as Heading3,
  ListBullets as List,
  ListNumbers as ListOrdered,
  CheckSquare,
  Quotes as Quote,
  Minus,
  GitBranch,
  Table,
  ChatCircleText,
} from '@phosphor-icons/react';
import { buildExtensions } from './extensions';
import { BlockGutter } from './BlockGutter';
import { LinkPopover } from './LinkPopover';
import { EditorAssetsProvider } from './editorStoreBridge';
import { pmDocToMarkdown, markdownToTiptapHtml, normalizeMarkdown } from '../../lib/tiptapMarkdown';
import {
  CommentHighlights, commentHighlightsKey, commentRanges, anchorAt, DRAFT_COMMENT_ID,
  type HighlightThread,
} from './commentHighlights';
import type { DocCommentAnchor } from '../../types';
import { RefMenu } from './RefMenu';

export interface TipTapDocEditorHandle {
  /** Serialize current document to the on-disk Markdown dialect. */
  getMarkdown: () => string;
  /**
   * Replace the whole document from a Markdown string without emitting onChange.
   * Returns the editor's own serialization of the new content.
   */
  setMarkdown: (md: string) => string;
  /** Insert an image at the current selection (relative attachment path). */
  insertImage: (src: string, alt: string) => void;
  /** Insert a video at the current selection (relative attachment path). */
  insertVideo: (src: string) => void;
  /** Focus the editor. */
  focus: () => void;

  // ── Comments (see commentHighlights) ──
  /** The selected text as a comment anchor, highlighted as a draft; null if no text is selected. */
  startCommentDraft: () => DocCommentAnchor | null;
  /** Drop the draft highlight, or turn it into the highlight of a created thread. */
  endCommentDraft: (threadId?: string) => void;
  /** The threads to highlight (resolved ones should be left out). */
  setCommentThreads: (threads: HighlightThread[]) => void;
  setActiveComment: (id: string | null) => void;
  /** Where each highlighted thread is now: document position and current anchor. */
  getCommentPlacements: () => Record<string, { pos: number; anchor: DocCommentAnchor | null }>;
  scrollToComment: (id: string) => void;
}

/** Binds the editor to a realtime collaborative session (see lib/collab). */
export interface EditorCollab {
  /** Extensions that sync the document and draw the other people's cursors. */
  extensions: AnyExtension[];
  /** Whether a transaction carries someone else's edit. */
  isRemote: (tr: Transaction) => boolean;
}

interface TipTapDocEditorProps {
  /** Initial markdown content (already loaded from disk). Ignored when collaborative. */
  initialMarkdown: string;
  /** Collaborative session; the content then comes from it instead of initialMarkdown. */
  collab?: EditorCollab | null;
  /** Whether editing is disabled (e.g. locked by another user). */
  readOnly?: boolean;
  /** Resolved attachment URLs (relative path -> object/remote URL) for media nodes. */
  resolvedUrls: Record<string, string>;
  /**
   * Called with the current Markdown whenever the document changes. `remote` is
   * true when the change is someone else's edit arriving through collaboration.
   */
  onChange: (markdown: string, remote: boolean) => void;
  /**
   * Called once the editor is created, with its serialization of the initial content.
   * The round-trip is not always byte-identical to the file, so this is the baseline
   * to compare against when deciding whether the user actually changed anything.
   */
  onReady?: (markdown: string) => void;
  /** "Comentar" was pressed with some text selected (enables the comment button). */
  onRequestComment?: () => void;
  /** A highlighted (commented) fragment was clicked. */
  onCommentClick?: (threadId: string) => void;
}

// ─── Slash command definitions ────────────────────────────────────────────────────

interface SlashItem {
  label: string;
  icon: React.ElementType;
  shortcut: string;
  run: (editor: Editor) => void;
}

const DEFAULT_TABLE = '| Columna 1 | Columna 2 | Columna 3 |\n|----------|----------|----------|\n| Celda 1   | Celda 2   | Celda 3   |\n| Celda 4   | Celda 5   | Celda 6   |';

const SLASH_ITEMS: SlashItem[] = [
  { label: 'Texto', icon: Type, shortcut: '', run: (e) => e.chain().focus().setParagraph().run() },
  { label: 'Encabezado 1', icon: Heading1, shortcut: '#', run: (e) => e.chain().focus().setHeading({ level: 1 }).run() },
  { label: 'Encabezado 2', icon: Heading2, shortcut: '##', run: (e) => e.chain().focus().setHeading({ level: 2 }).run() },
  { label: 'Encabezado 3', icon: Heading3, shortcut: '###', run: (e) => e.chain().focus().setHeading({ level: 3 }).run() },
  { label: 'Lista con viñetas', icon: List, shortcut: '-', run: (e) => e.chain().focus().toggleBulletList().run() },
  { label: 'Lista numerada', icon: ListOrdered, shortcut: '1.', run: (e) => e.chain().focus().toggleOrderedList().run() },
  { label: 'Lista de tareas', icon: CheckSquare, shortcut: '- [ ]', run: (e) => e.chain().focus().toggleTaskList().run() },
  { label: 'Cita', icon: Quote, shortcut: '>', run: (e) => e.chain().focus().toggleBlockquote().run() },
  { label: 'Código', icon: Code, shortcut: '```', run: (e) => e.chain().focus().toggleCodeBlock().run() },
  { label: 'Divisor', icon: Minus, shortcut: '---', run: (e) => e.chain().focus().setHorizontalRule().run() },
  { label: 'Diagrama Mermaid', icon: GitBranch, shortcut: '```mermaid', run: (e) => e.chain().focus().insertContent({ type: 'mermaid', attrs: { code: '' } }).run() },
  { label: 'Tabla', icon: Table, shortcut: '|', run: (e) => e.chain().focus().insertContent({ type: 'sourceTable', attrs: { source: DEFAULT_TABLE } }).run() },
];

// ─── Slash command menu ─────────────────────────────────────────────────────────

/** Matches the menu's max-h-[300px]; used to decide whether it fits below the caret. */
const SLASH_MENU_MAX_HEIGHT = 300;
const SLASH_MENU_GAP = 4;

function SlashMenu({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  // Either `top` (menu below the caret) or `bottom` (menu above it) is set.
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left: number } | null>(null);
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState(0);
  const slashPosRef = useRef<number | null>(null);

  const filtered = useMemo(() => {
    if (!filter) return SLASH_ITEMS;
    const lower = filter.toLowerCase();
    return SLASH_ITEMS.filter((c) => c.label.toLowerCase().includes(lower) || c.shortcut.includes(lower));
  }, [filter]);

  // Detect "/" typed at start of an empty-ish text position.
  useEffect(() => {
    const handler = () => {
      const { state } = editor;
      const { $from } = state.selection;
      const textBefore = $from.parent.textBetween(0, $from.parentOffset, undefined, '\uFFFC');
      const match = /(?:^|\s)\/([\w]*)$/.exec(textBefore);
      if (match) {
        if (slashPosRef.current === null) slashPosRef.current = $from.pos - match[1].length - 1;
        setFilter(match[1]);
        const coords = editor.view.coordsAtPos($from.pos);
        const spaceBelow = window.innerHeight - coords.bottom;
        const spaceAbove = coords.top;
        if (spaceBelow < SLASH_MENU_MAX_HEIGHT + SLASH_MENU_GAP && spaceAbove > spaceBelow) {
          setPos({ bottom: window.innerHeight - coords.top + SLASH_MENU_GAP, left: coords.left });
        } else {
          setPos({ top: coords.bottom + SLASH_MENU_GAP, left: coords.left });
        }
        setSelected(0);
      } else {
        slashPosRef.current = null;
        setPos(null);
      }
    };
    editor.on('selectionUpdate', handler);
    editor.on('update', handler);
    return () => {
      editor.off('selectionUpdate', handler);
      editor.off('update', handler);
    };
  }, [editor]);

  const applyItem = useCallback((item: SlashItem) => {
    // Remove the typed "/filter" then run the command.
    const { state } = editor;
    const { $from } = state.selection;
    const start = slashPosRef.current ?? $from.pos - filter.length - 1;
    editor.chain().focus().deleteRange({ from: start, to: $from.pos }).run();
    item.run(editor);
    slashPosRef.current = null;
    setPos(null);
    onClose();
  }, [editor, filter, onClose]);

  useEffect(() => {
    if (!pos) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); setSelected((p) => (p + 1) % filtered.length); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setSelected((p) => (p - 1 + filtered.length) % filtered.length); }
      else if (e.key === 'Enter') { e.preventDefault(); if (filtered[selected]) applyItem(filtered[selected]); }
      else if (e.key === 'Escape') { e.preventDefault(); setPos(null); onClose(); }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [pos, filtered, selected, applyItem, onClose]);

  if (!pos || filtered.length === 0) return null;

  return (
    <div
      className="fixed z-[9999] bg-card border border-border rounded-xl shadow-card-hover py-1.5 min-w-[220px] max-h-[300px] overflow-y-auto animate-fade-in"
      style={{ top: pos.top, bottom: pos.bottom, left: pos.left }}
    >
      <div className="px-3 py-1.5">
        <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Bloques básicos</span>
      </div>
      {filtered.map((item, idx) => {
        const Icon = item.icon;
        return (
          <button
            key={item.label}
            onMouseDown={(e) => { e.preventDefault(); applyItem(item); }}
            className={`w-full flex items-center gap-3 px-3 py-2 text-left transition-colors cursor-pointer ${
              idx === selected ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span className="text-xs font-medium block flex-1 min-w-0">{item.label}</span>
            {item.shortcut && <span className="text-[10px] font-mono text-muted-foreground shrink-0">{item.shortcut}</span>}
          </button>
        );
      })}
    </div>
  );
}

// ─── Bubble (floating format) toolbar ─────────────────────────────────────────────

function FormatBubble({ editor, onComment }: { editor: Editor; onComment?: () => void }) {
  const [linkMode, setLinkMode] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const linkInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (linkMode && linkInputRef.current) linkInputRef.current.focus();
  }, [linkMode]);

  const applyLink = () => {
    if (linkUrl.trim()) {
      editor.chain().focus().extendMarkRange('link').setLink({ href: linkUrl.trim() }).run();
    }
    setLinkMode(false);
    setLinkUrl('');
  };

  const btn = (active: boolean) =>
    `p-1.5 rounded-lg transition-colors cursor-pointer ${active ? 'bg-accent text-foreground' : 'text-muted-foreground hover:text-foreground hover:bg-accent'}`;

  return (
    <BubbleMenu
      editor={editor}
      options={{ placement: 'top' }}
      shouldShow={({ editor: e, from, to }) => from !== to && e.isEditable}
      className="bg-card border border-border rounded-xl shadow-card-hover px-1 py-1 flex items-center gap-0.5 animate-fade-in"
    >
      {!linkMode ? (
        <>
          <button onMouseDown={(e) => { e.preventDefault(); editor.chain().focus().toggleBold().run(); }} className={btn(editor.isActive('bold'))} data-tooltip="Negrita"><Bold className="w-4 h-4" /></button>
          <button onMouseDown={(e) => { e.preventDefault(); editor.chain().focus().toggleItalic().run(); }} className={btn(editor.isActive('italic'))} data-tooltip="Cursiva"><Italic className="w-4 h-4" /></button>
          <button onMouseDown={(e) => { e.preventDefault(); editor.chain().focus().toggleUnderline().run(); }} className={btn(editor.isActive('underline'))} data-tooltip="Subrayado"><Underline className="w-4 h-4" /></button>
          <button onMouseDown={(e) => { e.preventDefault(); editor.chain().focus().toggleStrike().run(); }} className={btn(editor.isActive('strike'))} data-tooltip="Tachado"><Strikethrough className="w-4 h-4" /></button>
          <button onMouseDown={(e) => { e.preventDefault(); editor.chain().focus().toggleCode().run(); }} className={btn(editor.isActive('code'))} data-tooltip="Código"><Code className="w-4 h-4" /></button>
          <button onMouseDown={(e) => { e.preventDefault(); setLinkUrl(editor.getAttributes('link').href || ''); setLinkMode(true); }} className={btn(editor.isActive('link'))} data-tooltip="Enlace"><LinkIcon className="w-4 h-4" /></button>
          {onComment && (
            <>
              <span className="w-px h-5 bg-border mx-0.5" />
              <button onMouseDown={(e) => { e.preventDefault(); onComment(); }} className={`${btn(false)} flex items-center gap-1 text-xs font-semibold`} data-tooltip="Comentar el texto seleccionado">
                <ChatCircleText className="w-4 h-4" />
                Comentar
              </button>
            </>
          )}
        </>
      ) : (
        <div className="flex items-center gap-1 px-1">
          <input
            ref={linkInputRef}
            type="text"
            className="bg-secondary border border-input rounded-lg px-2 py-1 text-xs text-foreground placeholder-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring w-48"
            placeholder="https://..."
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyLink(); } if (e.key === 'Escape') { setLinkMode(false); setLinkUrl(''); } }}
          />
          <button onMouseDown={(e) => { e.preventDefault(); applyLink(); }} className="p-1.5 rounded-lg text-bento-green hover:bg-accent transition-colors cursor-pointer" data-tooltip="Aplicar enlace"><Check className="w-4 h-4" /></button>
        </div>
      )}
    </BubbleMenu>
  );
}

// ─── Comment bubble (read-only documents) ─────────────────────────────────────────

/** In a read-only document text can still be commented. */
function CommentBubble({ editor, onComment }: { editor: Editor; onComment: () => void }) {
  return (
    <BubbleMenu
      editor={editor}
      options={{ placement: 'top' }}
      shouldShow={({ editor: e, from, to }) => from !== to && !e.isEditable}
      className="bg-card border border-border rounded-xl shadow-card-hover px-1 py-1 flex items-center animate-fade-in"
    >
      <button
        onMouseDown={(e) => { e.preventDefault(); onComment(); }}
        className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer flex items-center gap-1 text-xs font-semibold"
      >
        <ChatCircleText className="w-4 h-4" />
        Comentar
      </button>
    </BubbleMenu>
  );
}

// ─── Main editor component ─────────────────────────────────────────────────────────

const TipTapDocEditor = forwardRef<TipTapDocEditorHandle, TipTapDocEditorProps>(
  ({ initialMarkdown, collab = null, readOnly = false, resolvedUrls, onChange, onReady, onRequestComment, onCommentClick }, ref) => {
    const [showSlash, setShowSlash] = useState(true);
    const [viewReady, setViewReady] = useState(false);
    const commentClickRef = useRef(onCommentClick);
    commentClickRef.current = onCommentClick;
    const commentHighlights = useMemo(
      () => CommentHighlights.configure({ onClick: (id: string) => commentClickRef.current?.(id) }),
      []
    );

    const editor = useEditor({
      extensions: collab
        ? [...buildExtensions({ collaborative: true }), ...collab.extensions, commentHighlights]
        : [...buildExtensions(), commentHighlights],
      // A collaborative document's content comes from the shared state.
      content: collab ? undefined : markdownToTiptapHtml(normalizeMarkdown(initialMarkdown)),
      editable: !readOnly,
      editorProps: {
        attributes: {
          class: 'focus:outline-none font-body',
        },
      },
      onCreate: ({ editor: e }) => {
        onReady?.(pmDocToMarkdown(e.getJSON() as any));
        setViewReady(true);
      },
      onUpdate: ({ editor: e, transaction }) => {
        // `update` also fires for non-content events (e.g. setEditable); only real
        // document edits should count as changes.
        if (!transaction.docChanged) return;
        onChange(pmDocToMarkdown(e.getJSON() as any), !!collab && collab.isRemote(transaction));
      },
    });

    // Reflect readOnly changes without emitting a spurious update.
    useEffect(() => {
      editor?.setEditable(!readOnly, false);
    }, [editor, readOnly]);

    useImperativeHandle(ref, (): TipTapDocEditorHandle => ({
      getMarkdown: () => (editor ? pmDocToMarkdown(editor.getJSON() as any) : ''),
      setMarkdown: (md: string) => {
        if (!editor) return md;
        editor.commands.setContent(markdownToTiptapHtml(normalizeMarkdown(md)), { emitUpdate: false });
        return pmDocToMarkdown(editor.getJSON() as any);
      },
      insertImage: (src: string, alt: string) => {
        editor?.chain().focus().insertContent({ type: 'mediaImage', attrs: { src, alt } }).run();
      },
      insertVideo: (src: string) => {
        editor?.chain().focus().insertContent({ type: 'mediaVideo', attrs: { src } }).run();
      },
      focus: () => editor?.commands.focus(),

      startCommentDraft: () => {
        if (!editor) return null;
        const { from, to } = editor.state.selection;
        if (from === to) return null;
        const anchor = anchorAt(editor.state.doc, from, to);
        if (!anchor) return null;
        editor.view.dispatch(editor.state.tr.setMeta(commentHighlightsKey, { type: 'add', id: DRAFT_COMMENT_ID, from, to }));
        return anchor;
      },
      endCommentDraft: (threadId?: string) => {
        if (!editor) return;
        const meta = threadId
          ? { type: 'rename', from: DRAFT_COMMENT_ID, to: threadId }
          : { type: 'remove', id: DRAFT_COMMENT_ID };
        editor.view.dispatch(editor.state.tr.setMeta(commentHighlightsKey, meta));
      },
      setCommentThreads: (threads: HighlightThread[]) => {
        if (!editor || editor.isDestroyed) return;
        editor.view.dispatch(editor.state.tr.setMeta(commentHighlightsKey, { type: 'set', threads }));
      },
      setActiveComment: (id: string | null) => {
        if (!editor || editor.isDestroyed) return;
        editor.view.dispatch(editor.state.tr.setMeta(commentHighlightsKey, { type: 'active', id }));
      },
      getCommentPlacements: () => {
        const out: Record<string, { pos: number; anchor: DocCommentAnchor | null }> = {};
        if (!editor || editor.isDestroyed) return out;
        commentRanges(editor.state).forEach((r, id) => {
          if (id.startsWith(DRAFT_COMMENT_ID)) return;
          out[id] = { pos: r.from, anchor: anchorAt(editor.state.doc, r.from, r.to) };
        });
        return out;
      },
      scrollToComment: (id: string) => {
        if (!editor || editor.isDestroyed) return;
        const r = commentRanges(editor.state).get(id);
        if (!r) return;
        const { node } = editor.view.domAtPos(r.from);
        const el = (node.nodeType === Node.TEXT_NODE ? node.parentElement : node) as HTMLElement | null;
        el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      },
    }), [editor]);

    const assets = useMemo(() => ({ resolvedUrls }), [resolvedUrls]);

    if (!editor) return null;

    return (
      <EditorAssetsProvider value={assets}>
        <EditorContent editor={editor} />
        {viewReady && editor.isEditable && <BlockGutter editor={editor} />}
        {viewReady && editor.isEditable && <FormatBubble editor={editor} onComment={onRequestComment} />}
        {viewReady && !editor.isEditable && onRequestComment && <CommentBubble editor={editor} onComment={onRequestComment} />}
        {viewReady && <LinkPopover editor={editor} />}
        {viewReady && editor.isEditable && <RefMenu editor={editor} />}
        {viewReady && editor.isEditable && showSlash && <SlashMenu editor={editor} onClose={() => setShowSlash(true)} />}
      </EditorAssetsProvider>
    );
  }
);

TipTapDocEditor.displayName = 'TipTapDocEditor';

export default TipTapDocEditor;
