import React from "react";
import { probToColor, fmtProb, fmtToken } from "../utils";

export default function ProbabilityChart({ token, position }) {
  if (!token || !token.top_k || token.top_k.length === 0) return null;

  const maxProb = Math.max(...token.top_k.map(c => c.prob), 0.001);

  return (
    <div className="prob-chart">
      <div className="prob-chart-title">
        Position <strong>{position}</strong> — actual token:{" "}
        <span style={{ fontFamily: "var(--font-mono)", color: "var(--accent-bright)" }}>
          {fmtToken(token.token_str)}
        </span>
        {token.prob !== null && (
          <span style={{ marginLeft: 8, color: "var(--text-muted)" }}>
            (p = {fmtProb(token.prob)})
          </span>
        )}
      </div>

      {token.top_k.map((alt, idx) => {
        const widthPct = (alt.prob / maxProb) * 100;
        const color = probToColor(alt.prob, 0.85);

        return (
          <div className="prob-bar-row" key={idx}>
            <div className={`prob-bar-token ${alt.is_actual ? "is-actual" : ""}`}>
              {fmtToken(alt.token_str)}
            </div>
            <div className="prob-bar-track">
              <div
                className="prob-bar-fill"
                style={{
                  width: `${widthPct}%`,
                  background: `linear-gradient(90deg, ${color}, ${probToColor(alt.prob, 0.4)})`,
                }}
              />
            </div>
            <div className="prob-bar-value">{fmtProb(alt.prob)}</div>
          </div>
        );
      })}
    </div>
  );
}
