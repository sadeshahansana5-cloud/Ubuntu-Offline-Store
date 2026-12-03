import type { OfflineApp } from "@/data/offline-apps";

export function UbuntuLogo({ className = "size-11" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <circle cx="32" cy="32" r="31" fill="var(--ubuntu-orange)" />
      <circle cx="32" cy="32" r="14.5" fill="none" stroke="var(--foreground)" strokeWidth="4.8" strokeDasharray="24 6.5" strokeDashoffset="3.2" />
      <circle cx="17.2" cy="32" r="4.5" fill="var(--foreground)" stroke="var(--ubuntu-orange)" strokeWidth="2.2" />
      <circle cx="39.4" cy="19.2" r="4.5" fill="var(--foreground)" stroke="var(--ubuntu-orange)" strokeWidth="2.2" />
      <circle cx="39.4" cy="44.8" r="4.5" fill="var(--foreground)" stroke="var(--ubuntu-orange)" strokeWidth="2.2" />
    </svg>
  );
}

export function UbuntuEmblemWhite({ className = "size-14" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <circle cx="32" cy="32" r="16.5" fill="none" stroke="currentColor" strokeWidth="5.2" strokeDasharray="27 7.5" strokeDashoffset="3.5" />
      <circle cx="15.2" cy="32" r="5" fill="currentColor" />
      <circle cx="40.4" cy="17.5" r="5" fill="currentColor" />
      <circle cx="40.4" cy="46.5" r="5" fill="currentColor" />
    </svg>
  );
}

export function OfflineAppIcon({ appId }: { appId: OfflineApp["id"] }) {
  return (
    <img
      src={`./icons/${appId}.png`}
      alt=""
      aria-hidden="true"
      draggable={false}
      className="size-11 shrink-0 object-contain drop-shadow-md"
    />
  );
}
