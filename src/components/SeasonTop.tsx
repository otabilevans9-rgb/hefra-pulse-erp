import { getSeason } from "@/lib/season";
import { FestiveBanner, Garland, Particles } from "./Festive";

// Header decorations for the current season: string of lights, greeting banner, falling snow/confetti/stars.
export default async function SeasonTop({ density = 1 }: { density?: number }) {
  const s = await getSeason();
  if (!s) return <div className="flag-strip" />;
  return (
    <>
      <div className="flag-strip" />
      {s.garland && <Garland colors={s.colors} />}
      <FestiveBanner title={s.title} message={s.message} colors={s.colors} lights={s.garland} />
      {s.particles && density > 0 && <Particles kind={s.particles} colors={s.colors} density={density} />}
    </>
  );
}
