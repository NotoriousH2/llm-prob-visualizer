import gc
import os
import threading
from typing import Optional

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer


class ModelManager:
    """Thread-safe HuggingFace model lifecycle manager."""

    def __init__(self):
        self.model: Optional[AutoModelForCausalLM] = None
        self.tokenizer: Optional[AutoTokenizer] = None
        self.model_id: Optional[str] = None
        self.device: Optional[str] = None
        self.dtype_str: Optional[str] = None
        self.loading: bool = False
        self.load_progress: str = ""
        self.error: Optional[str] = None
        self._lock = threading.Lock()

    @property
    def is_ready(self) -> bool:
        return self.model is not None and not self.loading

    def _get_hf_token(self, user_token: Optional[str] = None) -> Optional[str]:
        return (
            user_token
            or os.environ.get("HF_TOKEN")
            or os.environ.get("HF_READ_TOKEN")
        )

    def load(self, model_id: str, dtype: str = "auto", hf_token: Optional[str] = None):
        with self._lock:
            if self.loading:
                raise RuntimeError("A model is already being loaded")
            self.loading = True
            self.error = None
            self.load_progress = "Initializing..."

        try:
            self._unload_internal()

            token = self._get_hf_token(hf_token)

            dtype_map = {
                "float16": torch.float16,
                "bfloat16": torch.bfloat16,
                "float32": torch.float32,
                "auto": "auto",
            }
            torch_dtype = dtype_map.get(dtype, "auto")

            load_kwargs = {}
            if torch.cuda.is_available():
                device_map = "auto"
            else:
                device_map = "cpu"
                if torch_dtype == "auto":
                    torch_dtype = torch.float32

            self.load_progress = f"Loading tokenizer for {model_id}..."
            tokenizer = AutoTokenizer.from_pretrained(
                model_id, trust_remote_code=True, token=token,
            )
            if tokenizer.pad_token is None:
                tokenizer.pad_token = tokenizer.eos_token

            self.load_progress = f"Loading model weights for {model_id}..."
            model = AutoModelForCausalLM.from_pretrained(
                model_id,
                torch_dtype=torch_dtype,
                device_map=device_map,
                trust_remote_code=True,
                token=token,
                **load_kwargs,
            )
            model.eval()

            self.model = model
            self.tokenizer = tokenizer
            self.model_id = model_id

            try:
                param = next(model.parameters())
                self.device = str(param.device)
                self.dtype_str = str(param.dtype)
            except StopIteration:
                self.device = "unknown"
                self.dtype_str = "unknown"

            self.load_progress = "Ready"

        except Exception as e:
            self.error = str(e)
            self.load_progress = ""
            raise
        finally:
            with self._lock:
                self.loading = False

    def _unload_internal(self):
        if self.model is not None:
            del self.model
            self.model = None
        if self.tokenizer is not None:
            del self.tokenizer
            self.tokenizer = None
        self.model_id = None
        self.device = None
        self.dtype_str = None
        self.load_progress = ""
        self.error = None
        gc.collect()
        if torch.cuda.is_available():
            torch.cuda.empty_cache()

    def unload(self):
        with self._lock:
            self._unload_internal()

    def status(self) -> dict:
        gpu_info = None
        if torch.cuda.is_available():
            try:
                gpu_info = {
                    "name": torch.cuda.get_device_name(0),
                    "memory_allocated_gb": round(torch.cuda.memory_allocated(0) / 1024**3, 2),
                    "memory_total_gb": round(torch.cuda.get_device_properties(0).total_mem / 1024**3, 2) if hasattr(torch.cuda.get_device_properties(0), 'total_mem') else round(torch.cuda.get_device_properties(0).total_memory / 1024**3, 2),
                }
            except Exception:
                pass

        return {
            "loaded": self.model is not None,
            "loading": self.loading,
            "model_id": self.model_id,
            "device": self.device,
            "dtype": self.dtype_str,
            "progress": self.load_progress,
            "error": self.error,
            "gpu": gpu_info,
        }
