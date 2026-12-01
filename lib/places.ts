export type PlaceDetails = { county: string; estate: string; address: string };
export function placeDetails(feature: {
  properties?: {
    full_address?: string;
    name?: string;
    context?: Record<string, { name?: string }>;
  };
}): PlaceDetails {
  const p = feature.properties ?? {},
    c = p.context ?? {};
  return {
    county: (c.region?.name ?? "").replace(/\s+County$/i, ""),
    estate: c.neighborhood?.name ?? c.locality?.name ?? "",
    address: p.full_address ?? p.name ?? "",
  };
}
export async function reversePlace(
  point: { lat: number; lng: number },
  permanent = false,
): Promise<PlaceDetails | null> {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  if (!token) return null;
  const params = new URLSearchParams({
    latitude: String(point.lat),
    longitude: String(point.lng),
    access_token: token,
    country: "ke",
    permanent: String(permanent),
  });
  const r = await fetch(
    `https://api.mapbox.com/search/geocode/v6/reverse?${params}`,
    { signal: AbortSignal.timeout(5000) },
  );
  if (!r.ok)
    throw Error(
      "Address lookup is unavailable. County and estate can be entered manually.",
    );
  const result = await r.json();
  return result.features?.[0] ? placeDetails(result.features[0]) : null;
}
