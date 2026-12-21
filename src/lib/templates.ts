import "server-only";
import ExcelJS from "exceljs";
import type { Facility } from "@/db";
import { sectionDef, normPin, type FieldDef, type Row } from "./appform";
import { WATERMARK_B64, LOGO_B64 } from "./brandImages";
import { RX } from "./util";

const HEAD_ROW = 5;
export const templateName = (f: Facility, sectionKey: string) => {
  const t = sectionDef(sectionKey)!.title.replace(/^(List of |Data on )/i, "").replace(/[^A-Za-z0-9 ]+/g, " ").trim().split(/\s+/).map((w) => w[0].toUpperCase() + w.slice(1)).join("_");
  return `${(f.facilityCode ?? `F${f.id}`).replace(/[^A-Za-z0-9-]/g, "")}_${t}.xlsx`;
};
const cols = (key: string) => sectionDef(key)!.fields!.filter((x) => x.type !== "file");

// Excel template for a list section: HeFRA logo header, faded logo background, dropdowns for list fields
export async function buildTemplate(f: Facility, key: string, opts: Record<string, string[]>, rows: Row[]) {
  const def = sectionDef(key)!;
  const fields = cols(key);
  const wb = new ExcelJS.Workbook();
  wb.creator = "HeFRA Pulse ERP"; wb.title = `${def.title} – ${f.name}`;
  const ws = wb.addWorksheet(def.title.slice(0, 31), { views: [{ state: "frozen", ySplit: HEAD_ROW }] });
  ws.addBackgroundImage(wb.addImage({ base64: WATERMARK_B64, extension: "png" }));
  ws.addImage(wb.addImage({ base64: LOGO_B64, extension: "png" }), { tl: { col: 0, row: 0 }, ext: { width: 190, height: 55 } });
  ws.getRow(1).height = 24; ws.getRow(2).height = 24;
  const last = String.fromCharCode(64 + Math.min(26, Math.max(4, fields.length)));
  ws.mergeCells(`C1:${last}1`); ws.mergeCells(`C2:${last}2`); ws.mergeCells(`A3:${last}3`);
  Object.assign(ws.getCell("C1"), { value: `${def.title.toUpperCase()}` }); ws.getCell("C1").font = { bold: true, size: 15, color: { argb: "FF012B65" } };
  ws.getCell("C2").value = `${f.name} · Facility ID ${f.facilityCode ?? f.id}`; ws.getCell("C2").font = { size: 11, color: { argb: "FF4791E0" }, bold: true };
  ws.getCell("A3").value = "Fill one row per entry from row 6 (format hints are in row 4). Columns marked * are required. Do not change the headings. Save and upload this file on the form page.";
  ws.getCell("A3").font = { italic: true, size: 9, color: { argb: "FF555555" } };
  const lists = wb.addWorksheet("Lists", { state: "veryHidden" });
  const meta = wb.addWorksheet("Meta", { state: "veryHidden" });
  meta.getCell("A1").value = "hefra-template"; meta.getCell("B1").value = key; meta.getCell("C1").value = f.facilityCode ?? String(f.id); meta.getCell("D1").value = f.id;
  const head = ws.getRow(HEAD_ROW);
  fields.forEach((fd, i) => {
    const c = head.getCell(i + 1);
    c.value = `${fd.label}${fd.required ? " *" : ""}`;
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fd.required ? "FFCC0B31" : "FF012B65" } };
    c.alignment = { vertical: "middle", wrapText: true };
    c.border = { bottom: { style: "thin", color: { argb: "FF4791E0" } } };
    ws.getColumn(i + 1).width = Math.max(14, Math.min(40, fd.label.length + 6));
    const hint = fd.type === "checkbox" ? "Yes / No" : fd.type === "date" ? "Date (YYYY-MM-DD)" : fd.type === "year" ? "Year, e.g. 2019" : fd.type === "number" ? "Whole number" : fd.type === "tel" ? "e.g. 0244123456" : fd.type === "pin" ? "Professional PIN / registration no." : "";
    if (hint) { const h = ws.getCell(HEAD_ROW - 1, i + 1); h.value = hint; h.font = { italic: true, size: 8, color: { argb: "FF4791E0" } }; }
    const list = fd.type === "select" ? opts[fd.options!] : fd.type === "checkbox" ? ["Yes", "No"] : null;
    if (list?.length) {
      list.forEach((v, r) => (lists.getCell(r + 1, i + 1).value = v));
      const colL = lists.getColumn(i + 1).letter;
      for (let r = HEAD_ROW + 1; r <= HEAD_ROW + 500; r++) ws.getCell(r, i + 1).dataValidation = { type: "list", allowBlank: !fd.required, formulae: [`Lists!$${colL}$1:$${colL}$${list.length}`], showErrorMessage: true, errorTitle: "Choose from the list", error: `Pick a value for ${fd.label} from the dropdown.` };
    }
    if (fd.type === "date") ws.getColumn(i + 1).numFmt = "yyyy-mm-dd";
  });
  head.height = 34;
  ws.autoFilter = { from: { row: HEAD_ROW, column: 1 }, to: { row: HEAD_ROW, column: fields.length } };
  rows.forEach((r, k) => fields.forEach((fd, i) => { const v = r[fd.key]; ws.getCell(HEAD_ROW + 1 + k, i + 1).value = fd.type === "checkbox" ? (v ? "Yes" : "No") : v === null || v === undefined ? null : (v as string | number); }));
  return Buffer.from(await wb.xlsx.writeBuffer());
}

// Read an uploaded template back into rows, with row-level error messages
export async function readTemplate(buf: ArrayBuffer, key: string, opts: Record<string, string[]>, expectFacility: { id: number; code: string | null }) {
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(buf); } catch (e) { return { error: `That file could not be read as an Excel workbook (${(e as Error).message}). Save it as “Excel Workbook (.xlsx)” and try again.` } as const; }
  const meta = wb.getWorksheet("Meta");
  if (meta && meta.getCell("A1").value === "hefra-template") {
    if (meta.getCell("B1").value !== key) return { error: `This is the template for “${sectionDef(String(meta.getCell("B1").value))?.title ?? meta.getCell("B1").value}”, not “${sectionDef(key)!.title}”. Download the right template.` } as const;
    if (Number(meta.getCell("D1").value) !== expectFacility.id) return { error: `This template belongs to facility ${meta.getCell("C1").value}, not ${expectFacility.code}. Download your own template.` } as const;
  }
  const ws = wb.worksheets.find((w) => w.state === "visible") ?? wb.worksheets[0];
  const fields = cols(key);
  // find the heading row (the template uses row 5, but accept others)
  let hr = 0;
  for (let r = 1; r <= 15 && !hr; r++) { const t = String(ws.getRow(r).getCell(1).text || "").replace(/\s*\*$/, "").trim().toLowerCase(); if (t === fields[0].label.toLowerCase()) hr = r; }
  if (!hr) return { error: `Could not find the column headings. The first heading should be “${fields[0].label}”.` } as const;
  const map = fields.map((fd) => { for (let c = 1; c <= 40; c++) if (String(ws.getRow(hr).getCell(c).text || "").replace(/\s*\*$/, "").trim().toLowerCase() === fd.label.toLowerCase()) return c; return 0; });
  const missing = fields.filter((fd, i) => fd.required && !map[i]);
  if (missing.length) return { error: `Missing column(s): ${missing.map((m) => m.label).join(", ")}.` } as const;
  const out: Row[] = [], errors: string[] = [];
  const yr = new Date().getFullYear();
  for (let r = hr + 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const raw = fields.map((fd, i) => (map[i] ? row.getCell(map[i]) : null));
    if (raw.every((c) => !c || String(c.text ?? "").trim() === "")) continue;
    const o: Row = {}; let bad = "";
    fields.forEach((fd: FieldDef, i) => {
      if (bad) return;
      const cell = raw[i];
      let v = cell ? String(cell.text ?? "").trim() : "";
      if (fd.type === "date" && cell?.value instanceof Date) v = cell.value.toISOString().slice(0, 10);
      if (fd.type === "checkbox") { o[fd.key] = /^(y|yes|true|1)$/i.test(v); return; }
      if (fd.type === "pin") v = normPin(v);
      if (["surname", "otherNames", "title", "nationality", "town", "district", "region"].includes(fd.key)) v = v.toUpperCase();
      if (!v) { if (fd.required) bad = `${fd.label} is empty`; else o[fd.key] = ""; return; }
      if (fd.type === "select") { const ok = (opts[fd.options!] ?? []).find((x) => x.toLowerCase() === v.toLowerCase()); if (!ok) { bad = `${fd.label} “${v}” is not one of the allowed values`; return; } v = ok; }
      if (fd.type === "tel" && !RX.phone.test(v.replace(/\s/g, ""))) { bad = `${fd.label} “${v}” is not a 10-digit Ghana number`; return; }
      if (fd.type === "email" && !RX.email.test(v)) { bad = `${fd.label} “${v}” is not a valid email`; return; }
      if (fd.type === "year") { const n = Number(v); if (!(n >= 1950 && n <= yr)) { bad = `${fd.label} “${v}” is not a year between 1950 and ${yr}`; return; } o[fd.key] = n; return; }
      if (fd.type === "number") { const n = Number(v); if (!(n >= 0) || !Number.isInteger(n)) { bad = `${fd.label} “${v}” is not a whole number`; return; } o[fd.key] = n; return; }
      if (fd.type === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(v)) { bad = `${fd.label} “${v}” is not a date (YYYY-MM-DD)`; return; }
      o[fd.key] = fd.type === "tel" ? v.replace(/\s/g, "") : v.slice(0, 1000);
    });
    if (bad) errors.push(`Row ${r}: ${bad}`); else out.push(o);
  }
  return { rows: out, errors } as const;
}
