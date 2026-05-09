import {
  createContext,
  useContext,
  useReducer,
  useRef,
  useCallback,
  type ReactNode,
  type Dispatch,
  type RefObject,
} from 'react';
import {
  type StudioState,
  type StudioAction,
  type CanvasSource,
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  RTMP_URLS,
} from '../types/studio';

const DEFAULT_STATE: StudioState = {
  sources: [],
  scenes: [{ id: 'scene-1', name: 'Scene 1', sourceIds: [] }],
  activeSceneId: 'scene-1',
  selectedSourceId: null,
  streamTargets: [
    { platform: 'youtube', streamKey: '', rtmpUrl: RTMP_URLS.youtube, enabled: false },
    { platform: 'facebook', streamKey: '', rtmpUrl: RTMP_URLS.facebook, enabled: false },
    { platform: 'custom', streamKey: '', rtmpUrl: '', enabled: false },
  ],
  settings: {
    canvasWidth: CANVAS_WIDTH,
    canvasHeight: CANVAS_HEIGHT,
    frameRate: 30,
    audioBitrate: 128000,
    videoBitrate: 4500000,
    quality: '720p',
    micEnabled: true,
    micVolume: 1,
  },
  isLive: false,
  isRecording: false,
  liveDuration: 0,
  recordingDuration: 0,
};

function studioReducer(state: StudioState, action: StudioAction): StudioState {
  switch (action.type) {
    case 'ADD_SOURCE': {
      const nextZ = state.sources.length > 0
        ? Math.max(...state.sources.map(s => s.zIndex)) + 1
        : 0;
      const src = { ...action.source, zIndex: nextZ };
      const updatedScenes = state.scenes.map(sc =>
        sc.id === state.activeSceneId
          ? { ...sc, sourceIds: [...sc.sourceIds, src.id] }
          : sc
      );
      return { ...state, sources: [...state.sources, src], scenes: updatedScenes, selectedSourceId: src.id };
    }
    case 'REMOVE_SOURCE': {
      const updatedScenes = state.scenes.map(sc => ({
        ...sc,
        sourceIds: sc.sourceIds.filter(id => id !== action.id),
      }));
      return {
        ...state,
        sources: state.sources.filter(s => s.id !== action.id),
        scenes: updatedScenes,
        selectedSourceId: state.selectedSourceId === action.id ? null : state.selectedSourceId,
      };
    }
    case 'UPDATE_SOURCE':
      return {
        ...state,
        sources: state.sources.map(s =>
          s.id === action.id ? { ...s, ...action.patch } : s
        ),
      };
    case 'SELECT_SOURCE':
      return { ...state, selectedSourceId: action.id };
    case 'REORDER_SOURCE': {
      const idx = state.sources.findIndex(s => s.id === action.id);
      if (idx === -1) return state;
      const sources = [...state.sources];
      if (action.direction === 'up' && idx < sources.length - 1) {
        [sources[idx], sources[idx + 1]] = [sources[idx + 1], sources[idx]];
      } else if (action.direction === 'down' && idx > 0) {
        [sources[idx], sources[idx - 1]] = [sources[idx - 1], sources[idx]];
      }
      return { ...state, sources };
    }
    case 'ADD_SCENE':
      return { ...state, scenes: [...state.scenes, action.scene] };
    case 'REMOVE_SCENE': {
      if (state.scenes.length <= 1) return state;
      const remaining = state.scenes.filter(s => s.id !== action.id);
      return {
        ...state,
        scenes: remaining,
        activeSceneId: state.activeSceneId === action.id ? (remaining[0]?.id ?? '') : state.activeSceneId,
      };
    }
    case 'RENAME_SCENE':
      return { ...state, scenes: state.scenes.map(s => s.id === action.id ? { ...s, name: action.name } : s) };
    case 'SET_ACTIVE_SCENE':
      return { ...state, activeSceneId: action.id, selectedSourceId: null };
    case 'UPDATE_STREAM_TARGET':
      return {
        ...state,
        streamTargets: state.streamTargets.map((t, i) =>
          i === action.index ? { ...t, ...action.patch } : t
        ),
      };
    case 'SET_LIVE':
      return { ...state, isLive: action.value, liveDuration: action.value ? 0 : state.liveDuration };
    case 'SET_RECORDING':
      return { ...state, isRecording: action.value, recordingDuration: action.value ? 0 : state.recordingDuration };
    case 'TICK_LIVE_DURATION':
      return { ...state, liveDuration: state.liveDuration + 1 };
    case 'TICK_RECORDING_DURATION':
      return { ...state, recordingDuration: state.recordingDuration + 1 };
    case 'RESET_DURATIONS':
      return { ...state, liveDuration: 0, recordingDuration: 0 };
    case 'UPDATE_SETTINGS':
      return { ...state, settings: { ...state.settings, ...action.patch } };
    default:
      return state;
  }
}

interface StudioContextValue {
  state: StudioState;
  dispatch: Dispatch<StudioAction>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  videoRefs: RefObject<Map<string, HTMLVideoElement>>;
  addCamera: (deviceId: string, name: string) => Promise<CanvasSource | null>;
  addExternalCamera: (deviceId: string, name: string) => Promise<CanvasSource | null>;
  addScreenShare: (name: string) => Promise<CanvasSource | null>;
  addOverlay: (url: string, name: string) => CanvasSource;
  addScoreboard: (name: string) => CanvasSource;
  stopSourceStream: (id: string) => void;
  getActiveSceneSources: () => CanvasSource[];
}

const StudioContext = createContext<StudioContextValue | null>(null);

async function createHiddenVideo(stream: MediaStream): Promise<HTMLVideoElement> {
  const video = document.createElement('video');
  video.srcObject = stream;
  video.playsInline = true;
  video.muted = true;
  // Use opacity:0 + off-screen position — display:none prevents decoding in some browsers
  Object.assign(video.style, {
    position: 'fixed',
    top: '-9999px',
    left: '-9999px',
    width: '1px',
    height: '1px',
    opacity: '0',
    pointerEvents: 'none',
  });
  document.body.appendChild(video);
  await video.play().catch(() => {});
  return video;
}

export function StudioProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(studioReducer, DEFAULT_STATE);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRefs = useRef<Map<string, HTMLVideoElement>>(new Map());

  const stopSourceStream = useCallback((id: string) => {
    const src = state.sources.find(s => s.id === id);
    if (src?.stream) {
      src.stream.getTracks().forEach(t => t.stop());
    }
    videoRefs.current.get(id)?.remove();
    videoRefs.current.delete(id);
    dispatch({ type: 'REMOVE_SOURCE', id });
  }, [state.sources]);

  const addCamera = useCallback(async (deviceId: string, name: string): Promise<CanvasSource | null> => {
    try {
      const constraints: MediaStreamConstraints = {
        video: deviceId ? { deviceId: { exact: deviceId } } : true,
        audio: false,
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      const id = `camera-${Date.now()}`;
      const source: CanvasSource = {
        id,
        name,
        type: 'camera',
        stream,
        deviceId,
        x: 0,
        y: 0,
        width: CANVAS_WIDTH,
        height: CANVAS_HEIGHT,
        visible: true,
        muted: false,
        zIndex: 0,
        mirror: false,
        volume: 1,
      };
      const video = await createHiddenVideo(stream);
      videoRefs.current.set(id, video);
      dispatch({ type: 'ADD_SOURCE', source });
      return source;
    } catch {
      return null;
    }
  }, []);

  const addExternalCamera = useCallback(async (deviceId: string, name: string): Promise<CanvasSource | null> => {
    try {
      const constraints: MediaStreamConstraints = {
        video: deviceId ? { deviceId: { exact: deviceId } } : true,
        audio: false,
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      const id = `external-camera-${Date.now()}`;
      const source: CanvasSource = {
        id,
        name,
        type: 'external-camera',
        stream,
        deviceId,
        x: 0,
        y: 0,
        width: CANVAS_WIDTH,
        height: CANVAS_HEIGHT,
        visible: true,
        muted: false,
        zIndex: 0,
        mirror: false,
        volume: 1,
      };
      const video = await createHiddenVideo(stream);
      videoRefs.current.set(id, video);
      dispatch({ type: 'ADD_SOURCE', source });
      return source;
    } catch {
      return null;
    }
  }, []);

  const addScreenShare = useCallback(async (name: string): Promise<CanvasSource | null> => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30 },
        audio: true,
      });
      const id = `screen-${Date.now()}`;
      const source: CanvasSource = {
        id,
        name,
        type: 'screen',
        stream,
        x: 0,
        y: 0,
        width: CANVAS_WIDTH,
        height: CANVAS_HEIGHT,
        visible: true,
        muted: false,
        zIndex: 0,
        volume: 1,
      };
      const video = await createHiddenVideo(stream);
      videoRefs.current.set(id, video);
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        dispatch({ type: 'REMOVE_SOURCE', id });
        videoRefs.current.delete(id);
      });
      dispatch({ type: 'ADD_SOURCE', source });
      return source;
    } catch {
      return null;
    }
  }, []);

  const addOverlay = useCallback((url: string, name: string): CanvasSource => {
    const id = `overlay-${Date.now()}`;
    const source: CanvasSource = {
      id,
      name,
      type: 'overlay',
      overlayUrl: url,
      x: 0,
      y: 0,
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      visible: true,
      muted: true,
      zIndex: 0,
    };
    dispatch({ type: 'ADD_SOURCE', source });
    return source;
  }, []);

  const addScoreboard = useCallback((name: string): CanvasSource => {
    const id = `scoreboard-${Date.now()}`;
    const source: CanvasSource = {
      id,
      name,
      type: 'scoreboard',
      x: 20,
      y: CANVAS_HEIGHT - 100,
      width: 400,
      height: 80,
      visible: true,
      muted: true,
      zIndex: 0,
      scoreboardData: {
        homeTeam: 'HOME',
        awayTeam: 'AWAY',
        homeScore: 0,
        awayScore: 0,
        period: '1st',
        clock: '00:00',
        sport: 'Basketball',
      },
    };
    dispatch({ type: 'ADD_SOURCE', source });
    return source;
  }, []);

  const getActiveSceneSources = useCallback((): CanvasSource[] => {
    const scene = state.scenes.find(s => s.id === state.activeSceneId);
    if (!scene) return [];
    return state.sources
      .filter(s => scene.sourceIds.includes(s.id))
      .sort((a, b) => a.zIndex - b.zIndex);
  }, [state.sources, state.scenes, state.activeSceneId]);

  return (
    <StudioContext.Provider value={{
      state,
      dispatch,
      canvasRef,
      videoRefs,
      addCamera,
      addExternalCamera,
      addScreenShare,
      addOverlay,
      addScoreboard,
      stopSourceStream,
      getActiveSceneSources,
    }}>
      {children}
    </StudioContext.Provider>
  );
}

export function useStudio() {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error('useStudio must be used within StudioProvider');
  return ctx;
}
