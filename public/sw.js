/* Only public shell assets are cached. Auth, API, documents and dashboards stay network-only. */
const SHELL = "pinnaa-public-shell-v1";
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(["/offline.html", "/pinnaa-app.svg"]))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("pinnaa-public-shell-") && k !== SHELL)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || event.request.method !== "GET")
    return;
  if (["/offline.html", "/pinnaa-app.svg"].includes(url.pathname)) {
    event.respondWith(
      caches
        .match(event.request)
        .then((cached) => cached || fetch(event.request)),
    );
    return;
  }
  if (event.request.mode === "navigate" && !url.pathname.startsWith("/api/"))
    event.respondWith(
      fetch(event.request).catch(
        async () => (await caches.match("/offline.html")) || Response.error(),
      ),
    );
});
self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
    if (!payload || typeof payload !== "object") payload = {};
  } catch {
    /* Never render untrusted push text. */
  }
  let target = "/dashboard/updates";
  try {
    const url = new URL(payload.url || target, self.location.origin);
    if (
      url.origin === self.location.origin &&
      (url.pathname === "/dashboard" || url.pathname.startsWith("/dashboard/"))
    )
      target = url.pathname + url.search;
  } catch {
    /* Use the safe default. */
  }
  event.waitUntil(
    self.registration.showNotification("Pinnaa update", {
      body: "Open your secure workspace to view an update.",
      icon: "/pinnaa-app.svg",
      tag:
        typeof payload.tag === "string"
          ? payload.tag.slice(0, 100)
          : "pinnaa-update",
      data: { url: target },
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  let target = new URL("/dashboard/updates", self.location.origin);
  try {
    const candidate = new URL(
      event.notification.data?.url || target,
      self.location.origin,
    );
    if (
      candidate.origin === self.location.origin &&
      (candidate.pathname === "/dashboard" ||
        candidate.pathname.startsWith("/dashboard/"))
    )
      target = candidate;
  } catch {}
  event.waitUntil(self.clients.openWindow(target.href));
});
