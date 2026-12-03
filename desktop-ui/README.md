

Before packaging from a source checkout, build the offline repository from the repository root on a native Ubuntu 24.04 host. This build step downloads the app packages and dependencies, so it needs internet; the resulting AppImage's installation transaction does not.

```bash
cd /path/to/Ubuntu-Offline-Store
mkdir -p dist
docker run --rm -e PKGS="vlc audacious audacity eog evince" \
  -v "$PWD/scripts:/scripts:ro" -v "$PWD/dist:/out" \
  ubuntu:24.04 bash /scripts/build_pack.sh
cd desktop-ui
npm ci
npm run build
npm run package:arm64  # use package:x64 on AMD64
```
