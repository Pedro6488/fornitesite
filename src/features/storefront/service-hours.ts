/**
 * Horario de atención: todos los días de 9:00 a. m. a 12:00 de la noche, hora del centro de México.
 * Fuera de él se puede comprar, pero los pedidos que confirma una persona esperan a que vuelva.
 */
export const SERVICE_OPENS_AT = 9;
/** 24 = medianoche. */
const SERVICE_CLOSES_AT = 24;

const MEXICO_HOUR = new Intl.DateTimeFormat("en-US", { timeZone: "America/Mexico_City", hour: "numeric", hourCycle: "h23" });

/** La hora es la de la tienda, no la del país del cliente. */
export function isServiceOpen(now: Date): boolean {
  const hour = Number(MEXICO_HOUR.format(now));
  return hour >= SERVICE_OPENS_AT && hour < SERVICE_CLOSES_AT;
}
