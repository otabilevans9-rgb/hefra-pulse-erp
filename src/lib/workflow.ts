import type { Role } from "./roles";

// Every facility status, its stage, and the message the facility manager sees.
export const STATUS: Record<string, { label: string; stage: number; tone?: "ok" | "bad" | "warn" }> = {
  DRAFT: { label: "Application form in progress", stage: 1 },
  SUBMITTED: { label: "Form submitted · payment pending", stage: 1 },
  PAYMENT_UPLOADED: { label: "Payment evidence uploaded · awaiting Finance", stage: 1 },
  PAID: { label: "Payment confirmed · awaiting registration review", stage: 2 },
  RETURNED: { label: "Returned for correction", stage: 2, tone: "bad" },
  REG_VALIDATED: { label: "Validated by Registration Officer", stage: 2 },
  REG_APPROVED: { label: "Application approved by Head of Registration", stage: 3 },
  PROPOSED: { label: "Inspection date proposed", stage: 3 },
  REVIEWED: { label: "Inspection schedule under review", stage: 3 },
  SCHEDULED: { label: "Inspection scheduled", stage: 4 },
  IN_INSPECTION: { label: "Inspection in progress", stage: 4 },
  REPORT_SUBMITTED: { label: "Inspection report under review", stage: 4 },
  INSPECTION_COMPLETED: { label: "Inspection completed pending licensing review", stage: 5 },
  LIC_RETURNED: { label: "Correct facility information and resubmit", stage: 5, tone: "bad" },
  LIC_VALIDATED: { label: "Report validated · awaiting Licence Committee", stage: 5 },
  LIC_PENDING: { label: "Licence decision pending", stage: 6, tone: "warn" },
  AWAITING_SIGNATURE: { label: "Licence approved · awaiting signature", stage: 6 },
  LICENSED: { label: "Licence granted", stage: 7, tone: "ok" },
  EXPIRED: { label: "Licence expired", stage: 7, tone: "bad" },
  DENIED: { label: "Licence denied", stage: 6, tone: "bad" },
  SUSPENDED: { label: "Suspended (temporary closure)", stage: 7, tone: "warn" },
  CLOSED: { label: "Permanently closed", stage: 7, tone: "bad" },
};
export const statusLabel = (s: string) => STATUS[s]?.label ?? s;

export const STAGES = [
  "Account", "Application & payment", "Registration review", "Inspection scheduling",
  "Inspection & assessment", "Licensing review", "Licence decision", "Licensed & monitoring",
];

export type QueueDef = {
  title: string;
  roles: Role[];
  statuses?: string[];
  special?: "financeFinal" | "registrarSchedules" | "regSign" | "boardSign" | "expiring" | "myInspections" | "signedCopy";
  bulk?: "propose" | "review" | "endorse" | "registrarApprove";
  note?: string;
};

export const QUEUES: Record<string, QueueDef> = {
  payments: { title: "Payments to confirm", roles: ["FINANCE_OFFICER", "FINANCE_HEAD"], statuses: ["PAYMENT_UPLOADED"], note: "Filter regular and express applicants with the buttons above the list." },
  "awaiting-payment": { title: "Submitted · awaiting payment confirmation", roles: ["FINANCE_OFFICER", "REGISTRATION_OFFICER", "REGISTRATION_HEAD", "REGIONAL_COORDINATOR", "REGIONAL_OFFICER"], statuses: ["SUBMITTED", "PAYMENT_UPLOADED"], note: "You can review these applications, but you cannot act on them until payment is confirmed (automatically for Ghana.gov, or by Finance for bank receipts)." },
  drafts: { title: "Applications in progress", roles: ["REGISTRATION_HEAD", "REGIONAL_COORDINATOR", "REGIONAL_HEAD"], statuses: ["DRAFT"], note: "Facilities still filling the application form. Nothing to act on yet." },
  "finance-final": { title: "Final payment approval", roles: ["FINANCE_HEAD"], special: "financeFinal", note: "Runs alongside the flow. Applications move on whether or not this approval has been given." },
  "reg-validate": { title: "Applications to validate", roles: ["REGISTRATION_OFFICER"], statuses: ["PAID"] },
  "reg-approve": { title: "Applications to approve", roles: ["REGISTRATION_HEAD"], statuses: ["REG_VALIDATED"] },
  returned: { title: "Returned to facilities", roles: ["REGISTRATION_OFFICER", "REGISTRATION_HEAD", "REGIONAL_COORDINATOR", "REGIONAL_OFFICER"], statuses: ["RETURNED"], note: "Reasons are shown so Regional staff can follow up with the facility." },
  propose: { title: "Propose inspection dates", roles: ["REGIONAL_COORDINATOR", "REGIONAL_OFFICER"], statuses: ["REG_APPROVED"], bulk: "propose", note: "Select facilities and set a proposed inspection date. Express applicants are listed first." },
  "review-schedule": { title: "Proposed inspection schedules", roles: ["INSPECTION_OFFICER"], statuses: ["PROPOSED"], bulk: "review", note: "Assign a date range to the selected facilities and submit to Head, Inspection, or adjust the dates first." },
  endorse: { title: "Schedules to endorse", roles: ["INSPECTION_HEAD"], statuses: ["REVIEWED"], bulk: "endorse", note: "Endorsed facilities move to Pending Inspections and are copied to IT Admin, Regional Head and the Registrar." },
  scheduled: { title: "Pending inspections", roles: ["INSPECTION_OFFICER", "INSPECTION_HEAD", "REGIONAL_COORDINATOR", "REGIONAL_OFFICER", "REGIONAL_HEAD", "IT_ADMIN", "IT_SUPERADMIN"], statuses: ["SCHEDULED", "IN_INSPECTION"] },
  "registrar-schedules": { title: "Inspection schedules for approval", roles: ["REGISTRAR", "DEPUTY_REGISTRAR"], special: "registrarSchedules", bulk: "registrarApprove", note: "Inspections go ahead without waiting. With no action in 48 hours the system records approval and notifies the Deputy Registrar." },
  "my-inspections": { title: "My inspections", roles: ["ASSESSOR"], special: "myInspections" },
  "reports-in": { title: "Assessment reports received", roles: ["INSPECTION_HEAD"], statuses: ["REPORT_SUBMITTED"] },
  "lic-validate": { title: "Reports to validate", roles: ["LICENSING_OFFICER"], statuses: ["INSPECTION_COMPLETED"] },
  "lic-rejected": { title: "Rejected reports", roles: ["LICENSING_OFFICER", "LICENSING_HEAD"], statuses: ["LIC_RETURNED"] },
  "lic-decide": { title: "Licence Review Committee", roles: ["LICENSING_HEAD"], statuses: ["LIC_VALIDATED", "LIC_PENDING"] },
  "lic-signed-copy": { title: "Upload signed licence copies", roles: ["LICENSING_HEAD", "LICENSING_OFFICER"], special: "signedCopy" },
  denied: { title: "Denied licences", roles: ["LICENSING_HEAD", "LICENSING_OFFICER"], statuses: ["DENIED"] },
  sign: { title: "Licences to sign", roles: ["REGISTRAR", "DEPUTY_REGISTRAR"], special: "regSign" },
  "board-sign": { title: "Long-term licences to sign", roles: ["BOARD_CHAIR"], special: "boardSign" },
  expiring: { title: "Expiring, expired and unlicensed", roles: ["COMPLIANCE_OFFICER", "COMPLIANCE_HEAD"], special: "expiring" },
};

// Staff actions shown on the facility page. Effects are applied in src/app/staff/actions.ts.
export type Field = { name: string; label: string; type: "text" | "textarea" | "date" | "select" | "file" | "team"; required?: boolean; options?: string[] };
export type ActionDef = { label: string; roles: Role[]; from: string[]; fields?: Field[]; danger?: boolean; primary?: boolean };
const reason: Field = { name: "reason", label: "Reason (shown to the facility)", type: "textarea", required: true };

export const ACTIONS: Record<string, ActionDef> = {
  confirm_payment: { label: "Confirm payment", roles: ["FINANCE_OFFICER", "FINANCE_HEAD"], from: ["PAYMENT_UPLOADED"], primary: true },
  reject_payment: { label: "Reject payment evidence", roles: ["FINANCE_OFFICER", "FINANCE_HEAD"], from: ["PAYMENT_UPLOADED"], fields: [reason], danger: true },
  finance_final: { label: "Give final payment approval", roles: ["FINANCE_HEAD"], from: ["PAID", "RETURNED", "REG_VALIDATED", "REG_APPROVED", "PROPOSED", "REVIEWED", "SCHEDULED", "IN_INSPECTION", "REPORT_SUBMITTED", "INSPECTION_COMPLETED", "LIC_RETURNED", "LIC_VALIDATED", "LIC_PENDING", "AWAITING_SIGNATURE", "LICENSED", "DENIED"] },
  reg_validate: { label: "Approve and forward to Head of Registration", roles: ["REGISTRATION_OFFICER"], from: ["PAID"], primary: true },
  reg_return: { label: "Return to facility", roles: ["REGISTRATION_OFFICER", "REGISTRATION_HEAD"], from: ["PAID", "REG_VALIDATED"], fields: [reason], danger: true },
  reg_approve: { label: "Approve application", roles: ["REGISTRATION_HEAD"], from: ["REG_VALIDATED"], primary: true },
  propose: { label: "Propose inspection date", roles: ["REGIONAL_COORDINATOR", "REGIONAL_OFFICER"], from: ["REG_APPROVED"], fields: [{ name: "date", label: "Proposed date", type: "date", required: true }], primary: true },
  review_schedule: { label: "Approve date range and submit to Head", roles: ["INSPECTION_OFFICER"], from: ["PROPOSED"], fields: [{ name: "from", label: "From", type: "date", required: true }, { name: "to", label: "To", type: "date", required: true }], primary: true },
  endorse: { label: "Endorse schedule", roles: ["INSPECTION_HEAD"], from: ["REVIEWED"], fields: [{ name: "team", label: "Assign inspection team", type: "team", required: true }], primary: true },
  send_back_schedule: { label: "Send back for rescheduling", roles: ["INSPECTION_HEAD"], from: ["REVIEWED"], fields: [{ name: "reason", label: "Reason", type: "textarea", required: true }], danger: true },
  registrar_approve: { label: "Approve inspection schedule", roles: ["REGISTRAR", "DEPUTY_REGISTRAR"], from: ["SCHEDULED", "IN_INSPECTION", "REPORT_SUBMITTED"] },
  forward_licensing: { label: "Approve report and forward to Licensing", roles: ["INSPECTION_HEAD"], from: ["REPORT_SUBMITTED"], fields: [{ name: "summary", label: "Cover report summary", type: "textarea", required: true }], primary: true },
  return_assessors: { label: "Return to assessors", roles: ["INSPECTION_HEAD"], from: ["REPORT_SUBMITTED"], fields: [{ name: "reason", label: "What needs correcting", type: "textarea", required: true }], danger: true },
  lic_validate: { label: "Validate and forward to Head of Licensing", roles: ["LICENSING_OFFICER"], from: ["INSPECTION_COMPLETED"], primary: true },
  lic_return: { label: "Return: facility information inconsistent", roles: ["LICENSING_OFFICER"], from: ["INSPECTION_COMPLETED"], fields: [reason], danger: true },
  lic_decide: { label: "Record committee decision", roles: ["LICENSING_HEAD"], from: ["LIC_VALIDATED", "LIC_PENDING"], primary: true, fields: [
    { name: "decision", label: "Decision", type: "select", required: true, options: ["Long-Term (3 years)", "Provisional (6 months)", "Pending", "Deny"] },
    { name: "start", label: "Licence start date (approvals)", type: "date" },
    { name: "comment", label: "Comment (required for deny or pending)", type: "textarea" },
    { name: "letter", label: "Denial letter (PDF or Word, for deny)", type: "file" },
  ] },
  registrar_sign: { label: "Sign licence", roles: ["REGISTRAR", "DEPUTY_REGISTRAR"], from: ["AWAITING_SIGNATURE"], primary: true },
  board_sign: { label: "Sign licence (Board Chair)", roles: ["BOARD_CHAIR"], from: ["AWAITING_SIGNATURE"], primary: true },
  upload_signed: { label: "Upload signed licence copy", roles: ["LICENSING_HEAD", "LICENSING_OFFICER"], from: ["LICENSED"], fields: [{ name: "file", label: "Signed licence (PDF)", type: "file", required: true }] },
  upload_denial: { label: "Upload denial letter", roles: ["LICENSING_HEAD", "LICENSING_OFFICER"], from: ["DENIED"], fields: [{ name: "file", label: "Denial letter", type: "file", required: true }] },
  suspend: { label: "Suspend (temporary closure)", roles: ["IT_SUPERADMIN"], from: ["LICENSED", "EXPIRED", "SCHEDULED", "REG_APPROVED", "PAID", "SUBMITTED"], fields: [{ name: "reason", label: "Official request reference", type: "text", required: true }], danger: true },
  reinstate: { label: "Reinstate", roles: ["IT_SUPERADMIN"], from: ["SUSPENDED"] },
  close: { label: "Close permanently", roles: ["IT_SUPERADMIN"], from: Object.keys(STATUS).filter((s) => s !== "CLOSED"), fields: [{ name: "reason", label: "Official letter reference", type: "text", required: true }], danger: true },
};
