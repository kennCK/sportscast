import { useRef, useCallback, useState } from 'react';

interface UseRecorderOptions {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  frameRate?: number;
  videoBitrate?: number;
}

export function useRecorder({ canvasRef, frameRate = 30, videoBitrate = 4500000 }: UseRecorderOptions) {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const micStreamRef = useRef<MediaStream | null>(null);
  const [isRecording, setIsRecording] = useState(false);

  const startRecording = useCallback(async (): Promise<boolean> => {
    const canvas = canvasRef.current;
    if (!canvas) return false;

    try {
      const canvasStream = canvas.captureStream(frameRate);

      // Try to get microphone audio
      try {
        const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        micStreamRef.current = micStream;
        micStream.getAudioTracks().forEach(track => canvasStream.addTrack(track));
      } catch {
        // No mic, record video only
      }

      const mimeType = getSupportedMimeType();
      const recorder = new MediaRecorder(canvasStream, {
        mimeType,
        videoBitsPerSecond: videoBitrate,
      });

      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `sportscast-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.webm`;
        a.click();
        URL.revokeObjectURL(url);
        micStreamRef.current?.getTracks().forEach(t => t.stop());
        micStreamRef.current = null;
      };

      recorder.start(1000);
      recorderRef.current = recorder;
      setIsRecording(true);
      return true;
    } catch {
      return false;
    }
  }, [canvasRef, frameRate, videoBitrate]);

  const stopRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
      recorderRef.current = null;
      setIsRecording(false);
    }
  }, []);

  return { isRecording, startRecording, stopRecording };
}

function getSupportedMimeType(): string {
  const types = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
  ];
  for (const type of types) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return '';
}

export function useDevices() {
  const getVideoDevices = useCallback(async (): Promise<MediaDeviceInfo[]> => {
    try {
      // Request permission first
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach(t => t.stop());
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices.filter(d => d.kind === 'videoinput');
    } catch {
      return [];
    }
  }, []);

  const getAudioDevices = useCallback(async (): Promise<MediaDeviceInfo[]> => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices.filter(d => d.kind === 'audioinput');
    } catch {
      return [];
    }
  }, []);

  return { getVideoDevices, getAudioDevices };
}
