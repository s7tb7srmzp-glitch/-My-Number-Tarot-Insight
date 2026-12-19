#!/usr/bin/env bash
# Claude 앱(아티팩트) 버전 빌드: artifact/dist 에 index.html, app.js, app.css, fonts/, cards/ 를 만든다.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=artifact/dist
rm -rf "$OUT"
mkdir -p "$OUT"

npx --yes esbuild@0.25.10 artifact/main.tsx \
  --bundle --format=iife --platform=browser --target=es2020 \
  --jsx=automatic --tsconfig=tsconfig.json \
  --define:process.env.NODE_ENV='"production"' \
  --define:process.env.NEXT_PUBLIC_BASE_PATH='"."' \
  --log-level=warning --minify \
  --outfile="$OUT/app.js"

npx --yes @tailwindcss/cli@4 -i artifact/app.css -o "$OUT/app.css"

cp artifact/index.html "$OUT/index.html"
cp -r public/fonts "$OUT/fonts"
cp -r public/cards "$OUT/cards"
echo "built: $(du -sh "$OUT" | cut -f1)"
