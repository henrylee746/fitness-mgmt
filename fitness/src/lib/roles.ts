export const VALID_ROLES = ["member", "trainer", "admin"] as const;

export type AppRole = (typeof VALID_ROLES)[number];

export const DEFAULT_ORGANIZATION = {
  slug: "fitnesspro-gym",
  name: "FitnessPro Gym",
} as const;

export function isAppRole(value: unknown): value is AppRole {
  return (
    typeof value === "string" &&
    (VALID_ROLES as readonly string[]).includes(value)
  );
}

function normalizeRole(role: string | null | undefined): string {
  return role?.trim().toLowerCase() ?? "";
}

export function getRoleHomePath(
  role: string | null | undefined,
): "/admin" | "/trainer" | "/member" {
  const normalized = normalizeRole(role);
  if (normalized === "admin") return "/admin";
  if (normalized === "trainer") return "/trainer";
  return "/member";
}

export function canAccessTrainerPortal(
  role: string | null | undefined,
): boolean {
  const normalized = normalizeRole(role);
  return normalized === "trainer" || normalized === "admin";
}

export function canAccessAdminPortal(
  role: string | null | undefined,
): boolean {
  return normalizeRole(role) === "admin";
}
