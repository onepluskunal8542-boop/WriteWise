/**
 * Typed API client for the WriteWise backend.
 *
 * Phase 2 authentication model:
 * - Access tokens are short-lived JWTs held **in memory only** (module state,
 *   never localStorage) and sent as `Authorization: Bearer …`.
 * - Refresh tokens live in an HttpOnly cookie managed by the browser; this
 *   client exchanges them via POST /auth/refresh (with the CSRF cookie echoed
 *   as `X-CSRF-Token`) on restore and whenever an authenticated call returns
 *   401 — retried exactly once.
 * In development, Vite proxies `/api` to the FastAPI service (see vite.config.ts).
 */
const API_BASE: string =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "/api/v1";

/** Must match `CSRF_COOKIE_NAME` in the backend settings. */
export const CSRF_COOKIE_NAME = "ww_csrf_token";

export interface HealthStatus {
  status: string;
  service?: string;
  version?: string;
}

export interface DbHealthStatus {
  status: string;
  database: string;
  detail?: string;
}

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: string;
  organization_id: string | null;
  is_active: boolean;
  created_at: string;
}

export interface AuthResponseData {
  user: UserProfile;
  access_token: string;
  token_type: string;
  expires_in: number;
}

export interface RegisterPayload {
  full_name: string;
  email: string;
  password: string;
  confirm_password: string;
  accept_terms: boolean;
}

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/* ------------------------------------------------------------------ */
/*  In-memory access-token store (never persisted)                     */
/* ------------------------------------------------------------------ */
let accessToken: string | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

function readCookie(name: string): string | null {
  for (const part of document.cookie.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(`${name}=`)) {
      return decodeURIComponent(trimmed.slice(name.length + 1));
    }
  }
  return null;
}

async function toApiError(res: Response): Promise<ApiError> {
  let message = `Request failed (${res.status}). Please try again.`;
  try {
    const data = (await res.json()) as { detail?: unknown };
    if (typeof data?.detail === "string" && data.detail) {
      message = data.detail;
    } else if (data?.detail) {
      message = "Please check the highlighted fields and try again.";
    }
  } catch {
    /* non-JSON error body — keep the generic message */
  }
  return new ApiError(res.status, message);
}

interface ApiFetchOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  /** Attach the in-memory Bearer token (default true). */
  auth?: boolean;
  /** Do not attempt a refresh-and-retry on 401 (default false). */
  skipRefresh?: boolean;
  /** Abort after this many milliseconds (long-running AI calls). */
  timeoutMs?: number;
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const { body, auth = true, skipRefresh = false, timeoutMs, ...init } = options;

  const doFetch = async (token: string | null): Promise<Response> => {
    const headers = new Headers(init.headers);
    if (body !== undefined) headers.set("Content-Type", "application/json");
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
      // Fallback transport: some preview proxies strip Authorization in
      // transit; the backend accepts the same token via this header too.
      headers.set("X-WW-Access-Token", token);
    }
    // Cookie-authenticated state-changing endpoints require the CSRF echo.
    if (path.startsWith("/auth/refresh") || path.startsWith("/auth/logout")) {
      const csrf = readCookie(CSRF_COOKIE_NAME);
      if (csrf) headers.set("X-CSRF-Token", csrf);
    }
    const fetchInit: RequestInit = {
      ...init,
      credentials: "include",
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    };
    let timer: number | undefined;
    if (timeoutMs && !fetchInit.signal) {
      const controller = new AbortController();
      fetchInit.signal = controller.signal;
      timer = window.setTimeout(() => controller.abort(), timeoutMs);
    }
    try {
      return await fetch(`${API_BASE}${path}`, fetchInit);
    } finally {
      if (timer !== undefined) window.clearTimeout(timer);
    }
  };

  let res: Response;
  try {
    res = await doFetch(auth ? accessToken : null);
    if (res.status === 401 && auth && !skipRefresh && !path.startsWith("/auth/")) {
      const refreshed = await refreshSession();
      if (refreshed) res = await doFetch(accessToken);
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiError(0, "The request timed out. Please try again.");
    }
    throw err;
  }
  if (!res.ok) throw await toApiError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

let refreshInFlight: Promise<boolean> | null = null;

/**
 * Exchange the refresh cookie for a new access token (deduplicated across
 * concurrent callers). Returns false when there is no valid session.
 */
export function refreshSession(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = (async (): Promise<boolean> => {
      try {
        const headers = new Headers({ "Content-Type": "application/json" });
        const csrf = readCookie(CSRF_COOKIE_NAME);
        if (csrf) headers.set("X-CSRF-Token", csrf);
        const res = await fetch(`${API_BASE}/auth/refresh`, {
          method: "POST",
          credentials: "include",
          headers,
        });
        if (!res.ok) {
          setAccessToken(null);
          return false;
        }
        const data = (await res.json()) as { access_token: string };
        setAccessToken(data.access_token);
        return true;
      } catch {
        setAccessToken(null);
        return false;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

export const authApi = {
  register: (payload: RegisterPayload): Promise<AuthResponseData> =>
    apiFetch<AuthResponseData>("/auth/register", {
      method: "POST",
      body: payload,
      auth: false,
    }),
  login: (payload: { email: string; password: string; remember_me: boolean }): Promise<AuthResponseData> =>
    apiFetch<AuthResponseData>("/auth/login", {
      method: "POST",
      body: payload,
      auth: false,
    }),
  logout: (): Promise<void> =>
    apiFetch<void>("/auth/logout", { method: "POST", skipRefresh: true }),
  me: (): Promise<UserProfile> => apiFetch<UserProfile>("/auth/me"),
  forgotPassword: (email: string): Promise<{ message: string; dev_reset_token?: string }> =>
    apiFetch<{ message: string; dev_reset_token?: string }>("/auth/forgot-password", {
      method: "POST",
      body: { email },
      auth: false,
    }),
  resetPassword: (payload: {
    token: string;
    new_password: string;
    confirm_password: string;
  }): Promise<{ message: string }> =>
    apiFetch<{ message: string }>("/auth/reset-password", {
      method: "POST",
      body: payload,
      auth: false,
    }),
};

export function fetchHealth(): Promise<HealthStatus> {
  return apiFetch<HealthStatus>("/health", { auth: false });
}

export function fetchDbHealth(): Promise<DbHealthStatus> {
  return apiFetch<DbHealthStatus>("/health/db", { auth: false });
}

/* ------------------------------------------------------------------ */
/*  Phase 3: dashboard + profile + admin user management               */
/* ------------------------------------------------------------------ */
export interface DashboardStats {
  total_documents: number;
  archived_documents: number;
  total_words: number;
  personal_templates: number;
}

export interface RecentDocumentItem {
  id: string;
  title: string;
  document_type: string;
  is_archived: boolean;
  updated_at: string;
}

export interface DashboardSummary {
  user: UserProfile & { practical_role: string; is_admin: boolean };
  stats: DashboardStats;
  recent_documents: RecentDocumentItem[];
}

export function fetchDashboardSummary(): Promise<DashboardSummary> {
  return apiFetch<DashboardSummary>("/dashboard/summary");
}

export interface AnalyticsByType {
  document_type: string;
  count: number;
  words: number;
}

export interface AnalyticsActivityDay {
  date: string;
  documents_updated: number;
}

export interface AnalyticsSummary {
  total_documents: number;
  archived_documents: number;
  total_words: number;
  average_words_per_document: number;
  personal_templates: number;
  documents_by_type: AnalyticsByType[];
  activity_last_14_days: AnalyticsActivityDay[];
}

export function fetchAnalytics(): Promise<AnalyticsSummary> {
  return apiFetch<AnalyticsSummary>("/dashboard/analytics");
}

export interface OrganizationMemberAnalytics {
  user_id: string;
  full_name: string;
  email: string;
  documents: number;
  words: number;
  archived_documents: number;
}

export interface OrganizationAnalytics {
  organization_id: string;
  organization_name: string;
  total_users: number;
  active_users: number;
  total_documents: number;
  total_words: number;
  archived_documents: number;
  members: OrganizationMemberAnalytics[];
}

export function fetchOrganizationAnalytics(): Promise<OrganizationAnalytics> {
  return apiFetch<OrganizationAnalytics>("/dashboard/analytics/organization");
}

export function updateMyProfile(fullName: string): Promise<UserProfile> {
  return apiFetch<UserProfile>("/auth/me", {
    method: "PATCH",
    body: { full_name: fullName },
  });
}

export interface AdminUser {
  id: string;
  full_name: string;
  email: string;
  role: string;
  practical_role: string;
  is_admin: boolean;
  is_active: boolean;
  created_at: string;
}

export const adminApi = {
  listUsers: (search?: string): Promise<AdminUser[]> => {
    const suffix = search ? `?search=${encodeURIComponent(search)}` : "";
    return apiFetch<AdminUser[]>(`/admin/users${suffix}`);
  },
  updateRole: (id: string, role: "admin" | "employee"): Promise<AdminUser> =>
    apiFetch<AdminUser>(`/admin/users/${id}/role`, {
      method: "PATCH",
      body: { role },
    }),
  setStatus: (id: string, isActive: boolean): Promise<AdminUser> =>
    apiFetch<AdminUser>(`/admin/users/${id}/status`, {
      method: "PATCH",
      body: { is_active: isActive },
    }),
};

/* ------------------------------------------------------------------ */
/*  Phase 4: AI Writing Assistant                                      */
/* ------------------------------------------------------------------ */
export type AiOperation =
  | "grammar"
  | "improve"
  | "rewrite"
  | "restructure"
  | "tone"
  | "shorten"
  | "expand"
  | "summarise"
  | "analyse";

export type AiTone =
  | "formal"
  | "professional"
  | "friendly"
  | "concise"
  | "persuasive"
  | "confident"
  | "academic"
  | "conversational";

export interface AiAssistPayload {
  operation: AiOperation;
  text: string;
  tone?: AiTone;
  style?: string;
  /** Output language (organisation default from Phase 6 settings). */
  language?: "en" | "hi" | "es" | "fr" | "de";
}

export interface AiAnalysis {
  overall_score: number;
  grammar: string;
  clarity: string;
  readability: string;
  tone_consistency: string;
  repetition: string;
  suggestions: string[];
}

export interface AiAssistResult {
  operation: AiOperation;
  tone: AiTone | null;
  style: string | null;
  original_text: string;
  result_text: string;
  explanation: string;
  suggestions: string[];
  analysis: AiAnalysis | null;
  provider: string;
  model: string;
  is_mock: boolean;
}

export interface AiStatus {
  configured: boolean;
  is_mock: boolean;
  provider: string;
  model: string;
}

export const aiApi = {
  status: (): Promise<AiStatus> => apiFetch<AiStatus>("/ai/status"),
  assist: (payload: AiAssistPayload): Promise<AiAssistResult> =>
    apiFetch<AiAssistResult>("/ai/assist", {
      method: "POST",
      body: payload,
      // Real providers can take a while; the backend enforces its own
      // timeout too. 75s comfortably covers a 30s provider timeout + slack.
      timeoutMs: 75_000,
    }),
};

/* ------------------------------------------------------------------ */
/*  Phase 5: documents & templates                                     */
/* ------------------------------------------------------------------ */
export type DocumentType =
  | "general"
  | "email"
  | "report"
  | "essay"
  | "proposal"
  | "resume"
  | "other";

export interface RichDocData {
  type: "doc";
  content?: Array<Record<string, unknown>>;
  [key: string]: unknown;
}

export interface DocumentOut {
  id: string;
  title: string;
  document_type: DocumentType;
  is_archived: boolean;
  word_count: number;
  preview: string;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface DocumentDetail extends DocumentOut {
  content: RichDocData | null;
}

export interface DocumentListResult {
  items: DocumentOut[];
  total: number;
  page: number;
  limit: number;
}

export interface DocumentCreatePayload {
  title?: string;
  document_type?: DocumentType;
  content?: RichDocData | null;
}

export interface DocumentUpdatePayload {
  title?: string;
  document_type?: DocumentType;
  content?: RichDocData | null;
  is_archived?: boolean;
  version?: number;
}

export type DocumentSort = "updated_desc" | "updated_asc" | "title" | "word_count";
export type ArchivedFilter = "active" | "archived" | "all";

export const documentsApi = {
  list: (params: {
    q?: string;
    documentType?: DocumentType;
    sort?: DocumentSort;
    archived?: ArchivedFilter;
    page?: number;
    limit?: number;
  }): Promise<DocumentListResult> => {
    const query = new URLSearchParams();
    if (params.q) query.set("q", params.q);
    if (params.documentType) query.set("document_type", params.documentType);
    if (params.sort) query.set("sort", params.sort);
    if (params.archived) query.set("archived", params.archived);
    if (params.page) query.set("page", String(params.page));
    if (params.limit) query.set("limit", String(params.limit));
    const suffix = query.toString();
    return apiFetch<DocumentListResult>(`/documents${suffix ? `?${suffix}` : ""}`);
  },
  create: (payload: DocumentCreatePayload): Promise<DocumentDetail> =>
    apiFetch<DocumentDetail>("/documents", { method: "POST", body: payload }),
  get: (id: string): Promise<DocumentDetail> =>
    apiFetch<DocumentDetail>(`/documents/${id}`),
  update: (id: string, payload: DocumentUpdatePayload): Promise<DocumentDetail> =>
    apiFetch<DocumentDetail>(`/documents/${id}`, { method: "PATCH", body: payload }),
  remove: (id: string): Promise<void> =>
    apiFetch<void>(`/documents/${id}`, { method: "DELETE" }),
  duplicate: (id: string): Promise<DocumentDetail> =>
    apiFetch<DocumentDetail>(`/documents/${id}/duplicate`, { method: "POST" }),
};

export type TemplateCategory =
  | "professional_emails"
  | "business_reports"
  | "academic_writing"
  | "job_applications"
  | "proposals"
  | "general_communication";

export interface TemplateOut {
  id: string;
  title: string;
  description: string;
  category: TemplateCategory;
  content: RichDocData | null;
  preview: string;
  is_system: boolean;
  featured: boolean;
  created_at: string | null;
  updated_at: string | null;
}

export interface TemplateCreatePayload {
  title: string;
  description?: string;
  category: TemplateCategory;
  content?: RichDocData | null;
}

export type TemplateUpdatePayload = Partial<TemplateCreatePayload>;
export type TemplateScope = "all" | "system" | "mine";

export const templatesApi = {
  list: (params: {
    q?: string;
    category?: TemplateCategory;
    scope?: TemplateScope;
  }): Promise<TemplateOut[]> => {
    const query = new URLSearchParams();
    if (params.q) query.set("q", params.q);
    if (params.category) query.set("category", params.category);
    if (params.scope) query.set("scope", params.scope);
    const suffix = query.toString();
    return apiFetch<TemplateOut[]>(`/templates${suffix ? `?${suffix}` : ""}`);
  },
  get: (id: string): Promise<TemplateOut> => apiFetch<TemplateOut>(`/templates/${id}`),
  create: (payload: TemplateCreatePayload): Promise<TemplateOut> =>
    apiFetch<TemplateOut>("/templates", { method: "POST", body: payload }),
  update: (id: string, payload: TemplateUpdatePayload): Promise<TemplateOut> =>
    apiFetch<TemplateOut>(`/templates/${id}`, { method: "PATCH", body: payload }),
  remove: (id: string): Promise<void> =>
    apiFetch<void>(`/templates/${id}`, { method: "DELETE" }),
  use: (id: string): Promise<DocumentDetail> =>
    apiFetch<DocumentDetail>(`/templates/${id}/use`, { method: "POST" }),
};

export const CATEGORY_LABELS: Record<TemplateCategory, string> = {
  professional_emails: "Professional Emails",
  business_reports: "Business Reports",
  academic_writing: "Academic Writing",
  job_applications: "Job Applications",
  proposals: "Proposals",
  general_communication: "General Communication",
};

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  general: "General",
  email: "Email",
  report: "Report",
  essay: "Essay",
  proposal: "Proposal",
  resume: "Resume",
  other: "Other",
};

/* ------------------------------------------------------------------ */
/* Phase 6: organisation profile & settings                            */
/* ------------------------------------------------------------------ */

export type OrgTone =
  | "formal"
  | "professional"
  | "friendly"
  | "concise"
  | "persuasive"
  | "confident"
  | "academic"
  | "conversational";

export type OrgLanguage = "en" | "hi" | "es" | "fr" | "de";

export interface OrganizationSettings {
  id: string;
  name: string;
  description: string;
  website_url: string;
  /** Stored plan id; billing is not enabled (shown as free preview). */
  plan: string;
  default_tone: OrgTone;
  default_language: OrgLanguage;
  default_document_type: DocumentType;
  /** Whether the signed-in user may edit (Admin practical role). */
  is_admin: boolean;
  updated_at: string;
}

export interface OrganizationUpdatePayload {
  name?: string;
  description?: string;
  website_url?: string;
  default_tone?: OrgTone;
  default_language?: OrgLanguage;
  default_document_type?: DocumentType;
}

export const organizationApi = {
  getMy: (): Promise<OrganizationSettings> =>
    apiFetch<OrganizationSettings>("/organization"),
  updateMy: (payload: OrganizationUpdatePayload): Promise<OrganizationSettings> =>
    apiFetch<OrganizationSettings>("/organization", { method: "PATCH", body: payload }),
};
