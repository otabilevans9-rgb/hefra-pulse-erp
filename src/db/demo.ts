// Demo data: staff for every role, inspection teams, and ~70 facilities spread across all 16 regions and every stage.
// Every demo account uses the password Demo!2026.
import bcrypt from "bcryptjs";
import { sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as s from "./schema";
import { REGION_CODES, REGIONS, DISTRICTS, FACILITY_TYPES, INSPECTION_SECTIONS, DOC_KINDS, DEFAULT_FEES, typeInfo, scoreAssessment, coverSummary } from "../lib/ref";

type DB = PostgresJsDatabase<typeof s>;
export const DEMO_PASSWORD = "Demo!2026";

// deterministic random numbers so every reset gives the same data
let seedN = 20261216;
const rnd = () => ((seedN = (seedN * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];
const iso = (d: Date) => d.toISOString().slice(0, 10);
const daysAgo = (n: number) => new Date(Date.now() - n * 864e5);
const addM = (d: string, n: number) => { const x = new Date(d + "T00:00:00Z"); x.setUTCMonth(x.getUTCMonth() + n); return iso(x); };
const addD = (d: string, n: number) => { const x = new Date(d + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return iso(x); };

const FIRST = ["Kwame", "Ama", "Kofi", "Akosua", "Yaw", "Efua", "Kwesi", "Abena", "Kojo", "Adwoa", "Kwabena", "Afia", "Yaa", "Fiifi", "Esi", "Nii", "Naa", "Selorm", "Mawuli", "Dzifa", "Abdul", "Amina", "Ibrahim", "Fatima", "Sena", "Delali", "Akua", "Kweku", "Ewurabena", "Baba"];
const LAST = ["Mensah", "Owusu", "Boateng", "Asante", "Darko", "Adjei", "Sarfo", "Lartey", "Appiah", "Amankwah", "Tetteh", "Ofori", "Nkansah", "Badu", "Frimpong", "Quaye", "Addo", "Gyasi", "Agbeko", "Dzah", "Iddrisu", "Mahama", "Osei", "Antwi", "Danso", "Kyei", "Opoku", "Boakye", "Sowah", "Amoah"];
const WORDS = ["Grace", "Hope", "Mercy", "Royal", "Victory", "St. Joseph's", "Peace", "Akwaaba", "Nyame Dua", "Good Shepherd", "Life Care", "Holy Trinity", "Bethel", "Unity", "Faith", "Zion", "Sunrise", "Covenant", "Living Water", "Kings", "Emmanuel", "New Life", "Divine", "Rock of Ages", "Shalom", "Abundant Life", "Morning Star", "Evergreen", "Crystal", "Goodwill"];
const person = () => `${pick(FIRST)} ${pick(LAST)}`;
const townOf = (d: string) => d.replace(/ (Municipal|Metropolitan|District)$/, "").replace(/^(Asante Akim|Kwahu|Sefwi) /, "$1 ");

function facilityName(type: string, town: string, i: number) {
  const w = WORDS[i % WORDS.length];
  if (type.includes("Hospital")) return `${w} ${type.startsWith("Primary") ? "" : type.split(" ")[0] + " "}Hospital, ${town}`.replace("  ", " ");
  if (type === "CHPS Compound") return `${town} CHPS Compound`;
  if (type === "Health Centre") return `${town} Health Centre`;
  if (type === "Maternity Home") return `${w} Maternity Home`;
  if (type.includes("Laboratory")) return `${w} ${type.split(" ")[0]} Laboratory`;
  if (type.includes("Diagnostic")) return `${w} Diagnostic Centre`;
  if (type === "General/Family Medicine Clinic") return `${w} Medical Centre`;
  if (type === "Polyclinic") return `${w} Polyclinic`;
  return `${w} ${type.replace(" Facility", " Centre")}`;
}

// lifecycle in order, with the role that moved it there
const FLOW: [string, string, string][] = [
  ["SUBMITTED", "Facility Manager", "Form submitted"],
  ["PAYMENT_UPLOADED", "Facility Manager", "Payment evidence uploaded"],
  ["PAID", "Finance Officer", "Payment confirmed"],
  ["REG_VALIDATED", "Registration Officer", "Form validated by Registration Officer and forwarded to Head of Registration"],
  ["REG_APPROVED", "Head, Registration", "Application approved by Head of Registration"],
  ["PROPOSED", "Regional Officer", "Inspection date proposed"],
  ["REVIEWED", "Inspection Officer", "Schedule approved by Inspection Officer"],
  ["SCHEDULED", "Head, Inspection", "Schedule endorsed by Head, Inspection"],
  ["IN_INSPECTION", "Assessor", "Inspection started"],
  ["REPORT_SUBMITTED", "Assessor", "Assessment report submitted"],
  ["INSPECTION_COMPLETED", "Head, Inspection", "Inspection report approved and forwarded to Licensing"],
  ["LIC_VALIDATED", "Licensing Officer", "Inspection report validated by Licensing Officer"],
  ["AWAITING_SIGNATURE", "Head, Licensing", "Licence APPROVED by Licence Review Committee"],
  ["LICENSED", "Registrar", "Licence signed and granted"],
];
const idx = (st: string) => FLOW.findIndex((f) => f[0] === st);
// side states: [status, branch-from, actor, action]
const SIDE: Record<string, [string, string, string]> = {
  RETURNED: ["PAID", "Registration Officer", "Application returned for correction"],
  LIC_RETURNED: ["INSPECTION_COMPLETED", "Licensing Officer", "Report returned: facility information inconsistent"],
  LIC_PENDING: ["LIC_VALIDATED", "Head, Licensing", "Licence decision PENDING"],
  DENIED: ["LIC_VALIDATED", "Head, Licensing", "Licence DENIED by Head of Licensing"],
  EXPIRED: ["LICENSED", "System", "Licence expired"],
  SUSPENDED: ["LICENSED", "IT Superadmin", "Facility suspended (temporary closure)"],
};
const RETURN_REASONS = ["Practitioner-in-charge PIN certificate is not legible. Upload a clear copy.", "Site plan does not show the sluice room and waste holding area.", "Business registration certificate name differs from the facility name on the form.", "Staff list is missing professional licence numbers for nursing staff."];
const LIC_RETURN = ["Facility type recorded as Health Centre but assessors observed Polyclinic services. Correct the facility type.", "Bed capacity on the application (12) does not match the 20 beds observed. Update the bed capacity.", "Digital address on the application points to a different town. Correct the address."];

// target status for each demo facility (index 0..n) – covers every stage several times
const PLAN = [
  "SUBMITTED", "SUBMITTED", "SUBMITTED", "SUBMITTED", "PAYMENT_UPLOADED", "PAYMENT_UPLOADED", "PAYMENT_UPLOADED", "PAYMENT_UPLOADED",
  "PAID", "PAID", "PAID", "RETURNED", "RETURNED", "REG_VALIDATED", "REG_VALIDATED", "REG_VALIDATED",
  "REG_APPROVED", "REG_APPROVED", "REG_APPROVED", "REG_APPROVED", "REG_APPROVED", "REG_APPROVED", "PROPOSED", "PROPOSED", "PROPOSED", "PROPOSED",
  "REVIEWED", "REVIEWED", "REVIEWED", "SCHEDULED", "SCHEDULED", "SCHEDULED", "SCHEDULED", "IN_INSPECTION", "IN_INSPECTION",
  "REPORT_SUBMITTED", "REPORT_SUBMITTED", "REPORT_SUBMITTED", "INSPECTION_COMPLETED", "INSPECTION_COMPLETED", "LIC_RETURNED", "LIC_RETURNED",
  "LIC_VALIDATED", "LIC_VALIDATED", "LIC_VALIDATED", "LIC_PENDING", "AWAITING_SIGNATURE", "AWAITING_SIGNATURE", "AWAITING_SIGNATURE",
  "LICENSED", "LICENSED", "LICENSED", "LICENSED", "LICENSED", "LICENSED", "LICENSED", "LICENSED", "LICENSED", "LICENSED", "LICENSED", "LICENSED",
  "DENIED", "DENIED", "EXPIRED", "EXPIRED", "SUSPENDED",
];
// a few named showcase facilities so testers know what to expect
const SHOWCASE: Record<number, [string, string, string, string]> = {
  0: ["Adom Family Clinic", "General/Family Medicine Clinic", "Greater Accra", "Ledzokuku Municipal"],
  4: ["Nyame Bekyere Maternity Home", "Maternity Home", "Ashanti", "Ejisu Municipal"],
  11: ["Volta Lakeside Health Centre", "Health Centre", "Volta", "Ho Municipal"],
  16: ["Akwaaba Dental Clinic", "Dental Clinic", "Greater Accra", "Accra Metropolitan"],
  29: ["Kasoa Community Hospital", "Primary Hospital", "Central", "Awutu Senya East Municipal"],
  35: ["Koforidua Eye Clinic", "Eye Clinic", "Eastern", "New Juaben South Municipal"],
  40: ["Wa Central Polyclinic", "Polyclinic", "Upper West", "Wa Municipal"],
  45: ["Tamale Hope Hospital", "Secondary Hospital", "Northern", "Tamale Metropolitan"],
  49: ["Takoradi Harbour Hospital", "Secondary Hospital", "Western", "Sekondi Takoradi Metropolitan"],
  50: ["Sunyani Physio Centre", "Physiotherapy Facility", "Bono", "Sunyani Municipal"],
  61: ["Techiman Market Clinic", "General/Family Medicine Clinic", "Bono East", "Techiman Municipal"],
  63: ["Goaso Maternity Home", "Maternity Home", "Ahafo", "Asunafo North Municipal"],
};

function tinyPdf(title: string) {
  const text = `(${title.replace(/[()\\]/g, "")} - sample document) Tj`;
  const stream = `BT /F1 18 Tf 60 750 Td ${text} ET`;
  const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>", `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  let out = "%PDF-1.4\n"; const offs: number[] = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = out.length; out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("") + `trailer << /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
  return Buffer.from(out);
}

export async function seedDemo(db: DB) {
  seedN = 20261216;
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const today = iso(new Date());

  // ---- staff accounts
  const staffSpec: [string, string, string, string | null][] = [
    ["demo_finance_officer", "Akua Mensah", "FINANCE_OFFICER", null], ["demo_finance_head", "Kwesi Boateng", "FINANCE_HEAD", null],
    ["demo_registration_officer", "Ama Owusu", "REGISTRATION_OFFICER", null], ["demo_registration_head", "Yaw Asante", "REGISTRATION_HEAD", null],
    ["demo_regional_coordinator", "Efua Darko", "REGIONAL_COORDINATOR", "Greater Accra"], ["demo_regional_officer", "Kofi Adjei", "REGIONAL_OFFICER", "Greater Accra"], ["demo_regional_head", "Naa Sowah", "REGIONAL_HEAD", "Greater Accra"],
    ["demo_regional_coordinator_ashanti", "Kwabena Osei", "REGIONAL_COORDINATOR", "Ashanti"], ["demo_regional_officer_ashanti", "Afia Antwi", "REGIONAL_OFFICER", "Ashanti"], ["demo_regional_head_ashanti", "Kwame Opoku", "REGIONAL_HEAD", "Ashanti"],
    ["demo_regional_officer_northern", "Abdul Iddrisu", "REGIONAL_OFFICER", "Northern"], ["demo_regional_officer_volta", "Selorm Agbeko", "REGIONAL_OFFICER", "Volta"],
    ["demo_inspection_officer", "Abena Sarfo", "INSPECTION_OFFICER", null], ["demo_inspection_head", "Nii Lartey", "INSPECTION_HEAD", null],
    ["demo_assessor", "Esi Appiah", "ASSESSOR", null], ["demo_assessor2", "Kojo Amankwah", "ASSESSOR", null], ["demo_assessor3", "Amina Mahama", "ASSESSOR", null], ["demo_assessor4", "Mawuli Dzah", "ASSESSOR", null],
    ["demo_licensing_officer", "Adwoa Tetteh", "LICENSING_OFFICER", null], ["demo_licensing_head", "Kwame Ofori", "LICENSING_HEAD", null],
    ["demo_registrar", "Dr. Afia Nkansah", "REGISTRAR", null], ["demo_deputy_registrar", "Kweku Badu", "DEPUTY_REGISTRAR", null], ["demo_board_chair", "Prof. Akosua Frimpong", "BOARD_CHAIR", null],
    ["demo_compliance_officer", "Fiifi Quaye", "COMPLIANCE_OFFICER", null], ["demo_compliance_head", "Dede Addo", "COMPLIANCE_HEAD", null],
    ["demo_it_admin", "Yaa Gyasi", "IT_ADMIN", null], ["demo_it_superadmin", "Delali Amoah", "IT_SUPERADMIN", null], ["demo_auditor", "Ibrahim Danso", "AUDITOR", null],
  ];
  const staff: Record<string, number> = {};
  for (const [username, name, role, region] of staffSpec) {
    const [u] = await db.insert(s.users).values({ username, name, role, region, email: `${username}@hefra.example`, passwordHash: hash, emailVerified: true }).onConflictDoNothing().returning();
    if (u) staff[username] = u.id;
  }
  const [tA] = await db.insert(s.teams).values({ name: "Team A – Southern sector", leaderId: staff.demo_assessor }).returning();
  const [tB] = await db.insert(s.teams).values({ name: "Team B – Northern & middle belt", leaderId: staff.demo_assessor3 }).returning();
  await db.insert(s.teamMembers).values([
    { teamId: tA.id, userId: staff.demo_assessor, roleInTeam: "Team leader" }, { teamId: tA.id, userId: staff.demo_assessor2, roleInTeam: "Clinical assessor" },
    { teamId: tB.id, userId: staff.demo_assessor3, roleInTeam: "Team leader" }, { teamId: tB.id, userId: staff.demo_assessor4, roleInTeam: "Biomedical engineer" },
  ]);
  const SOUTH = ["Greater Accra", "Central", "Volta", "Eastern", "Western", "Western North", "Oti"];
  const staffName = (role: string) => staffSpec.find((x) => x[2] === role)?.[1] ?? "System";
  const roleKey: Record<string, string> = { "Finance Officer": "FINANCE_OFFICER", "Registration Officer": "REGISTRATION_OFFICER", "Head, Registration": "REGISTRATION_HEAD", "Regional Officer": "REGIONAL_OFFICER", "Inspection Officer": "INSPECTION_OFFICER", "Head, Inspection": "INSPECTION_HEAD", Assessor: "ASSESSOR", "Licensing Officer": "LICENSING_OFFICER", "Head, Licensing": "LICENSING_HEAD", Registrar: "REGISTRAR", "IT Superadmin": "IT_SUPERADMIN" };

  // ---- facilities
  const seq: Record<string, number> = {};
  const usedNames = new Set<string>();
  const usedUsers = new Set<string>();
  const fees = Object.fromEntries(DEFAULT_FEES.map((f) => [f.key, f]));
  let licCount = 0, expiringMade = 0;

  for (const [i, target] of PLAN.entries()) {
    const show = SHOWCASE[i];
    const region = show?.[2] ?? REGIONS[i % REGIONS.length];
    const district = show?.[3] ?? pick(DISTRICTS[region]);
    const type = show?.[1] ?? FACILITY_TYPES[(i * 7) % FACILITY_TYPES.length].name;
    const town = townOf(district);
    let name = show?.[0] ?? facilityName(type, town, i);
    if (usedNames.has(name)) name = `${name} ${town}`; usedNames.add(name);
    let uname = name.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 30);
    while (usedUsers.has(uname)) uname += "X"; usedUsers.add(uname);
    seq[region] = (seq[region] || 0) + 1;
    const code = `HeFRA-${REGION_CODES[region]}-${String(seq[region]).padStart(3, "0")}`;
    const owner = person();
    const branchOf = target === "SUBMITTED" && i === 3 ? 1 : null;

    const side = SIDE[target];
    const mainTarget = side ? side[0] : target;
    const steps = FLOW.slice(0, idx(mainTarget) + 1);
    const licensedLike = ["LICENSED", "EXPIRED", "SUSPENDED"].includes(target);
    // how long ago it started: later stages started longer ago
    const ageDays = licensedLike ? 120 + Math.floor(rnd() * 900) : 4 + steps.length * 4 + Math.floor(rnd() * 10);
    const stepGap = Math.max(1, Math.floor((licensedLike ? 70 : ageDays - 2) / steps.length));
    const created = daysAgo(ageDays);
    const statusAt = side ? daysAgo(Math.floor(rnd() * 6) + 1) : licensedLike ? daysAgo(ageDays - steps.length * stepGap) : daysAgo(Math.max(0, ageDays - steps.length * stepGap));
    const teamId = SOUTH.includes(region) ? tA.id : tB.id;
    const atLeast = (st: string) => idx(mainTarget) >= idx(st);
    const inspFrom = atLeast("REVIEWED") ? (atLeast("IN_INSPECTION") ? iso(daysAgo(Math.max(1, ageDays - 9 * stepGap))) : addD(today, 6 + (i % 10))) : null;
    const express = i % 6 === 1 && !licensedLike;
    const renewal = (target === "SUBMITTED" && i === 2) ? "Long-Term to Long-Term" : null;

    const [m] = await db.insert(s.users).values({ username: uname, name: owner, email: `${uname.toLowerCase()}@facility.example`, phone: "024" + String(4000000 + i * 7919).slice(0, 7), role: "FACILITY_MANAGER", passwordHash: hash, emailVerified: true, createdAt: created }).returning();
    const [f] = await db.insert(s.facilities).values({
      facilityCode: code, name, managerId: m.id, tin: "P00" + String(31245670 + i * 7919).padStart(8, "0"), brn: "CS" + (102030 + i * 311), type, region, district, town,
      digitalAddress: `${REGION_CODES[region].slice(0, 2)}-${100 + i}-${String(4200 + i * 13).slice(0, 4)}`, ownerName: owner, ownerPhone: "024" + String(4100000 + i * 1371).slice(0, 7),
      ownerEmail: m.email, picName: "Dr. " + person(), picPin: "MDC/RN/" + (10230 + i), beds: type.includes("Hospital") ? 30 + (i % 7) * 15 : /Maternity|Health Centre|Polyclinic/.test(type) ? 6 + (i % 5) * 2 : 0,
      extraDepts: type.match(/Secondary|Tertiary|Quaternary/) && type.includes("Hospital") ? i % 3 : 0, branchOfId: branchOf, status: target, statusAt, express, renewal,
      returnReason: target === "RETURNED" ? RETURN_REASONS[i % RETURN_REASONS.length] : target === "LIC_RETURNED" ? LIC_RETURN[i % LIC_RETURN.length] : target === "DENIED" ? "Critical failures in clinical services and waste management; no qualified practitioner in charge on site." : target === "LIC_PENDING" ? "Awaiting evidence of fire service certificate before a decision." : target === "SUSPENDED" ? "Official request ref HeFRA/OPS/2026/114" : null,
      proposedDate: atLeast("PROPOSED") ? inspFrom ?? addD(today, 10) : null, inspFrom, inspTo: inspFrom ? addD(inspFrom, 2) : null,
      teamId: atLeast("SCHEDULED") ? teamId : null, financeHeadApproved: atLeast("PAID") && i % 3 !== 0,
      registrarApprovedBy: atLeast("SCHEDULED") && i % 2 === 0 ? staffName("REGISTRAR") : null, registrarApprovedAt: atLeast("SCHEDULED") && i % 2 === 0 ? daysAgo(Math.max(1, ageDays - 8 * stepGap)) : null,
      gps: atLeast("IN_INSPECTION") ? `${(5 + rnd() * 5.5).toFixed(6)}, ${(-2.8 + rnd() * 3.6).toFixed(6)}` : null,
      prevStatus: target === "SUSPENDED" ? "LICENSED" : null, createdAt: created, submittedAt: created,
    }).returning();

    // timeline
    const ev: (typeof s.events.$inferInsert)[] = [{ facilityId: f.id, facilityName: name, actorId: m.id, actorName: owner, role: "Facility Manager", action: branchOf ? "Branch account created" : "Account created and email confirmed", createdAt: created }];
    steps.forEach(([st, role, action], k) => {
      const who = role === "Facility Manager" ? owner : role === "Assessor" ? (teamId === tA.id ? "Esi Appiah" : "Amina Mahama") : staffName(roleKey[role] ?? "");
      ev.push({ facilityId: f.id, facilityName: name, actorName: who, role, action: k === 0 ? `Form submitted · Facility ID ${code} issued` : action, createdAt: new Date(created.getTime() + (k + 1) * stepGap * 864e5) });
      if (st === "PAID" && express) ev.push({ facilityId: f.id, facilityName: name, actorName: owner, role: "Facility Manager", action: "Applied for express inspection", createdAt: new Date(created.getTime() + 864e5) });
    });
    if (side) ev.push({ facilityId: f.id, facilityName: name, actorName: side[1] === "System" ? "System" : staffName(roleKey[side[1]] ?? ""), role: side[1], action: side[2], note: f.returnReason, createdAt: statusAt });
    await db.insert(s.events).values(ev);

    // payments
    const t = typeInfo(type); const fl = fees[t.feeKey]; const add = fl.extraDept * (f.extraDepts || 0);
    const items: [string, number][] = ([["Registration", fl.registration], ["Processing", fl.processing], ["Inspection", fl.inspection + add], ["Licence", fl.licence]] as [string, number][]).filter((x) => x[1] > 0);
    if (express) items.push(["Express inspection", 1000]);
    const amt = items.reduce((a, b) => a + b[1], 0);
    if (atLeast("PAYMENT_UPLOADED")) {
      const [doc] = await db.insert(s.documents).values({ facilityId: f.id, kind: "Payment receipt", filename: `receipt_${uname.toLowerCase()}.pdf`, mime: "application/pdf", size: 900, data: tinyPdf(`Bank receipt ${name}`), uploadedBy: owner }).returning({ id: s.documents.id });
      const confirmed = target !== "PAYMENT_UPLOADED";
      await db.insert(s.payments).values({ facilityId: f.id, purpose: "application", amount: amt, breakdown: items, method: pick(["Bank deposit", "Bank transfer", "MoMo direct"]), receiptNo: `GCB${700000 + i * 37}`, documentId: doc.id, status: confirmed ? "confirmed" : "pending", confirmedBy: confirmed ? staffName("FINANCE_OFFICER") : null, confirmedAt: confirmed ? daysAgo(Math.max(1, ageDays - 3 * stepGap)) : null, headApprovedBy: f.financeHeadApproved ? staffName("FINANCE_HEAD") : null, createdAt: daysAgo(Math.max(1, ageDays - 2 * stepGap)) });
    }
    // documents
    if (target !== "SUBMITTED" || i % 2) {
      const kinds = DOC_KINDS.filter((_, k) => (k + i) % 5 !== 4 || atLeast("REG_APPROVED"));
      // expiry dates: PIN certificates and tax clearance expire; a few are close to expiry or already expired
      const expFor = (k: string) => {
        if (k === "Practitioner in charge PIN certificate") return i === 49 ? addD(today, 20) : i % 9 === 0 ? addD(today, 12 + (i % 20)) : i % 13 === 0 ? addD(today, -6) : addD(today, 120 + (i * 17) % 500);
        if (k === "Tax clearance / TIN certificate") return i % 7 === 0 ? addD(today, 40 + (i % 15)) : addD(today, 200 + (i * 11) % 300);
        return null;
      };
      await db.insert(s.documents).values(kinds.map((k) => ({ facilityId: f.id, kind: k, filename: `${k.toLowerCase().replace(/[^a-z]+/g, "_")}.pdf`, mime: "application/pdf", size: 900, data: tinyPdf(`${k} – ${name}`), uploadedBy: owner, createdAt: created, expiresAt: expFor(k) })));
      if (licensedLike || i % 4 === 0) {
        const extra: [string, string][] = [["Fire safety certificate", i === 49 ? addD(today, -5) : addD(today, i % 3 === 0 ? 25 + (i % 30) : 150 + (i * 7) % 200)], ["EPA environmental permit", addD(today, i % 5 === 0 ? 55 : 300 + (i * 13) % 200)]];
        if (type.includes("Diagnostic") || type.includes("Hospital")) extra.push(["Radiation protection licence (imaging)", addD(today, i % 2 ? 80 : 400)]);
        await db.insert(s.documents).values(extra.map(([k, e]) => ({ facilityId: f.id, kind: k, filename: `${k.toLowerCase().replace(/[^a-z]+/g, "_")}.pdf`, mime: "application/pdf", size: 900, data: tinyPdf(`${k} – ${name}`), uploadedBy: owner, createdAt: created, expiresAt: e })));
      }
    }
    // change requests for a few licensed facilities
    if (target === "LICENSED" && [50, 52, 54, 56].includes(i)) {
      const kinds: Record<number, typeof s.facilityChanges.$inferInsert> = {
        50: { facilityId: f.id, kind: "pic", details: { fromName: f.picName ?? "", fromPin: f.picPin ?? "", toName: "Dr. " + person(), toPin: "MDC/RN/" + (20400 + i), profession: "Medical Doctor", effective: addD(today, 7) }, reason: "Previous practitioner in charge has relocated.", status: "pending", createdBy: owner },
        52: { facilityId: f.id, kind: "upgrade", details: { fromType: type, toType: "Polyclinic" }, reason: "Added a laboratory, pharmacy and three specialist consulting rooms.", status: "validated", reviewedBy: staffName("REGISTRATION_OFFICER"), reviewNote: "Floor plan and staff list checked.", createdBy: owner },
        54: { facilityId: f.id, kind: "downgrade", details: { fromType: type, toType: "Health Centre" }, reason: "Theatre closed; inpatient beds reduced.", status: "pending", createdBy: owner },
        56: { facilityId: f.id, kind: "pic", details: { fromName: "Dr. " + person(), fromPin: "MDC/RN/10011", toName: f.picName ?? "", toPin: f.picPin ?? "", profession: "Physician Assistant", effective: addD(today, -40) }, reason: "Change after retirement.", status: "approved", reviewedBy: staffName("REGISTRATION_OFFICER"), createdBy: owner },
      };
      await db.insert(s.facilityChanges).values(kinds[i]);
    }
    // assessment
    if (atLeast("IN_INSPECTION")) {
      const scores: Record<string, number> = {}; const comments: Record<string, string> = {};
      const weak = target === "DENIED" ? 0.45 : target === "LIC_PENDING" ? 0.25 : 0.12;
      INSPECTION_SECTIONS.forEach((sec, a) => sec.items.forEach((_, b) => {
        if (target === "IN_INSPECTION" && a > 3) return;
        const r = rnd(); scores[`${a}-${b}`] = r < weak / 2 ? 0 : r < weak ? 1 : 2;
      }));
      if (target === "DENIED") { scores["2-0"] = 0; scores["3-1"] = 0; comments["2-0"] = "Several mandatory services not available on the day of inspection."; }
      comments["3-0"] = pick(["Bins present but not lined at two service points.", "Segregation good; colour coding consistent.", "No colour-coded bins at the laboratory."]);
      comments["4-0"] = pick(["Two extinguishers last serviced 2024 – service due.", "Extinguishers serviced and accessible.", "Fire exit partly blocked by stores."]);
      const r = scoreAssessment(scores);
      const submitted = target !== "IN_INSPECTION";
      await db.insert(s.assessments).values({ facilityId: f.id, teamId, scores, comments, gps: f.gps, status: submitted ? "submitted" : "draft", pct: r.pct, recommendation: r.recommendation, submittedBy: submitted ? (teamId === tA.id ? "Esi Appiah" : "Amina Mahama") : null, submittedAt: submitted ? daysAgo(Math.max(1, ageDays - 10 * stepGap)) : null, summary: submitted && target !== "REPORT_SUBMITTED" ? coverSummary(f, scores, comments) : null });
    }
    // licences
    if (target === "AWAITING_SIGNATURE" || licensedLike) {
      licCount++;
      const variant = i % 3; // AWAITING: 0 LT unsigned, 1 LT registrar signed, 2 provisional unsigned
      const lt = target === "AWAITING_SIGNATURE" ? variant !== 2 : i % 4 !== 0;
      let start = target === "AWAITING_SIGNATURE" ? today : iso(daysAgo(lt ? 100 + ((i * 37) % 700) : 20 + ((i * 13) % 100)));
      if (target === "EXPIRED") start = lt ? iso(daysAgo(36 * 30 + 20 + i)) : iso(daysAgo(200 + i));
      if (target === "LICENSED" && expiringMade < 4) { start = lt ? addD(addM(today, -36), 25 + expiringMade * 20) : addD(addM(today, -6), 15 + expiringMade * 18); expiringMade++; }
      const exp = addM(start, lt ? 36 : 6);
      const signedReg = target !== "AWAITING_SIGNATURE" || variant === 1;
      await db.insert(s.licences).values({
        facilityId: f.id, type: lt ? "Long-Term" : "Provisional", startDate: start, expiryDate: exp, number: `LIC-${code.slice(6)}-${start.slice(2, 4)}01`, verifyCode: `D${String(10000 + i * 97).slice(0, 5)}`,
        status: target === "AWAITING_SIGNATURE" ? "awaiting_signature" : target === "EXPIRED" ? "expired" : "active",
        registrarSignedBy: signedReg ? staffName("REGISTRAR") : null, registrarSignedAt: signedReg ? daysAgo(2) : null,
        boardSignedBy: lt && target !== "AWAITING_SIGNATURE" ? staffName("BOARD_CHAIR") : null, boardSignedAt: lt && target !== "AWAITING_SIGNATURE" ? daysAgo(1) : null, decidedBy: staffName("LICENSING_HEAD"),
      });
    }
    // notifications for the manager
    const last = ev[ev.length - 1];
    const msg: Record<string, string> = { SUBMITTED: `Your application has been submitted. Your Facility ID is ${code}. Next step: make full payment.`, PAID: "Your payment has been confirmed. Your application is now with Registration for review.", RETURNED: `Your application was returned for correction: ${f.returnReason}`, REG_APPROVED: "Application approved by Head of Registration. Your region will now schedule your inspection.", SCHEDULED: `Your inspection has been scheduled for ${inspFrom} – ${f.inspTo}.`, INSPECTION_COMPLETED: "Inspection completed pending licensing review.", LIC_RETURNED: `Please correct your facility information and resubmit: ${f.returnReason}`, LIC_PENDING: `Your licence decision is PENDING: ${f.returnReason}`, AWAITING_SIGNATURE: "Your licence application has been APPROVED. The licence is being signed.", LICENSED: "Your licence has been granted. You can view and print it on your portal.", DENIED: `Your licence application was DECLINED: ${f.returnReason} You may apply for re-inspection from your portal.`, EXPIRED: "Your licence has expired. Renew now from your portal.", SUSPENDED: "Your facility has been suspended for temporary closure." };
    await db.insert(s.notifications).values([{ facilityId: f.id, userId: m.id, message: msg[SUBMITTED_KEY] ?? "", createdAt: created, read: true }, { facilityId: f.id, userId: m.id, message: msg[target] ?? `Update: ${last.action}`, createdAt: last.createdAt ?? new Date() }].filter((n) => n.message));
    if (target === "EXPIRED" || target === "DENIED") await db.insert(s.compliance).values({ facilityId: f.id, reason: target === "EXPIRED" ? "Licence expired" : "Licence denied – check operation", visitDate: addD(today, 10 + i % 7), status: i % 2 ? "draft" : "submitted", createdBy: staffName("COMPLIANCE_OFFICER") });
  }
  for (const [region, last] of Object.entries(seq)) await db.insert(s.regionSeq).values({ region, last }).onConflictDoUpdate({ target: s.regionSeq.region, set: { last } });

  // staff notifications so dashboards aren't empty
  const staffNotes: [string, string, string][] = [
    ["demo_finance_officer", "4 payment receipts are waiting for confirmation", "/staff/queue/payments"],
    ["demo_registration_officer", "3 applications are ready for validation", "/staff/queue/reg-validate"],
    ["demo_regional_officer", "New approved applications in Greater Accra are ready for inspection dates", "/staff/queue/propose"],
    ["demo_inspection_head", "Assessment reports received and waiting for your review", "/staff/queue/reports-in"],
    ["demo_licensing_head", "Validated reports are ready for the Licence Review Committee", "/staff/queue/lic-decide"],
    ["demo_registrar", "Licences are waiting for your signature", "/staff/queue/sign"],
    ["demo_board_chair", "A long-term licence is waiting for your signature", "/staff/queue/board-sign"],
    ["demo_compliance_officer", "Licences expiring within 90 days need follow-up", "/staff/queue/expiring"],
  ];
  for (const [u, m, link] of staffNotes) if (staff[u]) await db.insert(s.notifications).values({ userId: staff[u], message: m, link });
  return { facilities: PLAN.length, licences: licCount };
}
const SUBMITTED_KEY = "SUBMITTED";

// Remove all facilities and demo accounts (keeps real staff accounts and settings)
export async function clearDemo(db: DB, keepUserId?: number) {
  for (const t of [s.compliance, s.facilityChanges, s.licences, s.assessments, s.payments, s.documents, s.notifications, s.events, s.facilities, s.teamMembers, s.teams, s.regionSeq]) await db.delete(t);
  await db.execute(sql`delete from users where (role = 'FACILITY_MANAGER' or username like 'demo\\_%') and id <> ${keepUserId ?? -1}`);
}
