# Ubuntu Offline Store (AppImage)

A single-file desktop AppImage for Ubuntu 24.04 LTS (AMD64). The AppImage contains:
- A small desktop App Store-style interface
- The selected applications' `.deb` files
- A local APT repository index
- An offline-only installer script

## User experience

1. Download `Ubuntu-Offline-Store-ubuntu24.04-amd64.AppImage` from GitHub Releases.
2. Right-click the file, open Properties → Permissions, and allow executing it as a program.
3. Double-click the AppImage.
4. Choose applications and click **Install Selected** or **Install All**.
5. Approve the administrator prompt. Installation uses only the bundled local repository.

## Target

- Ubuntu 24.04 LTS
- AMD64 / x86_64 (Intel and AMD 64-bit CPUs)
- The package repository is built inside a clean `ubuntu:24.04` Docker container.

## GitHub setup

1. Upload this project to a GitHub repository.
2. Open **Actions** and run **Build Ubuntu Offline Store AppImage**.
3. When it completes, open **Releases** and download the `.AppImage` asset.

The workflow also runs monthly and publishes a dated release.

## Important technical notes

- The AppImage is a single downloadable file. It does not need to be extracted by the user.
- Installing applications requires administrator approval through `pkexec` / PolicyKit.
- The installer points APT only at the embedded local repository, so it does not download packages from the internet.
- The workflow tests installation in a network-disabled Ubuntu 24.04 container.
- A package may still depend on system components that are normally part of a standard Ubuntu desktop installation. Test on the exact target Ubuntu image before broad distribution.
- The initial manifest is a starter media pack. Change `packs/media-pack.json` to add or remove applications.
- The 500 MB check applies to the embedded `.deb` repository, not the final AppImage file.

## Current limitations

This is a first functional scaffold, not a certified installer. AppImage startup and package installation should be validated on a real Ubuntu 24.04 desktop before publishing it to end users. AppImage execution may require FUSE support; on systems without it, users can launch with `--appimage-extract-and-run`.
