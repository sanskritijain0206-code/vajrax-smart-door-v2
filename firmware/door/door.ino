#include <ESP8266WiFi.h>
#include <ESP8266HTTPClient.h>
#include <WiFiClientSecure.h>
#include <ArduinoJson.h>
#include <espnow.h>
#include <user_interface.h>

#include "secrets.h"
#include "wifi_secrets.h"

// ============================================================
// VAJRAX SMART DOOR - DOOR NODEMCU
// ============================================================

// ---------------- RELAY ----------------

#define RELAY_PIN D1

#define RELAY_ON  LOW
#define RELAY_OFF HIGH
const unsigned long RELAY_PULSE_MS = 500;


// ---------------- WIFI ----------------

const char* WIFI_SSID = VAJRAX_WIFI_SSID;
const char* WIFI_PASSWORD = VAJRAX_WIFI_PASSWORD;


// ---------------- DEVICE ----------------

const char* DEVICE_ID = VAJRAX_DEVICE_ID;


// ---------------- SUPABASE ----------------

const char* SUPABASE_URL =
  "https://qjbvjahowidxeckgikdh.supabase.co";

// Publishable (public) key: only lets the board call door_poll, which still
// checks the device secret. Safe to ship in firmware.
const char* SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_-svOLNfTwgdbhk9hnm8IuA_D8xG-aNO";


// ---------------- TIMING ----------------

const unsigned long POLL_INTERVAL_MS = 700;
const unsigned long WIFI_RECONNECT_INTERVAL_MS = 5000;
const unsigned long HTTP_TIMEOUT_MS = 3000;


// ---------------- STATE ----------------

unsigned long lastPollTime = 0;
unsigned long lastWifiReconnectAttempt = 0;

uint8_t currentWifiChannel = 0;

bool relayOpening = false;

String lastCommandId = "";


// ============================================================
// FUNCTION DECLARATIONS
// ============================================================

void connectWiFi();

void setupEspNow();

void openDoor(const String& source);

void pollSupabase();

void processSupabaseResponse(
  const String& response
);

void acknowledgeCommand(
  const String& commandId,
  bool success,
  const String& errorMessage
);

void onEspNowReceive(
  uint8_t* mac,
  uint8_t* incomingData,
  uint8_t len
);


// ============================================================
// SETUP
// ============================================================

void setup() {

  Serial.begin(115200);

  delay(1000);

  Serial.println();
  Serial.println();
  Serial.println("========================================");
  Serial.println("       VAJRAX SMART DOOR");
  Serial.println("          DOOR NODEMCU");
  Serial.println("========================================");
  Serial.println();


  // Relay OFF during boot
  pinMode(RELAY_PIN, OUTPUT);

  digitalWrite(
    RELAY_PIN,
    RELAY_OFF
  );

  Serial.println("Relay initialized.");
  Serial.println("Relay pin: D1");
  Serial.println("Relay mode: ACTIVE LOW");
  Serial.println("Relay pulse: 500 ms");
  Serial.println();


  // Wi-Fi
  WiFi.mode(WIFI_STA);

  WiFi.disconnect();

  delay(200);

  Serial.println("Connecting to Wi-Fi...");
  Serial.print("SSID: ");
  Serial.println(WIFI_SSID);

  connectWiFi();


  // ESP-NOW
  if (WiFi.status() == WL_CONNECTED) {

    currentWifiChannel =
      wifi_get_channel();

    Serial.println();
    Serial.println("========================================");
    Serial.println("WI-FI CONNECTED");
    Serial.println("========================================");

    Serial.print("IP address: ");
    Serial.println(WiFi.localIP());

    Serial.print("Wi-Fi channel: ");
    Serial.println(currentWifiChannel);

    Serial.print("Door MAC: ");
    Serial.println(WiFi.macAddress());

    Serial.println();

    setupEspNow();

  } else {

    Serial.println();
    Serial.println("Wi-Fi connection FAILED.");
    Serial.println("ESP-NOW setup skipped.");
  }


  Serial.println();
  Serial.println("========================================");
  Serial.println("DOOR CONTROLLER READY");
  Serial.println("========================================");
  Serial.println();
}


// ============================================================
// LOOP
// ============================================================

void loop() {

  // ---------------- WIFI RECONNECT ----------------

  if (WiFi.status() != WL_CONNECTED) {

    unsigned long now = millis();

    if (
      now - lastWifiReconnectAttempt
      >= WIFI_RECONNECT_INTERVAL_MS
    ) {

      lastWifiReconnectAttempt = now;

      Serial.println();
      Serial.println("Wi-Fi disconnected.");
      Serial.println("Attempting Wi-Fi reconnect...");

      connectWiFi();


      if (WiFi.status() == WL_CONNECTED) {

        uint8_t newChannel =
          wifi_get_channel();

        Serial.println("Wi-Fi reconnected.");

        Serial.print("IP address: ");
        Serial.println(WiFi.localIP());

        Serial.print("Wi-Fi channel: ");
        Serial.println(newChannel);


        if (
          newChannel != currentWifiChannel
        ) {

          currentWifiChannel =
            newChannel;

          Serial.println(
            "Wi-Fi channel changed."
          );

          Serial.println(
            "Reinitializing ESP-NOW..."
          );

          setupEspNow();
        }
      }
    }

    delay(10);

    return;
  }


  // ---------------- SUPABASE POLLING ----------------

  unsigned long now = millis();

  if (
    now - lastPollTime
    >= POLL_INTERVAL_MS
  ) {

    lastPollTime = now;

    pollSupabase();
  }


  delay(5);
}


// ============================================================
// CONNECT WIFI
// ============================================================

void connectWiFi() {

  if (
    WiFi.status() == WL_CONNECTED
  ) {
    return;
  }


  WiFi.mode(WIFI_STA);

  WiFi.begin(
    WIFI_SSID,
    WIFI_PASSWORD
  );


  unsigned long startTime =
    millis();


  while (
    WiFi.status() != WL_CONNECTED &&
    millis() - startTime < 15000
  ) {

    delay(500);

    Serial.print(".");
  }


  Serial.println();


  if (
    WiFi.status() == WL_CONNECTED
  ) {

    Serial.println(
      "Wi-Fi connection successful."
    );

    Serial.print("IP address: ");
    Serial.println(WiFi.localIP());

    Serial.print("Wi-Fi channel: ");
    Serial.println(wifi_get_channel());

  } else {

    Serial.println(
      "Wi-Fi connection FAILED."
    );
  }
}


// ============================================================
// ESP-NOW SETUP
// ============================================================

void setupEspNow() {

  if (
    WiFi.status() != WL_CONNECTED
  ) {

    Serial.println(
      "ESP-NOW setup skipped."
    );

    return;
  }


  currentWifiChannel =
    wifi_get_channel();


  Serial.println();
  Serial.println("========================================");
  Serial.println("INITIALIZING ESP-NOW");
  Serial.println("========================================");

  Serial.print("Using Wi-Fi channel: ");
  Serial.println(currentWifiChannel);


  WiFi.mode(WIFI_STA);

  wifi_set_channel(
    currentWifiChannel
  );

  delay(100);


  if (
    esp_now_init() != 0
  ) {

    Serial.println(
      "ESP-NOW initialization FAILED."
    );

    return;
  }


  Serial.println(
    "ESP-NOW initialized successfully."
  );


  esp_now_set_self_role(
    ESP_NOW_ROLE_COMBO
  );


  esp_now_register_recv_cb(
    onEspNowReceive
  );


  Serial.println(
    "ESP-NOW receive callback registered."
  );

  Serial.println();
}


// ============================================================
// ESP-NOW RECEIVE
// ============================================================

void onEspNowReceive(
  uint8_t* mac,
  uint8_t* incomingData,
  uint8_t len
) {

  if (
    incomingData == nullptr ||
    len == 0
  ) {
    return;
  }


  char message[64];

  uint8_t copyLength = len;


  if (
    copyLength >= sizeof(message)
  ) {

    copyLength =
      sizeof(message) - 1;
  }


  memcpy(
    message,
    incomingData,
    copyLength
  );


  message[copyLength] =
    '\0';


  String command =
    String(message);


  Serial.println();
  Serial.println("----------------------------------------");
  Serial.println("ESP-NOW MESSAGE RECEIVED");

  Serial.print("Command: ");
  Serial.println(command);


  Serial.print("Sender MAC: ");


  for (
    int i = 0;
    i < 6;
    i++
  ) {

    if (mac[i] < 16) {
      Serial.print("0");
    }

    Serial.print(
      mac[i],
      HEX
    );

    if (i < 5) {
      Serial.print(":");
    }
  }


  Serial.println();


  Serial.print("Length: ");
  Serial.println(len);


  // TABLE 1
  if (
    command == "TABLE_1_OPEN"
  ) {

    Serial.println(
      "TABLE 1 OPEN REQUEST ACCEPTED."
    );

    openDoor("TABLE_1");
  }


  // TABLE 2
  else if (
    command == "TABLE_2_OPEN"
  ) {

    Serial.println(
      "TABLE 2 OPEN REQUEST ACCEPTED."
    );

    openDoor("TABLE_2");
  }


  // TABLE 3
  else if (
    command == "TABLE_3_OPEN"
  ) {

    Serial.println(
      "TABLE 3 OPEN REQUEST ACCEPTED."
    );

    openDoor("TABLE_3");
  }


  // TABLE 4
  else if (
    command == "TABLE_4_OPEN"
  ) {

    Serial.println(
      "TABLE 4 OPEN REQUEST ACCEPTED."
    );

    openDoor("TABLE_4");
  }


  else {

    Serial.print(
      "UNKNOWN ESP-NOW COMMAND: "
    );

    Serial.println(command);
  }


  Serial.println("----------------------------------------");
  Serial.println();
}


// ============================================================
// OPEN DOOR
// ============================================================

void openDoor(
  const String& source
) {

  if (relayOpening) {

    Serial.println(
      "Door is already opening."
    );

    return;
  }


  relayOpening = true;


  Serial.println();
  Serial.println("========================================");
  Serial.println("DOOR OPEN REQUEST");

  Serial.print("Source: ");
  Serial.println(source);


  Serial.println("Relay ON.");

  digitalWrite(
    RELAY_PIN,
    RELAY_ON
  );


  delay(
    RELAY_PULSE_MS
  );


  digitalWrite(
    RELAY_PIN,
    RELAY_OFF
  );


  Serial.println("Relay OFF.");
  Serial.println("Door pulse completed.");
  Serial.println("========================================");
  Serial.println();


  relayOpening = false;
}


// ============================================================
// SUPABASE POLLING
// ============================================================

void pollSupabase() {

  if (
    WiFi.status() != WL_CONNECTED
  ) {

    return;
  }


  WiFiClientSecure client;

  client.setInsecure();


  HTTPClient https;


  String url =
    String(SUPABASE_URL) +
    "/rest/v1/rpc/door_poll";   // Postgres RPC: not counted as an Edge Function call


  Serial.println();
  Serial.println("Polling Supabase...");


  if (
    !https.begin(
      client,
      url
    )
  ) {

    Serial.println(
      "HTTPS initialization failed."
    );

    return;
  }


  https.setTimeout(
    HTTP_TIMEOUT_MS
  );


  https.addHeader(
    "Content-Type",
    "application/json"
  );


  https.addHeader(
    "apikey",
    SUPABASE_PUBLISHABLE_KEY
  );


  String body =
    String("{") +

    "\"p_device_id\":\"" +
    String(VAJRAX_DEVICE_ID) +
    "\"," +

    "\"p_device_secret\":\"" +
    String(VAJRAX_DEVICE_SECRET) +
    "\"" +

    "}";


  int httpCode =
    https.POST(body);


  if (
    httpCode > 0
  ) {

    Serial.print("HTTP status: ");
    Serial.println(httpCode);


    String response =
      https.getString();


    Serial.println(
      "Supabase response:"
    );

    Serial.println(response);


    if (
      httpCode >= 200 &&
      httpCode < 300
    ) {

      processSupabaseResponse(
        response
      );
    }

  } else {

    Serial.print(
      "HTTP request failed: "
    );

    Serial.println(
      https.errorToString(httpCode)
    );
  }


  https.end();
}


// ============================================================
// PROCESS SUPABASE RESPONSE
// ============================================================

void processSupabaseResponse(
  const String& response
) {

  DynamicJsonDocument doc(4096);


  DeserializationError error =
    deserializeJson(
      doc,
      response
    );


  if (error) {

    Serial.print(
      "JSON parse error: "
    );

    Serial.println(
      error.c_str()
    );

    return;
  }


  bool success =
    doc["success"] | false;


  if (!success) {

    Serial.println(
      "Supabase response was not successful."
    );

    return;
  }


  JsonVariant command =
    doc["command"];


  if (
    command.isNull()
  ) {

    Serial.println(
      "No pending remote command."
    );

    return;
  }


  String commandId =
    command["id"] | "";


  String commandType =
    command["command"] | "";


  String status =
    command["status"] | "";


  Serial.println();
  Serial.println("========================================");
  Serial.println("REMOTE COMMAND RECEIVED");

  Serial.print("Command ID: ");
  Serial.println(commandId);

  Serial.print("Command type: ");
  Serial.println(commandType);

  Serial.print("Status: ");
  Serial.println(status);


  if (
    commandId.length() > 0 &&
    commandId == lastCommandId
  ) {

    Serial.println(
      "Command already processed."
    );

    Serial.println("========================================");

    return;
  }


  if (
    commandType == "OPEN"
  ) {

    Serial.println(
      "Executing remote OPEN_DOOR..."
    );


    openDoor(
      "REMOTE_APP"
    );


    lastCommandId =
      commandId;


    acknowledgeCommand(
      commandId,
      true,
      ""
    );

  } else {

    Serial.print(
      "Unknown remote command: "
    );

    Serial.println(commandType);


    lastCommandId =
      commandId;


    acknowledgeCommand(
      commandId,
      false,
      "Unknown command type"
    );
  }


  Serial.println("========================================");
  Serial.println();
}


// ============================================================
// ACKNOWLEDGE COMMAND
// ============================================================

void acknowledgeCommand(
  const String& commandId,
  bool success,
  const String& errorMessage
) {

  if (
    commandId.length() == 0
  ) {

    return;
  }


  if (
    WiFi.status() != WL_CONNECTED
  ) {

    return;
  }


  WiFiClientSecure client;

  client.setInsecure();


  HTTPClient https;


  String url =
    String(SUPABASE_URL) +
    "/functions/v1/door-ack";


  if (
    !https.begin(
      client,
      url
    )
  ) {

    Serial.println(
      "ACK HTTPS initialization failed."
    );

    return;
  }


  https.setTimeout(
    HTTP_TIMEOUT_MS
  );


  https.addHeader(
    "Content-Type",
    "application/json"
  );


  String authorization =
    "Bearer " +
    String(VAJRAX_DEVICE_SECRET);


  https.addHeader(
    "Authorization",
    authorization
  );


  String body =
    String("{") +

    "\"device_id\":\"" +
    String(VAJRAX_DEVICE_ID) +
    "\"," +

    "\"device_secret\":\"" +
    String(VAJRAX_DEVICE_SECRET) +
    "\"," +

    "\"command_id\":\"" +
    commandId +
    "\"," +

    "\"success\":" +
    (success ? "true" : "false") +
    "," +

    "\"error_message\":\"" +
    errorMessage +
    "\"" +

    "}";


  int httpCode =
    https.POST(body);


  Serial.print(
    "ACK HTTP status: "
  );

  Serial.println(httpCode);


  if (
    httpCode > 0
  ) {

    String response =
      https.getString();

    Serial.println(
      "ACK response:"
    );

    Serial.println(response);
  }


  https.end();
}
