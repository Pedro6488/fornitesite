import type { Metadata } from "next";
import { GamePageHero } from "@/features/storefront/components/game-page-hero";
import styles from "./privacidad.module.css";

export const metadata: Metadata = {
  title: "Política de privacidad | SigfriedLootBox",
  description: "Qué datos usa SigfriedLootBox, para qué y cómo pedir que se eliminen.",
};

export default function PrivacyPage() {
  const whatsapp = process.env.WHATSAPP_BUSINESS_NUMBER?.replace(/\D/g, "") || "5215619857749";
  const contact = <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>;
  return <section>
    <GamePageHero slim word="PRIVACIDAD" accent="#8b5cf6" eyebrow="SigfriedLootBox" title={<>Política de <span>privacidad</span></>} lead="Qué datos usamos, para qué y cómo pedir que los eliminemos." />
    <div className="loot-page-body">
      <article className={styles.policy}>
        <p>Última actualización: 16 de diciembre de 2026.</p>
        <p>SigfriedLootBox es responsable de los datos que nos das en sigfriedlootbox.com. Para cualquier duda sobre ellos, escríbenos por {contact}.</p>

        <h2>Qué datos usamos</h2>
        <ul>
          <li><strong>Para entregar tu compra:</strong> tu nombre e identificador de Epic Games, o los datos de jugador que nos compartas para otros juegos.</li>
          <li><strong>Para contactarte:</strong> tu número de WhatsApp y, si quieres darlo, tu correo electrónico.</li>
          <li><strong>De tus pedidos:</strong> los productos, importes, comprobantes de pago y movimientos de tu saldo.</li>
          <li><strong>De tu cuenta, si creas una:</strong> tu nombre de usuario y tu contraseña, que se guarda cifrada.</li>
          <li><strong>De tus referencias:</strong> el comentario y las fotos que decidas enviarnos después de una entrega.</li>
        </ul>

        <h2>Para qué los usamos</h2>
        <ul>
          <li>Validar tu cuenta de juego, cobrar, entregar tus productos y darte seguimiento.</li>
          <li>Resolver aclaraciones y evitar fraudes.</li>
          <li>Enviarte recordatorios por correo, solo si lo aceptaste. Puedes darte de baja desde el mismo correo.</li>
        </ul>
        <p>No vendemos tus datos.</p>

        <h2>Qué puede ver el público</h2>
        <p>Las páginas Clientes y Referencias muestran tu nombre de jugador, cuántas entregas recibiste en el mes, y los comentarios, fotos y productos de las referencias que envías. Si no quieres aparecer, pídelo por {contact}.</p>

        <h2>Con quién los compartimos</h2>
        <p>Solo con los servicios que hacen funcionar la tienda, y solo lo que cada uno necesita: alojamiento del sitio y base de datos, envío de correos, avisos internos de pedidos, procesamiento de pagos y entrega de los regalos en el juego. Algunos operan fuera de México. También podemos compartirlos si una autoridad lo exige conforme a la ley.</p>

        <h2>Facebook</h2>
        <p>Usamos una aplicación de Meta únicamente para publicar contenido en nuestra propia página de Facebook. Con ella no pedimos ni guardamos datos de las cuentas de Facebook de nuestros clientes o visitantes.</p>

        <h2>Cookies y datos en tu navegador</h2>
        <p>Usamos cookies y almacenamiento del navegador para recordar tu sesión, tu carrito, tus favoritos y tu región. No usamos cookies de publicidad.</p>

        <h2>Cuánto tiempo los conservamos</h2>
        <p>Conservamos los datos de tu cuenta y tus pedidos mientras hagan falta para atenderte, resolver aclaraciones y cumplir obligaciones legales.</p>

        <h2 id="eliminar-datos">Cómo consultar, corregir o eliminar tus datos</h2>
        <ol>
          <li>Escríbenos por {contact} desde el número que usaste en tu compra.</li>
          <li>Dinos tu nombre de jugador o número de pedido, y si quieres consultar, corregir o eliminar tus datos, u oponerte a que los usemos.</li>
          <li>Confirmaremos que eres tú y te avisaremos cuando quede listo.</li>
        </ol>
        <p>Si debemos conservar algún dato por ley o por una aclaración abierta, te diremos cuál y por qué.</p>

        <h2>Menores de edad</h2>
        <p>Si eres menor de edad, pide a tu madre, padre o tutor que te acompañe en la compra y al darnos tus datos.</p>

        <h2>Cambios</h2>
        <p>Si esta política cambia, publicaremos aquí la nueva versión con su fecha.</p>
      </article>
    </div>
  </section>;
}
