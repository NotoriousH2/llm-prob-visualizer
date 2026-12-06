import os
import asyncio
import threading
import traceback
from pathlib import Path
from typing import Optional, List

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from .model_manager import ModelManager
from .analyzer import Analyzer

# ── env ────────────────────────────────────────────────────────────────
_root = Path(__file__).resolve().parent.parent
for name in (".env", "env"):
    p = _root / name
    if p.exists():
        load_dotenv(p)
        break

# ── singletons ─────────────────────────────────────────────────────────
manager = ModelManager()
analyzer = Analyzer(manager)

# ── app ────────────────────────────────────────────────────────────────
app = FastAPI(title="LLM Token Probability Visualizer")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── schemas ────────────────────────────────────────────────────────────

class LoadModelRequest(BaseModel):
    model_id: str
    dtype: str = "auto"
    hf_token: Optional[str] = None

class ChatMessage(BaseModel):
    role: str
    content: str

class AnalyzeRequest(BaseModel):
    text: Optional[str] = None
    messages: Optional[List[ChatMessage]] = None
    mode: str = "raw"
    top_k: int = Field(default=10, ge=1, le=50)

class NextTokenRequest(BaseModel):
    text: Optional[str] = None
    messages: Optional[List[ChatMessage]] = None
    mode: str = "raw"
    top_k: int = Field(default=20, ge=1, le=50)

class TreeRequest(BaseModel):
    text: Optional[str] = None
    messages: Optional[List[ChatMessage]] = None
    mode: str = "raw"
    path: Optional[List[int]] = None
    top_k: int = Field(default=5, ge=1, le=10)
    depth: int = Field(default=2, ge=1, le=3)


# ── API routes ─────────────────────────────────────────────────────────

@app.get("/api/status")
async def model_status():
    return manager.status()


@app.post("/api/model/load")
async def load_model(req: LoadModelRequest):
    if manager.loading:
        raise HTTPException(400, "A model is already loading")

    def _load():
        try:
            manager.load(req.model_id, req.dtype, req.hf_token)
        except Exception as e:
            traceback.print_exc()

    t = threading.Thread(target=_load, daemon=True)
    t.start()
    return {"status": "loading", "model_id": req.model_id}


@app.post("/api/model/unload")
async def unload_model():
    manager.unload()
    return {"status": "unloaded"}


def _msgs(messages: Optional[List[ChatMessage]]):
    if not messages:
        return None
    return [{"role": m.role, "content": m.content} for m in messages]


@app.post("/api/analyze")
async def analyze(req: AnalyzeRequest):
    if not manager.is_ready:
        raise HTTPException(400, "No model loaded")
    try:
        return await asyncio.get_event_loop().run_in_executor(
            None,
            lambda: analyzer.analyze(
                text=req.text, messages=_msgs(req.messages),
                mode=req.mode, top_k=req.top_k,
            ),
        )
    except ValueError as e:
        raise HTTPException(422, str(e))
    except Exception as e:
        raise HTTPException(500, str(e))


@app.post("/api/next-token")
async def next_token(req: NextTokenRequest):
    if not manager.is_ready:
        raise HTTPException(400, "No model loaded")
    try:
        return await asyncio.get_event_loop().run_in_executor(
            None,
            lambda: analyzer.next_token(
                text=req.text, messages=_msgs(req.messages),
                mode=req.mode, top_k=req.top_k,
            ),
        )
    except Exception as e:
        raise HTTPException(500, str(e))


@app.post("/api/tree")
async def tree_expand(req: TreeRequest):
    if not manager.is_ready:
        raise HTTPException(400, "No model loaded")
    try:
        return await asyncio.get_event_loop().run_in_executor(
            None,
            lambda: analyzer.expand_tree(
                text=req.text, messages=_msgs(req.messages),
                mode=req.mode, path=req.path,
                top_k=req.top_k, depth=req.depth,
            ),
        )
    except Exception as e:
        raise HTTPException(500, str(e))


# ── Static file serving (production build) ─────────────────────────────
_dist = _root / "frontend" / "dist"
if _dist.exists():
    app.mount("/assets", StaticFiles(directory=str(_dist / "assets")), name="static")

    @app.get("/{path:path}")
    async def serve_spa(path: str):
        # 요청 경로를 풀어서 dist 안에 있을 때만 파일로 준다. `..`·절대 경로로 dist 밖 파일을 읽지 못하게 한다.
        fp = (_dist / path).resolve()
        if fp.is_file() and _dist.resolve() in fp.parents:
            return FileResponse(str(fp))
        return FileResponse(str(_dist / "index.html"))
