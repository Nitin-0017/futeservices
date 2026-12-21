import type { LucideIcon } from "lucide-react";
import {
  Bell,
  Building2,
  ClipboardCheck,
  FileDiff,
  FileText,
  Home,
  Settings,
} from "lucide-react";
import type { Role } from "@/types/domain";

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  section: "primary" | "governance";
  roles: Role[];
  description: string;
  badgeType?: "pending_reviews" | "unread_notifications";
}

export const NAV_ITEMS: NavItem[] = [
  {
    label: "Project Office",
    to: "/",
    icon: Home,
    section: "primary",
    roles: ["designer", "reviewer", "marketing", "sales"],
    description: "Working overview for your role",
  },
  {
    label: "Projects",
    to: "/projects",
    icon: Building2,
    section: "primary",
    roles: ["designer", "reviewer", "marketing", "sales"],
    description: "Active project dossiers in your organisation",
  },
  {
    label: "Documents & Versions",
    to: "/documents",
    icon: FileText,
    section: "primary",
    roles: ["designer", "reviewer", "marketing", "sales"],
    description: "Immutable brief archive and version ledger",
  },
  {
    label: "Change Intelligence",
    to: "/changes",
    icon: FileDiff,
    section: "primary",
    roles: ["designer", "reviewer", "marketing", "sales"],
    description: "Side-by-side brief comparisons and impact evidence",
  },
  {
    label: "Review Desk",
    to: "/review-desk",
    icon: ClipboardCheck,
    section: "governance",
    roles: ["reviewer", "designer"],
    description: "Pending approvals, reviewer comments, and decisions",
    badgeType: "pending_reviews",
  },
  {
    label: "Notifications",
    to: "/notifications",
    icon: Bell,
    section: "governance",
    roles: ["designer", "reviewer", "marketing", "sales"],
    description: "Role-scoped updates and release notices",
    badgeType: "unread_notifications",
  },
  {
    label: "Organisation Settings",
    to: "/settings",
    icon: Settings,
    section: "governance",
    roles: ["designer", "reviewer", "marketing", "sales"],
    description: "Workspace details, members, and access boundaries",
  },
];

export function getNavForRole(role: Role): NavItem[] {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}
