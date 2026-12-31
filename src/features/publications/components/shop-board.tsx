"use client";

import { Download, Images } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { CatalogItem } from "@/features/catalog/domain/catalog-item";
import { useAdminFetch } from "@/features/admin/components/use-admin-request";
import { BOARD_SCOPES, boardPages, type BoardScope } from "../domain/shop-board";
import styles from "./publication-studio.module.css";

type Sheet = { name: string; url: string };
const SCOPES = Object.keys(BOARD_SCOPES) as BoardScope[];

/** La tienda del día repartida en varias imágenes, según las casillas marcadas. */
export function ShopBoard({ items, now }: { items: readonly CatalogItem[]; now: Date }) {
  const adminFetch = useAdminFetch();
  const [chosen, setChosen] = useState<BoardScope[]>(["new"]);
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Las imágenes se liberan solo al crear otras o al salir: liberarlas antes rompe la descarga.
  const urls = useRef<string[]>([]);
  const release = () => { for (const url of urls.current.splice(0)) URL.revokeObjectURL(url); };
  useEffect(() => release, []);

  const count = (scope: BoardScope) => boardPages(scope, items, now).length;
  const jobs = SCOPES.filter((scope) => chosen.includes(scope)).flatMap((scope) => Array.from({ length: count(scope) }, (_, page) => ({ scope, page: page + 1 })));

  async function create() {
    release(); setError(null); setSheets([]);
    const made: Sheet[] = [];
    const day = new Date().toLocaleDateString("en-CA");
    try {
      // Una por una, para no saturar el servidor; cada una se ve en cuanto está lista.
      for (const [index, job] of jobs.entries()) {
        setProgress(`Creando imagen ${index + 1} de ${jobs.length}…`);
        const response = await adminFetch("/api/admin/publications/board", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(job) });
        made.push({ name: `sigfriedlootbox-${day}-${job.scope}-${job.page}.png`, url: URL.createObjectURL(await response.blob()) });
        urls.current.push(made[made.length - 1].url);
        setSheets([...made]);
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No fue posible crear las imágenes."); }
    finally { setProgress(null); }
  }

  async function downloadAll() {
    for (const sheet of sheets) {
      Object.assign(document.createElement("a"), { href: sheet.url, download: sheet.name }).click();
      // Sin pausa el navegador descarta parte de las descargas.
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }

  return <section className={`ac-card ${styles.board}`} aria-labelledby="shop-board">
    <h2 id="shop-board">Tienda en imágenes</h2>
    <div className={styles.scopes}>
      {SCOPES.map((scope) => <label key={scope}>
        <input type="checkbox" checked={chosen.includes(scope)} disabled={Boolean(progress)} onChange={(event) => setChosen(event.target.checked ? [...chosen, scope] : chosen.filter((value) => value !== scope))} />
        <span><strong>{BOARD_SCOPES[scope].label}</strong><small>{BOARD_SCOPES[scope].hint} {count(scope) === 1 ? "1 imagen." : `${count(scope)} imágenes.`}</small></span>
      </label>)}
    </div>
    <div className="ac-page-actions">
      <button type="button" className="ac-primary" disabled={Boolean(progress) || !jobs.length} onClick={() => void create()}><Images aria-hidden="true" size={17} />{progress ?? "Crear imágenes"}</button>
      {sheets.length > 0 && !progress && <button type="button" className="ac-secondary" onClick={() => void downloadAll()}><Download aria-hidden="true" size={17} />Descargar todas ({sheets.length})</button>}
    </div>
    {error && <p className="ac-notice is-error" role="alert">{error}</p>}
    {sheets.length > 0 && <ul className={styles.sheets}>
      {sheets.map((sheet) => <li key={sheet.url}><a href={sheet.url} download={sheet.name} aria-label={`Descargar ${sheet.name}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- Es un archivo en memoria. */}
        <img src={sheet.url} alt="" width={1080} height={1350} />
      </a></li>)}
    </ul>}
  </section>;
}
