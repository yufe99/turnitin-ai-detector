"use client";

// The site's shared chrome: one quiet header bar (brand, nav, account, phone
// menu) and one footer whose columns come from config.footerGroups, so every
// page the site publishes is reachable from it.
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import type { Route, SiteConfig } from "../../lib/site-config";
import { uiStringsFor } from "../../lib/ui-strings";

type ChromeProps = { route?: Route; config: SiteConfig; currentPath?: string };

/** The detector's read glyph: a short vertical bar with three ticks. It is
 * the brand mark the design drew. */
function Mark() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <path d="M5.5 3.5v13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M10.5 6.5h4M10.5 10h4M10.5 13.5h2.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function isCurrent(path: string | undefined, href: string) {
  if (!path) return undefined;
  const normalize = (value: string) => value.replace(/\/+$/, "") || "/";
  return normalize(path) === normalize(href) ? ("page" as const) : undefined;
}

/** The brand mark as a picture: the site's own logo when the config sets one,
 * the drawn glyph otherwise. */
function BrandMark({ config }: { config: SiteConfig }) {
  if (config.brandLogo) {
    return <img className="brand-logo" src={config.brandLogo} alt="" width={24} height={24} />;
  }
  return (
    <span className="site-brand-mark" aria-hidden="true">
      <Mark />
    </span>
  );
}

export function SiteHeader({ route, config, currentPath }: ChromeProps) {
  const t = uiStringsFor(config.language);
  const pathname = usePathname();
  const current = currentPath ?? pathname ?? route?.path;
  const nav = config.nav ?? [];
  const groups = config.footerGroups ?? [];
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="site-header">
      <a className="ss-skip" href="#main">
        {t.skipToTool}
      </a>
      <div className="site-header-inner">
        <a className="site-brand" href="/">
          <BrandMark config={config} />
          <span className="site-brand-name">{config.brandName}</span>
        </a>
        <nav className="site-nav" aria-label="Main">
          {nav.map((item) => (
            <a key={item.href} className="site-nav-link" href={item.href} aria-current={isCurrent(current, item.href)}>
              {item.label}
            </a>
          ))}
        </nav>
        <div className="site-actions">
          <button
            type="button"
            className="site-menu-btn"
            aria-expanded={open ? "true" : "false"}
            aria-controls="site-menu"
            onClick={() => setOpen((value) => !value)}
          >
            <span className="site-menu-glyph" aria-hidden="true">
              <span />
              <span />
            </span>
            {t.headerMenu}
          </button>
        </div>
      </div>
      <div id="site-menu" className="site-menu" hidden={!open}>
        <nav aria-label="Main">
          <ul>
            {nav.map((item) => (
              <li key={item.href}>
                <a href={item.href} aria-current={isCurrent(current, item.href)} onClick={() => setOpen(false)}>
                  {item.label}
                </a>
              </li>
            ))}
            {groups.flatMap((group) =>
              group.links
                .filter((link) => !nav.some((item) => item.href === link.href))
                .map((link) => (
                <li key={group.title + link.href}>
                  <a href={link.href} aria-current={isCurrent(current, link.href)} onClick={() => setOpen(false)}>
                    {link.label}
                  </a>
                </li>
              )),
            )}
          </ul>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter({ route, config, currentPath }: ChromeProps) {
  const pathname = usePathname();
  const current = currentPath ?? pathname ?? route?.path;
  const groups = config.footerGroups ?? [];
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="site-footer-brand">
          <a className="site-brand" href="/">
            <BrandMark config={config} />
            <span className="site-brand-name">{config.brandName}</span>
          </a>
          <p className="site-footer-tag">A draft checker that shows its working.</p>
        </div>
        {groups.map((group) => (
          <nav className="site-footer-col" key={group.title} aria-label={group.title}>
            <h2 className="site-footer-title">{group.title}</h2>
            <ul>
              {group.links.map((link) => (
                <li key={link.href + link.label}>
                  <a href={link.href} aria-current={isCurrent(current, link.href)}>
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="site-footer-small">
        {config.footerNote ? <p>{config.footerNote}</p> : null}
        <p>
          © {year} {config.brandName}
        </p>
      </div>
    </footer>
  );
}
