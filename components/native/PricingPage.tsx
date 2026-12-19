import type { NativeRouteProps } from "./registry";
import { FaqList, type FaqLike, type SectionLike } from "./PageBody";
import { DocHead, SectionContent, type CtaLike } from "./page-parts";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { PLANS, readsLine, usd, type PlanRecord } from "../../lib/plans";

// Pricing: the ladder of readings, read from the pricing contract the Worker
// charges with, then the comparison and the billing questions from the copy.
function yearOption(plan: PlanRecord): PlanRecord | undefined {
  return PLANS.find((candidate) => candidate.interval === "year" && candidate.name === `${plan.name} (yearly)`);
}

function LadderCard({ plan }: { plan: PlanRecord }) {
  const yearly = plan.interval === "month" ? yearOption(plan) : undefined;
  const amount = plan.interval === "year" ? plan.amountUsd / 12 : plan.amountUsd;
  const unit = plan.interval === "once" ? " once" : plan.interval === "none" ? "" : "/month";
  const yearlyLine = yearly
    ? `Or ${usd(yearly.amountUsd)} a year, ${usd(yearly.amountUsd / 12)} a month, saving ${usd(plan.amountUsd * 12 - yearly.amountUsd)}.`
    : "";
  return (
    <article className={`ladder-card${plan.id === "starter" ? " is-lead" : ""}`}>
      <h3 className="ladder-name">{plan.name.replace(" (yearly)", "")}</h3>
      {plan.paid ? <p className="ladder-soon">Coming soon</p> : null}
      <p className="ladder-amount">
        {usd(amount)}
        {unit ? <span className="ladder-unit">{unit}</span> : null}
      </p>
      <p className="ladder-gives">{readsLine(plan)}</p>
      <p className="ladder-spec">
        {plan.limits.charactersPerDeepRead
          ? `Up to ${plan.limits.charactersPerDeepRead.toLocaleString("en-US")} characters a read.`
          : "No upload, no account."}
        {yearlyLine ? ` ${yearlyLine}` : ""}
      </p>
    </article>
  );
}

export function PricingPage({ route, content, config }: NativeRouteProps) {
  const sections = (content.sections ?? []) as unknown as SectionLike[];
  const faq = (content.faq ?? []) as unknown as FaqLike[];
  const ladder = PLANS.filter((plan) => plan.interval !== "year");
  const ctas = (content.ctas as unknown as CtaLike[]) ?? [];
  const freeCta = ctas.find((cta) => cta.href === "/");

  return (
    <>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <DocHead h1={content.h1} lede={content.heroText} ctas={ctas} />
        <div className="ss-container doc-body">
          <section className="ladder" id="plans" aria-label="The free and paid readings">
            {ladder.map((plan) => (
              <LadderCard key={plan.id} plan={plan} />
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
