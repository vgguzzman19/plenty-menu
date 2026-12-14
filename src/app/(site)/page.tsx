import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import CurrentYear from "@/components/CurrentYear";
import Menu from "@/components/Menu";
import Motion from "@/components/Motion";
import SiteTools from "@/components/SiteTools";
import { Hours, SplitTitle, T, TImage } from "@/components/Text";
import Today from "@/components/Today";
import { instagram } from "@/lib/carta";
import { GOOGLE_REVIEW_URL } from "@/lib/links";
import { getCategories, getProducts } from "@/lib/storage";

export default function Page() {
  return (
    <>
      <a className="skip" href="#carta">
        <T k="skip" />
      </a>

      <header className="top">
        <a className="top__mark" href="#hoja">
          <span aria-hidden="true">Plenty</span>
          <span className="sr-only">
            <T k="home" />
          </span>
        </a>
        <div className="top__end">
          <SiteTools />
          <a className="top__link" href={instagram} rel="noopener noreferrer">
            <T k="reserve" />
            <Arrow />
          </a>
        </div>
      </header>

      <main>
        {/* The pad: the first sheet of the comanda */}
        <section className="hoja" id="hoja" aria-labelledby="hoja-t">
          <div className="sheet sheet--hoja">
            <h1 id="hoja-t" className="hoja__h1">
              <span className="hoja__word" data-word data-depth="0">
                Plenty
              </span>
              <span className="hoja__line" data-enter="line">
                <T k="heroLine" />
              </span>
            </h1>
            <figure className="hoja__photo2" data-enter="photo" data-depth="2">
              <TImage src="/images/carta/pancakes-pistachio.jpg" altKey="heroAltPancakes" fill sizes="(max-width: 760px) 1px, 18vw" />
            </figure>
            <figure className="hoja__photo" data-enter="photo" data-depth="1">
              <TImage src="/images/hero-cafe.jpg" altKey="heroAltCafe" fill preload sizes="(max-width: 760px) 56vw, 30vw" />
            </figure>
            <div className="hoja__foot">
              <p className="hoja__today" data-enter="line">
                <Today />
              </p>
              <a className="btn" href="#carta" data-enter="line">
                <T k="seeMenu" />
                <Down />
              </a>
            </div>
          </div>
        </section>

        {/* The carta, live from the panel: index, plates, drinks, the nota and the waiter call */}
        <section className="carta" id="carta" aria-labelledby="carta-t">
          <div className="carta__head">
            <SplitTitle id="carta-t" k="menuTitle" />
            <p data-reveal>
              <T k="menuLead" />
            </p>
          </div>
          <Suspense fallback={<MenuLoading />}>
            <LiveMenu />
          </Suspense>
        </section>

        {/* Visit: hours and the reservation, typeset like the dish labels */}
        <section className="visita" id="visita" aria-labelledby="visita-t">
          <div className="sheet sheet--visita">
            <div className="visita__grid">
              <div>
                <SplitTitle id="visita-t" k="visitTitle" />
                <Hours />
                <p className="visita__where" data-reveal>
                  <T k="where" />
                </p>
                <div className="plate" data-reveal>
                  <p className="plate__line">
                    <span>
                      <T k="reserve" />
                    </span>
                    <span className="dish__dots" aria-hidden="true" />
                    <span>
                      <T k="reserveBy" />
                    </span>
                  </p>
                  <p className="plate__note">
                    <T k="reserveNote" />
                  </p>
                  <div className="plate__actions">
                    <a className="btn" href={instagram} rel="noopener noreferrer">
                      <T k="reserve" />
                      <Arrow />
                    </a>
                    <a
                      className="btn btn--line"
                      href="https://www.openstreetmap.org/search?query=Platja+d%27Aro%2C+Baix+Empord%C3%A0"
                      rel="noopener noreferrer"
                    >
                      <T k="seeArea" />
                    </a>
                  </div>
                </div>
              </div>
              <figure className="visita__photo" data-wipe>
                <TImage src="/images/lugar-interior.jpg" altKey="visitAlt" fill sizes="(max-width: 760px) 100vw, 40vw" />
              </figure>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="wrap footer__row">
          <p className="footer__mark">Plenty</p>
          <a href={instagram} rel="noopener noreferrer">
            Instagram
          </a>
          <a href={GOOGLE_REVIEW_URL} rel="noopener noreferrer">
            <T k="review" />
          </a>
          <p className="footer__credits">
            <T k="photos" />{" "}
            <a href="https://unsplash.com" rel="noopener noreferrer">
              Unsplash
            </a>
            . © <CurrentYear fallback={2026} />
          </p>
          <Link className="footer__staff" href="/login" prefetch={false}>
            <Lock />
            <span className="sr-only">
              <T k="staff" />
            </span>
          </Link>
        </div>
      </footer>

      <Motion />
    </>
  );
}

/* The carta is read at request time, so dishes switched off in the panel never show. */
async function LiveMenu() {
  await connection();
  const data = await Promise.all([getCategories(), getProducts()]).catch((err) => {
    console.error("Carta no disponible:", err);
    return null;
  });
  if (data) return <Menu categories={data[0]} products={data[1]} />;
  return (
    <div className="sheet sheet--search">
      <p className="empty">
        <T k="menuError" />
      </p>
    </div>
  );
}

function MenuLoading() {
  return (
    <div className="sheet sheet--search" aria-busy="true">
      <div className="loading" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}

function Arrow() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M4.5 11.5l7-7M5.5 4.5h6v6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
function Down() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M8 2.5v11M3.5 9l4.5 4.5L12.5 9"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
function Lock() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke="currentColor" strokeWidth="1.75" />
      <path d="M8 11V7a4 4 0 018 0v4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}
