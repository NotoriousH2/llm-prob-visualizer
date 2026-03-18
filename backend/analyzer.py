import torch
import torch.nn.functional as F
from typing import Optional, List


class Analyzer:
    """Computes token-level log-probabilities and builds exploration trees."""

    def __init__(self, model_manager):
        self.mm = model_manager

    # ------------------------------------------------------------------ utils

    def _device(self):
        try:
            return next(self.mm.model.parameters()).device
        except StopIteration:
            return torch.device("cpu")

    def _prepare_input(self, text: Optional[str], messages: Optional[list], mode: str):
        tokenizer = self.mm.tokenizer
        if mode == "chat" and messages:
            last_role = messages[-1].get("role", "user") if messages else "user"
            add_gen = last_role != "assistant"
            try:
                formatted = tokenizer.apply_chat_template(
                    messages, tokenize=False, add_generation_prompt=add_gen,
                )
            except Exception:
                parts = []
                for m in messages:
                    parts.append(f"<|{m['role']}|>\n{m['content']}")
                if add_gen:
                    parts.append("<|assistant|>")
                formatted = "\n".join(parts)

            # When last message is assistant, strip trailing EOS / turn-end
            # tokens so we get predictions for "what comes next" in the response,
            # not predictions after a closed turn.
            if not add_gen:
                formatted = self._strip_trailing_eos(formatted)

            raw_display = "\n".join(f"[{m['role']}] {m['content']}" for m in messages)
            return formatted, raw_display
        return text or "", None

    def _strip_trailing_eos(self, text: str) -> str:
        """Remove trailing EOS / end-of-turn markers that chat_template appends
        after the last assistant message so the model sees an open-ended turn."""
        tokenizer = self.mm.tokenizer
        # Collect known end markers from the tokenizer
        markers = set()
        if tokenizer.eos_token:
            markers.add(tokenizer.eos_token)
        # Common end-of-turn patterns across model families
        for pat in [
            "<end_of_turn>", "<|im_end|>", "</s>", "<|eot_id|>",
            "<|end|>", "<|endoftext|>",
        ]:
            markers.add(pat)
        # Also check any special tokens that look like end markers
        for tok in getattr(tokenizer, "additional_special_tokens", []):
            if "end" in tok.lower():
                markers.add(tok)

        changed = True
        while changed:
            changed = False
            stripped = text.rstrip()
            for m in markers:
                if stripped.endswith(m):
                    stripped = stripped[: -len(m)]
                    changed = True
            if changed:
                text = stripped
        return text

    def _decode_token(self, tid: int) -> str:
        try:
            return self.mm.tokenizer.decode([tid])
        except Exception:
            return f"<id:{tid}>"

    # -------------------------------------------------------- full analysis

    def analyze(
        self,
        text: Optional[str] = None,
        messages: Optional[list] = None,
        mode: str = "raw",
        top_k: int = 10,
    ) -> dict:
        if not self.mm.is_ready:
            raise RuntimeError("Model not loaded")

        model = self.mm.model
        tokenizer = self.mm.tokenizer
        formatted, raw_display = self._prepare_input(text, messages, mode)
        if not formatted.strip():
            raise ValueError("Input text is empty")

        input_ids = tokenizer.encode(formatted, return_tensors="pt")
        input_ids = input_ids.to(self._device())
        seq_len = input_ids.shape[1]
        if seq_len > 8192:
            raise ValueError(f"Input too long: {seq_len} tokens (max 8192)")

        with torch.inference_mode():
            logits = model(input_ids).logits[0]          # (seq_len, V)

        log_probs = F.log_softmax(logits, dim=-1)
        probs = log_probs.exp()
        tokens = input_ids[0].tolist()
        token_strs = [self._decode_token(t) for t in tokens]

        result_tokens = []
        entropies = []

        # first token – no prior prediction
        result_tokens.append({
            "position": 0,
            "token_id": tokens[0],
            "token_str": token_strs[0],
            "logprob": None,
            "prob": None,
            "top_k": [],
        })
        entropies.append(None)

        for i in range(seq_len - 1):
            actual_id = tokens[i + 1]
            lp = log_probs[i, actual_id].item()
            p = probs[i, actual_id].item()

            k = min(top_k, probs.shape[-1])
            top_vals, top_ids = torch.topk(probs[i], k)

            alternatives = []
            for j in range(k):
                tid = top_ids[j].item()
                alternatives.append({
                    "token_id": tid,
                    "token_str": self._decode_token(tid),
                    "logprob": log_probs[i, tid].item(),
                    "prob": top_vals[j].item(),
                    "is_actual": tid == actual_id,
                })

            valid = probs[i][probs[i] > 0]
            entropy = -torch.sum(valid * torch.log2(valid)).item()

            result_tokens.append({
                "position": i + 1,
                "token_id": actual_id,
                "token_str": token_strs[i + 1],
                "logprob": lp,
                "prob": p,
                "top_k": alternatives,
            })
            entropies.append(entropy)

        response = {
            "tokens": result_tokens,
            "entropy": entropies,
            "total_tokens": seq_len,
            "formatted_text": formatted,
        }

        if mode == "chat" and messages and raw_display:
            response["template_comparison"] = {
                "raw": raw_display,
                "formatted": formatted,
                "tokens": token_strs,
            }

        return response

    # -------------------------------------------------- next-token candidates

    def next_token(
        self,
        text: Optional[str] = None,
        messages: Optional[list] = None,
        mode: str = "raw",
        top_k: int = 20,
    ) -> dict:
        if not self.mm.is_ready:
            raise RuntimeError("Model not loaded")

        model = self.mm.model
        tokenizer = self.mm.tokenizer
        formatted, _ = self._prepare_input(text, messages, mode)

        input_ids = tokenizer.encode(formatted, return_tensors="pt").to(self._device())

        with torch.inference_mode():
            logits = model(input_ids).logits[0, -1]

        log_probs = F.log_softmax(logits, dim=-1)
        probs = log_probs.exp()

        k = min(top_k, probs.shape[-1])
        top_vals, top_ids = torch.topk(probs, k)

        eos_id = tokenizer.eos_token_id
        candidates = []
        for i in range(k):
            tid = top_ids[i].item()
            candidates.append({
                "token_id": tid,
                "token_str": self._decode_token(tid),
                "logprob": log_probs[tid].item(),
                "prob": top_vals[i].item(),
                "is_eos": tid == eos_id,
            })

        valid = probs[probs > 0]
        entropy = -torch.sum(valid * torch.log2(valid)).item()
        return {
            "candidates": candidates,
            "entropy": entropy,
            "formatted_text": formatted,
        }

    # ---------------------------------------------------- tree expansion

    def expand_tree(
        self,
        text: Optional[str] = None,
        messages: Optional[list] = None,
        mode: str = "raw",
        path: Optional[List[int]] = None,
        top_k: int = 5,
        depth: int = 2,
    ) -> dict:
        if not self.mm.is_ready:
            raise RuntimeError("Model not loaded")

        model = self.mm.model
        tokenizer = self.mm.tokenizer
        formatted, _ = self._prepare_input(text, messages, mode)

        input_ids = tokenizer.encode(formatted, return_tensors="pt").to(self._device())
        if path:
            path_t = torch.tensor([path], device=self._device())
            input_ids = torch.cat([input_ids, path_t], dim=-1)

        with torch.inference_mode():
            out = model(input_ids, use_cache=True)
            past_kv = out.past_key_values
            logits = out.logits[0, -1]

        lp = F.log_softmax(logits, dim=-1)
        pr = lp.exp()
        k = min(top_k, pr.shape[-1])
        top_vals, top_ids = torch.topk(pr, k)

        tree = []
        for i in range(k):
            tid = top_ids[i].item()
            node = {
                "token_id": tid,
                "token_str": self._decode_token(tid),
                "logprob": lp[tid].item(),
                "prob": top_vals[i].item(),
                "children": [],
            }

            if depth > 1:
                nxt = torch.tensor([[tid]], device=self._device())
                with torch.inference_mode():
                    nxt_out = model(nxt, past_key_values=past_kv, use_cache=False)
                    nxt_logits = nxt_out.logits[0, -1]

                nxt_lp = F.log_softmax(nxt_logits, dim=-1)
                nxt_pr = nxt_lp.exp()
                nk = min(top_k, nxt_pr.shape[-1])
                nxt_vals, nxt_ids = torch.topk(nxt_pr, nk)

                for j in range(nk):
                    c_tid = nxt_ids[j].item()
                    node["children"].append({
                        "token_id": c_tid,
                        "token_str": self._decode_token(c_tid),
                        "logprob": nxt_lp[c_tid].item(),
                        "prob": nxt_vals[j].item(),
                        "children": [],
                    })

            tree.append(node)

        return {"tree": tree}
