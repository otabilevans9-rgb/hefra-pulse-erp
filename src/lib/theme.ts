import "server-only";
import { cookies } from "next/headers";
export async function getTheme(): Promise<"light" | "dark" | "auto"> {
  const v = (await cookies()).get("pulse_theme")?.value;
  return v === "light" || v === "dark" ? v : "auto";
}
