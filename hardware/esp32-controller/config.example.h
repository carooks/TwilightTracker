// Copy this file to config.h (same folder) and fill it in.
// config.h is git-ignored so your Wi-Fi password stays out of the repo.

#pragma once

#define WIFI_SSID     "your-wifi-name"
#define WIFI_PASSWORD "your-wifi-password"

// Supabase: the same values the website uses (VITE_SUPABASE_URL and
// VITE_SUPABASE_ANON_KEY in Netlify). The anon / publishable key is public by
// design; never put the service_role or sb_secret_ key on a controller.
#define SUPABASE_URL  "https://<project-ref>.supabase.co"
#define SUPABASE_KEY  "<anon-or-publishable-key>"

// Shown in the site under Hardware Controllers -> Table code.
// Every controller at the same table uses the same code.
#define TABLE_CODE    "table-xxxxxxxx"

// Unique per board. Bind it to players in the site with the same name.
#define CONTROLLER_ID "controller-1"

// Button GPIOs, one per player slot (slot 0 first). Wire each button between
// the pin and GND; the internal pull-up is used.
//   ESP32 example:   {13, 14}
//   ESP8266 example: {D5, D6}
#define BUTTON_PIN_LIST {13, 14}

// Optional overrides
// #define LED_PIN 2
// #define LED_ON LOW          // many ESP8266 boards light the LED on LOW
// #define LONG_PRESS_MS 800   // hold this long to PASS instead of ending the turn
