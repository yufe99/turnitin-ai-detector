import type { NativeRouteProps } from "./registry";
import { PageBody, type FaqLike, type SectionLike } from "./PageBody";
import { DraftReadingTool } from "./DraftReadingTool";
import { Prose } from "./Prose";
import { RelatedPages } from "./page-parts";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { uiStringsFor } from "../../lib/ui-strings";

// The home page: the draft checker is the first screen. The headline is one
// and the tool share the first screen; the lede and the sections sit below.
// Everything else the page says is below the tool, in the order the copy
// approves.
export function HomePage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const spec = config.toolSpecs?.find((tool) => tool.id === "draft-reading");
  const sampleDraft = spec?.acceptance?.[0]?.given?.draft ?? "";
  const sections = (content.sections ?? []) as unknown as SectionLike[];
  const faq = (content.faq ?? []) as unknown as FaqLike[];

  return (
    <>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <section className="hero" id="draft-checker" aria-labelledby="hero-h">
          <div className="ss-container hero-inner">
            <div className="hero-copy">
              <h1 id="hero-h">{content.h1}</h1>
            </div>
            <DraftReadingTool t={t} language={config.language} sampleDraft={sampleDraft} />
          </div>
        </section>
        <div className="ss-container page-flow">
          {content.heroText ? <Prose className="lede" text={content.heroText} /> : null}
          <PageBody
            sections={sections}
            faq={faq}
            closing={{ href: "#draft-checker", label: t.toolStart }}
            after={
              <RelatedPages
                title="When Turnitin flags writing you wrote"
                links={[
                  { href: "/when-turnitin-flags-your-writing/", label: "Flagged as AI? How to check a false positive" },
                  { href: "/pricing/", label: "Free and paid readings" },
                ]}
              />
            }
          />
        </div>
      </main>
      <SiteFooter route={route} config={config} />
    </>
  );
}
