#!/bin/bash
# Runs a command again when it fails, for network calls whose tool has no retry of its own,
# like `docker pull`. Exits with the command's exit code after the last failed attempt.
# Usage: scripts/retry.sh docker pull <image>

MAX_ATTEMPTS=3
RETRY_DELAY_SECONDS=10

attempt=1
until "$@"; do
  exit_code=$?
  if [ "$attempt" -ge "$MAX_ATTEMPTS" ]; then
    echo "Failed after $MAX_ATTEMPTS attempts: $*" >&2
    exit "$exit_code"
  fi
  echo "Attempt $attempt of $MAX_ATTEMPTS failed, trying again in $RETRY_DELAY_SECONDS seconds: $*" >&2
  attempt=$((attempt + 1))
  sleep "$RETRY_DELAY_SECONDS"
done
