import type { NativeRouteProps } from "./registry";
import { FaqList, type FaqLike, type SectionLike } from "./PageBody";
import { DocHead, SectionContent, type CtaLike } from "./page-parts";
import { ContactForm } from "../site/ContactForm";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { uiStringsFor } from "../../lib/ui-strings";

// Contact: the form is the page. It sits in the first screen beside what to
// put in it, and the rest of the copy follows underneath.
export function ContactPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const sections = (content.sections ?? []) as unknown as SectionLike[];
  const faq = (content.faq ?? []) as unknown as FaqLike[];
  const beside = sections.slice(0, 2);
  const rest = sections.slice(2);

  return (
    <>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <DocHead h1={content.h1} lede={content.heroText} ctas={content.ctas as unknown as CtaLike[]} />
        <div className="ss-container doc-body">
          <div className="contact-wrap">
            <ContactForm t={t} />
            <div className="contact-side">
              {beside.map((section) => (
                <section key={section.id} id={section.id} aria-labelledby={`${section.id}-h`}>
                  <h2 id={`${section.id}-h`}>{section.title}</h2>
                  <SectionContent section={section} />
                </section>
              ))}
            </div>
          </div>
          <div className="doc-flow doc-flow-single">
            {rest.map((section) => (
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
        </div>
      </main>
      <SiteFooter route={route} config={config} />
    </>
  );
}
