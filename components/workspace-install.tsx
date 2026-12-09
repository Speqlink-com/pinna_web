"use client";
import { useEffect } from "react";

export function WorkspaceInstall() {
  useEffect(() => {
    if (window.isSecureContext && "serviceWorker" in navigator)
      void navigator.serviceWorker.register("/sw.js").catch(() => {
        /* The browser's normal online experience remains usable. */
      });
  }, []);
  return null;
}
