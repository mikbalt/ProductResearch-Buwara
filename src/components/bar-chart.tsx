/** Horizontal bars with the count written beside each, so no value depends on colour. */
export function BarChart({ bars }: { bars: { label: string; count: number }[] }) {
  const max = Math.max(1, ...bars.map((b) => b.count));
  return (
    <ul className="chart">
      {bars.map(({ label, count }) => (
        <li key={label} title={`${label}: ${count}`}>
          <span>{label}</span>
          <span className="track">
            <span className="bar-fill" style={{ width: `${(count / max) * 100}%` }} />
          </span>
          <span>{count}</span>
        </li>
      ))}
    </ul>
  );
}
