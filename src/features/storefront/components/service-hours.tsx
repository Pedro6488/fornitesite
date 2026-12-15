"use client";

import { Moon } from "lucide-react";
import { useSyncExternalStore } from "react";
import { isServiceOpen } from "../service-hours";
import styles from "./service-hours.module.css";

const CHECK_EVERY_MS = 15_000;

function subscribe(notify: () => void) {
  const timer = window.setInterval(notify, CHECK_EVERY_MS);
  // El navegador frena los temporizadores de una pestaña oculta: al volver se revisa en el momento.
  document.addEventListener("visibilitychange", notify);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", notify);
  };
}

/** `null` en el servidor: la página puede venir de caché y su hora ya no sería la actual. */
function useServiceOpen(): boolean | null {
  return useSyncExternalStore(subscribe, () => isServiceOpen(new Date()), () => null);
}

/** Franja de toda la tienda, arriba del encabezado. Cambia sola al abrir y al cerrar. */
export function ServiceHoursBar() {
  const open = useServiceOpen();
  return <aside className={styles.bar} data-open={open ?? undefined} aria-label="Horario de atención">
    <i aria-hidden="true" />
    {open === false
      ? <p><strong>Ahora estamos fuera de horario.</strong> Haz tu pedido y lo enviamos desde las 9:00&nbsp;a.&nbsp;m. <small>(hora de México)</small></p>
      : <p>{open && <><strong>Estamos en línea.</strong>{" "}</>}Atención todos los días de 9:00&nbsp;a.&nbsp;m. a 12:00 de la noche <small>(hora de México)</small></p>}
  </aside>;
}

/** Aviso antes de confirmar un pedido que necesita al administrador. Dentro del horario no dibuja nada. */
export function OutOfHoursNotice() {
  if (useServiceOpen() !== false) return null;
  return <div className={styles.notice} role="status">
    <Moon aria-hidden="true" size={20} />
    <p><strong>Estamos fuera de horario</strong>Puedes pedir y pagar ahora. Enviaremos tu pedido en cuanto el administrador esté en línea, desde las 9:00&nbsp;a.&nbsp;m. (hora de México).</p>
  </div>;
}
