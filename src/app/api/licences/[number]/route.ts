// For the external licensing design system: GET /api/licences/<number> with header x-api-key: LICENSING_API_KEY
import { eq } from "drizzle-orm";
import { db, licences, facilities } from "@/db";
export async function GET(req: Request, { params }: { params: Promise<{ number: string }> }) {
  const key = process.env.LICENSING_API_KEY;
  if (!key || req.headers.get("x-api-key") !== key) return Response.json({ error: "unauthorised" }, { status: 401 });
  const [r] = await db.select({ l: licences, f: facilities }).from(licences).innerJoin(facilities, eq(licences.facilityId, facilities.id)).where(eq(licences.number, decodeURIComponent((await params).number)));
  if (!r) return Response.json({ error: "not found" }, { status: 404 });
  const { l, f } = r;
  return Response.json({
    licenceNumber: l.number, verifyCode: l.verifyCode, type: l.type, startDate: l.startDate, expiryDate: l.expiryDate, status: l.status,
    signatures: { registrar: l.registrarSignedAt, boardChair: l.boardSignedAt, boardChairRequired: l.type === "Long-Term" },
    facility: { id: f.facilityCode, name: f.name, type: f.type, region: f.region, district: f.district, town: f.town, digitalAddress: f.digitalAddress, owner: f.ownerName, practitionerInCharge: f.picName, pin: f.picPin, beds: f.beds },
  });
}
