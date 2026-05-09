import { useState } from 'react';
import {
  Plus, Eye, EyeOff, Trash2, ArrowUp, ArrowDown,
  Camera, Monitor, Globe, BarChart2, Edit3, Check, X, Video,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { AddSourceModal } from './AddSourceModal';
import { ScoreboardEditor } from './ScoreboardEditor';
import { type CanvasSource } from '../../types/studio';
import { Button } from '../ui/Button';

const TYPE_ICONS = {
  camera: Camera,
  'external-camera': Video,
  screen: Monitor,
  overlay: Globe,
  scoreboard: BarChart2,
  image: Globe,
} as const;

const TYPE_COLORS = {
  camera: '#6366f1',
  'external-camera': '#8b5cf6',
  screen: '#0ea5e9',
  overlay: '#10b981',
  scoreboard: '#f59e0b',
  image: '#8b5cf6',
} as const;

export function SourcePanel() {
  const { state, dispatch, stopSourceStream, getActiveSceneSources } = useStudio();
  const [addOpen, setAddOpen] = useState(false);
  const [scoreboardEdit, setScoreboardEdit] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const sources = getActiveSceneSources().slice().reverse(); // display top-to-bottom

  const toggleVisibility = (src: CanvasSource) => {
    dispatch({ type: 'UPDATE_SOURCE', id: src.id, patch: { visible: !src.visible } });
  };

  const removeSource = (src: CanvasSource) => {
    if (src.stream) {
      stopSourceStream(src.id);
    } else {
      dispatch({ type: 'REMOVE_SOURCE', id: src.id });
    }
  };

  const startRename = (src: CanvasSource) => {
    setRenaming(src.id);
    setRenameValue(src.name);
  };

  const commitRename = (id: string) => {
    if (renameValue.trim()) {
      dispatch({ type: 'UPDATE_SOURCE', id, patch: { name: renameValue.trim() } });
    }
    setRenaming(null);
  };

  const scoreboardSource = scoreboardEdit
    ? state.sources.find(s => s.id === scoreboardEdit)
    : null;

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-white/5">
        <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Sources</h2>
        <Button
          variant="ghost"
          size="sm"
          icon={<Plus size={13} />}
          onClick={() => setAddOpen(true)}
          className="text-indigo-400 hover:text-indigo-300"
        >
          Add
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto py-1">
        {sources.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-32 text-slate-600 px-4 text-center">
            <p className="text-xs">No sources yet</p>
            <button
              onClick={() => setAddOpen(true)}
              className="mt-2 text-xs text-indigo-500 hover:text-indigo-400"
            >
              + Add first source
            </button>
          </div>
        ) : (
          sources.map(src => {
            const Icon = TYPE_ICONS[src.type] ?? Globe;
            const color = TYPE_COLORS[src.type] ?? '#6366f1';
            const isSelected = state.selectedSourceId === src.id;
            const isRenaming = renaming === src.id;

            return (
              <div
                key={src.id}
                className={`group flex items-center gap-2 px-3 py-2 cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-indigo-600/15 border-l-2 border-indigo-500'
                    : 'hover:bg-white/5 border-l-2 border-transparent'
                }`}
                onClick={() => dispatch({ type: 'SELECT_SOURCE', id: src.id })}
              >
                <div
                  className="w-7 h-7 rounded-md flex items-center justify-center shrink-0"
                  style={{ backgroundColor: `${color}18`, color }}
                >
                  <Icon size={13} />
                </div>
                <div className="flex-1 min-w-0">
                  {isRenaming ? (
                    <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                      <input
                        autoFocus
                        value={renameValue}
                        onChange={e => setRenameValue(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') commitRename(src.id);
                          if (e.key === 'Escape') setRenaming(null);
                        }}
                        className="flex-1 bg-[#0a0a12] border border-indigo-500/50 rounded px-1.5 py-0.5 text-xs text-white focus:outline-none min-w-0"
                      />
                      <button onClick={() => commitRename(src.id)} className="text-green-400 hover:text-green-300">
                        <Check size={12} />
                      </button>
                      <button onClick={() => setRenaming(null)} className="text-slate-500 hover:text-slate-300">
                        <X size={12} />
                      </button>
                    </div>
                  ) : (
                    <p className={`text-xs font-medium truncate ${src.visible ? 'text-white' : 'text-slate-500 line-through'}`}>
                      {src.name}
                    </p>
                  )}
                  <p className="text-xs text-slate-600 capitalize">{src.type}</p>
                </div>
                {/* Actions */}
                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  {src.type === 'scoreboard' && (
                    <button
                      onClick={e => { e.stopPropagation(); setScoreboardEdit(src.id); }}
                      className="w-6 h-6 flex items-center justify-center text-slate-500 hover:text-amber-400 hover:bg-white/10 rounded transition-colors"
                      title="Edit scoreboard"
                    >
                      <Edit3 size={11} />
                    </button>
                  )}
                  <button
                    onClick={e => { e.stopPropagation(); startRename(src); }}
                    className="w-6 h-6 flex items-center justify-center text-slate-500 hover:text-white hover:bg-white/10 rounded transition-colors"
                    title="Rename"
                  >
                    <Edit3 size={11} />
                  </button>
                  <button
                    onClick={e => { e.stopPropagation(); dispatch({ type: 'REORDER_SOURCE', id: src.id, direction: 'down' }); }}
                    className="w-6 h-6 flex items-center justify-center text-slate-500 hover:text-white hover:bg-white/10 rounded transition-colors"
                    title="Move down"
                  >
                    <ArrowDown size={11} />
                  </button>
                  <button
                    onClick={e => { e.stopPropagation(); dispatch({ type: 'REORDER_SOURCE', id: src.id, direction: 'up' }); }}
                    className="w-6 h-6 flex items-center justify-center text-slate-500 hover:text-white hover:bg-white/10 rounded transition-colors"
                    title="Move up"
                  >
                    <ArrowUp size={11} />
                  </button>
                  <button
                    onClick={e => { e.stopPropagation(); toggleVisibility(src); }}
                    className="w-6 h-6 flex items-center justify-center text-slate-500 hover:text-white hover:bg-white/10 rounded transition-colors"
                    title={src.visible ? 'Hide' : 'Show'}
                  >
                    {src.visible ? <Eye size={11} /> : <EyeOff size={11} />}
                  </button>
                  <button
                    onClick={e => { e.stopPropagation(); removeSource(src); }}
                    className="w-6 h-6 flex items-center justify-center text-slate-500 hover:text-red-400 hover:bg-white/10 rounded transition-colors"
                    title="Remove"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <AddSourceModal open={addOpen} onClose={() => setAddOpen(false)} />

      {scoreboardSource && (
        <ScoreboardEditor
          open={!!scoreboardEdit}
          source={scoreboardSource}
          onClose={() => setScoreboardEdit(null)}
        />
      )}
    </div>
  );
}
