#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"
PORT="${PORT:-3000}"
[[ "$PORT" =~ ^[0-9]+$ ]] || { echo "PORT must be a number." >&2; exit 1; }
export PORT

# This directory is worker metadata only; application source and build output stay in PROJECT_DIR.
OPENCODE_WEB_DIR="/home/runner/work/_temp/omgithub-web"
export OPENCODE_WEB_DIR
/usr/bin/time -p mkdir -p "$OPENCODE_WEB_DIR"

DIRECTORY="$PROJECT_DIR"
if [[ -f "$PROJECT_DIR/package.json" ]]; then
  if ! /usr/bin/time -p node -e 'const p=require(process.argv[1]); process.exit(p.dependencies?.vite || p.devDependencies?.vite ? 0 : 1)' "$PROJECT_DIR/package.json"; then
    echo "package.json must define Vite to use this static build launcher." >&2
    exit 1
  fi
  if [[ -f "$PROJECT_DIR/package-lock.json" ]]; then
    /usr/bin/time -p npm ci --no-audit --no-fund
  else
    /usr/bin/time -p npm install --no-audit --no-fund
  fi
  /usr/bin/time -p npm run build
  DIRECTORY="$PROJECT_DIR/dist"
  [[ -f "$DIRECTORY/index.html" ]] || { echo "Build did not create dist/index.html." >&2; exit 1; }
elif [[ ! -f "$PROJECT_DIR/index.html" ]]; then
  echo "No app entry point found: add index.html or a Vite package.json before starting." >&2
  exit 1
fi

/usr/bin/time -p node -e 'const fs=require("node:fs"); const path=require("node:path"); const out={project:path.resolve(process.argv[1]),directory:path.resolve(process.argv[2])}; fs.writeFileSync(process.argv[3], JSON.stringify(out)+"\n")' "$PROJECT_DIR" "$DIRECTORY" "$OPENCODE_WEB_DIR/deployment-output.json"

# Keep the server in the foreground so the runtime can supervise it.
exec /usr/bin/time -p python3 -m http.server "$PORT" --bind 0.0.0.0 --directory "$DIRECTORY"
