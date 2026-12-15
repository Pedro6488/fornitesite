import { describe, expect, it } from "vitest";
import { isServiceOpen } from "./service-hours";

/** Ciudad de México es UTC−6 todo el año. */
const mexico = (time: string) => new Date(`2026-12-14T${time}-06:00`);

describe("horario de atención", () => {
  it("abre a las 9:00 a. m. y cierra a las 12:00 de la noche", () => {
    expect(isServiceOpen(mexico("08:59:59"))).toBe(false);
    expect(isServiceOpen(mexico("09:00:00"))).toBe(true);
    expect(isServiceOpen(mexico("23:59:59"))).toBe(true);
    expect(isServiceOpen(mexico("00:00:00"))).toBe(false);
  });

  it("usa la misma hora de México en verano y los fines de semana", () => {
    expect(isServiceOpen(new Date("2026-07-18T14:59:00Z"))).toBe(false);
    expect(isServiceOpen(new Date("2026-07-18T15:00:00Z"))).toBe(true);
    expect(isServiceOpen(new Date("2026-07-19T06:00:00Z"))).toBe(false);
  });
});
