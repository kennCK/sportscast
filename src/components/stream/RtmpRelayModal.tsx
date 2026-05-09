import { useState } from 'react';
import { Copy, Check, ExternalLink } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { type StreamTarget } from '../../types/studio';

interface Props {
  open: boolean;
  onClose: () => void;
  targets: StreamTarget[];
}

const PLATFORM_META = {
  facebook: {
    label: 'Facebook Live',
    color: '#1877f2',
    rtmpUrl: 'rtmps://live-api-s.facebook.com:443/rtmp',
    getKeyUrl: 'https://www.facebook.com/live/producer',
  },
  custom: {
    label: 'Custom RTMP',
    color: '#6366f1',
    rtmpUrl: '',
    getKeyUrl: '',
  },
  youtube: {
    label: 'YouTube Live',
    color: '#ff0000',
    rtmpUrl: 'rtmp://a.rtmp.youtube.com/live2',
    getKeyUrl: 'https://studio.youtube.com',
  },
};

function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(value).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };
  return (
    <div>
      <p className="text-xs text-slate-500 mb-1">{label}</p>
      <div className="flex items-center gap-2">
        <div className="flex-1 bg-[#0a0a12] border border-white/10 rounded px-2.5 py-1.5 text-xs text-slate-300 font-mono truncate">
          {value}
        </div>
        <button
          onClick={copy}
          className="shrink-0 w-7 h-7 flex items-center justify-center rounded border border-white/10 bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
          title="Copy"
        >
          {copied ? <Check size={12} className="text-green-400" /> : <Copy size={12} />}
        </button>
      </div>
    </div>
  );
}

export function RtmpRelayModal({ open, onClose, targets }: Props) {
  const [tab, setTab] = useState<'obs' | 'restream'>('obs');

  const rtmpTargets = targets.filter(t =>
    (t.platform === 'facebook' || t.platform === 'custom') && t.enabled
  );

  return (
    <Modal open={open} onClose={onClose} title="Stream to Facebook / Custom RTMP" size="lg">
      <div className="space-y-4">

        {/* Why direct doesn't work */}
        <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
          <p className="text-xs text-amber-200 leading-relaxed">
            <strong>Browser limitation:</strong> Facebook Live and RTMP servers require the <span className="font-mono">RTMP</span> protocol,
            which browsers cannot use directly. You need a relay — either OBS (free) or a cloud service that accepts a browser WebRTC/WHIP stream and forwards it to RTMP.
            Your canvas feed still renders here in real-time; the relay just forwards it.
          </p>
          <p className="text-xs text-amber-200 leading-relaxed">
            For custom relay services, enter a WHIP endpoint URL as the destination in the custom target field.
          </p>
        </div>

        {/* Stream key blocks */}
        {rtmpTargets.map(target => {
          const meta = PLATFORM_META[target.platform];
          const rtmpUrl = target.platform === 'custom' ? target.rtmpUrl : meta.rtmpUrl;
          return (
            <div key={target.platform} className="p-3 rounded-lg border border-white/10 bg-white/3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold" style={{ color: meta.color }}>
                  {meta.label}
                </span>
                {meta.getKeyUrl && (
                  <a
                    href={meta.getKeyUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-slate-500 hover:text-slate-300 flex items-center gap-1"
                  >
                    Open dashboard <ExternalLink size={10} />
                  </a>
                )}
              </div>
              <CopyField label="RTMP URL" value={rtmpUrl} />
              <CopyField label="Stream Key" value={target.streamKey || '(no key entered)'} />
            </div>
          );
        })}

        {/* Relay instructions tabs */}
        <div>
          <div className="flex gap-1 mb-3">
            {(['obs', 'restream'] as const).map(t => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                  tab === t
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white/5 text-slate-400 hover:text-white'
                }`}
              >
                {t === 'obs' ? 'Via OBS (Free)' : 'Via Restream (Cloud)'}
              </button>
            ))}
          </div>

          {tab === 'obs' && (
            <div className="space-y-2 text-xs text-slate-400 leading-relaxed">
              <p className="font-semibold text-slate-300">Stream this app through OBS in 3 steps:</p>
              <ol className="list-decimal list-inside space-y-1.5 pl-1">
                <li>In OBS, go to <span className="text-white">Sources → + → Window Capture</span> and select this browser window.</li>
                <li>Go to <span className="text-white">Settings → Stream</span>, choose <span className="text-white">Custom</span>, paste the <span className="text-white">RTMP URL</span> above into "Server" and the <span className="text-white">Stream Key</span> into "Stream Key".</li>
                <li>Click <span className="text-white">Start Streaming</span> in OBS. Facebook will receive the feed.</li>
              </ol>
              <p className="text-slate-600 mt-2">
                Alternatively, in OBS use <span className="text-slate-400">Sources → Browser Source</span> with URL <span className="font-mono text-slate-400">http://localhost:5173</span> to capture the entire studio canvas directly.
              </p>
            </div>
          )}

          {tab === 'restream' && (
            <div className="space-y-2 text-xs text-slate-400 leading-relaxed">
              <p className="font-semibold text-slate-300">Use Restream as a cloud relay (no software install):</p>
              <ol className="list-decimal list-inside space-y-1.5 pl-1">
                <li>Sign up free at <span className="text-indigo-400">restream.io</span>.</li>
                <li>Add Facebook as a channel in Restream dashboard.</li>
                <li>Copy the <span className="text-white">Restream RTMP URL + key</span> from your Restream dashboard into the <span className="text-white">Custom RTMP</span> destination here.</li>
                <li>Restream will forward the stream to Facebook (and other platforms simultaneously).</li>
              </ol>
              <p className="text-slate-500 mt-2">
                Restream's free tier supports streaming to 2 platforms at once — great for Facebook + YouTube simultaneously.
              </p>
            </div>
          )}
        </div>

        <button
          onClick={onClose}
          className="w-full py-2 rounded-lg bg-white/5 hover:bg-white/10 text-sm text-slate-300 hover:text-white transition-colors border border-white/10"
        >
          Got it
        </button>
      </div>
    </Modal>
  );
}
