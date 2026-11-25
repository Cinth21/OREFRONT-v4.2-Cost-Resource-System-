# OREFRONT v4.2 — APK build and in-game use

1. Extract `OREFRONT_v4_2_Economy_Android_Source.zip`.
2. Upload all extracted contents, including hidden `.github`, to a GitHub repository. Don't upload only the ZIP file itself.
3. Open **Actions → Build OREFRONT v4.2 Economy + 3D APK**. If it doesn't appear, check that `.github/workflows/build-apk.yml` exists in the repository root.
4. When the workflow is green, go to its **Summary → Artifacts → OREFRONT-v4.2-Economy-Android**, download the artifact ZIP, and extract `OREFRONT-v4.2-Economy-3D.apk`.
5. Install the APK on Android and test in AI mode before publishing it in GitHub Releases.

Gameplay: BUILD shows costs (with current balance) and duration; choose a building, tap a valid tile, then confirm. UNITS shows costs, HP, attack, and ability; confirm to queue training. UPGRADE displays the selected building or unit's next-level price and benefits; confirm to start upgrading. Disabled buttons show a precise reason.

Prices come solely from `GameCosts.java`; AI and LAN use the same authoritative simulation. The original v4.1 prices were retained. This new application ID installs alongside v4.1 rather than overwriting it.

Limitations: actual device/WebGL performance, Android compilation and real six-device LAN testing still need verification. The legacy 2.5D fallback has compact costs and confirmation dialogs; the detailed illustrated cost screens are in the primary 3D WebView.
