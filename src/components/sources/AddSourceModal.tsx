import { useState, useEffect, useRef } from 'react';
import { Camera, Monitor, Globe, BarChart2, ChevronRight, Video } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useStudio } from '../../context/StudioContext';
import { useDevices } from '../../hooks/useRecorder';

type Step = 'choose' | 'camera' | 'external-camera' | 'screen' | 'overlay' | 'scoreboard';

interface Props {
  open: boolean;
  onClose: () => void;
}

const SOURCE_TYPES = [
  { id: 'camera', label: 'Camera', desc: 'Webcam or external camera', icon: Camera, color: '#6366f1' },
  { id: 'external-camera', label: 'External Camera', desc: 'Dedicated external camera feed', icon: Video, color: '#8b5cf6' },
  { id: 'screen', label: 'Screen Share', desc: 'Share your screen or window', icon: Monitor, color: '#0ea5e9' },
  { id: 'overlay', label: 'Browser Overlay', desc: 'Embed a web page as overlay', icon: Globe, color: '#10b981' },
  { id: 'scoreboard', label: 'Scoreboard', desc: 'Built-in sports scoreboard', icon: BarChart2, color: '#f59e0b' },
] as const;

export function AddSourceModal({ open, onClose }: Props) {
  const [step, setStep] = useState<Step>('choose');
  const { addCamera, addExternalCamera, addScreenShare, addOverlay, addScoreboard } = useStudio();

  useEffect(() => { if (!open) setStep('choose'); }, [open]);

  return (
    <Modal open={open} onClose={onClose} title="Add Source" size="md">
      {step === 'choose' && (
        <div className="grid grid-cols-2 gap-3">
          {SOURCE_TYPES.map(({ id, label, desc, icon: Icon, color }) => (
            <button
              key={id}
              onClick={() => setStep(id as Step)}
              className="flex flex-col items-start gap-2 p-4 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 hover:border-white/20 transition-all text-left group"
            >
              <div
                className="w-9 h-9 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: `${color}22`, color }}
              >
                <Icon size={18} />
              </div>
              <div>
                <div className="text-sm font-medium text-white">{label}</div>
                <div className="text-xs text-slate-500 mt-0.5">{desc}</div>
              </div>
              <ChevronRight size={14} className="self-end text-slate-600 group-hover:text-slate-400 transition-colors" />
            </button>
          ))}
        </div>
      )}
      {step === 'camera' && <CameraStep onClose={onClose} onBack={() => setStep('choose')} addCamera={addCamera} />}
      {step === 'external-camera' && <ExternalCameraStep onClose={onClose} onBack={() => setStep('choose')} addExternalCamera={addExternalCamera} />}
      {step === 'screen' && <ScreenStep onClose={onClose} onBack={() => setStep('choose')} addScreenShare={addScreenShare} />}
      {step === 'overlay' && <OverlayStep onClose={onClose} onBack={() => setStep('choose')} addOverlay={addOverlay} />}
      {step === 'scoreboard' && <ScoreboardStep onClose={onClose} onBack={() => setStep('choose')} addScoreboard={addScoreboard} />}
    </Modal>
  );
}

function CameraStep({
  onClose, onBack, addCamera,
}: {
  onClose: () => void;
  onBack: () => void;
  addCamera: (deviceId: string, name: string) => Promise<unknown>;
}) {
  const { getVideoDevices } = useDevices();
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selected, setSelected] = useState('');
  const [name, setName] = useState('Camera');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fetchingDevices, setFetchingDevices] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const previewStreamRef = useRef<MediaStream | null>(null);

  // Start preview stream for selected device
  useEffect(() => {
    if (!selected) return;
    let cancelled = false;

    const stopPrev = () => {
      previewStreamRef.current?.getTracks().forEach(t => t.stop());
      previewStreamRef.current = null;
    };

    stopPrev();
    navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: selected } }, audio: false })
      .then(stream => {
        if (cancelled) { stream.getTracks().forEach(t => t.stop()); return; }
        previewStreamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      })
      .catch(() => { /* preview failed silently */ });

    return () => {
      cancelled = true;
      stopPrev();
    };
  }, [selected]);

  // Stop preview on unmount
  useEffect(() => {
    return () => { previewStreamRef.current?.getTracks().forEach(t => t.stop()); };
  }, []);

  useEffect(() => {
    getVideoDevices().then(d => {
      setDevices(d);
      if (d[0]) {
        setSelected(d[0].deviceId);
        setName(d[0].label || `External Camera ${d.length > 1 ? '1' : ''}`.trim());
      }
      setFetchingDevices(false);
    });
  }, [getVideoDevices]);

  const handleAdd = async () => {
    // Stop the preview stream before addCamera opens a new one on the same device
    previewStreamRef.current?.getTracks().forEach(t => t.stop());
    previewStreamRef.current = null;
    setLoading(true);
    setError('');
    const src = await addCamera(selected, name);
    setLoading(false);
    if (!src) { setError('Could not access camera. Check browser permissions.'); return; }
    onClose();
  };

  return (
    <div className="space-y-4">
      <button onClick={onBack} className="text-xs text-slate-500 hover:text-slate-300 flex items-center gap-1">
        ← Back
      </button>
      <div className="flex items-center gap-3 p-3 rounded-lg bg-indigo-500/10 border border-indigo-500/20">
        <Camera size={18} className="text-indigo-400" />
        <span className="text-sm text-indigo-300 font-medium">Add Camera Source</span>
      </div>

      {fetchingDevices ? (
        <div className="flex items-center justify-center h-32 text-slate-500 text-sm">
          Requesting camera access…
        </div>
      ) : devices.length === 0 ? (
        <p className="text-sm text-red-400 text-center py-4">No cameras found. Check browser permissions.</p>
      ) : (
        <>
          {/* Live preview */}
          <div className="relative w-full rounded-lg overflow-hidden bg-black" style={{ aspectRatio: '16/9' }}>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            <div className="absolute bottom-2 left-2 flex items-center gap-1.5 px-2 py-0.5 rounded bg-black/60 backdrop-blur-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
              <span className="text-xs text-green-300 font-medium">Preview</span>
            </div>
          </div>

          <div>
            <label className="text-xs text-slate-500 mb-1.5 block">Camera Device</label>
            <select
              value={selected}
              onChange={e => {
                setSelected(e.target.value);
                const d = devices.find(d => d.deviceId === e.target.value);
                if (d) setName(d.label || 'Camera');
              }}
              className="w-full bg-[#0a0a12] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            >
              {devices.map((d, index) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || `External Camera ${index + 1}`}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1.5 block">Source Name</label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full bg-[#0a0a12] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
          </div>
        </>
      )}
      {error && <p className="text-xs text-red-400">{error}</p>}
      <div className="flex gap-2 pt-1">
        <Button variant="outline" fullWidth onClick={onBack}>Cancel</Button>
        <Button variant="primary" fullWidth onClick={handleAdd} disabled={loading || devices.length === 0}>
          {loading ? 'Adding…' : 'Add Camera'}
        </Button>
      </div>
    </div>
  );
}

function ExternalCameraStep({
  onClose, onBack, addExternalCamera,
}: {
  onClose: () => void;
  onBack: () => void;
  addExternalCamera: (deviceId: string, name: string) => Promise<unknown>;
}) {
  const { getVideoDevices } = useDevices();
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selected, setSelected] = useState('');
  const [name, setName] = useState('External Camera');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fetchingDevices, setFetchingDevices] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const previewStreamRef = useRef<MediaStream | null>(null);

  // Start preview stream for selected device
  useEffect(() => {
    if (!selected) return;
    let cancelled = false;

    const stopPrev = () => {
      previewStreamRef.current?.getTracks().forEach(t => t.stop());
      previewStreamRef.current = null;
    };

    stopPrev();
    navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: selected } }, audio: false })
      .then(stream => {
        if (cancelled) { stream.getTracks().forEach(t => t.stop()); return; }
        previewStreamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      })
      .catch(() => { /* preview failed silently */ });

    return () => {
      cancelled = true;
      stopPrev();
    };
  }, [selected]);

  // Stop preview on unmount
  useEffect(() => {
    return () => { previewStreamRef.current?.getTracks().forEach(t => t.stop()); };
  }, []);

  useEffect(() => {
    getVideoDevices().then(d => {
      setDevices(d);
      if (d[0]) {
        setSelected(d[0].deviceId);
        setName(d[0].label || `External Camera ${d.length > 1 ? '1' : ''}`.trim());
      }
      setFetchingDevices(false);
    });
  }, [getVideoDevices]);

  const handleAdd = async () => {
    // Stop the preview stream before addExternalCamera opens a new one on the same device
    previewStreamRef.current?.getTracks().forEach(t => t.stop());
    previewStreamRef.current = null;
    setLoading(true);
    setError('');
    const src = await addExternalCamera(selected, name);
    setLoading(false);
    if (!src) { setError('Could not access camera. Check browser permissions.'); return; }
    onClose();
  };

  return (
    <div className="space-y-4">
      <button onClick={onBack} className="text-xs text-slate-500 hover:text-slate-300 flex items-center gap-1">
        ← Back
      </button>
      <div className="flex items-center gap-3 p-3 rounded-lg bg-purple-500/10 border border-purple-500/20">
        <Video size={18} className="text-purple-400" />
        <span className="text-sm text-purple-300 font-medium">Add External Camera Source</span>
      </div>

      {fetchingDevices ? (
        <div className="flex items-center justify-center h-32 text-slate-500 text-sm">
          Requesting camera access…
        </div>
      ) : devices.length === 0 ? (
        <p className="text-sm text-red-400 text-center py-4">No cameras found. Check browser permissions.</p>
      ) : (
        <>
          {/* Live preview */}
          <div className="relative w-full rounded-lg overflow-hidden bg-black" style={{ aspectRatio: '16/9' }}>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            <div className="absolute bottom-2 left-2 flex items-center gap-1.5 px-2 py-0.5 rounded bg-black/60 backdrop-blur-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
              <span className="text-xs text-green-300 font-medium">Preview</span>
            </div>
          </div>

          <div>
            <label className="text-xs text-slate-500 mb-1.5 block">Camera Device</label>
            <select
              value={selected}
              onChange={e => {
                setSelected(e.target.value);
                const d = devices.find(d => d.deviceId === e.target.value);
                if (d) setName(d.label || 'External Camera');
              }}
              className="w-full bg-[#0a0a12] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            >
              {devices.map((d, index) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || `External Camera ${index + 1}`}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1.5 block">Source Name</label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full bg-[#0a0a12] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
          </div>
        </>
      )}
      {error && <p className="text-xs text-red-400">{error}</p>}
      <div className="flex gap-2 pt-1">
        <Button variant="outline" fullWidth onClick={onBack}>Cancel</Button>
        <Button variant="primary" fullWidth onClick={handleAdd} disabled={loading || devices.length === 0}>
          {loading ? 'Adding…' : 'Add External Camera'}
        </Button>
      </div>
    </div>
  );
}

function ScreenStep({
  onClose, onBack, addScreenShare,
}: {
  onClose: () => void;
  onBack: () => void;
  addScreenShare: (name: string) => Promise<unknown>;
}) {
  const [name, setName] = useState('Screen Share');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleAdd = async () => {
    setLoading(true);
    setError('');
    const src = await addScreenShare(name);
    setLoading(false);
    if (!src) { setError('Screen share was cancelled or denied.'); return; }
    onClose();
  };

  return (
    <div className="space-y-4">
      <button onClick={onBack} className="text-xs text-slate-500 hover:text-slate-300 flex items-center gap-1">
        ← Back
      </button>
      <div className="flex items-center gap-3 p-3 rounded-lg bg-sky-500/10 border border-sky-500/20">
        <Monitor size={18} className="text-sky-400" />
        <span className="text-sm text-sky-300 font-medium">Add Screen Share</span>
      </div>
      <p className="text-xs text-slate-500">A browser dialog will open asking you to select a screen, window, or tab to share.</p>
      <div>
        <label className="text-xs text-slate-500 mb-1.5 block">Source Name</label>
        <input
          value={name}
          onChange={e => setName(e.target.value)}
          className="w-full bg-[#0a0a12] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
        />
      </div>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <div className="flex gap-2 pt-1">
        <Button variant="outline" fullWidth onClick={onBack}>Cancel</Button>
        <Button variant="primary" fullWidth onClick={handleAdd} disabled={loading}>
          {loading ? 'Opening dialog...' : 'Share Screen'}
        </Button>
      </div>
    </div>
  );
}

function OverlayStep({
  onClose, onBack, addOverlay,
}: {
  onClose: () => void;
  onBack: () => void;
  addOverlay: (url: string, name: string) => unknown;
}) {
  const [url, setUrl] = useState('');
  const [name, setName] = useState('Browser Overlay');
  const [error, setError] = useState('');
  const [previewState, setPreviewState] = useState<'idle' | 'loading' | 'ok' | 'blocked'>('idle');
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const handleAdd = () => {
    if (!url.startsWith('http')) { setError('Please enter a valid URL starting with http:// or https://'); return; }
    addOverlay(url, name);
    onClose();
  };

  const testPreview = () => {
    if (!url.startsWith('http')) { setError('Please enter a valid URL'); return; }
    setError('');
    setPreviewState('loading');
  };

  return (
    <div className="space-y-4">
      <button onClick={onBack} className="text-xs text-slate-500 hover:text-slate-300">
        ← Back
      </button>
      <div className="flex items-center gap-3 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
        <Globe size={18} className="text-emerald-400" />
        <span className="text-sm text-emerald-300 font-medium">Add Browser Overlay</span>
      </div>

      {/* Inline preview test */}
      {previewState !== 'idle' && (
        <div className="relative rounded-lg overflow-hidden border border-white/10 bg-black" style={{ aspectRatio: '16/9' }}>
          <iframe
            ref={iframeRef}
            src={url}
            allow="autoplay; fullscreen"
            referrerPolicy="no-referrer"
            className="w-full h-full border-0 block"
            onLoad={() => setPreviewState('ok')}
            onError={() => setPreviewState('blocked')}
            title="overlay-preview"
          />
          {previewState === 'loading' && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/60">
              <span className="text-xs text-slate-400">Loading preview…</span>
            </div>
          )}
          {previewState === 'ok' && (
            <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/60 text-xs text-green-400 font-medium">
              ✓ Loaded
            </div>
          )}
        </div>
      )}

      {/* X-Frame-Options warning */}
      <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20">
        <p className="text-xs text-amber-300/80 leading-relaxed">
          <strong>Note:</strong> The overlay URL must allow iframe embedding. Most regular websites block this. Use dedicated overlay URLs from <span className="text-amber-200">StreamElements</span>, <span className="text-amber-200">Streamlabs</span>, or your own StatsCentral overlay page.
        </p>
      </div>

      <div>
        <label className="text-xs text-slate-500 mb-1.5 block">Overlay URL</label>
        <div className="flex gap-2">
          <input
            value={url}
            onChange={e => { setUrl(e.target.value); setPreviewState('idle'); }}
            placeholder="https://overlay.statscentral.co/..."
            className="flex-1 bg-[#0a0a12] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 placeholder:text-slate-600"
          />
          <button
            onClick={testPreview}
            className="px-3 py-2 rounded-md text-xs font-medium bg-white/5 border border-white/10 hover:bg-white/10 text-slate-300 hover:text-white transition-colors whitespace-nowrap"
          >
            Test
          </button>
        </div>
      </div>
      <div>
        <label className="text-xs text-slate-500 mb-1.5 block">Source Name</label>
        <input
          value={name}
          onChange={e => setName(e.target.value)}
          className="w-full bg-[#0a0a12] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
        />
      </div>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <div className="flex gap-2 pt-1">
        <Button variant="outline" fullWidth onClick={onBack}>Cancel</Button>
        <Button variant="primary" fullWidth onClick={handleAdd}>Add Overlay</Button>
      </div>
    </div>
  );
}

function ScoreboardStep({
  onClose, onBack, addScoreboard,
}: {
  onClose: () => void;
  onBack: () => void;
  addScoreboard: (name: string) => unknown;
}) {
  const [name, setName] = useState('Scoreboard');

  return (
    <div className="space-y-4">
      <button onClick={onBack} className="text-xs text-slate-500 hover:text-slate-300">← Back</button>
      <div className="flex items-center gap-3 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
        <BarChart2 size={18} className="text-amber-400" />
        <span className="text-sm text-amber-300 font-medium">Add Scoreboard Overlay</span>
      </div>
      <p className="text-xs text-slate-500">
        A built-in customizable sports scoreboard. You can edit team names, scores, period, and clock after adding.
      </p>
      <div>
        <label className="text-xs text-slate-500 mb-1.5 block">Source Name</label>
        <input
          value={name}
          onChange={e => setName(e.target.value)}
          className="w-full bg-[#0a0a12] border border-white/10 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
        />
      </div>
      <div className="flex gap-2 pt-1">
        <Button variant="outline" fullWidth onClick={onBack}>Cancel</Button>
        <Button variant="primary" fullWidth onClick={() => { addScoreboard(name); onClose(); }}>
          Add Scoreboard
        </Button>
      </div>
    </div>
  );
}
