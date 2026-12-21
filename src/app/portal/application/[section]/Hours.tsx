"use client";
import { useState } from "react";
import ActForm, { type ActResult } from "@/components/ActForm";
import { DAYS, type Hours } from "@/lib/appform";

export default function HoursForm({ action, hours, facilityId }: { action: (p: ActResult, fd: FormData) => Promise<ActResult>; hours?: Hours; facilityId: number }) {
  const init = Object.fromEntries(DAYS.map((d) => [d, hours?.days[d] ?? { open: "08:00", close: "17:00", closed: d === "Sunday", allDay: false }]));
  const [s, setS] = useState(init);
  const copy = () => setS((x) => Object.fromEntries(DAYS.map((d) => [d, { ...x.Monday }])));
  return (
    <ActForm action={action} submit="Save business hours" resetOnOk={false}>
      <input type="hidden" name="facilityId" value={facilityId} />
      <div className="scroll"><table className="tbl">
        <thead><tr><th>Day</th><th>Opens</th><th>Closes</th><th>24 hours</th><th>Closed</th></tr></thead>
        <tbody>{DAYS.map((d) => { const v = s[d]; const set = (p: Partial<typeof v>) => setS((x) => ({ ...x, [d]: { ...x[d], ...p } })); return (
          <tr key={d}><th scope="row" className="text-left">{d}</th>
            <td><input type="time" name={`${d}_open`} className="input" value={v.open} onChange={(e) => set({ open: e.target.value })} disabled={v.closed || v.allDay} aria-label={`${d} opening time`} /></td>
            <td><input type="time" name={`${d}_close`} className="input" value={v.close} onChange={(e) => set({ close: e.target.value })} disabled={v.closed || v.allDay} aria-label={`${d} closing time`} /></td>
            <td><input type="checkbox" name={`${d}_24`} className="w-5 h-5" checked={!!v.allDay} onChange={(e) => set({ allDay: e.target.checked, closed: false })} aria-label={`${d} open 24 hours`} /></td>
            <td><input type="checkbox" name={`${d}_closed`} className="w-5 h-5" checked={!!v.closed} onChange={(e) => set({ closed: e.target.checked, allDay: false })} aria-label={`${d} closed`} /></td>
          </tr>); })}</tbody>
      </table></div>
      <div className="flex flex-wrap gap-4 items-center">
        <button type="button" className="btn btn-sm" onClick={copy}>Copy Monday to every day</button>
        <label className="flex items-center gap-2"><input type="checkbox" name="publicHolidays" defaultChecked={hours?.publicHolidays} className="w-5 h-5" />Open on public holidays</label>
      </div>
    </ActForm>
  );
}
