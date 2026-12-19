import type { NativeRouteProps } from "./registry";
import { FaqList, type FaqLike, type SectionLike } from "./PageBody";
import { DocHead, SectionContent, type CtaLike } from "./page-parts";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";

// Refunds: the answers a buyer wants are short, so they are cards in a grid —
// each one a question the visitor came with, answered once.
export function RefundPage({ route, content, config }: NativeRouteProps) {
  const sections = (content.sections ?? []) as unknown as SectionLike[];
  const faq = (content.faq ?? []) as unknown as FaqLike[];

  return (
    <>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <DocHead h1={content.h1} lede={content.heroText} ctas={content.ctas as unknown as CtaLike[]} />
        <div className="ss-container doc-body">
          <div className="doc-cards">
            {sections.map((section) => (
              <section key={section.id} id={section.id} className="doc-card" aria-labelledby={`${section.id}-h`}>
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
          <p className="doc-close">
            <a className="ss-secondary" href="/">
              Check a draft in your browser
            </a>
          </p>
        </div>
      </main>
      <SiteFooter route={route} config={config} />
    </>
  );
}
