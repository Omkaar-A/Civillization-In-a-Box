import { Suspense, useState } from 'react';
import { randomSeed, SimHost } from './app/SimHost';
import { useHostVersion } from './app/hooks';
import { createWorld } from './simulation/engine';
import { loadGame } from './simulation/save';
import { Scene } from './rendering/Scene';
import { SceneErrorBoundary } from './ui/SceneErrorBoundary';
import { EventNotifications } from './ui/EventNotifications';
import { MindOverlay } from './ui/MindOverlay';
import { SaveBar } from './ui/SaveBar';
import { SidePanel } from './ui/SidePanel';
import { TopBar } from './ui/TopBar';

export default function App() {
  const [host] = useState(() => new SimHost(loadGame('Auto-save') ?? createWorld(randomSeed())));
  useHostVersion(host);

  return (
    <div className="app">
      <SceneErrorBoundary>
        <Suspense fallback={<div className="scene-loading">Loading 3D world…</div>}>
          <Scene host={host} />
        </Suspense>
      </SceneErrorBoundary>
      <EventNotifications host={host} />
      {host.mindOpen ? (
        <MindOverlay host={host} />
      ) : (
        <>
          <TopBar host={host} />
          <SidePanel host={host} />
          <SaveBar host={host} />
        </>
      )}
    </div>
  );
}
