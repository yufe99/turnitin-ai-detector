import type { NativeRouteProps } from "./registry";
import { FaqList, type FaqLike, type SectionLike } from "./PageBody";
import { DocHead, SectionContent, type CtaLike } from "./page-parts";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";

// Privacy: the page's one idea is that a draft travels two lanes, so the two
// lanes (your device, our server) sit side by side as a pair of panels and the
// rest of the policy reads in one column beneath them.
export function PrivacyPage({ route, content, config }: NativeRouteProps) {
  const sections = (content.sections ?? []) as unknown as SectionLike[];
  const faq = (content.faq ?? []) as unknown as FaqLike[];

  return (
    <>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <DocHead h1={content.h1} lede={content.heroText} ctas={content.ctas as unknown as CtaLike[]} />
        <div className="ss-container doc-body">
          <div className="doc-flow">
            {sections.map((section, index) => (
              <section
                key={section.id}
                id={section.id}
                className={index < 2 ? "doc-lane" : "doc-read"}
                aria-labelledby={`${section.id}-h`}
              >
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
        </div>
      </main>
      <SiteFooter route={route} config={config} />
    </>
  );
}
