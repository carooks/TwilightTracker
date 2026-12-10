# Wireless Turn Controllers

Physical buttons around the table start and end turns in the tracker. Each
controller is an ESP32 (or ESP8266) with one or two buttons, one per player.

**Tap** a button to start your turn, tap again to end it. **Hold** it (0.8 s) to
pass. Presses from anyone other than the active player are ignored.

## How it works

```
ESP32 controller ──HTTPS POST──▶ Supabase Realtime ──broadcast──▶ the tracker in the browser
```

There is no server of our own. Each controller sends one HTTPS request per
press to the same Supabase project the site already uses:

```
POST https://<project-ref>.supabase.co/realtime/v1/api/broadcast
apikey: <anon or publishable key>
Content-Type: application/json

{"messages":[{
  "topic": "ti4-controllers:<table code>",
  "event": "button",
  "private": false,
  "payload": {"controllerId":"controller-1","playerSlot":0,"action":"ADVANCE_TURN","seq":123}
}]}
```

The browser with **Hardware Controllers → Enabled** subscribes to
`ti4-controllers:<table code>`, looks up which player is bound to that
controller and button, and runs the action. The game state then syncs to every
other device the usual way.

- `action`: `ADVANCE_TURN` (default), `PASS`, `START_TURN` or `END_TURN`.
- `seq`: optional counter; the site drops a repeat of the same seq, so a retried
  request never counts twice. Without it, repeats within 0.4 s are dropped.
- The payload is the same body the old Railway `/api/button` endpoint took.

This replaced the Railway bridge (`server/`), which has been removed. Its REST
endpoints live on as a Supabase function; see CONTROLLER_REST_API.md.

## Setup

### 1. Get the table code

Open the tracker, go to **Hardware Controllers**, and click **Enabled**. The
panel shows a **Table code** like `table-k3m9qx2a`. It is generated once per
browser and saved there; click **Change** to type your own (letters, digits and
dashes). Every controller at the table is flashed with this code.

The anon key is public, so the table code is what stops strangers from pressing
your buttons. Keep the generated one unless you have a reason not to.

### 2. Flash each controller

1. Install the [Arduino IDE](https://www.arduino.cc/en/software) and the board
   package for your chip (Boards Manager → *esp32* by Espressif, or *esp8266*).
2. Open `hardware/esp32-controller/esp32-controller.ino`.
3. Copy `config.example.h` to `config.h` in the same folder and fill in:
   - `WIFI_SSID` / `WIFI_PASSWORD`
   - `SUPABASE_URL` / `SUPABASE_KEY`: the same values as the site's
     `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` (Supabase → Project
     Settings → API). Never use the service_role or `sb_secret_` key.
   - `TABLE_CODE`: from step 1
   - `CONTROLLER_ID`: unique per board, e.g. `controller-1`, `controller-2`
   - `BUTTON_PIN_LIST`: the GPIOs your buttons are on, slot 0 first
4. Upload. Open the Serial Monitor at 115200 baud to watch it connect; each
   press prints `slot 0 ADVANCE_TURN -> HTTP 202`.

**Wiring:** each button goes between its GPIO and GND (the internal pull-up is
used). The on-board LED blinks twice when the board is ready, lights while a
press is being sent, and flashes three times if a send failed.

If your existing firmware already posts the old `/api/button` body, you can keep
it: change its URL to the broadcast endpoint above, add the `apikey` header, and
wrap the body in `{"messages":[{"topic":…,"event":"button","payload":<old body>}]}`.

### 3. Bind controllers to players

In the Hardware Controllers panel, click **➕ Add Controller**, enter the same
`CONTROLLER_ID`, and pick the player for each button. Bindings are saved in this
browser. Use **Test 0 / Test 1** to send a press through Supabase without
touching the hardware, and watch **Last press** to see what the site received.

Only one device at the table should have controllers enabled; every enabled
device acts on each press.

## Apps that use the old REST API

The old Railway endpoints (`POST /api/button`, the `/api/rooms/...` actions and
the rest) are back as the Supabase function `ti4-api`, so an app written for
them only needs a new base URL plus the table code. See
[CONTROLLER_REST_API.md](CONTROLLER_REST_API.md).

## Optional: Raspberry Pi relay

Only needed if a controller can't reach the internet itself, or you want to
keep firmware that posts to a computer on your network. The Pi accepts the old
`POST http://<pi-ip>:3001/api/button` request and forwards it to Supabase.
Python 3 standard library only.

```bash
sudo mkdir -p /opt/twilight-relay
sudo cp hardware/pi-relay/relay.py /opt/twilight-relay/
sudo cp hardware/pi-relay/relay.env.example /etc/twilight-relay.env
sudo nano /etc/twilight-relay.env          # fill in URL, key, table code
sudo cp hardware/pi-relay/twilight-relay.service /etc/systemd/system/
sudo systemctl enable --now twilight-relay
journalctl -u twilight-relay -f            # watch presses arrive
```

Point the controllers at `http://<pi-ip>:3001/api/button`. Give the Pi a fixed
address in your router so the firmware doesn't need re-flashing.

## Testing without hardware

From any computer:

```bash
curl -X POST "https://<project-ref>.supabase.co/realtime/v1/api/broadcast" \
  -H "apikey: <anon key>" -H "Content-Type: application/json" \
  -d '{"messages":[{"topic":"ti4-controllers:<table code>","event":"button","private":false,
       "payload":{"controllerId":"controller-1","playerSlot":0,"action":"ADVANCE_TURN"}}]}'
```

A `202` means Supabase accepted it; the panel's **Last press** line should update.

## Troubleshooting

- **Panel says "Connection problem"**: check the site's Supabase settings. In
  Supabase → Realtime → Settings, public channels must be allowed (turning on
  "private channels only" blocks this).
- **HTTP 401/403 from the controller**: wrong `SUPABASE_KEY`, or a secret key was
  used. Use the anon / publishable key.
- **HTTP 202 but nothing happens**: the table code differs between the board and
  the site, the controller isn't bound, or the press wasn't from the active
  player. **Last press** shows which.
- **Three quick flashes**: Wi-Fi or the request failed. Check the Serial Monitor.

## Code map

```
src/lib/controllerChannel.ts       topic name, table code, payload validation, de-duplication
src/hooks/useControllerChannel.ts  subscribes to the channel, routes presses
src/hooks/useControllerBindings.ts controller → player bindings (localStorage)
src/components/HardwareControllerPanel.tsx
hardware/esp32-controller/         Arduino sketch for ESP32 / ESP8266
hardware/pi-relay/                 optional LAN relay for the Raspberry Pi
```
