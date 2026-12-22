# 9atra Donneur — React Native (Expo)

Standalone mobile app for blood donors connected to the **9atra** dispatch server.

## Features
- **Connected to 9atra Server**: Authenticates via `/api/auth` (`Authorization: Bearer <token>`), polls `/api/notifications`, and responds to appeals via `/api/action`.
- **Push & Local Notifications**: Registers Expo Push Tokens (`POST /api/notifications`) so the server sends high-priority push alerts when a coordinator launches a wave, plus local device notifications when new alerts arrive.
- **Straight-to-the-Point Donor Flow**: 1-tap demo login (`yassine@9atra.demo` / `demo1234`), availability toggle, FR/العربية toggle, and two clear response buttons (`Je peux donner` / `Pas cette fois`).

## Run on your phone

1. Make sure the 9atra Next.js server is running on port `3000`.
2. Install dependencies and start Expo:
   ```bash
   cd donor-app
   npm install
   npx expo start
   ```
3. Scan the QR code with **Expo Go** on Android/iOS.
   - If testing on a physical phone over Wi-Fi, set **URL du serveur 9atra** on the login screen to `http://<YOUR_PC_LOCAL_IP>:3000`.
   - On Android Emulator, it defaults to `http://10.0.2.2:3000`.
