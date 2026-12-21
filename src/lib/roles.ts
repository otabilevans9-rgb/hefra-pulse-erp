export const ROLES = {
  FACILITY_MANAGER: "Facility Manager",
  FINANCE_OFFICER: "Finance Officer",
  FINANCE_HEAD: "Head, Finance",
  REGISTRATION_OFFICER: "Registration Officer",
  REGISTRATION_HEAD: "Head, Registration",
  REGIONAL_COORDINATOR: "Regional Coordinator",
  REGIONAL_OFFICER: "Regional Officer",
  REGIONAL_HEAD: "Regional Head",
  INSPECTION_OFFICER: "Inspection Officer",
  INSPECTION_HEAD: "Head, Inspection",
  ASSESSOR: "Assessor",
  LICENSING_OFFICER: "Licensing Officer",
  LICENSING_HEAD: "Head, Licensing",
  REGISTRAR: "Registrar",
  DEPUTY_REGISTRAR: "Deputy Registrar (Operations)",
  BOARD_CHAIR: "Board Chair",
  COMPLIANCE_OFFICER: "Compliance Officer",
  COMPLIANCE_HEAD: "Head, Compliance",
  IT_ADMIN: "IT Admin",
  IT_SUPERADMIN: "IT Superadmin",
  AUDITOR: "Auditor",
} as const;
export type Role = keyof typeof ROLES;
export const STAFF_ROLES = (Object.keys(ROLES) as Role[]).filter((r) => r !== "FACILITY_MANAGER");
export const REGION_SCOPED: Role[] = ["REGIONAL_COORDINATOR", "REGIONAL_OFFICER", "REGIONAL_HEAD"];
export const roleName = (r: string) => ROLES[r as Role] ?? r;

// ---- Report lists (from the spec) and who may view them
export const REPORTS = [
  { key: "registered", name: "Registered facilities" },
  { key: "scheduled", name: "Scheduled facilities for inspection" },
  { key: "inspected", name: "Inspected facilities" },
  { key: "longterm", name: "Long-term licence approved facilities" },
  { key: "provisional", name: "Provisional licence approved facilities" },
  { key: "denied", name: "Denied licence facilities" },
  { key: "pendinglic", name: "Pending licence facilities" },
  { key: "compliance", name: "Compliance reports" },
  { key: "pendingpay", name: "Pending payment facilities" },
  { key: "paid", name: "Paid facilities" },
] as const;
const ALL = REPORTS.map((r) => r.key);
export const REPORT_ACCESS: Record<Role, string[]> = {
  FACILITY_MANAGER: [],
  FINANCE_OFFICER: ALL, FINANCE_HEAD: ALL,
  REGISTRATION_OFFICER: ["registered", "pendingpay", "paid", "scheduled", "inspected"],
  REGISTRATION_HEAD: ["registered", "pendingpay", "paid", "scheduled", "inspected"],
  REGIONAL_COORDINATOR: ["registered", "pendingpay", "paid", "scheduled", "inspected"],
  REGIONAL_OFFICER: ["registered", "pendingpay", "paid", "scheduled", "inspected"],
  REGIONAL_HEAD: ["registered", "scheduled", "inspected"],
  INSPECTION_OFFICER: ["registered", "scheduled", "inspected"],
  INSPECTION_HEAD: ["registered", "scheduled", "inspected"],
  ASSESSOR: [],
  LICENSING_OFFICER: ["inspected", "longterm", "provisional", "denied", "pendinglic"],
  LICENSING_HEAD: ["inspected", "longterm", "provisional", "denied", "pendinglic"],
  REGISTRAR: ALL, DEPUTY_REGISTRAR: ALL,
  BOARD_CHAIR: ["longterm", "provisional"],
  COMPLIANCE_OFFICER: ALL.filter((k) => k !== "pendingpay" && k !== "paid"),
  COMPLIANCE_HEAD: ALL.filter((k) => k !== "pendingpay" && k !== "paid"),
  IT_ADMIN: ALL, IT_SUPERADMIN: ALL, AUDITOR: ALL,
};

// ---- Staff navigation (grouped, with icons)
export type NavItem = { href: string; label: string; icon: string; group: "Overview" | "My work" | "Records" | "Administration" };
export function navFor(role: Role): NavItem[] {
  const n: NavItem[] = [
    { href: "/staff", label: "Dashboard", icon: "dashboard", group: "Overview" },
    { href: "/staff/notifications", label: "Notifications", icon: "bell", group: "Overview" },
  ];
  const q = (key: string, label: string, icon = "inbox") => n.push({ href: `/staff/queue/${key}`, label, icon, group: "My work" });
  const page = (href: string, label: string, icon: string, group: NavItem["group"]) => n.push({ href, label, icon, group });
  switch (role) {
    case "FINANCE_OFFICER": q("payments", "Payments to confirm", "cash"); q("awaiting-payment", "Awaiting payment", "clock"); page("/staff/fees", "Fees & charges", "tag", "Administration"); break;
    case "FINANCE_HEAD": q("finance-final", "Final payment approval", "check"); q("payments", "Payments to confirm", "cash"); page("/staff/fees", "Fees & charges", "tag", "Administration"); break;
    case "REGISTRATION_OFFICER": q("reg-validate", "Applications to validate", "doc"); page("/staff/changes", "Change requests", "undo", "My work"); q("returned", "Returned to facilities", "undo"); q("awaiting-payment", "Awaiting payment", "clock"); break;
    case "REGISTRATION_HEAD": q("reg-approve", "Applications to approve", "check"); page("/staff/changes", "Change requests", "undo", "My work"); q("returned", "Returned to facilities", "undo"); break;
    case "REGIONAL_COORDINATOR": case "REGIONAL_OFFICER": q("propose", "Propose inspection dates", "calendar"); q("returned", "Returned applications", "undo"); q("scheduled", "Scheduled inspections", "clip"); q("awaiting-payment", "Awaiting payment", "clock"); break;
    case "REGIONAL_HEAD": q("scheduled", "Scheduled inspections", "clip"); break;
    case "INSPECTION_OFFICER": q("review-schedule", "Proposed schedules", "calendar"); q("scheduled", "Pending inspections", "clip"); break;
    case "INSPECTION_HEAD": q("endorse", "Schedules to endorse", "check"); q("scheduled", "Pending inspections", "clip"); q("reports-in", "Assessment reports", "doc"); page("/staff/teams", "Inspection teams", "users", "Administration"); break;
    case "ASSESSOR": q("my-inspections", "My inspections", "clip"); break;
    case "LICENSING_OFFICER": q("lic-validate", "Reports to validate", "doc"); q("lic-rejected", "Rejected reports", "undo"); break;
    case "LICENSING_HEAD": q("lic-decide", "Licence committee", "award"); q("lic-signed-copy", "Upload signed copies", "upload"); q("denied", "Denied licences", "x"); break;
    case "REGISTRAR": case "DEPUTY_REGISTRAR": q("registrar-schedules", "Schedules to approve", "calendar"); q("sign", "Licences to sign", "pen"); page("/staff/compliance", "Compliance schedules", "shield", "My work"); break;
    case "BOARD_CHAIR": q("board-sign", "Licences to sign", "pen"); break;
    case "COMPLIANCE_OFFICER": case "COMPLIANCE_HEAD": page("/staff/compliance", "Compliance", "shield", "My work"); q("expiring", "Expiring & expired", "alert"); break;
    case "IT_ADMIN": case "IT_SUPERADMIN":
      page("/staff/admin", "Admin centre", "lock", "Administration");
      page("/staff/users", "User accounts", "users", "Administration");
      page("/staff/teams", "Inspection teams", "team", "Administration");
      page("/staff/admin/types", "Facility types", "layers", "Administration");
      page("/staff/admin/documents", "Required documents", "doc", "Administration");
      page("/staff/admin/services", "Service scopes", "layers", "Administration");
      page("/staff/admin/form-lists", "Form lists", "list", "Administration");
      page("/staff/admin/registry", "Gazette register", "award", "Administration");
      page("/staff/fees", "Fees & charges", "tag", "Administration");
      page("/staff/admin/explorer", "Data explorer", "db", "Administration");
      page("/staff/admin/sql", "SQL console", "code", "Administration");
      page("/staff/admin/announce", "Announcements", "megaphone", "Administration");
      page("/staff/compliance", "Compliance", "shield", "Records");
      break;
    case "AUDITOR": page("/staff/admin/explorer", "Data explorer", "db", "Records"); break;
  }
  page("/staff/tracker", "Facility tracker", "search", "Records");
  if (REPORT_ACCESS[role].length) page("/staff/reports", "Reports", "chart", "Records");
  page("/staff/activity", "Activity", "pulse", "Records");
  if (["LICENSING_OFFICER", "LICENSING_HEAD", "REGISTRAR", "DEPUTY_REGISTRAR", "IT_ADMIN", "IT_SUPERADMIN", "AUDITOR"].includes(role)) page("/staff/changes", "Change requests", "undo", "Records");
  if (role === "REGISTRAR" || role === "DEPUTY_REGISTRAR") page("/staff/admin/explorer", "Data explorer", "db", "Records");
  if (["REGISTRATION_OFFICER", "REGISTRATION_HEAD", "LICENSING_OFFICER", "LICENSING_HEAD", "REGISTRAR", "DEPUTY_REGISTRAR", "AUDITOR"].includes(role)) page("/staff/admin/registry", "Gazette register", "award", "Records");
  if (role === "AUDITOR" || role === "IT_SUPERADMIN" || role === "IT_ADMIN") page("/staff/audit", "Audit trail", "list", "Administration");
  if (role === "IT_SUPERADMIN" || role === "IT_ADMIN") page("/staff/settings", "Settings", "gear", "Administration");
  return n;
}
