import type {
  AuditLogEntry,
  DetectedChange,
  DocumentVersion,
  NotificationItem,
  Organisation,
  Project,
  ProjectDocument,
  ReviewDecision,
  User,
} from "@/types/domain";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) || "/api";

let csrfTokenMemory: string | null = null;

export function setCsrfToken(token: string | null) {
  csrfTokenMemory = token;
}

function readCsrfCookie(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith("pcd_csrf="));
  return match ? decodeURIComponent(match.slice("pcd_csrf=".length)) : null;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const method = (options.method ?? "GET").toUpperCase();
  const headers = new Headers(options.headers);

  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    const csrfToken = csrfTokenMemory ?? readCsrfCookie();
    if (csrfToken) {
      headers.set("X-CSRF-Token", csrfToken);
    }
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      method,
      headers,
      credentials: "include",
    });
  } catch {
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Unable to reach the server. Please verify the API is running and try again.",
    );
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    // Response may have no JSON body
  }

  if (!response.ok) {
    const errorObj =
      payload &&
      typeof payload === "object" &&
      "error" in payload &&
      payload.error &&
      typeof payload.error === "object"
        ? (payload.error as { code?: string; message?: string })
        : undefined;

    throw new ApiError(
      response.status,
      errorObj?.code ?? "REQUEST_FAILED",
      errorObj?.message ?? "Request failed. Please try again.",
    );
  }

  if (payload && typeof payload === "object" && "data" in payload) {
    return (payload as { data: T }).data;
  }

  return payload as T;
}

export interface AuthPayload {
  user: User;
  organisation: Organisation;
  csrfToken: string;
}

export interface WorkspaceOverviewPayload {
  organisation: Organisation;
  organisationMembers: User[];
  projects: Project[];
  documents: ProjectDocument[];
  documentVersions: DocumentVersion[];
  detectedChanges: DetectedChange[];
  reviewDecisions: ReviewDecision[];
  notifications: NotificationItem[];
  auditLogs: AuditLogEntry[];
}

export const api = {
  async login(email: string, password: string): Promise<AuthPayload> {
    const data = await request<AuthPayload>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setCsrfToken(data.csrfToken);
    return data;
  },

  async me(): Promise<AuthPayload> {
    const data = await request<AuthPayload>("/auth/me");
    setCsrfToken(data.csrfToken);
    return data;
  },

  async logout(): Promise<void> {
    try {
      await request<{ loggedOut: boolean }>("/auth/logout", {
        method: "POST",
      });
    } finally {
      setCsrfToken(null);
    }
  },

  getWorkspaceOverview(): Promise<WorkspaceOverviewPayload> {
    return request<WorkspaceOverviewPayload>("/workspace/overview");
  },

  markNotificationRead(notificationId: string): Promise<{ notification: NotificationItem }> {
    return request<{ notification: NotificationItem }>(
      `/notifications/${encodeURIComponent(notificationId)}/read`,
      { method: "PATCH" },
    );
  },

  markAllNotificationsRead(): Promise<{ updated: boolean }> {
    return request<{ updated: boolean }>("/notifications/read-all", {
      method: "POST",
    });
  },
};
