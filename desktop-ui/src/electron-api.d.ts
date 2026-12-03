export {};

declare global {
  interface Window {
    offlineStore?: {
      installPackages(packages: string[]): Promise<{ success: boolean; error?: string }>;
      getInstalledPackages(): Promise<string[]>;
      getArchitecture(): Promise<string>;
      onInstallStage(callback: (stage: string) => void): () => void;
      minimize(): void;
      close(): void;
      toggleMaximize(): Promise<boolean>;
      getWindowState(): Promise<boolean>;
      onWindowState(callback: (maximized: boolean) => void): () => void;
    };
  }
}
