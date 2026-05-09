import { useEffect, useRef, useCallback } from 'react';
import { type CanvasSource, type ScoreboardData, CANVAS_WIDTH, CANVAS_HEIGHT } from '../types/studio';

interface UseCanvasRendererProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  videoRefs: React.RefObject<Map<string, HTMLVideoElement>>;
  getSources: () => CanvasSource[];
  selectedSourceId: string | null;
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawScoreboard(ctx: CanvasRenderingContext2D, src: CanvasSource) {
  const { x, y, width: w, height: h } = src;
  const data: ScoreboardData = src.scoreboardData ?? {
    homeTeam: 'HOME', awayTeam: 'AWAY', homeScore: 0, awayScore: 0,
    period: '1st', clock: '00:00', sport: 'Basketball',
  };

  ctx.save();

  // Background
  ctx.fillStyle = 'rgba(10, 10, 20, 0.88)';
  drawRoundedRect(ctx, x, y, w, h, 8);
  ctx.fill();

  // Accent bar at top
  ctx.fillStyle = '#6366f1';
  ctx.beginPath();
  ctx.moveTo(x + 8, y);
  ctx.lineTo(x + w - 8, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + 8);
  ctx.lineTo(x + w, y + 4);
  ctx.lineTo(x, y + 4);
  ctx.lineTo(x, y + 8);
  ctx.quadraticCurveTo(x, y, x + 8, y);
  ctx.closePath();
  ctx.fill();

  const mid = x + w / 2;
  const scoreY = y + h * 0.62;
  const teamY = y + h * 0.35;
  const bottomY = y + h * 0.85;

  // Team names
  ctx.font = `600 ${h * 0.22}px Inter, system-ui, sans-serif`;
  ctx.fillStyle = '#e2e8f0';
  ctx.textAlign = 'left';
  ctx.fillText(data.homeTeam, x + 16, teamY);
  ctx.textAlign = 'right';
  ctx.fillText(data.awayTeam, x + w - 16, teamY);

  // Scores
  ctx.font = `700 ${h * 0.36}px Inter, system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(data.homeScore), x + 16, scoreY);
  ctx.textAlign = 'right';
  ctx.fillText(String(data.awayScore), x + w - 16, scoreY);

  // Divider
  ctx.strokeStyle = '#6366f1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(mid, y + 8);
  ctx.lineTo(mid, y + h - 8);
  ctx.stroke();

  // Period & Clock
  ctx.font = `500 ${h * 0.18}px Inter, system-ui, sans-serif`;
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'center';
  ctx.fillText(data.period, mid, teamY);
  ctx.font = `600 ${h * 0.2}px Inter, system-ui, sans-serif`;
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(data.clock, mid, scoreY);

  // Sport label
  ctx.font = `400 ${h * 0.15}px Inter, system-ui, sans-serif`;
  ctx.fillStyle = '#6366f1';
  ctx.fillText(data.sport.toUpperCase(), mid, bottomY);

  ctx.restore();
}

function drawSelectionHandles(ctx: CanvasRenderingContext2D, src: CanvasSource) {
  const { x, y, width: w, height: h } = src;
  ctx.save();
  ctx.strokeStyle = '#6366f1';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 3]);
  ctx.strokeRect(x, y, w, h);
  ctx.setLineDash([]);

  const handles = [
    [x, y], [x + w / 2, y], [x + w, y],
    [x, y + h / 2], [x + w, y + h / 2],
    [x, y + h], [x + w / 2, y + h], [x + w, y + h],
  ];
  ctx.fillStyle = '#6366f1';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  for (const [hx, hy] of handles) {
    ctx.beginPath();
    ctx.arc(hx, hy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function useCanvasRenderer({
  canvasRef,
  videoRefs,
  getSources,
  selectedSourceId,
}: UseCanvasRendererProps) {
  const rafRef = useRef<number>(0);

  const renderFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Background
    ctx.fillStyle = '#0a0a12';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    const sources = getSources();

    for (const src of sources) {
      if (!src.visible) continue;

      ctx.save();

      if (src.type === 'camera' || src.type === 'external-camera' || src.type === 'screen') {
        const video = videoRefs.current?.get(src.id);
        if (video && video.readyState >= 2) {
          if (src.mirror) {
            ctx.translate(src.x + src.width, src.y);
            ctx.scale(-1, 1);
            ctx.drawImage(video, 0, 0, src.width, src.height);
          } else {
            ctx.drawImage(video, src.x, src.y, src.width, src.height);
          }
        } else {
          // Placeholder
          ctx.fillStyle = '#1a1a2e';
          ctx.fillRect(src.x, src.y, src.width, src.height);
          ctx.fillStyle = '#2a2a4a';
          ctx.font = '24px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(
            src.type === 'camera' ? 'Camera Loading...' : src.type === 'external-camera' ? 'External Camera Loading...' : 'Screen Share Loading...',
            src.x + src.width / 2,
            src.y + src.height / 2
          );
        }
      } else if (src.type === 'scoreboard') {
        drawScoreboard(ctx, src);
      } else if (src.type === 'image' && src.imageUrl) {
        // Image sources handled via preloaded Image elements (see below)
        ctx.fillStyle = '#1a1a2e';
        ctx.fillRect(src.x, src.y, src.width, src.height);
      }

      ctx.restore();
    }

    // Draw selection last
    if (selectedSourceId) {
      const sel = sources.find(s => s.id === selectedSourceId);
      if (sel && sel.visible) {
        drawSelectionHandles(ctx, sel);
      }
    }

    rafRef.current = requestAnimationFrame(renderFrame);
  }, [canvasRef, videoRefs, getSources, selectedSourceId]);

  useEffect(() => {
    rafRef.current = requestAnimationFrame(renderFrame);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [renderFrame]);
}

// Returns which resize handle index is hit (0-7 clockwise from TL, or -1)
export function getResizeHandle(src: CanvasSource, cx: number, cy: number): number {
  const { x, y, width: w, height: h } = src;
  const HANDLE_R = 8;
  const handles = [
    [x, y], [x + w / 2, y], [x + w, y],
    [x, y + h / 2], [x + w, y + h / 2],
    [x, y + h], [x + w / 2, y + h], [x + w, y + h],
  ];
  for (let i = 0; i < handles.length; i++) {
    const [hx, hy] = handles[i];
    if (Math.abs(cx - hx) <= HANDLE_R && Math.abs(cy - hy) <= HANDLE_R) return i;
  }
  return -1;
}

export function isInsideSource(src: CanvasSource, cx: number, cy: number): boolean {
  return cx >= src.x && cx <= src.x + src.width && cy >= src.y && cy <= src.y + src.height;
}
