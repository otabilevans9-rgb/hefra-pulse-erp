import Link from "next/link";
import type { Facility } from "@/db";
import { StatusBadge, DaysBadge } from "./ui";
import { fmtDate } from "@/lib/util";

export type Col = "code" | "name" | "region" | "district" | "town" | "status" | "days" | "dates" | "owner" | "address" | "reason" | "proposed" | "type";
const H: Record<Col, string> = { code: "ID", name: "Name of facility", type: "Type of facility", region: "Region", district: "District", town: "Town", status: "Status", days: "Days in stage", dates: "Inspection dates", owner: "Owner contact", address: "Digital address", reason: "Reason", proposed: "Proposed date" };

export default function FacilityTable({ rows, cols, select }: { rows: Facility[]; cols: Col[]; select?: boolean }) {
  const cell = (f: Facility, c: Col) => {
    switch (c) {
      case "code": return <code className="text-sm">{f.facilityCode}</code>;
      case "name": return <><Link href={`/staff/facility/${f.id}`} className="font-semibold">{f.name}</Link>{f.express && <span className="badge badge-accent ml-1">Express</span>}{f.renewal && <span className="badge badge-warn ml-1">{f.renewal}</span>}{f.corrected && <span className="badge badge-ok ml-1">Corrected</span>}<div className="text-sm text-muted">{f.type}</div></>;
      case "type": return f.type;
      case "region": return f.region; case "district": return f.district; case "town": return f.town;
      case "status": return <StatusBadge status={f.status} />;
      case "days": return <DaysBadge since={f.statusAt} />;
      case "dates": return f.inspFrom ? `${fmtDate(f.inspFrom)} – ${fmtDate(f.inspTo)}` : "–";
      case "proposed": return fmtDate(f.proposedDate);
      case "owner": return <>{f.ownerName}<div className="text-sm text-muted">{f.ownerPhone}</div></>;
      case "address": return f.digitalAddress;
      case "reason": return <span className="text-sm">{f.returnReason}</span>;
    }
  };
  return (
    <div className="scroll bg-white rounded-lg border border-line">
      <table className="tbl">
        <thead><tr>{select && <th className="w-8"><span className="sr-only">Select</span></th>}{cols.map((c) => <th key={c}>{H[c]}</th>)}</tr></thead>
        <tbody>{rows.map((f) => (
          <tr key={f.id}>{select && <td><input type="checkbox" name="ids" value={f.id} className="w-5 h-5" aria-label={`Select ${f.name}`} /></td>}{cols.map((c) => <td key={c}>{cell(f, c)}</td>)}</tr>
        ))}</tbody>
      </table>
    </div>
  );
}
