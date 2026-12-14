import prisma from "@/lib/prisma";
import { getActiveMemberRole, getSession } from "@/lib/server-queries";
import { canAccessTrainerPortal } from "@/lib/roles";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/*Member Search Functionality in Trainers tab*/
export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const role = await getActiveMemberRole();
    if (!canAccessTrainerPortal(role)) {
      return jsonResponse(
        { error: "You do not have trainer or admin access to use this endpoint." },
        403,
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return jsonResponse({ error: "Invalid request body" }, 400);
    }

    const { name } = body as { name?: unknown };
    if (name === undefined || name === null || name === "") {
      return jsonResponse([], 200);
    }
    if (typeof name !== "string") {
      return jsonResponse({ error: "Invalid member name" }, 400);
    }

    const trimmedName = name.trim();
    if (!trimmedName) {
      return jsonResponse([], 200);
    }

    //Regex to split name into first and last name if there is 1 or more spaces
    const parts = trimmedName.split(/\s+/);
    const firstName = parts[0];
    const lastName = parts[1];

    const members = await prisma.memberInfo.findMany({
      where: lastName
        ? {
            AND: [
              { firstName: { equals: firstName, mode: "insensitive" } },
              { lastName: { equals: lastName, mode: "insensitive" } },
            ],
          }
        : {
            //If only one word, see if it matches either first or last name
            OR: [
              { firstName: { equals: firstName, mode: "insensitive" } },
              { lastName: { equals: firstName, mode: "insensitive" } },
            ],
          },
    });

    return jsonResponse(members, 200);
  } catch (err) {
    console.error(err);
    return jsonResponse({ error: "Failed to search members" }, 500);
  }
}
