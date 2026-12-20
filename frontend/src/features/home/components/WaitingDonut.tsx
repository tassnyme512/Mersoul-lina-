import styles from './home.module.css';

export interface WaitingSlice {
  label: string;
  color: string;
  count: number;
}

/** Ring of the waiting mail by age, with the total in the middle and the legend beside it. */
export function WaitingDonut({ slices, total }: { slices: WaitingSlice[]; total?: number }) {
  const size = 150;
  const width = 22;
  const radius = (size - width) / 2;
  const circumference = 2 * Math.PI * radius;
  const sum = slices.reduce((all, slice) => all + slice.count, 0);
  // A small gap between the slices, only when there are several.
  const gap = slices.filter((slice) => slice.count > 0).length > 1 ? 3 : 0;

  // Each arc starts where the previous ones end.
  const shown = slices.filter((slice) => slice.count > 0);
  const arcs = shown.map((slice, index) => ({
    ...slice,
    length: (circumference * slice.count) / sum,
    offset: shown
      .slice(0, index)
      .reduce((start, previous) => start + (circumference * previous.count) / sum, 0),
  }));

  return (
    <div className={styles.donut}>
      <div className={styles.donutChart}>
        <svg
          width={size}
          height={size}
          role="img"
          aria-label={slices.map((slice) => `${slice.count} ${slice.label}`).join(', ')}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--ml-line)"
            strokeWidth={width}
          />
          {arcs.map((arc) => (
            <circle
              key={arc.label}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={arc.color}
              strokeWidth={width}
              strokeDasharray={`${Math.max(arc.length - gap, 1)} ${circumference}`}
              strokeDashoffset={-arc.offset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          ))}
        </svg>
        <span className={styles.donutTotal}>
          <b>{total ?? '…'}</b>
          <small>en attente</small>
        </span>
      </div>
      <ul className={styles.legend}>
        {slices.map((slice) => (
          <li key={slice.label}>
            <i style={{ background: slice.color }} />
            <b>{slice.count}</b>
            <span>{slice.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
