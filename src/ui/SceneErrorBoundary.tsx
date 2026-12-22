import { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class SceneErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error): void {
    console.error('3D scene failed to render', error);
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <div className="scene-error panel" role="alert">
          <strong>Unable to render the 3D world</strong>
          <span>The simulation is still running. Reload to retry graphics.</span>
          <button type="button" onClick={() => window.location.reload()}>Reload graphics</button>
        </div>
      );
    }
    return this.props.children;
  }
}
