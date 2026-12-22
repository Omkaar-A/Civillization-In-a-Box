import type { SimHost } from '../app/SimHost';
import { actionLabel, OCCUPATION_LABELS } from '../app/labels';
import type { Inhabitant } from '../simulation/types';

const NEED_LABELS = { food: 'Food', water: 'Water', rest: 'Rest' } as const;

export function BodyControls({ host, inhabitant }: { host: SimHost; inhabitant: Inhabitant }) {
  const moving =
    inhabitant.action === 'wandering' ||
    inhabitant.action === 'seekingFood' ||
    inhabitant.action === 'seekingWater' ||
    inhabitant.action === 'seekingWork' ||
    inhabitant.manualMove !== null ||
    inhabitant.manualTarget !== null;

  return (
    <section className="mind-body-controls" aria-label="Body controls">
      <div className="mind-control-summary">
        <strong>{inhabitant.playerControlled ? 'Manual control' : 'Autonomous control'}</strong>
        <span>{moving ? 'Moving' : 'Stationary'} · {actionLabel(inhabitant)}</span>
      </div>
      <div className="mind-vitals">
        <span>Health {Math.round(inhabitant.health)}</span>
        <span>{OCCUPATION_LABELS[inhabitant.occupation]}</span>
      </div>
      <div className="mind-need-grid">
        {(Object.keys(NEED_LABELS) as Array<keyof typeof NEED_LABELS>).map((key) => (
          <label key={key}>
            <span>{NEED_LABELS[key]}</span>
            <div className="bar">
              <div className={key} style={{ width: `${Math.max(0, Math.min(100, inhabitant.needs[key]))}%` }} />
            </div>
            <span>{Math.round(inhabitant.needs[key])}</span>
          </label>
        ))}
      </div>
      <div className="direction-pad" aria-label="Movement controls">
        <button type="button" disabled={!inhabitant.alive} onClick={() => host.moveSelected(1, 0)} aria-label="Move forward">↑</button>
        <button type="button" disabled={!inhabitant.alive} onClick={() => host.moveSelected(0, -1)} aria-label="Move left">←</button>
        <button type="button" disabled={!inhabitant.alive} onClick={() => host.moveSelected(-1, 0)} aria-label="Move backward">↓</button>
        <button type="button" disabled={!inhabitant.alive} onClick={() => host.moveSelected(0, 1)} aria-label="Move right">→</button>
      </div>
      <div className="mind-control-actions">
        <button type="button" disabled={!inhabitant.alive} onClick={() => host.stopBody()}>Stop</button>
        <button type="button" disabled={!inhabitant.alive} onClick={() => host.releaseBody()}>Release control</button>
      </div>
      <span className="mind-keyboard-hint">WASD / arrow keys to move</span>
    </section>
  );
}
