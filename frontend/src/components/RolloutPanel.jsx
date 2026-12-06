import React, { useState, useRef, useCallback, useEffect } from "react";
import * as api from "../api";
import { probToColor, fmtProb, fmtToken } from "../utils";

export default function RolloutPanel({
  mode, rawText, chatMessages, topK, analysis, modelReady, onSendToInput,
}) {
  const [baseText, setBaseText] = useState("");
  const [steps, setSteps] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [entropy, setEntropy] = useState(null);
  const [loading, setLoading] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const [speed, setSpeed] = useState(300);
  const [maxTokens, setMaxTokens] = useState(64);
  const [finished, setFinished] = useState(false);
  const [branchIdx, setBranchIdx] = useState(null);  // clicked token index for branching
  const autoRef = useRef(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [steps]);

  const start = useCallback(async () => {
    setSteps([]);
    setCandidates([]);
    setFinished(false);
    setBranchIdx(null);
    setLoading(true);
    try {
      const params = mode === "chat"
        ? { messages: chatMessages, mode: "chat", top_k: topK }
        : { text: rawText, mode: "raw", top_k: topK };
      const result = await api.nextToken(params);
      setBaseText(result.formatted_text);
      setCandidates(result.candidates);
      setEntropy(result.entropy);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [mode, rawText, chatMessages, topK]);

  const fetchNext = useCallback(async (fullText) => {
    setLoading(true);
    try {
      const result = await api.nextToken({ text: fullText, mode: "raw", top_k: topK });
      setCandidates(result.candidates);
      setEntropy(result.entropy);
      return result.candidates;
    } catch (e) {
      console.error(e);
      return [];
    } finally {
      setLoading(false);
    }
  }, [topK]);

  const pickToken = useCallback(async (candidate) => {
    if (finished) return;
    const newSteps = [...steps, candidate];
    setSteps(newSteps);
    setBranchIdx(null);

    if (candidate.is_eos || newSteps.length >= maxTokens) {
      setFinished(true);
      setCandidates([]);
      setAutoPlay(false);
      autoRef.current = false;
      return;
    }

    const fullText = baseText + newSteps.map(s => s.token_str).join("");
    return await fetchNext(fullText);
  }, [steps, baseText, finished, maxTokens, fetchNext]);

  const undo = useCallback(async () => {
    if (steps.length === 0) return;
    const newSteps = steps.slice(0, -1);
    setSteps(newSteps);
    setFinished(false);
    setBranchIdx(null);
    const fullText = baseText + newSteps.map(s => s.token_str).join("");
    await fetchNext(fullText);
  }, [steps, baseText, fetchNext]);

  // Branch: click a generated token → truncate there, offer "send to input"
  const handleTokenClick = useCallback(async (idx) => {
    if (autoPlay) return;
    setBranchIdx(idx);
  }, [autoPlay]);

  const branchAndContinue = useCallback(async (idx) => {
    // Truncate steps to idx+1, refetch candidates from there
    const newSteps = steps.slice(0, idx + 1);
    setSteps(newSteps);
    setFinished(false);
    setBranchIdx(null);
    const fullText = baseText + newSteps.map(s => s.token_str).join("");
    await fetchNext(fullText);
  }, [steps, baseText, fetchNext]);

  const sendToInput = useCallback((idx) => {
    // Send generated tokens up to idx as text back to the input panel
    const generatedText = steps.slice(0, idx + 1).map(s => s.token_str).join("");
    onSendToInput(generatedText);
    setBranchIdx(null);
  }, [steps, onSendToInput]);

  useEffect(() => {
    autoRef.current = autoPlay;
  }, [autoPlay]);

  useEffect(() => {
    if (!autoPlay || loading || finished || candidates.length === 0) return;
    const timer = setTimeout(async () => {
      if (!autoRef.current) return;
      const top = candidates[0];
      if (top) await pickToken(top);
    }, speed);
    return () => clearTimeout(timer);
  }, [autoPlay, loading, finished, candidates, speed, pickToken]);

  const toggleAuto = () => {
    if (autoPlay) {
      setAutoPlay(false);
      autoRef.current = false;
    } else {
      if (!baseText) return;
      setAutoPlay(true);
    }
  };

  const reset = () => {
    setAutoPlay(false);
    autoRef.current = false;
    setBaseText("");
    setSteps([]);
    setCandidates([]);
    setFinished(false);
    setBranchIdx(null);
  };

  const maxProb = candidates.length > 0 ? Math.max(...candidates.map(c => c.prob), 0.001) : 1;

  return (
    <>
      <div className="panel-title">Interactive Rollout</div>

      {/* Controls */}
      <div className="rollout-controls">
        {!baseText ? (
          <button className="btn-primary" onClick={start} disabled={loading || !modelReady}>
            {loading ? "Preparing..." : "Start Rollout"}
          </button>
        ) : (
          <>
            <button className="rollout-btn" onClick={toggleAuto} disabled={finished || loading}>
              {autoPlay ? "⏸ Pause" : "▶ Auto"}
            </button>
            <button className="rollout-btn" onClick={undo} disabled={steps.length === 0 || autoPlay}>
              ↩ Undo
            </button>
            <button className="rollout-btn danger" onClick={reset}>
              Reset
            </button>
          </>
        )}

        <div className="rollout-settings">
          <label>
            <span>Max <span className="value-badge">{maxTokens}</span></span>
            <input type="range" min={8} max={256} value={maxTokens}
              onChange={e => setMaxTokens(Number(e.target.value))} />
          </label>
          <label>
            <span>Speed</span>
            <select value={speed} onChange={e => setSpeed(Number(e.target.value))}
              style={{ width: 70, padding: "4px 6px", fontSize: "0.72rem" }}>
              <option value={600}>Slow</option>
              <option value={300}>Normal</option>
              <option value={100}>Fast</option>
              <option value={30}>Turbo</option>
            </select>
          </label>
        </div>
      </div>

      {/* Generated sequence */}
      {baseText && (
        <div className="rollout-sequence">
          <span className="rollout-base-label">context</span>
          <span className="rollout-base">
            {baseText.length > 120 ? "..." + baseText.slice(-120) : baseText}
          </span>
          {steps.map((s, i) => (
            <span
              key={i}
              className={`rollout-token${branchIdx === i ? " branch-selected" : ""}`}
              style={{
                backgroundColor: probToColor(s.prob, 0.4),
                borderBottomColor: probToColor(s.prob, 0.9),
                animation: i === steps.length - 1 && branchIdx === null
                  ? "token-pop 0.25s ease-out" : undefined,
              }}
              title={`p=${fmtProb(s.prob)} | Click to branch from here`}
              onClick={() => handleTokenClick(i)}
            >
              {s.token_str === "\n" ? "↵\n" : s.token_str}
            </span>
          ))}
          {!finished && branchIdx === null && (
            <span className="rollout-cursor" />
          )}
          {finished && (
            <span className="rollout-eos-badge">
              {steps[steps.length - 1]?.is_eos ? "EOS" : `MAX(${maxTokens})`}
            </span>
          )}
          <span ref={scrollRef} />
        </div>
      )}

      {/* Branch action bar */}
      {branchIdx !== null && (
        <div className="branch-actions">
          <span className="branch-label">
            Token #{branchIdx + 1}: <strong>{fmtToken(steps[branchIdx]?.token_str)}</strong>
          </span>
          <button className="rollout-btn" onClick={() => branchAndContinue(branchIdx)}>
            ✂ Cut here &amp; continue
          </button>
          <button className="rollout-btn send-btn" onClick={() => sendToInput(branchIdx)}>
            ↗ Send to Input
          </button>
          <button className="rollout-btn" onClick={() => setBranchIdx(null)}>
            Cancel
          </button>
        </div>
      )}

      {/* Candidate selection */}
      {candidates.length > 0 && !finished && branchIdx === null && (
        <div className="rollout-candidates">
          <div className="rollout-candidates-header">
            <span>
              Next token — pick one
              {entropy != null && ` (H = ${entropy.toFixed(2)} bits)`}
            </span>
            <span className="rollout-step-count">{steps.length} / {maxTokens}</span>
          </div>
          {candidates.slice(0, topK).map((c, i) => {
            const w = (c.prob / maxProb) * 100;
            return (
              <button
                key={i}
                className={`rollout-candidate ${c.is_eos ? "eos" : ""}`}
                onClick={() => !autoPlay && !loading && pickToken(c)}
                disabled={autoPlay || loading}
              >
                <span className="rc-rank">#{i + 1}</span>
                <span className="rc-token">{fmtToken(c.token_str)}</span>
                <span className="rc-bar-track">
                  <span
                    className="rc-bar-fill"
                    style={{
                      width: `${w}%`,
                      background: `linear-gradient(90deg, ${probToColor(c.prob, 0.8)}, ${probToColor(c.prob, 0.3)})`,
                    }}
                  />
                </span>
                <span className="rc-prob">{fmtProb(c.prob)}</span>
              </button>
            );
          })}
        </div>
      )}

      {finished && (
        <div className="rollout-done">
          Generation complete — {steps.length} tokens
          <button className="rollout-btn send-btn" style={{ marginLeft: 12 }}
            onClick={() => sendToInput(steps.length - 1)}>
            ↗ Send all to Input
          </button>
        </div>
      )}

      <style>{`
        @keyframes token-pop {
          0% { opacity: 0; transform: scale(0.8) translateY(4px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
      `}</style>
    </>
  );
}
