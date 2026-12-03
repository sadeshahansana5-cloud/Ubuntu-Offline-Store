#!/usr/bin/env python3
import json
import os
import subprocess
import threading
import shutil
import tempfile
import tkinter as tk
from tkinter import messagebox, ttk
from pathlib import Path

APP_NAME = "Ubuntu Offline Store"

def resource_root():
    appdir = os.environ.get("APPDIR")
    if appdir:
        return Path(appdir) / "usr/share/ubuntu-offline-store"
    if getattr(__import__("sys"), "frozen", False):
        return Path(__import__("sys").executable).resolve().parent.parent / "share/ubuntu-offline-store"
    return Path(__file__).resolve().parents[1]

ROOT = resource_root()
CATALOG = ROOT / "catalog.json"
REPO = ROOT / "repo"
INSTALLER = ROOT / "offline-install.sh"

class StoreApp:
    def __init__(self, root):
        self.root = root
        self.root.title(APP_NAME)
        self.root.geometry("980x700")
        self.root.minsize(760, 560)
        self.root.configure(bg="#0b1220")
        self.selected = {}
        self.apps = json.loads(CATALOG.read_text(encoding="utf-8"))["apps"]
        self.search_var = tk.StringVar()
        self.category_var = tk.StringVar(value="All")
        self.status_var = tk.StringVar(value="Ready to install offline apps")
        self._style()
        self._build()
        self.render_apps()

    def _style(self):
        style = ttk.Style()
        style.theme_use("clam")
        style.configure("TFrame", background="#0b1220")
        style.configure("Card.TFrame", background="#111c2e")
        style.configure("TLabel", background="#0b1220", foreground="#e8eef8", font=("Ubuntu", 10))
        style.configure("Muted.TLabel", background="#0b1220", foreground="#91a2ba", font=("Ubuntu", 9))
        style.configure("Title.TLabel", background="#0b1220", foreground="#ffffff", font=("Ubuntu", 23, "bold"))
        style.configure("CardTitle.TLabel", background="#111c2e", foreground="#ffffff", font=("Ubuntu", 12, "bold"))
        style.configure("CardText.TLabel", background="#111c2e", foreground="#a9b8cc", font=("Ubuntu", 9))
        style.configure("TEntry", fieldbackground="#17243a", foreground="#ffffff", insertcolor="#ffffff")
        style.configure("TCombobox", fieldbackground="#17243a", foreground="#ffffff")
        style.configure("TCheckbutton", background="#111c2e", foreground="#e8eef8")
        style.map("TCheckbutton", background=[("active", "#111c2e")])
        style.configure("Primary.TButton", background="#2878f0", foreground="#ffffff",
                        font=("Ubuntu", 10, "bold"), padding=(16, 10), borderwidth=0)
        style.map("Primary.TButton", background=[("active", "#4590ff"), ("disabled", "#33445e")])
        style.configure("Secondary.TButton", background="#1b2b43", foreground="#e8eef8",
                        padding=(12, 9), borderwidth=0)
        style.map("Secondary.TButton", background=[("active", "#2a3d59")])

    def _build(self):
        outer = ttk.Frame(self.root, padding=(26, 22))
        outer.pack(fill="both", expand=True)

        top = ttk.Frame(outer)
        top.pack(fill="x")
        ttk.Label(top, text="Ubuntu Offline Store", style="Title.TLabel").pack(anchor="w")
        ttk.Label(top, text="Your essential apps. One download. No internet required to install.",
                  style="Muted.TLabel").pack(anchor="w", pady=(5, 17))

        banner = tk.Frame(outer, bg="#142844", padx=16, pady=13)
        banner.pack(fill="x", pady=(0, 16))
        tk.Label(banner, text="OFFLINE INSTALLER", bg="#142844", fg="#68a8ff",
                 font=("Ubuntu", 9, "bold")).pack(anchor="w")
        tk.Label(banner, text="Applications are included in this AppImage package.",
                 bg="#142844", fg="#e5efff", font=("Ubuntu", 10)).pack(anchor="w", pady=(3, 0))

        controls = ttk.Frame(outer)
        controls.pack(fill="x", pady=(0, 12))
        self.search = ttk.Entry(controls, textvariable=self.search_var)
        self.search.pack(side="left", fill="x", expand=True, ipady=7)
        self.search.insert(0, "")
        self.search_var.trace_add("write", lambda *_: self.render_apps())
        categories = ["All"] + sorted({a["category"] for a in self.apps})
        self.category = ttk.Combobox(controls, textvariable=self.category_var,
                                     values=categories, state="readonly", width=16)
        self.category.pack(side="left", padx=(10, 0), ipady=5)
        self.category.bind("<<ComboboxSelected>>", lambda *_: self.render_apps())

        footer = ttk.Frame(outer)
        footer.pack(side="bottom", fill="x", pady=(14, 0))
        ttk.Label(footer, textvariable=self.status_var, style="Muted.TLabel").pack(side="left")
        ttk.Button(footer, text="Install Selected", style="Primary.TButton",
                   command=self.install_selected).pack(side="right")
        ttk.Button(footer, text="Install All", style="Secondary.TButton",
                   command=self.install_all).pack(side="right", padx=(0, 9))

        self.list_canvas = tk.Canvas(outer, bg="#0b1220", highlightthickness=0)
        scrollbar = ttk.Scrollbar(outer, orient="vertical", command=self.list_canvas.yview)
        self.list_canvas.configure(yscrollcommand=scrollbar.set)
        scrollbar.pack(side="right", fill="y")
        self.list_canvas.pack(side="left", fill="both", expand=True)
        self.cards = ttk.Frame(self.list_canvas)
        self.canvas_window = self.list_canvas.create_window((0, 0), window=self.cards, anchor="nw")
        self.cards.bind("<Configure>", lambda _: self.list_canvas.configure(
            scrollregion=self.list_canvas.bbox("all")))
        self.list_canvas.bind("<Configure>", lambda e: self.list_canvas.itemconfigure(
            self.canvas_window, width=e.width))

    def render_apps(self):
        for child in self.cards.winfo_children():
            child.destroy()
        query = self.search_var.get().strip().lower()
        category = self.category_var.get()
        shown = 0
        for app in self.apps:
            haystack = " ".join([app["name"], app["category"], app["description"]]).lower()
            if query and query not in haystack:
                continue
            if category != "All" and app["category"] != category:
                continue
            shown += 1
            card = ttk.Frame(self.cards, style="Card.TFrame", padding=(15, 12))
            card.pack(fill="x", pady=5)
            row = ttk.Frame(card, style="Card.TFrame")
            row.pack(fill="x")
            var = self.selected.setdefault(app["package"], tk.BooleanVar(value=False))
            ttk.Checkbutton(row, variable=var).pack(side="left", padx=(0, 10))
            info = ttk.Frame(row, style="Card.TFrame")
            info.pack(side="left", fill="x", expand=True)
            ttk.Label(info, text=app["name"], style="CardTitle.TLabel").pack(anchor="w")
            ttk.Label(info, text=app["description"], style="CardText.TLabel",
                      wraplength=660).pack(anchor="w", pady=(4, 0))
            tk.Label(row, text=app["category"].upper(), bg="#1d3555", fg="#8fc0ff",
                     padx=9, pady=4, font=("Ubuntu", 8, "bold")).pack(side="right", padx=5)
        if shown == 0:
            ttk.Label(self.cards, text="No applications match your search.",
                      style="Muted.TLabel").pack(pady=30)

    def install_all(self):
        self._start_install([a["package"] for a in self.apps])

    def install_selected(self):
        packages = [a["package"] for a in self.apps
                    if self.selected.get(a["package"]) and self.selected[a["package"]].get()]
        if not packages:
            messagebox.showinfo(APP_NAME, "Please select at least one application.")
            return
        self._start_install(packages)

    def _start_install(self, packages):
        if not REPO.is_dir() or not (REPO / "Packages").exists():
            messagebox.showerror(APP_NAME, "Offline package repository is missing.")
            return
        if not messagebox.askyesno(APP_NAME,
            "Install these applications?\n\n" + "\n".join(packages) +
            "\n\nAdministrator permission is required."):
            return
        self.status_var.set("Waiting for administrator permission…")
        threading.Thread(target=self._install_worker, args=(packages,), daemon=True).start()

    def _install_worker(self, packages):
        # Stage files outside the AppImage FUSE mount so pkexec can read them.
        stage = Path(tempfile.mkdtemp(prefix="ubuntu-offline-store-"))
        try:
            stage.chmod(0o755)
            staged_repo = stage / "repo"
            staged_installer = stage / "offline-install.sh"
            self.root.after(0, lambda: self.status_var.set("Preparing offline installer…"))
            shutil.copytree(REPO, staged_repo)
            shutil.copy2(INSTALLER, staged_installer)
            for item in staged_repo.rglob("*"):
                try:
                    item.chmod(0o755 if item.is_dir() else 0o644)
                except OSError:
                    pass
            staged_repo.chmod(0o755)
            staged_installer.chmod(0o755)

            cmd = ["pkexec", "/bin/bash", str(staged_installer), str(staged_repo), *packages]
            result = subprocess.run(cmd, text=True, stdout=subprocess.PIPE,
                                    stderr=subprocess.STDOUT)
            if result.returncode == 0:
                self.root.after(0, lambda: self.status_var.set("Installation completed successfully"))
                self.root.after(0, lambda: messagebox.showinfo(APP_NAME,
                    "Selected applications were installed successfully."))
            else:
                output = result.stdout[-2500:] if result.stdout else "No details returned."
                self.root.after(0, lambda: self.status_var.set("Installation failed"))
                self.root.after(0, lambda: messagebox.showerror(APP_NAME,
                    "Installation failed.\\n\\n" + output))
        except Exception as exc:
            self.root.after(0, lambda: self.status_var.set("Could not start installer"))
            self.root.after(0, lambda: messagebox.showerror(APP_NAME, str(exc)))
        finally:
            shutil.rmtree(stage, ignore_errors=True)

if __name__ == "__main__":
    window = tk.Tk()
    StoreApp(window)
    window.mainloop()
