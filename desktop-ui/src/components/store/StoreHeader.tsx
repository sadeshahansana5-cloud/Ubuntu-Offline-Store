import { Minus, Search, Square, X } from "lucide-react";
import { motion } from "framer-motion";
import { UbuntuLogo } from "./AppIcons";

interface StoreHeaderProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  isMaximized: boolean;
  onToggleMaximize: () => void;
}

export function StoreHeader({ searchQuery, onSearchChange, isMaximized, onToggleMaximize }: StoreHeaderProps) {
  return (
    <header className="store-window-drag relative flex flex-wrap items-center justify-between gap-3 border-b border-border bg-store-header px-5 py-3.5 sm:px-6">
      <div className="flex items-center gap-3.5">
        <motion.div whileHover={{ rotate: 18, scale: 1.05 }} transition={{ type: "spring", stiffness: 360, damping: 20 }}>
          <UbuntuLogo className="size-11 shrink-0 drop-shadow-md sm:size-12" />
        </motion.div>
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Ubuntu Offline Store
          </h1>
          <p className="text-xs font-normal text-muted-foreground sm:text-sm">
            Install. Enjoy. Offline.
          </p>
        </div>
      </div>

      <div className="store-window-no-drag flex w-full items-center gap-4 sm:w-auto sm:flex-1 sm:justify-end">
        <label className="relative flex w-full max-w-xs items-center sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 size-4 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search applications..."
            aria-label="Search applications"
            className="h-10 w-full rounded-full border border-input bg-store-search pr-9 pl-10 text-sm text-foreground placeholder:text-muted-foreground transition-all duration-200 focus:border-store-blue focus:outline-none focus:ring-2 focus:ring-store-blue/35"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
              className="absolute right-3 flex size-5 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          )}
        </label>

        <div className="hidden items-center gap-2.5 self-start pt-0.5 sm:flex" aria-label="Window controls">
          <button
            type="button"
            onClick={() => window.offlineStore?.minimize()}
            aria-label="Minimize"
            className="flex size-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Minus className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleMaximize}
            aria-label={isMaximized ? "Restore window" : "Maximize window"}
            className="flex size-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Square className="size-3" />
          </button>
          <button
            type="button"
            onClick={() => window.offlineStore?.close()}
            aria-label="Close"
            className="flex size-6 items-center justify-center rounded-full bg-store-close text-foreground transition-transform duration-150 hover:scale-105 hover:brightness-110"
          >
            <X className="size-3.5 stroke-[2.5]" />
          </button>
        </div>
      </div>
    </header>
  );
}
