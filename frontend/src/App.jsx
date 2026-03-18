import React, { useState, useCallback, useEffect, useRef } from "react";
import * as api from "./api";
import ModelLoader from "./components/ModelLoader";
import InputPanel from "./components/InputPanel";
import TokenHeatmap from "./components/TokenHeatmap";
import ProbabilityChart from "./components/ProbabilityChart";
import EntropyGraph from "./components/EntropyGraph";
import TokenTree from "./components/TokenTree";
import StepPlayer from "./components/StepPlayer";
import ChatTemplateView from "./components/ChatTemplateView";
import RolloutPanel from "./components/RolloutPanel";

export default function App() {
  // ── model status ──
  const [modelStatus, setModelStatus] = useState({
    loaded: false, loading: false, model_id: null,
    device: null, dtype: null, progress: "", error: null, gpu: null,
  });

  // ── input ──
  const [mode, setMode] = useState("chat");
  const [rawText, setRawText] = useState("The quick brown fox jumps over the lazy dog.");
  const [chatMessages, setChatMessages] = useState([
    { role: "system", content: "You are a helpful assistant." },
    { role: "user", content: "What is the capital of France?" },
  ]);
  const [topK, setTopK] = useState(10);

  // ── analysis result ──
  const [analysis, setAnalysis] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState(null);
  const [selectedIdx, setSelectedIdx] = useState(null);

  // ── viz tab ──
  const [activeTab, setActiveTab] = useState("heatmap");

  // ── tree data ──
  const [treeData, setTreeData] = useState(null);
  const [treeLoading, setTreeLoading] = useState(false);

  // poll model status
  const pollRef = useRef(null);
  const pollStatus = useCallback(async () => {
    try {
      const s = await api.getStatus();
      setModelStatus(s);
      if (s.loading) {
        pollRef.current = setTimeout(pollStatus, 1000);
      }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    pollStatus();
    return () => clearTimeout(pollRef.current);
  }, [pollStatus]);

  // ── handlers ──
  const handleLoadModel = useCallback(async (modelId, dtype, hfToken) => {
    setError(null);
    try {
      await api.loadModel(modelId, dtype, hfToken);
      setModelStatus(prev => ({ ...prev, loading: true, error: null, progress: "Starting..." }));
      pollRef.current = setTimeout(pollStatus, 1000);
    } catch (e) {
      setError(e.message);
    }
  }, [pollStatus]);

  const handleUnload = useCallback(async () => {
    try {
      await api.unloadModel();
      setModelStatus({
        loaded: false, loading: false, model_id: null,
        device: null, dtype: null, progress: "", error: null, gpu: modelStatus.gpu,
      });
      setAnalysis(null);
      setTreeData(null);
    } catch (e) { setError(e.message); }
  }, [modelStatus.gpu]);

  const handleAnalyze = useCallback(async () => {
    setAnalyzing(true);
    setError(null);
    setSelectedIdx(null);
    setTreeData(null);
    try {
      const params = mode === "chat"
        ? { messages: chatMessages, mode: "chat", top_k: topK }
        : { text: rawText, mode: "raw", top_k: topK };
      const result = await api.analyze(params);
      setAnalysis(result);
      setActiveTab("heatmap");
    } catch (e) {
      setError(e.message);
    } finally {
      setAnalyzing(false);
    }
  }, [mode, chatMessages, rawText, topK]);

  const handleLoadTree = useCallback(async () => {
    setTreeLoading(true);
    setError(null);
    try {
      const params = mode === "chat"
        ? { messages: chatMessages, mode: "chat", top_k: 5, depth: 2 }
        : { text: rawText, mode: "raw", top_k: 5, depth: 2 };
      const result = await api.expandTree(params);
      setTreeData(result.tree);
      setActiveTab("tree");
    } catch (e) {
      setError(e.message);
    } finally {
      setTreeLoading(false);
    }
  }, [mode, chatMessages, rawText]);

  // ── Rollout → send generated text back to input ──
  const handleSendToInput = useCallback((generatedText) => {
    if (mode === "chat") {
      // Add as assistant message
      setChatMessages(prev => [...prev, { role: "assistant", content: generatedText }]);
    } else {
      // Append to raw text
      setRawText(prev => prev + generatedText);
    }
    setActiveTab("heatmap");
  }, [mode]);

  const selectedToken = analysis?.tokens?.[selectedIdx] ?? null;

  const TABS = [
    { id: "heatmap", label: "Heatmap" },
    { id: "tree", label: "Token Tree" },
    { id: "step", label: "Step Player" },
    { id: "rollout", label: "Rollout" },
  ];

  return (
    <div className="app">
      {/* ── Header ── */}
      <header className="header">
        <div className="header-logo">P</div>
        <div>
          <h1>LLM Probability Visualizer</h1>
          <div className="header-sub">
            HuggingFace 모델의 토큰별 확률 분포를 인터랙티브하게 탐색하세요
          </div>
        </div>
      </header>

      {/* ── Model Loader ── */}
      <ModelLoader
        status={modelStatus}
        onLoad={handleLoadModel}
        onUnload={handleUnload}
      />

      {error && <div className="error-msg" style={{ marginBottom: 16 }}>{error}</div>}

      {/* ── Main Layout ── */}
      <div className="main-grid">
        {/* ── Sidebar: Input ── */}
        <div>
          <InputPanel
            mode={mode}
            onModeChange={setMode}
            rawText={rawText}
            onRawTextChange={setRawText}
            chatMessages={chatMessages}
            onChatMessagesChange={setChatMessages}
            topK={topK}
            onTopKChange={setTopK}
            onAnalyze={handleAnalyze}
            onLoadTree={handleLoadTree}
            analyzing={analyzing}
            treeLoading={treeLoading}
            modelReady={modelStatus.loaded}
          />
        </div>

        {/* ── Visualization Area ── */}
        <div className="viz-area">
          {/* Tab Bar */}
          <div className="tab-bar">
            {TABS.map(t => (
              <button
                key={t.id}
                className={`tab-btn ${activeTab === t.id ? "active" : ""}`}
                onClick={() => setActiveTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Active Visualization */}
          <div className="panel">
            {activeTab === "heatmap" && (
              analysis ? (
                <>
                  <TokenHeatmap
                    tokens={analysis.tokens}
                    selectedIdx={selectedIdx}
                    onSelect={setSelectedIdx}
                  />
                  <EntropyGraph
                    entropy={analysis.entropy}
                    selectedIdx={selectedIdx}
                    onSelect={setSelectedIdx}
                  />
                </>
              ) : (
                <div className="empty-state">
                  <div className="empty-state-icon">&#xf0e8;</div>
                  <div>모델을 로드하고 텍스트를 분석하면 토큰별 확률 히트맵이 여기에 표시됩니다</div>
                </div>
              )
            )}

            {activeTab === "tree" && (
              treeData ? (
                <TokenTree tree={treeData} />
              ) : (
                <div className="empty-state">
                  <div className="empty-state-icon">&#x1f332;</div>
                  <div>&quot;Tree 탐색&quot; 버튼을 눌러 다음 토큰 예측 트리를 생성하세요</div>
                </div>
              )
            )}

            {activeTab === "step" && (
              analysis ? (
                <StepPlayer
                  tokens={analysis.tokens}
                  entropy={analysis.entropy}
                />
              ) : (
                <div className="empty-state">
                  <div className="empty-state-icon">&#x25b6;</div>
                  <div>먼저 텍스트를 분석한 뒤 Step Player에서 토큰이 하나씩 추가되는 과정을 확인하세요</div>
                </div>
              )
            )}

            {activeTab === "rollout" && (
              <RolloutPanel
                mode={mode}
                rawText={rawText}
                chatMessages={chatMessages}
                topK={topK}
                analysis={analysis}
                modelReady={modelStatus.loaded}
                onSendToInput={handleSendToInput}
              />
            )}
          </div>

          {/* Probability Chart */}
          {selectedToken && selectedToken.top_k.length > 0 && activeTab !== "rollout" && (
            <div className="panel">
              <ProbabilityChart
                token={selectedToken}
                position={selectedIdx}
              />
            </div>
          )}

          {/* Chat Template Comparison */}
          {mode === "chat" && analysis?.template_comparison && activeTab === "heatmap" && (
            <div className="panel">
              <ChatTemplateView data={analysis.template_comparison} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
