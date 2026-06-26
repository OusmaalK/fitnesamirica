// ─────────────────────────────────────────────────────────
//  FlowBilling — Typed API client
// ─────────────────────────────────────────────────────────

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

// Token storage (côté client). Middleware/SSR utilise un cookie `fb_token`.
function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("fb_token");
}


export class ApiError extends Error {
  constructor(message: string, public code: string, public status: number) {
    super(message);
    this.name = "ApiError";
  }
}



async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: HeadersInit = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };
  const res = await fetch(`${API_URL}/api/v1${path}`, { ...options, headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Unknown error", code: "UNKNOWN" }));
    throw new ApiError(err.error ?? "Request failed", err.code ?? "UNKNOWN", res.status);
  }
  if (res.status === 204) return undefined as T;
  const body = await res.json();
  return body.data as T;
}

// Helper for paginated responses
async function requestPaginated<T>(path: string, options: RequestInit = {}): Promise<{ data: T[]; meta: PaginatedMeta }> {
  const token = getToken();
  const headers: HeadersInit = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };
  const res = await fetch(`${API_URL}/api/v1${path}`, { ...options, headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Unknown error", code: "UNKNOWN" }));
    throw new ApiError(err.error ?? "Request failed", err.code ?? "UNKNOWN", res.status);
  }
  return res.json();
}

// ─── Types ────────────────────────────────────────────────

export interface PaginatedMeta {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface User { id: string; email: string; name: string | null; avatarUrl: string | null; }
export interface Organization { id: string; name: string; slug: string; billingPlan: string; billingStatus: string; }
export interface Member { id: string; role: string; joinedAt: string; user: User; }
export interface Invitation { id: string; email: string; role: string; expiresAt: string; createdAt: string; invitedBy: { name: string | null; email: string }; }

export interface Project {
  id: string; name: string; description?: string; color?: string; status: string;
  hourlyRate?: number; currency?: string; budgetHours?: number;
  createdAt: string; updatedAt: string;
  _count?: { timeEntries: number; invoiceLines: number };
}

export interface TimeEntry {
  id: string; projectId: string; description?: string;
  startedAt: string; endedAt?: string; duration?: number;
  billable: boolean; invoiced: boolean;
}

// Modifiez l'interface dans src/lib/api.ts
export interface InvoiceLine {
    description?: string; // Ajoutez le ? ici pour rendre la propriété optionnelle
    quantity: number;
    unitPrice: number;
    projectId?: string;
  }

export interface Invoice {
  id: string; number: string; status: "DRAFT" | "SENT" | "PAID" | "VOID" | "OVERDUE";
  clientName: string; clientEmail?: string; clientAddress?: string;
  currency: string; subtotal: number; taxRate?: number; taxAmount?: number; total: number;
  notes?: string; dueDate?: string; issuedAt?: string; paidAt?: string;
  createdAt: string; lines: InvoiceLine[];
}

export interface InvoiceStats { draft: number; sent: number; paid: number; overdue: number; total_revenue: number; }

export interface AuditLog {
  id: string; action: string; resourceType?: string; resourceId?: string;
  metadata?: Record<string, unknown>; ipAddress?: string;
  createdAt: string; user?: { id: string; name: string | null; email: string };
}

// ─── Auth ─────────────────────────────────────────────────
export const authApi = {
    register: (input: { email: string; password: string; name: string; organizationName: string }) =>
      request<{ user: User; organization: Organization; token: string }>("/auth/register", { 
        method: "POST", 
        body: JSON.stringify(input) 
      }),
  
    login: (input: { email: string; password: string }) =>
      request<{ user: User; organization: Organization; token: string }>("/auth/login", { 
        method: "POST", 
        body: JSON.stringify(input) 
      }),
  
    // Ajout de la méthode pour la récupération de mot de passe
    forgotPassword: (email: string) =>
      request<{ message: string }>("/auth/forgot-password", { 
        method: "POST", 
        body: JSON.stringify({ email }) 
      }),
  };
  
// ─── Projects ─────────────────────────────────────────────
export const projectsApi = {
  list: () => request<Project[]>("/projects"),
  get: (id: string) => request<Project>(`/projects/${id}`),
  create: (input: Partial<Project>) => request<Project>("/projects", { method: "POST", body: JSON.stringify(input) }),
  update: (id: string, input: Partial<Project>) => request<Project>(`/projects/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
  delete: (id: string) => request<void>(`/projects/${id}`, { method: "DELETE" }),
};

// ─── Time Entries ─────────────────────────────────────────
export const timeEntriesApi = {
  list: (projectId: string) => request<TimeEntry[]>(`/projects/${projectId}/time-entries`),
  start: (projectId: string, description?: string) =>
    request<TimeEntry>(`/projects/${projectId}/time-entries/start`, { method: "POST", body: JSON.stringify({ description }) }),
  stop: (entryId: string, projectId: string) =>
    request<TimeEntry>(`/projects/${projectId}/time-entries/${entryId}/stop`, { method: "POST", body: JSON.stringify({}) }),
  update: (projectId: string, entryId: string, data: Partial<TimeEntry>) =>
    request<TimeEntry>(`/projects/${projectId}/time-entries/${entryId}`, { method: "PATCH", body: JSON.stringify(data) }),
  delete: (projectId: string, entryId: string) =>
    request<void>(`/projects/${projectId}/time-entries/${entryId}`, { method: "DELETE" }),
};

// ─── Invoices ─────────────────────────────────────────────
export const invoicesApi = {
  list: (params?: { status?: string; page?: number; pageSize?: number }) => {
    const qs = params ? "?" + new URLSearchParams(params as Record<string, string>).toString() : "";
    return requestPaginated<Invoice>(`/invoices${qs}`);
  },
  get: (id: string) => request<Invoice>(`/invoices/${id}`),
  stats: () => request<InvoiceStats>("/invoices/stats"),
  create: (input: {
    clientName: string; clientEmail?: string; clientAddress?: string;
    currency?: string; taxRate?: number; notes?: string; dueDate?: string;
    lines: { description: string; quantity: number; unitPrice: number; projectId?: string }[];
  }) => request<Invoice>("/invoices", { method: "POST", body: JSON.stringify(input) }),
  updateStatus: (id: string, status: Invoice["status"]) =>
    request<Invoice>(`/invoices/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
  delete: (id: string) => request<void>(`/invoices/${id}`, { method: "DELETE" }),
};

// ─── Members ──────────────────────────────────────────────
export const membersApi = {
  list: () => request<Member[]>("/members"),
  listInvitations: () => request<Invitation[]>("/members/invitations"),
  invite: (email: string, role: string) =>
    request<Invitation>("/members/invite", { method: "POST", body: JSON.stringify({ email, role }) }),
  changeRole: (userId: string, role: string) =>
    request<Member>(`/members/${userId}/role`, { method: "PATCH", body: JSON.stringify({ role }) }),
  remove: (userId: string) => request<void>(`/members/${userId}`, { method: "DELETE" }),
  revokeInvitation: (id: string) => request<void>(`/members/invitations/${id}`, { method: "DELETE" }),
};

// ─── Billing ──────────────────────────────────────────────
export const billingApi = {
  createCheckout: (plan: "BASIC" | "PRO") =>
    request<{ url: string }>("/billing/checkout", {
      method: "POST",
      body: JSON.stringify({ plan, returnUrl: typeof window !== "undefined" ? window.location.origin + "/billing" : "" }),
    }),
  createPortal: () =>
    request<{ url: string }>("/billing/portal", {
      method: "POST",
      body: JSON.stringify({ returnUrl: typeof window !== "undefined" ? window.location.origin + "/billing" : "" }),
    }),
};

// ─── Audit ────────────────────────────────────────────────
export const auditApi = {
  list: (params?: { page?: number; pageSize?: number; action?: string; userId?: string; from?: string; to?: string }) => {
    const qs = params ? "?" + new URLSearchParams(params as Record<string, string>).toString() : "";
    return requestPaginated<AuditLog>(`/audit${qs}`);
  },
};

// ─── Org ──────────────────────────────────────────────────
export const orgApi = {
  getCurrent: () => request<Organization & { members: Member[] }>("/organizations/current"),
};
