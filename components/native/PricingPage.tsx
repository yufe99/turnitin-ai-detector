import type { NativeRouteProps } from "./registry";
import { FaqList, type FaqLike, type SectionLike } from "./PageBody";
import { Prose } from "./Prose";
import { DocHead, SectionContent, type CtaLike } from "./page-parts";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { PLANS, readsLine, usd, type PlanRecord } from "../../lib/plans";

// Pricing: the ladder of readings, read from the pricing contract the Worker
// charges with, then the comparison and the billing questions from the copy.
function yearOption(plan: PlanRecord): PlanRecord | undefined {
  return PLANS.find((candidate) => candidate.interval === "year" && candidate.name === `${plan.name} (yearly)`);
}

type PlanCopy = { title?: string; body?: string };

/** The approved card copy, matched to the plan by its name. */
function copyFor(items: PlanCopy[], plan?: PlanRecord): PlanCopy | undefined {
  if (!plan) return undefined;
  return (
    items.find((item) => item.title === plan.name) ??
    items.find((item) => item.title === `${plan.name} (recommended)`)
  );
}

function LadderCard({
  plan,
  copy,
  yearlyCopy,
  limitLine,
}: {
  plan: PlanRecord;
  copy?: PlanCopy;
  yearlyCopy?: PlanCopy;
  limitLine: string;
}) {
  const amount = plan.interval === "year" ? plan.amountUsd / 12 : plan.amountUsd;
  const unit = plan.interval === "once" ? " once" : plan.interval === "none" ? "" : "/month";
  return (
    <article className={`ladder-card${plan.id === "starter" ? " is-lead" : ""}`}>
      <h3 className="ladder-name">{plan.name.replace(" (yearly)", "")}</h3>
      {plan.paid ? <p className="ladder-soon">Coming soon</p> : null}
      <p className="ladder-amount">
        {usd(amount)}
        {unit ? <span className="ladder-unit">{unit}</span> : null}
      </p>
      {copy?.body ? <p className="ladder-gives">{copy.body}</p> : null}
      {yearlyCopy?.body ? <p className="ladder-gives">{yearlyCopy.body}</p> : null}
      {limitLine || readsLine(plan) ? (
        <p className="ladder-spec">{[limitLine, readsLine(plan)].filter(Boolean).join(" ")}</p>
      ) : null}
    </article>
  );
}

export function PricingPage({ route, content, config }: NativeRouteProps) {
  const sections = (content.sections ?? []) as unknown as SectionLike[];
  const faq = (content.faq ?? []) as unknown as FaqLike[];
  const plansSection = sections.find((section) => section.id === "plans");
  const planCopy = (Array.isArray(plansSection?.items) ? plansSection.items : []) as unknown as PlanCopy[];
  const ladder = PLANS.filter((plan) => plan.interval !== "year");
  const ctas = (content.ctas as unknown as CtaLike[]) ?? [];
  const freeCta = ctas.find((cta) => cta.href === "/");

  // A character limit is stated on the first card that carries it, once.
  const limitsStated = new Set<number>();
  const cards = ladder.map((plan) => {
    const limit = plan.limits.charactersPerDeepRead;
    const fresh = limit > 0 && !limitsStated.has(limit);
    if (fresh) limitsStated.add(limit);
    return {
      plan,
      limitLine: fresh ? `Up to ${limit.toLocaleString("en-US")} characters a read.` : "",
      copy: copyFor(planCopy, plan),
      yearlyCopy: plan.interval === "month" ? copyFor(planCopy, yearOption(plan)) : undefined,
    };
  });

  return (
    <>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <DocHead h1={content.h1} lede={content.heroText} ctas={ctas} />
        <div className="ss-container doc-body">
          <section
            className="ladder"
            id="plans"
            aria-labelledby={plansSection?.title ? "plans-h" : undefined}
            aria-label={plansSection?.title ? undefined : "The free and paid readings"}
          >
            {plansSection?.title ? (
              <div className="ladder-intro">
                <h2 id="plans-h">{plansSection.title}</h2>
                {plansSection.body ? <Prose className="ladder-lede" text={plansSection.body} /> : null}
              </div>
            ) : null}
            {cards.map(({ plan, copy, yearlyCopy, limitLine }) => (
              <LadderCard
                key={plan.id}
                plan={plan}
                copy={copy}
                yearlyCopy={yearlyCopy}
                limitLine={limitLine}
              />
            ))}
          </section>
          <p className="ladder-note">
            The free reading runs in your browser and costs nothing. Deep reads are not on sale yet: until they are, the
            browser reading is the whole product.
          </p>
          <div className="doc-flow doc-flow-single">
            {sections
              .filter((section) => section.id !== "plans")
              .map((section) => (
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
            <a className="ss-secondary" href={freeCta?.href ?? "/"}>
              {freeCta?.label ?? "Check a draft in your browser"}
            </a>
          </p>
        </div>
      </main>
      <SiteFooter route={route} config={config} />
    </>
  );
}
