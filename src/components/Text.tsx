"use client";

import Image, { type ImageProps } from "next/image";
import { useLang } from "@/lib/prefs";
import { site, type SiteText } from "@/lib/site-text";

type StringKey = { [K in keyof SiteText]: SiteText[K] extends string ? K : never }[keyof SiteText];

/** A line of the site's own copy in the visitor's language (Spanish on the server). */
export function T({ k }: { k: StringKey }) {
  const lang = useLang();
  return <>{site[lang][k]}</>;
}

/** next/image whose alt text follows the visitor's language. */
export function TImage({ altKey, ...props }: Omit<ImageProps, "alt"> & { altKey: StringKey }) {
  const lang = useLang();
  return <Image {...props} alt={site[lang][altKey]} />;
}

/** The opening hours, typeset like the dish labels. */
export function Hours() {
  const t = site[useLang()];
  return (
    <dl className="hours">
      {t.hours.map((h) => (
        <div className="hours__row" key={h.days} data-reveal>
          <dt>{h.days}</dt>
          <span className="dish__dots" aria-hidden="true" />
          <dd>{h.time}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * A heading whose lines rise on scroll (Motion splits [data-split]). Keyed by language:
 * a language change swaps in a fresh element instead of editing text that SplitText
 * has already rearranged.
 */
export function SplitTitle({
  as: Tag = "h2",
  k,
  ...props
}: { as?: "h2" | "h3"; k: StringKey } & Omit<React.HTMLAttributes<HTMLHeadingElement>, "children">) {
  const lang = useLang();
  return (
    <Tag key={lang} data-split {...props}>
      {site[lang][k]}
    </Tag>
  );
}
