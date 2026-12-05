"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { PremiumIcon } from "./premium-icon";
type Summary = { unreadMessages: number; unreadNotifications: number };
type Notice = {
  id: number;
  title: string;
  body: string;
  href: string;
  read_at: string | null;
};
export function WorkspaceInbox({
  base = "/dashboard",
  preview = false,
  admin = false,
}: {
  base?: string;
  preview?: boolean;
  admin?: boolean;
}) {
  const [summary, setSummary] = useState<Summary>({
      unreadMessages: 0,
      unreadNotifications: 0,
    }),
    [notices, setNotices] = useState<Notice[]>([]),
    [error, setError] = useState(""),
    [next, setNext] = useState<number | null>(null),
    [busy, setBusy] = useState(false);
  const panel = useRef<HTMLDetailsElement>(null);
  const href = (part: string) =>
    preview ? `${base}?section=${part}` : `${base}/${part}`;
  useEffect(() => {
    if (preview) return;
    let active = true,
      running = false;
    async function refresh() {
      if (running || document.visibilityState === "hidden") return;
      running = true;
      try {
        const r = await api<Summary>("inbox/summary");
        if (active) {
          setSummary(r);
          setError("");
        }
      } catch {
        if (active) setError("Updates are temporarily unavailable.");
      } finally {
        running = false;
      }
    }
    void refresh();
    const timer = setInterval(() => void refresh(), 15000);
    window.addEventListener("focus", refresh);
    window.addEventListener("pinna:inbox-changed", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pinna:inbox-changed", refresh);
    };
  }, [preview]);
  useEffect(() => {
    function dismiss(e: PointerEvent) {
      if (panel.current && !panel.current.contains(e.target as Node))
        panel.current.open = false;
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape" && panel.current?.open) {
        panel.current.open = false;
        panel.current.querySelector("summary")?.focus();
      }
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  async function load(older = false) {
    if (preview || busy) return;
    setBusy(true);
    try {
      const r = await api<{
        notifications: Notice[];
        nextBefore: number | null;
      }>(`notifications${older && next ? `?before=${next}` : ""}`);
      setNotices((old) =>
        older ? [...old, ...r.notifications] : r.notifications,
      );
      setNext(r.nextBefore);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load updates.");
    } finally {
      setBusy(false);
    }
  }
  const badge = (n: number) =>
    n > 0 ? (
      <span className="inbox-badge" aria-hidden="true">
        {n > 99 ? "99+" : n}
      </span>
    ) : null;
  return (
    <div className="workspace-inbox">
      {!admin && (
        <Link
          href={href("messages")}
          className="icon-button inbox-shortcut"
          aria-label={`Messages${summary.unreadMessages ? `, ${summary.unreadMessages} unread` : ""}`}
          title="Messages"
        >
          <PremiumIcon name="message" size={25} />
          {badge(summary.unreadMessages)}
        </Link>
      )}
      <details
        className="business-notifications"
        ref={panel}
        onToggle={(e) => {
          if (e.currentTarget.open) void load();
        }}
      >
        <summary
          className="icon-button inbox-shortcut"
          aria-label={`Notifications${summary.unreadNotifications ? `, ${summary.unreadNotifications} unread` : ""}`}
          title="Notifications"
        >
          <PremiumIcon name="notification" size={25} />
          {badge(summary.unreadNotifications)}
        </summary>
        <section
          className="business-notifications-panel"
          aria-label="Notifications"
        >
          <header>
            <strong>Your updates</strong>
            <p>Messages, requests and account activity.</p>
          </header>
          {error && (
            <p role="alert">
              {error}{" "}
              <button
                type="button"
                className="text-link"
                onClick={() => void load()}
              >
                Retry
              </button>
            </p>
          )}
          {busy && <p role="status">Loading updates…</p>}
          {!busy && !error && !notices.length && (
            <p className="business-notifications-empty">
              You’re all caught up.
            </p>
          )}
          <ul>
            {notices.map((n) => (
              <li key={n.id}>
                <Link
                  href={
                    n.href.startsWith("/dashboard/") && !n.href.startsWith("//")
                      ? n.href
                      : href("updates")
                  }
                  onClick={() => {
                    if (panel.current) panel.current.open = false;
                    if (!n.read_at)
                      void api(`notifications/${n.id}/read`, {})
                        .then(() =>
                          window.dispatchEvent(
                            new Event("pinna:inbox-changed"),
                          ),
                        )
                        .catch(() => {});
                  }}
                >
                  <span>
                    <strong>
                      {!n.read_at && (
                        <span className="unread-dot" aria-label="Unread" />
                      )}
                      {n.title}
                    </strong>
                    <span>{n.body}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {next && (
            <button
              type="button"
              className="text-link"
              disabled={busy}
              onClick={() => void load(true)}
            >
              Older updates
            </button>
          )}
          <Link className="business-notifications-all" href={href("updates")}>
            View all updates
          </Link>
        </section>
      </details>
    </div>
  );
}
