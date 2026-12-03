#!/usr/bin/env bash
# Builds ONE installable .deb that contains the Offline Store app + the offline pack.
# Usage: build_deb.sh <repo-dir> <manifest.json> <version> <out.deb>
set -euo pipefail

REPO="$1"; MANIFEST="$2"; VERSION="$3"; OUT="$4"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PKG="$(mktemp -d)"
APP="$PKG/opt/offline-store"

mkdir -p "$PKG/DEBIAN" "$APP/packs/media-pack" "$PKG/usr/bin" "$PKG/usr/share/applications"

# Pack (local APT repo) + manifest the UI reads
cp -r "$REPO" "$APP/packs/media-pack/repo"
cp "$MANIFEST" "$APP/packs/media-pack/repo/manifest.json"

# App + root-owned installer script
install -m 755 "$ROOT/app/offline-store.py" "$APP/offline-store.py"
install -m 755 "$ROOT/scripts/offline-install.sh" "$APP/offline-install.sh"

# Command + menu entry
cat > "$PKG/usr/bin/offline-store" <<'EOF'
#!/bin/sh
exec python3 /opt/offline-store/offline-store.py "$@"
EOF
chmod 755 "$PKG/usr/bin/offline-store"

cat > "$PKG/usr/share/applications/offline-store.desktop" <<'EOF'
[Desktop Entry]
Type=Application
Name=Offline Store
Comment=Install apps without internet
Exec=offline-store
Icon=system-software-install
Terminal=false
Categories=System;PackageManager;
EOF

# Permissions: directories 755, pack files 644
find "$PKG" -type d -exec chmod 755 {} +
find "$APP/packs" -type f -exec chmod 644 {} +
chmod 644 "$PKG/usr/share/applications/offline-store.desktop"

SIZE_KB="$(du -sk "$PKG" | cut -f1)"
cat > "$PKG/DEBIAN/control" <<EOF
Package: offline-store
Version: ${VERSION}
Architecture: amd64
Maintainer: Offline Store <noreply@example.com>
Section: utils
Priority: optional
Installed-Size: ${SIZE_KB}
Depends: python3, python3-gi, gir1.2-gtk-4.0, gir1.2-adw-1, pkexec
Description: Offline Store - install apps without internet
 Pick apps (VLC, Audacious, Audacity, Eye of GNOME, Evince) and install
 them with all their dependencies from the pack bundled in this file.
EOF

dpkg-deb --root-owner-group -Zzstd -z19 --build "$PKG" "$OUT"
rm -rf "$PKG"
ls -lh "$OUT"
