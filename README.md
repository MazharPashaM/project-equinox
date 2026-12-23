<div align="center">
  <img src="Screenshots/logo.png" alt="Equinox Logo" width="110" />
  <h1>Project Equinox</h1>
  <p><strong>An anonymous, local-first student wellbeing & study-balance companion for Android.</strong></p>

  <!-- Live Badges (auto-update with every release and download) -->
  <p>
    <a href="https://github.com/MazharPashaM/project-equinox/releases/download/v2.0.0/Equinox.v2.0.0.apk">
      <img src="https://img.shields.io/github/v/release/MazharPashaM/project-equinox?style=for-the-badge&color=6C63FF" alt="Latest Release" />
    </a>
    <a href="[https://github.com/MazharPashaM/project-equinox/releases](https://github.com/MazharPashaM/project-equinox/releases/download/v2.0.0/Equinox.v2.0.0.apk)">
      <img src="https://img.shields.io/github/downloads/MazharPashaM/project-equinox/total?style=for-the-badge&color=2EA043" alt="Total Downloads" />
    </a>
    <img src="https://img.shields.io/badge/Platform-Android-3DDC84?style=for-the-badge&logo=android&logoColor=white" alt="Android" />
  </p>

  <!-- Primary Download Button -->
  <p>
    <a href="[https://github.com/MazharPashaM/project-equinox/releases/latest/download/equinox.apk](https://github.com/MazharPashaM/project-equinox/releases/download/v2.0.0/Equinox.v2.0.0.apk)">
      <img src="https://img.shields.io/badge/Download_Latest_APK-181717?style=for-the-badge&logo=android&logoColor=3DDC84" height="42" alt="Download Latest APK" />
    </a>
  </p>
</div>

---

## 📖 App Walkthrough & What's New in v2.0 (Screenwise)

### 1. Home Screen
<table>
  <tr>
    <td width="35%" align="center">
      <img src="Screenshots/01-home.png" width="240" alt="Home Screen" />
    </td>
    <td valign="top">
      <strong>Your daily wellbeing hub at a glance.</strong>
      <br /><br />
      <ul>
        <li><strong>Animated Ambient Gradient & Balanced Themes:</strong> Smooth moving gradient backdrop with refined Dark & Light themes and balanced amber accents.</li>
        <li><strong>Cascading Entrance & Count-Up Stats:</strong> Staggered card entrances with animated numbers for today's mood check-in, Calm Space sessions, and streak.</li>
        <li><strong>Floating Tab Bar & Morphing <code>+</code> Button:</strong> Smoothly animates between tabs and morphs into an <code>×</code> quick-action menu.</li>
        <li><strong>Interactive Spotlight Guides & In-App Updater:</strong> Guided first-time / What's New tours plus automatic GitHub APK update pop-ups on launch.</li>
      </ul>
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
      <ul>
        <li><strong>Expressive Mood Slider:</strong> Smooth 5-level mood scale with live animated face expressions.</li>
        <li><strong>Emotion & Stress-Cause Tags:</strong> Tag feelings and triggers (exams, deadlines, sleep, workload) to spot patterns over time.</li>
        <li><strong>Reflection & Private Photo Attachment:</strong> Add an optional reflection note or photo stored privately inside app storage.</li>
        <li><strong>AES-256-GCM Local Encryption:</strong> Every entry, note, and nickname is encrypted with a hardware-backed key via <code>expo-secure-store</code>.</li>
      </ul>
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
      <strong>Explore your wellbeing patterns in real time.</strong>
      <br /><br />
      <ul>
        <li><strong>Animated Line Chart:</strong> Left-to-right line reveal with point-scale animation, defaulting to your latest entries.</li>
        <li><strong>Real-Time Pinch-to-Zoom & Pan:</strong> Pinch to compress or zoom into any period with point-aligned X-axis date/time labels and <code>7d</code> / <code>30d</code> views.</li>
        <li><strong>Mood Distribution & Top Stress Triggers:</strong> Donut chart and ranked trigger breakdown for quick insights.</li>
        <li><strong>Long-Press Day Deletion:</strong> Long-press any day's entry card to dim the background, highlight the card, and delete or cancel from the top bar.</li>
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
      <ul>
        <li><strong>Breathing + Mindful Focus Modes:</strong> Switch seamlessly with smooth morphing transitions and zero abrupt re-renders.</li>
        <li><strong>Calming Soundscapes & Chimes:</strong> Toggle inhale/exhale chimes and ambient audio (Forest, Ocean, Rain, Focus Pad).</li>
        <li><strong>Continuous Focus Animation & Gentle Exit:</strong> Fluid Mindful Focus visuals, custom duration selector, and a slow, calm transition when ending early.</li>
      </ul>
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
      <ul>
        <li><strong>Curated Mindfulness Quotes:</strong> Swipe through uplifting quotes paired with serene photography and a glass daily counter.</li>
        <li><strong>Glass Share Button (Top Left):</strong> Share an auto-cropped <strong>Quote Card image</strong> (complete with the Equinox logo & <em>"Shared from Equinox"</em> footer) or <strong>Unicode-bold text</strong> directly to WhatsApp or any messenger.</li>
      </ul>
    </td>
  </tr>
</table>

### 6. Profile, Smart Reminders, Privacy & Send Feedback
<table>
  <tr>
    <td width="35%" align="center">
      <img src="Screenshots/06-feedback.png" width="240" alt="Profile & Send Feedback Screen" />
    </td>
    <td valign="top">
      <strong>Full control over reminders, privacy, support, and feedback.</strong>
      <br /><br />
      <ul>
        <li><strong>Simplified Send Feedback:</strong> Quick star rating, category, screen tag, and details saved encrypted locally (with optional webhook delivery).</li>
        <li><strong>Smart Daily Reminders:</strong> Custom time picker in <strong>15-minute steps</strong> (automatically disabled/greyed when reminders are off) plus 4 daily nudges (<code>6 AM</code>, <code>1 PM</code>, <code>7 PM</code>, <code>10 PM</code>).</li>
        <li><strong>Dedicated Privacy & Emergency Support Screens:</strong> Standalone animated screens with WhatsApp/call trusted contacts, opt-in consent toggles, and one-tap <strong>Delete My Data</strong>.</li>
      </ul>
    </td>
  </tr>
</table>

### 7. Dedicated Emergency Support
<table>
  <tr>
    <td width="35%" align="center">
      <img src="Screenshots/07-emergency-support.png" width="240" alt="Emergency Support Screen" />
    </td>
    <td valign="top">
      <strong>Quick, calm help when you need someone to reach out to.</strong>
      <br /><br />
      <ul>
        <li><strong>Standalone Animated Screen:</strong> Smooth per-component entrance and exit animations instead of a cramped pop-up.</li>
        <li><strong>WhatsApp & Direct Call Support:</strong> Reach out to trusted contacts or campus/helpline resources in one tap.</li>
      </ul>
    </td>
  </tr>
</table>

### 8. Privacy & Data Controls
<table>
  <tr>
    <td width="35%" align="center">
      <img src="Screenshots/08-privacy.png" width="240" alt="Privacy and Data Screen" />
    </td>
    <td valign="top">
      <strong>Your personal space stays personal.</strong>
      <br /><br />
      <ul>
        <li><strong>AES-256-GCM Local Encryption:</strong> Nickname, mood records, notes, photos, and feedback are encrypted on-device using <code>expo-secure-store</code>.</li>
        <li><strong>Granular Opt-In Controls & Full Erase:</strong> Toggle optional telemetry or AI summaries independently, or wipe all local data anytime with <strong>Delete My Data</strong>.</li>
      </ul>
    </td>
  </tr>
</table>

### 9. Refined Light Mode
<table>
  <tr>
    <td width="35%" align="center">
      <img src="Screenshots/09-light-mode.png" width="240" alt="Refined Light Mode Screen" />
    </td>
    <td valign="top">
      <strong>Balanced, airy light theme crafted to match dark mode.</strong>
      <br /><br />
      <ul>
        <li><strong>Adaptive Ambient Gradient & Shadows:</strong> Soft daylight surfaces, tuned card elevation, and balanced amber/electric-blue accents.</li>
        <li><strong>Instant Theme Toggle:</strong> Switch seamlessly between Dark and Light modes from the Home or Profile screen.</li>
      </ul>
    </td>
  </tr>
</table>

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
* Open an issue in [Issues](https://github.com/MazharPashaM/project-equinox/issues).
* Or submit feedback directly inside the app via **Profile → Send Feedback**.

---

<p align="center">
  Made with ❤️ by Mazhar Pasha M
</p>
