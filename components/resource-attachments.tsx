"use client";
import { useRef, useState, useEffect } from "react";
import { useWorkspaceResource } from "@/lib/use-workspace-resource";
import { ActionFeedback } from "./action-feedback";

export function ResourceAttachments({
  resourceId,
  revision,
  status,
  owner,
  onChanged,
  onBusy,
  onDirty,
}: {
  resourceId: string;
  revision: number;
  status: string;
  owner: boolean;
  onChanged: () => Promise<void>;
  onBusy: (v: boolean) => void;
  onDirty: (v: boolean) => void;
}) {
  const resource = useWorkspaceResource<{
      attachments: {
        id: string;
        filename: string;
        media_type: string;
        byte_size: number;
        scan_state: string;
      }[];
    }>(`community/resources/${resourceId}/attachments`),
    key = useRef(crypto.randomUUID());
  const pending = useRef(false),
    [uploading, setUploading] = useState(false);
  useEffect(
    () => () => {
      onDirty(false);
      onBusy(false);
    },
    [onDirty, onBusy],
  );
  return (
    <section className="pw-panel">
      <header className="pw-panel-heading">
        <div>
          <h3>Item photos & documents</h3>
          <p>
            Up to three non-identifying files, 2 MB each. Files require a
            successful security check and independent content review before
            publication.
          </p>
        </div>
        <button
          type="button"
          className="pw-button quiet"
          onClick={resource.refresh}
        >
          Refresh file checks
        </button>
      </header>
      <ActionFeedback
        error={resource.error}
        message={resource.message}
        busy={resource.busy || uploading}
        onDismiss={resource.dismiss}
        onRetry={resource.refresh}
      />
      {resource.loading && <p role="status">Loading attachments…</p>}
      {resource.data?.attachments.map((file) => (
        <article className="pw-branch-card" key={file.id}>
          <div>
            <strong>{file.filename}</strong>
            <p>
              {Math.ceil(file.byte_size / 1024)} KB · {file.scan_state}
            </p>
          </div>
          {file.scan_state === "CLEAN" && (
            <a
              className="pw-button quiet"
              href={`/api/v1/community/resources/${resourceId}/attachments/${file.id}/download`}
              download
            >
              Download for review
            </a>
          )}
          {owner && (
            <button
              type="button"
              className="pw-button quiet"
              disabled={resource.busy || uploading}
              onClick={async () => {
                onBusy(true);
                try {
                  const result = await resource.run(
                    `community/resources/${resourceId}/attachments/${file.id}/remove`,
                    { revision },
                  );
                  if (result) await onChanged();
                } finally {
                  onBusy(false);
                }
              }}
            >
              Remove file
            </button>
          )}
        </article>
      ))}
      {owner && ["PENDING", "REJECTED"].includes(status) && (
        <form
          className="pw-record-form"
          onChange={() => {
            onDirty(true);
            key.current = crypto.randomUUID();
          }}
          onSubmit={async (e) => {
            e.preventDefault();
            if (pending.current) return;
            const form = e.currentTarget,
              f = new FormData(form),
              file = f.get("file");
            if (!(file instanceof File) || !file.size) return;
            pending.current = true;
            setUploading(true);
            onBusy(true);
            resource.setError("");
            resource.setMessage("Uploading item attachment…");
            try {
              if (file.size > 2 * 1024 * 1024)
                throw Error("Choose an item attachment up to 2 MB.");
              const response = await fetch(
                `/api/v1/community/resources/${resourceId}/attachments/upload`,
                {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/octet-stream",
                    "X-Pinna-Evidence": encodeURIComponent(
                      JSON.stringify({
                        revision,
                        filename: file.name,
                        mediaType: file.type,
                        requestKey: key.current,
                        consent: f.get("consent") === "on",
                      }),
                    ),
                  },
                  body: await file.arrayBuffer(),
                  credentials: "same-origin",
                  signal: AbortSignal.timeout(30000),
                },
              );
              const result = await response.json();
              if (!response.ok)
                throw Error(
                  result.error ?? "Attachment upload could not complete.",
                );
              resource.setMessage(result.message);
              key.current = crypto.randomUUID();
              onDirty(false);
              form.reset();
              resource.refresh();
              await onChanged();
            } catch (e) {
              resource.setMessage("");
              resource.setError(
                e instanceof Error
                  ? e.message
                  : "The upload could not complete. Refresh before retrying.",
              );
            } finally {
              pending.current = false;
              setUploading(false);
              onBusy(false);
            }
          }}
        >
          <label>
            Item file
            <input
              name="file"
              type="file"
              required
              accept="image/jpeg,image/png,image/webp,application/pdf,text/plain"
            />
          </label>
          <label className="pw-check">
            <input type="checkbox" name="consent" required />
            This is an item photo or document without private contact or medical
            information. I consent to sharing it after review.
          </label>
          <button
            className="pw-button quiet"
            disabled={resource.busy || uploading}
          >
            Upload for review
          </button>
        </form>
      )}
      {owner && status === "PUBLISHED" && (
        <p>
          To add another attachment, submit a listing correction first. Removing
          a published attachment returns the listing to review and cancels
          pending arrangements.
        </p>
      )}
    </section>
  );
}
