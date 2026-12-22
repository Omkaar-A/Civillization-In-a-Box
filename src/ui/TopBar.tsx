import type { GraphicsQuality, SimHost, Speed } from '../app/SimHost';
import { useHostVersion } from '../app/hooks';
import { dayNumber, isNight, timeString, yearNumber } from '../simulation/time';

export function TopBar({ host }: { host: SimHost }) {
  useHostVersion(host);
  const world = host.world;
  const rival = world.settlements.some((settlement) => settlement.rivalId !== null);

  return (
    <header className="topbar panel">
      <div className="title">Civilization in a Box</div>
      <div className="world-modes">
        <button className={!rival ? 'active' : ''} onClick={() => host.newWorld(world.seed, false)}>
          Single
        </button>
        <button className={rival ? 'active' : ''} onClick={() => host.newWorld(world.seed, true)}>
          Rivals
        </button>
      </div>
      <label className="quality-control">
        Graphics
        <select value={host.quality} onChange={(event) => host.setQuality(event.target.value as GraphicsQuality)} aria-label="Graphics quality">
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="ultra">Ultra</option>
        </select>
      </label>
      <div className="clock">
        <button onClick={() => host.togglePause()}>{host.speed === 0 ? '▶ Resume' : '⏸ Pause'}</button>
        {([1, 2, 4] as Speed[]).map((s) => (
          <button key={s} className={host.speed === s ? 'active' : ''} onClick={() => host.setSpeed(s)}>
            {s}×
          </button>
        ))}
        <span className="datetime">
          Day {dayNumber(world)} · Year {yearNumber(world)} · {timeString(world)} {isNight(world) ? '🌙' : '☀️'}
        </span>
      </div>
    </header>
  );
}
