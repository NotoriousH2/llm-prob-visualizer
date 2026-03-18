import React, { useState } from "react";

export default function ModelLoader({ status, onLoad, onUnload }) {
  const [modelId, setModelId] = useState("google/gemma-3-1b-it");
  const [dtype, setDtype] = useState("auto");

  const handleLoad = () => {
    if (!modelId.trim()) return;
    onLoad(modelId.trim(), dtype);
  };

  const dotClass = status.loaded
    ? "ready"
    : status.loading
      ? "loading"
      : status.error
        ? "error"
        : "idle";

  const statusLabel = status.loaded
    ? status.model_id
    : status.loading
      ? status.progress || "Loading..."
      : status.error
        ? `Error: ${status.error}`
        : "No model loaded";

  return (
    <div className="panel" style={{ marginBottom: 18 }}>
      <div className="panel-title">Model</div>
      <div className="model-loader">
        <input
          type="text"
          value={modelId}
          onChange={e => setModelId(e.target.value)}
          placeholder="HuggingFace model ID (e.g. google/gemma-3-1b-it)"
          onKeyDown={e => e.key === "Enter" && handleLoad()}
          style={{ fontFamily: "var(--font-mono)" }}
        />
        <select
          value={dtype}
          onChange={e => setDtype(e.target.value)}
          style={{ width: 110, flex: "none" }}
        >
          <option value="auto">auto</option>
          <option value="float16">float16</option>
          <option value="bfloat16">bfloat16</option>
          <option value="float32">float32</option>
        </select>
        {!status.loaded && !status.loading && (
          <button className="btn-primary" onClick={handleLoad}>
            Load
          </button>
        )}
        {status.loading && (
          <button className="btn-ghost" disabled>
            <span className="spinner" style={{ display: "inline-block" }} />
          </button>
        )}
        {status.loaded && (
          <button className="btn-ghost btn-danger" onClick={onUnload}>
            Unload
          </button>
        )}
      </div>
      <div className="model-status">
        <span className={`status-dot ${dotClass}`} />
        <span>{statusLabel}</span>
        {status.loaded && status.device && (
          <span className="gpu-info">
            [{status.device} · {status.dtype}]
          </span>
        )}
        {status.gpu && (
          <span className="gpu-info">
            GPU: {status.gpu.name} ({status.gpu.memory_allocated_gb}/{status.gpu.memory_total_gb} GB)
          </span>
        )}
      </div>
    </div>
  );
}
