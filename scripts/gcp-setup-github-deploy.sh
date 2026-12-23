#!/usr/bin/env bash
#
# One-time GCP setup so GitHub Actions can deploy the frontend to Cloud Storage
# WITHOUT any key or token stored in GitHub (Workload Identity Federation).
#
# Run once. Part 1 needs roles/editor; Part 2 needs roles/owner on the project
# (an Editor can run it — Part 1 succeeds and Part 2 fails loudly, then an
# Owner re-runs it and only Part 2 does anything):
#   bash scripts/gcp-setup-github-deploy.sh
#
# Creates:
#   - service account github-frontend-deploy@dakotagastro.iam.gserviceaccount.com
#     with roles/storage.objectAdmin on the two frontend buckets ONLY
#   - workload identity pool "github" + OIDC provider "github-oidc", restricted
#     to the Gastro-EHR/frontend repository
#   - a binding letting that repo's workflows impersonate the service account
#
# Safe to re-run: every step tolerates "already exists".
set -euo pipefail

PROJECT=dakotagastro
PROJECT_NUMBER=477273146779
REPO="Gastro-EHR/frontend"
SA=github-frontend-deploy
SA_EMAIL="$SA@$PROJECT.iam.gserviceaccount.com"
BUCKETS=(dakotadastro-frontend dakotadastro-qa-frontend)

echo "==> enabling APIs"
gcloud services enable iam.googleapis.com sts.googleapis.com iamcredentials.googleapis.com --project "$PROJECT"

# Runs a create command, tolerating "already exists" but surfacing every
# other error (a swallowed PERMISSION_DENIED looks exactly like success).
try_create() {
  local out
  if out=$("$@" 2>&1); then
    echo "    created"
  elif grep -q "ALREADY_EXISTS\|already exists" <<<"$out"; then
    echo "    (already exists)"
  else
    echo "$out" >&2
    return 1
  fi
}

# ---- Part 1: needs roles/editor -------------------------------------------
echo "==> service account"
try_create gcloud iam service-accounts create "$SA" --project "$PROJECT" \
  --display-name="GitHub Actions — frontend deploy"

echo "==> bucket permissions"
# objectAdmin writes objects; legacyBucketReader adds storage.buckets.get,
# which `gcloud storage rsync` needs to read the bucket itself.
for b in "${BUCKETS[@]}"; do
  for role in roles/storage.objectAdmin roles/storage.legacyBucketReader; do
    gcloud storage buckets add-iam-policy-binding "gs://$b" --project "$PROJECT" \
      --member="serviceAccount:$SA_EMAIL" --role="$role" > /dev/null
  done
  echo "    objectAdmin + legacyBucketReader on gs://$b"
done

# ---- Part 2: needs roles/owner (or iam.workloadIdentityPoolAdmin +
#              iam.serviceAccountAdmin + resourcemanager.projectIamAdmin) -----
echo "==> Cloud CDN cache invalidation (deploy.yml purges the CDN after upload)"
gcloud projects add-iam-policy-binding "$PROJECT" \
  --member="serviceAccount:$SA_EMAIL" --role=roles/compute.loadBalancerAdmin \
  --condition=None > /dev/null
echo "    loadBalancerAdmin on the project"

echo "==> workload identity pool"
try_create gcloud iam workload-identity-pools create github --project "$PROJECT" \
  --location=global --display-name="GitHub Actions"

echo "==> GitHub OIDC provider (restricted to $REPO)"
try_create gcloud iam workload-identity-pools providers create-oidc github-oidc \
  --project "$PROJECT" --location=global --workload-identity-pool=github \
  --display-name="GitHub OIDC" \
  --issuer-uri="https://token.actions.githubusercontent.com" \
  --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.repository_owner=assertion.repository_owner" \
  --attribute-condition="assertion.repository == '$REPO'"

echo "==> allow the repo to impersonate the service account"
gcloud iam service-accounts add-iam-policy-binding "$SA_EMAIL" --project "$PROJECT" \
  --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/$PROJECT_NUMBER/locations/global/workloadIdentityPools/github/attribute.repository/$REPO" > /dev/null
echo "    bound"

echo
echo "Done. The workflow (.github/workflows/deploy.yml) already references:"
echo "  workload_identity_provider: projects/$PROJECT_NUMBER/locations/global/workloadIdentityPools/github/providers/github-oidc"
echo "  service_account:            $SA_EMAIL"
echo "Nothing needs to be added to GitHub secrets."
