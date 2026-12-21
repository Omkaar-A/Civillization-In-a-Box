import type { SimHost } from '../app/SimHost';
import { useHostVersion } from '../app/hooks';
import { ACTION_LABELS, colorCss, needsAverage } from '../app/labels';
import type { Inhabitant, Needs } from '../simulation/types';

function NeedBar({ label, value, className }: { label: string; value: number; className: string }) {
  return (
    <div className="need">
      <span className="need-label">{label}</span>
      <div className="bar">
        <div className={className} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
      </div>
      <span className="need-value">{Math.round(value)}</span>
    </div>
  );
}

function NeedsMini({ needs }: { needs: Needs }) {
  return (
    <div className="needs-mini">
      <div className="bar"><div className="food" style={{ width: `${needs.food}%` }} /></div>
      <div className="bar"><div className="water" style={{ width: `${needs.water}%` }} /></div>
      <div className="bar"><div className="rest" style={{ width: `${needs.rest}%` }} /></div>
    </div>
  );
}

function SelectedDetail({ inh, onClose }: { inh: Inhabitant; onClose: () => void }) {
  return (
    <div className="detail">
      <div className="detail-header">
        <span className="dot" style={{ background: colorCss(inh.color) }} />
        <strong>{inh.name}</strong>
        <span className="detail-action">{inh.alive ? ACTION_LABELS[inh.action] : 'Deceased'}</span>
        <button className="close" onClick={onClose}>✕</button>
      </div>
      {inh.alive ? (
        <>
          <div className="detail-row">Age: {inh.ageYears.toFixed(1)} years</div>
          <NeedBar label="Health" value={inh.health} className="rest" />
          <NeedBar label="Food" value={inh.needs.food} className="food" />
          <NeedBar label="Water" value={inh.needs.water} className="water" />
          <NeedBar label="Rest" value={inh.needs.rest} className="rest" />
          <div className="detail-row traits">
            Sociability {Math.round(inh.personality.sociability * 100)}% · Curiosity{' '}
            {Math.round(inh.personality.curiosity * 100)}% · Diligence {Math.round(inh.personality.diligence * 100)}%
          </div>
        </>
      ) : (
        <div className="detail-row">This inhabitant died at day-level age {inh.ageYears.toFixed(1)}.</div>
      )}
    </div>
  );
}

export function SidePanel({ host }: { host: SimHost }) {
  useHostVersion(host);
  const world = host.world;
  const alive = world.inhabitants.filter((i) => i.alive);
  const totalFood = world.tiles.reduce((sum, t) => sum + t.food, 0);
  const avg = (key: keyof Needs): number =>
    alive.length === 0 ? 0 : alive.reduce((sum, i) => sum + i.needs[key], 0) / alive.length;
  const avgSatisfaction = Math.round((avg('food') + avg('water') + avg('rest')) / 3);
  const selected = host.selectedId !== null ? world.inhabitants[host.selectedId] : null;

  return (
    <aside className="sidepanel panel">
      <h2>Civilization</h2>
      <div className="stats">
        <div><span>Population</span><strong>{alive.length}</strong></div>
        <div><span>Avg satisfaction</span><strong>{avgSatisfaction}%</strong></div>
        <div><span>Food stores</span><strong>{totalFood}</strong></div>
        <div><span>Food eaten</span><strong>{world.stats.foodEaten}</strong></div>
        <div><span>Water drunk</span><strong>{world.stats.waterDrunk}</strong></div>
        <div><span>Deaths</span><strong>{world.stats.deaths}</strong></div>
      </div>
      <h3>Inhabitants</h3>
      <ul className="inhabitant-list">
        {alive.map((inh) => (
          <li
            key={inh.id}
            className={host.selectedId === inh.id ? 'selected' : ''}
            onClick={() => host.select(inh.id)}
          >
            <div className="inhabitant-row">
              <span className="dot" style={{ background: colorCss(inh.color) }} />
              <span className="name">{inh.name}</span>
              <span className="action">{ACTION_LABELS[inh.action]}</span>
              <span className="satisfaction">{needsAverage(inh)}%</span>
            </div>
            <NeedsMini needs={inh.needs} />
          </li>
        ))}
        {alive.length === 0 && <li className="empty">The box is silent. No inhabitants remain.</li>}
      </ul>
      {selected && <SelectedDetail inh={selected} onClose={() => host.select(null)} />}
    </aside>
  );
}
