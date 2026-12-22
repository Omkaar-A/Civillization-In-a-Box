import { useState } from 'react';
import type { SimHost } from '../app/SimHost';
import type { Inhabitant } from '../simulation/types';
import { DialogueBox } from './DialogueBox';
import { BodyControls } from './BodyControls';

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
      <BodyControls host={host} inhabitant={inh} />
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
