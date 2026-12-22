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
  const samples = values.map((value, index) => ({
    value,
    point: points[index],
    x: values.length === 1 ? 140 : (index / (values.length - 1)) * 280,
    y: 65 - ((value - min) / range) * 55,
  }));
  const coordinates = samples.map((sample) => `${sample.x},${sample.y}`).join(' ');

  return (
    <div className="history-chart">
      <div className="chart-label">
        <span>{label}</span>
        <strong>{Math.round(latest * 10) / 10}</strong>
      </div>
      {values.length < 2 ? (
        <span className="chart-empty">Collecting history…</span>
      ) : (
        <svg viewBox="0 0 280 88" role="img" aria-label={`${label} history graph`}>
          <polyline points={coordinates} fill="none" stroke={color} strokeWidth="2" />
          {samples.map((sample) => (
            <circle key={sample.point.tick} cx={sample.x} cy={sample.y} r="2.5" fill={color}>
              <title>{`Day ${sample.point.day}: ${label} ${Math.round(sample.value * 10) / 10}`}</title>
            </circle>
          ))}
          <text x="0" y="84" fill="#9fb7c9" fontSize="9">{Math.round(min * 10) / 10}</text>
          <text x="280" y="84" textAnchor="end" fill="#9fb7c9" fontSize="9">{Math.round(max * 10) / 10}</text>
        </svg>
      )}
    </div>
  );
}
