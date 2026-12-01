#!/usr/bin/env bash
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
tmp="$(mktemp -d)"
trap 'rm -f -- "$tmp/aws" "$tmp/calls"; rmdir -- "$tmp"' EXIT

cat > "$tmp/aws" <<'EOF'
#!/usr/bin/env bash
printf '%s\n' "$*" >> "$AWS_TEST_LOG"
case "$*" in
  *list-hosted-zones-by-name*) echo ZTEST ;;
  *describe-stacks*) echo test-output ;;
esac
EOF
chmod +x "$tmp/aws"
export AWS_BIN="$tmp/aws" AWS_TEST_LOG="$tmp/calls"

require_call() {
  if ! grep -F -- "$1" "$AWS_TEST_LOG" >/dev/null; then
    printf 'Missing AWS call: %s\n' "$1" >&2
    exit 1
  fi
}

for target in production staging; do
  : > "$AWS_TEST_LOG"
  "$HERE/$target/deploy.sh" "$target" --dry-run --version test-tag core >/dev/null
  require_call "--stack-name $target-forseti-core"
  require_call "--template-file $HERE/$target/stacks/core.yaml"
  require_call "--no-execute-changeset"
  require_call "Env=$target"
  require_call "Version=test-tag"
  if grep -F 'Mode=' "$AWS_TEST_LOG" >/dev/null; then
    echo "Routine $target deployment unexpectedly overrides Mode" >&2
    exit 1
  fi

  : > "$AWS_TEST_LOG"
  "$HERE/$target/deploy.sh" "$target" --dry-run --mode contest >/dev/null
  for stack in network secrets platform storage messaging database cache core autojudge api-edge webapp; do
    require_call "--stack-name $target-forseti-$stack"
    require_call "--template-file $HERE/$target/stacks/$stack.yaml"
  done
  require_call "Mode=contest"

  : > "$AWS_TEST_LOG"
  "$HERE/$target/deploy.sh" shared --dry-run >/dev/null
  require_call "--template-file $HERE/$target/stacks/shared/registry.yaml"
  require_call "--template-file $HERE/$target/stacks/shared/certificate.yaml"
  require_call "--region us-east-1 --stack-name forseti-certificate"
  require_call "Domain=forsetijudge.com HostedZoneId=ZTEST"
done

if "$HERE/production/deploy.sh" staging --dry-run core >/dev/null 2>&1 ||
   "$HERE/staging/deploy.sh" production --dry-run core >/dev/null 2>&1; then
  echo "Deployment script accepted the wrong environment" >&2
  exit 1
fi

: > "$AWS_TEST_LOG"
"$HERE/production/deploy.sh" production --yes core >/dev/null
require_call "update-termination-protection"
: > "$AWS_TEST_LOG"
"$HERE/staging/deploy.sh" staging --yes core >/dev/null
if grep -F 'update-termination-protection' "$AWS_TEST_LOG" >/dev/null; then
  echo "Staging unexpectedly enabled termination protection" >&2
  exit 1
fi

echo "Deployment routing checks passed"
