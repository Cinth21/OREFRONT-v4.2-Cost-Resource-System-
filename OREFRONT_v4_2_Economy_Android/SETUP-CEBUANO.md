# OREFRONT v4.2 — Cebuano Setup

Bro, v4.2 ni nga naa nay **klaro nga costs, confirmation ug progress bar** sa BUILD, UNITS ug UPGRADE. Ang game dili na instant maghimo og building o soldier: naay real timer nga gi-control sa host (LAN) o offline AI engine.

## Giunsa pag-build og Android APK

1. I-download ug i-extract ang `OREFRONT_v4_2_Economy_Android_Source.zip`.
2. Himo og bag-ong GitHub repository, pananglitan `OREFRONT-v4.2`. I-upload ang entire extracted folder. Dapat apil ang `.github/workflows/build-apk.yml`, `app`, `web`, `tests`, ug `package.json`.
3. Adto sa **Actions → Build OREFRONT v4.2 Economy + 3D APK**. Kung wala makita, i-check ang `.github/workflows/build-apk.yml` ug i-create lang kung wala pa.
4. Kung green check, open ang build → **Summary → Artifacts → OREFRONT-v4.2-Economy-Android**.
5. Extract ZIP. Pangitaa ang `OREFRONT-v4.2-Economy-3D.apk` ug install sa Android.
6. I-test usa ang AI Mode, BUILD, UNITS, UPGRADE, ug LAN sa duha ka phones. Pag na-confirm na, upload ang APK sa GitHub Release para ma-share sa Messenger.

## Pagduwa gamit ang bagong costs

**BUILD**: makita ang Gold, Iron, Oil, Power, ug construction time. Tap item, tap free tile, makita ang **Confirm Construction?**. **CONFIRM** to spend and start; **CANCEL** to cancel without spending.

**UNITS**: makita ang price, training seconds, damage, HP, abilities ug required building. If kulang ka og materials, disabled ang button ug makita unsa ang kulang.

**UPGRADE**: tap own building or soldier/tank/aircraft/hero, then UPGRADE. Makita current/next level, cost, benefit ug timer.

Ang AI, offline ug LAN game nagsunod sa same cost file: `GameCosts.java`. Dili bag-ong presyo ang sample nga '300 Gold Barracks'; gi-preserve ang original OREFRONT prices.

**Note:** Ang Android APK wala na-compile diri. Kinahanglan pa mo-pass ang GitHub Actions ug real Android test. Dili pa confirmed ang six physical phone multiplayer ug 60 FPS. Ang classic 2.5D fallback naa nay gamay nga price labels ug confirmation, pero dili pa parehas ka-detalye sa main 3D cost cards.
