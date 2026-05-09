import { useState, useEffect, useRef } from 'react';
import {
  Settings, ChevronDown, ChevronUp, Eye, EyeOff,
  Video, VideoOff, Mic, MicOff, Download, AlertCircle, CheckCircle2, Loader2,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { useRecorder } from '../../hooks/useRecorder';
import { useWhipStream, youtubeWhipUrl } from '../../hooks/useWhipStream';
import { RtmpRelayModal } from './RtmpRelayModal';
import { Button } from '../ui/Button';
import { Toggle } from '../ui/Toggle';
import { type StreamPlatform, type StreamTarget } from '../../types/studio';

const PLATFORM_CONFIG: Record<StreamPlatform, { label: string; color: string; icon: React.ReactNode; placeholder: string; supportsWhip: boolean }> = {
  youtube: {
    label: 'YouTube Live',
    color: '#ff0000',
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
        <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.2 31.2 0 0 0 0 12a31.2 31.2 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31.2 31.2 0 0 0 24 12a31.2 31.2 0 0 0-.5-5.8zM9.7 15.5V8.5l6.3 3.5-6.3 3.5z"/>
      </svg>
    ),
    placeholder: 'xxxx-xxxx-xxxx-xxxx-xxxx',
    supportsWhip: true,
  },
  facebook: {
    label: 'Facebook Live',
    color: '#1877f2',
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
        <path d="M24 12.073C24 5.404 18.628 0 12 0S0 5.404 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047v-2.66c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.97h-1.513c-1.491 0-1.956.93-1.956 1.885v2.266h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z"/>
      </svg>
    ),
    placeholder: 'xxxxxxxxxxxxxxxxxxxx',
    supportsWhip: false,
  },
  custom: {
    label: 'Custom RTMP',
    color: '#6366f1',
    icon: <Settings size={14} />,
    placeholder: 'your-stream-key',
    supportsWhip: false,
  },
};

const RTMP_URLS: Record<StreamPlatform, string> = {
  youtube: 'rtmp://a.rtmp.youtube.com/live2',
  facebook: 'rtmps://live-api-s.facebook.com:443/rtmp',
  custom: '',
};

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function isWhipTarget(target: StreamTarget) {
  return target.platform === 'youtube' ||
    (target.platform === 'custom' && target.rtmpUrl.trim().toLowerCase().startsWith('https://'));
}

export function StreamPanel() {
  const { state, dispatch, canvasRef } = useStudio();
  const { isRecording, startRecording, stopRecording } = useRecorder({
    canvasRef,
    frameRate: state.settings.frameRate,
    videoBitrate: state.settings.videoBitrate,
  });

  const whip = useWhipStream({
    canvasRef,
    frameRate: state.settings.frameRate,
    micEnabled: state.settings.micEnabled,
  });

  const [showKeys, setShowKeys] = useState<Record<number, boolean>>({});
  const [expandedTarget, setExpandedTarget] = useState<number | null>(0);
  const [showSettings, setShowSettings] = useState(false);
  const [rtmpModalOpen, setRtmpModalOpen] = useState(false);

  const liveTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (state.isLive) {
      liveTimerRef.current = setInterval(() => dispatch({ type: 'TICK_LIVE_DURATION' }), 1000);
    } else {
      if (liveTimerRef.current) clearInterval(liveTimerRef.current);
    }
    return () => { if (liveTimerRef.current) clearInterval(liveTimerRef.current); };
  }, [state.isLive, dispatch]);

  useEffect(() => {
    if (isRecording) {
      recTimerRef.current = setInterval(() => dispatch({ type: 'TICK_RECORDING_DURATION' }), 1000);
    } else {
      if (recTimerRef.current) clearInterval(recTimerRef.current);
    }
    return () => { if (recTimerRef.current) clearInterval(recTimerRef.current); };
  }, [isRecording, dispatch]);

  const handleGoLive = async () => {
    if (state.isLive) {
      whip.stop();
      dispatch({ type: 'SET_LIVE', value: false });
      return;
    }

    const enabledTargets = state.streamTargets.filter(t => t.enabled && t.streamKey.trim());
    if (enabledTargets.length === 0) {
      alert('Enable at least one stream destination and enter a stream key.');
      return;
    }

    const whipTargets = enabledTargets.filter(isWhipTarget);
    const rtmpTargets = enabledTargets.filter(t => !isWhipTarget(t));

    // Start WHIP streams (YouTube + custom HTTPS endpoints)
    let anyStarted = false;
    for (const target of whipTargets) {
      const url = target.platform === 'youtube'
        ? youtubeWhipUrl(target.streamKey)
        : target.rtmpUrl.trim();
      const ok = await whip.start(url);
      if (ok) anyStarted = true;
    }

    // For RTMP targets (Facebook, custom RTMP), show relay modal
    if (rtmpTargets.length > 0) {
      setRtmpModalOpen(true);
      anyStarted = true;
    }

    if (anyStarted) {
      dispatch({ type: 'SET_LIVE', value: true });
    }
  };

  const handleRecord = async () => {
    if (isRecording) {
      stopRecording();
      dispatch({ type: 'SET_RECORDING', value: false });
    } else {
      const ok = await startRecording();
      if (ok) dispatch({ type: 'SET_RECORDING', value: true });
      else alert('Could not start recording. Make sure there are sources on the canvas.');
    }
  };

  const rtmpTargets = state.streamTargets.filter(t =>
    (t.platform === 'facebook' || (t.platform === 'custom' && !t.rtmpUrl.trim().toLowerCase().startsWith('https://'))) && t.enabled
  );

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-white/5">
        <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Streaming</h2>
        <button
          onClick={() => setShowSettings(!showSettings)}
          className="text-slate-500 hover:text-slate-300 transition-colors"
          title="Settings"
        >
          <Settings size={13} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* Live status bar */}
        <div className="px-3 pt-3 pb-2">
          <div className={`flex items-center gap-2 px-3 py-2 rounded-lg ${state.isLive ? 'bg-red-500/15 border border-red-500/30' : 'bg-white/5 border border-white/10'}`}>
            <div className={`w-2 h-2 rounded-full shrink-0 ${state.isLive ? 'bg-red-500 live-dot' : 'bg-slate-600'}`} />
            <span className={`text-xs font-semibold ${state.isLive ? 'text-red-400' : 'text-slate-500'}`}>
              {state.isLive ? `LIVE • ${formatDuration(state.liveDuration)}` : 'OFF AIR'}
            </span>
            {isRecording && (
              <span className="ml-auto text-xs text-amber-400 font-medium flex items-center gap-1 shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                REC {formatDuration(state.recordingDuration)}
              </span>
            )}
          </div>
        </div>

        {/* WHIP stream status */}
        {whip.status !== 'idle' && (
          <div className="mx-3 mb-2 space-y-1">
            {whip.status === 'connecting' && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-xs text-indigo-300">
                <Loader2 size={12} className="animate-spin shrink-0" />
                Connecting stream…
              </div>
            )}
            {whip.status === 'live' && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-green-500/10 border border-green-500/20 text-xs text-green-300">
                <CheckCircle2 size={12} className="shrink-0" />
                Stream active
              </div>
            )}
            {whip.status === 'error' && (
              <div className="px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-300 space-y-1">
                <div className="flex items-center gap-2">
                  <AlertCircle size={12} className="shrink-0" />
                  <span className="font-medium">Stream error</span>
                </div>
                <p className="text-red-400/70 leading-relaxed">{whip.error}</p>
              </div>
            )}
          </div>
        )}

        {/* Go Live / Record buttons */}
        <div className="px-3 pb-3 flex gap-2">
          <Button
            variant={state.isLive ? 'danger' : 'primary'}
            fullWidth
            size="lg"
            icon={whip.status === 'connecting'
              ? <Loader2 size={14} className="animate-spin" />
              : state.isLive
                ? <VideoOff size={14} />
                : <Video size={14} />
            }
            onClick={handleGoLive}
            disabled={whip.status === 'connecting'}
          >
            {whip.status === 'connecting' ? 'Connecting…' : state.isLive ? 'End Stream' : 'Go Live'}
          </Button>
          <Button
            variant={isRecording ? 'danger' : 'outline'}
            size="lg"
            icon={<Download size={14} />}
            onClick={handleRecord}
            title={isRecording ? 'Stop recording' : 'Record to file'}
          />
        </div>

        {/* Stream targets */}
        <div className="px-3 space-y-2 pb-3">
          <p className="text-xs text-slate-500 mb-1">Stream Destinations</p>
          {state.streamTargets.map((target, idx) => {
            const cfg = PLATFORM_CONFIG[target.platform];
            const isExpanded = expandedTarget === idx;
            return (
              <div
                key={target.platform}
                className={`rounded-lg border transition-colors ${target.enabled ? 'border-white/15 bg-white/5' : 'border-white/8'}`}
              >
                <div
                  className="flex items-center gap-2 px-3 py-2.5 cursor-pointer"
                  onClick={() => setExpandedTarget(isExpanded ? null : idx)}
                >
                  <div
                    className="w-6 h-6 rounded flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: cfg.color }}
                  >
                    {cfg.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-medium text-slate-300">{cfg.label}</span>
                    {!isWhipTarget(target) && (
                      <span className="ml-1.5 text-xs text-amber-500/70">needs relay</span>
                    )}
                    {isWhipTarget(target) && (
                      <span className="ml-1.5 text-xs text-green-500/70">WHIP</span>
                    )}
                  </div>
                  {target.streamKey && (
                    <span className="text-xs text-slate-600 font-mono shrink-0">
                      ••••{target.streamKey.slice(-4)}
                    </span>
                  )}
                  <Toggle
                    checked={target.enabled}
                    size="sm"
                    onChange={v => dispatch({ type: 'UPDATE_STREAM_TARGET', index: idx, patch: { enabled: v } })}
                  />
                  {isExpanded ? <ChevronUp size={12} className="text-slate-500" /> : <ChevronDown size={12} className="text-slate-500" />}
                </div>

                {isExpanded && (
                  <div className="px-3 pb-3 space-y-2 border-t border-white/5 pt-2.5">
                    {cfg.supportsWhip ? (
                      <div className="flex items-center gap-1.5 text-xs text-green-400">
                        <CheckCircle2 size={11} />
                        Streams directly from browser via WebRTC/WHIP — no relay needed.
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-xs text-amber-400">
                        <AlertCircle size={11} />
                        Requires OBS or an RTMP relay. Click "Go Live" for setup instructions.
                      </div>
                    )}

                    {target.platform === 'custom' && (
                      <div>
                        <label className="text-xs text-slate-500 mb-1 block">RTMP / WHIP Endpoint</label>
                        <input
                          value={target.rtmpUrl}
                          onChange={e => dispatch({ type: 'UPDATE_STREAM_TARGET', index: idx, patch: { rtmpUrl: e.target.value } })}
                          placeholder="https://relay.example.com/whip/your-stream-key"
                          className="w-full bg-[#0a0a12] border border-white/10 rounded px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-indigo-500"
                        />
                        {target.rtmpUrl.trim().toLowerCase().startsWith('https://') && (
                          <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                            This destination is configured as a WHIP relay. The browser can stream directly to the relay and it will forward RTMP to your platform.
                          </p>
                        )}
                      </div>
                    )}
                    {target.platform !== 'custom' && (
                      <div>
                        <label className="text-xs text-slate-500 mb-1 block">
                          {cfg.supportsWhip ? 'WHIP endpoint' : 'RTMP Server'}
                        </label>
                        <div className="bg-[#0a0a12] border border-white/8 rounded px-2.5 py-1.5 text-xs text-slate-500 font-mono truncate">
                          {cfg.supportsWhip
                            ? `broadcast.youtube.com/whip/${target.streamKey || '<stream-key>'}`
                            : RTMP_URLS[target.platform]}
                        </div>
                      </div>
                    )}
                    <div>
                      <label className="text-xs text-slate-500 mb-1 block">Stream Key</label>
                      <div className="relative">
                        <input
                          type={showKeys[idx] ? 'text' : 'password'}
                          value={target.streamKey}
                          onChange={e => dispatch({ type: 'UPDATE_STREAM_TARGET', index: idx, patch: { streamKey: e.target.value } })}
                          placeholder={cfg.placeholder}
                          className="w-full bg-[#0a0a12] border border-white/10 rounded px-2.5 py-1.5 pr-8 text-xs text-white font-mono focus:outline-none focus:border-indigo-500"
                        />
                        <button
                          onClick={() => setShowKeys(p => ({ ...p, [idx]: !p[idx] }))}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                        >
                          {showKeys[idx] ? <EyeOff size={12} /> : <Eye size={12} />}
                        </button>
                      </div>
                    </div>
                    {target.platform === 'youtube' && (
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Get your key in <span className="text-indigo-400">YouTube Studio → Go Live → Stream tab</span>. Start the broadcast there first, then click Go Live here.
                      </p>
                    )}
                    {target.platform === 'facebook' && (
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Get your key in <span className="text-blue-400">Facebook → Live Video → Use stream key</span>. You'll need OBS or Restream to relay — click Go Live for instructions.
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Audio settings */}
        <div className="px-3 pb-3 border-t border-white/5 pt-3">
          <p className="text-xs text-slate-500 mb-2">Audio</p>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <Mic size={12} className="text-slate-500" />
                Microphone
              </div>
              <Toggle
                checked={state.settings.micEnabled}
                size="sm"
                onChange={v => dispatch({ type: 'UPDATE_SETTINGS', patch: { micEnabled: v } })}
              />
            </div>
            {state.settings.micEnabled && (
              <div className="flex items-center gap-2">
                <MicOff size={11} className="text-slate-600" />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={state.settings.micVolume}
                  onChange={e => dispatch({ type: 'UPDATE_SETTINGS', patch: { micVolume: +e.target.value } })}
                  className="flex-1 h-1 accent-indigo-500"
                />
                <Mic size={11} className="text-slate-400" />
              </div>
            )}
          </div>
        </div>

        {/* Quality settings */}
        {showSettings && (
          <div className="px-3 pb-3 border-t border-white/5 pt-3 space-y-3">
            <p className="text-xs text-slate-500">Output Quality</p>
            <div className="grid grid-cols-2 gap-2">
              {(['1080p', '720p', '480p', '360p'] as const).map(q => (
                <button
                  key={q}
                  onClick={() => dispatch({ type: 'UPDATE_SETTINGS', patch: { quality: q } })}
                  className={`px-3 py-1.5 rounded text-xs font-medium border transition-colors ${
                    state.settings.quality === q
                      ? 'bg-indigo-600 border-indigo-500 text-white'
                      : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500">Frame Rate</span>
              <select
                value={state.settings.frameRate}
                onChange={e => dispatch({ type: 'UPDATE_SETTINGS', patch: { frameRate: +e.target.value } })}
                className="bg-[#0a0a12] border border-white/10 rounded px-2 py-1 text-xs text-white focus:outline-none"
              >
                <option value={24}>24 fps</option>
                <option value={30}>30 fps</option>
                <option value={60}>60 fps</option>
              </select>
            </div>
          </div>
        )}
      </div>

      <RtmpRelayModal
        open={rtmpModalOpen}
        onClose={() => setRtmpModalOpen(false)}
        targets={rtmpTargets}
      />
    </div>
  );
}
