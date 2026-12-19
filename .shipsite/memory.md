# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
_(none yet)_

## Open issues
- 2026-12-19 · The owner's Cloudflare account (yufe99) is at its D1 database limit (10 on Workers Free, none of them this site's), so the site's own database for shipsite_events cannot be created; POST /api/_site/events accepts events  — why: `npx wrangler d1 create turnitin-ai-detector-events` answers "You have reached the maximum number of D1 databases for your account"; `npx wrangler d1 list --json` shows exactly 10 databases, all belonging to other sites, so borrowing or deleting one is not all (from run_270ab0f3-2d7)

## Lessons
- 2026-12-19 · 本工作区 check_design 的 changes 参数在本环境一律被拒（"changes is not a JSON object of top-level contract fields"），改字段要整稿提交；render_draft 与 browse 依赖站长的 Cloudflare 浏览器额度，当日用尽时返回 owner_browser_unavailable:daily_allowance_spent，首页首屏就画不出来。 — why: 设计阶段三次 changes、三次 render_draft 全部失败，白耗轮次；下次要么一开始就整稿提交，要么先确认浏览器额度再用渲染。 (from run_426b28b3-0df-design)
