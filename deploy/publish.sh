#!/bin/bash
# Copies the app from this private repo into a checkout of the public repo Noum3n/snow.
# Usage: deploy/publish.sh /path/to/snow-checkout   (then commit and push there)
# deploy/supabase.json "mode" decides about the login (see auth.js):
#   open    = no login, daily data.json on the public site (as before)
#   preview = same as open, plus the login version under /preview/ (data from Supabase only)
#   locked  = login everywhere; the public repo gets no data and no daily data job
set -eu
src="$(cd "$(dirname "$0")/.." && pwd)"; dst="$1"
mode=$(python3 -c "import json;print(json.load(open('$src/deploy/supabase.json'))['mode'])")
cfg=$(python3 -c "import json;c=json.load(open('$src/deploy/supabase.json'));print(\"window.GS_CFG={url:'%s',key:'%s'};\"%(c['url'],c['publishable_key']))")
open_cfg="window.GS_CFG={url:'',key:''};"
files=(index.html app.js auth.js alerts.js sw.js config.js supabase.js manifest.webmanifest peak.svg)
# deploy/publish.sh <snow-checkout> --beta : only (re)builds the test copy under /beta/ (login version),
# the main address stays as it is. Remove the folder public/beta in the checkout when done.
if [ "${2:-}" = --beta ]; then
  rm -rf "$dst/public/beta"; mkdir -p "$dst/public/beta"
  for f in "${files[@]}"; do cp "$src/public/$f" "$dst/public/beta/"; done
  echo "$cfg" > "$dst/public/beta/config.js"
  exit 0
fi
mkdir -p "$dst/public" "$dst/tests" "$dst/.github/workflows"
rm -rf "$dst/public/preview"
for f in "${files[@]}"; do cp "$src/public/$f" "$dst/public/"; done
cp "$src"/tests/{metrics.js,avalanche.js,measured.js,levels.js,resorts.js,views.js,run_js.js} "$dst/tests/"
cp "$src"/deploy/README-public.md "$dst/README.md"
printf '__pycache__/\n*.tmp\n.DS_Store\n' > "$dst/.gitignore"
if [ "$mode" = locked ]; then
  echo "$cfg" > "$dst/public/config.js"
  rm -f "$dst/public/data.json" "$dst/public/places.json" "$dst/forecast.py" "$dst/usage.json" "$dst/tests/test_forecast.py" "$dst/.github/workflows/daily.yml"
  cp "$src"/deploy/pages.yml "$dst/.github/workflows/pages.yml"
  # old preview address (and invite links made there) forwards to the main address
  mkdir -p "$dst/public/preview"
  printf '<!doctype html><meta charset="utf-8"><title>Gdzie śnieg?</title><script>location.replace("../"+location.search+location.hash)</script><a href="../">Gdzie śnieg?</a>\n' > "$dst/public/preview/index.html"
else
  echo "$open_cfg" > "$dst/public/config.js"
  cp "$src"/public/places.json "$dst/public/"
  cp "$src"/forecast.py "$dst/"
  cp "$src"/tests/test_forecast.py "$dst/tests/"
  cp "$src"/deploy/daily.yml "$dst/.github/workflows/daily.yml"
  rm -f "$dst/.github/workflows/pages.yml"
  if [ "$mode" = preview ]; then
    mkdir -p "$dst/public/preview"
    for f in "${files[@]}"; do cp "$src/public/$f" "$dst/public/preview/"; done
    echo "$cfg" > "$dst/public/preview/config.js"
  fi
fi
