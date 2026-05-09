export type SourceType = 'camera' | 'external-camera' | 'screen' | 'overlay' | 'image' | 'scoreboard';

export interface CanvasSource {
  id: string;
  name: string;
  type: SourceType;
  stream?: MediaStream;
  // canvas coords (pixels, 1280x720 space)
  x: number;
  y: number;
  width: number;
  height: number;
  visible: boolean;
  muted: boolean;
  zIndex: number;
  // camera/screen
  deviceId?: string;
  // overlay
  overlayUrl?: string;
  // image
  imageUrl?: string;
  // scoreboard
  scoreboardData?: ScoreboardData;
  // mirror
  mirror?: boolean;
  // volume 0-1
  volume?: number;
}

export interface ScoreboardData {
  homeTeam: string;
  awayTeam: string;
  homeScore: number;
  awayScore: number;
  period: string;
  clock: string;
  sport: string;
}

export interface Scene {
  id: string;
  name: string;
  sourceIds: string[];
}

export type StreamPlatform = 'youtube' | 'facebook' | 'custom';

export type StreamQuality = '1080p' | '720p' | '480p' | '360p';

export interface StreamTarget {
  platform: StreamPlatform;
  streamKey: string;
  rtmpUrl: string;
  enabled: boolean;
}

export interface StudioSettings {
  canvasWidth: number;
  canvasHeight: number;
  frameRate: number;
  audioBitrate: number;
  videoBitrate: number;
  quality: StreamQuality;
  micDeviceId?: string;
  micEnabled: boolean;
  micVolume: number;
}

export interface StudioState {
  sources: CanvasSource[];
  scenes: Scene[];
  activeSceneId: string;
  selectedSourceId: string | null;
  streamTargets: StreamTarget[];
  settings: StudioSettings;
  isLive: boolean;
  isRecording: boolean;
  liveDuration: number;
  recordingDuration: number;
}

export type StudioAction =
  | { type: 'ADD_SOURCE'; source: CanvasSource }
  | { type: 'REMOVE_SOURCE'; id: string }
  | { type: 'UPDATE_SOURCE'; id: string; patch: Partial<CanvasSource> }
  | { type: 'SELECT_SOURCE'; id: string | null }
  | { type: 'REORDER_SOURCE'; id: string; direction: 'up' | 'down' }
  | { type: 'ADD_SCENE'; scene: Scene }
  | { type: 'REMOVE_SCENE'; id: string }
  | { type: 'RENAME_SCENE'; id: string; name: string }
  | { type: 'SET_ACTIVE_SCENE'; id: string }
  | { type: 'UPDATE_STREAM_TARGET'; index: number; patch: Partial<StreamTarget> }
  | { type: 'SET_LIVE'; value: boolean }
  | { type: 'SET_RECORDING'; value: boolean }
  | { type: 'TICK_LIVE_DURATION' }
  | { type: 'TICK_RECORDING_DURATION' }
  | { type: 'RESET_DURATIONS' }
  | { type: 'UPDATE_SETTINGS'; patch: Partial<StudioSettings> };

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

export const RTMP_URLS: Record<StreamPlatform, string> = {
  youtube: 'rtmp://a.rtmp.youtube.com/live2',
  facebook: 'rtmps://live-api-s.facebook.com:443/rtmp',
  custom: '',
};
