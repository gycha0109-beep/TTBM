# Continuous local TikFinity review
Base: 4303a2ab. Actual app code on an isolated review copy, not installation/deployment.
- LIVE → TikFinity connection start/stop, explicit reconnect and automatic bounded retry; receive timeout, events and gaps; no automatic sending.
- Official local socket ws://localhost:21213/. Real mode volatile anonymous event type/count/time and room viewers only. No viewer IDs, names, message text, individual gift or raw frame persists. Session records remain separately gated. Dedupe uses bounded in-memory provider message IDs, no payload-content guessing.
- Synthetic test-only environment with distinct port, demo database, explicit synthetic marker and qa:101/qa:102 allowlist. Existing normalized application event DB, gift semantics and fan UI are used only for these synthetic records.
- Special local review modes require explicit startup flags, a dedicated data directory, and in-app confirmation. They can store selected identifiable events in their dedicated local SQLite databases. The repository does not include those databases or event logs.
- Manual refresh fetches state only; no reconnect, duplicate processing, or clearing records; optional automatic refresh on live tab.
- Official documentation: https://tikfinity.zerody.one/tiktok/dapi (local WebSocket, JSON envelope). Provider commercial usage/retention permission, actual field validation including reliable gift streak correlation and third-party retention are still required. The automated tests use synthetic events only.
- Test: node --test tests/*.test.mjs; CHROMIUM_PATH=/path/to/chromium node tests/live-connection-browser.cjs (Playwright required). This test starts a mock localhost WebSocket and temp isolated Node/SQLite workspace, does not contact actual TikFinity.
