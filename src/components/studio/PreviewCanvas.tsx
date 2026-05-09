import React, { useRef, useCallback, useEffect, useState } from 'react';
import { useStudio } from '../../context/StudioContext';
import { useCanvasRenderer, getResizeHandle, isInsideSource } from '../../hooks/useCanvasRenderer';
import { type CanvasSource, CANVAS_WIDTH, CANVAS_HEIGHT } from '../../types/studio';

type DragMode = 'move' | 'resize';

interface DragState {
  mode: DragMode;
  sourceId: string;
  startX: number;
  startY: number;
  origX: number;
  origY: number;
  origW: number;
  origH: number;
  handleIdx: number;
}

export function PreviewCanvas() {
  const { state, dispatch, canvasRef, videoRefs, getActiveSceneSources } = useStudio();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const [displaySize, setDisplaySize] = useState({ width: 0, height: 0 });

  const getSources = useCallback(() => getActiveSceneSources(), [getActiveSceneSources]);

  // ResizeObserver: keep canvas letterboxed within wrapper
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const byWidth = { w: width, h: width * (CANVAS_HEIGHT / CANVAS_WIDTH) };
      const byHeight = { w: height * (CANVAS_WIDTH / CANVAS_HEIGHT), h: height };
      if (byWidth.h <= height) {
        setDisplaySize({ width: byWidth.w, height: byWidth.h });
      } else {
        setDisplaySize({ width: byHeight.w, height: byHeight.h });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useCanvasRenderer({ canvasRef, videoRefs, getSources, selectedSourceId: state.selectedSourceId });

  const toCanvasCoords = useCallback((clientX: number, clientY: number): [number, number] => {
    const canvas = canvasRef.current;
    if (!canvas) return [0, 0];
    const rect = canvas.getBoundingClientRect();
    return [
      (clientX - rect.left) * (CANVAS_WIDTH / rect.width),
      (clientY - rect.top) * (CANVAS_HEIGHT / rect.height),
    ];
  }, [canvasRef]);

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return;
    const [cx, cy] = toCanvasCoords(e.clientX, e.clientY);
    const sources = getSources();

    // Check resize handles on selected source first
    if (state.selectedSourceId) {
      const sel = sources.find(s => s.id === state.selectedSourceId);
      if (sel) {
        const hIdx = getResizeHandle(sel, cx, cy);
        if (hIdx !== -1) {
          dragRef.current = {
            mode: 'resize', sourceId: sel.id,
            startX: cx, startY: cy,
            origX: sel.x, origY: sel.y, origW: sel.width, origH: sel.height,
            handleIdx: hIdx,
          };
          e.preventDefault();
          return;
        }
      }
    }

    // Hit-test sources (top z-index first)
    for (let i = sources.length - 1; i >= 0; i--) {
      const src = sources[i];
      if (!src.visible) continue;
      if (isInsideSource(src, cx, cy)) {
        dispatch({ type: 'SELECT_SOURCE', id: src.id });
        dragRef.current = {
          mode: 'move', sourceId: src.id,
          startX: cx, startY: cy,
          origX: src.x, origY: src.y, origW: src.width, origH: src.height,
          handleIdx: -1,
        };
        e.preventDefault();
        return;
      }
    }
    dispatch({ type: 'SELECT_SOURCE', id: null });
  }, [toCanvasCoords, getSources, state.selectedSourceId, dispatch]);

  const onMouseMove = useCallback((e: MouseEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const [cx, cy] = toCanvasCoords(e.clientX, e.clientY);
    const dx = cx - drag.startX;
    const dy = cy - drag.startY;

    if (drag.mode === 'move') {
      dispatch({
        type: 'UPDATE_SOURCE', id: drag.sourceId, patch: {
          x: Math.max(0, Math.min(CANVAS_WIDTH - drag.origW, drag.origX + dx)),
          y: Math.max(0, Math.min(CANVAS_HEIGHT - drag.origH, drag.origY + dy)),
        },
      });
    } else {
      applyResize(drag, cx, cy, dispatch);
    }
  }, [toCanvasCoords, dispatch]);

  const onMouseUp = useCallback(() => { dragRef.current = null; }, []);

  useEffect(() => {
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [onMouseMove, onMouseUp]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.key === 'Delete' || e.key === 'Backspace') && state.selectedSourceId) {
        const tag = (document.activeElement as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        dispatch({ type: 'REMOVE_SOURCE', id: state.selectedSourceId });
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [state.selectedSourceId, dispatch]);

  const overlaySources = getSources().filter(s => s.type === 'overlay' && s.visible);
  const hasSources = getSources().length > 0;

  return (
    <div
      ref={wrapperRef}
      className="relative w-full h-full flex items-center justify-center"
      style={{ background: '#050508' }}
    >
      {/* Letterboxed canvas container — sized by ResizeObserver */}
      <div
        className="relative shrink-0"
        style={{
          width: displaySize.width || '100%',
          height: displaySize.height || 'auto',
          boxShadow: '0 0 0 1px rgba(255,255,255,0.06), 0 8px 40px rgba(0,0,0,0.6)',
        }}
      >
        <canvas
          ref={canvasRef as React.RefObject<HTMLCanvasElement>}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          className="block"
          style={{
            width: '100%',
            height: '100%',
            cursor: state.selectedSourceId ? 'move' : 'crosshair',
          }}
          onMouseDown={onMouseDown}
        />

        {/* Overlay iframes — rendered at 1920×1080 and scaled to fit */}
        {overlaySources.map(src => (
          <OverlayFrame key={src.id} source={src} displaySize={displaySize} />
        ))}

        {/* Empty state */}
        {!hasSources && (
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none">
            <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-3">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#6366f1" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M23 7l-7 5 7 5V7z"/>
                <rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>
              </svg>
            </div>
            <p className="text-slate-400 text-sm font-medium">No sources added</p>
            <p className="text-slate-600 text-xs mt-1">Use the Sources panel to add Camera, Screen, or Overlay</p>
          </div>
        )}

        {/* LIVE badge overlay */}
        {state.isLive && (
          <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2 py-1 rounded bg-red-600/90 backdrop-blur-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-white live-dot" />
            <span className="text-white text-xs font-bold tracking-wide">LIVE</span>
          </div>
        )}
        {state.isRecording && (
          <div className="absolute top-3 left-3 ml-16 flex items-center gap-1.5 px-2 py-1 rounded bg-black/60 backdrop-blur-sm border border-white/10">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
            <span className="text-amber-300 text-xs font-semibold">REC</span>
          </div>
        )}
      </div>

      {/* Safe-area info bar */}
      <div className="absolute bottom-2 right-3 text-xs text-white/20 font-mono select-none pointer-events-none">
        {CANVAS_WIDTH}×{CANVAS_HEIGHT}
      </div>
    </div>
  );
}

const OVERLAY_NATIVE_W = 1920;
const OVERLAY_NATIVE_H = 1080;

function OverlayFrame({
  source,
  displaySize,
}: {
  source: CanvasSource;
  displaySize: { width: number; height: number };
}) {
  // Scale from 1920×1080 native overlay size down to the actual displayed canvas pixels.
  // Both are 16:9 so one scale factor covers both axes.
  const scale = displaySize.width > 0 ? displaySize.width / OVERLAY_NATIVE_W : 1;

  return (
    // Container fills the entire canvas display area
    <div
      className="absolute inset-0 overflow-hidden"
      style={{ zIndex: 10, pointerEvents: 'none' }}
    >
      {/* iframe is always 1920×1080, then scaled down uniformly */}
      <iframe
        src={source.overlayUrl}
        title={source.name}
        allow="autoplay; fullscreen"
        referrerPolicy="no-referrer"
        style={{
          width: OVERLAY_NATIVE_W,
          height: OVERLAY_NATIVE_H,
          border: 'none',
          display: 'block',
          pointerEvents: 'none',
          transformOrigin: '0 0',
          transform: `scale(${scale})`,
        }}
      />
    </div>
  );
}

function applyResize(
  drag: DragState,
  cx: number,
  cy: number,
  dispatch: (a: { type: 'UPDATE_SOURCE'; id: string; patch: Partial<CanvasSource> }) => void,
) {
  const MIN = 40;
  const { origX, origY, origW, origH, handleIdx } = drag;
  let x = origX, y = origY, w = origW, h = origH;
  const right = origX + origW;
  const bottom = origY + origH;

  switch (handleIdx) {
    case 0: x = Math.min(cx, right - MIN); y = Math.min(cy, bottom - MIN); w = right - x; h = bottom - y; break;
    case 1: y = Math.min(cy, bottom - MIN); h = bottom - y; break;
    case 2: y = Math.min(cy, bottom - MIN); h = bottom - y; w = Math.max(MIN, cx - origX); break;
    case 3: x = Math.min(cx, right - MIN); w = right - x; break;
    case 4: w = Math.max(MIN, cx - origX); break;
    case 5: x = Math.min(cx, right - MIN); w = right - x; h = Math.max(MIN, cy - origY); break;
    case 6: h = Math.max(MIN, cy - origY); break;
    case 7: w = Math.max(MIN, cx - origX); h = Math.max(MIN, cy - origY); break;
  }
  x = Math.max(0, x); y = Math.max(0, y);
  if (x + w > CANVAS_WIDTH) w = CANVAS_WIDTH - x;
  if (y + h > CANVAS_HEIGHT) h = CANVAS_HEIGHT - y;
  dispatch({ type: 'UPDATE_SOURCE', id: drag.sourceId, patch: { x, y, width: w, height: h } });
}
