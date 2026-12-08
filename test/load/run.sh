#!/usr/bin/env bash
set -euo pipefail

# -----
# Usage
# -----

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <contest|sign-in> [extra k6 arguments]" >&2
  echo "Environment: PROFILE (smoke|load|stress|spike), API_URL, ROOT_PASSWORD, CONTESTANTS, JUDGES," >&2
  echo "             SUBMISSION_PROBABILITY, CLARIFICATION_PROBABILITY, AUTO_JUDGE, K6_IMAGE" >&2
  exit 1
fi

SCENARIO="$1"
shift

LOAD_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TEST_DIR="$(dirname "$LOAD_DIR")"
SCRIPT="scenarios/${SCENARIO}.js"

if [[ ! -f "$LOAD_DIR/$SCRIPT" ]]; then
  echo "Unknown scenario '$SCENARIO'. Available: $(ls "$LOAD_DIR/scenarios" | sed 's/\.js$//' | tr '\n' ' ')" >&2
  exit 1
fi

PROFILE="${PROFILE:-smoke}"
RESULTS_DIR="$LOAD_DIR/results"
SUMMARY_FILE="results/${SCENARIO}-${PROFILE}-$(date +%Y%m%d-%H%M%S).json"
mkdir -p "$RESULTS_DIR"

ENV_VARS=(PROFILE API_URL ROOT_PASSWORD CONTESTANTS JUDGES SUBMISSION_PROBABILITY CLARIFICATION_PROBABILITY AUTO_JUDGE)

# ---------
# Execution
# ---------

if command -v k6 >/dev/null 2>&1; then
  cd "$LOAD_DIR"
  export PROFILE
  k6 run --summary-export "$SUMMARY_FILE" "$@" "$SCRIPT"
else
  DOCKER_ENV=()
  for name in "${ENV_VARS[@]}"; do
    if [[ -n "${!name:-}" ]]; then
      DOCKER_ENV+=(-e "$name=${!name}")
    fi
  done
  docker run --rm -i \
    --network host \
    --user "$(id -u):$(id -g)" \
    -v "$TEST_DIR:/test" \
    -w /test/load \
    "${DOCKER_ENV[@]}" \
    "${K6_IMAGE:-grafana/k6:2.4.0}" \
    run --summary-export "$SUMMARY_FILE" "$@" "$SCRIPT"
fi

echo "Summary exported to $LOAD_DIR/$SUMMARY_FILE"
