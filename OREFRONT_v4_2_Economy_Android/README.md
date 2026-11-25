# OREFRONT v4.2 — Cinematic 3D + Cost / Resource Information System

An upgrade of OREFRONT v4.1 for **native Android (Java) + an offline Three.js WebView**. The game keeps its AI strategy, resource production, LAN room protocol, 3D battlefield, touch controls, minimap, and HUD. v4.2 adds a unified economy catalog, timed orders, purchase confirmations, and upgrade information.

## What changed

1. `app/src/main/java/com/student/orefront/GameCosts.java` — **single source of truth** for costs, descriptions, construction/training durations, unit health/damage, and upgrade price schedules. The Gold/Oil/Iron/Energy prices for all preexisting buildings and troops are the original v4.1 values, **not the example prices in the request**.
2. `GameCore.java` — uses GameCosts for spending; adds timed construction, training queues, and upgrades of existing buildings and units. Costs are deducted once on approved orders. Buildings don't generate income, train units, or shoot until construction finishes. Unit upgrades add +25 HP / +4 damage on completion, maximum level 3.
3. `LanRoom.java` — same host-authoritative transport, plus `UPGRADE_UNIT|id`. GameCore snapshots now serialize construction timers, training queues, and upgrade progress to every LAN client.
4. `SnapshotCodec.java` — sends the exact Java cost catalog to the WebView. There are **no duplicate price constants in JavaScript**.
5. `MainActivity.java` — requires a confirmation UI before BUILD/TRAIN/UPGRADE; server/game core validates resource affordability again, to prevent races and unauthorized purchases.
6. `web/ui.js`, `web/index.html`, `web/style.css` — mobile-friendly resource-rich shop cards, icons, balance vs cost, prerequisites, construction time, attack, HP and unit abilities, disabled unaffordable buttons, confirm/cancel overlay, queue progress bars and upgrade benefits.
7. `web/renderer3d.js` — buildings visibly rise from the terrain according to **actual construction progress**, with scaffolding until completion.
8. `LegacyActivity.java` — classic 2.5D fallback now shows compact costs, disables unaffordable BUILD/UNITS buttons, and asks for native confirmation before charging.
9. `tests/CostSystemTest.java` — automated economic integrity and LAN serialization tests. Existing Java test suite updated to respect training and construction times.
10. `.github/workflows/build-apk.yml` — tests Java and bundles offline WebGL code, then builds `OREFRONT-v4.2-Economy-3D.apk`.

## Economy catalog (exact values)

All values are **Gold / Iron / Oil / Energy**; Energy means an upfront power/resource **expenditure**, not a recurring consumption or power cap.

### Buildings

| Building | Gold | Iron | Oil | Energy | Construction |
|---|---:|---:|---:|---:|---:|
| Mine | 100 | 70 | 20 | 15 | 10s |
| Refinery | 110 | 90 | 0 | 10 | 12s |
| Generator | 90 | 70 | 30 | 0 | 10s |
| Barracks | 130 | 110 | 35 | 30 | 15s |
| Factory | 170 | 180 | 100 | 55 | 20s |
| Airfield | 220 | 170 | 145 | 95 | 24s |
| Turret | 165 | 125 | 45 | 55 | 14s |

### Units / hero

| Unit | Gold | Iron | Oil | Energy | Training | Base HP | Base damage | Unlock |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| Soldier | 65 | 35 | 10 | 10 | 6s | 52 | 10 | Completed Barracks |
| Tank | 120 | 120 | 80 | 20 | 12s | 100 | 16 | Completed Factory |
| Aircraft | 135 | 70 | 105 | 90 | 15s | 65 | 13 | Completed Airfield |
| Hero | 180 | 90 | 50 | 100 | 20s | 135 | 20 | One per player |

### Upgrades

| Type | From → To | Gold | Iron | Oil | Energy | Duration | Benefit |
|---|---|---:|---:|---:|---:|---:|---|
| Building | 1 → 2 | 90 | 80 | 25 | 35 | 16s | +70 HP; higher resource income/turret damage where relevant |
| Building | 2 → 3 | 180 | 160 | 50 | 70 | 22s | +70 HP; higher income/turret damage where relevant |
| Unit/Hero | 1 → 2 | 70 | 65 | 20 | 25 | 13s | +25 HP, +4 damage |
| Unit/Hero | 2 → 3 | 140 | 130 | 40 | 50 | 18s | +25 HP, +4 damage |

**Important:** Your example *Barracks = 300 Gold + 100 Iron* was an illustration. The existing game's Barracks = **130 Gold + 110 Iron + 35 Oil + 30 Energy** and is preserved to avoid unintentionally rebalancing gameplay. To change price balance later, edit only `GameCosts.java`.

## User purchase flow

**Build:** BUILD → read price/balance/seconds → choose item → tap a buildable map tile → confirm/cancel modal → host/AI engine validates and spends → building appears with progress. **Units:** UNITS → check cost, HP, damage, ability and prerequisite → confirm → timed training → unit appears. **Upgrade:** tap your own building or unit → UPGRADE → read level, price, duration and benefit → confirm → timed upgrade.

All costs are visible before purchase. Unaffordable or prerequisite-locked items are disabled and list the missing resource or prerequisite. A race condition is still safely rejected by the authoritative Java engine after confirmation.

## Build the APK without Android Studio

1. Extract and upload the entire folder to a new GitHub repository (keep `.github/workflows/build-apk.yml`). The workflow searches for `settings.gradle` under the top three directory levels.
2. **Actions → Build OREFRONT v4.2 Economy + 3D APK** → open a green run → Summary → Artifacts → **OREFRONT-v4.2-Economy-Android**.
3. Download/extract the artifact ZIP and locate `OREFRONT-v4.2-Economy-3D.apk`.
4. Install and test on Android before attaching the APK to a GitHub Release for Messenger sharing.

The new `applicationId` is `com.student.orefront.v42economy` to avoid signature conflicts with older GitHub debug APKs. It can install side by side with v4.1. Offline game progress isn't migrated.

## Model replacement

3D models are defined by `web/models3d.js`: `createBuilding`, `createUnit`, and `createHQ`. You can replace those factories with bundled local glTF/glb assets and leave the economy/AI/LAN logic alone. See `MODEL_GUIDE.md`.

## Known limitations

- Actual Android WebView rendering, GitHub APK compilation, device FPS, physical 2–6-phone LAN, and automated browser interaction were **not tested in this container**. Five Java tests plus the new cost-system test, syntax checks, and Android stub compilation can run locally; use GitHub Actions and real Android devices for final verification.
- The *classic 2.5D fallback* still uses a compact Canvas button layout. It now displays condensed price/time labels and native confirmation dialogs, and it shares the exact same rules. The full illustrated shop cards, abilities, prerequisite explanations, and live balance comparisons remain exclusive to the primary 3D WebView.
- Browsers on a desktop can display the responsive HTML structure, but gameplay commands need the Android Java bridge. This ZIP is an Android project, not a separate desktop RTS application.
- Training queues do not yet have cancellation/refund controls. Destroyed bases cannot recover queued costs.
- Energy is spent immediately as a resource. Continuous grid power/energy upkeep was not part of the original game's rules.
