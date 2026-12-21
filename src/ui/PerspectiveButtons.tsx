import type { CameraMode, SimHost } from '../app/SimHost';
import { useHostVersion } from '../app/hooks';

const MODES: Array<{ id: CameraMode; label: string }> = [
  { id: 'first', label: 'First person' },
  { id: 'back', label: 'Third person back' },
  { id: 'third', label: 'Third person front' },
];

export function PerspectiveButtons({ host }: { host: SimHost }) {
  useHostVersion(host);
  const hasSelection = host.selectedId !== null;

  return (
    <div className="perspective-buttons">
      {MODES.map((mode) => (
        <button
          type="button"
          key={mode.id}
          className={host.cameraMode === mode.id ? 'active' : ''}
          aria-pressed={host.cameraMode === mode.id}
          disabled={mode.id !== 'third' && !hasSelection}
          onClick={() => host.setCameraMode(mode.id)}
        >
          {mode.label}
        </button>
      ))}
    </div>
  );
}
