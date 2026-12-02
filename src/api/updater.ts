import { getVersion } from "@tauri-apps/api/app";
import { relaunch } from "@tauri-apps/plugin-process";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { isTauriRuntime } from "./vault";

export interface AvailableUpdate {
  version: string;
  currentVersion: string;
  body?: string;
  raw: Update;
}

export async function getAppVersion(): Promise<string> {
  if (!isTauriRuntime()) return "0.1.3";
  try {
    return await getVersion();
  } catch {
    return "0.1.3";
  }
}

export async function checkForAppUpdate(): Promise<AvailableUpdate | null> {
  if (!isTauriRuntime()) return null;
  const update = await check();
  if (!update) return null;
  return {
    version: update.version,
    currentVersion: update.currentVersion,
    body: update.body,
    raw: update,
  };
}

export async function installAppUpdate(
  update: AvailableUpdate,
  onProgress?: (percent: number | null) => void
): Promise<void> {
  let contentLength = 0;
  let downloaded = 0;

  await update.raw.downloadAndInstall((event) => {
    if (event.event === "Started") {
      contentLength = event.data.contentLength ?? 0;
      onProgress?.(contentLength > 0 ? 0 : null);
    } else if (event.event === "Progress") {
      downloaded += event.data.chunkLength;
      if (contentLength > 0) {
        onProgress?.(Math.min(100, Math.round((downloaded / contentLength) * 100)));
      }
    } else if (event.event === "Finished") {
      onProgress?.(100);
    }
  });

  // On Windows passive NSIS installs exit & relaunch automatically; on Linux/macOS relaunch explicitly.
  await relaunch();
}
