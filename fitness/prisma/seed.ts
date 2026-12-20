import { PrismaClient } from "../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";
import "dotenv/config";
import { DEFAULT_ORGANIZATION } from "../src/lib/roles";
import { DEMO_PASSWORD } from "../src/lib/demo";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({
  adapter,
});

function futureUtcDate(daysFromNow: number, hourUtc: number): Date {
  const date = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
  date.setUTCHours(hourUtc, 0, 0, 0);
  return date;
}

function pastUtcDate(daysAgo: number, hourUtc: number): Date {
  const date = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
  date.setUTCHours(hourUtc, 0, 0, 0);
  return date;
}

async function main() {
  console.log("Seeding database...");

  console.log("Cleaning up existing data...");
  await prisma.healthMetric.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.classSession.deleteMany();
  await prisma.room.deleteMany();
  await prisma.trainer.deleteMany();
  await prisma.member.deleteMany();
  await prisma.invitation.deleteMany();
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();
  console.log("Cleaned up existing data");

  const organization = await prisma.organization.create({
    data: {
      id: "org_fitness_001",
      name: DEFAULT_ORGANIZATION.name,
      slug: DEFAULT_ORGANIZATION.slug,
      logo: null,
      metadata: null,
    },
  });

  console.log("Created organization");

  const seedPassword = process.env.SEED_USER_PASSWORD || DEMO_PASSWORD;
  const passwordHash = await hashPassword(seedPassword);

  const seedUsers = [
    {
      id: "user_henry_001",
      name: "Henry Lee",
      firstName: "Henry",
      lastName: "Lee",
      email: "henry@example.com",
      role: "member",
    },
    {
      id: "user_sarah_002",
      name: "Sarah Kim",
      firstName: "Sarah",
      lastName: "Kim",
      email: "sarah@example.com",
      role: "member",
    },
    {
      id: "user_michael_003",
      name: "Michael Tran",
      firstName: "Michael",
      lastName: "Tran",
      email: "michael@example.com",
      role: "admin",
    },
    {
      id: "user_john_004",
      name: "John Peterson",
      firstName: "John",
      lastName: "Peterson",
      email: "johnp@example.com",
      role: "trainer",
    },
  ] as const;

  const createdMembers = [];
  for (const seedUser of seedUsers) {
    await prisma.user.create({
      data: {
        id: seedUser.id,
        name: seedUser.name,
        email: seedUser.email,
        emailVerified: true,
      },
    });
    await prisma.account.create({
      data: {
        id: `account_${seedUser.id}`,
        accountId: seedUser.id,
        providerId: "credential",
        userId: seedUser.id,
        password: passwordHash,
      },
    });
    const member = await prisma.member.create({
      data: {
        userId: seedUser.id,
        firstName: seedUser.firstName,
        lastName: seedUser.lastName,
        email: seedUser.email,
        organizationId: organization.id,
        role: seedUser.role,
      },
    });
    createdMembers.push(member);
  }

  console.log("Created users, credential accounts, and members");

  const trainer1 = await prisma.trainer.create({
    data: {
      userId: "user_john_004",
      name: "John Peterson",
      email: "johnp@example.com",
    },
  });

  const trainer2 = await prisma.trainer.create({
    data: {
      name: "Lisa Roberts",
      email: "lisa@example.com",
    },
  });

  const createdTrainers = [trainer1, trainer2];
  console.log("Created trainers");

  const room1 = await prisma.room.create({
    data: { name: "Studio A", capacity: 20 },
  });

  const room2 = await prisma.room.create({
    data: { name: "Studio B", capacity: 15 },
  });

  const room3 = await prisma.room.create({
    data: { name: "Cycling Room", capacity: 12 },
  });

  const createdRooms = [room1, room2, room3];
  console.log("Created rooms");

  const session1 = await prisma.classSession.create({
    data: {
      trainerId: createdTrainers[0].id,
      name: "Lifting with John",
      roomId: createdRooms[0].id,
      dateTime: futureUtcDate(2, 10),
      durationMinutes: 60,
      capacity: 20,
    },
  });

  const session2 = await prisma.classSession.create({
    data: {
      trainerId: createdTrainers[0].id,
      name: "Yoga with John",
      roomId: createdRooms[1].id,
      dateTime: futureUtcDate(4, 14),
      durationMinutes: 60,
      capacity: 15,
    },
  });

  const session3 = await prisma.classSession.create({
    data: {
      trainerId: createdTrainers[1].id,
      name: "Calisthenics with Lisa",
      roomId: createdRooms[2].id,
      dateTime: futureUtcDate(6, 18),
      durationMinutes: 60,
      capacity: 12,
    },
  });

  const session4 = await prisma.classSession.create({
    data: {
      trainerId: createdTrainers[1].id,
      name: "Deep meditation with Lisa",
      roomId: createdRooms[0].id,
      dateTime: futureUtcDate(8, 9),
      durationMinutes: 60,
      capacity: 10,
    },
  });

  const createdSessions = [session1, session2, session3, session4];
  console.log("Created class sessions");

  await prisma.booking.create({
    data: {
      memberId: createdMembers[0].id,
      classSessionId: createdSessions[0].id,
    },
  });

  await prisma.booking.create({
    data: {
      memberId: createdMembers[1].id,
      classSessionId: createdSessions[0].id,
    },
  });

  await prisma.booking.create({
    data: {
      memberId: createdMembers[1].id,
      classSessionId: createdSessions[2].id,
    },
  });

  await prisma.booking.create({
    data: {
      memberId: createdMembers[2].id,
      classSessionId: createdSessions[1].id,
    },
  });

  console.log("Created bookings");

  await prisma.healthMetric.create({
    data: {
      memberId: createdMembers[0].id,
      weight: 184,
      weightGoal: 175,
      timestamp: pastUtcDate(1, 12),
    },
  });

  await prisma.healthMetric.create({
    data: {
      memberId: createdMembers[0].id,
      weight: 186,
      weightGoal: 176,
      timestamp: pastUtcDate(14, 12),
    },
  });

  await prisma.healthMetric.create({
    data: {
      memberId: createdMembers[1].id,
      weight: 150,
      weightGoal: 145,
      timestamp: pastUtcDate(2, 12),
    },
  });

  await prisma.healthMetric.create({
    data: {
      memberId: createdMembers[2].id,
      weight: 170,
      weightGoal: 175,
      timestamp: pastUtcDate(3, 12),
    },
  });

  console.log("Database seed completed successfully!");
  console.log("   - 1 Organization");
  console.log("   - 4 Users with credential accounts");
  console.log("   - 4 Members");
  console.log("   - 2 Trainers");
  console.log("   - 3 Rooms");
  console.log("   - 4 Class Sessions");
  console.log("   - 4 Bookings");
  console.log("   - 4 Health Metrics");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
