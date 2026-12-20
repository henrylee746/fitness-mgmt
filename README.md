# Health and Fitness Club Management System

![The Fitness Mgmt homepage, with a preview of the member dashboard](docs/homepage.jpg)

<div align="center">

**Built with Next.js, Prisma ORM, PostgreSQL, and Better Auth**

A modern, full-stack gym management system supporting members, trainers, bookings, sessions, and health metrics with authentication.

This started as the final project for COMP 3005 (Fall 2025) and has been developed further since.

[Live Demo](https://comp-3005-fp.vercel.app/)

![Next.js](https://img.shields.io/badge/Next.js-16.2-black?style=flat-square&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-6.0-blue?style=flat-square&logo=typescript)
![Prisma](https://img.shields.io/badge/Prisma-7.5-2D3748?style=flat-square&logo=prisma)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18-316192?style=flat-square&logo=postgresql)

</div>

---

## Features

- **Authentication** - Secure signup/signin with Better Auth
- **User Roles** - Member, Trainer, and Admin portals
- **Dashboard** - Real-time metrics and session tracking
- **Booking System** - Register for group classes and personal sessions
- **Health Tracking** - Monitor weight and fitness goals over time
- **Modern UI** - Built with shadcn/ui and Tailwind CSS
- **Dark Mode** - Full theme support

## Tech Stack

| Category            | Technology                              |
| ------------------- | --------------------------------------- |
| **Framework**       | Next.js 16.2 (App Router)               |
| **Language**        | TypeScript 6.0                          |
| **Database**        | PostgreSQL 18                           |
| **ORM**             | Prisma 7.5                              |
| **Auth**            | Better Auth 1.5                         |
| **Styling**         | Tailwind CSS 4 + shadcn/ui              |
| **Icons**           | Lucide React, React Icons, Tabler Icons |
| **Package Manager** | bun                                     |
| **Deployment**      | Vercel                                  |

---

## Demo Accounts

The live deployment runs in **demo mode** by default. Because the custom domain (`fitnessmgmt.tech`) is retired, email-dependent flows (sign-up verification, password reset, email changes, account deletion) and Google OAuth are hidden and disabled on the server.

Use any of the pre-seeded accounts below (password for all: `Password123!`), or click a role card directly on `/signin`:

| Role        | Name          | Email                 |
| ----------- | ------------- | --------------------- |
| **Member**  | Henry Lee     | `henry@example.com`   |
| **Trainer** | John Peterson | `johnp@example.com`   |
| **Admin**   | Michael Tran  | `michael@example.com` |

> To re-enable email verification and Google OAuth with your own domain, set `DEMO_MODE=false` along with your `BETTER_AUTH_URL`, Resend, and Google OAuth environment variables. To populate the demo accounts on a database, run `cd fitness && bun prisma/seed.ts`.

---

## Documentation

- **Application flow** - See [`fitness/docs/flow.md`](fitness/docs/flow.md)

---

## Roadmap

- [x] Email + Password Signup/Login
- [x] Email Verification
- [x] Member, Trainer, and Admin portals (RBAC)
- [x] Health metrics tracking
- [x] UI Renovation
- [x] OAuth authentication w/ Google Cloud
- [ ] Advanced filtering (sort sessions by date, trainer availability)
- [ ] Notification system for upcoming classes
---
