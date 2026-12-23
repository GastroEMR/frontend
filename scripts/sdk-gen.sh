#!/usr/bin/env bash
#
# Wrapper around `orval` that pre-checks the OpenAPI URL is reachable BEFORE
# letting Orval wipe the previously generated SDK. Without this guard,
# `clean: true` in orval.config.ts would empty `src/sdk/` and then fail the
# fetch, leaving the project with no SDK at all.
#
# Usage: npm run sdk:gen
# Env:   OPENAPI_URL — defaults to http://127.0.0.1:8000/api/schema/?format=json
#
set -euo pipefail

URL="${OPENAPI_URL:-http://127.0.0.1:8000/api/schema/?format=json}"

echo "[sdk:gen] probing OpenAPI source: $URL"

# Fail fast if the URL is unreachable or returns non-2xx.
if ! curl -sf --max-time 10 "$URL" -o /dev/null; then
  echo ""
  echo "[sdk:gen] ERROR: could not fetch $URL"
  echo "[sdk:gen] The previously generated SDK in src/sdk/ has been left untouched."
  echo ""
  echo "[sdk:gen] Common causes:"
  echo "  - the backend is not running (cd amazing-grace-backend && uv run python manage.py runserver)."
  echo "  - OPENAPI_URL points at the wrong host or port."
  echo "  - the backend is up but the /api/schema/ route is broken."
  exit 1
fi

# Quick JSON sanity-check: the schema MUST start with `{` after optional whitespace.
# (drf-spectacular serves YAML unless ?format=json — this catches a missing flag.)
#
# NOTE: do NOT pipe curl into `head`/`tr` here. The schema is large (>200KB), so
# `head -c N` closes the pipe early, curl dies with SIGPIPE (exit 23), and under
# `set -o pipefail` that aborts the whole script before orval ever runs. Instead
# capture the body once and inspect it with pipe-free bash parameter expansion.
BODY=$(curl -sf --max-time 10 "$URL")
TRIMMED="${BODY#"${BODY%%[![:space:]]*}"}"  # strip leading whitespace
FIRST_CHAR="${TRIMMED:0:1}"
if [ "$FIRST_CHAR" != "{" ]; then 
  echo ""
  echo "[sdk:gen] ERROR: $URL returned 200 but the body does not look like JSON."
  echo "[sdk:gen] First byte received: '$FIRST_CHAR'"
  echo "[sdk:gen] Hint: drf-spectacular serves YAML by default — ensure the URL ends with ?format=json."
  echo "[sdk:gen] The previously generated SDK in src/sdk/ has been left untouched."
  exit 1
fi

echo "[sdk:gen] source reachable; running orval"
exec npx --no-install orval --config ./orval.config.ts
