import { useState } from 'react';
import { randomSeed, SimHost } from './app/SimHost';
import { useHostVersion } from './app/hooks';
import { createWorld } from './simulation/engine';
import { Scene } from './rendering/Scene';
import { EventNotifications } from './ui/EventNotifications';
import { MindOverlay } from './ui/MindOverlay';
import { SaveBar } from './ui/SaveBar';
import { SidePanel } from './ui/SidePanel';
import { TopBar } from './ui/TopBar';

export default function App() {
  const [host] = useState(() => new SimHost(createWorld(randomSeed())));
  useHostVersion(host);

  return (
    <div className="app">
      <Scene host={host} />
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
