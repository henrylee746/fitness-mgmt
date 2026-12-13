import prisma from "@/lib/prisma";
import { getSession, getActiveMemberRole } from "@/lib/actions";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/*Filters Sessions by Trainer*/
export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const activeMemberRole = await getActiveMemberRole();
    if (activeMemberRole !== "trainer") {
      return jsonResponse(
        { error: "You do not have the role of trainer to access this page." },
        403,
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return jsonResponse({ error: "Invalid request body" }, 400);
    }

    const { id } = body as { id?: unknown };
    let trainerId: number | undefined;
    if (id !== undefined && id !== null && id !== "") {
      if (typeof id !== "string" && typeof id !== "number") {
        return jsonResponse({ error: "Invalid trainer ID" }, 400);
      }
      const parsedId = Number(id);
      if (
        !Number.isInteger(parsedId) ||
        parsedId <= 0 ||
        parsedId > 2147483647
      ) {
        return jsonResponse({ error: "Invalid trainer ID" }, 400);
      }
      trainerId = parsedId;
    }

    const sessions = await prisma.classSession.findMany({
      where: {
        ...(trainerId !== undefined ? { trainerId } : {}),
        dateTime: {
          gte: new Date(),
        },
      },
      orderBy: {
        dateTime: "asc",
      },
      include: {
        room: true,
        trainer: true,
        _count: {
          select: { bookings: true },
        },
      },
    });
    return jsonResponse(sessions, 200);
  } catch (err) {
    console.error(err);
    return jsonResponse({ error: "Failed to search trainer" }, 500);
  }
}
