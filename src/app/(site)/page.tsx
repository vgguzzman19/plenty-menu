import Link from "next/link";
import CurrentYear from "@/components/CurrentYear";
import Motion from "@/components/Motion";
import SiteTools from "@/components/SiteTools";
import { T, TImage } from "@/components/Text";
import { instagram } from "@/lib/carta";
import { GOOGLE_REVIEW_URL } from "@/lib/links";

/**
 * The website is a single poster: the café's photo, PLENTY across its foot,
 * today's hours, and the way into the carta (/pedir, the full-screen kiosk).
 */
export default function Page() {
  return (
    <>
      <a className="skip" href="/pedir">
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
        <section className="hoja" id="hoja" aria-labelledby="hoja-t">
          <div className="sheet sheet--hoja">
            <figure className="hoja__photo" data-enter="photo" data-depth="bg">
              <TImage src="/images/hero-cafe.jpg" altKey="heroAltCafe" fill preload sizes="100vw" />
            </figure>
            <h1 id="hoja-t" className="hoja__h1">
              <span className="hoja__line" data-enter="line">
                <T k="heroLine" />
              </span>
              <span className="hoja__word" data-word data-depth="0">
                Plenty
              </span>
            </h1>
            <div className="hoja__cta" data-enter="line">
              <Link className="btn hoja__btn" href="/pedir">
                <T k="startOrder" />
                <span className="hoja__btn-arrow" aria-hidden="true">
                  <Next />
                </span>
              </Link>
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
function Next() {
  return (
    <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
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
