// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (siteConfig.language) and passes `uiStringsFor(language)` to its "use
// client" tool as a prop; the tool renders `t.someKey`. This module imports
// nothing, so a client component that does import it ships only these
// strings, never lib/site-config.json.

/** Every string the site's code uses, in the primary language. */
const primary = {
  // ---- chrome -------------------------------------------------------------
  skipToTool: "Skip to the draft checker",
  headerMenu: "Menu",
  footerContact: "Contact",

  // ---- the draft checker --------------------------------------------------
  toolTitle: "Your draft",
  toolTitleNote: "Stays on this device",
  toolFieldLabel: "Paste your draft",
  toolPlaceholder: "Paste your essay here — at least 25 words.",
  toolWordCount: "{count} words",
  toolClear: "Clear",
  toolChooseFile: "Choose a .txt or .md file",
  toolSample: "Load a sample draft",
  toolSampleCredit: "Sample written for this demo. No third-party text.",
  toolFileHint: "or drop one here",
  toolFileDrop: "Drop it to read it",
  toolMore: "More options",
  toolStart: "Check my draft",
  toolStartEmpty: "Paste at least 25 words",
  toolWorking: "Reading your draft",
  toolWorkingNote: "Scoring each paragraph for sentence rhythm, word choice and shape.",
  toolRunNote: "See which paragraphs look most like AI, and why.",
  toolPrivacy: "Free: the reading runs in your browser, and nothing is uploaded.",
  toolAriaDraft: "Your draft, at least 25 words",
  toolAriaFile: "Choose a .txt or .md file to read",

  // ---- errors (each sits beside the control that caused it) ---------------
  toolErrorShort: "Your draft needs at least 25 words. Paste a paragraph or two of the essay you want read.",
  toolErrorEmpty: "That file has no text in it. Paste the draft into the box instead.",
  toolErrorUnreadable: "That file could not be read as text. Paste the draft into the box instead.",
  toolErrorTooBig: "That file is over {limit}. Paste the part of the draft you want read.",

  // ---- the reading --------------------------------------------------------
  resultWholeDraft: "Whole draft",
  resultOfHundred: "of 100",
  resultBandLow: "Few AI-writing signals",
  resultBandMixed: "Mixed signals",
  resultBandHigh: "Mostly AI-writing signals",
  resultWords: "{words} words · {paragraphs} paragraphs",
  resultWordsOne: "{words} words · 1 paragraph",
  resultSignals: "Signals",
  resultRevision: "Suggested revision",
  resultParagraph: "Paragraph {n}",
  resultEmptySignal: "No strong signal in this paragraph.",

  // ---- contact form -------------------------------------------------------
  contactName: "Your name",
  contactEmail: "Your email, for the reply",
  contactTopic: "What is this about",
  contactTopicReading: "A reading of my draft",
  contactTopicBilling: "Billing or a plan",
  contactTopicPrivacy: "Privacy and my draft",
  contactTopicOther: "Something else",
  contactMessage: "Your message",
  contactSubmit: "Send message",
  contactSending: "Sending",
  contactSent: "Stored. We reply to the email you gave, usually within two working days.",
  contactFailed: "The message was not stored just now. Try again in a moment, or email us directly.",
  contactNeedsBoth: "Add your email and a message before sending.",
  contactPrivacy: "We use your email only to reply to this message.",

  // ---- pricing ------------------------------------------------------------
  planChoose: "Choose {plan}",
  planBillingMonth: "Billed monthly",
  planBillingYear: "Billed yearly",
  planOneTime: "One-time pack",
  planPerMonth: "/month",
  planPerYear: "/year",
  planOnce: "once",
  plansPeriodMonth: "Monthly",
  plansPeriodYear: "Yearly",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word: its examples, units and
 * genres are the ones its visitors know. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.toolErrorTooBig, { limit: "2 MB" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
