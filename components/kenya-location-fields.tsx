"use client";
import { useEffect, useId, useState } from "react";
import { api } from "@/lib/api";
export type Area = {
  countyCode?: string;
  constituencyCode?: string;
  wardCode?: string;
  subcounty?: string;
};
type Geography = {
  counties: { code: string; name: string }[];
  constituencies: { code: string; name: string; countyCode: string }[];
  wards: { code: string; name: string; constituencyCode: string }[];
};
export function KenyaLocationFields({
  value,
  onChange,
  county = "",
  disabled = false,
  search = false,
  countyOnly = false,
  legend,
}: {
  value: Area;
  onChange: (area: Area, county: string) => void;
  county?: string;
  disabled?: boolean;
  search?: boolean;
  countyOnly?: boolean;
  legend?: string;
}) {
  const [data, setData] = useState<Geography | null>(null),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0);
  const id = useId();
  useEffect(() => {
    let active = true;
    api<Geography>("geography")
      .then((r) => {
        if (
          !Array.isArray(r.counties) ||
          !Array.isArray(r.constituencies) ||
          !Array.isArray(r.wards)
        )
          throw Error("Invalid location reference response.");
        if (active) {
          setData(r);
          setError("");
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [retry]);
  const update = (next: Area) =>
    onChange(
      next,
      data?.counties.find((c) => c.code === next.countyCode)?.name ?? "",
    );
  return (
    <fieldset className="kenya-location-fields" disabled={disabled}>
      <legend>
        {legend ??
          (countyOnly
            ? "Group area"
            : search
              ? "Search area"
              : "Business location")}
      </legend>
      {error ? (
        <p role="alert">
          Location options could not load.{" "}
          <button
            type="button"
            className="text-link"
            onClick={() => setRetry((n) => n + 1)}
          >
            Retry
          </button>
        </p>
      ) : !data ? (
        <p role="status">Loading Kenya locations…</p>
      ) : null}
      {county && !value.countyCode && (
        <p className="small-muted">
          Saved county: {county}. Choose its reference entry to add a
          constituency and ward.
        </p>
      )}
      <div className="client-fields">
        <label htmlFor={`${id}-county`}>
          County
          <select
            id={`${id}-county`}
            value={value.countyCode ?? ""}
            disabled={!data}
            onChange={(e) =>
              update({
                countyCode: e.target.value,
                constituencyCode: "",
                wardCode: "",
                subcounty: "",
              })
            }
          >
            <option value="">
              {search ? "All counties" : "Choose county"}
            </option>
            {data?.counties.map((x) => (
              <option key={x.code} value={x.code}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        {!countyOnly && (
          <>
            <label htmlFor={`${id}-constituency`}>
              Constituency
              <select
                id={`${id}-constituency`}
                value={value.constituencyCode ?? ""}
                disabled={!value.countyCode}
                onChange={(e) =>
                  update({
                    ...value,
                    constituencyCode: e.target.value,
                    wardCode: "",
                  })
                }
              >
                <option value="">
                  {search ? "All constituencies" : "Choose constituency"}
                </option>
                {data?.constituencies
                  .filter((x) => x.countyCode === value.countyCode)
                  .map((x) => (
                    <option key={x.code} value={x.code}>
                      {x.name}
                    </option>
                  ))}
              </select>
            </label>
            <label htmlFor={`${id}-ward`}>
              Ward
              <select
                id={`${id}-ward`}
                value={value.wardCode ?? ""}
                disabled={!value.constituencyCode}
                onChange={(e) => update({ ...value, wardCode: e.target.value })}
              >
                <option value="">{search ? "All wards" : "Choose ward"}</option>
                {data?.wards
                  .filter((x) => x.constituencyCode === value.constituencyCode)
                  .map((x) => (
                    <option key={x.code} value={x.code}>
                      {x.name}
                    </option>
                  ))}
              </select>
            </label>
            <label htmlFor={`${id}-subcounty`}>
              Administrative subcounty{" "}
              <span className="small-muted">(optional)</span>
              <input
                id={`${id}-subcounty`}
                maxLength={100}
                value={value.subcounty ?? ""}
                onChange={(e) =>
                  update({ ...value, subcounty: e.target.value })
                }
                placeholder="Enter the administrative subcounty"
              />
            </label>
          </>
        )}
      </div>
      {!countyOnly && (
        <p className="small-muted">
          Constituencies and wards use the national electoral reference. Enter
          an administrative subcounty separately where needed.
        </p>
      )}
    </fieldset>
  );
}
