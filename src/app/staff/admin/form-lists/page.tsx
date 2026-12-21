import { requireRight } from "@/lib/auth";
import { can } from "@/lib/rights";
import { getLists } from "@/lib/application";
import { ownershipTypes } from "@/lib/catalog";
import { PageHead } from "@/components/ui";
import ActForm from "@/components/ActForm";
import { saveFormLists } from "../actions";

export const metadata = { title: "Form lists" };

export default async function FormLists() {
  const me = await requireRight("docs.view", "form.lists");
  const edit = can(me.role, "form.lists");
  const [lists, owners] = await Promise.all([getLists(), ownershipTypes()]);
  const fields: [string, string, string[], string][] = [
    ["ownership_types", "Ownership types", owners, "Used for document exemptions (e.g. government facilities)."],
    ["form_equipment", "Equipment suggestions", lists.equipment, "Suggested when facilities type an equipment type; they can still type others."],
    ["form_cadres", "Staff types / specialties", lists.cadres, "Suggested for professional staff and staff type counts."],
    ["form_positions", "Senior staff positions", lists.positions, ""],
    ["form_condition", "Equipment functional status", lists.condition, ""],
    ["form_profTypes", "Professional types (staff count)", lists.profTypes, ""],
    ["form_entity", "Owner / legal entity types", lists.entity, ""],
  ];
  return (
    <>
      <PageHead title="Application form lists" sub={edit ? "One item per line. Services are managed under Service scopes." : "View only. Only the IT Superadmin can change these lists."} />
      <ActForm action={saveFormLists} submit="Save lists" resetOnOk={false}>
        <fieldset disabled={!edit} className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {fields.map(([k, label, v, hint]) => <label key={k} className="label card">{label}<textarea name={k} rows={10} defaultValue={v.join("\n")} className="input font-mono text-sm" />{hint && <span className="hint">{hint}</span>}</label>)}
        </fieldset>
      </ActForm>
    </>
  );
}
