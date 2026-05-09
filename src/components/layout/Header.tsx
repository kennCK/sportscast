import { Tv2, Wifi, WifiOff, Circle } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function Header() {
  const { state } = useStudio();

  return (
    <header
      className="flex items-center justify-between px-4 border-b border-white/8 shrink-0"
      style={{ height: 48, background: '#12121e' }}
    >
      {/* Logo */}
      <div className="flex items-center gap-2.5">
        <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center">
          <Tv2 size={15} className="text-white" />
        </div>
        <div>
          <span className="text-sm font-bold text-white">SportsCast</span>
          <span className="text-xs text-slate-500 ml-1.5 font-medium">by StatsCentral</span>
        </div>
      </div>

      {/* Status indicators */}
      <div className="flex items-center gap-3">
        {state.isRecording && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30">
            <Circle size={7} className="text-amber-400 fill-amber-400 animate-pulse" />
            <span className="text-xs font-semibold text-amber-400">REC</span>
            <span className="text-xs text-amber-300/70 font-mono">{formatDuration(state.recordingDuration)}</span>
          </div>
        )}

        {state.isLive ? (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-500/15 border border-red-500/30">
            <Circle size={7} className="text-red-400 fill-red-400 live-dot" />
            <span className="text-xs font-bold text-red-400">LIVE</span>
            <span className="text-xs text-red-300/70 font-mono">{formatDuration(state.liveDuration)}</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/5 border border-white/8">
            <WifiOff size={11} className="text-slate-600" />
            <span className="text-xs text-slate-600">Off Air</span>
          </div>
        )}

        {/* Enabled destinations */}
        {state.streamTargets.some(t => t.enabled) && (
          <div className="flex items-center gap-1">
            {state.streamTargets.filter(t => t.enabled).map(t => (
              <div
                key={t.platform}
                className="flex items-center gap-1 px-2 py-0.5 rounded text-xs border"
                style={{
                  color: t.platform === 'youtube' ? '#ff4444' : t.platform === 'facebook' ? '#4488ff' : '#6366f1',
                  borderColor: t.platform === 'youtube' ? '#ff444433' : t.platform === 'facebook' ? '#4488ff33' : '#6366f133',
                  backgroundColor: t.platform === 'youtube' ? '#ff444410' : t.platform === 'facebook' ? '#4488ff10' : '#6366f110',
                }}
              >
                <Wifi size={10} />
                <span className="font-medium capitalize">{t.platform === 'custom' ? 'RTMP' : t.platform}</span>
              </div>
            ))}
          </div>
        )}

        {/* Sources count */}
        <div className="text-xs text-slate-600 font-mono">
          {state.sources.length} source{state.sources.length !== 1 ? 's' : ''}
        </div>
      </div>
    </header>
  );
}
