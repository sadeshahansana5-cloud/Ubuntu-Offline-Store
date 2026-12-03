export type AppCategoryId = "all" | "audio-video" | "images" | "documents" | "utilities";

export interface OfflineApp {
  id: "vlc" | "audacious" | "audacity" | "eog" | "evince";
  package: string;
  name: string;
  description: string;
  sizeLabel: string;
  sizeMb: number;
  category: Exclude<AppCategoryId, "all">;
  packageFile: string;
  defaultSelected: boolean;
}

export interface StoreCategory {
  id: AppCategoryId;
  label: string;
}

export const STORE_CATEGORIES: StoreCategory[] = [
  { id: "all", label: "All Apps" },
  { id: "audio-video", label: "Audio & Video" },
  { id: "images", label: "Images" },
  { id: "documents", label: "Documents" },
  { id: "utilities", label: "Utilities" },
];

export const OFFLINE_APPS: OfflineApp[] = [
  { id: "vlc", package: "vlc", name: "VLC Media Player", description: "Plays almost any video and audio format (MP4, MKV, AVI, MOV, WebM, FLV, DVD...).", sizeLabel: "Included", sizeMb: 0, category: "audio-video", packageFile: "vlc", defaultSelected: true },
  { id: "audacious", package: "audacious", name: "Audacious", description: "Lightweight, fast music player.", sizeLabel: "Included", sizeMb: 0, category: "audio-video", packageFile: "audacious", defaultSelected: true },
  { id: "audacity", package: "audacity", name: "Audacity", description: "Popular audio recorder and editor.", sizeLabel: "Included", sizeMb: 0, category: "audio-video", packageFile: "audacity", defaultSelected: false },
  { id: "eog", package: "eog", name: "Eye of GNOME", description: "Simple image viewer for JPG, PNG, GIF, WebP and SVG.", sizeLabel: "Included", sizeMb: 0, category: "images", packageFile: "eog", defaultSelected: false },
  { id: "evince", package: "evince", name: "Evince", description: "PDF and document viewer.", sizeLabel: "Included", sizeMb: 0, category: "documents", packageFile: "evince", defaultSelected: false },
];

export const DEFAULT_SELECTED_IDS = OFFLINE_APPS.filter((app) => app.defaultSelected).map((app) => app.id);
