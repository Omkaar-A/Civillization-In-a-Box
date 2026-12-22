import { useState } from 'react';
import type { SimHost } from '../app/SimHost';
import type { Inhabitant } from '../simulation/types';
import { DialogueBox } from './DialogueBox';

export function BrainPanel({ host, inh, onClose }: { host: SimHost; inh: Inhabitant; onClose: () => void }) {
  const [prompt, setPrompt] = useState('');
  const thinking = inh.thoughtTimer > 0;
  const dialogue = host.world.activeDialogue?.playerId === inh.id ? host.world.activeDialogue : null;
  const npc = dialogue ? host.world.inhabitants[dialogue.npcId] : null;

  return (
    <div className="brain-panel">
      <div className="detail-header">
        <span className="brain-icon">🧠</span>
        <strong>{inh.name}’s mind</strong>
        <button className="close" onClick={onClose}>✕</button>
      </div>
      <div className="thought-status">
        {thinking ? 'Thinking…' : inh.lastThought || (inh.playerControlled ? 'Manual control active' : 'Autonomous')}
      </div>
      {inh.thought && <div className="thought-quote">“{inh.thought}”</div>}
      {dialogue && npc && <DialogueBox host={host} player={inh} npc={npc} dialogue={dialogue} />}
      {!dialogue && (
        <form
        className="thought-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!prompt.trim() || !inh.alive) return;
          void host.submitThought(prompt.trim());
          setPrompt('');
        }}
      >
        <input
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder="Try: eat, work, marry, go to 10,12"
          aria-label="Brain prompt"
          disabled={!inh.alive}
        />
        <button type="submit" disabled={!inh.alive || !prompt.trim()}>Think</button>
        </form>
      )}
      <div className="body-controls">
        <span>Body control</span>
        <div className="direction-pad">
          <button onClick={() => host.moveSelected(1, 0)} aria-label="Move forward">↑</button>
          <button onClick={() => host.moveSelected(0, -1)} aria-label="Move left">←</button>
          <button onClick={() => host.moveSelected(-1, 0)} aria-label="Move backward">↓</button>
          <button onClick={() => host.moveSelected(0, 1)} aria-label="Move right">→</button>
        </div>
        <button onClick={() => host.stopBody()} disabled={!inh.alive}>Stop</button>
        <button onClick={() => host.releaseBody()} disabled={!inh.alive}>Release</button>
      </div>
      <div className="detail-row">
        {inh.alive
          ? inh.playerControlled
            ? 'Manual control active. Drag the 3D view to look around; release to act independently.'
            : 'Autonomous control. Enter a thought or take the body.'
          : 'This inhabitant has died.'}
      </div>
    </div>
  );
}
