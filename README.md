# VAJRAX Smart Door

**An IoT smart-lock system: open a real door from your phone, and give guests time-limited access that expires on its own.**

A React Native app talks to Supabase Edge Functions. An ESP8266 board at the door polls for commands and fires a relay to release the lock. Every login and unlock is logged with a server timestamp.

![VAJRAX app screens](docs/app-screens.png)

---

## Features

| | |
|---|---|
| **Admin control** | Admin login, one-tap remote unlock, full activity log |
| **Live door status** | Real ONLINE / OFFLINE from the board's heartbeat ("seen 3s ago"), and every unlock is tracked until the door confirms it: *sent → received → UNLOCKED ✓*, or *no reply* if the board never answers |
| **Temporary access** | Issue guest credentials with a start and expiry time (quick presets +1h / +4h / +24h / +7d), then disable or revoke them at any time |
| **Guest dashboard** | Guests log in with an Access ID and passcode, see a live countdown, and are logged out automatically when their window ends |
| **Share credentials** | Copy or send new guest details straight to WhatsApp |
| **Activity log** | Timeline of door opens, logins and access changes, with filters (failed, door, logins, access) and pull-to-refresh |
| **Hardware** | ESP8266 (NodeMCU) polls for open commands, drives the door relay and acknowledges each command back to the server |
| **Feel** | Underground "command center" UI, haptic feedback on unlock, home-screen widget plugin |

## How it works

```
 Phone app (Expo / React Native)
      │  supabase.functions.invoke(...)
      ▼
 Supabase Edge Functions ──── service-role key, server-side only
      │   admin-login · temporary-login · temporary-access-manage
      │   request-door-open
      ▼
 Postgres (RLS on, no public access)
      admins · temporary_users · temporary_sessions · admin_sessions
      doors · door_commands · activity_logs
      ▲
      │  door_poll RPC (every ~700 ms)   door-ack (after the relay fires)
      │
 ESP8266 door controller ──► relay ──► lock
```

1. A user taps **OPEN DOOR**. The app calls `request-door-open` with its session token.
2. The function checks the session on the server, then writes a pending row to `door_commands`.
3. The door board picks it up through `door_poll` (a Postgres function over REST, so constant polling doesn't use Edge Function quota), pulses the relay, and confirms through `door-ack`.
4. Meanwhile the app follows the command with `door_status` and shows **UNLOCKED ✓** only once the board has confirmed it.

## Security

- **No direct database access from the app.** Every table has Row Level Security on with no public policies, so the public key can't read or write any table, and the session tables have public grants removed as well. Only Edge Functions using the service-role key can read or write.
- **Hashed passcodes.** Guest passcodes are stored as bcrypt hashes, and verification runs in Postgres with a constant-time path for unknown users.
- **Server-side sessions.** Sessions are random tokens stored hashed with an expiry. Revoked or expired access is rejected on the server, not just hidden in the app.
- **Locked-down functions.** The guest-access database functions (`create_temporary_user`, `verify_temporary_login`, `verify_temporary_session`) have a fixed `search_path` and can only be executed by the service role.
- **Secrets stay out of git.** `.env`, `secrets.h` and `wifi_secrets.h` are ignored.

## Tech stack

- **App:** Expo (SDK 57), React Native, Expo Router, TypeScript, expo-secure-store, expo-haptics
- **Backend:** Supabase: Postgres, Edge Functions (Deno), Row Level Security
- **Hardware:** ESP8266 NodeMCU (Arduino), relay module, ESP-NOW link to a second "table" node with a physical button

## Repository layout

```
mobile/              Expo app (screens in src/app, theme in src/theme)
supabase/functions/  Edge Functions: admin-login, temporary-login, temporary-access-manage,
                     request-door-open, door-poll, door-ack
firmware/door/       ESP8266 door controller (relay + Supabase polling)
firmware/table1/     ESP8266 table node (button over ESP-NOW)
```

## Running the app

```bash
cd mobile
npm install
```

Create `mobile/.env`:

```
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key>
```

Then either:

- **Expo Go:** `npx expo start` and scan the QR code. Expo Go must match the project's SDK (57).
- **Installable APK:** `npx eas-cli@latest build -p android --profile preview`, with the same two variables set in the EAS `preview` environment.

The app is built for phones. The web build can show the UI, but login needs the device's secure storage.

## Flashing the door controller

1. Open `firmware/door/door.ino` in the Arduino IDE with the ESP8266 board package and `ArduinoJson` installed.
2. Create `firmware/door/secrets.h` (device ID and key) and `firmware/door/wifi_secrets.h` (Wi-Fi name and password). Both files are git-ignored.
3. Select **NodeMCU 1.0 (ESP-12E)**, then upload.

## Author

**Sanskriti Jain**: [GitHub](https://github.com/sanskritijain0206-code) · [LinkedIn](https://linkedin.com/in/sanskriti-jain0206)
