#!/usr/bin/env bash
# Is a deployed site working? Goes through the web address, as a browser does: the page, the API behind
# it, the right version, the database, a sign-in, and one read.
# SMOKE_EMAIL=... SMOKE_PASSWORD=... scripts/smoke.sh https://the-web-address [VERSION]
set -euo pipefail

web=$1
version=${2:-}
cookies=$(mktemp)
trap 'rm -f "$cookies"' EXIT

get() { curl --fail --silent --show-error --max-time 20 --retry 5 --retry-delay 5 --retry-all-errors "$@"; }

page=$(get "$web/")
[[ $page == *'<div id="root"'* ]] || { echo "The page is not the app"; exit 1; }
running=$(get "$web/api/v1/health" | jq -r .data.version)
if [ -n "$version" ] && [ "$running" != "$version" ]; then
  echo "The API runs $running, not $version"
  exit 1
fi
get "$web/api/v1/ready" > /dev/null
jq -n '{email: env.SMOKE_EMAIL, password: env.SMOKE_PASSWORD}' |
  get --cookie-jar "$cookies" --header 'content-type: application/json' --data @- \
    "$web/api/v1/auth/login" > /dev/null
get --cookie "$cookies" "$web/api/v1/sections" | jq -e '.data | type == "array"' > /dev/null
echo "Working: $web runs $running"
