<div align="center">
  <img src="Screenshots/logo.png" alt="Equinox Logo" width="110" />
  <h1>Project Equinox</h1>
  <p><strong>An anonymous student wellbeing & study-balance companion for Android.</strong></p>

  <p>
    <a href="https://github.com/MazharPashaM/project-equinox/releases/latest">
      <img src="https://img.shields.io/github/v/release/MazharPashaM/project-equinox?style=for-the-badge&color=6C63FF" alt="Latest Release" />
    </a>
    <a href="https://github.com/MazharPashaM/project-equinox/releases">
      <img src="https://img.shields.io/github/downloads/MazharPashaM/project-equinox/total?style=for-the-badge&color=2EA043" alt="Total Downloads" />
    </a>
    <img src="https://img.shields.io/badge/Platform-Android-3DDC84?style=for-the-badge&logo=android&logoColor=white" alt="Android" />
  </p>

  <p>
    <a href="https://github.com/MazharPashaM/project-equinox/releases/latest/download/equinox.apk">
      <img src="https://img.shields.io/badge/Download_Latest_APK-181717?style=for-the-badge&logo=android&logoColor=3DDC84" height="42" alt="Download Latest APK" />
    </a>
  </p>
</div>

---

## ✨ What's New in v2.0

* **Calm Space (Breathing & Mindful Focus):** Guided breathing with inhale/exhale soundscapes, continuous Mindful Focus mode, and smooth morphing transitions.
* **Interactive Trend Graph:** Smooth left-to-right line animation, real-time pinch-to-zoom & pan, point-aligned X-axis labels, `7d`/`30d` views, and long-press day deletion with a dimmed backdrop.
* **Share Quote Cards:** Tap the glass Share button on any quote to share an auto-cropped Quote Card image (with the Equinox logo) or Unicode-bold text directly to WhatsApp and other messengers.
* **Smart Daily Reminders:** Custom reminder time picker (15-minute steps, disabled when reminders are off) plus 4 daily wellness nudges (`6 AM`, `1 PM`, `7 PM`, `10 PM`).
* **Dedicated Emergency Support & Privacy Screens:** Smoothly animated standalone screens with WhatsApp/call support, local **AES-256-GCM** encryption (`expo-secure-store` master key) for mood records, notes, and feedback, and one-tap **Delete My Data**.
* **Interactive Spotlight Guides:** Guided walkthroughs for first-time users and new v2 features.
* **Refined Dark & Light Themes:** Animated ambient gradient background, balanced amber accents, cascading entrance animations, and simplified **Send Feedback**.
* **In-App Auto-Updater:** Automatically checks GitHub Releases on launch, downloads the `.apk` inside the app with a live progress bar, and launches the Android installer without leaving Equinox.

---

## 📥 How to Install (Android)

1. Tap **Download Latest APK** above (or visit the [Releases](https://github.com/MazharPashaM/project-equinox/releases/latest) page).
2. Open the downloaded `.apk` on your Android device. If prompted, enable **Allow from this source** for your browser (or for Equinox when updating from v2.0+).
3. Tap **Install**.

> **Note:** Because Equinox is distributed directly via GitHub rather than the Google Play Store, Android may show a standard Play Protect notice. Tap *More details → Install anyway* to continue.

---

## 🛠️ Development & Building

```bash
# Install dependencies
npm install

# Start Metro bundler
npm start

# Typecheck, lint, and run unit tests
npm run typecheck
npm run lint
npm test

# Build standalone Android APK via EAS
npx eas build -p android --profile production
```

---

## 🔒 Privacy & Security

* **Local-First & Encrypted:** Nickname, check-in records, notes, and saved feedback are encrypted locally using AES-256-GCM with keys stored in Android Keystore via `expo-secure-store`.
* **Optional Consent:** Telemetry and AI summary requests are opt-in and can be toggled or wiped anytime from **Profile → Privacy & Data** or **Delete My Data**.

---

## 💬 Feedback

Found a bug or have a feature idea?
* Open an issue in [Issues](https://github.com/MazharPashaM/project-equinox/issues).
* Or use **Profile → Send Feedback** directly inside the app.

---

<p align="center">
  Made with ❤️ by Mazhar Pasha M
</p>
