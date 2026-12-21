import { useState } from 'react';
import type { SimHost } from '../app/SimHost';
import { useHostVersion } from '../app/hooks';

export function MindOverlay({ host }: { host: SimHost }) {
  useHostVersion(host);
  const [prompt, setPrompt] = useState('');
  const inhabitant = host.selectedId === null ? null : host.world.inhabitants[host.selectedId];
  if (!inhabitant) return null;
  const messages = host.world.chat.slice(-8);

  return (
    <div className="mind-overlay">
      <div className="mind-top">
        <strong>{inhabitant.name}</strong>
        <button className="close" onClick={() => host.closeMind()} aria-label="Exit mind">
          ✕
        </button>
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
      <form
        className="mind-action-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!prompt.trim() || !inhabitant.alive) return;
          host.submitThought(prompt.trim());
          setPrompt('');
        }}
      >
        <input
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder="Do an action…"
          aria-label="Do an action"
          disabled={!inhabitant.alive}
        />
        <button type="submit" disabled={!inhabitant.alive || !prompt.trim()}>
          Do action
        </button>
      </form>
    </div>
  );
}
