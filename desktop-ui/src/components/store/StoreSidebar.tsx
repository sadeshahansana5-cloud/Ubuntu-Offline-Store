import { FileText, Image as ImageIcon, LayoutGrid, Music, Wrench } from "lucide-react";
import { motion } from "framer-motion";
import { STORE_CATEGORIES, type AppCategoryId } from "@/data/offline-apps";
import { UbuntuEmblemWhite } from "./AppIcons";

interface StoreSidebarProps {
  activeCategory: AppCategoryId;
  onSelectCategory: (category: AppCategoryId) => void;
}

function CategoryIcon({ id }: { id: AppCategoryId }) {
  switch (id) {
    case "all":
      return <LayoutGrid className="size-5 shrink-0" />;
    case "audio-video":
      return <Music className="size-5 shrink-0" />;
    case "images":
      return <ImageIcon className="size-5 shrink-0" />;
    case "documents":
      return <FileText className="size-5 shrink-0" />;
    case "utilities":
      return <Wrench className="size-5 shrink-0" />;
  }
}

export function StoreSidebar({ activeCategory, onSelectCategory }: StoreSidebarProps) {
  return (
    <>
      {/* Mobile horizontal category tabs */}
      <nav
        aria-label="Application categories"
        className="flex gap-2 overflow-x-auto border-b border-border bg-store-sidebar px-4 py-2.5 md:hidden"
      >
        {STORE_CATEGORIES.map((category) => {
          const active = activeCategory === category.id;
          return (
            <button
              key={category.id}
              type="button"
              onClick={() => onSelectCategory(category.id)}
              className={`relative flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                active ? "text-foreground" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mobile-category-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="store-nav-active absolute inset-0 rounded-lg"
                />
              )}
              <span className="relative z-10 flex items-center gap-2">
                <CategoryIcon id={category.id} />
                {category.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Desktop vertical sidebar */}
      <aside className="hidden w-56 shrink-0 flex-col justify-between border-r border-border bg-store-sidebar md:flex lg:w-60">
        <nav aria-label="Application categories" className="flex flex-col gap-1.5 pt-4 pr-3">
          {STORE_CATEGORIES.map((category) => {
            const active = activeCategory === category.id;
            return (
              <button
                key={category.id}
                type="button"
                onClick={() => onSelectCategory(category.id)}
                className={`group relative flex items-center gap-3.5 rounded-r-xl py-3 pr-4 pl-5 text-left text-[15px] font-medium transition-colors ${
                  active ? "text-foreground" : "text-foreground/85 hover:bg-muted/40 hover:text-foreground"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="desktop-category-pill"
                    transition={{ type: "spring", stiffness: 400, damping: 32 }}
                    className="store-nav-active absolute inset-0 rounded-r-xl"
                  />
                )}
                <span className="relative z-10 flex items-center gap-3.5">
                  <CategoryIcon id={category.id} />
                  <span>{category.label}</span>
                </span>
              </button>
            );
          })}
        </nav>

        {/* Bottom glowing Ubuntu 24.04 LTS wave card */}
        <div className="store-sidebar-banner relative overflow-hidden border-t border-border/60 px-5 py-8 text-center">
          <svg
            viewBox="0 0 240 160"
            className="store-wave-float pointer-events-none absolute inset-0 size-full opacity-40"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M0 120 C 55 75, 110 145, 175 88 C 205 62, 225 58, 240 48 L240 160 L0 160 Z"
              fill="var(--store-indigo)"
              fillOpacity="0.35"
            />
            <path
              d="M0 142 C 70 95, 130 155, 240 82 L240 160 L0 160 Z"
              fill="var(--store-purple)"
              fillOpacity="0.45"
            />
          </svg>
          <div className="relative z-10 flex flex-col items-center">
            <motion.div whileHover={{ rotate: 15 }} transition={{ type: "spring", stiffness: 260, damping: 18 }}>
              <UbuntuEmblemWhite className="size-16 text-foreground drop-shadow-lg" />
            </motion.div>
            <p className="mt-2.5 text-sm font-bold tracking-tight text-foreground">Ubuntu 24.04 LTS</p>
            <p className="mt-0.5 text-xs text-muted-foreground">Offline Store</p>
          </div>
        </div>
      </aside>
    </>
  );
}