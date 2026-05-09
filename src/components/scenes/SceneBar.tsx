import { useState } from 'react';
import { Plus, Pencil, Trash2, Check, X } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';

export function SceneBar() {
  const { state, dispatch } = useStudio();
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');

  const addScene = () => {
    const id = `scene-${Date.now()}`;
    const name = newName.trim() || `Scene ${state.scenes.length + 1}`;
    dispatch({ type: 'ADD_SCENE', scene: { id, name, sourceIds: [] } });
    dispatch({ type: 'SET_ACTIVE_SCENE', id });
    setAdding(false);
    setNewName('');
  };

  return (
    <div className="flex items-center gap-1 px-2 h-full overflow-x-auto">
      <span className="text-xs text-slate-600 font-medium uppercase tracking-wider px-1 shrink-0">Scenes</span>
      <div className="w-px h-4 bg-white/10 mx-1" />

      {state.scenes.map(scene => {
        const isActive = scene.id === state.activeSceneId;
        const isRenaming = renaming === scene.id;
        return (
          <div
            key={scene.id}
            className={`group flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium cursor-pointer transition-all shrink-0 ${
              isActive
                ? 'bg-indigo-600 text-white'
                : 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white'
            }`}
            onClick={() => { if (!isRenaming) dispatch({ type: 'SET_ACTIVE_SCENE', id: scene.id }); }}
          >
            {isRenaming ? (
              <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                <input
                  autoFocus
                  value={renameValue}
                  onChange={e => setRenameValue(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      dispatch({ type: 'RENAME_SCENE', id: scene.id, name: renameValue.trim() || scene.name });
                      setRenaming(null);
                    }
                    if (e.key === 'Escape') setRenaming(null);
                  }}
                  className="bg-transparent border-b border-white/30 text-white text-xs w-24 focus:outline-none"
                />
                <button
                  onClick={() => {
                    dispatch({ type: 'RENAME_SCENE', id: scene.id, name: renameValue.trim() || scene.name });
                    setRenaming(null);
                  }}
                  className="text-green-400"
                >
                  <Check size={10} />
                </button>
                <button onClick={() => setRenaming(null)} className="text-slate-400">
                  <X size={10} />
                </button>
              </div>
            ) : (
              <>
                {scene.name}
                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={e => {
                      e.stopPropagation();
                      setRenaming(scene.id);
                      setRenameValue(scene.name);
                    }}
                    className="hover:text-white p-0.5 rounded hover:bg-white/20"
                    title="Rename"
                  >
                    <Pencil size={9} />
                  </button>
                  {state.scenes.length > 1 && (
                    <button
                      onClick={e => {
                        e.stopPropagation();
                        dispatch({ type: 'REMOVE_SCENE', id: scene.id });
                      }}
                      className="hover:text-red-400 p-0.5 rounded hover:bg-white/20"
                      title="Delete"
                    >
                      <Trash2 size={9} />
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        );
      })}

      {adding ? (
        <div className="flex items-center gap-1 px-2 py-1 rounded-md bg-white/10 shrink-0">
          <input
            autoFocus
            value={newName}
            onChange={e => setNewName(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') addScene();
              if (e.key === 'Escape') { setAdding(false); setNewName(''); }
            }}
            placeholder="Scene name"
            className="bg-transparent text-xs text-white w-24 focus:outline-none placeholder:text-slate-600"
          />
          <button onClick={addScene} className="text-green-400 hover:text-green-300"><Check size={10} /></button>
          <button onClick={() => { setAdding(false); setNewName(''); }} className="text-slate-500 hover:text-slate-300"><X size={10} /></button>
        </div>
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="flex items-center gap-1 px-2 py-1 rounded-md text-slate-600 hover:text-slate-300 hover:bg-white/5 text-xs transition-colors shrink-0"
          title="Add scene"
        >
          <Plus size={11} /> Scene
        </button>
      )}
    </div>
  );
}
