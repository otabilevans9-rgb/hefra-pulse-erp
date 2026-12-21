// Reference data from the HeFRA operational process flow document.
export { DISTRICTS } from "./districts";

export const REGION_CODES: Record<string, string> = {
  Ashanti: "AR",
  "Greater Accra": "GAR",
  Bono: "BONR",
  "Bono East": "BER",
  Ahafo: "AHR", // not in the spec (spec still lists Brong Ahafo "BAR") – confirm
  Eastern: "ER",
  Central: "CR",
  Volta: "VR",
  Oti: "OR",
  "Upper East": "UER",
  "Upper West": "UWR",
  Savannah: "SAVR",
  Northern: "NR",
  "North East": "NER",
  Western: "WR",
  "Western North": "WNR",
};
export const REGIONS = Object.keys(REGION_CODES);

// Facility ID: HeFRA-<code>-<sequence>. Spec shows 3 digits; set to 4 to avoid running out in large regions.
export const ID_DIGITS = Number(process.env.ID_DIGITS || 3);

// Fee lines (GHS) from the fee schedule. extraDept = GHS added per department beyond 5 basic services.
export type FeeLine = { key: string; name: string; registration: number; processing: number; inspection: number; licence: number; retention: number; reinspection: number; extraDept: number };
export const DEFAULT_FEES: FeeLine[] = [
  ["QH", "Quaternary Hospitals", 2000, 500, 5000, 500, 2500, 5000, 1000],
  ["TH", "Tertiary Hospitals", 2000, 500, 5000, 500, 2500, 5000, 1000],
  ["SH", "Secondary Hospitals", 1000, 500, 5000, 500, 2500, 5000, 1000],
  ["PH", "Primary Hospitals", 1000, 500, 4000, 500, 2500, 4000, 0],
  ["POLY", "Polyclinics", 1000, 500, 3000, 500, 2300, 3000, 0],
  ["GEN", "General Clinics", 1000, 500, 2000, 500, 1500, 2000, 0],
  ["DEN", "Dental Clinics (Stand alone)", 1000, 500, 2000, 500, 1500, 2000, 0],
  ["EYE", "Eye Care Clinics (Stand alone)", 1000, 500, 2000, 500, 1500, 2000, 0],
  ["ENT", "Ear, Nose and Throat Clinics", 1000, 500, 2000, 500, 1500, 2000, 0],
  ["ONC", "Oncology (Radiotherapy, Nuclear Medicine Centres)", 1000, 500, 2000, 500, 1500, 2000, 0],
  ["HC", "Health Centers", 1000, 500, 1000, 500, 1300, 1000, 0],
  ["MAT", "Maternity Homes", 1000, 500, 1000, 500, 1000, 1000, 0],
  ["CHPS", "CHPS (Govt)", 150, 0, 500, 50, 500, 500, 0],
  ["OPT", "Optometry Clinics", 1000, 500, 1000, 500, 1300, 1000, 0],
  ["PHY", "Physiotherapy centres/Gyms", 1000, 500, 1000, 500, 1000, 1000, 0],
  ["TDC", "Tertiary Diagnostic Centre", 1000, 500, 6500, 500, 3750, 6500, 0],
  ["SDC", "Secondary Diagnostic Centre", 1000, 500, 5200, 500, 3100, 5200, 0],
  ["PDC", "Primary Diagnostic Centre", 1000, 500, 2600, 500, 1800, 2600, 0],
  ["BDC", "Basic Diagnostic Centre", 1000, 500, 1300, 500, 1150, 1300, 0],
  ["TL", "Tertiary Medical Lab.", 1000, 500, 5000, 500, 3000, 5000, 0],
  ["SL", "Secondary Medical Lab.", 1000, 500, 4000, 500, 2500, 4000, 0],
  ["PL", "Primary Medical Lab.", 1000, 500, 2000, 500, 1500, 2000, 0],
  ["BL", "Basic Medical Lab.", 1000, 500, 1000, 500, 1000, 1000, 0],
].map(([key, name, registration, processing, inspection, licence, retention, reinspection, extraDept]) => ({
  key, name, registration, processing, inspection, licence, retention, reinspection, extraDept,
} as FeeLine));

// The 34 facility types (spec numbering skips 4). feeKey links to the fee line; assumed = no fee line of its own in the schedule.
export const FACILITY_TYPES: { name: string; group: string; feeKey: string; assumed?: boolean; rank: number }[] = [
  ["CHPS Compound", "Community & Primary Care", "CHPS"],
  ["Maternity Home", "Community & Primary Care", "MAT"],
  ["Health Centre", "Community & Primary Care", "HC"],
  ["Basic Laboratory", "Laboratories", "BL"],
  ["Primary Laboratory", "Laboratories", "PL"],
  ["Secondary Laboratory", "Laboratories", "SL"],
  ["Tertiary Laboratory", "Laboratories", "TL"],
  ["Primary Diagnostic Centre", "Diagnostic Centres", "PDC"],
  ["Secondary Diagnostic Centre", "Diagnostic Centres", "SDC"],
  ["Tertiary Diagnostic Centre", "Diagnostic Centres", "TDC"],
  ["Optometry Centre", "General & Specialty Outpatient Clinics", "OPT"],
  ["General/Family Medicine Clinic", "General & Specialty Outpatient Clinics", "GEN"],
  ["Polyclinic", "General & Specialty Outpatient Clinics", "POLY"],
  ["Dental Clinic", "General & Specialty Outpatient Clinics", "DEN"],
  ["Internal Medicine Clinic", "General & Specialty Outpatient Clinics", "GEN", 1],
  ["Obstetrics and Gynecology Clinic", "General & Specialty Outpatient Clinics", "GEN", 1],
  ["Cardiology Clinic", "General & Specialty Outpatient Clinics", "GEN", 1],
  ["General Surgery Clinic", "General & Specialty Outpatient Clinics", "GEN", 1],
  ["Neurology Clinic", "General & Specialty Outpatient Clinics", "GEN", 1],
  ["Endocrinology Clinic", "General & Specialty Outpatient Clinics", "GEN", 1],
  ["Pediatric Clinic", "General & Specialty Outpatient Clinics", "GEN", 1],
  ["Psychiatric Clinic", "General & Specialty Outpatient Clinics", "GEN", 1],
  ["ENT Specialty Clinic", "General & Specialty Outpatient Clinics", "ENT"],
  ["Eye Clinic", "General & Specialty Outpatient Clinics", "EYE"],
  ["Orthopedic Clinic", "General & Specialty Outpatient Clinics", "GEN", 1],
  ["Physiotherapy Facility", "General & Specialty Outpatient Clinics", "PHY"],
  ["Reproduction (Fertility) Clinic", "General & Specialty Outpatient Clinics", "GEN", 1],
  ["Oncology Clinic", "General & Specialty Outpatient Clinics", "ONC"],
  ["Nephrology (Dialysis) Clinic", "General & Specialty Outpatient Clinics", "GEN", 1],
  ["Primary Hospital", "Hospitals", "PH"],
  ["Secondary Hospital", "Hospitals", "SH"],
  ["Tertiary Hospital", "Hospitals", "TH"],
  ["Quaternary Hospital", "Hospitals", "QH"],
].map(([name, group, feeKey, assumed], i) => ({ name: name as string, group: group as string, feeKey: feeKey as string, assumed: !!assumed, rank: i + 1 }));
export const typeInfo = (name: string) => FACILITY_TYPES.find((t) => t.name === name) ?? FACILITY_TYPES[11];

// Inspection tool sections. critical = index of the critical item (-1 none).
// Proposed until HeFRA shares its tools and scoring methodology.
export const INSPECTION_SECTIONS: { name: string; items: string[]; critical: number }[] = [
  { name: "Administrative", items: ["Valid business registration and certificate displayed", "Organogram and job descriptions in place", "Patient records system and confidentiality policy", "Complaints and feedback mechanism"], critical: 0 },
  { name: "Personnel / Human Resource", items: ["Practitioner in charge holds a valid PIN", "Current licences for all clinical staff", "Staffing meets minimum for facility type", "Staff training records kept"], critical: 0 },
  { name: "Clinical services", items: ["Mandatory services for facility type available", "Clinical protocols and guidelines available", "Referral system documented", "Emergency tray and drugs available and in date"], critical: 0 },
  { name: "Waste management", items: ["Waste segregated with colour-coded bins", "Sharps containers in use and safely stored", "Final disposal arrangement or contract in place"], critical: 1 },
  { name: "Safety & infection prevention", items: ["Fire extinguishers serviced and accessible", "Hand hygiene stations at points of care", "Emergency exits marked and unobstructed", "Sterilisation procedures in place"], critical: 1 },
  { name: "Disability friendliness", items: ["Ramp or level access to entrance", "Accessible toilet available", "Signage and assistance for persons with disability"], critical: -1 },
  { name: "Equipment maintenance & calibration", items: ["Planned maintenance schedule in place", "Calibration records for diagnostic equipment", "Faulty equipment register kept"], critical: 1 },
];
export const SCORE_VALUES = [{ label: "Met", v: 2 }, { label: "Partially met", v: 1 }, { label: "Not met", v: 0 }, { label: "N/A", v: -1 }];

export function scoreAssessment(scores: Record<string, number>) {
  let got = 0, max = 0;
  const critical: string[] = [];
  const perSection = INSPECTION_SECTIONS.map((s, a) => {
    let g = 0, m = 0;
    s.items.forEach((it, b) => {
      const v = scores[`${a}-${b}`];
      if (v === -1) return;
      m += 2; g += v ?? 0;
      if (s.critical === b && v === 0) critical.push(`${s.name}: ${it}`);
    });
    got += g; max += m;
    return { name: s.name, got: g, max: m, pct: m ? Math.round((g / m) * 100) : 100 };
  });
  const pct = max ? Math.round((got / max) * 100) : 0;
  const recommendation = critical.length || pct < 60 ? "Deny or re-inspect" : pct >= 80 ? "Long-Term licence" : "Provisional licence";
  return { pct, perSection, critical, recommendation };
}
export const TOTAL_ITEMS = INSPECTION_SECTIONS.reduce((a, s) => a + s.items.length, 0);

export const DOC_KINDS = [
  "Business registration certificate",
  "Practitioner in charge PIN certificate",
  "Site / floor plan",
  "Staff list with professional licences",
  "Tax clearance / TIN certificate",
] as const;

// Rule-based cover report for Head, Inspection (can be replaced by an AI summary later).
export function coverSummary(f: { name: string; type: string; district: string; region: string; inspFrom?: string | null; inspTo?: string | null }, scores: Record<string, number>, comments: Record<string, string>) {
  const s = scoreAssessment(scores);
  const sorted = [...s.perSection].filter((p) => p.max).sort((a, b) => a.pct - b.pct);
  const weak = sorted.filter((p) => p.pct < 60).map((p) => `${p.name} (${p.pct}%)`);
  const noted = Object.entries(comments).filter(([, v]) => v?.trim()).slice(0, 5).map(([k, v]) => { const [a, b] = k.split("-").map(Number); return `${INSPECTION_SECTIONS[a]?.items[b] ?? k}: ${v.trim()}`; });
  return [
    `${f.name} (${f.type}, ${f.district}, ${f.region}) was inspected${f.inspFrom ? ` between ${f.inspFrom} and ${f.inspTo}` : ""}. Overall compliance: ${s.pct}%.`,
    `Strongest area: ${sorted[sorted.length - 1]?.name} (${sorted[sorted.length - 1]?.pct}%). Weakest area: ${sorted[0]?.name} (${sorted[0]?.pct}%).`,
    weak.length ? `Areas below 60%: ${weak.join(", ")}.` : "No area scored below 60%.",
    s.critical.length ? `Critical items not met: ${s.critical.join("; ")}.` : "No critical item failed.",
    noted.length ? `Assessor notes: ${noted.join(" | ")}` : "",
    `Recommendation to Licensing: ${s.recommendation}.`,
  ].filter(Boolean).join("\n");
}

// Documents that carry an expiry date. Facilities get reminders before they lapse.
export const EXPIRING_DOCS = [
  "Practitioner in charge PIN certificate",
  "Tax clearance / TIN certificate",
  "Fire safety certificate",
  "EPA environmental permit",
  "Waste management contract",
  "Assembly business operating permit",
  "Radiation protection licence (imaging)",
] as const;
export const UPLOAD_KINDS = [...new Set<string>([...DOC_KINDS, ...EXPIRING_DOCS, "Other"])];
export const DOC_REMINDER_DAYS = [60, 30, 7];

// Default document requirements (loaded into the database on first setup; IT Superadmin edits them afterwards)
export const DEFAULT_DOC_TYPES: { name: string; description?: string; required: boolean; askIssue: boolean; issueMandatory: boolean; askExpiry: boolean; expiryMandatory: boolean; appliesTo?: string[]; sort: number }[] = [
  { name: "Business registration certificate", required: true, askIssue: true, issueMandatory: false, askExpiry: false, expiryMandatory: false, sort: 10 },
  { name: "Practitioner in charge PIN certificate", required: true, askIssue: true, issueMandatory: true, askExpiry: true, expiryMandatory: true, sort: 20 },
  { name: "Site / floor plan", required: true, askIssue: false, issueMandatory: false, askExpiry: false, expiryMandatory: false, sort: 30 },
  { name: "Staff list with professional licences", required: true, askIssue: false, issueMandatory: false, askExpiry: false, expiryMandatory: false, sort: 40 },
  { name: "Tax clearance / TIN certificate", required: true, askIssue: true, issueMandatory: false, askExpiry: true, expiryMandatory: true, sort: 50 },
  { name: "Fire safety certificate", required: false, askIssue: true, issueMandatory: false, askExpiry: true, expiryMandatory: true, sort: 60 },
  { name: "EPA environmental permit", required: false, askIssue: true, issueMandatory: false, askExpiry: true, expiryMandatory: true, sort: 70 },
  { name: "Waste management contract", required: false, askIssue: true, issueMandatory: false, askExpiry: true, expiryMandatory: true, sort: 80 },
  { name: "Assembly business operating permit", required: false, askIssue: true, issueMandatory: false, askExpiry: true, expiryMandatory: true, sort: 90 },
  { name: "Radiation protection licence (imaging)", required: false, askIssue: true, issueMandatory: false, askExpiry: true, expiryMandatory: true, sort: 100, appliesTo: ["Primary Diagnostic Centre", "Secondary Diagnostic Centre", "Tertiary Diagnostic Centre", "Primary Hospital", "Secondary Hospital", "Tertiary Hospital", "Quaternary Hospital"] },
];

// Ownership types (IT Superadmin can edit the list under Settings). Required documents can be made
// non-mandatory for some ownership types, e.g. government facilities.
export const DEFAULT_OWNERSHIP = [
  "Private", "Government (GHS)", "Teaching Hospital", "Quasi-Government", "Faith-based / Mission (CHAG)",
  "Islamic Mission", "NGO / Not-for-profit", "Security Services (Military / Police)",
];
export const DEFAULT_EXEMPT = ["Government (GHS)", "Teaching Hospital", "Security Services (Military / Police)"];
// System document kinds that are not part of the requirement list and may appear more than once
export const SYSTEM_DOC_KINDS = ["Payment receipt", "Denial letter", "Signed licence", "Corrected document", "Other"];
