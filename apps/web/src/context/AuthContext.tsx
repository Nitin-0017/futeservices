import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { ApiError, api, type WorkspaceOverviewPayload } from "@/lib/api";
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

interface AuthContextValue {
  user: User | null;
  organisation: Organisation | null;
  isAuthenticated: boolean;
  isLoadingAuth: boolean;
  isLoadingData: boolean;
  dataError: string | null;
  signIn: (
    email: string,
    password: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
  refreshWorkspace: () => Promise<void>;
  // Strictly server-verified, organisation-scoped data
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
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  getProjectById: (projectId: string) => Project | undefined;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const EMPTY_WORKSPACE: Omit<WorkspaceOverviewPayload, "organisation"> = {
  organisationMembers: [],
  projects: [],
  documents: [],
  documentVersions: [],
  detectedChanges: [],
  reviewDecisions: [],
  notifications: [],
  auditLogs: [],
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [organisation, setOrganisation] = useState<Organisation | null>(null);
  const [workspace, setWorkspace] = useState(EMPTY_WORKSPACE);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    setIsLoadingData(true);
    setDataError(null);
    try {
      const data = await api.getWorkspaceOverview();
      setOrganisation(data.organisation);
      setWorkspace({
        organisationMembers: data.organisationMembers,
        projects: data.projects,
        documents: data.documents,
        documentVersions: data.documentVersions,
        detectedChanges: data.detectedChanges,
        reviewDecisions: data.reviewDecisions,
        notifications: data.notifications,
        auditLogs: data.auditLogs,
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setUser(null);
        setOrganisation(null);
        setWorkspace(EMPTY_WORKSPACE);
        return;
      }
      setDataError(
        err instanceof Error
          ? err.message
          : "Unable to load organisation workspace data.",
      );
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  // Restore HTTP-only cookie session on initial load (no localStorage secrets)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const session = await api.me();
        if (cancelled) return;
        setUser(session.user);
        setOrganisation(session.organisation);
        await loadWorkspace();
      } catch {
        if (!cancelled) {
          setUser(null);
          setOrganisation(null);
          setWorkspace(EMPTY_WORKSPACE);
        }
      } finally {
        if (!cancelled) {
          setIsLoadingAuth(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [loadWorkspace]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      try {
        const session = await api.login(email, password);
        setUser(session.user);
        setOrganisation(session.organisation);
        await loadWorkspace();
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : "Invalid email or password. Please check your credentials and try again.",
        };
      }
    },
    [loadWorkspace],
  );

  const signOut = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // Clear local session state even if network call fails
    } finally {
      setUser(null);
      setOrganisation(null);
      setWorkspace(EMPTY_WORKSPACE);
      setDataError(null);
    }
  }, []);

  const markNotificationRead = useCallback(async (notificationId: string) => {
    try {
      await api.markNotificationRead(notificationId);
      setWorkspace((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) =>
          n.id === notificationId ? { ...n, read: true } : n,
        ),
      }));
    } catch {
      // Ignore silent read failure; UI remains truthful on next refresh
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    try {
      await api.markAllNotificationsRead();
      setWorkspace((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => ({ ...n, read: true })),
      }));
    } catch {
      // Keep UI truthful on failure
    }
  }, []);

  const unreadNotificationCount = useMemo(
    () => workspace.notifications.filter((n) => !n.read).length,
    [workspace.notifications],
  );

  const pendingReviewCount = useMemo(
    () => workspace.detectedChanges.filter((c) => c.status === "pending").length,
    [workspace.detectedChanges],
  );

  const getProjectById = useCallback(
    (projectId: string) => workspace.projects.find((p) => p.id === projectId),
    [workspace.projects],
  );

  const value: AuthContextValue = {
    user,
    organisation,
    isAuthenticated: Boolean(user && organisation),
    isLoadingAuth,
    isLoadingData,
    dataError,
    signIn,
    signOut,
    refreshWorkspace: loadWorkspace,
    projects: workspace.projects,
    documents: workspace.documents,
    documentVersions: workspace.documentVersions,
    detectedChanges: workspace.detectedChanges,
    reviewDecisions: workspace.reviewDecisions,
    notifications: workspace.notifications,
    auditLogs: workspace.auditLogs,
    organisationMembers: workspace.organisationMembers,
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
