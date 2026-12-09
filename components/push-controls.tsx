"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { useWorkspaceResource } from "@/lib/use-workspace-resource";
import { ActionFeedback } from "./action-feedback";

export function PushControls({ onChanged }: { onChanged?: () => void }) {
  const capabilities = useWorkspaceResource<{
    configured: boolean;
    publicKey: string;
  }>("push/capabilities");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  async function enable() {
    if (!capabilities.data?.configured || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !("Notification" in window)
      )
        throw Error(
          "This browser does not support Web Push. Your in-app updates are still available.",
        );
      const permission = await Notification.requestPermission();
      if (permission !== "granted")
        throw Error(
          "Notifications were not enabled. You can keep using in-app updates.",
        );
      const registration = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const raw = capabilities.data.publicKey
        .replaceAll("-", "+")
        .replaceAll("_", "/");
      const bytes = Uint8Array.from(
        atob(raw + "=".repeat((4 - (raw.length % 4)) % 4)),
        (c) => c.charCodeAt(0),
      );
      const subscription =
        (await registration.pushManager.getSubscription()) ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: bytes,
        }));
      const json = subscription.toJSON();
      const result = await api<{ message: string }>("push/subscriptions", {
        endpoint: subscription.endpoint,
        keys: json.keys,
        consent: true,
      });
      setMessage(result.message);
      onChanged?.();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Notifications could not be enabled.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function disable() {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const registration =
        "serviceWorker" in navigator
          ? await navigator.serviceWorker.getRegistration("/")
          : undefined;
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await api("push/subscriptions/revoke", {
          endpoint: subscription.endpoint,
        });
        await subscription.unsubscribe();
      }
      setMessage("Notifications disconnected on this browser.");
      onChanged?.();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not disconnect this browser.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <h3>This browser</h3>
      <ActionFeedback
        busy={busy}
        pending="Updating browser notifications…"
        error={error || capabilities.error}
        message={message}
        onDismiss={() => {
          setError("");
          setMessage("");
          capabilities.dismiss();
        }}
      />
      <p>Notification previews are generic. Sign in to view private updates.</p>
      {capabilities.data && !capabilities.data.configured && (
        <p>
          Browser delivery is awaiting Pinnaa’s notification configuration.
          In-app updates remain available.
        </p>
      )}
      <div className="pw-inline-actions">
        <button
          type="button"
          className="pw-button quiet"
          onClick={enable}
          disabled={busy || !capabilities.data?.configured}
        >
          Enable notifications
        </button>
        <button
          type="button"
          className="pw-button quiet"
          onClick={disable}
          disabled={busy}
        >
          Disconnect this browser
        </button>
      </div>
    </section>
  );
}
