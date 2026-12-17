"use client";

import { useEffect } from "react";

/** Registra el service worker solo en producción. */
export function RegistrarServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch(() => {
        // Si falla, la aplicación sigue funcionando sin modo sin conexión.
      });
  }, []);

  return null;
}
