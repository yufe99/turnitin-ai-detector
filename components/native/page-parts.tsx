import type { ReactNode } from "react";
import { Blocks, readTable, type SectionLike } from "./PageBody";
import { Prose } from "./Prose";

// Parts every inner page composes with: the page's own head (h1, its lede and
// its calls to action) and one section's approved body. Each page arranges
// them in its own containers, in the order content/<key>.json lists.

export type CtaLike = { label: string; href: string; primary?: boolean };

/** A call to action that leads to a checkout stays hidden while the site is
 * not selling (public sales are paused at launch); the free tool and the
 * pages keep their links. */
export function isPaidCta(href: string) {
  return href.includes("/api/pay/") || href.includes("/api/pay/checkout");
}

export function CtaRow({ ctas }: { ctas?: CtaLike[] }) {
  const shown = (ctas ?? []).filter((cta) => cta.href && cta.label && !isPaidCta(cta.href));
  if (!shown.length) return null;
  return (
    <div className="doc-ctas">
      {shown.map((cta) => (
        <a
          key={`${cta.label}-${cta.href}`}
          className={cta.primary ? "ss-primary" : "ss-secondary"}
          href={cta.href}
        >
          {cta.label}
        </a>
      ))}
    </div>
  );
}

export function DocHead({
  h1,
  lede,
  ctas,
  aside,
}: {
  h1: string;
  lede?: string;
  ctas?: CtaLike[];
  aside?: ReactNode;
}) {
  return (
    <div className="ss-container doc-head">
      <h1>{h1}</h1>
      {lede ? <Prose className="doc-lede" text={lede} /> : null}
      {ctas && ctas.length ? <CtaRow ctas={ctas} /> : null}
      {aside}
    </div>
  );
}

function stepText(step: unknown): { title: string; body: string } {
  if (typeof step === "string") return { title: "", body: step };
  if (!step || typeof step !== "object") return { title: "", body: "" };
  const record = step as Record<string, unknown>;
  const pick = (...keys: string[]) => {
    for (const key of keys) {
      const value = record[key];
      if (typeof value === "string" && value.trim()) return value;
    }
    return "";
  };
  return { title: pick("title", "label", "step"), body: pick("body", "text", "description", "detail") };
}

/** The date a table's copy carries, stated once beside the table — only for a
 *  table of outside data that links where each row came from. The site's own
 *  prices and examples carry no checked date. */
export function tableCheckedAt(section: SectionLike): string | null {
  const table = section.table as Record<string, unknown> | undefined;
  if (!table || typeof table.lastCheckedAt !== "string") return null;
  const rows = Array.isArray(table.rows) ? (table.rows as Record<string, unknown>[]) : [];
  const citesSource = rows.some((row) => row && typeof row.sourceUrl === "string" && row.sourceUrl.trim());
  return citesSource ? table.lastCheckedAt : null;
}

export function SectionContent({ section }: { section: SectionLike }) {
  const table = readTable(section.table);
  const items = Array.isArray(section.items) ? section.items : [];
  const steps = Array.isArray(section.steps) ? section.steps : [];
  const checked = tableCheckedAt(section);
  return (
    <>
      {section.body ? <Prose className="sec-body" text={section.body} /> : null}
      {items.length ? <Blocks items={items} /> : null}
      {steps.length ? (
        <ol className="sec-steps">
          {steps.map((step, index) => {
            const { title, body } = stepText(step);
            return (
              <li key={index}>
                {title ? <h3>{title}</h3> : null}
                {body ? <p>{body}</p> : null}
              </li>
            );
          })}
        </ol>
      ) : null}
      {table ? (
        <div className="ss-scroll">
          <table>
            {table.caption ? <caption>{table.caption}</caption> : null}
            {table.columns.length ? (
              <thead>
                <tr>
                  {table.columns.map((column, index) => (
                    <th key={index} scope="col">
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
            ) : null}
            <tbody>
              {table.rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {checked ? (
        <p className="updated">
          Prices checked <time dateTime={checked}>{checked}</time>
        </p>
      ) : null}
    </>
  );
}

/** The pages beside this one, at the foot of a page: the neighbours a reader
 * wants next, labelled with the site's own route name. */
export function RelatedPages({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  if (!links.length) return null;
  return (
    <nav className="doc-related" aria-labelledby="related-h">
      <h2 id="related-h">{title}</h2>
      <ul>
        {links.map((link) => (
          <li key={link.href}>
            <a href={link.href}>{link.label}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
