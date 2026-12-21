import { sql } from "drizzle-orm";
import { db } from "@/db";
import { requireRight } from "@/lib/auth";
import { PageHead } from "@/components/ui";
import Console from "./Console";

export const metadata = { title: "SQL console" };

export default async function SqlPage() {
  await requireRight("sql");
  const tables = (await db.execute(sql`select table_name as name, string_agg(column_name, ', ' order by ordinal_position) as cols from information_schema.columns where table_schema = 'public' and table_name not like '\_\_%' and column_name not in ('password_hash','verify_token') group by table_name order by table_name`)) as unknown as { name: string; cols: string }[];
  return (
    <>
      <PageHead title="SQL console" sub="Query the database directly in read-only mode. Nothing here can change data. Every query is written to the audit trail." />
      <Console tables={tables} />
    </>
  );
}
