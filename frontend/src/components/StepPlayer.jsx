import React, { useState, useRef, useCallback, useEffect } from "react";
import { probToColor, fmtProb, fmtToken, isSpecialToken } from "../utils";

export default function StepPlayer({ tokens, entropy }) {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(400); // ms per token
  const timerRef = useRef(null);

  const total = tokens?.length || 0;

  const play = useCallback(() => {
    setPlaying(true);
  }, []);

  const pause = useCallback(() => {
    setPlaying(false);
    clearTimeout(timerRef.current);
  }, []);

  const reset = useCallback(() => {
    pause();
    setStep(0);
  }, [pause]);

  const stepForward = useCallback(() => {
    setStep(s => Math.min(s + 1, total - 1));
  }, [total]);

  const stepBack = useCallback(() => {
    setStep(s => Math.max(s - 1, 0));
  }, []);

  useEffect(() => {
    if (!playing) return;
    if (step >= total - 1) {
      setPlaying(false);
      return;
    }
    timerRef.current = setTimeout(() => {
      setStep(s => s + 1);
    }, speed);
    return () => clearTimeout(timerRef.current);
  }, [playing, step, total, speed]);

  if (!tokens || tokens.length === 0) return null;

  const visible = tokens.slice(0, step + 1);
  const currentToken = tokens[step];

  // top-k for current position
  const topK = currentToken?.top_k || [];

  return (
    <>
      <div className="panel-title">Step-by-Step Player</div>

      {/* Controls */}
      <div className="step-controls">
        <button onClick={reset} title="Reset">⏮</button>
        <button onClick={stepBack} title="Step back">◀</button>
        {playing ? (
          <button onClick={pause} title="Pause">⏸</button>
        ) : (
          <button onClick={play} title="Play" style={{ color: "var(--accent)" }}>▶</button>
        )}
        <button onClick={stepForward} title="Step forward">▶</button>

        <div className="step-timeline" style={{ flex: 1 }}>
          <input
            type="range"
            min={0}
            max={total - 1}
            value={step}
            onChange={e => { pause(); setStep(Number(e.target.value)); }}
            style={{ width: "100%" }}
          />
        </div>

        <div className="step-counter">
          {step + 1} / {total}
        </div>

        <div className="speed-control">
          <span>Speed</span>
          <select
            value={speed}
            onChange={e => setSpeed(Number(e.target.value))}
            style={{ width: 70, padding: "4px 6px", fontSize: "0.72rem" }}
          >
            <option value={800}>0.5×</option>
            <option value={400}>1×</option>
            <option value={200}>2×</option>
            <option value={100}>4×</option>
            <option value={50}>8×</option>
          </select>
        </div>
      </div>

      {/* Animated Heatmap */}
      <div className="heatmap-container" style={{ minHeight: 60 }}>
        {visible.map((tok, idx) => {
          const bg = probToColor(tok.prob, 0.45);
          const isNew = idx === step;
          const special = isSpecialToken(tok.token_str);

          return (
            <span
              key={idx}
              className={`heatmap-token${special ? " special" : ""}`}
              style={{
                backgroundColor: bg,
                borderBottomColor: probToColor(tok.prob, 0.8),
                ...(isNew ? {
                  animation: "token-appear 0.35s ease-out",
                  outline: "2px solid var(--accent)",
                  outlineOffset: "1px",
                  borderRadius: 4,
                } : {}),
              }}
            >
              {tok.token_str === "\n" ? "↵\n" : tok.token_str}
            </span>
          );
        })}
        <span
          style={{
            display: "inline-block",
            width: 2,
            height: "1.2em",
            background: "var(--accent)",
            verticalAlign: "middle",
            animation: "blink 1s step-end infinite",
            marginLeft: 1,
          }}
        />
      </div>

      {/* Current token info + mini chart */}
      {topK.length > 0 && (
        <div style={{ marginTop: 12, maxHeight: 180, overflow: "auto" }}>
          <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginBottom: 8 }}>
            Position {step}: predicted next token →{" "}
            <span style={{ color: "var(--accent-bright)", fontFamily: "var(--font-mono)" }}>
              {fmtToken(currentToken.token_str)}
            </span>
            {currentToken.prob !== null && ` (p = ${fmtProb(currentToken.prob)})`}
          </div>
          {topK.slice(0, 6).map((alt, i) => {
            const widthPct = (alt.prob / Math.max(topK[0].prob, 0.001)) * 100;
            return (
              <div key={i} className="prob-bar-row" style={{ gridTemplateColumns: "80px 1fr 50px" }}>
                <div className={`prob-bar-token ${alt.is_actual ? "is-actual" : ""}`}
                  style={{ fontSize: "0.75rem" }}>
                  {fmtToken(alt.token_str)}
                </div>
                <div className="prob-bar-track" style={{ height: 14 }}>
                  <div
                    className="prob-bar-fill"
                    style={{
                      width: `${widthPct}%`,
                      background: probToColor(alt.prob, 0.7),
                      transition: "width 0.4s ease",
                    }}
                  />
                </div>
                <div className="prob-bar-value" style={{ fontSize: "0.7rem" }}>
                  {fmtProb(alt.prob)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <style>{`
        @keyframes token-appear {
          0% { opacity: 0; transform: translateY(6px) scale(0.9); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0; }
        }
      `}</style>
    </>
  );
}
