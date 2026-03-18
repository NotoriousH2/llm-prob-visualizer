import React, { useMemo } from "react";

export default function EntropyGraph({ entropy, selectedIdx, onSelect }) {
  const data = useMemo(() => {
    if (!entropy || entropy.length === 0) return null;
    const vals = entropy.map(e => (e === null || e === undefined ? 0 : e));
    const max = Math.max(...vals, 1);
    return { vals, max };
  }, [entropy]);

  if (!data) return null;

  const W = Math.max(data.vals.length * 14, 300);
  const H = 48;
  const pad = 2;

  const points = data.vals.map((v, i) => {
    const x = pad + (i / Math.max(data.vals.length - 1, 1)) * (W - pad * 2);
    const y = H - pad - (v / data.max) * (H - pad * 2);
    return { x, y, v, i };
  });

  const areaPath =
    `M ${points[0].x} ${H - pad} ` +
    points.map(p => `L ${p.x} ${p.y}`).join(" ") +
    ` L ${points[points.length - 1].x} ${H - pad} Z`;

  const linePath = points.map((p, i) =>
    `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`
  ).join(" ");

  return (
    <div className="entropy-graph">
      <div className="entropy-label">Entropy (uncertainty per position)</div>
      <svg
        className="entropy-svg"
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        style={{ width: "100%", height: 48 }}
      >
        <defs>
          <linearGradient id="entropy-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FF3C78" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#FF3C78" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        <path d={areaPath} fill="url(#entropy-grad)" />
        <path d={linePath} fill="none" stroke="#FF3C78" strokeWidth="1.5" strokeOpacity="0.6" />

        {/* hover targets */}
        {points.map(p => (
          <rect
            key={p.i}
            x={p.x - 5}
            y={0}
            width={10}
            height={H}
            fill="transparent"
            style={{ cursor: "pointer" }}
            onClick={() => onSelect(p.i)}
          />
        ))}

        {/* selected marker */}
        {selectedIdx !== null && selectedIdx < points.length && (
          <circle
            cx={points[selectedIdx].x}
            cy={points[selectedIdx].y}
            r={3.5}
            fill="#FF3C78"
            stroke="var(--bg-base)"
            strokeWidth={1.5}
          />
        )}
      </svg>
    </div>
  );
}
