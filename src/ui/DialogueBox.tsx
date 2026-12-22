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
  const pending = host.dialoguePending;

  return (
    <div className="dialogue-box">
      <div className="dialogue-question">
        <strong>{npc.name} asks:</strong> “{dialogue.question}”
      </div>
      {!answered ? (
        <>
          <div className="dialogue-suggestions">
            {['Yes', 'No', 'I need help'].map((text) => (
              <button key={text} disabled={pending} onClick={() => void host.answerDialogue(text)}>{text}</button>
            ))}
          </div>
          <form
            className="dialogue-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (!response.trim()) return;
              void host.answerDialogue(response.trim());
              setResponse('');
            }}
          >
            <input
              value={response}
              onChange={(event) => setResponse(event.target.value)}
              placeholder={pending ? 'Thinking…' : `Answer as ${player.name}…`}
              aria-label="Dialogue response"
              disabled={pending}
            />
            <button type="submit" disabled={!response.trim() || pending}>{pending ? 'Thinking…' : 'Answer'}</button>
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
