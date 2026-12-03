#!/usr/bin/env bash
# Usage: sudo offline-install.sh <repo-dir> <package> [package...]
# Installs packages using ONLY the local repo; never touches the network
# and never modifies the system's own apt sources or lists.
set -euo pipefail

if [ "$#" -lt 2 ]; then
  echo "usage: $0 <repo-dir> <package> [package...]" >&2
  exit 2
fi

REPO="$(readlink -f "$1")"; shift
[ -f "$REPO/Packages" ] || { echo "Not an offline repo: $REPO" >&2; exit 1; }

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
mkdir -p "$WORK/lists/partial" "$WORK/cache/archives/partial"
echo "deb [trusted=yes] file:$REPO ./" > "$WORK/offline.list"

APT_OPTS=(
  -o Dir::Etc::sourcelist="$WORK/offline.list"
  -o Dir::Etc::sourceparts=/dev/null
  -o Dir::State::lists="$WORK/lists"
  -o Dir::Cache::archives="$WORK/cache/archives"
  -o APT::Get::List-Cleanup=0
  -o APT::Sandbox::User=root
  -o Acquire::Languages=none
)

export DEBIAN_FRONTEND=noninteractive
apt-get "${APT_OPTS[@]}" update
apt-get "${APT_OPTS[@]}" install -y --no-install-recommends "$@"
