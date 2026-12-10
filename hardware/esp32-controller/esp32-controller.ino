// Twilight Tracker wireless controller
// ------------------------------------
// Each board has one or two buttons. A short press sends ADVANCE_TURN
// (start/end your turn), a long press sends PASS. Presses go straight to the
// table's Supabase Realtime channel over Wi-Fi: no bridge server needed.
//
// Works on ESP32 (Arduino core 2.x/3.x) and ESP8266 (Arduino core 3.x).
// Setup and wiring: docs/HARDWARE_INTEGRATION.md

#include "config.h"  // copy config.example.h to config.h and fill it in

#if defined(ESP8266)
  #include <ESP8266WiFi.h>
  #include <ESP8266HTTPClient.h>
  #include <WiFiClientSecureBearSSL.h>
#else
  #include <WiFi.h>
  #include <HTTPClient.h>
  #include <WiFiClientSecure.h>
#endif

#ifndef LED_PIN
  #ifdef LED_BUILTIN
    #define LED_PIN LED_BUILTIN
  #else
    #define LED_PIN 2
  #endif
#endif
#ifndef LED_ON
  #define LED_ON HIGH
#endif
#ifndef LONG_PRESS_MS
  #define LONG_PRESS_MS 800
#endif

static const int BUTTON_PINS[] = BUTTON_PIN_LIST;
static const int BUTTON_COUNT = sizeof(BUTTON_PINS) / sizeof(BUTTON_PINS[0]);
static const unsigned long DEBOUNCE_MS = 30;

struct ButtonState {
  bool stablePressed = false;
  bool lastReading = false;
  unsigned long changedAt = 0;
  unsigned long pressedAt = 0;
  bool longSent = false;
};
static ButtonState buttons[BUTTON_COUNT];

struct Press { uint8_t slot; bool isPass; };
static Press queue[8];
static uint8_t qHead = 0, qTail = 0;

static uint32_t seq;  // random start so a reboot never repeats the last seq
static String broadcastUrl;

#if defined(ESP8266)
static BearSSL::WiFiClientSecure tls;
#else
static WiFiClientSecure tls;
#endif
static HTTPClient http;

static void led(bool on) { digitalWrite(LED_PIN, on ? LED_ON : !LED_ON); }

static void blink(int times, int ms) {
  for (int i = 0; i < times; i++) { led(true); delay(ms); led(false); delay(ms); }
}

static void enqueue(uint8_t slot, bool isPass) {
  uint8_t next = (qTail + 1) % 8;
  if (next == qHead) return;  // full: drop
  queue[qTail] = {slot, isPass};
  qTail = next;
}

static void ensureWifi() {
  if (WiFi.status() == WL_CONNECTED) return;
  Serial.printf("Connecting to Wi-Fi %s", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 15000) {
    led(true); delay(100); led(false); delay(150);
    Serial.print('.');
  }
  Serial.println(WiFi.status() == WL_CONNECTED ? " ok" : " failed");
}

// One HTTPS POST to Supabase's Realtime broadcast endpoint.
static bool sendPress(const Press& p) {
  ensureWifi();
  if (WiFi.status() != WL_CONNECTED) return false;

  seq++;
  String body;
  body.reserve(256);
  body += F("{\"messages\":[{\"topic\":\"ti4-controllers:");
  body += TABLE_CODE;
  body += F("\",\"event\":\"button\",\"private\":false,\"payload\":{\"controllerId\":\"");
  body += CONTROLLER_ID;
  body += F("\",\"playerSlot\":");
  body += p.slot;
  body += F(",\"action\":\"");
  body += p.isPass ? F("PASS") : F("ADVANCE_TURN");
  body += F("\",\"seq\":");
  body += seq;
  body += F("}}]}");

  for (int attempt = 0; attempt < 2; attempt++) {
    if (!http.begin(tls, broadcastUrl)) continue;
    http.addHeader("Content-Type", "application/json");
    http.addHeader("apikey", SUPABASE_KEY);
    // Legacy anon keys are JWTs and also go in Authorization;
    // new sb_publishable_ keys must not.
    if (strncmp(SUPABASE_KEY, "eyJ", 3) == 0) {
      http.addHeader("Authorization", String("Bearer ") + SUPABASE_KEY);
    }
    int code = http.POST(body);
    http.end();  // with setReuse(true) the TLS connection stays open
    Serial.printf("slot %d %s -> HTTP %d\n", p.slot, p.isPass ? "PASS" : "ADVANCE_TURN", code);
    if (code >= 200 && code < 300) return true;
    if (code > 0) return false;  // server said no; retrying won't help
    // code < 0: connection dropped (e.g. idle keep-alive closed). Retry once
    // with the same seq; the site drops duplicates.
  }
  return false;
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  led(false);
  for (int i = 0; i < BUTTON_COUNT; i++) pinMode(BUTTON_PINS[i], INPUT_PULLUP);

#if defined(ESP8266)
  seq = RANDOM_REG32;
  tls.setBufferSizes(4096, 512);
#else
  seq = esp_random();
#endif
  seq &= 0x3fffffff;  // stays a safe JSON/JS integer after many presses

  // Supabase serves a valid public certificate, but its chain changes over
  // time, so we skip pinning. Worst case on a hostile network: someone could
  // fake a button press at your table.
  tls.setInsecure();
  http.setReuse(true);
  http.setTimeout(5000);

  broadcastUrl = String(SUPABASE_URL) + "/realtime/v1/api/broadcast";
  ensureWifi();
  blink(2, 120);
}

void loop() {
  unsigned long now = millis();

  for (int i = 0; i < BUTTON_COUNT; i++) {
    ButtonState& b = buttons[i];
    bool reading = digitalRead(BUTTON_PINS[i]) == LOW;  // pressed pulls to GND
    if (reading != b.lastReading) { b.lastReading = reading; b.changedAt = now; }
    if (now - b.changedAt < DEBOUNCE_MS) continue;

    if (reading && !b.stablePressed) {          // pressed
      b.stablePressed = true;
      b.pressedAt = now;
      b.longSent = false;
    } else if (reading && b.stablePressed && !b.longSent && now - b.pressedAt >= LONG_PRESS_MS) {
      b.longSent = true;                          // held: PASS
      enqueue(i, true);
    } else if (!reading && b.stablePressed) {   // released
      b.stablePressed = false;
      if (!b.longSent) enqueue(i, false);         // tap: ADVANCE_TURN
    }
  }

  if (qHead != qTail) {
    Press p = queue[qHead];
    qHead = (qHead + 1) % 8;
    led(true);
    bool ok = sendPress(p);
    led(false);
    if (!ok) blink(3, 80);
  }

  delay(2);
}
