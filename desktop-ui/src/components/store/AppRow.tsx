import { Check } from "lucide-react";
import { motion } from "framer-motion";
import type { OfflineApp } from "@/data/offline-apps";
import { OfflineAppIcon } from "./AppIcons";

export interface InstallProgress {
  stage: string;
}

interface AppRowProps {
  app: OfflineApp;
  selected: boolean;
  installed: boolean;
  progress: InstallProgress | undefined;
  disabled: boolean;
  onToggle: (id: OfflineApp["id"]) => void;
}

export function AppRow({ app, selected, installed, progress, disabled, onToggle }: AppRowProps) {
  const isInstalling = progress !== undefined;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8, scale: 0.98 }}
      transition={{ type: "spring", stiffness: 380, damping: 30 }}
      whileHover={{ scale: disabled ? 1 : 1.006 }}
      whileTap={{ scale: disabled ? 1 : 0.995 }}
      role="checkbox"
      aria-checked={selected}
      aria-disabled={disabled}
      tabIndex={disabled ? -1 : 0}
      onClick={() => !disabled && onToggle(app.id)}
      onKeyDown={(event) => {
        if (!disabled && (event.key === " " || event.key === "Enter")) {
          event.preventDefault();
          onToggle(app.id);
        }
      }}
      className={`group relative cursor-pointer select-none overflow-hidden rounded-xl border px-4 py-3.5 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-5 ${
        selected
          ? "store-selected-row"
          : "border-border/80 bg-store-card/85 hover:border-border hover:bg-store-card-hover"
      } ${disabled && !isInstalling ? "cursor-default opacity-80" : ""}`}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <motion.div
            animate={isInstalling ? { scale: [1, 1.06, 1] } : { scale: 1 }}
            transition={isInstalling ? { repeat: Infinity, duration: 1.2 } : { duration: 0.2 }}
          >
            <OfflineAppIcon appId={app.id} />
          </motion.div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="truncate text-base font-bold text-foreground sm:text-[17px]">{app.name}</h3>
              {installed && !isInstalling && (
                <motion.span
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="inline-flex items-center gap-1 rounded-full bg-store-success/15 px-2 py-0.5 text-[11px] font-medium text-store-success"
                >
                  <Check className="size-3 stroke-[2.6]" />
                  Installed
                </motion.span>
              )}
            </div>
            <p className="truncate text-xs text-muted-foreground sm:text-sm">
              {isInstalling ? progress.stage : app.description}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-4 sm:gap-5">
          <span className="font-mono text-xs text-muted-foreground sm:text-sm">
            {isInstalling ? "•••" : app.sizeLabel}
          </span>
          <motion.span
            animate={{ scale: selected ? [0.86, 1.08, 1] : 1 }}
            transition={{ duration: 0.2 }}
            className={`flex size-6 items-center justify-center rounded-md border transition-colors duration-150 ${
              selected
                ? "border-store-indigo bg-store-indigo text-foreground shadow-sm"
                : "border-muted-foreground/45 bg-transparent group-hover:border-muted-foreground/80"
            }`}
          >
            {selected && (
              <motion.svg viewBox="0 0 16 16" className="size-4" initial={false}>
                <motion.path
                  d="M3.5 8.2 L6.8 11.4 L12.8 4.8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                />
              </motion.svg>
            )}
          </motion.span>
        </div>
      </div>

      {isInstalling && (
        <div className="relative mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <motion.div
            className="store-progress-bar relative h-full w-2/5 rounded-full"
            initial={{ x: "-105%" }}
            animate={{ x: "265%" }}
            transition={{ ease: "linear", duration: 1.35, repeat: Infinity }}
          >
            <span className="store-shimmer-overlay absolute inset-y-0 w-1/2" />
          </motion.div>
        </div>
      )}
    </motion.div>
  );
}
