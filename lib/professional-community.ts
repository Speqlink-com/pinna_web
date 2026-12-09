export type Room = {
  id: string;
  label: string;
  description: string;
  joined: boolean;
  approved: boolean;
  canModerate: boolean;
  moderationAvailable: boolean;
  approvedUntil: string | null;
};
export type ProfessionalProfile = {
  id: string;
  user_id: string;
  name: string;
  room: string;
  profession: string;
  specialty: string;
  affiliation: string;
  languages: string;
  bio: string;
  directory_consent: boolean;
  status: string;
  revision: number;
  credential_expires_on: string;
  approved_until: string | null;
  review_note: string;
  current: boolean;
  role?: string;
  moderator?: boolean;
};
export type ProfessionalDraft = {
  room: string;
  profession: string;
  specialty: string;
  affiliation: string;
  languages: string;
  bio: string;
  issuer: string;
  credentialNumber: string;
  credentialExpiresOn: string;
  evidenceReference: string;
  directoryConsent: boolean;
  consent: boolean;
  revision: number;
};
export type ProfessionalWorkspace = {
  features?: {peerCases:boolean};
  rooms: Room[];
  profiles: ProfessionalProfile[];
  directory: Pick<
    ProfessionalProfile,
    | "id"
    | "user_id"
    | "name"
    | "room"
    | "profession"
    | "specialty"
    | "affiliation"
    | "languages"
    | "bio"
    | "approved_until"
    | "current"
  >[];
  applications: ProfessionalProfile[];
  moderators: ProfessionalProfile[];
  nextOffset: number | null;
};
export type ProfessionalPost = {
  case?: {context:string;presentation:string;question:string;learning:string};
  id: string;
  room: string;
  author_id: string;
  author_name: string;
  title: string;
  body: string;
  kind: string;
  status: string;
  revision: number;
  created_at: string;
  review_note: string;
  saved: boolean;
  liked: boolean;
  likes: number;
  comments: number;
};
export type ProfessionalThread = {
  post: ProfessionalPost;
  comments: {
    id: string;
    author_id: string;
    author_name: string;
    body: string;
    status: string;
    revision: number;
  }[];
  reports: { id: string; reason: string }[];
  nextCommentOffset: number | null;
};
export const professionalLabel = (s: string) => {
  const text = s.toLowerCase().replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
};
