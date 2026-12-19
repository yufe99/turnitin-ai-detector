import type { NativeRouteProps } from "./registry";
import { FaqList, type FaqLike, type SectionLike } from "./PageBody";
import { DocHead, SectionContent, type CtaLike } from "./page-parts";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";

// Cookies: a short ledger. Each thing the site sets (or does not set) is one
// row with its name on the left and what it does on the right, so the page can
// be read like a list of what is stored in the browser.
export function CookiesPage({ route, content, config }: NativeRouteProps) {
  const sections = (content.sections ?? []) as unknown as SectionLike[];
  const faq = (content.faq ?? []) as unknown as FaqLike[];

  return (
    <>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <DocHead h1={content.h1} lede={content.heroText} ctas={content.ctas as unknown as CtaLike[]} />
        <div className="ss-container doc-body">
          <dl className="ledger">
            {sections.map((section) => (
              <div className="ledger-row" key={section.id} id={section.id}>
                <dt>
                  <h2>{section.title}</h2>
                </dt>
                <dd>
                  <SectionContent section={section} />
                </dd>
              </div>
            ))}
          </dl>
          {faq.length ? (
            <div className="doc-faq">
              <FaqList items={faq} />
            </div>
          ) : null}
        </div>
      </main>
      <SiteFooter route={route} config={config} />
    </>
  );
}
