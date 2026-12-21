import { useState } from 'react';
import type { SimHost } from '../app/SimHost';
import type { DialogueState, Inhabitant } from '../simulation/types';

export function DialogueBox({
  host,
  player,
  npc,
  dialogue,
}: {
  host: SimHost;
  player: Inhabitant;
  npc: Inhabitant;
  dialogue: DialogueState;
}) {
  const [response, setResponse] = useState('');
  const answered = Boolean(dialogue.answer);

  return (
    <div className="dialogue-box">
      <div className="dialogue-question">
        <strong>{npc.name} asks:</strong> “{dialogue.question}”
      </div>
      {!answered ? (
        <>
          <div className="dialogue-suggestions">
            {['Yes', 'No', 'I need help'].map((text) => (
              <button key={text} onClick={() => host.answerDialogue(text)}>{text}</button>
            ))}
          </div>
          <form
            className="dialogue-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (!response.trim()) return;
              host.answerDialogue(response.trim());
              setResponse('');
            }}
          >
            <input
              value={response}
              onChange={(event) => setResponse(event.target.value)}
              placeholder={`Answer as ${player.name}…`}
              aria-label="Dialogue response"
            />
            <button type="submit" disabled={!response.trim()}>Answer</button>
          </form>
        </>
      ) : (
        <>
          <div className="dialogue-answer">You: “{dialogue.answer}”</div>
          <div className="dialogue-response">{npc.name}: “{dialogue.npcResponse}”</div>
          <button onClick={() => host.closeDialogue()}>Close</button>
        </>
      )}
    </div>
  );
}
