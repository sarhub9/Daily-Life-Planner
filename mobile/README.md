# Daily Life Planner – Mobile (Android & iOS)

Expo (React Native) app with the same orange/peach UI as the web app. It talks to the
Next.js backend in `../web` (Bearer-token auth, same `/api/*` routes).

## Run

1. Start the backend: `cd ../web && npx next dev -H 0.0.0.0`
2. Copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL`:
   - Android emulator: `http://10.0.2.2:3000`
   - iOS simulator: `http://localhost:3000`
   - Real phone (same Wi-Fi): `http://<your-PC-LAN-IP>:3000`, or your deployed URL
3. `npm install` then `npm start`
   - Press `a` (Android) / `i` (iOS, macOS only), or scan the QR with Expo Go.

## Screens

Login / Register / Forgot password, Home (dashboard), Tasks, Calendar, quick-add (+),
Habits, Goals, Notes & Journal, Analytics, Notifications, Settings.
(Super Admin panel is web-only.)

## Build installable apps

`npx eas build -p android` / `npx eas build -p ios` (needs an Expo account).
