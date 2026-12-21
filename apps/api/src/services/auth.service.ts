import bcrypt from "bcryptjs";
import { prisma } from "../config/prisma.js";
import { UnauthorizedError } from "../utils/errors.js";
import { signSessionToken } from "../utils/jwt.js";
import { mapAuthenticatedUser, mapOrganisation } from "../utils/mappers.js";

// Used to keep timing comparable when an account email does not exist
const DUMMY_PASSWORD_HASH =
  "$2b$12$C6UzMDM.H6dfI/f/IKxGhu67.L4M1E4lD/i5e5Q8bP2A9N0gN4f9G";

const GENERIC_LOGIN_ERROR =
  "Invalid email or password. Please check your credentials and try again.";

export async function loginWithCredentials(email: string, password: string) {
  const normalizedEmail = email.trim().toLowerCase();

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    include: {
      memberships: {
        where: { isActive: true },
        include: { organisation: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!user || !user.isActive) {
    await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
    throw new UnauthorizedError(GENERIC_LOGIN_ERROR);
  }

  const passwordValid = await bcrypt.compare(password, user.passwordHash);
  if (!passwordValid) {
    throw new UnauthorizedError(GENERIC_LOGIN_ERROR);
  }

  const activeMembership = user.memberships[0];
  if (!activeMembership) {
    throw new UnauthorizedError(GENERIC_LOGIN_ERROR);
  }

  const { token } = signSessionToken({
    userId: user.id,
    organisationId: activeMembership.organisationId,
    membershipId: activeMembership.id,
    role: activeMembership.role,
    tokenVersion: user.tokenVersion,
  });

  return {
    token,
    user: mapAuthenticatedUser(user, activeMembership),
    organisation: mapOrganisation(activeMembership.organisation),
  };
}

export async function getAuthenticatedProfile(
  userId: string,
  organisationId: string,
  membershipId: string,
) {
  const membership = await prisma.membership.findFirst({
    where: {
      id: membershipId,
      userId,
      organisationId,
      isActive: true,
      user: { isActive: true },
    },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          title: true,
          initials: true,
        },
      },
      organisation: true,
    },
  });

  if (!membership) {
    throw new UnauthorizedError("Session is no longer active.");
  }

  return {
    user: mapAuthenticatedUser(membership.user, membership),
    organisation: mapOrganisation(membership.organisation),
  };
}

export async function revokeUserSessions(userId: string): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: {
      tokenVersion: { increment: 1 },
    },
  });
}
