# LLM Probability Visualizer

HuggingFace 모델을 로컬에서 로드하여 **토큰별 확률 분포**를 인터랙티브하게 탐색하는 교육용 웹 애플리케이션입니다.

Chat 형식이나 Raw text를 입력하면 모델이 실제로 보는 토큰 시퀀스 위에 확률 히트맵, 엔트로피 그래프, 다음 토큰 예측 트리, 그리고 한 토큰씩 직접 골라가며 생성하는 **Interactive Rollout**까지 제공합니다.

<p align="center">
  <img src="docs/hero.png" alt="LLM Probability Visualizer" width="100%" />
</p>

## 주요 기능

<table>
<tr>
<td width="50%">

### Token Heatmap + Probability Chart
각 토큰을 확률에 따라 색상으로 표시. 클릭하면 해당 위치의 Top-K 대안을 바 차트로 확인. 아래에는 위치별 엔트로피 그래프도 함께 표시됩니다.

<img src="docs/heatmap.png" alt="Token Heatmap" width="100%" />

</td>
<td width="50%">

### Interactive Rollout
Top-K 후보 중 직접 선택하거나 Auto 모드로 끝까지 생성. 중간 토큰 클릭 → 잘라서 다시 탐색하거나 Input으로 전송.

<img src="docs/rollout.png" alt="Interactive Rollout" width="100%" />

</td>
</tr>
<tr>
<td>

### Step Player
토큰이 하나씩 추가되는 과정을 애니메이션으로 재생. 각 스텝마다 확률 분포를 실시간으로 확인할 수 있습니다.

<img src="docs/step_player.png" alt="Step Player" width="100%" />

</td>
<td>

### Chat Template 비교
Chat 모드에서 원본 메시지 vs `chat_template` 적용된 실제 토큰 시퀀스를 나란히 비교. 특수 토큰이 하이라이트됩니다.

<img src="docs/chat_template.png" alt="Chat Template Comparison" width="100%" />

</td>
</tr>
</table>

| 기능 | 설명 |
|------|------|
| **Token Heatmap** | 각 토큰을 확률에 따라 색상으로 표시. 클릭하면 해당 위치의 Top-K 대안을 바 차트로 확인 |
| **Entropy Graph** | 위치별 불확실성(엔트로피)을 area chart로 시각화 |
| **Token Tree** | 다음 토큰 예측을 depth-2 트리로 펼쳐 보여줌 (KV cache 활용) |
| **Step Player** | 토큰이 하나씩 추가되는 과정을 애니메이션으로 재생 (속도 조절 가능) |
| **Interactive Rollout** | Top-K 후보 중 직접 선택하거나 Auto 모드로 끝까지 생성. 중간 토큰 클릭 → 잘라서 다시 탐색하거나 Input으로 전송 |
| **Chat Template 비교** | Chat 모드에서 원본 메시지 vs `chat_template` 적용된 실제 토큰 시퀀스를 나란히 비교 |
| **Assistant Prefill** | 마지막 메시지가 assistant일 때 `add_generation_prompt=False` + EOS 토큰 제거로 이어쓰기 분석 지원 |

## 지원 모델

HuggingFace Hub의 모든 `AutoModelForCausalLM` 호환 모델을 지원합니다.

테스트 완료된 모델:
- `google/gemma-3-1b-it` (1B, bfloat16 — CPU에서도 가능)
- `Qwen/Qwen3.5-9B` (9B, bfloat16 — GPU 권장)

## 기술 스택

- **Backend**: Python, FastAPI, PyTorch, HuggingFace Transformers
- **Frontend**: React 18, Vite, D3.js (트리 레이아웃)
- **Design**: Acid Lime / Neon Rose / Electric Cyan 3색 다크 테마

## 빠른 시작

### 로컬 실행

```bash
# 1. 의존성 설치
pip install -r requirements.txt
cd frontend && npm install && npm run build && cd ..

# 2. (선택) HuggingFace 토큰 설정 (gated 모델용)
cp .env.example .env
# .env 파일에 HF_READ_TOKEN 입력

# 3. 서버 시작
uvicorn backend.main:app --host 0.0.0.0 --port 8000
```

브라우저에서 `http://localhost:8000` 접속 → 모델 ID 입력 → Load → 텍스트 입력 → Analyze

### 개발 모드

```bash
bash start_dev.sh
# Backend: http://localhost:8000 (auto-reload)
# Frontend: http://localhost:5173 (HMR)
```

### Docker

```bash
docker compose up --build
```

GPU 사용 시 NVIDIA Container Toolkit이 필요합니다.

## 프로젝트 구조

```
├── backend/
│   ├── main.py             # FastAPI 앱, REST API 엔드포인트
│   ├── model_manager.py    # 모델 로드/언로드, GPU 상태 관리
│   └── analyzer.py         # 토큰별 log-prob, 트리 탐색, 엔트로피 계산
├── frontend/
│   ├── src/
│   │   ├── App.jsx         # 메인 레이아웃, 상태 관리
│   │   ├── api.js          # Backend API 클라이언트
│   │   ├── utils.js        # 확률→색상 매핑, 토큰 포매팅
│   │   ├── index.css       # 디자인 시스템 (CSS 변수)
│   │   └── components/
│   │       ├── ModelLoader.jsx
│   │       ├── InputPanel.jsx
│   │       ├── TokenHeatmap.jsx
│   │       ├── ProbabilityChart.jsx
│   │       ├── EntropyGraph.jsx
│   │       ├── TokenTree.jsx
│   │       ├── StepPlayer.jsx
│   │       ├── RolloutPanel.jsx
│   │       └── ChatTemplateView.jsx
│   ├── vite.config.js
│   └── package.json
├── requirements.txt
├── Dockerfile
├── docker-compose.yml
├── start.sh                # 프로덕션 원커맨드 실행
└── start_dev.sh            # 개발 모드 (backend + frontend HMR)
```

## API 엔드포인트

| Method | Path | 설명 |
|--------|------|------|
| `GET` | `/api/status` | 모델 상태, GPU 정보 |
| `POST` | `/api/model/load` | 모델 로드 (백그라운드) |
| `POST` | `/api/model/unload` | 모델 언로드 |
| `POST` | `/api/analyze` | 전체 시퀀스 토큰별 log-prob 분석 |
| `POST` | `/api/next-token` | 다음 토큰 Top-K 예측 |
| `POST` | `/api/tree` | 다음 토큰 예측 트리 (depth 1-3) |

## 사용 팁

- **Chat 모드에서 assistant 메시지 추가**: 모델의 응답을 넣으면 해당 응답의 각 토큰이 얼마나 예측 가능했는지 분석됩니다
- **Rollout → Send to Input**: 생성된 텍스트를 assistant 메시지로 다시 Input에 넣어서 분석할 수 있습니다
- **Entropy가 높은 위치**: 모델이 불확실한 지점 — 여러 가능한 연속이 경쟁하는 흥미로운 위치입니다

## 환경 변수

| 변수 | 설명 |
|------|------|
| `HF_READ_TOKEN` 또는 `HF_TOKEN` | HuggingFace 토큰 (gated 모델 접근용) |

## 라이선스

MIT
