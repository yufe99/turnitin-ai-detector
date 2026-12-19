import type { ReactNode } from "react";

/**
 * Approved copy is written with inline markdown links (`[label](/path/)`).
 * Rendering it as a bare string would print the brackets, so prose that may
 * carry a link goes through this: text runs as text, links as real anchors.
 */
const LINK = /\[([^\]\n]+)\]\(([^)\s]+)\)/g;

export function Prose({ text, className }: { text: string; className?: string }): ReactNode {
  const parts: ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  LINK.lastIndex = 0;
  while ((match = LINK.exec(text)) !== null) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    const href = match[2];
    const external = /^https?:/i.test(href);
    parts.push(
      <a key={`${match.index}-${href}`} href={href} {...(external ? { rel: "noreferrer noopener" } : {})}>
        {match[1]}
      </a>,
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  if (!parts.length) return null;
  return <p className={className}>{parts}</p>;
}

/** True when the copy carries an inline link, so callers know a paragraph is needed. */
export function hasInlineLink(text: string): boolean {
  LINK.lastIndex = 0;
  return LINK.test(text);
}
