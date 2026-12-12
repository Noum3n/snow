#!/bin/bash
# Copies the app from this private repo into a checkout of the public repo Noum3n/snow.
# Usage: deploy/publish.sh /path/to/snow-checkout   (then commit and push there)
set -eu
src="$(cd "$(dirname "$0")/.." && pwd)"; dst="$1"
mkdir -p "$dst/public" "$dst/tests" "$dst/.github/workflows"
cp "$src"/public/{index.html,app.js,places.json,manifest.webmanifest,peak.svg} "$dst/public/"
cp "$src"/forecast.py "$dst/"
cp "$src"/tests/{test_forecast.py,metrics.js,avalanche.js,views.js,run_js.js} "$dst/tests/"
cp "$src"/deploy/daily.yml "$dst/.github/workflows/daily.yml"
cp "$src"/deploy/README-public.md "$dst/README.md"
printf '__pycache__/\n*.tmp\n.DS_Store\n' > "$dst/.gitignore"
