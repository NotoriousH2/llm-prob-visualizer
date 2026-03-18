#!/usr/bin/env bash
set -e

# Load env if present
for f in .env env; do [ -f "$f" ] && export $(grep -v '^#' "$f" | xargs) && break; done

echo "==> Starting backend on :8000 ..."
uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload &
BACKEND_PID=$!

echo "==> Starting frontend dev server on :5173 ..."
cd frontend
npm install --silent
npx vite --host 0.0.0.0 &
FRONTEND_PID=$!
cd ..

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null" EXIT
echo "==> Backend: http://localhost:8000  |  Frontend: http://localhost:5173"
wait
