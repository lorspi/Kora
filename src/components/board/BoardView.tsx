/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** A whiteboard: Excalidraw on a file of the project, with links to its tasks and files. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Excalidraw, MainMenu, CaptureUpdateAction, convertToExcalidrawElements, getSceneVersion, restore, serializeAsJSON } from '@excalidraw/excalidraw';
import type { ExcalidrawImperativeAPI, ExcalidrawInitialDataState } from '@excalidraw/excalidraw/types';
import '@excalidraw/excalidraw/index.css';
import { LinkSimple } from '@phosphor-icons/react';
import { useProjectStore } from '../../store';
import { useUI } from '../../lib/ui';
import type { DocMetadata } from '../../types';
import { useDocFile } from '../../hooks/useDocFile';
import { packBoard, parseBoard, unpackBoard, type BoardData } from '../../lib/board';
import { openRefRoute } from '../../lib/richText';
import type { RefItem } from '../../lib/refSearch';
import { DocFileError, DocFileHeader } from '../DocFileHeader';
import { RefPicker } from '../RefPicker';

// Its fonts are served with Kora (see vite.config.ts), not from a CDN
(window as any).EXCALIDRAW_ASSET_PATH = '/excalidraw/';

const LIBRARY_KEY = 'kora-board-library';

function useDarkTheme(): boolean {
  const read = () => document.documentElement.classList.contains('dark');
  const [dark, setDark] = useState(read);
  useEffect(() => {
    const observer = new MutationObserver(() => setDark(read()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);
  return dark;
}

export default function BoardView({ doc }: { doc: DocMetadata }) {
  const adapter = useProjectStore((s) => s.adapter);
  const { toast } = useUI();
  const dark = useDarkTheme();
  const apiRef = useRef<ExcalidrawImperativeAPI | null>(null);
  const [initial, setInitial] = useState<{ loadId: number; data: ExcalidrawInitialDataState } | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const storedImages = useRef(new Map<string, string>());
  const missingImages = useRef<BoardData['files']>({});
  /** What is in the file: changes of selection or zoom don't count as changes. */
  const baseline = useRef<string | null>(null);

  const serialize = useCallback(async () => {
    const api = apiRef.current;
    if (!api || baseline.current === null) throw new Error('The board is not ready');
    const json = serializeAsJSON(api.getSceneElements(), api.getAppState(), api.getFiles(), 'local');
    const text = await packBoard(json, useProjectStore.getState().adapter, storedImages.current);
    const missing = missingImages.current ?? {};
    if (!Object.keys(missing).length) return text;
    const board = parseBoard(text);
    return `${JSON.stringify({ ...board, files: { ...missing, ...board.files } }, null, 2)}\n`;
  }, []);

  const file = useDocFile(doc.id, serialize);

  useEffect(() => {
    if (file.content === null) return;
    let cancelled = false;
    (async () => {
      try {
        const { board, missing } = await unpackBoard(parseBoard(file.content!), adapter, storedImages.current);
        const restored = restore(board as any, null, null, { repairBindings: true });
        let libraryItems;
        try {
          libraryItems = JSON.parse(localStorage.getItem(LIBRARY_KEY) || '[]');
        } catch {
          libraryItems = [];
        }
        if (cancelled) return;
        missingImages.current = missing;
        baseline.current = null;
        setParseError(null);
        setInitial({
          loadId: file.loadId,
          data: { elements: restored.elements, appState: { ...board.appState, collaborators: new Map() } as any, files: restored.files, libraryItems, scrollToContent: true },
        });
      } catch (e: any) {
        if (!cancelled) setParseError(e instanceof SyntaxError ? 'El contenido del archivo está dañado.' : e?.message || 'No se pudo leer la pizarra.');
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.loadId]);

  // Opens with everything in sight (once it is laid out and knows its size)
  useEffect(() => {
    if (!initial) return;
    const timer = setTimeout(() => apiRef.current?.scrollToContent(undefined, { fitToContent: true, animate: false }), 150);
    return () => clearTimeout(timer);
  }, [initial]);

  const { changed } = file;
  const onChange = useCallback(
    (elements: readonly any[], appState: any, files: Record<string, unknown>) => {
      const version = `${getSceneVersion(elements as any)}|${appState.viewBackgroundColor}|${appState.gridSize}|${appState.gridModeEnabled}|${Object.keys(files).length}`;
      if (baseline.current === version) return;
      const first = baseline.current === null;
      baseline.current = version;
      if (!first) changed();
    },
    [changed]
  );

  const link = (item: RefItem) => {
    setPicking(false);
    const api = apiRef.current;
    if (!api) return;
    const state = api.getAppState();
    const selected = state.selectedElementIds;
    const elements = api.getSceneElementsIncludingDeleted();
    const chosen = elements.filter((e) => !e.isDeleted && selected[e.id]);
    if (chosen.length) {
      api.updateScene({
        elements: elements.map((e) =>
          chosen.includes(e) ? { ...e, link: item.href, version: e.version + 1, versionNonce: Math.floor(Math.random() * 2 ** 31), updated: Date.now() } : e
        ),
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      });
      toast(chosen.length === 1 ? 'Elemento enlazado' : `${chosen.length} elementos enlazados`, 'success');
      return;
    }
    // Nothing selected: a card in the middle of the screen
    const width = 260;
    const card = convertToExcalidrawElements([
      {
        type: 'rectangle',
        x: state.width / 2 / state.zoom.value - state.scrollX - width / 2,
        y: state.height / 2 / state.zoom.value - state.scrollY - 35,
        width,
        height: 70,
        roundness: { type: 3 },
        backgroundColor: item.kind === 'task' ? '#a5d8ff' : '#ffec99',
        fillStyle: 'solid',
        link: item.href,
        label: { text: item.title, fontSize: 16 },
      },
    ]);
    api.updateScene({
      elements: [...elements, ...card],
      appState: { selectedElementIds: { [card[0].id]: true } },
      captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    });
  };

  const error = file.loadError ?? parseError;
  const readOnly = !!file.lockedBy;
  const uiOptions = useMemo(
    () => ({ canvasActions: { loadScene: false, saveToActiveFile: false, toggleTheme: false, export: false as const } }),
    []
  );

  return (
    <div className="flex-1 flex flex-col h-full bg-background overflow-hidden">
      <DocFileHeader doc={doc} file={error && !file.loadError ? { ...file, loadError: error } : file}>
        {!readOnly && !error && (
          <button
            onClick={() => setPicking(true)}
            data-tooltip="Enlaza lo seleccionado, o agrega una tarjeta enlazada"
            className="h-[30px] px-3 rounded-xl border border-border bg-card text-xs font-semibold flex items-center gap-1.5 hover:bg-accent transition-colors cursor-pointer whitespace-nowrap"
          >
            <LinkSimple className="w-3.5 h-3.5 text-bento-blue" /> Enlazar tarea o archivo
          </button>
        )}
      </DocFileHeader>
      {error ? (
        <DocFileError message={error} />
      ) : !initial ? (
        <div className="flex-1 flex items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>
      ) : (
        <div
          className="flex-1 min-h-0 kora-board"
          onKeyDown={(e) => {
            // Ctrl+K edits the link of what is selected; otherwise it is Kora's search
            const selected = Object.keys(apiRef.current?.getAppState().selectedElementIds ?? {}).length;
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && selected) e.nativeEvent.stopPropagation();
          }}
        >
          <Excalidraw
            key={initial.loadId}
            excalidrawAPI={(api) => {
              apiRef.current = api;
            }}
            initialData={initial.data}
            onChange={onChange as any}
            onLibraryChange={(items) => {
              try {
                localStorage.setItem(LIBRARY_KEY, JSON.stringify(items));
              } catch {
                // Too big for this browser: it lasts until the board is closed
              }
            }}
            onLinkOpen={(element, event) => {
              if (element.link && openRefRoute(element.link)) event.preventDefault();
            }}
            viewModeEnabled={readOnly}
            theme={dark ? 'dark' : 'light'}
            langCode="es-ES"
            name={doc.title}
            UIOptions={uiOptions}
          >
            <MainMenu>
              <MainMenu.DefaultItems.SaveAsImage />
              <MainMenu.DefaultItems.SearchMenu />
              <MainMenu.DefaultItems.Help />
              <MainMenu.DefaultItems.ClearCanvas />
              <MainMenu.Separator />
              <MainMenu.DefaultItems.ChangeCanvasBackground />
            </MainMenu>
          </Excalidraw>
        </div>
      )}
      {picking && <RefPicker title="Enlazar tarea o archivo" exclude={doc.id} onPick={link} onClose={() => setPicking(false)} />}
    </div>
  );
}
