import type { Role } from "./roles";

// System rights. IT Superadmin holds every right. IT Admin holds every right except changing fees,
// facility types and document requirements, and managing Superadmin accounts.
// Everyone else gets rights only through their normal role.
export const RIGHTS = {
  "fees.view":        { label: "View the fee schedule", roles: ["FINANCE_OFFICER", "FINANCE_HEAD", "IT_ADMIN", "AUDITOR", "REGISTRAR", "DEPUTY_REGISTRAR"] },
  "fees.edit":        { label: "Change fees and add fee lines", roles: ["FINANCE_OFFICER", "FINANCE_HEAD"] },
  "types.view":       { label: "View facility types", roles: ["IT_ADMIN", "REGISTRATION_HEAD", "LICENSING_HEAD", "REGISTRAR", "DEPUTY_REGISTRAR", "AUDITOR"] },
  "types.manage":     { label: "Create, rename, re-rank and retire facility types", roles: [] },
  "docs.view":        { label: "View document requirements", roles: ["IT_ADMIN", "REGISTRATION_HEAD", "REGISTRAR", "DEPUTY_REGISTRAR", "AUDITOR"] },
  "docs.edit":        { label: "Add document requirements and edit their wording and date rules", roles: [] },
  "docs.manage":      { label: "Make documents required or optional, retire them, change which facility types they apply to", roles: [] },
  "registry.manage": { label: "Upload council gazettes (MDC, N&MC, Pharmacy, AHPC …) for PIN look-up", roles: [] },
  "registry.view":   { label: "Search the gazette register", roles: ["IT_ADMIN", "REGISTRATION_OFFICER", "REGISTRATION_HEAD", "LICENSING_OFFICER", "LICENSING_HEAD", "REGISTRAR", "DEPUTY_REGISTRAR", "AUDITOR"] },
  "form.lists":      { label: "Change application form lists (services, allied services, equipment, staff types, ownership types)", roles: [] },
  "users.staff":      { label: "Create, edit, disable and reset staff, IT Admin and facility accounts", roles: ["IT_ADMIN"] },
  "users.it":         { label: "Create or change IT Superadmin accounts", roles: [] },
  "teams.manage":     { label: "Manage inspection teams", roles: ["IT_ADMIN", "INSPECTION_HEAD"] },
  "facility.contact": { label: "Correct facility contact details", roles: ["IT_ADMIN"] },
  "facility.edit":    { label: "Edit any facility record (type, region, status, licence dates)", roles: ["IT_ADMIN"] },
  "workflow.override":{ label: "Act at any workflow stage on behalf of any role", roles: ["IT_ADMIN"] },
  "explorer":         { label: "Query the data explorer and export CSV", roles: ["IT_ADMIN", "AUDITOR", "REGISTRAR", "DEPUTY_REGISTRAR"] },
  "explorer.users":   { label: "Include user accounts in the data explorer", roles: ["AUDITOR", "IT_ADMIN"] },
  "sql":              { label: "Run read-only SQL queries", roles: ["IT_ADMIN"] },
  "announce":         { label: "Post site banners and send notices to staff or facilities", roles: ["IT_ADMIN"] },
  "audit":            { label: "View the full audit trail", roles: ["IT_ADMIN", "AUDITOR"] },
  "settings.view":    { label: "View system settings", roles: ["IT_ADMIN"] },
  "settings.edit":    { label: "Change system settings, themes, holidays and contacts", roles: ["IT_ADMIN"] },
  "demo":             { label: "Load or clear demo data", roles: ["IT_ADMIN"] },
} satisfies Record<string, { label: string; roles: Role[] }>;
export type Right = keyof typeof RIGHTS;

export const isSuper = (role: string) => role === "IT_SUPERADMIN";
export function can(role: string, right: Right) {
  return isSuper(role) || (RIGHTS[right].roles as readonly string[]).includes(role);
}
// Role list check with the superadmin override
export function allowed(role: string, roles: readonly string[]) { return isSuper(role) || roles.includes(role); }
// IT Superadmin and IT Admin may act at any workflow stage on behalf of another role
export const overrides = (role: string) => can(role, "workflow.override");
export const rightsOf = (role: string) => (Object.keys(RIGHTS) as Right[]).filter((r) => can(role, r));
