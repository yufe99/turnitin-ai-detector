// The selling funnel's delegate (lib/shipsite-funnel.d.ts is the contract; the
// platform writes lib/shipsite-funnel.js on its own builds, and this module
// answers the same import when that file is absent from the working copy).
// It reports paywall_shown, price_view and cta_click from the page's own marks:
//   [data-shipsite-paywall]    a paid offer rendered at a moment
//   [data-shipsite-price-view] a plan price shown on the page
//   [data-shipsite-cta]        a control that starts checkout
// Each mark reports once per page load; one press reports once.

export const eventAliases = {
  paywall: "paywall_shown",
  paywall_view: "paywall_shown",
  upgrade_click: "cta_click",
  checkout_click: "cta_click",
  buy_click: "cta_click",
  price_seen: "price_view",
  pricing_view: "price_view",
};

const TOKEN = /^[a-z0-9][a-z0-9_.:-]{0,63}$/i;

function token(value) {
  const text = (value ?? "").trim();
  return text && TOKEN.test(text) ? text : "";
}

function marksOf(el, kind) {
  const props = {};
  const moment = token(el.getAttribute("data-shipsite-moment"));
  if (moment) props.moment = moment;
  const offer = token(el.getAttribute("data-shipsite-offer"));
  if (offer) props.offer = offer;
  const product = token(el.getAttribute("data-product"));
  if (product) props.product = product;
  const variant = token(el.getAttribute("data-shipsite-variant"));
  if (variant) props.variant = variant;
  const experiment = token(el.getAttribute("data-experiment"));
  if (experiment) props.experiment = experiment;
  if (kind === "paywall") {
    const where = token(el.getAttribute("data-shipsite-paywall"));
    if (where && where !== "1" && where !== "true") props.where = where;
  }
  if (kind === "cta" && el.hasAttribute("data-shipsite-checkout")) props.checkout = 1;
  return props;
}

export function installShipsiteFunnel(track, mayReport) {
  if (typeof window === "undefined" || typeof document === "undefined") return null;
  const w = window;
  if (w.__shipsiteFunnel) return w.__shipsiteFunnel;
  const shown = new Set();
  const pressed = new WeakMap();
  const observers = [];

  const report = (name, props) => {
    try {
      if (typeof mayReport === "function" && !mayReport()) return;
      track(name, props);
    } catch {
      /* the page keeps working */
    }
  };

  const keyOf = (el, kind) =>
    `${kind}|${el.getAttribute("data-shipsite-moment") ?? ""}|${el.getAttribute("data-shipsite-offer") ?? ""}|${el.getAttribute("data-product") ?? ""}`;

  const visible = (el) => {
    if (!el.isConnected) return false;
    const box = el.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) return false;
    const style = w.getComputedStyle(el);
    if (style.visibility === "hidden" || style.display === "none" || Number(style.opacity) === 0) return false;
    return box.bottom > 0 && box.top < (w.innerHeight || 0) && box.right > 0 && box.left < (w.innerWidth || 0);
  };

  const scan = () => {
    const groups = [
      ["[data-shipsite-paywall]", "paywall", "paywall_shown"],
      ["[data-shipsite-price-view]", "price", "price_view"],
    ];
    for (const [selector, kind, name] of groups) {
      for (const el of Array.from(document.querySelectorAll(selector))) {
        if (!visible(el)) continue;
        const key = keyOf(el, kind);
        if (shown.has(key)) continue;
        shown.add(key);
        report(name, marksOf(el, kind));
      }
    }
  };

  const handle = { refresh: scan };
  try {
    if (typeof IntersectionObserver === "function") {
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) scan();
        },
        { threshold: 0.35 },
      );
      observers.push(observer);
      for (const el of Array.from(document.querySelectorAll("[data-shipsite-paywall], [data-shipsite-price-view]"))) {
        observer.observe(el);
      }
    }
  } catch {
    /* the scan below still runs */
  }
  document.addEventListener(
    "click",
    (event) => {
      const target = event.target;
      const control = target?.closest?.("[data-shipsite-cta]");
      if (!control) return;
      const now = Date.now();
      if (now - (pressed.get(control) ?? 0) < 600) return;
      pressed.set(control, now);
      const props = marksOf(control, "cta");
      if (!props.moment) props.moment = "page";
      report("cta_click", props);
    },
    true,
  );
  w.addEventListener("scroll", scan, { passive: true });
  w.addEventListener("resize", scan, { passive: true });
  try {
    new MutationObserver(scan).observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-shipsite-paywall", "data-shipsite-price-view", "hidden", "class"],
    });
  } catch {
    /* no mutation stream: scroll and resize still scan */
  }
  scan();
  w.__shipsiteFunnel = handle;
  return handle;
}
