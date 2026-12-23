#!/usr/bin/env bash
#
# Posts a deployment status message to a Google Chat Space via an incoming
# webhook (Space → Apps & integrations → Webhooks). Used by deploy.yml.
#
# Usage: notify-google-chat.sh <started|success|failure|cancelled>
# Env:   GOOGLE_CHAT_WEBHOOK_URL  webhook URL (skips silently when unset)
#        DEPLOY_ENV               dev | qa | stage | prod
#        DEPLOY_URL               deployed site URL (optional, result messages)
#        plus the standard GITHUB_* variables set by Actions.
set -euo pipefail

status="${1:?status argument required}"

if [ -z "${GOOGLE_CHAT_WEBHOOK_URL:-}" ]; then
  # ::warning:: surfaces this in the run summary, not just the step log.
  echo "::warning title=Google Chat notification skipped::GOOGLE_CHAT_WEBHOOK_URL secret is empty — add it under Settings → Secrets and variables → Actions → Secrets (repository secret)"
  exit 0
fi

case "$GOOGLE_CHAT_WEBHOOK_URL" in
  https://chat.googleapis.com/v1/spaces/*) ;;
  *) echo "::warning title=Google Chat notification skipped::GOOGLE_CHAT_WEBHOOK_URL does not look like a Google Chat webhook (expected https://chat.googleapis.com/v1/spaces/...)"; exit 0 ;;
esac

actor_url="${GITHUB_SERVER_URL}/${GITHUB_ACTOR}"
actor="<${actor_url}|${GITHUB_ACTOR}>"

case "$status" in
  started)   icon="🚀"; headline="Deployment in progress"; who="Started by ${actor}" ;;
  success)   icon="✅"; headline="Deployment passed";      who="Started by ${actor}" ;;
  failure)   icon="❌"; headline="Deployment FAILED";      who="⚠️ ${actor} — you started this deployment, please check the run" ;;
  cancelled) icon="⚠️"; headline="Deployment cancelled";   who="Started by ${actor}" ;;
  *) echo "unknown status: $status"; exit 1 ;;
esac

run_url="${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}"
commit_url="${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/commit/${GITHUB_SHA}"
short_sha="${GITHUB_SHA:0:7}"

text="${icon} *${headline}* — *${DEPLOY_ENV}* (provider portal)
${who}
Branch: \`${GITHUB_REF_NAME}\` · Commit: <${commit_url}|${short_sha}>
<${run_url}|View pipeline run>"

if [ "$status" = "success" ] && [ -n "${DEPLOY_URL:-}" ]; then
  text="${text} · <${DEPLOY_URL}|Open site>"
fi

payload=$(jq -n --arg text "$text" '{text: $text}')

curl -sS -f -X POST -H 'Content-Type: application/json' \
  --data "$payload" "$GOOGLE_CHAT_WEBHOOK_URL" > /dev/null

echo "Posted '${headline}' for ${DEPLOY_ENV} to Google Chat"
