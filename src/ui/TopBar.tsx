import type { SimHost, Speed } from '../app/SimHost';
import { useHostVersion } from '../app/hooks';
import { dayNumber, isNight, timeString } from '../simulation/time';

export function TopBar({ host }: { host: SimHost }) {
  useHostVersion(host);
  const world = host.world;

  return (
    <header className="topbar panel">
      <div className="title">Civilization in a Box</div>
      <div className="clock">
        <button onClick={() => host.togglePause()}>{host.speed === 0 ? '▶ Resume' : '⏸ Pause'}</button>
        {([1, 2, 4] as Speed[]).map((s) => (
          <button key={s} className={host.speed === s ? 'active' : ''} onClick={() => host.setSpeed(s)}>
            {s}×
          </button>
        ))}
        <span className="datetime">
          Day {dayNumber(world)} · {timeString(world)} {isNight(world) ? '🌙' : '☀️'}
        </span>
      </div>
    </header>
  );
}
