import { useState } from 'react';
import type { SimHost } from '../app/SimHost';
import { useHostVersion } from '../app/hooks';
import { PerspectiveButtons } from './PerspectiveButtons';

export function MindOverlay({ host }: { host: SimHost }) {
  useHostVersion(host);
  const [prompt, setPrompt] = useState('');
  const inhabitant = host.selectedId === null ? null : host.world.inhabitants[host.selectedId];
  if (!inhabitant) return null;
  const messages = host.world.chat.slice(-8);
  const activeDialogue = host.world.activeDialogue;
  const dialogue =
    activeDialogue && activeDialogue.playerId === inhabitant.id && !activeDialogue.answer
      ? activeDialogue
      : null;
  const npc = dialogue ? host.world.inhabitants[dialogue.npcId] : null;
  const pending = host.dialoguePending;

  return (
    <div className="mind-overlay">
      <div className="mind-top">
        <strong>{inhabitant.name}</strong>
        <PerspectiveButtons host={host} />
        <button className="close" onClick={() => host.closeMind()} aria-label="Exit mind">
          ✕
        </button>
        {inhabitant.lastThought && (
          <span className="mind-thought" aria-live="polite">
            {inhabitant.action === 'thinking' ? 'Thinking…' : inhabitant.lastThought}
          </span>
        )}
      </div>
      <div className="mind-chat" aria-label="Conversation">
        {messages.length === 0 ? (
          <div className="mind-chat-empty">No conversations yet.</div>
        ) : (
          messages.map((message) => (
            <div className="mind-chat-message" key={message.id}>
              <strong>{host.world.inhabitants[message.speakerId]?.name ?? 'Unknown'}:</strong> {message.text}
            </div>
          ))
        )}
      </div>
      {dialogue && (
        <div className="mind-suggestions">
          {['Yes', 'No', 'I need help'].map((text) => (
            <button type="button" key={text} disabled={pending} onClick={() => void host.answerDialogue(text)}>
              {text}
            </button>
          ))}
        </div>
      )}
      <form
        className={`mind-action-form${dialogue ? ' question-active' : ''}`}
        onSubmit={(event) => {
          event.preventDefault();
          const text = prompt.trim();
          if (!text || !inhabitant.alive) return;
          if (dialogue) void host.answerDialogue(text);
          else void host.submitThought(text);
          setPrompt('');
        }}
      >
        <input
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder={pending ? 'Thinking…' : dialogue ? `Answer ${npc?.name ?? 'them'}…` : 'Do an action…'}
          aria-label={dialogue ? 'Answer question' : 'Do an action'}
          disabled={!inhabitant.alive || pending}
        />
        <button type="submit" disabled={!inhabitant.alive || !prompt.trim() || pending}>
          {pending ? 'Thinking…' : dialogue ? 'Answer' : 'Do action'}
        </button>
      </form>
    </div>
  );
}
