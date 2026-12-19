<div align="center">
  <img src="Screenshots/logo.png" alt="Equinox Logo" width="110" />
  <h1>Project Equinox</h1>
  <p><strong>An anonymous, local-first student wellbeing & study-balance companion for Android.</strong></p>

  <!-- Live Badges (auto-update with every release and download) -->
  <p>
    <a href="https://github.com/MazharPashaM/project-equinox/releases/latest">
      <img src="https://img.shields.io/github/v/release/MazharPashaM/project-equinox?style=for-the-badge&color=6C63FF" alt="Latest Release" />
    </a>
    <a href="https://github.com/MazharPashaM/project-equinox/releases">
      <img src="https://img.shields.io/github/downloads/MazharPashaM/project-equinox/total?style=for-the-badge&color=2EA043" alt="Total Downloads" />
    </a>
    <img src="https://img.shields.io/badge/Platform-Android-3DDC84?style=for-the-badge&logo=android&logoColor=white" alt="Android" />
  </p>

  <!-- Primary Download Button -->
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
* **Share Quote Cards:** Tap the glass Share button on any quote to share an auto-cropped Quote Card image (with the Equinox logo) or Unicode-bold text to WhatsApp and other messengers.
* **Smart Daily Reminders:** Custom reminder time picker (15-minute steps, disabled when reminders are off) plus 4 daily wellness nudges (`6 AM`, `1 PM`, `7 PM`, `10 PM`).
* **Dedicated Emergency Support & Privacy Screens:** Smoothly animated standalone screens with WhatsApp/call support, local **AES-256-GCM** encryption (`expo-secure-store` master key), and one-tap **Delete My Data**.
* **Interactive Spotlight Guides:** Guided walkthroughs for first-time users and new v2 features.
* **Refined Dark & Light Themes:** Animated ambient gradient background, balanced amber accents, cascading entrance animations, and simplified **Send Feedback**.
* **In-App Auto-Updater:** Automatically checks GitHub Releases on launch, downloads the `.apk` inside the app with a live progress bar, and launches the Android installer without leaving Equinox.

---

## 📖 App Walkthrough & How to Use

### 1. Home Screen
<table>
  <tr>
    <td width="35%" align="center">
      <img src="Screenshots/01-home.png" width="240" alt="Home Screen" />
    </td>
    <td valign="top">
      <strong>Your daily wellbeing hub at a glance.</strong>
      <br /><br />
      <ol>
        <li>Start immediately—no account or sign-up required.</li>
        <li>Track your <strong>Daily Progress</strong> (mood check-ins, Calm Space sessions, and current streak) against the animated ambient gradient backdrop.</li>
        <li>Tap the <strong>sun/moon icon</strong> (top right) to switch between refined Dark and Light themes, or jump directly into <strong>Insights</strong>, <strong>Calm Space</strong>, <strong>Quotes</strong>, or a new <strong>Check-In</strong> (<code>+</code>).</li>
      </ol>
    </td>
  </tr>
</table>

### 2. 4-Step Mood Check-in
<table>
  <tr>
    <td width="35%" align="center">
      <img src="Screenshots/02-mood-checkin.png" width="240" alt="Mood Check-in Screen" />
    </td>
    <td valign="top">
      <strong>Log how you feel in seconds—fully encrypted on your device.</strong>
      <br /><br />
      <ol>
        <li>Slide to pick your current mood state with live animated feedback.</li>
        <li>Tag emotion feelings and <strong>stress causes</strong> (exams, deadlines, sleep, workload) to uncover what affects you most.</li>
        <li>Add an optional reflection note or photo, then save locally with AES-256-GCM encryption.</li>
      </ol>
      <em>Tip: Checking in around the same time each evening builds the clearest weekly trend line.</em>
    </td>
  </tr>
</table>

### 3. Interactive Mood & Stress Trends
<table>
  <tr>
    <td width="35%" align="center">
      <img src="Screenshots/03-trends.png" width="240" alt="Trends Screen" />
    </td>
    <td valign="top">
      <strong>Explore your patterns with real-time pinch & zoom.</strong>
      <br /><br />
      Switch to the <strong>Trend</strong> tab to inspect your history:
      <ul>
        <li><strong>Interactive Mood Chart:</strong> Smooth animated line chart with real-time pinch-to-zoom, pan, point-aligned X-axis labels, and <code>7d</code> / <code>30d</code> views.</li>
        <li><strong>Top Stress Triggers & Distribution:</strong> Visual breakdown of your most frequent mood levels and stress tags.</li>
        <li><strong>Manage Records:</strong> Long-press any day entry to highlight and delete that day's records cleanly.</li>
      </ul>
    </td>
  </tr>
</table>

### 4. Calm Space (Breathing & Mindful Focus)
<table>
  <tr>
    <td width="35%" align="center">
      <img src="Screenshots/04-breathing.png" width="240" alt="Calm Space Screen" />
    </td>
    <td valign="top">
      <strong>Reset between heavy study sessions.</strong>
      <br /><br />
      <ol>
        <li>Choose between <strong>Breathing</strong> (with optional inhale/exhale chimes) and <strong>Mindful Focus</strong> (continuous calming ambient visuals and soundscapes).</li>
        <li>Pick your session duration and start a distraction-free, full-screen session.</li>
        <li>End early anytime with a smooth, gentle transition back.</li>
      </ol>
    </td>
  </tr>
</table>

### 5. Quotes & Quote Card Sharing
<table>
  <tr>
    <td width="35%" align="center">
      <img src="Screenshots/05-quotes.png" width="240" alt="Quotes Viewer Screen" />
    </td>
    <td valign="top">
      <strong>Daily perspective—ready to share in one tap.</strong>
      <br /><br />
      <ol>
        <li>Swipe through curated mindfulness quotes paired with serene photography.</li>
        <li>Tap the <strong>glass Share button</strong> (top left) to share either a cleanly cropped <strong>Quote Card image</strong> (with the Equinox logo) or <strong>Unicode-bold text</strong> to WhatsApp or any messenger.</li>
      </ol>
    </td>
  </tr>
</table>

<details>
  <summary><strong>📂 View More Screens (Profile, Reminders & Send Feedback)</strong></summary>
  <br />
  <p align="center">
    <img src="Screenshots/06-feedback.png" width="220" alt="Profile & Send Feedback Screen" />
  </p>
</details>

---

## 📥 How to Install (Android)

1. Tap **Download Latest APK** above (or visit the [Releases](https://github.com/MazharPashaM/project-equinox/releases/latest) page).
2. Open the downloaded `.apk` on your Android device. If prompted, enable **Allow from this source** for your browser (or for Equinox when updating from v2.0+).
3. Tap **Install**.

> **Note:** Because Equinox is distributed directly via GitHub rather than the Google Play Store, Android may show a standard Play Protect notice. Tap *More details → Install anyway* to continue.

---

## 🔒 Privacy & Security

* **Local-First & Encrypted:** Nickname, check-in records, notes, saved photos, and local feedback are encrypted on your device using **AES-256-GCM** with keys stored in Android Keystore via `expo-secure-store`.
* **Optional Consent:** Telemetry and AI summary requests are opt-in and can be toggled or erased anytime from **Profile → Privacy & Data** or **Delete My Data**.

---

## 🛠️ Built With & Development

* **React Native & Expo (SDK 58)** — Cross-platform UI, Reanimated transitions, and native audio/haptics
* **EAS (Expo Application Services)** — Standalone Android APK builds

```bash
npm install
npm start
npm run typecheck && npm run lint && npm test
npx eas build -p android --profile production
```

---

## 💬 Feedback & Bug Reports

Found a bug or have a feature suggestion?
* Open an issue in the [Issues](https://github.com/MazharPashaM/project-equinox/issues) tab.
* Or submit feedback directly inside the app via **Profile → Send Feedback**.

---

<p align="center">
  Made with ❤️ by Mazhar Pasha M
</p>
