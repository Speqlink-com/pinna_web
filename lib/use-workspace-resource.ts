"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";

/** Local component state only: private workspace responses never enter shared caches. */
export function useWorkspaceResource<T>(path: string | null) {
  const [snapshot, setSnapshot] = useState<{
      key: string;
      path: string;
      data: T | null;
      error: string;
    } | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((v) => v + 1), []);
  const currentKey = `${path ?? ""}:${revision}`;
  const pending = useRef(false);
  useEffect(() => {
    let active = true;
    if (!path) return;
    api<T>(path)
      .then((r) => {
        if (active) {
          setSnapshot({ key: currentKey, path, data: r, error: "" });
          setError("");
        }
      })
      .catch((e) => {
        if (active)
          setSnapshot({
            key: currentKey,
            path,
            data: null,
            error:
              e instanceof Error ? e.message : "Could not load this workspace.",
          });
      });
    return () => {
      active = false;
    };
  }, [path, currentKey]);
  async function run<R extends { message?: string }>(
    target: string,
    body: unknown,
  ) {
    if (pending.current) return null;
    pending.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await api<R>(target, body);
      setMessage(result.message ?? "Changes saved.");
      refresh();
      return result;
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not save. Check the current status before retrying.",
      );
      return null;
    } finally {
      setBusy(false);
      pending.current = false;
    }
  }
  return {
    data: path && snapshot?.path === path ? snapshot.data : null,
    loading: Boolean(path) && snapshot?.key !== currentKey,
    busy,
    error: error || (snapshot?.key === currentKey ? snapshot.error : ""),
    message,
    refresh,
    run,
    setError,
    setMessage,
    dismiss: () => {
      setError("");
      setMessage("");
      setSnapshot((s) => (s ? { ...s, error: "" } : s));
    },
  };
}
