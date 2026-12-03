#!/usr/bin/env bash
# Runs INSIDE a clean ubuntu:24.04 container (see the workflow).
# Downloads every package + dependency not present in the clean image,
# then turns them into a flat local APT repository in /out/repo.
set -euo pipefail

: "${PKGS:?PKGS env var (space separated package names) is required}"
export DEBIAN_FRONTEND=noninteractive

# Keep downloaded .debs (the Docker image deletes them by default)
rm -f /etc/apt/apt.conf.d/docker-clean

apt-get update
# shellcheck disable=SC2086
apt-get install -y --download-only --no-install-recommends $PKGS

mkdir -p /out/repo
cp /var/cache/apt/archives/*.deb /out/repo/

# Install indexing tools only AFTER copying the debs, so they don't leak into the pack
apt-get install -y --no-install-recommends apt-utils

cd /out/repo
apt-ftparchive packages . > Packages
gzip -kf Packages
apt-ftparchive release . > Release

echo "Packages: $(ls -1 *.deb | wc -l)"
echo "Size: $(du -sh . | cut -f1)"
