# TTBM local MVP — review notes

Baseline: 2a8c1d81e9cb5bc34a90d2c6dd7c4467d64546c5 (documentation only).

## Start
Windows PC with Node.js 24, no third-party packages or installation required. Double-click start-review.cmd or run:
    node src/server.mjs --demo

Open http://127.0.0.1:49382/ on the same PC. This is a functional local desktop-style review shell, not a packaged Tauri executable. Rust/Cargo was not available on this machine. The domain/SQL and frontend are separated to keep the approved target architecture portable. The server only binds loopback, validates its host, uses a random local session token and same-origin writes, and loads no remote assets. Real TikTok credentials are never requested. Demo and non-demo DB directories are separate. Demo sample profiles and messages are fictional. No automatic DM, follow, gifts, or streaming activity.

## Implemented
* Manual start/end of local session and fixture replay; no implicit start.
* Separate canonical adapter; stable platform user IDs; unresolved unsupported events are not treated as a verified fan.
* SQLite storage with transactions, constraints, indexes; reconnect/gap is explicitly recorded with synthetic control.
* Chat, follow, observed subscription, room snapshot, and finalized gift totals, not cash income. Replayed event IDs deduplicate. Fixture gift streak 1 → 2 → 3 is counted as 3, not 6, and unresolved gift value is excluded.
* Today/session MVP, ranked supporters, fan list/search, favorite, fan notes with add/edit/delete, promises and status, manual separate monetary support, observed activity, saved records.
* End-of-session deterministic tasks: thanks, fan photo, thank-you video, promise review. Multiple reasons are merged per fan/task/session. Sample thresholds 20 and 100 gift units are test settings, not production decisions. Draft edit, clipboard copy, manual completion/skip and linked external file path are provided. No external sending.
* Monthly UTC boundary calculation for Asia/Seoul. Screen design: white, lavender, mint and gold accents, card/timeline style.

## Current source facts (read only, checked 2026-12-31)
- https://tikfinity.zerody.one/tiktok/dapi — official Event API description, on-device desktop program.
- https://tikfinity.zerody.one/ — official feature/pricing comparison and Event API section: same-computer WebSocket ws://localhost:21213/, envelope event + data and chat/gift/share/follow/like/roomUser/subscribe. A free account is offered; Pro has limits/features. No paid tier was purchased.
- https://blog.tikfinity.com/tikfinity-setup/ — official setup article (Sept 4 2026): desktop Event API; basic plan setup free.
- https://tikfinity.zerody.one/streamerbot-integration — official integration placeholder descriptions (user ID, username, nickname, gift ID/count). Placeholder description is not proof of exact runtime payload shape.
- Event mapping currently assumes documented-style fields userId/msgId/comment/giftId/diamondCount/repeatCount/repeatEnd/giftType and an explicit streak correlation ID. Real payload field names, source ID reliability, exact gift value/quantity semantics and streak boundaries remain unverified. No attempt to join a live stream or authenticate was made.
- Explicit commercial redistribution/resale rights for a TTBM product are not established by the free account or Event API description. TikFinity agency-specific terms are not authority for desktop Event API commercialization. Before charging or commercial release, clarify permitted local integration use/data handling and any restrictions with the applicable official terms/provider. No outreach was performed or licensing claimed.

## Checks completed
npm test: five unit/repository acceptance tests (idle, stable ID/duplicates, gift streak and unresolved totals, session close/gap/tasks/manual sent item, local durable restart/month boundaries).
Browser UI verification on actual local server, 1440x900: displayed synthetic 5 participating fans, 148 finalized gift units with MVP 123, four chats; opened fan detail; saved new note; ended session; six tasks; edited a thank-you draft; manually completed one; reload retained 1/6 progress. Screenshots and real browser recording are stored in ignored evidence folder. No network activity outside loopback, external posting, account changes or new costs.

## Not release-ready
The actual TikFinity live connector has not been enabled; fixture replay is real local processing, not live-source validation. Need consented real sanitized fixture set, verified mapper contract, real WebSocket/reconnect acceptance, backup/restore/reset and documented fan deletion, data-gap recovery under crash, avatar cache, templates and tag/filter enhancements, more performance testing, Tauri installer/build/debug/review, commercial terms verification. Existing docs remain source of truth. Do not release or connect a real account until explicitly approved.
