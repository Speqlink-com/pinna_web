export type ResourceKind = "EVENT" | "DONATION";
export type EventDetails = {
  type: "EVENT";
  startsAt: string;
  endsAt: string;
  capacity: number;
  venue: string;
  informationUrl: string;
};
export type DonationDetails = {
  type: "DONATION";
  category: string;
  condition: string;
  quantity: number;
  handover: string;
  safetyNotes: string;
  expiresAt: string;
  free: true;
};
export type Resource = {
  id: string;
  owner_id: string;
  owner_name: string;
  kind: ResourceKind;
  title: string;
  body: string;
  area: string;
  county: string;
  status: string;
  revision: number;
  details: EventDetails | DonationDetails;
  starts_at: string | null;
  expires_at: string;
  capacity: number;
  accepted: number;
  registrationOpen: boolean;
  saved: boolean;
  request: { id: string; status: string; revision: number } | null;
  review_note: string;
};
export type ResourceDetail = {
  resource: Resource;
  reports: { id: string; reason: string }[];
  history: { action: string; created_at: string }[];
};
export type ResourceRequest = {
  id: string;
  user_id: string;
  name: string;
  message: string;
  status: string;
  revision: number;
  created_at: string;
};
export type RequestReceipt = {
  id: string;
  resource_id: string;
  status: string;
  revision: number;
  title: string;
  kind: ResourceKind;
  resource_status: string;
  resource_revision: number;
  starts_at: string | null;
  expires_at: string;
};
export type ResourceDraft = {
  id?: string;
  revision: number;
  title: string;
  body: string;
  area: string;
  county: string;
  consent: boolean;
  details: EventDetails | DonationDetails;
};
export const resourceLabel = (value: string) => {
  const text = value.toLowerCase().replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
};
export const resourceDate = (value: string) =>
  new Date(value).toLocaleString("en-KE", {
    timeZone: "Africa/Nairobi",
    dateStyle: "medium",
    timeStyle: "short",
  });
export const resourceLocalTime = (value: string) =>
  value
    ? new Date(new Date(value).getTime() + 3 * 3600000)
        .toISOString()
        .slice(0, 16)
    : "";
export const resourceUtcTime = (value: string) =>
  value ? new Date(value + ":00+03:00").toISOString() : "";
