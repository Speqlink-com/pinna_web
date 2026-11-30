"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { LoaderCircle, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";
import {
  confirmationEvent,
  type ConfirmationRequest,
} from "@/lib/reauthentication";
import type { User } from "@/lib/types";

export function SessionConfirmation({ user }: { user: User }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef<ConfirmationRequest | null>(null);
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState("authenticator");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [retryAt, setRetryAt] = useState(0);
  const [clock, setClock] = useState(0);
  const inFlight = useRef(false);
  const admin = user.role === "ADMIN" || user.role === "SUPER_ADMIN";
  useEffect(() => {
    function receive(event: Event) {
      const item = (event as CustomEvent<ConfirmationRequest>).detail;
      item.handled = true;
      request.current = item;
      setMethod(user.mfaEnrolled ? "authenticator" : "email");
      setCode("");
      setError("");
      setMessage("");
      setOpen(true);
    }
    window.addEventListener(confirmationEvent, receive);
    return () => {
      window.removeEventListener(confirmationEvent, receive);
      request.current?.finish(false);
      request.current = null;
    };
  }, [user.mfaEnrolled]);
  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);
  useEffect(() => {
    if (!open || !retryAt) return;
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [open, retryAt]);
  function finish(verified: boolean) {
    request.current?.finish(verified);
    request.current = null;
    setOpen(false);
    setCode("");
  }
  async function send() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await api<{ message: string; resendAfter: number }>(
        "auth/mfa/email/send",
        {},
      );
      setMessage(result.message);
      setRetryAt(Date.now() + result.resendAfter * 1000);
      setClock(Date.now());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send a code.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  async function verify(event: FormEvent) {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      await api(
        method === "email" ? "auth/mfa/email/verify" : "auth/mfa/verify",
        { code },
      );
      finish(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not verify this code.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  const remaining = Math.max(0, Math.ceil((retryAt - clock) / 1000));
  return (
    <dialog
      ref={dialog}
      className="session-confirmation"
      aria-labelledby="confirmation-title"
      aria-describedby="confirmation-description"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) finish(false);
      }}
    >
      <form onSubmit={verify} aria-busy={busy}>
        <ShieldCheck size={28} aria-hidden="true" />
        <h2 id="confirmation-title">Confirm your identity</h2>
        <p id="confirmation-description">
          This security change needs a fresh verification. Your work stays open,
          and the action continues after you confirm.
        </p>
        {admin && user.mfaEnrolled && (
          <label>
            Verification method
            <select
              value={method}
              disabled={busy}
              onChange={(e) => {
                setMethod(e.target.value);
                setCode("");
                setError("");
                setMessage("");
              }}
            >
              <option value="authenticator">
                Authenticator or recovery code
              </option>
              <option value="email">Email code</option>
            </select>
          </label>
        )}
        {method === "email" && (
          <button
            type="button"
            className="button secondary"
            onClick={send}
            disabled={busy || remaining > 0}
          >
            {remaining > 0 ? `Resend in ${remaining}s` : "Send email code"}
          </button>
        )}
        <label htmlFor="confirmation-code">
          {method === "email" ? "Email code" : "Authenticator or recovery code"}
        </label>
        <input
          id="confirmation-code"
          autoComplete="one-time-code"
          autoFocus
          required
          minLength={6}
          maxLength={80}
          value={code}
          disabled={busy}
          onChange={(e) => setCode(e.target.value.trim())}
        />
        {error && (
          <p role="alert" className="confirmation-error">
            {error}
          </p>
        )}
        {message && <p role="status">{message}</p>}
        <div className="identity-actions">
          <button className="button primary" disabled={busy || code.length < 6}>
            {busy ? (
              <>
                <LoaderCircle size={16} className="spin" /> Verifying…
              </>
            ) : (
              "Confirm & continue"
            )}
          </button>
          <button
            type="button"
            className="button secondary"
            disabled={busy}
            onClick={() => finish(false)}
          >
            Cancel
          </button>
        </div>
      </form>
    </dialog>
  );
}
