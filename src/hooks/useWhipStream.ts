import { useRef, useCallback, useState } from 'react';

export type WhipStatus = 'idle' | 'connecting' | 'live' | 'error';

interface WhipStreamOptions {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  frameRate?: number;
  micEnabled?: boolean;
}

export function useWhipStream({ canvasRef, frameRate = 30, micEnabled = true }: WhipStreamOptions) {
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const micTrackRef = useRef<MediaStreamTrack | null>(null);
  const [status, setStatus] = useState<WhipStatus>('idle');
  const [error, setError] = useState('');

  const start = useCallback(async (whipUrl: string): Promise<boolean> => {
    const canvas = canvasRef.current;
    if (!canvas) { setError('Canvas not ready'); return false; }

    setStatus('connecting');
    setError('');

    try {
      const canvasStream = canvas.captureStream(frameRate);

      if (micEnabled) {
        try {
          const micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          const track = micStream.getAudioTracks()[0];
          if (track) {
            canvasStream.addTrack(track);
            micTrackRef.current = track;
          }
        } catch {
          // Continue without mic
        }
      }

      const pc = new RTCPeerConnection({
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
        ],
      });
      pcRef.current = pc;

      // Send all tracks
      for (const track of canvasStream.getTracks()) {
        pc.addTransceiver(track, { direction: 'sendonly' });
      }

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      // Wait for ICE gathering (max 4 s)
      await Promise.race([
        new Promise<void>(resolve => {
          if (pc.iceGatheringState === 'complete') return resolve();
          pc.addEventListener('icegatheringstatechange', function handler() {
            if (pc.iceGatheringState === 'complete') {
              pc.removeEventListener('icegatheringstatechange', handler);
              resolve();
            }
          });
        }),
        new Promise<void>(resolve => setTimeout(resolve, 4000)),
      ]);

      const response = await fetch(whipUrl, {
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

      pc.addEventListener('connectionstatechange', () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
          setStatus('error');
          setError('WebRTC connection lost');
        }
      });

      setStatus('live');
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg.includes('Failed to fetch')
        ? 'Could not reach the WHIP endpoint. Check the stream key and ensure your broadcast is active in YouTube Studio.'
        : msg);
      setStatus('error');
      pcRef.current?.close();
      pcRef.current = null;
      return false;
    }
  }, [canvasRef, frameRate, micEnabled]);

  const stop = useCallback(() => {
    pcRef.current?.close();
    pcRef.current = null;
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
