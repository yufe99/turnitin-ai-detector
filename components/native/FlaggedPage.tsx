import type { NativeRouteProps } from "./registry";
import { DraftReadingTool } from "./DraftReadingTool";
import { FaqList, type FaqLike, type SectionLike } from "./PageBody";
import { CtaRow, DocHead, RelatedPages, SectionContent, type CtaLike } from "./page-parts";
import { Prose } from "./Prose";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { uiStringsFor } from "../../lib/ui-strings";

// A false-positive page: the pricing page's document family (head, reading
// column, billing-style questions, one closing action), with the draft checker
// itself directly under the head so the visitor can re-read the exact paragraph
// this page talks about, in this tab. Same engine, same tool component: the
// page only supplies its own input and its own reading.
export function FlaggedPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const spec = config.toolSpecs?.find((tool) => tool.id === "draft-reading");
  const sampleDraft = spec?.acceptance?.[0]?.given?.draft ?? "";
  const sections = (content.sections ?? []) as unknown as SectionLike[];
  const faq = (content.faq ?? []) as unknown as FaqLike[];
  const ctas = (content.ctas as unknown as CtaLike[]) ?? [];

  return (
    <>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <DocHead h1={content.h1} />
        <div className="ss-container doc-body">
          <section id="draft-checker" aria-label={t.toolTitle}>
            <DraftReadingTool t={t} language={config.language} sampleDraft={sampleDraft} />
          </section>
          {content.heroText ? <Prose className="doc-lede" text={content.heroText} /> : null}
          <CtaRow ctas={ctas} />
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
          <p className="doc-close">
            <a className="ss-secondary" href="#draft-checker">
              {t.toolStart}
            </a>
          </p>
          <RelatedPages
            title="Where to go next"
            links={[
              { href: "/how-to-lower-turnitin-ai-score/", label: "How to lower your Turnitin AI score" },
              { href: "/", label: "The draft checker on the homepage" },
              { href: "/pricing/", label: "Free and paid readings" },
              {
                href: "/closest-free-ai-detector-to-turnitin/",
                label: "Turnitin alternative: what this check does, side by side",
              },
              {
                href: "/what-does-turnitin-ai-percentage-mean/",
                label: "What does your Turnitin AI percentage mean?",
              },
            ]}
          />
        </div>
      </main>
      <SiteFooter route={route} config={config} />
    </>
  );
}
