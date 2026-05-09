import { StudioProvider } from './context/StudioContext';
import { Header } from './components/layout/Header';
import { SourcePanel } from './components/sources/SourcePanel';
import { SourceProperties } from './components/sources/SourceProperties';
import { PreviewCanvas } from './components/studio/PreviewCanvas';
import { StreamPanel } from './components/stream/StreamPanel';
import { SceneBar } from './components/scenes/SceneBar';

function Studio() {
  return (
    <div className="flex flex-col h-full" style={{ background: '#0a0a12' }}>
      {/* Top bar */}
      <Header />

      {/* Main area */}
      <div className="flex flex-1 min-h-0">
        {/* Left panel: Sources */}
        <aside
          className="flex flex-col shrink-0 border-r border-white/8"
          style={{ width: 220, background: '#12121e' }}
        >
          <SourcePanel />
          <SourceProperties />
        </aside>

        {/* Center: Canvas */}
        <main className="flex-1 min-w-0 flex flex-col">
          <div className="flex-1 min-h-0">
            <PreviewCanvas />
          </div>
        </main>

        {/* Right panel: Streaming */}
        <aside
          className="flex flex-col shrink-0 border-l border-white/8 overflow-y-auto"
          style={{ width: 240, background: '#12121e' }}
        >
          <StreamPanel />
        </aside>
      </div>

      {/* Bottom: Scene bar */}
      <div
        className="shrink-0 border-t border-white/8 flex items-center"
        style={{ height: 40, background: '#12121e' }}
      >
        <SceneBar />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <StudioProvider>
      <Studio />
    </StudioProvider>
  );
}
