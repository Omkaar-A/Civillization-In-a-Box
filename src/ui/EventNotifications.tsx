import { useEffect, useRef, useState } from 'react';
import type { SimHost } from '../app/SimHost';
import { useHostVersion } from '../app/hooks';
import type { HistoricalEvent } from '../simulation/types';

export function EventNotifications({ host }: { host: SimHost }) {
  useHostVersion(host);
  const [notice, setNotice] = useState<HistoricalEvent | null>(null);
  const world = useRef(host.world);
  const lastEventId = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = host.world.events[host.world.events.length - 1];
  const latestId = latest?.id ?? null;
  const eventCount = host.world.events.length;

  useEffect(() => {
    if (world.current !== host.world) {
      world.current = host.world;
      lastEventId.current = latestId;
      setNotice(null);
      return;
    }
    if (latestId === null) return;
    if (lastEventId.current === null) {
      lastEventId.current = latestId;
      return;
    }
    if (latestId <= lastEventId.current) return;
    lastEventId.current = latestId;
    const event = host.world.events[eventCount - 1];
    if (!event) return;
    setNotice(event);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setNotice(null), 6000);
  }, [host, host.world, eventCount, latestId]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  if (!notice) return null;

  return (
    <div className="event-notifications">
      <div className={`event-toast event-${notice.type}`} role="status" aria-live="polite">
        <div className="event-toast-heading">
          <strong>{notice.title}</strong>
          <span>Day {notice.day}</span>
        </div>
        <p>{notice.description}</p>
        <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss event notification">
          ×
        </button>
      </div>
    </div>
  );
}
