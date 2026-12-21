// Application form model, mirroring the HeFRA MOIS "Other forms" sections.
// Lists are defaults; IT Superadmin can change them under Settings.
export type FieldType = "text" | "email" | "tel" | "number" | "year" | "date" | "select" | "checkbox" | "textarea" | "pin" | "file" | "time";
export type FieldDef = { key: string; label: string; type: FieldType; required?: boolean; options?: string; full?: boolean; hint?: string; list?: string };
export type Row = Record<string, string | number | boolean | null | undefined>;
export type SectionDef = {
  key: string; title: string; blurb: string; mode: "single" | "list" | "checklist" | "hours" | "documents";
  fields?: FieldDef[]; columns?: string[]; min?: number; when?: "allied" | "foreign";
};

export const COUNCILS = [
  "Medical and Dental Council", "Nursing and Midwifery Council", "Pharmacy Council", "Allied Health Professions Council",
  "Traditional and Alternative Medicine Council", "Ghana Psychology Council", "Other",
];
export const TITLES = ["MR", "MRS", "MS", "MISS", "DR", "PROF", "REV", "NANA", "HON"];

const person: FieldDef[] = [
  { key: "title", label: "Title", type: "select", options: "titles", required: true },
  { key: "surname", label: "Surname", type: "text", required: true },
  { key: "otherNames", label: "Other names", type: "text", required: true },
  { key: "profStatus", label: "Professional status", type: "text", list: "cadres" },
  { key: "nationality", label: "Nationality", type: "select", options: "nationalities", required: true },
  { key: "location", label: "Location", type: "text" },
  { key: "address", label: "Address", type: "text", required: true },
  { key: "town", label: "Town", type: "text", required: true },
  { key: "district", label: "District", type: "text", list: "districts" },
  { key: "region", label: "Region", type: "select", options: "regions", required: true },
  { key: "phone", label: "Phone number", type: "tel", required: true },
  { key: "email", label: "Email address", type: "email" },
];

export const SECTIONS: SectionDef[] = [
  { key: "hours", title: "Proposed business hours", blurb: "Opening and closing time for each day, and whether you open on public holidays.", mode: "hours" },
  { key: "owners", title: "Owner / legal entity", blurb: "Every owner or the company that owns the facility.", mode: "list", min: 1, columns: ["title", "surname", "otherNames", "profStatus", "district", "region", "phone", "email"],
    fields: [{ key: "entity", label: "Owner type", type: "select", options: "entity", required: true }, { key: "company", label: "Company / organisation name (if not an individual)", type: "text", full: true }, ...person, { key: "website", label: "Website", type: "text" }] },
  { key: "pic", title: "Practitioner-in-charge", blurb: "Enter the professional PIN first: the name and details fill in from the council gazette.", mode: "single",
    fields: [{ key: "pin", label: "Professional PIN", type: "pin", required: true, hint: "Looked up in the uploaded council gazettes" }, { key: "council", label: "Professional council", type: "select", options: "councils", required: true }, ...person, { key: "specialty", label: "Area of specialty", type: "text", required: true }, { key: "placeOfWork", label: "Place of work (from gazette)", type: "text" }] },
  { key: "allied", title: "Types of services (allied health only)", blurb: "Laboratory and imaging services in your facility type's scope. Mandatory ones are already ticked.", mode: "checklist", when: "allied" },
  { key: "foreign", title: "Non-Ghanaian applicants", blurb: "Needed when an owner or the practitioner-in-charge is not Ghanaian.", mode: "list", when: "foreign", min: 1, columns: ["nationality", "issueDate", "expiryDate", "profBody", "pin", "partnership", "partnershipDetails"],
    fields: [
      { key: "nationality", label: "Nationality", type: "select", options: "nationalities", required: true },
      { key: "residencePermit", label: "Residence permit file", type: "file", required: true },
      { key: "workPermit", label: "Working permit file", type: "file", required: true },
      { key: "issueDate", label: "Issue date", type: "date", required: true },
      { key: "expiryDate", label: "Expiry date", type: "date", required: true },
      { key: "profBody", label: "Professional body", type: "select", options: "councils", required: true },
      { key: "pin", label: "PIN", type: "pin", required: true },
      { key: "partnership", label: "Ghanaian partnership", type: "checkbox" },
      { key: "partnershipDetails", label: "Partnership details", type: "textarea", full: true },
      { key: "proName", label: "Previous practice facility name", type: "text" },
      { key: "proLocation", label: "Previous practice facility location", type: "text" },
      { key: "proDuration", label: "Previous practice duration", type: "text" },
      { key: "proContact", label: "Previous practice facility contact details", type: "text" },
    ] },
  { key: "staff", title: "Data on professional staff", blurb: "Every professional working in the facility. The registration number is checked against the gazettes.", mode: "list", min: 1, columns: ["surname", "otherNames", "specialty", "qualYear", "regYear", "regNo", "body", "fullTime"],
    fields: [
      { key: "regNo", label: "Professional registration number (PIN)", type: "pin", required: true },
      { key: "surname", label: "Surname", type: "text", required: true },
      { key: "otherNames", label: "Other names", type: "text", required: true },
      { key: "specialty", label: "Specialty", type: "text", list: "cadres", required: true },
      { key: "qualYear", label: "Qualification year", type: "year", required: true },
      { key: "regYear", label: "Professional registration year", type: "year", required: true },
      { key: "body", label: "Accrediting professional body", type: "select", options: "councils", required: true },
      { key: "fullTime", label: "Full time", type: "checkbox" },
    ] },
  { key: "services", title: "Types of services to be rendered", blurb: "Services HeFRA allows for your facility type. Mandatory ones are already ticked; add any others you will offer.", mode: "checklist" },
  { key: "equipment", title: "Equipment and technical specifications", blurb: "Major equipment in the practice.", mode: "list", min: 1, columns: ["inventoryNo", "name", "make", "model", "year", "qty", "location", "condition"],
    fields: [
      { key: "inventoryNo", label: "Inventory number", type: "text", required: true },
      { key: "name", label: "Equipment type", type: "text", list: "equipment", required: true },
      { key: "make", label: "Manufacturer", type: "text", required: true },
      { key: "model", label: "Model", type: "text" },
      { key: "year", label: "Year manufactured", type: "year" },
      { key: "qty", label: "Quantity", type: "number", required: true },
      { key: "location", label: "Location (room / department)", type: "text" },
      { key: "condition", label: "Functional status", type: "select", options: "condition", required: true },
      { key: "spec", label: "Technical specification (optional)", type: "textarea", full: true },
    ] },
  { key: "documents", title: "Facility documents", blurb: "Upload each required document once. Use Update for a renewed copy and Edit to fix a mistake.", mode: "documents" },
  { key: "senior", title: "List of senior staff", blurb: "Management and heads of department.", mode: "list", min: 1, columns: ["name", "position", "qualification", "phone", "email"],
    fields: [
      { key: "name", label: "Full name", type: "text", required: true },
      { key: "position", label: "Position", type: "text", required: true, list: "positions" },
      { key: "qualification", label: "Highest qualification", type: "text", required: true },
      { key: "phone", label: "Phone", type: "tel", required: true },
      { key: "email", label: "Email", type: "email" },
    ] },
  { key: "counts", title: "Staff type count", blurb: "Number of staff of each type. “Fill from staff list” counts the professional staff you entered.", mode: "list", min: 1, columns: ["cadre", "specify", "profType", "count"],
    fields: [
      { key: "cadre", label: "Staff type", type: "text", list: "cadres", required: true },
      { key: "specify", label: "Specify type", type: "text" },
      { key: "profType", label: "Professional type", type: "select", options: "profTypes", required: true },
      { key: "count", label: "Count", type: "number", required: true },
    ] },
];
export const sectionDef = (k: string) => SECTIONS.find((s) => s.key === k);

export type Service = { name: string; category: string; allied: boolean; level: "General Services" | "Specialized Services"; pathology: boolean; radiology: boolean };
const svc = (category: string, names: string[], o: Partial<Service> = {}): Service[] => names.map((name) => ({ name, category, allied: false, level: "General Services", pathology: false, radiology: false, ...o }));
// Master service catalogue. IT Superadmin decides which services each facility type must offer (mandatory)
// and which it may add (in scope). Facilities can only pick services in their type's scope.
export const DEFAULT_CATALOG: Service[] = [
  ...svc("Clinical care", ["Out-patient (OPD)", "In-patient / ward", "Emergency / casualty", "Minor procedures", "Pharmacy / dispensary", "Health promotion / education", "Home-based care", "Telemedicine", "Ambulance", "Mortuary"]),
  ...svc("Maternal & child health", ["Antenatal care", "Postnatal care", "Labour & delivery", "Family planning", "Child welfare / immunisation", "Newborn care"]),
  ...svc("Surgical", ["Minor surgery", "Major surgery / theatre", "Anaesthesia", "Intensive care (ICU)"]),
  ...svc("Specialist", ["General medicine", "Paediatrics", "Obstetrics & gynaecology", "Cardiology", "Neurology", "Endocrinology", "Psychiatry / mental health", "ENT", "Eye care", "Optometry", "Dental", "Orthopaedics", "Physiotherapy", "Oncology", "Dialysis", "Fertility / assisted reproduction"]),
  ...svc("Laboratory tests", ["Malaria testing", "Blood glucose", "Routine urine examination", "Full blood count", "Sickling", "G6PD", "Typhoid", "Syphilis", "HIV", "Hepatitis B, C", "Blood grouping", "Pregnancy test", "Stool examination"]),
  ...svc("Pathology (allied)", ["Haematology", "Biochemistry", "Microbiology", "Immunology"], { allied: true, pathology: true }),
  ...svc("Pathology (allied)", ["Onco Pathology", "Transfusion Medicine", "Transplant Pathology", "Bone Densitometry"], { allied: true, pathology: true, level: "Specialized Services" }),
  ...svc("Radiology (allied)", ["X-Ray", "Dental X-Ray", "OPG", "Ultrasound"], { allied: true, radiology: true }),
  ...svc("Radiology (allied)", ["MRI", "CT", "Mammography", "USG/Colour Doppler"], { allied: true, radiology: true, level: "Specialized Services" }),
];
export type ScopeItem = { name: string; mandatory: boolean };

// Starting scopes per facility type, so the system works before HeFRA reviews them (Superadmin edits under Service scopes)
export function defaultScope(type: string, group: string): ScopeItem[] {
  const m = (names: string[]) => names.map((name) => ({ name, mandatory: true }));
  const o = (names: string[]) => names.map((name) => ({ name, mandatory: false }));
  const basicTests = ["Malaria testing", "Blood glucose", "Routine urine examination", "Full blood count", "Pregnancy test"];
  const moreTests = ["Sickling", "G6PD", "Typhoid", "Syphilis", "HIV", "Hepatitis B, C", "Blood grouping", "Stool examination"];
  const clinic = ["Pharmacy / dispensary", "Minor procedures", "Health promotion / education", "Telemedicine", "Home-based care", ...basicTests];
  const spec: Record<string, string[]> = { Optometry: ["Optometry"], Dental: ["Dental", "Dental X-Ray", "OPG"], "Internal Medicine": ["General medicine"], Obstetrics: ["Obstetrics & gynaecology", "Antenatal care", "Postnatal care", "Family planning", "Ultrasound"], Cardiology: ["Cardiology"], Surgery: ["Minor surgery"], Neurology: ["Neurology"], Endocrin: ["Endocrinology"], Pediatric: ["Paediatrics", "Child welfare / immunisation"], Psychiatric: ["Psychiatry / mental health"], ENT: ["ENT"], Eye: ["Eye care", "Optometry"], Orthopedic: ["Orthopaedics", "X-Ray"], Physiotherapy: ["Physiotherapy"], Fertility: ["Fertility / assisted reproduction", "Ultrasound"], Oncology: ["Oncology"], Dialysis: ["Dialysis"] };
  if (/laborator/i.test(group)) {
    const lvl = /basic/i.test(type) ? 0 : /primary/i.test(type) ? 1 : /secondary/i.test(type) ? 2 : 3;
    const must = [...basicTests, ...(lvl >= 1 ? ["Haematology", "Biochemistry"] : []), ...(lvl >= 2 ? ["Microbiology", "Immunology"] : [])];
    const may = [...moreTests, ...(lvl === 0 ? ["Haematology", "Biochemistry"] : []), ...(lvl === 1 ? ["Microbiology", "Immunology"] : []), ...(lvl >= 2 ? ["Onco Pathology", "Transfusion Medicine", "Transplant Pathology", "Bone Densitometry"] : []), "Home-based care"];
    return [...m(must), ...o(may.filter((x) => !must.includes(x)))];
  }
  if (/diagnost/i.test(group)) {
    const lvl = /primary/i.test(type) ? 1 : /secondary/i.test(type) ? 2 : 3;
    const must = ["X-Ray", "Ultrasound", ...(lvl >= 2 ? ["Mammography", "USG/Colour Doppler"] : []), ...(lvl >= 3 ? ["CT", "MRI"] : [])];
    const may = ["Dental X-Ray", "OPG", "Haematology", "Biochemistry", "Microbiology", "Immunology", ...basicTests, ...moreTests, ...(lvl === 2 ? ["CT"] : []), ...(lvl >= 2 ? ["Bone Densitometry"] : [])];
    return [...m(must), ...o(may.filter((x) => !must.includes(x)))];
  }
  if (/hospital/i.test(group)) {
    const lvl = /primary/i.test(type) ? 1 : /secondary/i.test(type) ? 2 : 3;
    const must = ["Out-patient (OPD)", "In-patient / ward", "Emergency / casualty", "Antenatal care", "Labour & delivery", "Postnatal care", "Pharmacy / dispensary", "Haematology", "Biochemistry", ...basicTests, ...(lvl >= 2 ? ["Major surgery / theatre", "Anaesthesia", "X-Ray", "Ultrasound", "Microbiology"] : ["Minor surgery"]), ...(lvl >= 3 ? ["Intensive care (ICU)", "CT"] : [])];
    const all = DEFAULT_CATALOG.map((x) => x.name);
    return [...m(must), ...o(all.filter((x) => !must.includes(x)))];
  }
  if (/CHPS/i.test(type)) return [...m(["Antenatal care", "Postnatal care", "Family planning", "Child welfare / immunisation", "Health promotion / education"]), ...o(["Out-patient (OPD)", "Home-based care", "Malaria testing", "Pregnancy test", "Labour & delivery"])];
  if (/maternity/i.test(type)) return [...m(["Antenatal care", "Labour & delivery", "Postnatal care", "Family planning", "Newborn care"]), ...o(["Child welfare / immunisation", "Health promotion / education", "Ultrasound", "Malaria testing", "Pregnancy test", "Blood glucose", "Routine urine examination", "Full blood count", "Blood grouping", "HIV", "Syphilis"])];
  if (/health centre/i.test(type)) return [...m(["Out-patient (OPD)", "Antenatal care", "Labour & delivery", "Postnatal care", "Family planning", "Child welfare / immunisation", "Pharmacy / dispensary", "Malaria testing"]), ...o(["In-patient / ward", "Emergency / casualty", "Minor procedures", "Health promotion / education", "Ambulance", ...basicTests.slice(1), ...moreTests])];
  if (/polyclinic/i.test(type)) return [...m(["Out-patient (OPD)", "Pharmacy / dispensary", "Emergency / casualty", ...basicTests]), ...o(DEFAULT_CATALOG.filter((x) => !["Major surgery / theatre", "Intensive care (ICU)", "Mortuary"].includes(x.name)).map((x) => x.name).filter((x) => !["Out-patient (OPD)", "Pharmacy / dispensary", "Emergency / casualty", ...basicTests].includes(x)))];
  const key = Object.keys(spec).find((k) => new RegExp(k, "i").test(type));
  const must = ["Out-patient (OPD)", ...(key ? spec[key].slice(0, 1) : ["General medicine"])];
  return [...m(must), ...o([...(key ? spec[key].slice(1) : []), ...clinic].filter((x) => !must.includes(x)))];
}

export const DEFAULT_LISTS = {
  catalog: DEFAULT_CATALOG,
  equipment: [
    "Examination couch", "BP apparatus", "Pulse oximeter", "Glucometer", "Oxygen concentrator", "Suction machine", "Autoclave", "Delivery bed",
    "Resuscitation set", "Defibrillator", "ECG machine", "Microscope", "Centrifuge", "Haematology analyser", "Chemistry analyser", "Biosafety cabinet",
    "Blood bank refrigerator", "Ultrasound machine", "X-ray machine", "CT scanner", "MRI scanner", "Mammography unit", "Dental chair", "Operating table",
    "Anaesthesia machine", "Patient monitor", "Infusion pump", "Generator",
  ],
  cadres: [
    "Medical Officer", "Specialist / Consultant", "Physician Assistant", "Dental Surgeon", "Registered General Nurse", "Enrolled Nurse", "Midwife",
    "Community Health Nurse", "Pharmacist", "Pharmacy Technician", "Anaesthetist", "Medical Laboratory Scientist", "Medical Laboratory Technician",
    "Radiographer", "Sonographer", "Physiotherapist", "Optometrist", "Dietitian", "Health Administrator", "Records Officer", "Support staff",
  ],
  positions: ["Medical Director", "Facility Administrator", "Nurse Manager", "Head of Laboratory", "Head of Imaging", "Head of Pharmacy", "Accountant", "Quality Officer"],
  condition: ["Working", "Functional", "Needs repair", "Not functional"],
  profTypes: ["Health Professional Employees", "Non-Health Professional Employees", "Support Staff"],
  entity: ["Individual", "Partnership", "Company", "Government", "Faith-based / Mission", "NGO"],
};
export type Lists = typeof DEFAULT_LISTS;
export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export type Hours = { days: Record<string, { open: string; close: string; closed?: boolean; allDay?: boolean }>; publicHolidays: boolean };
export type AppForm = {
  hours?: Hours; owners?: Row[]; pic?: Row; allied?: string[]; foreign?: Row[]; staff?: Row[];
  services?: string[]; equipment?: Row[]; senior?: Row[]; counts?: Row[];
};

// Allied health section applies to laboratory / diagnostic / imaging facility types
export const isAlliedType = (type: string, group = "") => /diagnost|laborator|imaging|radiolog|allied|scan|x-ray|physio|optometr|dialysis/i.test(`${type} ${group}`);
export const needsForeign = (form: AppForm) =>
  [...(form.owners ?? []), form.pic ?? {}].some((p) => p.nationality && String(p.nationality).toUpperCase() !== "GHANA");

// Split a facility type's scope into the allied (lab/imaging) list and the general services list
export function scopeFor(scope: ScopeItem[], catalog: Service[]) {
  const info = (n: string) => catalog.find((c) => c.name === n);
  const items = scope.map((x) => ({ ...x, ...(info(x.name) ?? { category: "Other", allied: false, level: "General Services" as const, pathology: false, radiology: false }) }));
  return { allied: items.filter((i) => i.allied), services: items.filter((i) => !i.allied) };
}
export function sectionState(form: AppForm, key: string, ctx: { allied: boolean; docsOk: boolean; scope?: ReturnType<typeof scopeFor> }): "done" | "todo" | "na" {
  const s = sectionDef(key)!;
  if (s.when === "allied" && !ctx.allied && !(ctx.scope?.allied.length)) return "na";
  if (s.when === "foreign" && !needsForeign(form)) return "na";
  switch (s.mode) {
    case "hours": return form.hours ? "done" : "todo";
    case "documents": return ctx.docsOk ? "done" : "todo";
    case "checklist": {
      const list = ctx.scope?.[key as "allied" | "services"] ?? [];
      if (!list.length) return key === "allied" ? "na" : "todo";
      const picked = new Set(form[key as "allied" | "services"] ?? []);
      return picked.size > 0 && list.filter((i) => i.mandatory).every((i) => picked.has(i.name)) ? "done" : "todo";
    }
    case "single": { const r = form[key as "pic"]; return r && s.fields!.filter((f) => f.required).every((f) => r[f.key] !== undefined && r[f.key] !== "") ? "done" : "todo"; }
    case "list": {
      const rows = (form[key as "owners"] as Row[] | undefined) ?? [];
      const files = s.fields!.filter((x) => x.type === "file" && x.required).map((x) => x.key);
      return rows.length >= (s.min ?? 1) && rows.every((r) => files.every((k) => r[k])) ? "done" : "todo";
    }
  }
}
export const normPin = (s: string) => s.toUpperCase().replace(/\s+/g, "").replace(/[–—]/g, "-");
export const fullName = (r: Row) => [r.title, r.surname, r.otherNames].filter(Boolean).join(" ");
