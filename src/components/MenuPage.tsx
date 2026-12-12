import type { CSSProperties } from "react";
import Nav from "@/components/sections/Nav";
import Footer from "@/components/sections/Footer";
import Reveals from "@/components/Reveals";
import Boot from "@/components/Boot";
import BootBadge from "@/components/BootBadge";
import Corner from "@/components/kit/Corner";
import Line from "@/components/kit/Line";
import Checker from "@/components/kit/Checker";
import TodayHours from "@/components/kit/TodayHours";
import NeonArt from "@/components/kit/NeonArt";
import type { NeonArtId } from "@/data/neon-art";
import { L, precio, type Plato } from "@/data/carta";
import { getDatos } from "@/lib/datos";
import CartaZona from "@/components/admin/CartaZona";
import { dict, homeHref, hoursLines, type Lang } from "@/i18n";

// Un dibujo por apartado (trazo de día, neón de noche) y su fondo de noche; en Bebidas, iconos en tres subgrupos.
// En la carta todos los dibujos están encendidos fijos (steady): sin chisporrotear ni fallar.
const CAT_ART: Record<string, { id: NeonArtId; surface: "dark" | "light" | "teal" | "red" }> = {
  hamburguesas: { id: "smoke-house", surface: "light" },
  "para-empezar": { id: "fries", surface: "dark" },
  "a-la-brasa": { id: "steak", surface: "red" },
  ensaladas: { id: "cactus-saguaro", surface: "teal" },
  postres: { id: "ice-cream", surface: "light" },
  bebidas: { id: "fila-cocteles", surface: "dark" },
};
const GROUP_ART: Record<string, NeonArtId> = { "Café y té": "cafe", "Cócteles": "daiquiri", "Cervezas": "cerveza" };

/**
 * Página /carta/: la carta real del local por apartados (Supabase, con data/carta.ts de respaldo), con el lenguaje
 * visual de la portada: Anton a lo grande, mono para precios, paneles de color. Las bebidas van en una lista
 * apretada por subgrupos.
 */
export default async function MenuPage({ lang }: { lang: Lang }) {
  const t = dict(lang);
  const { carta, local, horario } = await getDatos();
  const tel = local.phone.replace(/\s/g, "");
  // datos estructurados de la carta (Google puede mostrar platos y precios)
  const ld = {
    "@context": "https://schema.org",
    "@type": "Menu",
    name: t.menu.title.join(" "),
    inLanguage: lang,
    hasMenuSection: carta.map((c) => ({
      "@type": "MenuSection",
      name: L(c.titulo, lang),
      hasMenuItem: c.grupos
        .flatMap((g) => g.platos)
        .map((p) => ({
          "@type": "MenuItem",
          name: L(p.nombre, lang),
          ...(p.desc ? { description: L(p.desc, lang) } : {}),
          offers: { "@type": "Offer", price: p.precio.toFixed(2), priceCurrency: "EUR" },
        })),
    })),
  };

  const item = (p: Plato, i: number) => (
    <li key={`${i}-${p.nombre.es}`} className="menu-item" data-reveal="1" style={{ "--delay": `${Math.min(i, 8) * 0.04}s` } as CSSProperties}>
      <div className="menu-item__row">
        <span className="menu-item__name">{L(p.nombre, lang)}</span>
        <span className="menu-item__dots" aria-hidden="true" />
        <span className="menu-item__price">{precio(p.precio, lang)}</span>
      </div>
      {p.desc && <p className="menu-item__desc">{L(p.desc, lang)}</p>}
    </li>
  );

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <a href="#contenido" className="skip">
        {t.common.skip}
      </a>
      <Boot>
        <BootBadge />
      </Boot>
      <Nav page="/carta/" />
      <main id="contenido" tabIndex={-1} className="menu">
        <section className="sec sec--themed menu__hero" aria-labelledby="carta-title">
          <Corner pos="tr">{t.menu.corner}</Corner>
          <Corner pos="bl">
            <TodayHours />
          </Corner>
          <p className="mono menu__kicker">{t.menu.kicker}</p>
          <div className="menu__title-wrap">
            <h1 id="carta-title" className="display menu__title">
              <Line>{t.menu.title[0]}</Line>
              <Line delay="0.08s" className="accent-red">
                {t.menu.title[1]}
              </Line>
            </h1>
            <NeonArt id="rotulo-vertical" steady className="menu__neon" />
          </div>
          <div className="menu__hero-row">
            <p className="lead menu__intro">{t.menu.intro}</p>
            <nav className="menu__index mono" aria-label={t.menu.index}>
              {carta.map((c) => (
                <a key={c.id} href={`#${c.id}`}>
                  {L(c.titulo, lang)}
                </a>
              ))}
            </nav>
          </div>
        </section>
        <Checker />

        <CartaZona lang={lang}>
          {carta.map((c, ci) => (
            <section
              key={c.id}
              id={c.id}
              className={`sec menu-cat menu-cat--${c.tone}${c.compacta ? " menu-cat--compacta" : ""}`}
              aria-labelledby={`cat-${c.id}`}
            >
              {ci === 0 && <div className="sparkle menu-cat__sparkle" aria-hidden="true" />}
              <div className="menu-cat__grid">
                <header className="menu-cat__head">
                  <h2 id={`cat-${c.id}`} className="display">
                    <Line>{L(c.titulo, lang)}</Line>
                  </h2>
                  {c.nota && <p className="menu-cat__note">{L(c.nota, lang)}</p>}
                  {CAT_ART[c.id] && (
                    <NeonArt
                      id={CAT_ART[c.id].id}
                      surface={CAT_ART[c.id].surface}
                      steady
                      className="menu-cat__neon"
                    />
                  )}
                </header>
                {c.grupos.length === 1 && !c.grupos[0].titulo ? (
                  <ul className="menu-list">{c.grupos[0].platos.map(item)}</ul>
                ) : (
                  <div className="menu-groups">
                    {c.grupos.map((g, gi) => (
                      <div key={gi} className="menu-group">
                        {g.titulo && (
                          <h3 className="mono menu-group__title">
                            <span>{L(g.titulo, lang)}</span>
                            {GROUP_ART[g.titulo.es] && <NeonArt id={GROUP_ART[g.titulo.es]} steady className="menu-group__neon" />}
                          </h3>
                        )}
                        <ul className="menu-list">{g.platos.map(item)}</ul>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          ))}
        </CartaZona>

        <section className="sec sec--themed menu__close">
          <Corner pos="tr">{t.menu.closingSub}</Corner>
          <h2 className="display">
            <Line>{t.menu.closingLines[0]}</Line>
            <Line delay="0.08s" className="accent-cheese">
              {t.menu.closingLines[1]}
            </Line>
          </h2>
          <div className="menu__close-row">
            <address className="mono menu__close-info">
              {hoursLines(lang, horario).map((h) => (
                <span key={h}>{h}</span>
              ))}
              <span>{local.address.join(" · ")}</span>
              {tel && <a href={`tel:${tel}`}>{local.phone}</a>}
            </address>
            <div className="menu__close-actions">
              <p className="lead">{t.menu.orderNote}</p>
              <div className="menu__close-btns">
                <a href={homeHref(lang, "#donde")} className="btn btn--primary">
                  {t.menu.directions}
                </a>
                <a href={homeHref(lang)} className="btn btn--outline">
                  {t.menu.backHome}
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer lang={lang} />
      <Reveals />
    </>
  );
}
