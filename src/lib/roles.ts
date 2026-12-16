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

// ---- Staff navigation
export type NavItem = { href: string; label: string };
export function navFor(role: Role): NavItem[] {
  const n: NavItem[] = [{ href: "/staff", label: "Dashboard" }];
  const q = (key: string, label: string) => n.push({ href: `/staff/queue/${key}`, label });
  switch (role) {
    case "FINANCE_OFFICER": q("payments", "Payments to confirm"); q("awaiting-payment", "Awaiting payment"); n.push({ href: "/staff/fees", label: "Fees & charges" }); break;
    case "FINANCE_HEAD": q("finance-final", "Final payment approval"); q("payments", "Payments to confirm"); n.push({ href: "/staff/fees", label: "Fees & charges" }); break;
    case "REGISTRATION_OFFICER": q("reg-validate", "Applications to validate"); q("returned", "Returned to facilities"); q("awaiting-payment", "Awaiting payment"); break;
    case "REGISTRATION_HEAD": q("reg-approve", "Applications to approve"); q("returned", "Returned to facilities"); break;
    case "REGIONAL_COORDINATOR": case "REGIONAL_OFFICER": q("propose", "Propose inspection dates"); q("returned", "Returned applications"); q("scheduled", "Scheduled inspections"); q("awaiting-payment", "Awaiting payment"); break;
    case "REGIONAL_HEAD": q("scheduled", "Scheduled inspections"); break;
    case "INSPECTION_OFFICER": q("review-schedule", "Proposed schedules"); q("scheduled", "Pending inspections"); break;
    case "INSPECTION_HEAD": q("endorse", "Schedules to endorse"); q("scheduled", "Pending inspections"); q("reports-in", "Assessment reports"); n.push({ href: "/staff/teams", label: "Inspection teams" }); break;
    case "ASSESSOR": q("my-inspections", "My inspections"); break;
    case "LICENSING_OFFICER": q("lic-validate", "Reports to validate"); q("lic-rejected", "Rejected reports"); break;
    case "LICENSING_HEAD": q("lic-decide", "Licence committee"); q("lic-signed-copy", "Upload signed copies"); q("denied", "Denied licences"); break;
    case "REGISTRAR": case "DEPUTY_REGISTRAR": q("registrar-schedules", "Schedules to approve"); q("sign", "Licences to sign"); n.push({ href: "/staff/compliance", label: "Compliance schedules" }); break;
    case "BOARD_CHAIR": q("board-sign", "Licences to sign"); break;
    case "COMPLIANCE_OFFICER": case "COMPLIANCE_HEAD": n.push({ href: "/staff/compliance", label: "Compliance" }); q("expiring", "Expiring & expired"); break;
    case "IT_ADMIN": case "IT_SUPERADMIN": n.push({ href: "/staff/users", label: "User accounts" }); n.push({ href: "/staff/teams", label: "Inspection teams" }); break;
    case "AUDITOR": n.push({ href: "/staff/audit", label: "Audit trail" }); break;
  }
  if (REPORT_ACCESS[role].length) n.push({ href: "/staff/reports", label: "Reports" });
  n.push({ href: "/staff/tracker", label: "Facility tracker" });
  if (role === "IT_SUPERADMIN") { n.push({ href: "/staff/audit", label: "Audit trail" }); n.push({ href: "/staff/settings", label: "Settings" }); }
  return n;
}
