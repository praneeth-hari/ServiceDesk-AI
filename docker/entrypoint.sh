#!/bin/sh
set -e

echo "Applying database migrations..."
alembic upgrade head

# Demo accounts have publicly known passwords. The image enables them for the hosted demo;
# set ALLOW_DEMO_SEED=0 on any real deployment (the production compose file does).
if [ "${ALLOW_DEMO_SEED:-0}" = "1" ]; then
    echo "Seeding demo data..."
    python -m app.scripts.seed_demo
fi

echo "Starting server on port ${PORT:-7860}..."
# Behind a reverse proxy, trust its X-Forwarded-* headers only from FORWARDED_ALLOW_IPS
# (default here: localhost; the Dockerfile sets "*" for hosted demos). The rate limiters rely on this to see the real client IP.
# Set WEB_CONCURRENCY to run several workers (use REDIS_URL so limits are shared).
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-7860}" \
    --proxy-headers --forwarded-allow-ips "${FORWARDED_ALLOW_IPS:-127.0.0.1}"
