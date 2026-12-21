import { useEffect, useState } from 'react';
import type { HistoricalEvent, HistoryPoint } from '../simulation/types';

export function HistoryTimeline({ points, events }: { points: HistoryPoint[]; events: HistoricalEvent[] }) {
  const [selectedTick, setSelectedTick] = useState<number | null>(null);
  const latestTick = points.length === 0 ? 0 : points[points.length - 1].tick;

  useEffect(() => {
    setSelectedTick((current) => {
      if (points.length === 0) return null;
      if (current === null || current > latestTick) return latestTick;
      return current;
    });
  }, [points.length, latestTick]);

  if (points.length === 0) {
    return <div className="timeline-empty">Collecting history…</div>;
  }

  const selected = points.find((point) => point.tick === selectedTick) ?? points[points.length - 1];
  const visibleEvents = events.filter((event) => event.tick <= selected.tick).slice(-4).reverse();

  return (
    <div className="history-timeline">
      <div className="timeline-heading">
        <strong>Day {selected.day}</strong>
        <button type="button" onClick={() => setSelectedTick(latestTick)}>
          Latest
        </button>
      </div>
      <input
        type="range"
        min={points[0].tick}
        max={latestTick}
        value={selected.tick}
        disabled={points.length < 2}
        onChange={(event) => setSelectedTick(Number(event.target.value))}
        aria-label="Civilization history timeline"
      />
      <div className="timeline-stats">
        <span>Population {selected.population}</span>
        <span>Satisfaction {Math.round(selected.satisfaction)}</span>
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
