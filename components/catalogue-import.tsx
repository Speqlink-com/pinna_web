"use client";
import { useState } from "react";
import type { ClientService } from "@/lib/client-types";
import { parseCatalogueCsv } from "@/lib/catalogue-import";
export function CatalogueImport({
  services,
  onImport,
}: {
  services: ClientService[];
  onImport: (items: ClientService[]) => void;
}) {
  const [preview, setPreview] = useState<ClientService[]>([]),
    [error, setError] = useState("");
  return (
    <section className="catalogue-import">
      <h3>Import a catalogue</h3>
      <p>
        Up to 1,000 offerings per location. CSV columns: name, kind, price,
        priceType, sku, unit. Review the import, then save the catalogue. Stock
        is managed separately in Inventory.
      </p>
      <label>
        CSV file
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            setError("");
            setPreview([]);
            if (!file) return;
            if (file.size > 1024 * 1024) {
              setError("Choose a CSV file up to 1 MB.");
              return;
            }
            try {
              setPreview(parseCatalogueCsv(await file.text(), services));
            } catch (e) {
              setError(
                e instanceof Error ? e.message : "Could not read this CSV.",
              );
            }
          }}
        />
      </label>
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
      {preview.length > 0 && (
        <div>
          <strong>{preview.length} offerings ready to add</strong>
          <ul>
            {preview.slice(0, 5).map((s) => (
              <li key={s.name}>
                {s.name} · {s.kind} ·{" "}
                {s.price === null ? "Quote" : `KES ${s.price}`}
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="button secondary"
            onClick={() => {
              try {
                // Recheck against edits made while this preview was open.
                const names = new Set(
                    services.map((s) => s.name.toLowerCase()),
                  ),
                  skus = new Set(
                    services.map((s) => s.sku?.toLowerCase()).filter(Boolean),
                  );
                if (
                  services.length + preview.length > 1000 ||
                  preview.some(
                    (s) =>
                      names.has(s.name.toLowerCase()) ||
                      (s.sku && skus.has(s.sku.toLowerCase())),
                  )
                )
                  throw Error(
                    "The catalogue changed. Choose the file again to refresh this preview.",
                  );
                onImport([...services, ...preview]);
                setPreview([]);
              } catch (e) {
                setError(
                  e instanceof Error
                    ? e.message
                    : "Import could not be staged.",
                );
              }
            }}
          >
            Add to catalogue draft
          </button>
          <button
            type="button"
            className="text-link"
            onClick={() => setPreview([])}
          >
            Discard import
          </button>
        </div>
      )}
    </section>
  );
}
