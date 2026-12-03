# Ubuntu Offline Store (AppImage)

A single-file desktop AppImage for Ubuntu 24.04 LTS, built separately for **AMD64 (x86_64)** and **ARM64 (aarch64)**. Each AppImage contains:

- A category-based desktop store with search, application artwork, and selection controls
- The selected applications' `.deb` files and their dependencies
- A local APT repository index
- An installer script that uses only that local repository

## GUI-only install on an Ubuntu computer with no internet

1. On a computer that has internet, download the AppImage matching the offline Ubuntu computer's CPU architecture from GitHub Releases. Copy it to a USB drive and move it to the offline computer. Once the AppImage is downloaded, the offline computer does not need internet for the installation.
2. On Ubuntu, open **Files**, find the AppImage, right-click it, and choose **Properties → Permissions**. Enable **Allow executing file as program**. Close Properties.
3. Double-click the AppImage and choose **Run** if Ubuntu asks. The Store opens with the apps carried inside that AppImage.
4. Use the search field or the left-side categories. Select the checkbox on the card for **VLC Media Player**, then choose **Install Selected**. To install everything in this pack, choose **Install All**.
5. Approve the Ubuntu administrator prompt (enter your Ubuntu password if requested). Watch the progress indicator; after success, the selected app is marked **Installed** and the Store shows a completion message.
6. Open **Show Applications** in Ubuntu and search for the installed app, such as **VLC**. Open a local media file to test it.

No terminal is needed for this normal GUI flow. The installer points APT only at the repository embedded in the AppImage; it does not use the computer's network or modify its regular APT source configuration. A standard Ubuntu desktop with PolicyKit (`pkexec`) is needed for the graphical administrator approval prompt. If an image lacks PolicyKit, the Store will show a clear error instead of crashing.

### Apps included in the current Media Pack

- VLC Media Player
- Audacious
- Audacity
- Eye of GNOME
- Evince

Only apps and dependencies bundled in the selected AppImage can be installed offline. **GIMP is not in this Media Pack**; it would need to be added to the pack and included in a newly built AppImage before it can be installed without internet.

## Target and architecture

- Ubuntu 24.04 LTS
- AMD64 / x86_64, or ARM64 / aarch64 — use the matching AppImage
- The package repository is built inside a clean `ubuntu:24.04` container for each architecture

## GitHub build

1. Upload this project to a GitHub repository.
2. Open **Actions** and run **Build Ubuntu Offline Store AppImages**.
3. When it completes, open **Releases** and download the matching `.AppImage` asset.

The workflow also runs monthly and publishes a dated release. It builds both architectures, tests package installation in a network-disabled Ubuntu 24.04 container, and smoke-tests the graphical AppImage with Xvfb.

## Important technical notes

- The AppImage is a single downloadable file. The offline user does not need to extract it.
- The Electron interface is based on the uploaded Lovable React design and keeps its animations. App-list artwork uses bundled Ubuntu application PNGs.
- The GUI requests administrator approval through PolicyKit (`pkexec`) when installation starts.
- The offline installer uses an isolated temporary APT source that points only to the embedded repository; it does not download packages from the internet or alter the system's normal APT sources/lists.
- A package may still depend on system components normally present on a standard Ubuntu desktop. Test on the exact target Ubuntu image before broad distribution.
- Change `packs/media-pack.json` to add or remove applications. Rebuild the AppImage afterward so the new application and all dependencies are included.
- The 500 MB check applies to the embedded `.deb` repository, not the final AppImage file.
- AppImage execution may require FUSE support; on systems without it, users can launch with `--appimage-extract-and-run`.
