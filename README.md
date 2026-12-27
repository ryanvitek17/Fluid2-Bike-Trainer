# Fluid 2 Ride Studio — Setup Guide

Developer: Ryan Vitek

App address: https://ryanvitek17.github.io/Fluid2-Bike-Trainer/

The app works without any of this, as a guest app with data saved on one device. These steps add invite-only rider accounts that sync between phone and computer. The same guide, with a live status check, is in the app under **Settings → Help & data → Setup guide (admin)**.

| File | Where it goes |
|---|---|
| `index.html` | Your GitHub repository (top level). This is the whole app. |
| `supabase_setup.sql` | Pasted into Supabase's SQL Editor once. Don't upload it to GitHub. |
| `fluid2_bridge.py` | Optional. On the laptop (later a Raspberry Pi) that runs the Ride Studio Bridge. Not on GitHub. |
| `SETUP.md` | Optional. Upload it to GitHub as `README.md` if you want these notes in the repository. |

---

## 1. Publish the app on GitHub
1. In the repository **ryanvitek17/Fluid2-Bike-Trainer**, click **Add file → Upload files** and upload `index.html`.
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
- Use the bridge address (`http://…:8080`), not the `https://` website, on phones and TVs. Browsers don't let a secure website reach a plain-http device on your Wi-Fi. On the computer running the bridge, the website also works with bridge address `localhost:8080` in Chrome or Edge.
- Each address keeps its own sign-in. Sign in once on the bridge address and your rides, workouts and plan sync as usual.
- Spotify remote controls need the https website, so on the bridge address play music from the Spotify app or paste a link.
- Screen sleep: phones and TVs can't use the normal "keep screen on" feature on the bridge address, so the app plays a tiny silent video instead. On iPhone, setting Auto-Lock to Never is the surest option.
- Give the laptop a fixed address in your router (DHCP reservation) so the link doesn't change.
- Rides are also saved on the bridge in the `rides` folder (`.tcx` + `.json`). **Settings → Sensors → Rides saved on the bridge** imports any the app missed.
- If the bridge stops mid-ride, it saves the ride when it next starts (up to the last ~10 seconds).
- `python fluid2_bridge.py --new-code` makes a new pairing code. Simple dashboard: `http://…:8080/dashboard`.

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
