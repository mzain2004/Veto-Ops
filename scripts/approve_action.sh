#!/usr/bin/env bash
# Approves a pending request from the command line, with a signature.
set -euo pipefail

nonce="${1:-}"
if [[ -z "$nonce" ]]; then
  echo "Usage: VETO_OPS_API_KEY=... SHARED_HMAC_SECRET=... $0 <nonce> [proxy-url]" >&2
  exit 2
fi

proxy_url="${2:-http://127.0.0.1:9000}"
proxy_url="${proxy_url%/}"
: "${VETO_OPS_API_KEY:?Set VETO_OPS_API_KEY to the key of an approver or administrator}"
: "${SHARED_HMAC_SECRET:?Set SHARED_HMAC_SECRET to the secret of the proxy}"

for tool in curl jq openssl; do
  command -v "$tool" >/dev/null || { echo "$tool is required but was not found." >&2; exit 127; }
done

auth="Authorization: Api-Key $VETO_OPS_API_KEY"
request="$(curl -fsS "$proxy_url/approve/pending" -H "$auth" | jq -e --arg nonce "$nonce" '.[] | select(.nonce == $nonce)')" || {
  echo "No pending request has this nonce." >&2
  exit 1
}

# Show what will run, then ask
jq -r '.payload' <<<"$request"
read -r -p "Run this? [y/N] " answer
[[ "$answer" == [yY] ]] || { echo "Nothing was run."; exit 1; }

approval_id="$(jq -r '.approval_id' <<<"$request")"
message="$approval_id:$nonce:$(jq -r '.payload_hash' <<<"$request")"
signature="$(printf '%s' "$message" | openssl dgst -sha256 -hmac "$SHARED_HMAC_SECRET" -hex | awk '{print $NF}')"

jq -n --arg nonce "$nonce" --arg id "$approval_id" --arg signature "$signature" \
  '{nonce: $nonce, approval_id: $id, signature: $signature}' |
  curl -fsS -X POST "$proxy_url/approve/" -H "$auth" -H 'Content-Type: application/json' --data-binary @-
