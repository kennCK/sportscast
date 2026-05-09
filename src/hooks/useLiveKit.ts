import { useCallback, useRef, useState } from 'react';
import { Room, ConnectionState } from 'livekit-client';

export type LiveKitStatus = 'idle' | 'connecting' | 'live' | 'error';

interface LiveKitStreamOptions {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  frameRate?: number;
  micEnabled?: boolean;
  tokenEndpoint?: string;
  roomName?: string;
  identity?: string;
}

const LIVEKIT_URL = import.meta.env.VITE_LIVEKIT_URL || '';
const DEFAULT_TOKEN_ENDPOINT = import.meta.env.VITE_LIVEKIT_TOKEN_URL || '/livekit/token';

export function useLiveKit({
  canvasRef,
  frameRate = 30,
  micEnabled = true,
  tokenEndpoint = DEFAULT_TOKEN_ENDPOINT,
  roomName = 'sportscast',
  identity = `user-${Math.floor(Math.random() * 100000)}`,
}: LiveKitStreamOptions) {
  const roomRef = useRef<any | null>(null);
  const publishedTracksRef = useRef<MediaStreamTrack[]>([]);
  const micTrackRef = useRef<MediaStreamTrack | null>(null);
  const [status, setStatus] = useState<LiveKitStatus>('idle');
  const [error, setError] = useState('');

  const getToken = useCallback(async (room: string, userId: string) => {
    const response = await fetch(`${tokenEndpoint}?room=${encodeURIComponent(room)}&identity=${encodeURIComponent(userId)}`);
    if (!response.ok) {
      const body = await response.text().catch(() => response.statusText);
      throw new Error(`LiveKit token request failed: ${body}`);
    }

    const json = await response.json();
    if (!json.token) throw new Error('LiveKit token response missing token');
    return json.token as string;
  }, [tokenEndpoint]);

  const captureCanvasStream = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) throw new Error('Canvas not ready');

    const stream = canvas.captureStream(frameRate);

    if (micEnabled) {
      try {
        const micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        const track = micStream.getAudioTracks()[0];
        if (track) {
          stream.addTrack(track);
          micTrackRef.current = track;
        }
      } catch {
        // Continue without mic audio.
      }
    }

    return stream;
  }, [canvasRef, frameRate, micEnabled]);

  const start = useCallback(async (room = roomName, identityId = identity): Promise<boolean> => {
    if (!LIVEKIT_URL) {
      setError('LiveKit server URL is not configured.');
      setStatus('error');
      return false;
    }

    setStatus('connecting');
    setError('');

    try {
      const token = await getToken(room, identityId);
      const roomConnection = new Room();
      await roomConnection.connect(LIVEKIT_URL, token, { autoSubscribe: false });
      roomRef.current = roomConnection;

      const stream = await captureCanvasStream();
      const videoTrack = stream.getVideoTracks()[0];
      if (!videoTrack) throw new Error('Canvas capture failed.');
      await roomConnection.localParticipant.publishTrack(videoTrack);
      publishedTracksRef.current.push(videoTrack);

      if (micEnabled && micTrackRef.current) {
        await roomConnection.localParticipant.publishTrack(micTrackRef.current);
        publishedTracksRef.current.push(micTrackRef.current);
      }

      roomConnection.on('disconnected', () => {
        setStatus('idle');
      });
      roomConnection.on('connectionStateChanged', (state) => {
        if (state === ConnectionState.Connected) setStatus('live');
        else if (state === ConnectionState.Connecting || state === ConnectionState.Reconnecting || state === ConnectionState.SignalReconnecting) setStatus('connecting');
        else if (state === ConnectionState.Disconnected) setStatus('error');
      });

      setStatus('live');
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      setStatus('error');
      roomRef.current?.disconnect();
      roomRef.current = null;
      publishedTracksRef.current.forEach(track => track.stop());
      publishedTracksRef.current = [];
      micTrackRef.current = null;
      return false;
    }
  }, [captureCanvasStream, getToken, identity, micEnabled, roomName]);

  const stop = useCallback(() => {
    roomRef.current?.disconnect();
    roomRef.current = null;
    publishedTracksRef.current.forEach(track => track.stop());
    publishedTracksRef.current = [];
    micTrackRef.current?.stop();
    micTrackRef.current = null;
    setStatus('idle');
    setError('');
  }, []);

  return { status, error, start, stop };
}
