import { pgTable, serial, text, integer, boolean, timestamp, date, jsonb, customType, primaryKey, index } from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => "bytea" });

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull(),
  region: text("region"),
  active: boolean("active").notNull().default(true),
  emailVerified: boolean("email_verified").notNull().default(false),
  verifyToken: text("verify_token"),
  mustChangePassword: boolean("must_change_password").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const facilities = pgTable("facilities", {
  id: serial("id").primaryKey(),
  facilityCode: text("facility_code").unique(),
  name: text("name").notNull(),
  managerId: integer("manager_id").references(() => users.id),
  tin: text("tin").notNull(),
  brn: text("brn").notNull(),
  type: text("type").notNull(),
  region: text("region").notNull(),
  district: text("district").notNull(),
  town: text("town").notNull(),
  digitalAddress: text("digital_address").notNull(),
  gps: text("gps"),
  ownerName: text("owner_name").notNull(),
  ownerPhone: text("owner_phone").notNull(),
  ownerEmail: text("owner_email"),
  picName: text("pic_name"),
  picPin: text("pic_pin"),
  ownership: text("ownership").notNull().default("Private"),
  beds: integer("beds").notNull().default(0),
  extraDepts: integer("extra_depts").notNull().default(0),
  branchOfId: integer("branch_of_id"),
  status: text("status").notNull().default("SUBMITTED"),
  statusAt: timestamp("status_at", { withTimezone: true }).notNull().defaultNow(),
  express: boolean("express").notNull().default(false),
  renewal: text("renewal"),
  returnReason: text("return_reason"),
  proposedDate: date("proposed_date"),
  inspFrom: date("insp_from"),
  inspTo: date("insp_to"),
  teamId: integer("team_id"),
  registrarApprovedBy: text("registrar_approved_by"),
  registrarApprovedAt: timestamp("registrar_approved_at", { withTimezone: true }),
  financeHeadApproved: boolean("finance_head_approved").notNull().default(false),
  corrected: boolean("corrected").notNull().default(false),
  prevStatus: text("prev_status"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
}, (t) => [index("fac_status_idx").on(t.status), index("fac_region_idx").on(t.region), index("fac_tin_idx").on(t.tin)]);

export const regionSeq = pgTable("region_seq", {
  region: text("region").primaryKey(),
  last: integer("last").notNull().default(0),
});

export const documents = pgTable("documents", {
  id: serial("id").primaryKey(),
  facilityId: integer("facility_id").notNull().references(() => facilities.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  filename: text("filename").notNull(),
  mime: text("mime").notNull(),
  size: integer("size").notNull(),
  data: bytea("data").notNull(),
  uploadedBy: text("uploaded_by"),
  issuedAt: date("issued_at"),
  expiresAt: date("expires_at"),
  remindersSent: jsonb("reminders_sent").$type<number[]>().notNull().default([]),
  version: integer("version").notNull().default(1),
  supersededAt: timestamp("superseded_at", { withTimezone: true }), // set when a newer version replaces it (Update)
  updatedAt: timestamp("updated_at", { withTimezone: true }), // set on the new version created by Update
  editedAt: timestamp("edited_at", { withTimezone: true }), // set when the file or dates were corrected (Edit)
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Requests a facility makes between licences: upgrade, downgrade, change of practitioner in charge
export const facilityChanges = pgTable("facility_changes", {
  id: serial("id").primaryKey(),
  facilityId: integer("facility_id").notNull().references(() => facilities.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(), // upgrade | downgrade | pic
  details: jsonb("details").$type<Record<string, string>>().notNull().default({}),
  reason: text("reason"),
  documentId: integer("document_id"),
  status: text("status").notNull().default("pending"), // pending | validated | approved | rejected
  reviewedBy: text("reviewed_by"),
  reviewNote: text("review_note"),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  createdBy: text("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  facilityId: integer("facility_id").notNull().references(() => facilities.id, { onDelete: "cascade" }),
  purpose: text("purpose").notNull(),
  amount: integer("amount").notNull(),
  breakdown: jsonb("breakdown").$type<[string, number][]>(),
  method: text("method").notNull(),
  receiptNo: text("receipt_no").unique(),
  documentId: integer("document_id"),
  status: text("status").notNull().default("pending"),
  confirmedBy: text("confirmed_by"),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  headApprovedBy: text("head_approved_by"),
  rejectReason: text("reject_reason"),
  invoiceNo: text("invoice_no").unique(), // Ghana.gov invoice / reference
  gatewayRef: text("gateway_ref"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const events = pgTable("events", {
  id: serial("id").primaryKey(),
  facilityId: integer("facility_id").references(() => facilities.id, { onDelete: "set null" }),
  facilityName: text("facility_name"),
  actorId: integer("actor_id"),
  actorName: text("actor_name").notNull(),
  role: text("role").notNull(),
  action: text("action").notNull(),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("ev_fac_idx").on(t.facilityId)]);

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  facilityId: integer("facility_id").references(() => facilities.id, { onDelete: "cascade" }),
  userId: integer("user_id"),
  message: text("message").notNull(),
  link: text("link"),
  read: boolean("read").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const teams = pgTable("teams", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  leaderId: integer("leader_id").references(() => users.id),
  active: boolean("active").notNull().default(true),
});
export const teamMembers = pgTable("team_members", {
  teamId: integer("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  roleInTeam: text("role_in_team").notNull().default("Assessor"),
}, (t) => [primaryKey({ columns: [t.teamId, t.userId] })]);

export const assessments = pgTable("assessments", {
  id: serial("id").primaryKey(),
  facilityId: integer("facility_id").notNull().references(() => facilities.id, { onDelete: "cascade" }),
  teamId: integer("team_id"),
  scores: jsonb("scores").$type<Record<string, number>>().notNull().default({}),
  comments: jsonb("comments").$type<Record<string, string>>().notNull().default({}),
  gps: text("gps"),
  status: text("status").notNull().default("draft"),
  pct: integer("pct"),
  recommendation: text("recommendation"),
  summary: text("summary"),
  submittedBy: text("submitted_by"),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const licences = pgTable("licences", {
  id: serial("id").primaryKey(),
  facilityId: integer("facility_id").notNull().references(() => facilities.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  startDate: date("start_date").notNull(),
  expiryDate: date("expiry_date").notNull(),
  number: text("number").notNull().unique(),
  verifyCode: text("verify_code").notNull(),
  status: text("status").notNull().default("awaiting_signature"),
  registrarSignedBy: text("registrar_signed_by"),
  registrarSignedAt: timestamp("registrar_signed_at", { withTimezone: true }),
  boardSignedBy: text("board_signed_by"),
  boardSignedAt: timestamp("board_signed_at", { withTimezone: true }),
  signedCopyDocId: integer("signed_copy_doc_id"),
  decidedBy: text("decided_by"),
  notes: text("notes"),
  remindersSent: jsonb("reminders_sent").$type<number[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const compliance = pgTable("compliance", {
  id: serial("id").primaryKey(),
  facilityId: integer("facility_id").notNull().references(() => facilities.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(),
  visitDate: date("visit_date").notNull(),
  status: text("status").notNull().default("draft"),
  createdBy: text("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const fees = pgTable("fees", {
  key: text("key").primaryKey(),
  name: text("name").notNull(),
  registration: integer("registration").notNull(),
  processing: integer("processing").notNull(),
  inspection: integer("inspection").notNull(),
  licence: integer("licence").notNull(),
  retention: integer("retention").notNull(),
  reinspection: integer("reinspection").notNull(),
  extraDept: integer("extra_dept").notNull().default(0),
});

// Facility types, managed by IT Superadmin (rank = level of care, used for upgrade/downgrade)
export const facilityTypes = pgTable("facility_types", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  groupName: text("group_name").notNull(),
  feeKey: text("fee_key").notNull(),
  rank: integer("rank").notNull(),
  active: boolean("active").notNull().default(true),
  feeAssumed: boolean("fee_assumed").notNull().default(false),
  services: jsonb("services").$type<{ name: string; mandatory: boolean }[]>().notNull().default([]), // service scope: mandatory + allowed add-ons
});

// Documents facilities must or may upload, and whether issue / expiry dates are needed
export const documentTypes = pgTable("document_types", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  description: text("description"),
  required: boolean("required").notNull().default(false),
  askIssue: boolean("ask_issue").notNull().default(false),
  issueMandatory: boolean("issue_mandatory").notNull().default(false),
  askExpiry: boolean("ask_expiry").notNull().default(false),
  expiryMandatory: boolean("expiry_mandatory").notNull().default(false),
  appliesTo: jsonb("applies_to").$type<string[]>().notNull().default([]), // facility type names; empty = all types
  exemptOwnership: jsonb("exempt_ownership").$type<string[]>().notNull().default([]), // ownership types for which a required document is not mandatory
  active: boolean("active").notNull().default(true),
  sort: integer("sort").notNull().default(100),
});

// The application form (services, equipment, staff, allied health ...) kept as structured JSON
export const facilityForms = pgTable("facility_forms", {
  facilityId: integer("facility_id").primaryKey().references(() => facilities.id, { onDelete: "cascade" }),
  data: jsonb("data").$type<Record<string, unknown>>().notNull().default({}),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: text("updated_by"),
});

// Professional registers loaded from council gazettes (MDC, N&MC, Pharmacy Council, AHPC ...) for PIN look-up
export const registrySources = pgTable("registry_sources", {
  id: serial("id").primaryKey(),
  council: text("council").notNull(),
  title: text("title").notNull(),
  year: integer("year"),
  filename: text("filename"),
  rows: integer("rows").notNull().default(0),
  active: boolean("active").notNull().default(true),
  uploadedBy: text("uploaded_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const registryEntries = pgTable("registry_entries", {
  id: serial("id").primaryKey(),
  sourceId: integer("source_id").notNull().references(() => registrySources.id, { onDelete: "cascade" }),
  pin: text("pin").notNull(), // normalised: upper case, no spaces
  name: text("name").notNull(),
  profession: text("profession"),
  placeOfWork: text("place_of_work"),
  region: text("region"),
}, (t) => [index("registry_pin_idx").on(t.pin)]);

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export type User = typeof users.$inferSelect;
export type Facility = typeof facilities.$inferSelect;
export type Licence = typeof licences.$inferSelect;
export type FacilityType = typeof facilityTypes.$inferSelect;
export type DocumentType = typeof documentTypes.$inferSelect;
export type FacilityForm = typeof facilityForms.$inferSelect;
