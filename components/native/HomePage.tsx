import type { NativeRouteProps } from "./registry";
import { PageBody, type FaqLike, type SectionLike } from "./PageBody";
import { DraftReadingTool } from "./DraftReadingTool";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { uiStringsFor } from "../../lib/ui-strings";

// The home page: the draft checker is the first screen. The headline is one
// line on the content edge; the tool sits beside it and fills the rest.
// Everything else the page says is below the tool, in the order the copy
// approves.
function splitFirstSentence(text: string): [string, string] {
  const clean = text.trim();
  const end = clean.indexOf(". ");
  if (end === -1 || end > 240) return [clean, ""];
  return [clean.slice(0, end + 1), clean.slice(end + 2).trim()];
}

export function HomePage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const spec = config.toolSpecs?.find((tool) => tool.id === "draft-reading");
  const sampleDraft = spec?.acceptance?.[0]?.given?.draft ?? "";
  const [line, rest] = splitFirstSentence(content.heroText ?? content.description ?? "");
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
              {line ? <p className="hero-line">{line}</p> : null}
            </div>
            <DraftReadingTool t={t} language={config.language} sampleDraft={sampleDraft} />
          </div>
        </section>
        <div className="ss-container page-flow">
          {rest ? <p className="lede">{rest}</p> : null}
          <PageBody sections={sections} faq={faq} closing={{ href: "#draft-checker", label: t.toolStart }} />
        </div>
      </main>
      <SiteFooter route={route} config={config} />
    </>
  );
}
