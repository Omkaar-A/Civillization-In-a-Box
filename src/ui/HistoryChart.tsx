import type { HistoryPoint } from '../simulation/types';

type DataKey = 'population' | 'satisfaction' | 'environment' | 'research' | 'food';

export function HistoryChart({
  points,
  dataKey,
  label,
  color,
}: {
  points: HistoryPoint[];
  dataKey: DataKey;
  label: string;
  color: string;
}) {
  const values = points.map((point) => point[dataKey]);
  let min = Infinity;
  let max = -Infinity;
  for (const value of values) {
    if (value < min) min = value;
    if (value > max) max = value;
  }
  const latest = values.length === 0 ? 0 : values[values.length - 1];
  const range = max - min || 1;
  const coordinates = values
    .map((value, index) => {
      const x = values.length === 1 ? 140 : (index / (values.length - 1)) * 280;
      const y = 75 - ((value - min) / range) * 65;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <div className="history-chart">
      <div className="chart-label">
        <span>{label}</span>
        <strong>{Math.round(latest * 10) / 10}</strong>
      </div>
      {values.length < 2 ? (
        <span className="chart-empty">Collecting history…</span>
      ) : (
        <svg viewBox="0 0 280 80" role="img" aria-label={`${label} history graph`}>
          <polyline points={coordinates} fill="none" stroke={color} strokeWidth="2" />
        </svg>
      )}
    </div>
  );
}
