interface RadarArea {
  label: string;
  score: number;
}

interface Props {
  areas: RadarArea[];
  className?: string;
  labelledBy?: string;
}

const TARGET = 75;

/** Compact syllabus radar: lettered axes, score polygon and a 75% target ring. */
export function CompactMasteryRadar({ areas, className, labelledBy }: Props) {
  const count = areas.length;
  if (count < 3) return null;

  const size = 220;
  const cx = 110;
  const cy = 112;
  const radius = 78;
  const labelRadius = 98;

  const point = (index: number, value: number) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
    const r = (Math.max(0, Math.min(100, value)) / 100) * radius;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)] as const;
  };

  const ring = (value: number) =>
    areas.map((_, index) => point(index, value).join(",")).join(" ");

  const scorePoints = areas.map((area, index) => point(index, area.score));
  const summary = areas.map((area) => `${area.label} ${Math.round(area.score)}%`).join(", ");

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-labelledby={labelledBy}
      aria-label={labelledBy ? undefined : `Syllabus mastery radar: ${summary}, compared with a 75% target`}
      className={className}
    >
      {[25, 50, 75, 100].map((value) => (
        <polygon
          key={value}
          points={ring(value)}
          fill="none"
          stroke="hsl(var(--border))"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
      ))}
      {areas.map((_, index) => {
        const [x, y] = point(index, 100);
        return <line key={index} x1={cx} y1={cy} x2={x} y2={y} stroke="hsl(var(--border))" strokeWidth="1" />;
      })}
      <polygon
        points={ring(TARGET)}
        fill="none"
        stroke="hsl(var(--muted-foreground))"
        strokeOpacity="0.8"
        strokeWidth="1.5"
        strokeDasharray="4 4"
      />
      <polygon
        points={scorePoints.map(([x, y]) => `${x},${y}`).join(" ")}
        fill="hsl(var(--primary))"
        fillOpacity="0.25"
        stroke="hsl(var(--primary))"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {scorePoints.map(([x, y], index) => (
        <circle key={index} cx={x} cy={y} r="3.2" fill="hsl(var(--primary))" />
      ))}
      {areas.map((area, index) => {
        const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
        const x = cx + labelRadius * Math.cos(angle);
        const y = cy + labelRadius * Math.sin(angle);
        return (
          <text
            key={area.label + index}
            x={x}
            y={y}
            textAnchor="middle"
            dominantBaseline="central"
            fill="hsl(var(--foreground))"
            fontSize="13"
            fontWeight="600"
          >
            {area.label}
          </text>
        );
      })}
    </svg>
  );
}
