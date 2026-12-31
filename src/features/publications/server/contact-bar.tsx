/** Cómo contactar a la tienda: va al pie de las imágenes de la tienda. */
const PHONE = "56 1985 7749";
const FACEBOOK = "Sigfried Lootbox";

const icon = (body: string) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${body}</svg>`)}`;
const PHONE_ICON = icon('<circle cx="12" cy="12" r="12" fill="#090c19"/><path fill="#d6ff45" d="M8.6 6.2l1.9-.4 1.3 3.2-1.3 1c.8 1.7 2 2.9 3.6 3.600l1-1.300 3.100 1.300-.400 2c-.200.8-.900 1.300-1.700 1.200-4.700-.500-8.400-4.300-8.700-8.900 0-.800.400-1.500 1.200-1.700z"/>');
const FACEBOOK_ICON = icon('<circle cx="12" cy="12" r="12" fill="#1877f2"/><path fill="#fff" d="M13.400 24v-8.400h2.700l.500-3.400h-3.200v-2.100c0-1 .500-1.800 1.900-1.800h1.400V5.400s-1.200-.200-2.400-.200c-2.500 0-4 1.500-4 4.100v2.900H7.600v3.400h2.700V24z"/>');

function Contact({ src, text }: { src: string; text: string }) {
  return <div style={{ display: "flex", alignItems: "center" }}>
    {/* eslint-disable-next-line @next/next/no-img-element -- Satori dibuja <img>, no next/image. */}
    <img src={src} alt="" width={42} height={42} style={{ marginRight: 10 }} />
    <span>{text}</span>
  </div>;
}

export function ContactBar({ height, note }: { height: number; note: string }) {
  return <div style={{ position: "absolute", display: "flex", flexDirection: "column", left: 0, bottom: 0, width: "100%", height, justifyContent: "center", padding: "0 24px", background: "#d6ff45", color: "#090c19" }}>
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 38, lineHeight: 1 }}>
      <Contact src={PHONE_ICON} text={PHONE} />
      <Contact src={FACEBOOK_ICON} text={FACEBOOK} />
      <div style={{ display: "flex" }}>sigfriedlootbox.com</div>
    </div>
    <div style={{ display: "flex", justifyContent: "center", marginTop: 3, fontSize: 19, fontWeight: 600 }}>{note}</div>
  </div>;
}
