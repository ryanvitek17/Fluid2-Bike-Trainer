# Fluid 2 Ride Studio — Setup Guide

Developer: Ryan Vitek

App address: https://ryanvitek17.github.io/Fluid2-Bike-Trainer/

The app works without any of this, as a guest app with data saved on one device. These steps add invite-only rider accounts that sync between phone and computer. The same guide, with a live status check, is in the app under **Settings → Help & data → Setup guide (admin)**.

| File | Where it goes |
|---|---|
| `index.html` | Your GitHub repository (top level). This is the whole app. |
| `supabase_setup.sql` | Pasted into Supabase's SQL Editor once. Don't upload it to GitHub. |
| `fluid2_bridge.py` | Optional. On the laptop (later a Raspberry Pi) that runs the Ride Studio Bridge. Not on GitHub. |
| `relay.js` | Optional. Lets the **website** use the bridge from any device (Step 11). Your GitHub repository, next to `index.html`. |
| `fluid2_relay.py` | Optional. Runs on the bridge laptop and starts the bridge for you (Step 11). Not on GitHub. |
| `relay_setup.sql` | Optional. Relay tables for Supabase, run once (Step 11). Not on GitHub. |
| `add_relay_to_index.py` | Optional. Adds one line to `index.html` so it loads `relay.js`; run once (Step 11). Not on GitHub. |
| `RELAY_SETUP_GUIDE.md` | Optional. Detailed relay steps and troubleshooting. |
| `README.md` / the PDF guide | Optional. Upload `README.md` to GitHub if you want these notes in the repository. |

**Three ways to ride:** (1) *Direct Bluetooth* in Chrome, Edge or the Bluefy app; (2) the *bridge on your Wi-Fi*, opening `http://<bridge IP>:8080/` on each device; (3) the *cloud relay*, using the normal **website** on any device and any network, with the bridge laptop passing data through your Supabase project.

---

## 1. Publish the app on GitHub
1. In the repository **ryanvitek17/Fluid2-Bike-Trainer**, click **Add file → Upload files** and upload `index.html` (and `relay.js` if you use the cloud relay, Step 11).
2. Check that the name is exactly `index.html`, not `index.html.html`.
3. Go to **Settings → Pages**. Set **Deploy from a branch**, then **main** and **/ (root)**, and click **Save**.
4. After 1–2 minutes the app is live at the address above.

## 2. Create a free Supabase project
1. Go to **supabase.com**, sign up, and click **New project**.
2. Name it *fluid2-ride-studio*, choose a database password (save it somewhere), and pick the region nearest you.
3. Wait for the project to finish setting up.

## 3. Create the database
1. Open `supabase_setup.sql`. Near the bottom, replace both copies of `__OWNER_EMAIL__` with **your** email. You'll sign up with this email, and it becomes the admin account.
   *Shortcut:* the in-app setup guide has an email box that fills this in for you, plus **Copy SQL** and **Download SQL** buttons.
2. In Supabase, go to **SQL Editor → New query**, paste the whole script, and click **Run**.
3. You should see *Success. No rows returned*. The script is safe to run again if you ever need to.

## 4. Turn on invite-only sign-up
1. Go to **Authentication → Hooks** and add a **Before User Created** hook.
2. Choose **Postgres**, schema **public**, function **hook_invite_only**, and save or enable it.

This is what blocks anyone who hasn't been invited.

## 5. Allow email links to return to the app
1. Go to **Authentication → URL Configuration**.
2. Set **Site URL** to `https://ryanvitek17.github.io/Fluid2-Bike-Trainer/`.
3. Under **Redirect URLs**, add the same address.

## 6. Connect the app to Supabase
1. In Supabase, click **Connect** at the top of the project, or open **Project Settings → API**. Copy the **Project URL** and the **publishable (anon) key**.
2. In GitHub, open `index.html` and click the ✏️ pencil to edit. Find this line:
   ```js
   const CLOUD = { url: '', key: '' };
   ```
   and fill it in, keeping the plain single quotes:
   ```js
   const CLOUD = { url: 'https://xxxx.supabase.co', key: 'your-publishable-key' };
   ```
3. Click **Commit changes**.

**Never** paste the *service_role* or *secret* key into `index.html`. The publishable key is safe in a public file because the database rules keep each rider's data private.

## 7. Create your owner account
1. Open the app (in **Bluefy** on iPhone, or Chrome/Edge on a computer) and tap **Create an account**. Sign up with the email you put in the SQL.
2. Open the confirmation email on the same device. You'll return to the app signed in, and the setup guide starts.
3. **Settings** should show *admin* next to your email, plus an **Invite riders** card.

## 8. Invite riders
1. Go to **Settings → Invite riders**, enter the rider's email, and tap **Invite**.
2. Tap **Send** to share a ready-made message with the link and instructions.
3. The rider opens the link (in Bluefy on iPhone), taps **Create an account**, confirms their email, and follows the setup guide: name, FTP, tire size, sensor and plan.

## 9. Spotify (optional, already configured)
The Spotify Client ID is already in `index.html`. In the **Spotify Developer Dashboard**:
1. Set the **Redirect URI** to exactly `https://ryanvitek17.github.io/Fluid2-Bike-Trainer/`.
2. Under **User Management**, add the Spotify email of each rider who will connect (5 users maximum, including you).
3. If the Client Secret has ever been shared or shown, click **Rotate client secret**. The app never uses it.

## 10. Ride Studio Bridge (optional: any browser + heart rate)
The bridge is a small program on a laptop (later a Raspberry Pi) that stays connected to the Bluetooth speed and cadence sensors and the ANT+ heart rate. It also serves the full app over your Wi-Fi, so you can ride from **iPhone Safari, a Fire TV, a Google TV or any laptop**. The bridge records the ride itself, so a phone that locks, switches apps or drops Wi-Fi doesn't lose anything.

**First time**
1. Publish the new `index.html` (Step 1). The bridge downloads the app from the website, so it always matches. To test a new version first, put a copy named `index.html` in the same folder as `fluid2_bridge.py`; that copy takes priority.
2. On the laptop: `python -m pip install --upgrade bleak openant pyusb libusb-package`
3. Run `python fluid2_bridge.py`. The first time, Windows asks whether Python can use networks. Allow **Private networks**, or phones and TVs can't reach it.
4. The window shows a **pairing code** and a link like `http://192.168.1.50:8080/?pair=123456`. Open that link on each phone or TV once. The code is saved on that device.
5. The app opens in bridge mode. **Settings → Sensors** shows the bridge, speed, cadence and heart rate with a status dot for each.

**Every ride**
1. Start the bridge. Turn on Broadcast Heart Rate on the watch.
2. Open the app and pedal for a moment until the Speed, Cadence and Heart rate dots on the Ride screen turn green (about 30 seconds).
3. Tap **Start**. Pause or finish from any screen that has the app open. **Finish** saves the ride to History and your account, with heart rate.

**Good to know**
- Use the bridge address (`http://…:8080`), not the `https://` website, on phones and TVs. Browsers don't let a secure website reach a plain-http device on your Wi-Fi. On the computer running the bridge, the website also works with bridge address `localhost:8080` in Chrome or Edge. **To use the website itself from any device, use the cloud relay (Step 11).**
- Each address keeps its own sign-in. Sign in once on the bridge address and your rides, workouts and plan sync as usual.
- Spotify remote controls need the https website, so on the bridge address play music from the Spotify app or paste a link. With the cloud relay (Step 11) you ride on the website, so Spotify works normally.
- Screen sleep: phones and TVs can't use the normal "keep screen on" feature on the bridge address, so the app plays a tiny silent video instead. On iPhone, setting Auto-Lock to Never is the surest option.
- Give the laptop a fixed address in your router (DHCP reservation) so the link doesn't change.
- Rides are also saved on the bridge in the `rides` folder (`.tcx` + `.json`). **Settings → Sensors → Rides saved on the bridge** imports any the app missed.
- If the bridge stops mid-ride, it saves the ride when it next starts (up to the last ~10 seconds).
- `python fluid2_bridge.py --new-code` makes a new pairing code. Simple dashboard: `http://…:8080/dashboard`.

## 11. Cloud relay (optional: use the website from any device)
Browsers block a secure website (`https://…github.io`) from talking to a plain `http://` bridge on your Wi-Fi. The cloud relay gets around this: the bridge laptop passes the live data and the ride commands through your own Supabase project, which is also `https`. You then use the normal website on a phone, Fire TV, Google TV or laptop, on any network, so Spotify, sign-in and updates all work as usual. The bridge still connects the sensors and records every ride. Using the bridge address on your Wi-Fi (Step 10) keeps working too.

```
Sensors + ANT+  ->  laptop: fluid2_bridge.py + fluid2_relay.py  ->  your Supabase project  ->  website on phone / TV
```

**Set up (once)**
1. Copy `relay.js`, `fluid2_relay.py`, `relay_setup.sql`, `add_relay_to_index.py` and `RELAY_SETUP_GUIDE.md` into the bridge folder, next to `fluid2_bridge.py` and `index.html`.
2. In Supabase open **SQL Editor → New query**, paste all of `relay_setup.sql` and click **Run** (*Success. No rows returned*). It adds only `relay_channels`, `relay_messages` and two functions; your other tables are not touched. Safe to run again.
3. In Command Prompt in the bridge folder run `python add_relay_to_index.py`. It adds `<script src="relay.js"></script>` under `<title>` in `index.html` and keeps a backup named `index_before_relay.html`. (Manual option: edit `index.html` on github.com and add that line under `</title>`.)
4. On GitHub upload the updated **`index.html`** and **`relay.js`** to the top level of the repository. Wait a few minutes, then check that `https://ryanvitek17.github.io/Fluid2-Bike-Trainer/relay.js` shows code.
5. Run `python fluid2_relay.py --check`. It should print `PASS - Supabase relay is set up.` It reads your Supabase address and key from the `CLOUD` line in `index.html` and creates `relay_config.json` (your private relay code and agent key; never upload it).

**Every ride**
1. On the bridge laptop run `python fluid2_relay.py` **instead of** `fluid2_bridge.py`. It starts the bridge itself, then prints a link such as `https://ryanvitek17.github.io/Fluid2-Bike-Trainer/?relay=abcdefghjkmnpqrs&pair=123456` and a typed relay code such as `relay-abcd-efgh-jkmn-pqrs`. The relay code stays the same between rides.
2. Pair each device once: open the link, **or** open the website → **Settings → Sensors → Ride Studio Bridge**, enter the relay code as **Bridge address** and the 6-digit code as **Bridge code**, and tap **Connect**. The status reads *Bridge connected … · cloud relay*.
3. Pedal until Speed, Cadence and Heart rate are green (about 30 seconds), then Start. Any screen can Pause or Finish.
4. Finish on any screen, then press Ctrl+C in the relay window (it stops the bridge too and saves any ride in progress).

**Good to know**
- Live numbers run about 1–2 seconds behind (estimated from testing; real timing depends on your internet). The laptop needs internet. If it drops, screens show *Can't reach the bridge* within about 15 seconds, the bridge keeps recording, and the screens fill in every missed second when it returns.
- A screen opened mid-ride, even a 3-hour ride, loads the whole ride so far in a few seconds.
- **Free plan:** Supabase Free includes unlimited API requests and 5 GB of egress a month, and pauses a project after a week of inactivity. Estimated relay use is about 15–25 MB per screen and about 10 MB for the laptop per 3-hour ride, so a 3-hour ride on two screens is roughly 40–60 MB. If the project pauses, open it in the Supabase dashboard and click **Resume project**.
- The relay code is a password: anyone with the link can watch your live numbers. Starting, pausing and finishing also need the 6-digit bridge code. Make a new relay code with `python fluid2_relay.py --new-id`.
- Options: `--no-bridge` (bridge already running), `--new-id`, `--check`, `--simulate` (fake sensors); other options such as `--no-ant` or `--port 8090` are passed to the bridge.
- Raspberry Pi later: copy the same folder and run `python3 fluid2_relay.py`. It needs only built-in Python. Not yet tested on a Pi.
- Tested only in simulation (stand-in bridge and Supabase). **Not yet tested** against your real Supabase project, real sensors, or physical iPhone, Fire TV and Google TV browsers. Do a short test ride first.

---

## Troubleshooting
| Problem | Fix |
|---|---|
| "This email hasn't been invited yet" | Invite the email in Settings → Invite riders, and check the Step 4 hook points to `hook_invite_only`. |
| "Database error saving new user" | The SQL didn't run completely. Run the whole script again. |
| No confirmation email | Check junk mail. Supabase's built-in email only sends a few messages per hour, so wait and try again. |
| Signed in but not admin | In the SQL Editor, run: `update public.profiles set is_admin = true where email = 'you@example.com';` |
| "Cloud accounts aren't switched on" | The `CLOUD` line in `index.html` is still empty or has curly quotes. Redo Step 6. |
| Orange dot on the account button | Offline or sync error. Rides are kept on the device and sync automatically later. |
| Connect sensor does nothing on iPhone | Use the Bluefy app, or the Ride Studio Bridge (Step 10). Safari and Chrome on iPhone can't use Bluetooth sensors. |
| "Can't reach the bridge" | Bridge window open? Same Wi-Fi? Windows Firewall allowing Python on Private networks? Address the same as the one the bridge window shows? |
| "This page can't reach the bridge" | You opened the https website. Open the bridge link (`http://…:8080/?pair=…`) instead. |
| "Wrong bridge code" | Enter the code shown in the bridge window under Settings → Sensors. |
| Dots stay orange | Spin the wheel and pedals to wake the sensors. Close Bluefy or other cycling apps that may be holding them. |
| "The cloud relay isn't set up in Supabase yet" | Run `relay_setup.sql` (Step 11). |
| "The bridge computer hasn't connected to the cloud relay yet" | Start `python fluid2_relay.py` on the laptop and check its window says *Cloud relay online*. |
| "The bridge computer stopped sending" | The relay window was closed, the laptop slept, or its internet dropped. Restart the relay; the ride is still on the bridge. |
| Relay window: `Supabase said 401` | Wrong key. Delete `relay_config.json` and run again (it re-reads `index.html`). |
| Relay code won't connect / no relay hint in Settings | GitHub hasn't updated yet or `relay.js` isn't next to `index.html` in the repository. |
| "This secure (https) page can't reach a bridge on your Wi-Fi" | This device still has the old IP address saved. Enter the relay code as the Bridge address instead. |
