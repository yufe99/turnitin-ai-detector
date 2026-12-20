"use client";

// The draft checker: paste or drop a draft, read it paragraph by paragraph.
//
// Everything a visitor does with it happens in this one card — choose the
// input, wait, see the reading, read the signals, change the draft and read
// it again. The engine (lib/ai-reading) runs in this tab: nothing about the
// free reading leaves the device.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { countWords, readDraft, type DraftReading, type ParagraphReading } from "../../lib/ai-reading";
import { formatMessage, formatNumber, type UiStrings } from "../../lib/ui-strings";

const MIN_WORDS = 25;
const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MAX_CHARS = 60000;

type ToolState = "ready" | "working" | "result" | "error";

function band(score: number, t: UiStrings): string {
  if (score < 34) return t.resultBandLow;
  if (score < 67) return t.resultBandMixed;
  return t.resultBandHigh;
}

function shortText(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > 240 ? `${clean.slice(0, 239).trimEnd()}…` : clean;
}

function ParagraphRow({ paragraph, t, language }: { paragraph: ParagraphReading; t: UiStrings; language: string }) {
  return (
    <li className="rt-para" data-score={paragraph.score}>
      <div className="rt-para-head">
        <span className="rt-para-no">{formatMessage(t.resultParagraph, { n: paragraph.index })}</span>
        <span className="rt-para-score">
          {formatNumber(paragraph.score, language)}
          <span className="rt-para-of"> {t.resultOfHundred}</span>
        </span>
        <span className="rt-para-band">{band(paragraph.score, t)}</span>
      </div>
      <div className="rt-para-track" aria-hidden="true">
        <span className="rt-para-fill" style={{ width: `${Math.max(2, Math.min(100, paragraph.score))}%` }} />
      </div>
      <p className="rt-para-quote">“{shortText(paragraph.text)}”</p>
      <div className="rt-para-signals">
        <h4 className="rt-signals-title">{t.resultSignals}</h4>
        <ul>
          {paragraph.signals.slice(0, 3).map((signal) => (
            <li key={signal.name}>
              <strong>{signal.name}</strong>
              <span>{signal.detail}</span>
            </li>
          ))}
          {paragraph.signals.length === 0 ? <li>{t.resultEmptySignal}</li> : null}
        </ul>
      </div>
      <p className="rt-para-rev">
        <span className="rt-rev-label">{t.resultRevision}</span>
        {paragraph.revision}
      </p>
    </li>
  );
}

export function DraftReadingTool({
  t,
  language,
  sampleDraft,
}: {
  t: UiStrings;
  language: string;
  sampleDraft: string;
}) {
  const [draft, setDraft] = useState("");
  const [state, setState] = useState<ToolState>("ready");
  const [reading, setReading] = useState<DraftReading | null>(null);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const timer = useRef<number | null>(null);
  const dragDepth = useRef(0);

  const words = useMemo(() => countWords(draft), [draft]);
  const ready = words >= MIN_WORDS;

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  useEffect(() => {
    if (state !== "result") return;
    const node = resultRef.current;
    if (!node) return;
    const box = node.getBoundingClientRect();
    if (box.top < 0 || box.bottom > window.innerHeight) {
      node.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [state]);

  const run = useCallback(() => {
    if (state === "working") return;
    if (!ready) {
      setError(t.toolErrorShort);
      setState("error");
      field.current?.focus();
      return;
    }
    setError("");
    setState("working");
    timer.current = window.setTimeout(() => {
      try {
        setReading(readDraft(draft));
        setState("result");
      } catch {
        setError(t.toolErrorUnreadable);
        setState("error");
      }
    }, 340);
  }, [draft, ready, state, t]);

  const takeFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      if (file.size > MAX_FILE_BYTES) {
        setError(formatMessage(t.toolErrorTooBig, { limit: "2 MB" }));
        setState("error");
        return;
      }
      try {
        const text = (await file.text()).slice(0, MAX_CHARS);
        if (!text.trim()) {
          setError(t.toolErrorEmpty);
          setState("error");
          return;
        }
        setFileName(file.name);
        setDraft(text);
        setReading(null);
        setError("");
        setState("ready");
        field.current?.focus();
      } catch {
        setError(t.toolErrorUnreadable);
        setState("error");
      }
    },
    [t],
  );

  const clear = useCallback(() => {
    setDraft("");
    setReading(null);
    setError("");
    setFileName("");
    setState("ready");
    field.current?.focus();
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      dragDepth.current = 0;
      setDragging(false);
      void takeFile(event.dataTransfer.files?.[0]);
    },
    [takeFile],
  );

  const primaryLabel = state === "working" ? t.toolWorking : ready ? t.toolStart : t.toolStartEmpty;

  return (
    <div
      className="rt"
      id="draft-checker-tool"
      data-capability="draft-reading"
      data-operation="read"
      data-state={state}
      data-error={state === "error" ? (ready ? "reading_failed" : "draft_too_short") : undefined}
    >
      <div className="rt-head">
        <div className="rt-head-text">
          <h2 className="rt-title">{t.toolTitle}</h2>
        </div>
      </div>

      <div
        className={`rt-body${dragging ? " is-dragging" : ""}`}
        onDragEnter={(event) => {
          event.preventDefault();
          dragDepth.current += 1;
          setDragging(true);
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={() => {
          dragDepth.current = Math.max(0, dragDepth.current - 1);
          if (dragDepth.current === 0) setDragging(false);
        }}
        onDrop={onDrop}
      >
        <label className="rt-label" htmlFor="rt-draft">
          {t.toolFieldLabel}
        </label>
        <textarea
          id="rt-draft"
          ref={field}
          className="rt-textarea"
          data-tool-input="draft"
          value={draft}
          placeholder={t.toolPlaceholder}
          aria-label={t.toolAriaDraft}
          aria-describedby="rt-hint"
          spellCheck={false}
          onChange={(event) => {
            setDraft(event.target.value);
            setError("");
            if (state === "error") setState("ready");
          }}
        />
        {dragging ? <p className="rt-drop-note">{t.toolFileDrop}</p> : null}
        <div className="rt-meta">
          <span className="rt-words">
            {formatMessage(t.toolWordCount, { count: formatNumber(words, language) })}
            {fileName ? <span className="rt-file-name"> · {fileName}</span> : null}
          </span>
        </div>
      </div>

      {error ? (
        <p className="rt-error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="rt-run">
        <p className="rt-run-note" id="rt-hint">
          {t.toolRunNote}
        </p>
        <button
          type="button"
          className={`ss-primary rt-go${ready && state !== "working" ? "" : " is-not-ready"}`}
          data-tool-run
          data-jtbd-action
          aria-disabled={words === 0 || state === "working" ? "true" : undefined}
          aria-busy={state === "working" ? "true" : undefined}
          onClick={run}
        >
          {primaryLabel}
        </button>
      </div>

      {/* The demo draft, the file picker and Clear are the tool's secondary
          controls: they wait behind one disclosure so the first screen asks
          only for the draft and the start. */}
      <details className="rt-more">
        <summary>{t.toolMore}</summary>
        <div className="rt-more-body">
          {sampleDraft ? (
            <button
              type="button"
              className="rt-sample"
              data-tool-sample
              data-shipsite-example
              onClick={() => {
                setDraft(sampleDraft);
                setError("");
                setState("ready");
                field.current?.focus();
              }}
            >
              {t.toolSample}
            </button>
          ) : null}
          <label className="rt-file">
            <input
              type="file"
              className="rt-file-input"
              accept=".txt,.md,.markdown,text/plain,text/markdown"
              aria-label={t.toolAriaFile}
              onChange={(event) => {
                void takeFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            {t.toolChooseFile}
          </label>
          <button type="button" className="rt-clear" onClick={clear} data-tool-clear>
            {t.toolClear}
          </button>
          {sampleDraft ? (
            <p className="rt-sample-credit" data-shipsite-example-credit>
              {t.toolSampleCredit}
            </p>
          ) : null}
        </div>
      </details>

      {state === "working" ? (
        <p className="rt-progress" role="status">
          <span className="rt-progress-dot" aria-hidden="true" />
          {t.toolWorkingNote}
        </p>
      ) : null}

      <p className="rt-privacy">{t.toolPrivacy}</p>

      {state === "result" && reading ? (
        <div className="rt-result" ref={resultRef} data-tool-output="draft-reading" aria-live="polite">
          <div className="rt-verdict">
            <p className="rt-verdict-num" data-score={reading.score}>
              {formatNumber(reading.score, language)}
              <span> {t.resultOfHundred}</span>
            </p>
            <div className="rt-verdict-text">
              <p className="rt-verdict-label">{t.resultWholeDraft}</p>
              <p className="rt-verdict-band">{band(reading.score, t)}</p>
              <p className="rt-verdict-words">
                {formatMessage(reading.paragraphs.length === 1 ? t.resultWordsOne : t.resultWords, {
                  words: formatNumber(reading.words, language),
                  paragraphs: formatNumber(reading.paragraphs.length, language),
                })}
              </p>
            </div>
          </div>
          <ol className="rt-paras">
            {reading.paragraphs.map((paragraph) => (
              <ParagraphRow key={paragraph.index} paragraph={paragraph} t={t} language={language} />
            ))}
          </ol>
        </div>
      ) : null}
    </div>
  );
}
