#!/usr/bin/env bash
#
# Point the WhatsApp Business account at a webhook target — this machine
# (via ngrok) or production.
#
# There is ONE WhatsApp Business account and ONE Flow, shared by local and
# production. They are not per-environment resources: whichever target is set
# here receives EVERY inbound message for +91 75740 64208. While it points at
# a laptop, production booking is down, and it stays down if the tunnel dies.
#
#   ./scripts/whatsapp-target.sh local https://xxxx.ngrok-free.dev
#   ./scripts/whatsapp-target.sh prod
#   ./scripts/whatsapp-target.sh status
#
# Changing a published Flow's endpoint reverts it to DRAFT, so this republishes
# afterwards. Publishing runs Meta's own health check against the endpoint —
# it fails unless the target is actually up and can decrypt (see the key note
# at the bottom), which makes a successful run real proof, not a hopeful POST.

set -euo pipefail
cd "$(dirname "$0")/.."

PROD_URL="https://mrdocly.com"

set -a; . ./.env; set +a
: "${WHATSAPP_ACCESS_TOKEN:?missing in .env}"
: "${WHATSAPP_WABA_ID:?missing in .env}"
: "${WHATSAPP_FLOW_ID:?missing in .env}"
: "${WHATSAPP_VERIFY_TOKEN:?missing in .env}"
API="https://graph.facebook.com/v21.0"

status() {
  echo "Webhook:"
  curl -sf "${API}/${WHATSAPP_WABA_ID}/subscribed_apps" -H "Authorization: Bearer ${WHATSAPP_ACCESS_TOKEN}" \
    | python3 -c "
import sys, json
for a in json.load(sys.stdin)['data']:
    d = a['whatsapp_business_api_data']
    print(f\"  {d['name']}: {a.get('override_callback_uri', '(app-level default)')}\")"
  echo "Flow:"
  curl -sf "${API}/${WHATSAPP_FLOW_ID}?fields=status,endpoint_uri" -H "Authorization: Bearer ${WHATSAPP_ACCESS_TOKEN}" \
    | python3 -c "
import sys, json
d = json.load(sys.stdin)
print(f\"  {d['status']}  {d['endpoint_uri']}\")"
}

retarget() {
  local base="$1"
  echo "→ ${base}"

  curl -sf -X POST "${API}/${WHATSAPP_WABA_ID}/subscribed_apps" \
    -H "Authorization: Bearer ${WHATSAPP_ACCESS_TOKEN}" \
    -d "override_callback_uri=${base}/api/whatsapp/retell-webhook" \
    -d "verify_token=${WHATSAPP_VERIFY_TOKEN}" > /dev/null
  echo "  webhook set"

  curl -sf -X POST "${API}/${WHATSAPP_FLOW_ID}" \
    -H "Authorization: Bearer ${WHATSAPP_ACCESS_TOKEN}" \
    -d "endpoint_uri=${base}/api/whatsapp/flow-data-endpoint" > /dev/null
  echo "  flow endpoint set (now DRAFT)"

  # Meta health-checks the endpoint here. A failure means the target can't
  # decrypt — almost always the private key in whatsapp-flow/keys/ no longer
  # pairs with the public key registered for this phone number id. Regenerate
  # both and re-register rather than retrying.
  local out
  out=$(curl -s -X POST "${API}/${WHATSAPP_FLOW_ID}/publish" -H "Authorization: Bearer ${WHATSAPP_ACCESS_TOKEN}")
  if echo "$out" | grep -q '"success":true'; then
    echo "  flow republished — endpoint answered Meta's health check"
  else
    echo "  !! PUBLISH FAILED — flow is stuck in DRAFT and bookings will not work:"
    echo "     $out"
    exit 1
  fi
}

case "${1:-status}" in
  local)
    [ -n "${2:-}" ] || { echo "usage: $0 local https://xxxx.ngrok-free.dev" >&2; exit 1; }
    retarget "${2%/}"
    echo
    echo "Production booking is now OFFLINE — every patient message reaches this machine."
    echo "Run '$0 prod' when you're done."
    ;;
  prod)
    retarget "$PROD_URL"
    echo
    echo "Production restored. Remember to put APP_URL back in .env if you changed it."
    ;;
  status) status ;;
  *) echo "usage: $0 {local <url>|prod|status}" >&2; exit 1 ;;
esac
