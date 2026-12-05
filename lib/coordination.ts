export type NetworkLocation = {
  id: string;
  name: string;
  category: string;
  county: string;
  owner_id: string;
  eligible: boolean;
};
export type NetworkLink = {
  id: string;
  source_id: string;
  destination_id: string;
  source_name: string;
  destination_name: string;
  status: string;
  revision: number;
  message: string;
  expires_at: string;
  updated_at: string;
};
export type Referral = {
  id: string;
  source_id: string;
  destination_id: string;
  source_name: string;
  destination_name: string;
  source_case_id: string | null;
  target_case_id: string | null;
  customer_id: string;
  customer_name: string;
  offering_name: string;
  offering_price: number | null;
  offering_price_type: string;
  status: string;
  target_state: string | null;
  revision: number;
  note: string;
  created_at: string;
  expires_at: string;
  can_cancel: boolean;
  can_open_source: boolean;
  can_open_target: boolean;
};
export type CoordinationData = {
  locations: NetworkLocation[];
  locationId: string;
  links: NetworkLink[];
  referrals: Referral[];
  nextOffset: number | null;
  nextLinkOffset: number | null;
  pendingInvitations: number;
};
export type ReferralDetail = {
  referral: Referral;
  history: { id: number; action: string; created_at: string }[];
};
export const coordinationLabel = (value: string) =>
  value.toLowerCase().replaceAll("_", " ");
