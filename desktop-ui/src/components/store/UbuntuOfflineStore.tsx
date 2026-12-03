import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Box, Check, Download, Info, Loader2 } from "lucide-react";
import {
  DEFAULT_SELECTED_IDS,
  OFFLINE_APPS,
  type AppCategoryId,
  type OfflineApp,
} from "@/data/offline-apps";
import { StoreHeader } from "./StoreHeader";
import { StoreSidebar } from "./StoreSidebar";
import { AppRow, type InstallProgress } from "./AppRow";

export function UbuntuOfflineStore() {
  const [activeCategory, setActiveCategory] = useState<AppCategoryId>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<OfflineApp["id"][]>(DEFAULT_SELECTED_IDS);
  const [installedIds, setInstalledIds] = useState<OfflineApp["id"][]>([]);
  const [progressMap, setProgressMap] = useState<Partial<Record<OfflineApp["id"], InstallProgress>>>({});
  const [isInstalling, setIsInstalling] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [architecture, setArchitecture] = useState("Ubuntu");
  const [installError, setInstallError] = useState("");
  const [installSuccess, setInstallSuccess] = useState("");

  useEffect(() => {
    let active = true;
    const api = window.offlineStore;
    if (!api) {
      setInstallError("The desktop installer bridge is unavailable.");
      return;
    }
    void Promise.all([api.getInstalledPackages(), api.getWindowState(), api.getArchitecture()]).then(
      ([packages, maximized, arch]) => {
        if (!active) return;
        setInstalledIds(OFFLINE_APPS.filter((app) => packages.includes(app.package)).map((app) => app.id));
        setIsMaximized(maximized);
        setArchitecture(arch);
      },
    );
    const unsubscribeStage = api.onInstallStage((stage) => {
      setProgressMap((prev) => Object.fromEntries(Object.entries(prev).map(([id]) => [id, { stage }])) as Partial<Record<OfflineApp["id"], InstallProgress>>);
    });
    const unsubscribeWindow = api.onWindowState(setIsMaximized);
    return () => {
      active = false;
      unsubscribeStage();
      unsubscribeWindow();
    };
  }, []);

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return OFFLINE_APPS.filter((app) => {
      const matchesCategory = activeCategory === "all" || app.category === activeCategory;
      const matchesQuery = q.length === 0 || app.name.toLowerCase().includes(q) || app.description.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [activeCategory, searchQuery]);

  const toggleApp = (id: OfflineApp["id"]) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const runInstall = async (targets: OfflineApp["id"][]) => {
    const api = window.offlineStore;
    if (isInstalling || targets.length === 0) return;
    if (!api) {
      setInstallError("The desktop installer bridge is unavailable. Please use the Ubuntu AppImage build.");
      return;
    }
    setInstallError("");
    setInstallSuccess("");
    setIsInstalling(true);
    setProgressMap(Object.fromEntries(targets.map((id) => [id, { stage: "Waiting for administrator approval" }])) as Partial<Record<OfflineApp["id"], InstallProgress>>);
    try {
      const packages = targets.map((id) => OFFLINE_APPS.find((app) => app.id === id)!.package);
      const result = await api.installPackages(packages);
      if (!result.success) throw new Error(result.error || "The offline installation failed.");
      const installed = await api.getInstalledPackages();
      setInstalledIds(OFFLINE_APPS.filter((app) => installed.includes(app.package)).map((app) => app.id));
      setInstallSuccess(`${targets.map((id) => OFFLINE_APPS.find((app) => app.id === id)!.name).join(", ")} installed successfully.`);
    } catch (error) {
      setInstallError(error instanceof Error ? error.message : String(error));
    } finally {
      setProgressMap({});
      setIsInstalling(false);
    }
  };

  const handleInstallSelected = () => void runInstall(selectedIds);
  const handleInstallAll = () => {
    const allIds = OFFLINE_APPS.map((app) => app.id);
    setSelectedIds(allIds);
    void runInstall(allIds);
  };

  const allInstalled = OFFLINE_APPS.every((app) => installedIds.includes(app.id));
  const statusText = isInstalling ? "Installing..." : installError ? "Installation issue" : installSuccess ? "Installation complete" : allInstalled ? "All Installed" : "Ready to Install";
  const selectedCount = selectedIds.length;

  return (
    <div className="flex min-h-screen w-full flex-col bg-store-surface text-foreground">
      <motion.div
        initial={{ opacity: 0, scale: 0.985 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="flex min-h-screen w-full flex-col overflow-hidden bg-store-surface"
      >
        <StoreHeader
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          isMaximized={isMaximized}
          onToggleMaximize={async () => {
            const next = await window.offlineStore?.toggleMaximize();
            if (typeof next === "boolean") setIsMaximized(next);
          }}
        />

        <div className="flex flex-1 flex-col md:flex-row">
          <StoreSidebar activeCategory={activeCategory} onSelectCategory={setActiveCategory} />

          <main className="flex min-w-0 flex-1 flex-col justify-between bg-store-surface">
            <div className="flex flex-1 flex-col px-5 pt-6 pb-5 sm:px-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <motion.div whileHover={{ scale: 1.06 }} className="store-download-badge flex size-12 shrink-0 items-center justify-center rounded-full text-foreground">
                    <Download className="size-6 stroke-[2.2]" />
                  </motion.div>
                  <div>
                    <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-[28px]">Offline Applications</h2>
                    <p className="text-sm text-muted-foreground">Install software without an internet connection</p>
                  </div>
                </div>

                <motion.div layout className="store-status-pill inline-flex items-center gap-2.5 rounded-full py-1.5 pr-4 pl-2 text-sm font-medium text-foreground">
                  <span className={`flex size-7 items-center justify-center rounded-full ${installError ? "bg-destructive" : "bg-store-success"} text-foreground shadow-sm`}>
                    {installError ? <AlertCircle className="size-4" /> : isInstalling ? <Loader2 className="size-4 animate-spin stroke-[2.5]" /> : <Check className="size-4 stroke-[2.8]" />}
                  </span>
                  <span>{statusText}</span>
                </motion.div>
              </div>

              {installError && (
                <motion.div initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} role="alert" className="mt-4 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-foreground">
                  {installError}
                </motion.div>
              )}
              {installSuccess && !installError && (
                <motion.div initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} role="status" className="mt-4 rounded-lg border border-store-success/35 bg-store-success/10 px-4 py-3 text-sm text-foreground">
                  {installSuccess}
                </motion.div>
              )}

              <div className="mt-6 flex flex-1 flex-col gap-3">
                <AnimatePresence mode="popLayout">
                  {filteredApps.length > 0 ? filteredApps.map((app) => (
                    <AppRow
                      key={app.id}
                      app={app}
                      selected={selectedIds.includes(app.id)}
                      installed={installedIds.includes(app.id)}
                      progress={progressMap[app.id]}
                      disabled={isInstalling}
                      onToggle={toggleApp}
                    />
                  )) : (
                    <motion.div key="empty-search" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border py-14 text-center">
                      <p className="text-base font-medium text-foreground">No matching applications</p>
                      <p className="mt-1 text-sm text-muted-foreground">Try a different search term or switch back to All Apps.</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border bg-store-header/70 px-5 py-4 sm:px-8">
              <div className="flex items-center gap-2.5 text-xs text-muted-foreground sm:text-sm">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-store-indigo/85 text-foreground"><Info className="size-3.5 stroke-[2.5]" /></span>
                <span>Local offline repository • Ubuntu 24.04 • {architecture} • {selectedCount} selected</span>
              </div>

              <div className="flex w-full items-center justify-end gap-3 sm:w-auto">
                <motion.button
                  type="button"
                  whileHover={{ scale: selectedCount > 0 && !isInstalling ? 1.02 : 1 }}
                  whileTap={{ scale: selectedCount > 0 && !isInstalling ? 0.98 : 1 }}
                  disabled={selectedCount === 0 || isInstalling}
                  onClick={handleInstallSelected}
                  className="store-primary-btn inline-flex flex-1 items-center justify-center gap-2.5 rounded-xl px-5 py-2.5 text-sm font-semibold text-foreground transition-all disabled:cursor-not-allowed disabled:opacity-45 sm:flex-initial sm:px-6"
                >
                  {isInstalling ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4 stroke-[2.3]" />}
                  <span>Install Selected ({selectedCount})</span>
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ scale: !isInstalling ? 1.02 : 1 }}
                  whileTap={{ scale: !isInstalling ? 0.98 : 1 }}
                  disabled={isInstalling || allInstalled}
                  onClick={handleInstallAll}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-input bg-secondary px-5 py-2.5 text-sm font-semibold text-secondary-foreground transition-colors hover:bg-store-card-hover disabled:cursor-not-allowed disabled:opacity-45 sm:flex-initial sm:px-5"
                >
                  <Box className="size-4" />
                  <span>Install All</span>
                </motion.button>
              </div>
            </footer>
          </main>
        </div>
      </motion.div>
    </div>
  );
}
