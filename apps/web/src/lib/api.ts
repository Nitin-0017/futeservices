import type {
  AuditLogEntry,
  ChangeStatus,
  Department,
  DetectedChange,
  DocumentVersion,
  NotificationItem,
  Organisation,
  Project,
  ProjectDocument,
  ReviewDecision,
  ReviewHistoryEntry,
  ReviewQueueChange,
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

export interface UploadDocumentResult {
  document: ProjectDocument;
  version: DocumentVersion;
}

export interface CompareVersionResult {
  version: DocumentVersion;
  comparedFromVersionNumber: string;
  changes: DetectedChange[];
}

export interface DecideChangeResult {
  change: DetectedChange;
  decision: ReviewDecision;
}

export interface ListChangesQuery {
  status?: ChangeStatus | "all";
  projectId?: string;
  department?: Department;
  category?: string;
  search?: string;
}

function uploadWithProgress<T>(
  path: string,
  formData: FormData,
  onProgress?: (percent: number) => void,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE_URL}${path}`, true);
    xhr.withCredentials = true;

    const csrfToken = csrfTokenMemory ?? readCsrfCookie();
    if (csrfToken) {
      xhr.setRequestHeader("X-CSRF-Token", csrfToken);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        const pct = Math.min(100, Math.round((event.loaded / event.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onerror = () => {
      reject(
        new ApiError(
          0,
          "NETWORK_ERROR",
          "Unable to reach the server. Please verify the API is running and try again.",
        ),
      );
    };

    xhr.onload = () => {
      let payload: unknown = null;
      try {
        payload = JSON.parse(xhr.responseText);
      } catch {
        // Non-JSON response
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        if (payload && typeof payload === "object" && "data" in payload) {
          resolve((payload as { data: T }).data);
        } else {
          resolve(payload as T);
        }
        return;
      }

      const errorObj =
        payload &&
        typeof payload === "object" &&
        "error" in payload &&
        payload.error &&
        typeof payload.error === "object"
          ? (payload.error as { code?: string; message?: string })
          : undefined;

      reject(
        new ApiError(
          xhr.status,
          errorObj?.code ?? "UPLOAD_FAILED",
          errorObj?.message ?? "Upload failed. Please check your file and try again.",
        ),
      );
    };

    xhr.send(formData);
  });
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

  uploadDocument(
    projectId: string,
    params: {
      title: string;
      category: "PROJECT_BRIEF" | "DESIGN_ADDENDUM" | "LAUNCH_SPECIFICATION";
      note?: string;
      file: File;
      onProgress?: (percent: number) => void;
    },
  ): Promise<UploadDocumentResult> {
    const formData = new FormData();
    formData.append("title", params.title);
    formData.append("category", params.category);
    if (params.note?.trim()) {
      formData.append("note", params.note.trim());
    }
    formData.append("file", params.file);

    return uploadWithProgress<UploadDocumentResult>(
      `/projects/${encodeURIComponent(projectId)}/documents`,
      formData,
      params.onProgress,
    );
  },

  uploadDocumentVersion(
    documentId: string,
    params: {
      note?: string;
      file: File;
      onProgress?: (percent: number) => void;
    },
  ): Promise<UploadDocumentResult> {
    const formData = new FormData();
    if (params.note?.trim()) {
      formData.append("note", params.note.trim());
    }
    formData.append("file", params.file);

    return uploadWithProgress<UploadDocumentResult>(
      `/documents/${encodeURIComponent(documentId)}/versions`,
      formData,
      params.onProgress,
    );
  },

  getVersionDownloadUrl(documentId: string, versionId: string): string {
    return `${API_BASE_URL}/documents/${encodeURIComponent(documentId)}/versions/${encodeURIComponent(versionId)}/download`;
  },

  compareVersion(
    documentId: string,
    versionId: string,
  ): Promise<CompareVersionResult> {
    return request<CompareVersionResult>(
      `/documents/${encodeURIComponent(documentId)}/versions/${encodeURIComponent(versionId)}/compare`,
      { method: "POST" },
    );
  },

  retryComparison(
    documentId: string,
    versionId: string,
  ): Promise<CompareVersionResult> {
    return request<CompareVersionResult>(
      `/documents/${encodeURIComponent(documentId)}/versions/${encodeURIComponent(versionId)}/retry-comparison`,
      { method: "POST" },
    );
  },

  listChanges(query: ListChangesQuery = {}): Promise<{ changes: ReviewQueueChange[] }> {
    const params = new URLSearchParams();
    if (query.status) params.set("status", query.status);
    if (query.projectId) params.set("projectId", query.projectId);
    if (query.department) params.set("department", query.department);
    if (query.category) params.set("category", query.category);
    if (query.search?.trim()) params.set("search", query.search.trim());
    const qs = params.toString();
    return request<{ changes: ReviewQueueChange[] }>(`/changes${qs ? `?${qs}` : ""}`);
  },

  getChangeDetail(changeId: string): Promise<{
    change: ReviewQueueChange;
    decisions: ReviewDecision[];
  }> {
    return request(`/changes/${encodeURIComponent(changeId)}`);
  },

  listReviewHistory(): Promise<{ history: ReviewHistoryEntry[] }> {
    return request<{ history: ReviewHistoryEntry[] }>("/review-desk/history");
  },

  decideChange(
    changeId: string,
    payload: { decision: "approved" | "rejected"; comment: string },
  ): Promise<DecideChangeResult> {
    return request<DecideChangeResult>(
      `/changes/${encodeURIComponent(changeId)}/decision`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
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
