import type { Department, Role } from "@prisma/client";

export interface AuthenticatedContext {
  userId: string;
  email: string;
  name: string;
  title: string;
  initials: string;
  organisationId: string;
  membershipId: string;
  role: Role;
  department: Department;
  tokenVersion: number;
}

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      auth?: AuthenticatedContext;
    }
  }
}

export {};
