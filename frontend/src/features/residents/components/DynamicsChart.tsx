import { formatDate } from "@/shared/utils/format-date";

import type { DynamicsRecord } from "../schemas";

interface DynamicsChartProps {
  records: DynamicsRecord[];
}

export function DynamicsChart({ records }: DynamicsChartProps) {
  const points = records
    .filter((record) => record.dynamics_score !== null)
    .slice()
    .sort((a, b) => a.assessment_date.localeCompare(b.assessment_date));

  if (points.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Оценки динамики пока нет.
      </p>
    );
  }

  const width = 560;
  const height = 180;
  const pad = 28;
  const scores = points.map((point) => point.dynamics_score ?? 0);
  const min = Math.min(...scores, 0);
  const max = Math.max(...scores, 1);
  const range = max - min || 1;

  const coords = points.map((point, index) => {
    const x =
      pad +
      (points.length === 1
        ? (width - pad * 2) / 2
        : (index / (points.length - 1)) * (width - pad * 2));
    const y =
      height - pad - ((point.dynamics_score ?? 0) - min) / range * (height - pad * 2);
    return { x, y, point };
  });

  const polyline = coords.map(({ x, y }) => `${x},${y}`).join(" ");

  return (
    <figure>
      <svg
        role="img"
        aria-label="График оценки динамики по датам"
        viewBox={`0 0 ${width} ${height}`}
        className="w-full max-w-xl text-primary"
      >
        <line
          x1={pad}
          y1={height - pad}
          x2={width - pad}
          y2={height - pad}
          stroke="currentColor"
          className="text-border"
        />
        <line
          x1={pad}
          y1={pad}
          x2={pad}
          y2={height - pad}
          stroke="currentColor"
          className="text-border"
        />
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          points={polyline}
        />
        {coords.map(({ x, y, point }) => (
          <circle
            key={point.id}
            cx={x}
            cy={y}
            r="3.5"
            className={
              point.dynamics_status === "at_risk"
                ? "fill-risk"
                : point.dynamics_status === "needs_attention"
                  ? "fill-attention"
                  : "fill-stable"
            }
          >
            <title>
              {formatDate(point.assessment_date)}: {point.dynamics_score} (
              {point.dynamics_status_display})
            </title>
          </circle>
        ))}
      </svg>
      <figcaption className="mt-2 text-xs text-muted-foreground">
        Ось: дата оценки → dynamics_score. Цвет точки повторяет статус динамики.
      </figcaption>
    </figure>
  );
}
