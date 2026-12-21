import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  AUDIT_LOGS,
  DETECTED_CHANGES,
  DOCUMENTS,
  DOCUMENT_VERSIONS,
  NOTIFICATIONS,
  ORGANISATIONS,
  PROJECTS,
  REVIEW_DECISIONS,
  SEED_USERS,
} from "@/data/seed";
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

const STORAGE_KEY = "pcd.phase1.sessionUserId";

interface AuthContextValue {
  user: User | null;
  organisation: Organisation | null;
  isAuthenticated: boolean;
  signInByEmail: (email: string) => { ok: boolean; error?: string };
  signInAsSeedUser: (userId: string) => void;
  signOut: () => void;
  // Strictly organisation-scoped selectors
  projects: Project[];
  documents: ProjectDocument[];
  documentVersions: DocumentVersion[];
  detectedChanges: DetectedChange[];
  reviewDecisions: ReviewDecision[];
  notifications: NotificationItem[];
  auditLogs: AuditLogEntry[];
  organisationMembers: User[];
  unreadNotificationCount: number;
  pendingReviewCount: number;
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: () => void;
  getProjectById: (projectId: string) => Project | undefined;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [userId, setUserId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  });

  const [readIds, setReadIds] = useState<string[]>([]);

  const user = useMemo(
    () => SEED_USERS.find((u) => u.id === userId) ?? null,
    [userId],
  );

  const organisation = useMemo(
    () =>
      user
        ? ORGANISATIONS.find((org) => org.id === user.organisationId) ?? null
        : null,
    [user],
  );

  useEffect(() => {
    try {
      if (userId) {
        localStorage.setItem(STORAGE_KEY, userId);
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }, [userId]);

  const signInByEmail = useCallback((email: string) => {
    const normalized = email.trim().toLowerCase();
    const matched = SEED_USERS.find(
      (u) => u.email.toLowerCase() === normalized,
    );
    if (!matched) {
      return {
        ok: false,
        error:
          "No Phase 1 preview account matched that email. Select a seeded account below to continue.",
      };
    }
    setUserId(matched.id);
    return { ok: true };
  }, []);

  const signInAsSeedUser = useCallback((seedUserId: string) => {
    const exists = SEED_USERS.some((u) => u.id === seedUserId);
    if (exists) {
      setUserId(seedUserId);
    }
  }, []);

  const signOut = useCallback(() => {
    setUserId(null);
  }, []);

  const markNotificationRead = useCallback((notificationId: string) => {
    setReadIds((prev) =>
      prev.includes(notificationId) ? prev : [...prev, notificationId],
    );
  }, []);

  // Organisation-scoped datasets (mirrors Phase 2 backend tenant isolation)
  const projects = useMemo(
    () =>
      user ? PROJECTS.filter((p) => p.organisationId === user.organisationId) : [],
    [user],
  );

  const documents = useMemo(
    () =>
      user
        ? DOCUMENTS.filter((d) => d.organisationId === user.organisationId)
        : [],
    [user],
  );

  const documentVersions = useMemo(
    () =>
      user
        ? DOCUMENT_VERSIONS.filter(
            (v) => v.organisationId === user.organisationId,
          )
        : [],
    [user],
  );

  const detectedChanges = useMemo(
    () =>
      user
        ? DETECTED_CHANGES.filter(
            (c) => c.organisationId === user.organisationId,
          )
        : [],
    [user],
  );

  const reviewDecisions = useMemo(
    () =>
      user
        ? REVIEW_DECISIONS.filter(
            (r) => r.organisationId === user.organisationId,
          )
        : [],
    [user],
  );

  const notifications = useMemo(
    () =>
      user
        ? NOTIFICATIONS.filter(
            (n) =>
              n.organisationId === user.organisationId &&
              n.targetRoles.includes(user.role),
          ).map((n) => ({
            ...n,
            read: n.read || readIds.includes(n.id),
          }))
        : [],
    [user, readIds],
  );

  const auditLogs = useMemo(
    () =>
      user
        ? AUDIT_LOGS.filter((a) => a.organisationId === user.organisationId)
        : [],
    [user],
  );

  const organisationMembers = useMemo(
    () =>
      user
        ? SEED_USERS.filter((u) => u.organisationId === user.organisationId)
        : [],
    [user],
  );

  const markAllNotificationsRead = useCallback(() => {
    setReadIds((prev) => [
      ...new Set([...prev, ...notifications.map((n) => n.id)]),
    ]);
  }, [notifications]);

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const pendingReviewCount = useMemo(
    () => detectedChanges.filter((c) => c.status === "pending").length,
    [detectedChanges],
  );

  const getProjectById = useCallback(
    (projectId: string) => projects.find((p) => p.id === projectId),
    [projects],
  );

  const value: AuthContextValue = {
    user,
    organisation,
    isAuthenticated: Boolean(user && organisation),
    signInByEmail,
    signInAsSeedUser,
    signOut,
    projects,
    documents,
    documentVersions,
    detectedChanges,
    reviewDecisions,
    notifications,
    auditLogs,
    organisationMembers,
    unreadNotificationCount,
    pendingReviewCount,
    markNotificationRead,
    markAllNotificationsRead,
    getProjectById,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return ctx;
}
