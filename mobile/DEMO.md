# Gym LKO offline Android demo

Install the signed **Gym LKO Demo** APK. It has its own application ID, `in.gymlko.gymlko_app.demo`. No laptop, network, server setup, password or real transaction is required. Only use fictional people and phone numbers. All four roles on this device intentionally share one local demo register. Other phones will have independent copies. The role picker is for presentations and provides no authentication.

## A three-minute pitch

1. **Owner** — Show the active, expiring, overdue and visit counts. Open Kabir’s ₹500 balance. Settle the bill and show that the pass end date stays unchanged. The day’s collections update below the list.
2. **Reception** — Use QR scan and accept camera access. Download the [sample scan cards](../output/android/Scan-cards.html) and open them on another screen or print them. Scan Aditi twice to show duplicate handling. Try Zoya’s expired pass. A search by name or manual code works without the camera.
3. **Member** — Tap the switch-account icon in the top right. Choose Member, then Zoya. Confirm a demo renewal. Show the unlocked QR and new receipt. Return to Reception on this same phone and check Zoya in.
4. **Owner** — In More, open WhatsApp follow-ups. Add a reminder to Aditi’s demo inbox or create a gym offer for opted-in members. Open Aditi’s pass and expand the inbox. No WhatsApp contact or money transfer happens.
5. **Trainer** — Choose Aditi. Log a session and share a sample diet plan. Reopen Aditi’s member view to see the updated balance of training sessions and the plan.
6. **Reset demo** — Return to the role picker. Reset only when ready to discard the presentation changes. It recreates samples relative to today in India.

Sample QR identifiers are static for repeatable scanning. The local register decides whether to admit the member at scan time. Attendance counts one visit per member per India-local day. The inbox calculates reminders when opened. This build does not schedule background sends or process real payments. It is separate from the connected web service.

## Build and verify

Use Flutter 3.47.9 with JDK 17, Android SDK 36 and NDK 28.2.13676358. Run from the mobile directory.

~~~powershell
flutter pub get
flutter analyze
flutter test --concurrency=1
flutter build apk --release --dart-define=PITCH_DEMO=true
~~~

The build reads the local signing file `android/pitch.jks` (alias `pitch`) and the `pitchPassword` value in ignored `android/key.properties`. Keep these private and backed up to sign future updates. With no local key configured the development signing fallback is used. The APK is written to `build/app/outputs/flutter-apk/app-release.apk`. Without the demo flag, the existing connected app uses the Next.js API. Never use the demo for live customer data.
