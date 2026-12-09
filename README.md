# DOMINANT 100 — THE ROAD TO DOMINATING DOMESTIC CRICKET

An offline-first, Android-optimized Progressive Web App (PWA) cricket career progression RPG built with zero paid dependencies, pure HTML/CSS/ES-Module JavaScript, and LocalStorage persistence.

## Features
- **Exact 100% Career System:** 100 major quests across 6 weighted pillars (Batting 20, Fast Bowling 25, Fielding 15, Fitness 20, Cricket IQ 10, Mentality 10). Each mastered quest adds exactly `1%` and `+100 XP`.
- **Combined Milestones & Benchmarks:** Supports multi-requirement quests (e.g., Cover Drive shadow reps + ball contacts; Pull & Hook) and Fitness baseline-vs-improved benchmarks.
- **Anti-Spam RPG Engine:** 8 career ranks (`Rookie` to `DOMINANT`), level curve, daily missions, streak tracking, achievements, orange particle mastery celebration, and daily XP caps to prevent tap-farming.
- **100% Offline & Private:** Zero servers, zero logins. Automatic LocalStorage saving, JSON backup export/import, and double-confirmed reset.
- **Athlete Safety Built-In:** Cumulative lifetime milestone warnings (never daily targets), fast-bowling workload/pain alerts, and honest checklist disclaimer.

---

## Exact Termux Setup & GitHub Deployment (Android — No PC Needed)

### 1. Install Required Packages in Termux
```bash
pkg update && pkg upgrade -y
pkg install git unzip python -y
termux-setup-storage
```

### 2. Unzip the Project
Assuming you downloaded `dominant-100-pwa.zip` into your Android `Downloads` folder:
```bash
mkdir -p ~/projects
cp ~/storage/downloads/dominant-100-pwa.zip ~/projects/
cd ~/projects
unzip dominant-100-pwa.zip
cd dominant-100
```

### 3. Verify & Preview Locally on Your Phone
```bash
python3 tests/verify.py
python3 -m http.server 8080
```
Open Chrome on your Samsung Galaxy A36 5G and visit `http://localhost:8080`. Press `Ctrl + C` in Termux to stop the local server.

### 4. Create a GitHub Repository & Push from Termux
1. On GitHub (in your phone browser), create a new **public** repository named `dominant-100` (do not initialize with README).
2. Generate a GitHub Personal Access Token (Settings -> Developer settings -> Personal access tokens -> Tokens (classic) -> select `repo` and `workflow` scopes).
3. Run these commands in Termux (replace `YOUR_GITHUB_USERNAME` with your real username):

```bash
git init
git branch -M main
git config user.name "YOUR_GITHUB_USERNAME"
git config user.email "your-email@example.com"
git add .
git commit -m "Initial release: DOMINANT 100 Cricket Career RPG PWA"
git remote add origin https://github.com/YOUR_GITHUB_USERNAME/dominant-100.git
git push -u origin main
```
*(When prompted for your password, paste your GitHub Personal Access Token.)*

---

## Deploy to GitHub Pages (100% Free)
1. Open your repository on GitHub -> **Settings** -> **Pages**.
2. Under **Build and deployment** -> **Source**, select **GitHub Actions**.
3. The included `.github/workflows/deploy-pages.yml` workflow will automatically validate all 100 quests and deploy your app to:
   `https://YOUR_GITHUB_USERNAME.github.io/dominant-100/`

---

## Install as an App on Your Samsung Galaxy A36 5G (PWA)
1. Open `https://YOUR_GITHUB_USERNAME.github.io/dominant-100/` in **Google Chrome**.
2. Tap the **three-dot menu (⋮)** in the top-right corner.
3. Tap **Add to Home screen** -> **Install**.
4. **DOMINANT 100** will appear on your home screen with its custom icon, launch full-screen without browser bars, and work 100% offline.

---

## Optional: Build a Real Android `.apk` via GitHub Actions (Free, No PC)
GitHub Pages hosts the PWA (it does **not** generate an APK). However, this repo includes `.github/workflows/build-android-apk.yml`, which uses **Capacitor + Gradle** on GitHub's free Linux runners to wrap the PWA into an installable Android `.apk`:
1. Go to your GitHub repo -> **Actions** tab.
2. Click **Build Android APK (Capacitor)** -> **Run workflow**.
3. Wait ~3–4 minutes for the build to finish.
4. Download the `dominant-100-debug-apk` artifact ZIP, extract `app-debug.apk`, and install it on your Android phone.
