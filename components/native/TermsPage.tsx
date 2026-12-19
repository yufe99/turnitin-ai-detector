import type { NativeRouteProps } from "./registry";
import { FaqList, type FaqLike, type SectionLike } from "./PageBody";
import { DocHead, SectionContent, type CtaLike } from "./page-parts";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";

// Terms: a long policy read in one column with its own index beside it, so a
// visitor can jump to the clause they came for.
export function TermsPage({ route, content, config }: NativeRouteProps) {
  const sections = (content.sections ?? []) as unknown as SectionLike[];
  const faq = (content.faq ?? []) as unknown as FaqLike[];

  return (
    <>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <DocHead h1={content.h1} lede={content.heroText} ctas={content.ctas as unknown as CtaLike[]} />
        <div className="ss-container doc-body">
          <div className="doc-split">
            <nav className="doc-index" aria-label="On this page">
              <ol>
                {sections.map((section) => (
                  <li key={section.id}>
                    <a href={`#${section.id}`}>{section.title}</a>
                  </li>
                ))}
              </ol>
            </nav>
            <div className="doc-read">
              {sections.map((section) => (
                <section key={section.id} id={section.id} className="doc-clause" aria-labelledby={`${section.id}-h`}>
                  <h2 id={`${section.id}-h`}>{section.title}</h2>
                  <SectionContent section={section} />
                </section>
              ))}
              {faq.length ? (
                <div className="doc-faq">
                  <FaqList items={faq} />
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </main>
      <SiteFooter route={route} config={config} />
    </>
  );
}
