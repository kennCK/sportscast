import { useRef, useCallback, useState } from 'react';

export type WhipStatus = 'idle' | 'connecting' | 'live' | 'error';

interface WhipStreamOptions {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  frameRate?: number;
  micEnabled?: boolean;
}

export function useWhipStream({ canvasRef, frameRate = 30, micEnabled = true }: WhipStreamOptions) {
  const pcMapRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const canvasStreamRef = useRef<MediaStream | null>(null);
  const micTrackRef = useRef<MediaStreamTrack | null>(null);
  const [status, setStatus] = useState<WhipStatus>('idle');
  const [error, setError] = useState('');

  const updateStatus = useCallback(() => {
    const pcs = Array.from(pcMapRef.current.values());
    if (pcs.length === 0) {
      setStatus('idle');
      return;
    }

    const anyConnected = pcs.some(pc => ['connected', 'completed'].includes(pc.connectionState));
    const anyConnecting = pcs.some(pc => ['connecting', 'checking'].includes(pc.connectionState));
    const anyFailed = pcs.some(pc => pc.connectionState === 'failed' || pc.connectionState === 'disconnected');

    if (anyConnected) {
      setStatus('live');
      if (anyFailed) {
        setError('One or more relay connections failed.');
      }
      return;
    }

    if (anyConnecting) {
      setStatus('connecting');
      return;
    }

    if (anyFailed) {
      setStatus('error');
      return;
    }

    setStatus('connecting');
  }, []);

  const captureCanvasStream = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) throw new Error('Canvas not ready');

    if (!canvasStreamRef.current) {
      const canvasStream = canvas.captureStream(frameRate);
      canvasStreamRef.current = canvasStream;

      if (micEnabled) {
        try {
          const micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          const track = micStream.getAudioTracks()[0];
          if (track) {
            canvasStream.addTrack(track);
            micTrackRef.current = track;
          }
        } catch {
          // Continue without mic audio.
        }
      }
    }

    return canvasStreamRef.current;
  }, [canvasRef, frameRate, micEnabled]);

  const start = useCallback(async (whipUrl: string): Promise<boolean> => {
    const url = whipUrl.trim();
    if (!url) {
      setError('WHIP endpoint is required');
      setStatus('error');
      return false;
    }

    if (pcMapRef.current.has(url)) {
      updateStatus();
      return true;
    }

    setStatus('connecting');
    setError('');

    try {
      const canvasStream = await captureCanvasStream();
      const pc = new RTCPeerConnection({
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
        ],
      });

      pcMapRef.current.set(url, pc);

      for (const track of canvasStream.getTracks()) {
        pc.addTransceiver(track, { direction: 'sendonly' });
      }

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      await Promise.race([
        new Promise<void>(resolve => {
          if (pc.iceGatheringState === 'complete') return resolve();
          const handler = () => {
            if (pc.iceGatheringState === 'complete') {
              pc.removeEventListener('icegatheringstatechange', handler);
              resolve();
            }
          };
          pc.addEventListener('icegatheringstatechange', handler);
        }),
        new Promise<void>(resolve => setTimeout(resolve, 4000)),
      ]);

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/sdp' },
        body: pc.localDescription!.sdp,
      });

      if (!response.ok) {
        const text = await response.text().catch(() => response.statusText);
        throw new Error(`Server returned ${response.status}: ${text}`);
      }

      const answerSdp = await response.text();
      if (!answerSdp.trim().startsWith('v=')) {
        throw new Error('Invalid SDP answer from server');
      }
      await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });

      const onConnectionChange = () => {
        updateStatus();
        if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
          setError('WebRTC connection lost');
        }
      };

      pc.addEventListener('connectionstatechange', onConnectionChange);
      pc.addEventListener('iceconnectionstatechange', onConnectionChange);

      updateStatus();
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg.includes('Failed to fetch')
        ? 'Could not reach the WHIP endpoint. Check the stream key and ensure your broadcast is active in the relay service.'
        : msg);
      setStatus('error');
      const pc = pcMapRef.current.get(url);
      pc?.close();
      pcMapRef.current.delete(url);
      updateStatus();
      return false;
    }
  }, [captureCanvasStream, updateStatus]);

  const stop = useCallback(() => {
    pcMapRef.current.forEach(pc => pc.close());
    pcMapRef.current.clear();
    canvasStreamRef.current?.getTracks().forEach(track => track.stop());
    canvasStreamRef.current = null;
    micTrackRef.current?.stop();
    micTrackRef.current = null;
    setStatus('idle');
    setError('');
  }, []);

  return { status, error, start, stop };
}

// YouTube WHIP endpoint — stream key goes directly in the URL
export function youtubeWhipUrl(streamKey: string) {
  return `https://broadcast.youtube.com/whip/${streamKey.trim()}`;
}
