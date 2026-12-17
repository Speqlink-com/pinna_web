export type Role = "USER" | "BUSINESS" | "ADMIN" | "SUPER_ADMIN";
export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  mustChangePassword: boolean;
  mfaRequired: boolean;
  mfaEnrolled: boolean;
  hasPassword?: boolean;
  googleConnected?: boolean;
  approvalStatus?:
    "NOT_REQUIRED" | "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";
  approvalNote?: string | null;
};
export const portfolioTypes = [
  "Hospital / clinic",
  "Pharmacy / chemist",
  "Ambulance service",
  "Agrovet",
  "Veterinary practice",
  "Veterinary officer",
  "Laboratory",
  "Home care",
  "Independent consultant",
  "Insurance provider",
  "Pharmaceutical distributor",
  "Equipment / consumables distributor",
  "Hospice / nursing care",
  "Traditional / herbal medicine",
] as const;
export type Portfolio = {
  directory_contacts?: Record<string, string>;
  availability_confirmed_at?: string | null;
  availability_fresh?: boolean;
  accepting_customers?: boolean;
  opening_hours?: {
    day: number;
    closed: boolean;
    allDay: boolean;
    opens: string;
    closes: string;
    overnight: boolean;
  }[];
  publicly_visible?: boolean;
  id: string;
  name: string;
  category: string;
  county_code?: string;
  constituency_code?: string;
  ward_code?: string;
  subcounty?: string;
  category_details?: Record<string, unknown>;
  county: string;
  address: string;
  status:
    | "DRAFT"
    | "SUBMITTED"
    | "ADMIN_RECOMMENDED"
    | "APPROVED"
    | "CHANGES_REQUESTED";
  created_at: string;
  insurance: string[];
  services: {
    id?: string;
    name: string;
    kind?: "service" | "product";
    available?: boolean;
    trackInventory?: boolean;
    inStock?: boolean | null;
    price: number | null;
    priceType?: "fixed" | "from" | "quote";
    section?: "SERVICE" | "MEDICINE" | "PRODUCT" | null;
    description?: string;
    maximumPrice?: number | null;
    brand?: string;
    strength?: string;
    dosageForm?: string;
    serviceTime?: string;
    requirements?: string;
    specification?: string;
  }[];
  phone: string;
};
export type Provider = Portfolio & {
  distance: number | null;
  is_open?: boolean;
  availability_fresh?: boolean;
  availability_confirmed_at?: string | null;
  insurance_provider_ids?: string[];
  insurance_plan_ids?: string[];
  accepting_customers?: boolean;
  description?: string;
  latitude?: number | null;
  longitude?: number | null;
  verification_expires_on?: string | null;
  opening_hours?: {
    day: number;
    closed: boolean;
    allDay: boolean;
    opens: string;
    closes: string;
    overnight: boolean;
  }[];
};
export type Conversation = {
  customer_id?: string;
  unread_count?: number;
  id: string;
  provider_name: string;
  customer_name: string;
  last_message: string | null;
  updated_at: string;
  portfolio_id: string;
};
export type Message = {
  id: string;
  sender_id: string;
  body: string;
  created_at: string;
  client_message_id?: string | null;
};
export type DashboardData = {
  unreadMessages?: number;
  serviceAccess?: {
    inventory?: boolean;
    ambulanceRegistration: boolean;
    ambulanceOperations: boolean;
  };
  portfolios: Portfolio[];
  conversations: Conversation[];
  admins: {
    id: string;
    name: string;
    email: string;
    created_at: string;
    must_change_password: boolean;
  }[];
  stats: { label: string; value: number; detail: string }[];
};
