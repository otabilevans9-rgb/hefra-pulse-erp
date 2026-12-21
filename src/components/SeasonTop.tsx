import { getSeason } from "@/lib/season";
import { DayBanner, Garland, Particles } from "./Festive";

// Header band: time-of-day sky, plus festive / public-holiday decorations when there is one.
export default async function SeasonTop({ density = 1 }: { density?: number }) {
  const s = await getSeason();
  return (
    <>
      <div className="flag-strip" />
      {s?.garland && <Garland colors={s.colors} />}
      <DayBanner title={s?.title} message={s?.message} colors={s?.colors} lights={!!s?.garland} holiday={s?.holiday} />
      {s?.particles && density > 0 && <Particles kind={s.particles} colors={s.colors} density={density} />}
    </>
  );
}
