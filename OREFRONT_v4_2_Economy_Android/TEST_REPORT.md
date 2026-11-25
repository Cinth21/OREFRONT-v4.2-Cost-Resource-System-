# OREFRONT v4.2 — Test status

## Verified in container

- `CostSystemTest` — all building/unit catalog entries; exact four-currency deductions; duplicate/insufficient purchase rejection; timed construction; training queue; building and unit upgrade rules; LAN encode/decode timers and levels. **PASS**.
- `EnhancedFeatureTest` — completed turret combat, resource serialization, ownership, AI intelligence. **PASS**.
- `StrategySmokeTest` — six slots/3v3, timed purchases, ownership, reconnect, 105 AI simulations. **PASS**.
- `BattleResultsTest` — score and victory synchronization. **PASS**.
- `IsoCameraTest` — tile inverse projections, pan/zoom clamp. **PASS**.
- `SixPlayerLanTest` — host plus five independent TCP clients, queued training and state sync on one computer, reconnect. **PASS (loopback, not six phones)**.
- `node --check` on `web/ui.js`, `web/renderer3d.js`, `web/models3d.js` — **PASS**.
- Android `MainActivity.java` / `SnapshotCodec.java` syntax compilation against temporary stubs — **PASS** (not a true Android SDK build).

## Not yet verified

- GitHub-hosted Android SDK / Gradle APK build with the exact uploaded repository contents.
- Android WebView WebGL runtime and confirmation overlay behavior on real phones.
- 60 FPS or actual device thermals, memory, battery consumption.
- 2–6 real-device Wi-Fi/hotspot LAN gaming and disconnections on different networks.
- Desktop game execution (this is an Android app; the responsive web code relies on an Android Java bridge).

## Known behavior changes

Purchases now create timed orders instead of granting fully completed buildings and units immediately. The original v4.1 prices are unchanged. Upgrades now take time; building levels apply when the timer finishes. New unit upgrades top out at level 3, +25 HP / +4 attack each level. Costs cannot be refunded/canceled after confirming. Classic 2.5D fallback still has the original compact cost-unaware Canvas buttons but shares the new authoritative rules.
