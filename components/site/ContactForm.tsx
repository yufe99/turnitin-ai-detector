"use client";

import { useState } from "react";
import type { UiStrings } from "../../lib/ui-strings";

type Status = { state: "idle" | "sending" | "sent" | "error"; message: string };

// The contact form: it posts to this site's own Worker, which keeps the
// message and the address to reply to, and the status line says whether the
// message was stored.
export function ContactForm({ t }: { t: UiStrings }) {
  const [status, setStatus] = useState<Status>({ state: "idle", message: "" });

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();
    if (!email || !message) {
      setStatus({ state: "error", message: t.contactNeedsBoth });
      return;
    }
    setStatus({ state: "sending", message: t.contactSending });
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(data.get("name") ?? "").trim(),
          email,
          topic: String(data.get("topic") ?? ""),
          message,
        }),
      });
      const body = (await response.json().catch(() => ({}))) as { stored?: boolean; error?: string };
      if (response.ok && body.stored !== false) {
        setStatus({ state: "sent", message: t.contactSent });
        form.reset();
      } else {
        setStatus({ state: "error", message: t.contactFailed });
      }
    } catch {
      setStatus({ state: "error", message: t.contactFailed });
    }
  }

  return (
    <form className="contact-form" data-shipsite-contact onSubmit={onSubmit} noValidate>
      <div className="form-row">
        <label htmlFor="contact-name">{t.contactName}</label>
        <input id="contact-name" name="name" type="text" autoComplete="name" maxLength={120} />
      </div>
      <div className="form-row">
        <label htmlFor="contact-email">{t.contactEmail}</label>
        <input id="contact-email" name="email" type="email" autoComplete="email" required maxLength={200} />
      </div>
      <div className="form-row">
        <label htmlFor="contact-topic">{t.contactTopic}</label>
        <select id="contact-topic" name="topic" defaultValue="reading">
          <option value="reading">{t.contactTopicReading}</option>
          <option value="billing">{t.contactTopicBilling}</option>
          <option value="privacy">{t.contactTopicPrivacy}</option>
          <option value="other">{t.contactTopicOther}</option>
        </select>
      </div>
      <div className="form-row">
        <label htmlFor="contact-message">{t.contactMessage}</label>
        <textarea id="contact-message" name="message" required maxLength={4000} />
      </div>
      <button className="ss-primary" type="submit" aria-busy={status.state === "sending" ? "true" : undefined}>
        {status.state === "sending" ? t.contactSending : t.contactSubmit}
      </button>
      <p className="form-note">{t.contactPrivacy}</p>
      <p
        className="form-status"
        data-shipsite-status
        role="status"
        aria-live="polite"
        data-state={status.state === "error" ? "error" : undefined}
      >
        {status.message}
      </p>
    </form>
  );
}
