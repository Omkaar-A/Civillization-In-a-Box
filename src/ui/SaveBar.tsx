import { useEffect, useState } from 'react';
import { randomSeed, type SimHost } from '../app/SimHost';
import { useHostVersion } from '../app/hooks';
import { TICKS_PER_DAY } from '../simulation/constants';
import { listSaves, type SaveSlot } from '../simulation/save';
import { dayNumber } from '../simulation/time';

export function SaveBar({ host }: { host: SimHost }) {
  useHostVersion(host);
  const [saves, setSaves] = useState<SaveSlot[]>(() => listSaves());
  const [name, setName] = useState('My Civilization');
  const [seedInput, setSeedInput] = useState('');
  const [notice, setNotice] = useState('');
  const [collapsed, setCollapsed] = useState(false);
  const refresh = () => setSaves(listSaves());
  const day = Math.floor(host.world.tick / TICKS_PER_DAY);

  useEffect(() => {
    refresh();
  }, [day]);

  return (
    <aside className={`saved-worlds-sidebar panel${collapsed ? ' collapsed' : ''}`} aria-label="Saved worlds">
      <div className="panel-heading">
        <h2>Saved worlds</h2>
        <button type="button" onClick={() => setCollapsed((value) => !value)} aria-expanded={!collapsed} aria-label="Toggle saved worlds">
          {collapsed ? '+' : '−'}
        </button>
      </div>
      {notice && <div className="save-notice" role="status">{notice}</div>}
      {host.saveError && <div className="save-error" role="alert">{host.saveError}</div>}
      <div className="save-controls">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Save name"
          aria-label="Save name"
        />
        <button
          onClick={() => {
            const trimmed = name.trim();
            if (!trimmed) {
              setNotice('Enter a save name first.');
              return;
            }
            if (saves.some((slot) => slot.name === trimmed) && !window.confirm(`Overwrite “${trimmed}”?`)) return;
            if (host.save(trimmed)) {
              setNotice(`Saved “${trimmed}”.`);
              refresh();
            }
          }}
        >
          Save
        </button>
        <input
          value={seedInput}
          onChange={(e) => setSeedInput(e.target.value)}
          placeholder="Seed (optional)"
          inputMode="numeric"
          aria-label="World seed"
        />
        <button
          onClick={() => {
            const trimmed = seedInput.trim();
            const seed = trimmed ? Number(trimmed) : randomSeed();
            if (!Number.isSafeInteger(seed)) {
              setNotice('Enter a whole-number world seed.');
              return;
            }
            if (host.world.tick > 0 && !window.confirm('Start a new world? Save your current civilization first if needed.')) return;
            host.newWorld(seed);
            setNotice('New world started.');
          }}
        >
          New World
        </button>
        <span className="seed-label">seed {host.world.seed}</span>
      </div>
      <div className="save-list">
        {saves.map((slot) => (
          <div className="save-row" key={slot.name}>
            <span>
              {slot.name} · Day {dayNumber(slot.state)} · {slot.state.inhabitants.filter((i) => i.alive).length} alive
              <time dateTime={new Date(slot.savedAt).toISOString()}>{new Date(slot.savedAt).toLocaleString()}</time>
            </span>
            <button
              onClick={() => {
                if (host.load(slot.name)) setNotice(`Loaded “${slot.name}”.`);
              }}
            >
              Load
            </button>
            <button
              onClick={() => {
                const newName = window.prompt('Rename save', slot.name);
                if (newName && host.rename(slot.name, newName)) {
                  setNotice(`Renamed to “${newName.trim()}”.`);
                  refresh();
                }
              }}
            >
              Rename
            </button>
            <button
              onClick={() => {
                if (!window.confirm(`Delete “${slot.name}”? This cannot be undone.`)) return;
                if (host.delete(slot.name)) {
                  setNotice(`Deleted “${slot.name}”.`);
                  refresh();
                }
              }}
            >
              Delete
            </button>
          </div>
        ))}
        {saves.length === 0 && <div className="save-row empty">No saves yet.</div>}
      </div>
    </aside>
  );
}
