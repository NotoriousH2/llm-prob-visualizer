import React from "react";

export default function InputPanel({
  mode, onModeChange,
  rawText, onRawTextChange,
  chatMessages, onChatMessagesChange,
  topK, onTopKChange,
  onAnalyze, onLoadTree,
  analyzing, treeLoading, modelReady,
}) {
  const updateMsg = (idx, field, value) => {
    const next = chatMessages.map((m, i) =>
      i === idx ? { ...m, [field]: value } : m
    );
    onChatMessagesChange(next);
  };

  const addMsg = () => {
    onChatMessagesChange([...chatMessages, { role: "user", content: "" }]);
  };

  const removeMsg = (idx) => {
    if (chatMessages.length <= 1) return;
    onChatMessagesChange(chatMessages.filter((_, i) => i !== idx));
  };

  return (
    <div className="panel input-panel">
      <div className="panel-title">Input</div>

      {/* Mode Toggle */}
      <div className="mode-toggle">
        <button
          className={mode === "chat" ? "active" : ""}
          onClick={() => onModeChange("chat")}
        >
          Chat
        </button>
        <button
          className={mode === "raw" ? "active" : ""}
          onClick={() => onModeChange("raw")}
        >
          Raw Text
        </button>
      </div>

      {/* Chat Mode */}
      {mode === "chat" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {chatMessages.map((msg, idx) => (
            <div key={idx} className="input-group">
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <select
                  value={msg.role}
                  onChange={e => updateMsg(idx, "role", e.target.value)}
                  style={{ width: 100 }}
                >
                  <option value="system">system</option>
                  <option value="user">user</option>
                  <option value="assistant">assistant</option>
                </select>
                {chatMessages.length > 1 && (
                  <button
                    className="btn-ghost btn-sm btn-danger"
                    onClick={() => removeMsg(idx)}
                    title="Remove"
                  >
                    ×
                  </button>
                )}
              </div>
              <textarea
                value={msg.content}
                onChange={e => updateMsg(idx, "content", e.target.value)}
                rows={msg.role === "system" ? 2 : 3}
                placeholder={`${msg.role} message...`}
              />
            </div>
          ))}
          <button className="btn-ghost btn-sm" onClick={addMsg}>
            + Add Message
          </button>
        </div>
      )}

      {/* Raw Mode */}
      {mode === "raw" && (
        <div className="input-group">
          <label>
            Text
            <textarea
              value={rawText}
              onChange={e => onRawTextChange(e.target.value)}
              rows={8}
              placeholder="Enter text to analyze..."
            />
          </label>
        </div>
      )}

      {/* Settings */}
      <div className="settings-row">
        <label>
          <span>
            Top-K <span className="value-badge">{topK}</span>
          </span>
          <input
            type="range"
            min={1}
            max={30}
            value={topK}
            onChange={e => onTopKChange(Number(e.target.value))}
          />
        </label>
      </div>

      {/* Actions */}
      <div style={{ display: "flex", gap: 8, flexDirection: "column" }}>
        <button
          className={`btn-primary ${analyzing ? "analyzing-overlay" : ""}`}
          onClick={onAnalyze}
          disabled={!modelReady || analyzing}
        >
          {analyzing ? "Analyzing..." : "Analyze"}
        </button>
        <button
          className="btn-ghost"
          onClick={onLoadTree}
          disabled={!modelReady || treeLoading}
        >
          {treeLoading ? "Loading Tree..." : "Tree 탐색"}
        </button>
      </div>
    </div>
  );
}
