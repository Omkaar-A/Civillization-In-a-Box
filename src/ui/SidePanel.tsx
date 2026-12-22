import { useState } from 'react';
import type { SimHost } from '../app/SimHost';
import { useHostVersion } from '../app/hooks';
import { actionLabel, colorCss, needsAverage, OCCUPATION_LABELS } from '../app/labels';
import { BrainPanel } from './BrainPanel';
import { HistoryChart } from './HistoryChart';
import { HistoryTimeline } from './HistoryTimeline';
import { housingCapacity, settlementMembers } from '../simulation/settlement';
import { canDiscoverTechnology, TECHNOLOGIES, TECHNOLOGY_ORDER } from '../simulation/technology';
import type { CivilizationMindset, Inhabitant, Needs, Resources, SettlementPriority } from '../simulation/types';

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

function SelectedDetail({
  host,
  inh,
  onClose,
  onEnter,
}: {
  host: SimHost;
  inh: Inhabitant;
  onClose: () => void;
  onEnter: () => void;
}) {
  const settlement = host.world.settlements.find((item) => item.id === inh.settlementId);
  const partner = inh.partnerId === null ? null : host.world.inhabitants[inh.partnerId];
  return (
    <div className="detail">
      <div className="detail-header">
        <span className="dot" style={{ background: colorCss(inh.color) }} />
        <strong>{inh.name}</strong>
        <span className="detail-action">{inh.alive ? actionLabel(inh) : 'Deceased'}</span>
        <button className="close" onClick={onClose}>✕</button>
      </div>
      {inh.alive ? (
        <>
          <div className="detail-row">
            {OCCUPATION_LABELS[inh.occupation]} · Skill {Math.round(inh.skill)} · Age {inh.ageYears.toFixed(1)}
          </div>
          <div className="detail-row">
            Gender {inh.gender} · {settlement?.name ?? 'Unaffiliated'}
          </div>
          <div className="detail-row">
            Education {Math.round(inh.education)}% · Partner {partner?.name ?? 'None'}
          </div>
          <NeedBar label="Health" value={inh.health} className="rest" />
          {inh.infection > 0 && (
            <div className="detail-row">
              Infection: {inh.virusName ?? 'Unknown'} · {Math.round(inh.infection)}%
            </div>
          )}
          <NeedBar label="Food" value={inh.needs.food} className="food" />
          <NeedBar label="Water" value={inh.needs.water} className="water" />
          <NeedBar label="Rest" value={inh.needs.rest} className="rest" />
          <div className="detail-row traits">
            Sociability {Math.round(inh.personality.sociability * 100)}% · Curiosity{' '}
            {Math.round(inh.personality.curiosity * 100)}% · Diligence {Math.round(inh.personality.diligence * 100)}%
          </div>
          <button className="enter-mind" onClick={onEnter}>🧠 Enter mind</button>
        </>
      ) : (
        <div className="detail-row">This inhabitant died at age {inh.ageYears.toFixed(1)}.</div>
      )}
    </div>
  );
}

const RESOURCE_LABELS: Array<[keyof Resources, string]> = [
  ['food', 'Food'],
  ['wood', 'Wood'],
  ['stone', 'Stone'],
  ['minerals', 'Minerals'],
  ['energy', 'Energy'],
  ['goods', 'Goods'],
  ['currency', 'Currency'],
];

const PRIORITIES: SettlementPriority[] = ['balanced', 'food', 'wood', 'industry'];
const MINDSETS: CivilizationMindset[] = ['balanced', 'explorer', 'trader', 'warrior'];

export function SidePanel({ host }: { host: SimHost }) {
  useHostVersion(host);
  const [collapsed, setCollapsed] = useState(false);
  const world = host.world;
  const alive = world.inhabitants.filter((i) => i.alive);
  const totals = world.settlements.reduce<Resources>(
    (sum, settlement) => ({
      food: sum.food + settlement.stockpile.food,
      wood: sum.wood + settlement.stockpile.wood,
      stone: sum.stone + settlement.stockpile.stone,
      minerals: sum.minerals + settlement.stockpile.minerals,
      energy: sum.energy + settlement.stockpile.energy,
      goods: sum.goods + settlement.stockpile.goods,
      currency: sum.currency + settlement.stockpile.currency,
    }),
    { food: 0, wood: 0, stone: 0, minerals: 0, energy: 0, goods: 0, currency: 0 },
  );
  const housing = world.settlements.reduce((sum, settlement) => sum + housingCapacity(world, settlement.id), 0);
  const avg = (key: keyof Needs): number =>
    alive.length === 0 ? 0 : alive.reduce((sum, i) => sum + i.needs[key], 0) / alive.length;
  const avgSatisfaction = Math.round((avg('food') + avg('water') + avg('rest')) / 3);
  const selected = host.selectedId !== null ? world.inhabitants[host.selectedId] : null;

  return (
    <aside className={`sidepanel panel${collapsed ? ' collapsed' : ''}`}>
      <div className="panel-heading">
        <h2>Civilization</h2>
        <button type="button" onClick={() => setCollapsed((value) => !value)} aria-expanded={!collapsed} aria-label="Toggle civilization dashboard">
          {collapsed ? '+' : '−'}
        </button>
      </div>
      <div className="stats">
        <div><span>Population</span><strong>{alive.length}</strong></div>
        <div><span>Housing</span><strong>{housing}</strong></div>
        <div><span>Avg needs</span><strong>{avgSatisfaction}%</strong></div>
        <div><span>Environment</span><strong>{Math.round(world.environmentHealth)}%</strong></div>
        <div><span>Births</span><strong>{world.stats.births}</strong></div>
        <div><span>Buildings</span><strong>{world.buildings.filter((building) => building.complete).length}</strong></div>
        <div><span>Technologies</span><strong>{world.technology.discovered.length}</strong></div>
        <div><span>Celebrations</span><strong>{world.stats.celebrations}</strong></div>
      </div>

      <h3>Resources</h3>
      <div className="resource-grid">
        {RESOURCE_LABELS.map(([key, label]) => (
          <div key={key}><span>{label}</span><strong>{Math.floor(totals[key])}</strong></div>
        ))}
      </div>

      <h3>Technology</h3>
      <div className="detail-row">Research {Math.floor(world.technology.research)}</div>
      <div className="tech-list">
        {TECHNOLOGY_ORDER.map((id) => {
          const definition = TECHNOLOGIES[id];
          const discovered = world.technology.discovered.includes(id);
          const available = canDiscoverTechnology(world, id);
          const prerequisitesMet = definition.prerequisites.every((prerequisite) =>
            world.technology.discovered.includes(prerequisite),
          );
          const status = discovered
            ? 'Discovered'
            : !prerequisitesMet
              ? `Requires ${definition.prerequisites.map((prerequisite) => TECHNOLOGIES[prerequisite].name).join(', ')}`
              : available
                ? 'Ready to unlock'
                : `${Math.floor(world.technology.research)} / ${definition.cost} research`;
          return (
            <div className="tech-row" key={id}>
              <div>
                <strong>{definition.name}</strong>
                <span>{status} · {definition.description}</span>
              </div>
              {!discovered && (
                <button disabled={!available} onClick={() => host.unlockTechnology(id)}>{available ? 'Unlock' : 'Locked'}</button>
              )}
            </div>
          );
        })}
      </div>

      <h3>Settlements</h3>
      <div className="settlement-list">
        {world.settlements.map((settlement) => {
          const members = settlementMembers(world, settlement.id);
          const complete = world.buildings.filter(
            (building) => building.settlementId === settlement.id && building.complete,
          ).length;
          const leader = settlement.leaderId === null ? null : world.inhabitants[settlement.leaderId];
          return (
            <div className="settlement" key={settlement.id}>
              <div className="settlement-header">
                <strong>{settlement.name}</strong>
                <span>{members.length} people · {complete} buildings</span>
              </div>
              <div className="settlement-culture">
                {leader ? `Leader: ${leader.name}` : 'No leader'} · {settlement.culture.tradition} · Cohesion{' '}
                {Math.round(settlement.culture.cohesion)} · Happiness {Math.round(settlement.happiness)}
              </div>
              <div className="settlement-culture">
                Mindset: {settlement.mindset}
                {settlement.rivalId !== null
                  ? ` · Rival: ${world.settlements.find((item) => item.id === settlement.rivalId)?.name ?? 'Unknown'}`
                  : ''}
              </div>
              <div className="priority-buttons">
                {MINDSETS.map((mindset) => (
                  <button
                    key={mindset}
                    className={settlement.mindset === mindset ? 'active' : ''}
                    onClick={() => host.setMindset(settlement.id, mindset)}
                  >
                    {mindset}
                  </button>
                ))}
              </div>
              <div className="priority-buttons">
                {PRIORITIES.map((priority) => (
                  <button
                    key={priority}
                    className={settlement.priority === priority ? 'active' : ''}
                    onClick={() => host.setPriority(settlement.id, priority)}
                  >
                    {priority}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <h3>History</h3>
      <HistoryTimeline points={world.history} events={world.events} />

      <h3>Trends</h3>
      <HistoryChart points={world.history} dataKey="population" label="Population" color="#7cc4ff" />
      <HistoryChart points={world.history} dataKey="satisfaction" label="Avg needs" color="#8bc48b" />
      <HistoryChart points={world.history} dataKey="environment" label="Environment" color="#8bc48b" />
      <HistoryChart points={world.history} dataKey="food" label="Stored food" color="#e0a458" />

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
              <span className="action">{OCCUPATION_LABELS[inh.occupation]} · {actionLabel(inh)}</span>
              <span className="satisfaction">{needsAverage(inh)}%</span>
            </div>
            <NeedsMini needs={inh.needs} />
          </li>
        ))}
        {alive.length === 0 && <li className="empty">The box is silent. No inhabitants remain.</li>}
      </ul>
      {selected &&
        (host.mindOpen ? (
          <BrainPanel host={host} inh={selected} onClose={() => host.closeMind()} />
        ) : (
          <SelectedDetail
            host={host}
            inh={selected}
            onClose={() => host.select(null)}
            onEnter={() => host.enterMind(selected.id)}
          />
        ))}
    </aside>
  );
}
