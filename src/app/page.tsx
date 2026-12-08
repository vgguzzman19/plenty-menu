import Image from "next/image";
import Nav from "@/components/Nav";
import PlentyScroll from "@/components/PlentyScroll";

const plates = [
  { name: "Avocado toast", price: "9,50 €", img: "/images/plato-avocado.jpg", alt: "Tostada de aguacate con huevo" },
  { name: "Eggs benedict", price: "11,00 €", img: "/images/plato-benedict.jpg", alt: "Huevos benedict sobre pan" },
  { name: "Pancakes de avena", price: "8,50 €", img: "/images/plato-pancakes.jpg", alt: "Torre de pancakes con sirope" },
  { name: "Bowl de açaí", price: "7,00 €", img: "/images/plato-acai.jpg", alt: "Bowl de açaí con fruta" },
  { name: "Ensalada de temporada", price: "10,50 €", img: "/images/plato-salad.jpg", alt: "Ensalada verde en un bol" },
  { name: "French toast", price: "9,00 €", img: "/images/plato-frenchtoast.jpg", alt: "Tostada francesa con fruta" },
  { name: "Tosta de salmón", price: "12,00 €", img: "/images/plato-salmon.jpg", alt: "Tosta de salmón ahumado" },
  { name: "Huevos rancheros", price: "10,00 €", img: "/images/plato-huevos.jpg", alt: "Huevos rancheros con salsa" },
];

const chapters = [
  { img: "/images/momento-cafe.jpg", title: "El café de después", alt: "Taza de café sobre mesa de madera" },
  { img: "/images/momento-mesa.jpg", title: "La mesa larga", alt: "Mesa larga preparada para comer" },
  { img: "/images/momento-postre.jpg", title: "Dulce de última hora", alt: "Postre con fruta y crema" },
  { img: "/images/momento-mar.jpg", title: "El mar, a cinco minutos", alt: "Costa mediterránea al amanecer" },
];

export default function Page() {
  return (
    <>
      <a className="skip" href="#carta">
        Saltar a la carta
      </a>
      <Nav />

      <main>
        {/* ── Hero: three photographic planes, one entrance ── */}
        <section className="hero" id="hero" data-enter aria-labelledby="hero-title">
          <div className="hero__layer hero__layer--sky" data-plane="sky">
            <Image
              src="/images/hero-costa.jpg"
              alt="Costa de Platja d'Aro al amanecer"
              fill
              sizes="100vw"
              priority
            />
          </div>
          <div className="hero__layer hero__layer--cup" data-plane="cup">
            <Image
              src="/images/hero-cafe.jpg"
              alt="Café servido en una taza de cerámica"
              fill
              sizes="(max-width: 860px) 34vw, 26vw"
            />
          </div>
          <div className="hero__layer hero__layer--table" data-plane="table">
            <Image
              src="/images/hero-platos.jpg"
              alt="Mesa de brunch con varios platos"
              fill
              sizes="(max-width: 860px) 100vw, 58vw"
            />
          </div>
          <div className="hero__scrim" aria-hidden="true" />
          <div className="hero__body wrap">
            <p className="hero__eyebrow">
              <span>Healthy brunch & lunch</span>
              <span className="hero__rule" aria-hidden="true" />
              <span>Platja d&rsquo;Aro</span>
            </p>
            <h1 id="hero-title" data-line>
              Brunch saludable en Platja d&rsquo;Aro
            </h1>
            <p className="hero__fact" data-line>
              Cocina abierta de 8:00 a 16:00 todos los días, a cinco minutos del paseo
              marítimo.
            </p>
            <div className="hero__actions" data-line>
              <a className="btn btn--ink" href="https://www.instagram.com/plenty.brunch/">
                Reservar mesa
              </a>
              <a className="btn btn--outline" href="#carta">
                Ver la carta
              </a>
            </div>
          </div>
        </section>

        {/* ── La cocina: kinetic assembly over a still frame ── */}
        <section className="lugar" id="lugar" aria-labelledby="lugar-title">
          <div className="wrap lugar__grid">
            <div>
              <h2 id="lugar-title" data-kinetic>
                <span className="lugar__line">
                  <span>La cocina</span>
                </span>
                <span className="lugar__line">
                  <span>abre a las ocho</span>
                </span>
              </h2>
              <p className="lugar__copy">
                Healthy brunch y lunch, servidos en sala y para llevar. Pan de cada día,
                huevos de corral y verduras de temporada, tratados sin esconderlos.
              </p>
              <p className="lugar__meta">
                <span>Platja d&rsquo;Aro, Baix Empordà</span>
                <span>De 8:00 a 16:00</span>
              </p>
            </div>
            <figure className="lugar__figure" data-figure>
              <Image
                src="/images/lugar-interior.jpg"
                alt="Interior del local con luz natural"
                fill
                sizes="(max-width: 860px) 100vw, 46vw"
              />
            </figure>
          </div>
        </section>

        {/* ── Type moment ── */}
        <section className="typemoment" aria-label="Platja d'Aro">
          <div className="wrap">
            <p className="typemoment__word" data-word>
              Platja d&rsquo;Aro
            </p>
            <p className="typemoment__line">
              El mar queda cerca y la mañana se puede pasar entera en la mesa.
            </p>
          </div>
        </section>

        {/* ── La carta: signature move, vertical scroll drives a horizontal strip ── */}
        <section className="carta" id="carta" aria-labelledby="carta-title">
          <div className="carta__viewport">
            <div className="carta__stage">
              <div className="carta__head">
                <h2 id="carta-title">La carta</h2>
                <p>Ocho platos que pedir sin prisa.</p>
              </div>
              <div className="carta__track" data-track>
                {plates.map((plate) => (
                  <article className="plate" key={plate.name}>
                    <figure className="plate__fig">
                      <Image
                        src={plate.img}
                        alt={plate.alt}
                        fill
                        sizes="(max-width: 860px) 100vw, 34vw"
                      />
                    </figure>
                    <div className="plate__meta">
                      <h3 className="plate__name">{plate.name}</h3>
                      <p className="plate__price" data-assumed>
                        {plate.price}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ── Momentos: pinned chapters opening one after another ── */}
        <section className="momentos" id="momentos" aria-labelledby="momentos-title">
          <h2 className="sr-only" id="momentos-title">
            Momentos
          </h2>
          <div className="momentos__viewport">
            <div className="momentos__stage">
              {chapters.map((chapter, i) => (
                <figure className="momentos__figure" data-chapter={i + 1} key={chapter.title}>
                  <Image
                    src={chapter.img}
                    alt={chapter.alt}
                    fill
                    sizes="100vw"
                    priority={i === 0}
                  />
                  <figcaption className="momentos__caption wrap">
                    <h3>{chapter.title}</h3>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* ── El local: a frame growing to full bleed ── */}
        <section className="local" id="local" aria-labelledby="local-title">
          <div className="wrap">
            <div className="local__head">
              <h2 id="local-title">El local</h2>
              <p className="muted">Una sala, mesas para dos y para seis, y la barra donde se sirve el café.</p>
            </div>
            <div className="local__frame" data-expand>
              <Image
                src="/images/local.jpg"
                alt="Sala del local con mesas y sillas"
                fill
                sizes="100vw"
              />
            </div>
          </div>
        </section>

        {/* ── Visita ── */}
        <section className="visita" id="visita" aria-labelledby="visita-title">
          <div className="wrap visita__grid">
            <div>
              <h2 id="visita-title">Visita</h2>
              <dl className="hours" data-assumed>
                <dt>Lunes</dt>
                <dd>Cerrado</dd>
                <dt>Martes a viernes</dt>
                <dd>8:00 a 16:00</dd>
                <dt>Sábado y domingo</dt>
                <dd>8:30 a 17:00</dd>
              </dl>
              <p className="visita__address">Platja d&rsquo;Aro, Baix Empordà</p>
              <p className="visita__note">
                Reserva por Instagram y te confirmamos la mesa el mismo día.
              </p>
              <div className="visita__actions">
                <a className="btn btn--ink" href="https://www.instagram.com/plenty.brunch/">
                  Reservar mesa
                </a>
                <a
                  className="btn btn--outline"
                  href="https://www.openstreetmap.org/search?query=Platja+d%27Aro%2C+Baix+Empord%C3%A0"
                >
                  Ver la zona
                </a>
              </div>
            </div>
            <div className="visita__panel">
              <h3>Reservar mesa</h3>
              <p>
                Escríbenos por mensaje directo con el día y las personas. Confirmamos
                disponibilidad en unas horas.
              </p>
              <a className="btn btn--outline" href="https://www.instagram.com/plenty.brunch/">
                Abrir Instagram
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="wrap footer__row">
          <p className="footer__brand">Plenty</p>
          <div className="footer__links">
            <a href="https://www.instagram.com/plenty.brunch/">Instagram</a>
          </div>
          <p className="footer__credits">
            Fotografías vía{" "}
            <a href="https://unsplash.com" rel="noopener noreferrer">
              Unsplash
            </a>
            . © {new Date().getFullYear()}
          </p>
        </div>
      </footer>

      <PlentyScroll />
    </>
  );
}