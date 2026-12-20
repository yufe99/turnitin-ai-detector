import type { NativeRouteProps } from "./registry";
import { FaqList, type FaqLike, type SectionLike } from "./PageBody";
import { DocHead, RelatedPages, SectionContent, type CtaLike } from "./page-parts";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";

// The Turnitin-alternative comparison: the copy's sections in the order
// content/closest-free-ai-detector-to-turnitin.json lists them, the page's own
// FAQ, the free reading as its close, and the date the page was last read
// against the three named tools (the copy promises it at the foot).
function readDate(value?: string): string | null {
  if (!value) return null;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

export function TurnitinAlternativePage({ route, content, config }: NativeRouteProps) {
  const sections = (content.sections ?? []) as unknown as SectionLike[];
  const faq = (content.faq ?? []) as unknown as FaqLike[];
  const ctas = (content.ctas as unknown as CtaLike[]) ?? [];
  const primary = ctas.find((cta) => cta.primary) ?? ctas[0];
  const date = readDate(route.lastModified);

  return (
    <>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <DocHead h1={content.h1} lede={content.heroText} ctas={ctas} />
        <div className="ss-container doc-body">
          <div className="doc-flow doc-flow-single">
            {sections.map((section) => (
              <section key={section.id} id={section.id} className="doc-read" aria-labelledby={`${section.id}-h`}>
                <h2 id={`${section.id}-h`}>{section.title}</h2>
                <SectionContent section={section} />
              </section>
            ))}
          </div>
          {faq.length ? (
            <div className="doc-faq">
              <FaqList items={faq} />
            </div>
          ) : null}
          {primary ? (
            <p className="doc-close">
              <a className="ss-secondary" href={primary.href}>
                {primary.label}
              </a>
            </p>
          ) : null}
          <RelatedPages
            title="Read next"
            links={[{ href: "/when-turnitin-flags-your-writing/", label: "Turnitin flagged your writing as AI?" }]}
          />
          {date ? (
            <p className="updated">
              Last read <time dateTime={route.lastModified}>{date}</time>
            </p>
          ) : null}
        </div>
      </main>
      <SiteFooter route={route} config={config} />
    </>
  );
}
