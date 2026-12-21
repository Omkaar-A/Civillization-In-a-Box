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
  const refresh = () => setSaves(listSaves());
  const day = Math.floor(host.world.tick / TICKS_PER_DAY);

  useEffect(() => {
    refresh();
  }, [day]);

  return (
    <aside className="saved-worlds-sidebar panel" aria-label="Saved worlds">
      <h2>Saved worlds</h2>
      <div className="save-controls">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Save name"
          aria-label="Save name"
        />
        <button
          onClick={() => {
            if (!name.trim()) return;
            host.save(name.trim());
            refresh();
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
            const seed = seedInput.trim() ? parseInt(seedInput, 10) || 1 : randomSeed();
            host.newWorld(seed);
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
              {slot.name} · Day {dayNumber(slot.state)} ·{' '}
              {slot.state.inhabitants.filter((i) => i.alive).length} alive
            </span>
            <button onClick={() => host.load(slot.name)}>Load</button>
            <button
              onClick={() => {
                const newName = window.prompt('Rename save', slot.name);
                if (newName) {
                  host.rename(slot.name, newName);
                  refresh();
                }
              }}
            >
              Rename
            </button>
            <button
              onClick={() => {
                host.delete(slot.name);
                refresh();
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
