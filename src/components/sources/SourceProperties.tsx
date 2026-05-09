import { FlipHorizontal, Layers } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { Toggle } from '../ui/Toggle';
import { type CanvasSource, CANVAS_WIDTH, CANVAS_HEIGHT } from '../../types/studio';

function clamp(v: number, min: number, max: number) { return Math.max(min, Math.min(max, v)); }

export function SourceProperties() {
  const { state, dispatch } = useStudio();
  const src = state.sources.find(s => s.id === state.selectedSourceId);

  if (!src) {
    return (
      <div className="px-3 py-4 text-xs text-slate-600 text-center">
        Click a source on the canvas to select it
      </div>
    );
  }

  const update = (patch: Partial<CanvasSource>) => {
    dispatch({ type: 'UPDATE_SOURCE', id: src.id, patch });
  };

  const setFull = () => update({ x: 0, y: 0, width: CANVAS_WIDTH, height: CANVAS_HEIGHT });
  const setHalf = (pos: 'left' | 'right' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right') => {
    const HW = CANVAS_WIDTH / 2, HH = CANVAS_HEIGHT / 2;
    const positions = {
      left: { x: 0, y: 0, width: HW, height: CANVAS_HEIGHT },
      right: { x: HW, y: 0, width: HW, height: CANVAS_HEIGHT },
      'top-left': { x: 0, y: 0, width: HW, height: HH },
      'top-right': { x: HW, y: 0, width: HW, height: HH },
      'bottom-left': { x: 0, y: HH, width: HW, height: HH },
      'bottom-right': { x: HW, y: HH, width: HW, height: HH },
    };
    update(positions[pos]);
  };

  return (
    <div className="px-3 py-3 space-y-3 border-t border-white/5">
      <p className="text-xs text-slate-500 font-medium">Source Properties</p>

      {/* Position & Size */}
      <div className="grid grid-cols-2 gap-2">
        {[
          { label: 'X', field: 'x' as const, min: 0, max: CANVAS_WIDTH },
          { label: 'Y', field: 'y' as const, min: 0, max: CANVAS_HEIGHT },
          { label: 'W', field: 'width' as const, min: 40, max: CANVAS_WIDTH },
          { label: 'H', field: 'height' as const, min: 40, max: CANVAS_HEIGHT },
        ].map(({ label, field, min, max }) => (
          <div key={field} className="flex items-center gap-1.5">
            <span className="text-xs text-slate-600 w-4">{label}</span>
            <input
              type="number"
              value={Math.round(src[field] as number)}
              onChange={e => update({ [field]: clamp(+e.target.value, min, max) })}
              className="flex-1 bg-[#0a0a12] border border-white/10 rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-indigo-500 w-0"
            />
          </div>
        ))}
      </div>

      {/* Quick layouts */}
      <div>
        <p className="text-xs text-slate-600 mb-1.5">Quick Layout</p>
        <div className="grid grid-cols-3 gap-1">
          <button onClick={setFull} className="text-xs px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors col-span-3">
            Full Screen
          </button>
          <button onClick={() => setHalf('left')} className="text-xs px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors">Left</button>
          <button onClick={() => setHalf('right')} className="text-xs px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors">Right</button>
          <button onClick={() => setHalf('top-left')} className="text-xs px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors">TL</button>
          <button onClick={() => setHalf('top-right')} className="text-xs px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors">TR</button>
          <button onClick={() => setHalf('bottom-left')} className="text-xs px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors">BL</button>
          <button onClick={() => setHalf('bottom-right')} className="text-xs px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors">BR</button>
        </div>
      </div>

      {/* Options */}
      <div className="space-y-2">
        {(src.type === 'camera' || src.type === 'external-camera' || src.type === 'screen') && (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <FlipHorizontal size={11} className="text-slate-500" />
              Mirror
            </div>
            <Toggle checked={!!src.mirror} size="sm" onChange={v => update({ mirror: v })} />
          </div>
        )}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Layers size={11} className="text-slate-500" />
            Z-Order
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => dispatch({ type: 'REORDER_SOURCE', id: src.id, direction: 'down' })}
              className="text-xs px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/10 text-slate-400 transition-colors"
            >↑</button>
            <button
              onClick={() => dispatch({ type: 'REORDER_SOURCE', id: src.id, direction: 'up' })}
              className="text-xs px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/10 text-slate-400 transition-colors"
            >↓</button>
          </div>
        </div>
      </div>
    </div>
  );
}
