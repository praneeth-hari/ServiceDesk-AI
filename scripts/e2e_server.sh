#!/bin/sh
# Starts the app against a throwaway SQLite database with demo data, for the browser tests.
# Run from the repository root after building the web app (web/dist).
set -e

PYTHON="${PYTHON:-python}"
PORT="${E2E_PORT:-8765}"

export DATABASE_URL="sqlite:///./e2e.db"
export APP_ENV="development"
export DEMO_MODE="true"
export ALLOW_DEMO_SEED="1"
export WEB_DIST_DIR="web/dist"

# Override anything a local .env might set, so the tests never reach real services
export SECRET_KEY="e2e-only-secret-key-not-used-anywhere-else"
export REDIS_URL=""
export SENTRY_DSN=""
export METRICS_ENABLED="false"
export AI_ASSIST_MODE="off"
export AI_TRIAGE_MODE="knn"
export AI_EMBEDDER="hashing"
export LOGIN_RATE_LIMIT_MAX_ATTEMPTS="5"
# Every test types as the same demo users, so the per-user triage limit would trip
export TRIAGE_RATE_LIMIT_MAX_REQUESTS="0"

rm -f e2e.db
"$PYTHON" -m alembic upgrade head
"$PYTHON" -m app.scripts.seed_demo --yes
exec "$PYTHON" -m uvicorn app.main:app --host 127.0.0.1 --port "$PORT"
