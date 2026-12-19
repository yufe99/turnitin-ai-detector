import rawPlans from "../data/plans.json";

// The pricing contract the Worker charges with, read by the pages so a price
// on the page is the price checkout would take.

export type PlanRecord = {
  id: string;
  name: string;
  paid: boolean;
  amountUsd: number;
  interval: "month" | "year" | "once" | "none" | string;
  runsWhere: string;
  deepReadsPerMonth: number | null;
  readsIncluded: number | null;
  limits: {
    deepReadsPerMonth: number | null;
    readsIncluded?: number | null;
    charactersPerDeepRead: number;
  };
};

export const CURRENCY = (rawPlans as { currency: string }).currency;
export const ENTRY_OFFER_ID = (rawPlans as { entryOfferId: string }).entryOfferId;
export const PLANS = (rawPlans as { plans: PlanRecord[] }).plans;

export function planById(id: string): PlanRecord | undefined {
  return PLANS.find((plan) => plan.id === id);
}

export function monthlyUsd(plan: PlanRecord): number {
  return plan.interval === "year" ? plan.amountUsd / 12 : plan.amountUsd;
}

export function yearlyUsd(plan: PlanRecord): number {
  return plan.interval === "year" ? plan.amountUsd : plan.amountUsd * 12;
}

/** Whole dollars where the amount is whole, cents otherwise. */
export function usd(amount: number): string {
  return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;
}

export function readsLine(plan: PlanRecord): string {
  if (plan.deepReadsPerMonth) return `${plan.deepReadsPerMonth} deep reads a month`;
  if (plan.readsIncluded) return `${plan.readsIncluded} deep reads, no expiry`;
  return "The reading in your browser, with no account";
}
