
import { NextRequest } from "next/server";
import { createHash } from "crypto";
import { prisma } from "./prisma";

export async function getAuthenticatedUser(
  request: NextRequest
) {
  try {
    // Read Authorization header
    const authorization = request.headers.get("authorization");

    if (!authorization || !authorization.startsWith("Bearer ")) {
      return null;
    }

    // Extract original token
    const token = authorization.slice(7).trim();

    if (!token) {
      return null;
    }

    // Hash token to compare with database
    const tokenHash = createHash("sha256")
      .update(token)
      .digest("hex");

    // Find valid token and its user
    const apiToken = await prisma.apiToken.findUnique({
      where: {
        tokenHash,
      },
      include: {
        user: true,
      },
    });

    // Reject missing or expired tokens
    if (
      !apiToken ||
      (apiToken.expiresAt &&
        apiToken.expiresAt.getTime() <= Date.now())
    ) {
      return null;
    }

    // Return authenticated user
    return apiToken.user;

  } catch (error) {
    console.error("Authentication failed:", error);
    return null;
  }
}
