#!/usr/bin/env python3
"""Offline Store: install apps from an offline pack, no internet needed.

Target: Ubuntu 24.04 (GTK 4 + libadwaita, both ship with the desktop).
Run:        python3 offline-store.py
Add to app menu:  python3 offline-store.py --install-shortcut
"""
import json
import shutil
import subprocess
import sys
import threading
from pathlib import Path

import gi

gi.require_version("Gtk", "4.0")
gi.require_version("Adw", "1")
from gi.repository import Adw, Gio, GLib, Gtk  # noqa: E402

APP_ID = "org.offlinestore.App"
CACHE = Path(GLib.get_user_cache_dir()) / "offline-store"
APP_DIR = Path(__file__).resolve().parent

# Used when the pack does not carry its own manifest.json
DEFAULT_MANIFEST = {
    "name": "Media Pack",
    "apps": [
        {"package": "vlc", "name": "VLC Media Player", "category": "Video",
         "description": "Plays almost any video and audio format"},
        {"package": "audacious", "name": "Audacious", "category": "Audio",
         "description": "Lightweight, fast music player"},
        {"package": "audacity", "name": "Audacity", "category": "Audio",
         "description": "Popular audio recorder and editor"},
        {"package": "eog", "name": "Eye of GNOME", "category": "Images",
         "description": "Simple image viewer for JPG, PNG, GIF, WebP and more"},
        {"package": "evince", "name": "Evince", "category": "Documents",
         "description": "PDF and document viewer"},
    ],
}

ICONS = {
    "Video": "video-x-generic-symbolic",
    "Audio": "audio-x-generic-symbolic",
    "Images": "image-x-generic-symbolic",
    "Documents": "x-office-document-symbolic",
}

# Runs as root through pkexec. Uses ONLY the local repo, never the network.
INSTALL_SCRIPT = r"""#!/usr/bin/env bash
set -euo pipefail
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
"""


def is_installed(pkg):
    r = subprocess.run(["dpkg-query", "-W", "-f=${Status}", pkg],
                       capture_output=True, text=True)
    return r.returncode == 0 and r.stdout.strip() == "install ok installed"


def find_packs():
    """Look for a downloaded pack next to the app or in common folders."""
    found = sorted((APP_DIR / "packs").glob("*/repo"))
    folders = [Path.cwd(), Path(__file__).resolve().parent,
               Path.home() / "Downloads", Path.home() / "Desktop"]
    for d in folders:
        if not d.is_dir():
            continue
        for p in sorted(d.glob("*-ubuntu24.04-amd64.tar.zst")):
            if p not in found:
                found.append(p)
        repo = d / "repo"
        if (repo / "Packages").exists() and repo not in found:
            found.append(repo)
    return found


class Window(Adw.ApplicationWindow):
    def __init__(self, app):
        super().__init__(application=app, title="Offline Store",
                         default_width=560, default_height=760)
        self.repo = None
        self.manifest = None
        self.checks = {}      # package -> CheckButton (only for not-yet-installed apps)
        self.pending = []     # packages not installed yet
        self.pulse_id = None

        self.toasts = Adw.ToastOverlay()
        view = Adw.ToolbarView()
        header = Adw.HeaderBar()
        open_btn = Gtk.Button(icon_name="document-open-symbolic",
                              tooltip_text="Open another pack")
        open_btn.connect("clicked", lambda *_: self.choose_pack())
        header.pack_start(open_btn)
        view.add_top_bar(header)

        self.stack = Gtk.Stack(transition_type=Gtk.StackTransitionType.CROSSFADE)
        self.stack.add_named(self.build_welcome(), "welcome")
        self.stack.add_named(self.build_busy(), "busy")
        self.stack.add_named(self.build_apps(), "apps")
        self.stack.add_named(self.build_install(), "install")
        view.set_content(self.stack)
        self.toasts.set_child(view)
        self.set_content(self.toasts)
        self.refresh_welcome()
        bundled = sorted((APP_DIR / "packs").glob("*/repo"))
        if len(bundled) == 1:
            GLib.idle_add(self.load_repo, bundled[0])

    # ---------- pages ----------
    def build_welcome(self):
        self.welcome = Adw.StatusPage(
            icon_name="system-software-install-symbolic",
            title="Install apps without internet",
            description="Choose the pack you downloaded to see the apps inside.")
        self.welcome_box = Gtk.Box(orientation=Gtk.Orientation.VERTICAL,
                                   spacing=12, halign=Gtk.Align.CENTER)
        self.welcome.set_child(self.welcome_box)
        return self.welcome

    def refresh_welcome(self):
        child = self.welcome_box.get_first_child()
        while child:
            nxt = child.get_next_sibling()
            self.welcome_box.remove(child)
            child = nxt
        for p in find_packs():
            label = f"Use {p.name}" if p.is_file() else f"Use pack folder in {p.parent.name}"
            btn = Gtk.Button(label=label)
            btn.add_css_class("suggested-action")
            btn.add_css_class("pill")
            btn.connect("clicked", self.on_found, p)
            self.welcome_box.append(btn)
        pick = Gtk.Button(label="Choose pack file")
        pick.add_css_class("pill")
        pick.connect("clicked", lambda *_: self.choose_pack())
        folder = Gtk.Button(label="Choose extracted folder")
        folder.add_css_class("flat")
        folder.connect("clicked", lambda *_: self.choose_folder())
        self.welcome_box.append(pick)
        self.welcome_box.append(folder)

    def build_busy(self):
        self.busy_page = Adw.StatusPage(title="Preparing pack")
        self.busy_page.set_child(Gtk.Spinner(spinning=True, width_request=48,
                                             height_request=48))
        return self.busy_page

    def build_apps(self):
        box = Gtk.Box(orientation=Gtk.Orientation.VERTICAL)
        scroller = Gtk.ScrolledWindow(vexpand=True, hscrollbar_policy=Gtk.PolicyType.NEVER)
        clamp = Adw.Clamp(maximum_size=640, margin_top=12, margin_bottom=12,
                          margin_start=12, margin_end=12)
        self.list_box = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=18)
        clamp.set_child(self.list_box)
        scroller.set_child(clamp)
        box.append(scroller)

        bar = Gtk.ActionBar()
        self.select_btn = Gtk.Button(label="Select all")
        self.select_btn.connect("clicked", self.on_select_all)
        bar.pack_start(self.select_btn)
        self.install_all_btn = Gtk.Button(label="Install all")
        self.install_all_btn.connect("clicked", lambda *_: self.start_install(self.pending))
        bar.pack_end(self.install_all_btn)
        self.install_sel_btn = Gtk.Button(label="Install selected")
        self.install_sel_btn.add_css_class("suggested-action")
        self.install_sel_btn.connect("clicked", lambda *_: self.start_install(self.selected()))
        bar.pack_end(self.install_sel_btn)
        box.append(bar)
        return box

    def build_install(self):
        self.inst_page = Adw.StatusPage(title="Installing")
        box = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=12,
                      halign=Gtk.Align.FILL, margin_start=12, margin_end=12)
        self.progress = Gtk.ProgressBar()
        self.status = Gtk.Label(label="", wrap=True, xalign=0.5)
        self.status.add_css_class("dim-label")
        self.log_buf = Gtk.TextBuffer()
        self.log_view = Gtk.TextView(buffer=self.log_buf, editable=False, monospace=True,
                                     wrap_mode=Gtk.WrapMode.WORD_CHAR)
        log_scroll = Gtk.ScrolledWindow(min_content_height=200, child=self.log_view)
        expander = Gtk.Expander(label="Details", child=log_scroll)
        self.done_btn = Gtk.Button(label="Back to apps", halign=Gtk.Align.CENTER,
                                   visible=False)
        self.done_btn.add_css_class("suggested-action")
        self.done_btn.add_css_class("pill")
        self.done_btn.connect("clicked", self.on_back)
        for w in (self.progress, self.status, expander, self.done_btn):
            box.append(w)
        self.inst_page.set_child(box)
        return self.inst_page

    # ---------- loading a pack ----------
    def on_found(self, _btn, path):
        if path.is_file():
            self.load_archive(path)
        else:
            self.load_repo(path)

    def choose_pack(self):
        dlg = Gtk.FileDialog(title="Choose offline pack")
        flt = Gtk.FileFilter()
        flt.set_name("Offline packs (*.tar.zst)")
        flt.add_pattern("*.tar.zst")
        store = Gio.ListStore.new(Gtk.FileFilter)
        store.append(flt)
        dlg.set_filters(store)
        dlg.set_default_filter(flt)
        dlg.open(self, None, self._file_chosen)

    def _file_chosen(self, dlg, res):
        try:
            f = dlg.open_finish(res)
        except GLib.Error:
            return
        self.load_archive(Path(f.get_path()))

    def choose_folder(self):
        dlg = Gtk.FileDialog(title="Choose extracted pack folder")
        dlg.select_folder(self, None, self._folder_chosen)

    def _folder_chosen(self, dlg, res):
        try:
            f = dlg.select_folder_finish(res)
        except GLib.Error:
            return
        self.load_repo(Path(f.get_path()))

    def load_archive(self, path):
        st = path.stat()
        key = f"{path.name.removesuffix('.tar.zst')}-{st.st_size}-{int(st.st_mtime)}"
        dest = CACHE / "packs" / key
        if (dest / "repo" / "Packages").exists():
            self.load_repo(dest / "repo")
            return
        self.busy_page.set_title("Preparing pack")
        self.busy_page.set_description("Extracting files. This can take a minute.")
        self.stack.set_visible_child_name("busy")
        threading.Thread(target=self._extract, args=(path, dest), daemon=True).start()

    def _extract(self, path, dest):
        try:
            if dest.exists():
                shutil.rmtree(dest)
            dest.mkdir(parents=True)
            subprocess.run(["tar", "--zstd", "-xf", str(path), "-C", str(dest)],
                           check=True, capture_output=True)
            GLib.idle_add(self.load_repo, dest / "repo")
        except Exception as e:  # noqa: BLE001
            GLib.idle_add(self.fail, f"Could not open the pack: {e}")

    def load_repo(self, repo):
        if (repo / "repo" / "Packages").exists():
            repo = repo / "repo"
        if not (repo / "Packages").exists():
            self.fail("This folder is not an offline pack. Choose the folder that contains Packages.")
            return GLib.SOURCE_REMOVE
        manifest = DEFAULT_MANIFEST
        mf = repo / "manifest.json"
        if mf.exists():
            try:
                manifest = json.loads(mf.read_text())
            except Exception:  # noqa: BLE001
                pass
        self.repo = repo.resolve()
        self.manifest = manifest
        self.build_list()
        self.stack.set_visible_child_name("apps")
        return GLib.SOURCE_REMOVE

    def fail(self, message):
        self.stack.set_visible_child_name("welcome")
        self.refresh_welcome()
        self.toasts.add_toast(Adw.Toast.new(message))
        return GLib.SOURCE_REMOVE

    # ---------- app list ----------
    def build_list(self):
        child = self.list_box.get_first_child()
        while child:
            nxt = child.get_next_sibling()
            self.list_box.remove(child)
            child = nxt
        self.checks, self.pending = {}, []
        groups = {}
        for app in self.manifest["apps"]:
            cat = app.get("category", "Apps")
            if cat not in groups:
                groups[cat] = Adw.PreferencesGroup(title=cat)
                self.list_box.append(groups[cat])
            row = Adw.ActionRow(title=GLib.markup_escape_text(app["name"]),
                                subtitle=GLib.markup_escape_text(app.get("description", "")))
            row.add_prefix(Gtk.Image.new_from_icon_name(
                ICONS.get(cat, "application-x-executable-symbolic")))
            if is_installed(app["package"]):
                tag = Gtk.Label(label="Installed", valign=Gtk.Align.CENTER)
                tag.add_css_class("success")
                row.add_suffix(tag)
            else:
                check = Gtk.CheckButton(valign=Gtk.Align.CENTER)
                check.connect("toggled", lambda *_: self.update_buttons())
                row.add_suffix(check)
                row.set_activatable_widget(check)
                self.checks[app["package"]] = check
                self.pending.append(app["package"])
            groups[cat].add(row)
        self.update_buttons()

    def selected(self):
        return [p for p, c in self.checks.items() if c.get_active()]

    def update_buttons(self):
        n = len(self.selected())
        self.install_sel_btn.set_label(f"Install selected ({n})" if n else "Install selected")
        self.install_sel_btn.set_sensitive(n > 0)
        self.install_all_btn.set_sensitive(bool(self.pending))
        self.select_btn.set_sensitive(bool(self.pending))
        self.select_btn.set_label("Clear selection" if n and n == len(self.pending) else "Select all")

    def on_select_all(self, _btn):
        everything = len(self.selected()) == len(self.pending)
        for c in self.checks.values():
            c.set_active(not everything)

    # ---------- installing ----------
    def start_install(self, pkgs):
        if not pkgs:
            return
        script = APP_DIR / "offline-install.sh"
        if not script.exists():  # running from source: use the embedded copy
            CACHE.mkdir(parents=True, exist_ok=True)
            script = CACHE / "offline-install.sh"
            script.write_text(INSTALL_SCRIPT)
            script.chmod(0o700)
        cmd = ["pkexec", "/bin/bash", str(script), str(self.repo), *pkgs]

        self.inst_page.set_icon_name(None)
        self.inst_page.set_title(f"Installing {len(pkgs)} app{'s' if len(pkgs) != 1 else ''}")
        self.inst_page.set_description("Keep this window open until it finishes.")
        self.status.set_label("Waiting for your password")
        self.log_buf.set_text("")
        self.progress.set_visible(True)
        self.done_btn.set_visible(False)
        self.stack.set_visible_child_name("install")
        self.pulse_id = GLib.timeout_add(120, self._pulse)
        threading.Thread(target=self._run, args=(cmd,), daemon=True).start()

    def _pulse(self):
        self.progress.pulse()
        return GLib.SOURCE_CONTINUE

    def _run(self, cmd):
        try:
            p = subprocess.Popen(cmd, stdout=subprocess.PIPE,
                                 stderr=subprocess.STDOUT, text=True, bufsize=1)
            for line in p.stdout:
                GLib.idle_add(self.on_line, line.rstrip())
            code = p.wait()
        except Exception as e:  # noqa: BLE001
            GLib.idle_add(self.on_line, str(e))
            code = 1
        GLib.idle_add(self.on_done, code)

    def on_line(self, line):
        self.log_buf.insert(self.log_buf.get_end_iter(), line + "\n")
        mark = self.log_buf.create_mark(None, self.log_buf.get_end_iter(), False)
        self.log_view.scroll_to_mark(mark, 0, False, 0, 0)
        self.log_buf.delete_mark(mark)
        for key, text in (("Unpacking", "Unpacking"), ("Setting up", "Setting up")):
            if line.startswith(key):
                self.status.set_label(f"{text} {line.split(' ')[1]}")
        return GLib.SOURCE_REMOVE

    def on_done(self, code):
        if self.pulse_id:
            GLib.source_remove(self.pulse_id)
            self.pulse_id = None
        self.progress.set_visible(False)
        self.done_btn.set_visible(True)
        if code == 0:
            self.inst_page.set_icon_name("emblem-ok-symbolic")
            self.inst_page.set_title("Installed")
            self.inst_page.set_description("Find your new apps in the app menu.")
            self.status.set_label("")
        elif code in (126, 127):
            self.inst_page.set_icon_name("dialog-warning-symbolic")
            self.inst_page.set_title("Not installed")
            self.inst_page.set_description("The password was not accepted or the request was cancelled. Try again.")
        else:
            self.inst_page.set_icon_name("dialog-error-symbolic")
            self.inst_page.set_title("Install failed")
            self.inst_page.set_description("Open Details to see what went wrong.")
        return GLib.SOURCE_REMOVE

    def on_back(self, _btn):
        self.build_list()
        self.stack.set_visible_child_name("apps")


class App(Adw.Application):
    def __init__(self):
        super().__init__(application_id=APP_ID)

    def do_activate(self):
        win = self.props.active_window or Window(self)
        win.present()


def install_shortcut():
    d = Path(GLib.get_user_data_dir()) / "applications"
    d.mkdir(parents=True, exist_ok=True)
    target = Path(__file__).resolve()
    (d / "offline-store.desktop").write_text(
        "[Desktop Entry]\n"
        "Type=Application\n"
        "Name=Offline Store\n"
        "Comment=Install apps without internet\n"
        f'Exec=python3 "{target}"\n'
        "Icon=system-software-install\n"
        "Terminal=false\n"
        "Categories=System;PackageManager;\n"
    )
    print("Done. Search for 'Offline Store' in your app menu.")


if __name__ == "__main__":
    if "--install-shortcut" in sys.argv:
        install_shortcut()
        sys.exit(0)
    sys.exit(App().run([sys.argv[0]]))
