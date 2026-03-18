const BASE = "";

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.detail || data?.error || `HTTP ${res.status}`);
  return data;
}

export async function getStatus() {
  return request("/api/status");
}

export async function loadModel(model_id, dtype = "auto", hf_token = null) {
  return request("/api/model/load", {
    method: "POST",
    body: JSON.stringify({ model_id, dtype, hf_token }),
  });
}

export async function unloadModel() {
  return request("/api/model/unload", { method: "POST" });
}

export async function analyze({ text, messages, mode, top_k }) {
  return request("/api/analyze", {
    method: "POST",
    body: JSON.stringify({ text, messages, mode, top_k }),
  });
}

export async function nextToken({ text, messages, mode, top_k }) {
  return request("/api/next-token", {
    method: "POST",
    body: JSON.stringify({ text, messages, mode, top_k }),
  });
}

export async function expandTree({ text, messages, mode, path, top_k, depth }) {
  return request("/api/tree", {
    method: "POST",
    body: JSON.stringify({ text, messages, mode, path, top_k, depth }),
  });
}
