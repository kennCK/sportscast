import { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useStudio } from '../../context/StudioContext';
import { type CanvasSource, type ScoreboardData } from '../../types/studio';

const SPORTS = ['Basketball', 'Football', 'Soccer', 'Baseball', 'Hockey', 'Volleyball', 'Tennis', 'Other'];

interface Props {
  open: boolean;
  source: CanvasSource;
  onClose: () => void;
}

export function ScoreboardEditor({ open, source, onClose }: Props) {
  const { dispatch } = useStudio();
  const [data, setData] = useState<ScoreboardData>(
    source.scoreboardData ?? {
      homeTeam: 'HOME', awayTeam: 'AWAY',
      homeScore: 0, awayScore: 0,
      period: '1st', clock: '00:00', sport: 'Basketball',
    }
  );

  useEffect(() => {
    if (source.scoreboardData) setData(source.scoreboardData);
  }, [source.scoreboardData]);

  const update = (patch: Partial<ScoreboardData>) => {
    const next = { ...data, ...patch };
    setData(next);
    dispatch({ type: 'UPDATE_SOURCE', id: source.id, patch: { scoreboardData: next } });
  };

  const adj = (field: 'homeScore' | 'awayScore', delta: number) => {
    update({ [field]: Math.max(0, data[field] + delta) });
  };

  return (
    <Modal open={open} onClose={onClose} title="Edit Scoreboard" size="md">
      <div className="space-y-4">
        <div>
          <label className="text-xs text-slate-500 mb-1.5 block">Sport</label>
          <select
            value={data.sport}
            onChange={e => update({ sport: e.target.value })}
            className="w-full bg-[#0a0a12] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
          >
            {SPORTS.map(s => <option key={s}>{s}</option>)}
          </select>
        </div>

        {/* Teams & Scores */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-xs text-slate-500 block">Home Team</label>
            <input
              value={data.homeTeam}
              onChange={e => update({ homeTeam: e.target.value })}
              className="w-full bg-[#0a0a12] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
            <div className="flex items-center gap-2">
              <button onClick={() => adj('homeScore', -1)} className="w-8 h-8 rounded-md bg-white/5 hover:bg-white/10 text-white text-lg font-bold transition-colors">-</button>
              <div className="flex-1 text-center text-2xl font-bold text-white">{data.homeScore}</div>
              <button onClick={() => adj('homeScore', 1)} className="w-8 h-8 rounded-md bg-white/5 hover:bg-white/10 text-white text-lg font-bold transition-colors">+</button>
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-xs text-slate-500 block">Away Team</label>
            <input
              value={data.awayTeam}
              onChange={e => update({ awayTeam: e.target.value })}
              className="w-full bg-[#0a0a12] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
            <div className="flex items-center gap-2">
              <button onClick={() => adj('awayScore', -1)} className="w-8 h-8 rounded-md bg-white/5 hover:bg-white/10 text-white text-lg font-bold transition-colors">-</button>
              <div className="flex-1 text-center text-2xl font-bold text-white">{data.awayScore}</div>
              <button onClick={() => adj('awayScore', 1)} className="w-8 h-8 rounded-md bg-white/5 hover:bg-white/10 text-white text-lg font-bold transition-colors">+</button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-slate-500 mb-1.5 block">Period / Quarter</label>
            <input
              value={data.period}
              onChange={e => update({ period: e.target.value })}
              placeholder="1st, 2nd, OT..."
              className="w-full bg-[#0a0a12] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1.5 block">Clock</label>
            <input
              value={data.clock}
              onChange={e => update({ clock: e.target.value })}
              placeholder="12:00"
              className="w-full bg-[#0a0a12] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <Button variant="primary" fullWidth onClick={onClose}>Done</Button>
      </div>
    </Modal>
  );
}
