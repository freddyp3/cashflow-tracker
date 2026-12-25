#!/usr/bin/env bash
# Start the app on mock data, in a separate compose project ("cashflow-mock")
# with its own database volume. --fresh wipes that database and reseeds it.
set -euo pipefail
cd "$(dirname "$0")/.."

COMPOSE="docker compose -p cashflow-mock -f docker-compose.yml -f docker-compose.mock.yml"

if [ "${1:-}" = "--fresh" ]; then
    $COMPOSE down -v
fi

if ! $COMPOSE up -d --build --wait; then
    echo "mock stack failed to start. If a port is taken, stop the normal stack first: docker compose down" >&2
    exit 1
fi

echo "Mock data is up at http://localhost:${UI_PORT:-3000}"
