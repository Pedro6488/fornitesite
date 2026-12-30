"use client";

import { ArrowDown, Check, Copy, Download, ExternalLink, ImagePlus, RefreshCw, Search, Send, Share2, Sparkles, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { CatalogItem } from "@/features/catalog/domain/catalog-item";
import { AdminPageHeader } from "@/features/admin/components/admin-shell";
import { useAdminData, useAdminFetch } from "@/features/admin/components/use-admin-request";
import { PUBLICATION_DESIGNS, PUBLICATION_STYLES, enteredLabel, formatMxn, isNewItem, isPublishable, leavesWithinDay, newestFirst, publicationProblem, publicationText, suggestItems, vbucksSaved, type PublicationDesign, type PublicationStyle } from "../domain/publication";
import { ShopBoard } from "./shop-board";
import styles from "./publication-studio.module.css";

const PAGE = 48;

const FILTERS = {
  all: { label: "Todo", match: () => true },
  recent: { label: "Más reciente", match: () => true },
  new: { label: "Nuevo", match: isNewItem },
  leaving: { label: "Se va pronto", match: leavesWithinDay },
  saving: { label: "Con ahorro", match: (item: CatalogItem) => vbucksSaved(item) > 0 },
} satisfies Record<string, { label: string; match: (item: CatalogItem, now: Date) => boolean }>;
type Filter = keyof typeof FILTERS;

const plain = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("es-MX");

/** La imagen se queda ligada a la selección con la que se creó: si cambia, deja de ofrecerse. */
type Result = { key: string; url: string; file: File; canShare: boolean };

/** El menú para compartir sirve en el celular, donde están las apps; en computadora basta con descargar. */
function canShareFile(file: File): boolean {
  return typeof navigator.canShare === "function" && navigator.canShare({ files: [file] }) && window.matchMedia("(pointer: coarse)").matches;
}

export function PublicationStudio() {
  const { data, error: catalogError, loading, reload } = useAdminData<{ data: CatalogItem[] }>("/api/catalog");
  const { data: facebook } = useAdminData<{ page: string | null; problem: string | null }>("/api/admin/publications/facebook");
  const adminFetch = useAdminFetch();
  const [now, setNow] = useState(() => new Date());
  const [design, setDesign] = useState<PublicationDesign>("shop");
  const [style, setStyle] = useState<PublicationStyle>("mosaic");
  const [offer, setOffer] = useState({ title: "Oferta del día", promo: "", until: "" });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [draft, setDraft] = useState<{ key: string; value: string } | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [published, setPublished] = useState<{ key: string; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url); }, [result]);

  const items = useMemo(() => (data?.data ?? []).filter((item) => isPublishable(item, now)), [data, now]);
  const selected = useMemo(() => selectedIds.flatMap((id) => items.find((item) => item.mainId === id) ?? []), [items, selectedIds]);
  const visible = useMemo(() => {
    const words = plain(query).split(/\s+/).filter(Boolean);
    return (filter === "recent" ? newestFirst(items) : items).filter((item) => {
      if (!FILTERS[filter].match(item, now)) return false;
      const text = plain(`${item.name} ${item.type} ${item.collaboration ?? ""}`);
      return words.every((word) => text.includes(word));
    });
  }, [filter, items, now, query]);

  const { max } = PUBLICATION_DESIGNS[design];
  const selection = `${design}:${selected.map((item) => item.mainId).join("|")}`;
  const offerCopy = design === "offer" ? offer : undefined;
  // El texto no depende del estilo: lo que se edite se conserva al probar otro.
  const key = `${style}:${selection}:${offerCopy ? JSON.stringify(offerCopy) : ""}`;
  const problem = offerCopy && !offer.title.trim() ? "Escribe el título de la oferta." : publicationProblem(design, selected, now);
  const text = draft?.key === selection ? draft.value : publicationText(design, selected, now);
  const image = result?.key === key ? result : null;

  function changed() { setError(null); setNotice(null); setConfirming(false); }

  function chooseDesign(next: PublicationDesign) {
    setDesign(next);
    setSelectedIds((ids) => ids.slice(0, PUBLICATION_DESIGNS[next].max));
    changed();
  }

  function toggle(id: string) {
    setSelectedIds((ids) => ids.includes(id) ? ids.filter((entry) => entry !== id) : max === 1 ? [id] : ids.length < max ? [...ids, id] : ids);
    changed();
  }

  function suggest() {
    // Viendo lo más reciente, se sortea solo lo que entró con el último cambio de tienda.
    const source = filter === "recent" || filter === "new" ? items.filter((item) => isNewItem(item, now)) : items;
    const suggestion = suggestItems(design, source, now, selectedIds);
    setSelectedIds(suggestion.map((item) => item.mainId));
    changed();
    if (!suggestion.length) setNotice("Hoy no hay objetos que encajen con este diseño. Elígelos tú de la lista.");
  }

  async function refresh() {
    await reload();
    setNow(new Date());
    changed();
  }

  async function create() {
    setBusy(true); changed();
    try {
      const response = await adminFetch("/api/admin/publications/image", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ design, style, offer: offerCopy, itemIds: selected.map((item) => item.mainId) }) });
      const fileName = `sigfriedlootbox-${new Date().toLocaleDateString("en-CA")}-${plain(PUBLICATION_DESIGNS[design].label).replace(/\s+/g, "-")}.png`;
      const file = new File([await response.blob()], fileName, { type: "image/png" });
      setResult({ key, url: URL.createObjectURL(file), file, canShare: canShareFile(file) });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No fue posible crear la imagen."); }
    finally { setBusy(false); }
  }

  async function copy() {
    try { await navigator.clipboard.writeText(text); setNotice("Texto copiado."); }
    catch { setNotice("Tu navegador no permitió copiar. Selecciona el texto y cópialo a mano."); }
  }

  /** Facebook no acepta texto escrito por otra app: se copia antes de abrir el menú para que solo haya que pegarlo. */
  async function share(file: File) {
    changed();
    const copied = await navigator.clipboard.writeText(text).then(() => true, () => false);
    setNotice(copied ? "Texto copiado. Pégalo en tu publicación." : "No se pudo copiar el texto. Cópialo a mano antes de publicar.");
    try { await navigator.share({ files: [file] }); }
    catch (cause) {
      // Cerrar el menú sin elegir una app no es un error.
      if ((cause as { name?: string } | null)?.name !== "AbortError") setError("No se pudo abrir el menú para compartir. Descarga la imagen y súbela desde Facebook.");
    }
  }

  async function publish() {
    changed(); setPublishing(true);
    try {
      const response = await adminFetch("/api/admin/publications/facebook", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ design, style, offer: offerCopy, itemIds: selected.map((item) => item.mainId), text }) });
      setPublished({ key, url: (await response.json() as { url: string }).url });
      setNotice("Publicado en Facebook.");
    } catch (cause) {
      // Sin respuesta del panel no se sabe si alcanzó a salir.
      setError(cause instanceof Error && !(cause instanceof TypeError) ? cause.message : "Se perdió la conexión. Revisa tu página de Facebook antes de intentar otra vez, para no repetir la publicación.");
    } finally { setPublishing(false); }
  }

  const page = facebook?.page;
  const postUrl = published?.key === key ? published.url : null;

  return <div className="ac-stack">
    <AdminPageHeader title="Publicaciones" lead="Elige objetos de la tienda y descarga la imagen lista para tus redes."
      actions={<button type="button" className="ac-ghost" disabled={loading} onClick={() => void refresh()}><RefreshCw aria-hidden="true" size={15} />{loading ? "Actualizando…" : "Actualizar catálogo"}</button>} />
    {catalogError && <p className="ac-notice is-error" role="alert">{catalogError}</p>}

    <ShopBoard items={items} now={now} />

    <div className={styles.studio}>
      <section className={styles.picker} aria-labelledby="publication-items">
        <div className={styles.designs} role="group" aria-label="Diseño">
          {(Object.keys(PUBLICATION_DESIGNS) as PublicationDesign[]).map((value) => <button key={value} type="button" aria-pressed={design === value} onClick={() => chooseDesign(value)}>
            <strong>{PUBLICATION_DESIGNS[value].label}</strong><small>{PUBLICATION_DESIGNS[value].hint}</small>
          </button>)}
        </div>
        {design === "offer" && <div className={`ac-card ${styles.offer}`}>
          <label>Título<input type="text" maxLength={24} value={offer.title} onChange={(event) => setOffer({ ...offer, title: event.target.value })} /></label>
          <label>Qué está en promoción<input type="text" maxLength={40} placeholder="¡Calzado en promoción!" value={offer.promo} onChange={(event) => setOffer({ ...offer, promo: event.target.value })} /></label>
          <label>Vigencia (opcional)<input type="text" maxLength={48} placeholder="Ofertas hasta el 31 de diciembre" value={offer.until} onChange={(event) => setOffer({ ...offer, until: event.target.value })} /></label>
          <p>Los precios son los que tiene hoy la página. Cámbialos antes en Precios.</p>
        </div>}
        <div className={styles.head}>
          <h2 id="publication-items">Objetos <span>{selected.length} de {max}</span></h2>
          <div className="ac-page-actions">
            <button type="button" className="ac-ghost" disabled={!items.length} onClick={suggest}><Sparkles aria-hidden="true" size={15} />Elegir por mí</button>
            {selected.length > 0 && <a className={`ac-ghost ${styles.jump}`} href="#tu-publicacion"><ArrowDown aria-hidden="true" size={15} />Ver imagen</a>}
          </div>
        </div>
        {max > 1 && selected.length >= max && <p className={styles.notice}>Ya elegiste el máximo. Quita uno para poder elegir otro.</p>}
        <label className="ac-search"><Search aria-hidden="true" size={16} /><input type="search" aria-label="Buscar objetos" placeholder="Buscar por nombre, tipo o colección" value={query} onChange={(event) => { setQuery(event.target.value); setShown(PAGE); }} /></label>
        <div className={`ac-segmented ${styles.filters}`} role="group" aria-label="Filtrar objetos">
          {(Object.keys(FILTERS) as Filter[]).map((value) => <button key={value} type="button" aria-pressed={filter === value} onClick={() => { setFilter(value); setShown(PAGE); }}>{FILTERS[value].label}</button>)}
        </div>
        {!data && loading && <p className="ac-empty" role="status">Cargando el catálogo…</p>}
        {data && !visible.length && <p className="ac-empty">No hay objetos con esa búsqueda.</p>}
        <ul className={styles.grid}>
          {visible.slice(0, shown).map((item) => {
            const active = selectedIds.includes(item.mainId);
            return <li key={item.mainId}><button type="button" aria-pressed={active} disabled={!active && max > 1 && selected.length >= max} onClick={() => toggle(item.mainId)}>
              {/* eslint-disable-next-line @next/next/no-img-element -- Imágenes externas del catálogo, sin optimizar. */}
              <span className={styles.art}><img src={item.imageUrl ?? ""} alt="" loading="lazy" decoding="async" />{active && <i aria-hidden="true"><Check size={16} /></i>}</span>
              <strong>{item.name}</strong>
              <small>{item.type} · {formatMxn(item.priceMxn ?? 0)}</small>
              {filter === "recent" && <small>{enteredLabel(item, now)}</small>}
            </button></li>;
          })}
        </ul>
        {visible.length > shown && <button type="button" className="ac-secondary" onClick={() => setShown((count) => count + PAGE)}>Ver más ({visible.length - shown})</button>}
      </section>

      <section id="tu-publicacion" className={`ac-card ${styles.result}`} aria-label="Tu publicación">
        {selected.length > 0 && <ul className={styles.chosen} aria-label="Objetos elegidos">
          {selected.map((item) => <li key={item.mainId}><button type="button" aria-label={`Quitar ${item.name}`} onClick={() => toggle(item.mainId)}>{item.name}<X aria-hidden="true" size={14} /></button></li>)}
        </ul>}
        {design !== "offer" && <div className={`ac-segmented ${styles.filters}`} role="group" aria-label="Estilo de la imagen">
          {(Object.keys(PUBLICATION_STYLES) as PublicationStyle[]).map((value) => <button key={value} type="button" aria-pressed={style === value} disabled={busy} onClick={() => { setStyle(value); changed(); }}>{PUBLICATION_STYLES[value]}</button>)}
        </div>}
        <div className={styles.preview} aria-busy={busy}>
          {image
            // eslint-disable-next-line @next/next/no-img-element -- Es un archivo en memoria.
            ? <img src={image.url} alt={`Vista previa: ${PUBLICATION_DESIGNS[design].label}, ${selected.map((item) => item.name).join(", ")}`} width={1080} height={1350} />
            : <p>{busy ? "Creando la imagen…" : problem ?? "Todo listo. Crea la imagen para verla aquí."}</p>}
        </div>
        {error && <p className="ac-notice is-error" role="alert">{error}</p>}
        {image
          ? <>
            {facebook?.problem && <p className="ac-notice is-error">{facebook.problem}</p>}
            {page && (postUrl
              ? <a className="ac-secondary" href={postUrl} target="_blank" rel="noreferrer"><ExternalLink aria-hidden="true" size={16} />Ver en Facebook</a>
              : confirming
                ? <div className={styles.confirm} role="group" aria-label="Confirmar publicación">
                  <p>Se publicará ahora en <strong>{page}</strong> con esta imagen y el texto de abajo.</p>
                  <button type="button" className="ac-primary" disabled={!text.trim()} onClick={() => void publish()}><Send aria-hidden="true" size={16} />Sí, publicar</button>
                  <button type="button" className="ac-secondary" onClick={() => setConfirming(false)}>Cancelar</button>
                </div>
                : <button type="button" className="ac-primary" disabled={publishing} onClick={() => { changed(); setConfirming(true); }}><Send aria-hidden="true" size={17} />{publishing ? "Publicando…" : "Publicar en Facebook"}</button>)}
            {image.canShare && <button type="button" className={page ? "ac-secondary" : "ac-primary"} onClick={() => void share(image.file)}><Share2 aria-hidden="true" size={17} />Compartir</button>}
            <a className={image.canShare || page ? "ac-secondary" : `ac-primary ${styles.download}`} href={image.url} download={image.file.name}><Download aria-hidden="true" size={17} />Descargar imagen</a>
          </>
          : <button type="button" className="ac-primary" disabled={busy || Boolean(problem)} onClick={() => void create()}><ImagePlus aria-hidden="true" size={17} />{busy ? "Creando…" : "Crear imagen"}</button>}
        {selected.length > 0 && <>
          <label className={styles.text}>Texto de la publicación<textarea rows={12} value={text} onChange={(event) => setDraft({ key: selection, value: event.target.value })} /></label>
          <button type="button" className="ac-secondary" onClick={() => void copy()}><Copy aria-hidden="true" size={16} />Copiar texto</button>
        </>}
        <p className={styles.notice} role="status">{notice}</p>
      </section>
    </div>
  </div>;
}
