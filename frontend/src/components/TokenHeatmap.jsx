import React, { useState, useRef, useCallback } from "react";
import { probToColor, fmtProb, fmtToken, isSpecialToken } from "../utils";

export default function TokenHeatmap({ tokens, selectedIdx, onSelect }) {
  const [tooltip, setTooltip] = useState(null);
  const containerRef = useRef(null);

  const handleMouseEnter = useCallback((e, tok) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setTooltip({
      x: rect.left + rect.width / 2,
      y: rect.top - 8,
      token: tok,
    });
  }, []);

  const handleMouseLeave = useCallback(() => {
    setTooltip(null);
  }, []);

  if (!tokens || tokens.length === 0) return null;

  return (
    <>
      <div className="panel-title">Token Probability Heatmap</div>
      <div className="heatmap-container" ref={containerRef}>
        {tokens.map((tok, idx) => {
          const bg = probToColor(tok.prob, 0.45);
          const borderColor = probToColor(tok.prob, 0.8);
          const special = isSpecialToken(tok.token_str);

          return (
            <span
              key={idx}
              className={
                `heatmap-token${selectedIdx === idx ? " selected" : ""}${special ? " special" : ""}`
              }
              style={{
                backgroundColor: bg,
                borderBottomColor: borderColor,
              }}
              onClick={() => onSelect(idx)}
              onMouseEnter={e => handleMouseEnter(e, tok)}
              onMouseLeave={handleMouseLeave}
            >
              {tok.token_str === "\n" ? "↵\n" : tok.token_str}
            </span>
          );
        })}
      </div>

      {/* Tooltip */}
      {tooltip && (
        <div
          className="tooltip"
          style={{
            left: tooltip.x,
            top: tooltip.y,
            transform: "translate(-50%, -100%)",
          }}
        >
          <div className="tooltip-header">{fmtToken(tooltip.token.token_str)}</div>
          <div className="tooltip-row">
            <span>Position</span>
            <span className="val">{tooltip.token.position}</span>
          </div>
          <div className="tooltip-row">
            <span>Probability</span>
            <span className="val">{fmtProb(tooltip.token.prob)}</span>
          </div>
          <div className="tooltip-row">
            <span>Log prob</span>
            <span className="val">
              {tooltip.token.logprob !== null
                ? tooltip.token.logprob.toFixed(4)
                : "—"}
            </span>
          </div>
          <div className="tooltip-row">
            <span>Token ID</span>
            <span className="val">{tooltip.token.token_id}</span>
          </div>
        </div>
      )}
    </>
  );
}
