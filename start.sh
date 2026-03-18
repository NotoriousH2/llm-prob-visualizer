#!/usr/bin/env bash
set -e

# Load env if present
for f in .env env; do [ -f "$f" ] && export $(grep -v '^#' "$f" | xargs) && break; done

echo "==> Installing Python dependencies..."
pip install -q -r requirements.txt

echo "==> Building frontend..."
cd frontend
npm install --silent
npm run build
cd ..

echo "==> Starting server on http://0.0.0.0:8000"
uvicorn backend.main:app --host 0.0.0.0 --port 8000
