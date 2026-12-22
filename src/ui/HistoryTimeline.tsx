import { useEffect, useState } from 'react';
import type { HistoricalEvent, HistoryPoint } from '../simulation/types';

export function HistoryTimeline({ points, events }: { points: HistoryPoint[]; events: HistoricalEvent[] }) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  useEffect(() => {
    setSelectedIndex((current) => {
      if (points.length === 0) return null;
      if (current === null || current >= points.length) return points.length - 1;
      return current;
    });
  }, [points.length]);

  if (points.length === 0) {
    return <div className="timeline-empty">Collecting history…</div>;
  }

  const index = selectedIndex === null ? points.length - 1 : selectedIndex;
  const selected = points[index] ?? points[points.length - 1];
  const visibleEvents = [...events]
    .filter((event) => event.tick <= selected.tick)
    .sort((a, b) => a.tick - b.tick || a.id - b.id)
    .slice(-4);

  return (
    <div className="history-timeline">
      <div className="timeline-heading">
        <strong>Day {selected.day}</strong>
        <button type="button" onClick={() => setSelectedIndex(points.length - 1)}>
          Latest
        </button>
      </div>
      <input
        type="range"
        min={0}
        max={points.length - 1}
        step={1}
        value={index}
        disabled={points.length < 2}
        onChange={(event) => setSelectedIndex(Number(event.target.value))}
        aria-label="Civilization history timeline"
      />
      <div className="timeline-stats">
        <span>Population {selected.population}</span>
        <span>Avg needs {Math.round(selected.satisfaction)}</span>
        <span>Environment {Math.round(selected.environment)}</span>
        <span>Research {Math.round(selected.research)}</span>
        <span>Food {Math.round(selected.food)}</span>
      </div>
      <div className="timeline-events">
        {visibleEvents.map((event) => (
          <div className="timeline-event" key={event.id}>
            <strong>Day {event.day}: {event.title}</strong>
            <span>{event.description}</span>
          </div>
        ))}
        {visibleEvents.length === 0 && <span>No events at this point.</span>}
      </div>
    </div>
  );
}
