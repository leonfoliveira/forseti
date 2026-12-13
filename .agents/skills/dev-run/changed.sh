#!/bin/bash
set -euo pipefail

# ------
# Usage
# ------
#   changed.sh             prints the targets whose image is missing or whose inputs changed since the last mark
#   changed.sh --mark T..  records the current inputs of targets T as built
#   changed.sh --reset     forgets every mark

cd "$(git rev-parse --show-toplevel)"
stamps="$(git rev-parse --path-format=absolute --git-common-dir)/dev-run"
mkdir -p "$stamps"

targets=(sandboxes functions core autojudge webapp)

# ------
# Inputs
# ------
inputs() {
  case "$1" in
    sandboxes) echo "applications/autojudge/sandboxes" ;;
    functions) echo "applications/functions/Dockerfile applications/functions/package.json applications/functions/package-lock.json applications/functions/tsconfig.json applications/functions/build.mjs applications/functions/src" ;;
    core) echo "applications/core :(exclude)applications/core/src/test" ;;
    autojudge) echo "applications/autojudge/Dockerfile applications/autojudge/autojudge applications/autojudge/pyproject.toml applications/autojudge/uv.lock applications/autojudge/entrypoint.sh applications/autojudge/gunicorn.conf.py" ;;
    webapp) echo "applications/webapp :(exclude)applications/webapp/test" ;;
    *) echo "unknown target: $1" >&2; exit 1 ;;
  esac
}

images() {
  case "$1" in
    sandboxes) echo "forseti-sb-base forseti-sb-c17 forseti-sb-cpp17 forseti-sb-java21 forseti-sb-kotlin2 forseti-sb-node22 forseti-sb-python312" ;;
    *) echo "forseti-$1" ;;
  esac
}

hash() {
  local specs
  read -ra specs <<< "$(inputs "$1")"
  git ls-files -z -co --exclude-standard -- "${specs[@]}" | sort -zu | while IFS= read -rd '' f; do
    [ -f "$f" ] && sha1sum "$f"
  done | sha1sum | cut -d' ' -f1
}

# ----
# Main
# ----
case "${1:-}" in
  --mark)
    shift
    for t in "$@"; do hash "$t" > "$stamps/$t"; done
    ;;
  --reset)
    rm -f "$stamps"/*
    ;;
  "")
    for t in "${targets[@]}"; do
      missing=0
      for i in $(images "$t"); do
        docker image inspect "$i:latest" > /dev/null 2>&1 || missing=1
      done
      if [ "$missing" = 1 ] || [ ! -f "$stamps/$t" ] || [ "$(cat "$stamps/$t")" != "$(hash "$t")" ]; then
        echo "$t"
      fi
    done
    ;;
  *)
    echo "unknown option: $1" >&2
    exit 1
    ;;
esac
