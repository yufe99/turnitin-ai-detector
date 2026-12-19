import type { ReactNode } from "react";
import { Prose } from "./Prose";

// Renders a page's approved sections in the order content/<key>.json lists
// them. The owner reorders sections from the Studio without touching code, so
// nothing here places a section by id: the array decides. Two ids carry a
// behaviour because the copy uses them that way — the "faq" heading owns the
// page's FAQ list and "back-to-the-tool" closes the page with one action back
// to the tool.
export type SectionLike = {
  id: string;
  title: string;
  body?: string | null;
  items?: unknown[];
  steps?: unknown[];
  table?: unknown;
  image?: unknown;
};

export type FaqLike = { question: string; answer: string };

type ReadItem = { title?: string; body?: string };

function readItem(item: unknown): ReadItem {
  if (typeof item === "string") return { body: item };
  if (item && typeof item === "object") {
    const record = item as Record<string, unknown>;
    const pick = (...keys: string[]) => {
      for (const key of keys) {
        const value = record[key];
        if (typeof value === "string" && value.trim()) return value;
      }
      return undefined;
    };
    return { title: pick("title", "label", "step"), body: pick("body", "text", "description", "detail") };
  }
  return {};
}

export function readTable(table: unknown): { caption?: string; columns: string[]; rows: string[][] } | null {
  if (!table || typeof table !== "object") return null;
  const record = table as Record<string, unknown>;
  const caption = typeof record.caption === "string" && record.caption.trim() ? record.caption : undefined;
  const rawColumns = Array.isArray(record.columns) ? record.columns : [];
  const columns = rawColumns.map((column) => {
    if (typeof column === "string") return column;
    if (column && typeof column === "object") {
      const value = (column as Record<string, unknown>).label ?? (column as Record<string, unknown>).title;
      return typeof value === "string" ? value : "";
    }
    return "";
  });
  const rawRows = Array.isArray(record.rows) ? record.rows : [];
  const rows = rawRows.map((row) => {
    const cells = Array.isArray(row)
      ? row
      : row && typeof row === "object" && Array.isArray((row as Record<string, unknown>).cells)
        ? ((row as Record<string, unknown>).cells as unknown[])
        : [];
    return cells.map((cell) => (typeof cell === "string" ? cell : cell == null ? "" : String(cell)));
  });
  if (!columns.length && !rows.length) return null;
  return { caption, columns, rows };
}

export function Blocks({ items }: { items: unknown[] }) {
  return (
    <ul className="sec-items">
      {items.map((item, index) => {
        const { title, body } = readItem(item);
        return (
          <li key={index}>
            {title ? <h3>{title}</h3> : null}
            {body ? <Prose text={body} /> : null}
          </li>
        );
      })}
    </ul>
  );
}

export function FaqList({ items }: { items: FaqLike[] }) {
  return (
    <div className="faq">
      {items.map((item) => (
        // Answers stay folded: an open answer makes the FAQ the longest block
        // on the page, and the answer is one click (and one screen) away while
        // its text stays in the HTML.
        <details className="faq-item" key={item.question}>
          <summary>
            <span>{item.question}</span>
            <span className="faq-toggle" aria-hidden="true" />
          </summary>
          <Prose text={item.answer} />
        </details>
      ))}
    </div>
  );
}

export function ClosingBlock({ title, line, href, label }: { title: string; line?: string; href: string; label: string }) {
  return (
    <section className="closing" id="back-to-the-tool" aria-labelledby="back-to-the-tool-h">
      <h2 id="back-to-the-tool-h">{title}</h2>
      {line ? <p>{line}</p> : null}
      <a className="ss-primary closing-go" href={href}>
        {label}
      </a>
    </section>
  );
}

export function PageBody({
  sections,
  faq,
  closing,
  after,
}: {
  sections: SectionLike[];
  faq?: FaqLike[];
  closing?: { href: string; label: string };
  after?: ReactNode;
}) {
  return (
    <div className="page-flow">
      {sections.map((section) => {
        if (section.id === "back-to-the-tool") {
          return (
            <ClosingBlock
              key={section.id}
              title={section.title}
              line={section.body ?? undefined}
              href={closing?.href ?? "#draft-checker"}
              label={closing?.label ?? "Check my draft"}
            />
          );
        }
        const table = readTable(section.table);
        const items = Array.isArray(section.items) ? section.items : [];
        const steps = Array.isArray(section.steps) ? section.steps : [];
        return (
          <section className="sec" id={section.id} key={section.id} aria-labelledby={`${section.id}-h`} data-reading>
            <h2 id={`${section.id}-h`}>{section.title}</h2>
            {section.body ? <Prose className="sec-body" text={section.body} /> : null}
            {items.length ? <Blocks items={items} /> : null}
            {steps.length ? (
              <ol className="sec-steps">
                {steps.map((step, index) => {
                  const { title, body } = readItem(step);
                  return (
                    <li key={index}>
                      {title ? <h3>{title}</h3> : null}
                      {body ? <Prose text={body} /> : null}
                    </li>
                  );
                })}
              </ol>
            ) : null}
            {table ? (
              <div className="ss-scroll">
                <table>
                  {table.caption ? <caption>{table.caption}</caption> : null}
                  {table.columns.length ? (
                    <thead>
                      <tr>
                        {table.columns.map((column, index) => (
                          <th key={index} scope="col">
                            {column}
                          </th>
                        ))}
                      </tr>
                    </thead>
                  ) : null}
                  <tbody>
                    {table.rows.map((row, rowIndex) => (
                      <tr key={rowIndex}>
                        {row.map((cell, cellIndex) => (
                          <td key={cellIndex}>{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
            {section.id === "faq" && faq && faq.length ? <FaqList items={faq} /> : null}
          </section>
        );
      })}
      {after}
    </div>
  );
}
