#include <ESP8266WiFi.h>
#include <espnow.h>
#include <user_interface.h>

// ============================================================
// VAJRAX SMART DOOR
// TABLE 1 NODEMCU
// ============================================================

// Button:
// D5 -> Button -> GND
//
// INPUT_PULLUP means:
// Button NOT pressed = HIGH
// Button pressed     = LOW

#define BUTTON_PIN D5


// ============================================================
// ESP-NOW SETTINGS
// ============================================================

// Current VAJRAX Wi-Fi channel.
//
// IMPORTANT:
// This MUST match the channel printed by the Door NodeMCU.
//
// If Door says:
// Wi-Fi channel: 11
//
// keep this as 11.

#define ESPNOW_CHANNEL 11


// ============================================================
// DOOR NODEMCU MAC ADDRESS
// ============================================================

uint8_t doorMac[] = {
  0xD8,
  0xBF,
  0xC0,
  0xD2,
  0xA9,
  0x32
};


// ============================================================
// COMMAND
// ============================================================

const char* COMMAND =
  "TABLE_1_OPEN";


// ============================================================
// BUTTON SETTINGS
// ============================================================

const unsigned long DEBOUNCE_MS = 50;

const unsigned long SAFETY_LOCKOUT_MS = 2000;


// ============================================================
// STATE
// ============================================================

bool lastButtonReading = HIGH;

bool stableButtonState = HIGH;

unsigned long lastDebounceTime = 0;

unsigned long lastSendTime = 0;


// ============================================================
// ESP-NOW SEND CALLBACK
// ============================================================

void onDataSent(
  uint8_t* mac_addr,
  uint8_t sendStatus
) {

  Serial.print(
    "ESP-NOW send status: "
  );


  if (
    sendStatus == 0
  ) {

    Serial.println(
      "SUCCESS"
    );

  } else {

    Serial.println(
      "FAILED"
    );
  }
}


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
  Serial.println("          TABLE 1 NODEMCU");
  Serial.println("========================================");
  Serial.println();


  // Button
  pinMode(
    BUTTON_PIN,
    INPUT_PULLUP
  );


  Serial.println(
    "Button pin: D5"
  );

  Serial.println(
    "Button wiring: D5 -> BUTTON -> GND"
  );


  // Wi-Fi station mode
  WiFi.mode(WIFI_STA);

  WiFi.disconnect();

  delay(100);


  // ----------------------------------------------------------
  // Set ESP-NOW radio channel
  // ----------------------------------------------------------

  wifi_set_channel(
    ESPNOW_CHANNEL
  );


  Serial.print(
    "ESP-NOW channel: "
  );

  Serial.println(
    ESPNOW_CHANNEL
  );


  // ----------------------------------------------------------
  // Initialize ESP-NOW
  // ----------------------------------------------------------

  if (
    esp_now_init() != 0
  ) {

    Serial.println(
      "ESP-NOW initialization FAILED."
    );

    return;
  }


  Serial.println(
    "ESP-NOW initialized."
  );


  // Sender role
  esp_now_set_self_role(
    ESP_NOW_ROLE_CONTROLLER
  );


  // Send callback
  esp_now_register_send_cb(
    onDataSent
  );


  // ----------------------------------------------------------
  // Register Door NodeMCU
  // ----------------------------------------------------------

  uint8_t result =
    esp_now_add_peer(
      doorMac,
      ESP_NOW_ROLE_SLAVE,
      ESPNOW_CHANNEL,
      NULL,
      0
    );


  if (
    result == 0
  ) {

    Serial.println(
      "Door NodeMCU peer added."
    );

  } else {

    Serial.print(
      "Failed to add Door peer. Code: "
    );

    Serial.println(result);
  }


  Serial.println();
  Serial.println("========================================");
  Serial.println("TABLE 1 READY");
  Serial.println("========================================");
  Serial.println();
}


// ============================================================
// LOOP
// ============================================================

void loop() {

  bool reading =
    digitalRead(BUTTON_PIN);


  // ----------------------------------------------------------
  // Detect reading change
  // ----------------------------------------------------------

  if (
    reading != lastButtonReading
  ) {

    lastDebounceTime =
      millis();

    lastButtonReading =
      reading;
  }


  // ----------------------------------------------------------
  // Debounce
  // ----------------------------------------------------------

  if (
    millis() - lastDebounceTime
    >= DEBOUNCE_MS
  ) {

    if (
      reading != stableButtonState
    ) {

      stableButtonState =
        reading;


      // ------------------------------------------------------
      // Button pressed
      // ------------------------------------------------------

      if (
        stableButtonState == LOW
      ) {

        // Safety lockout
        if (
          millis() - lastSendTime
          >= SAFETY_LOCKOUT_MS
        ) {

          Serial.println();
          Serial.println("========================================");
          Serial.println("TABLE 1 BUTTON PRESSED");
          Serial.println("Sending TABLE_1_OPEN...");
          Serial.println("========================================");


          uint8_t result =
            esp_now_send(
              doorMac,
              (uint8_t*)COMMAND,
              strlen(COMMAND) + 1
            );


          if (
            result == 0
          ) {

            Serial.println(
              "TABLE_1_OPEN SENT"
            );

          } else {

            Serial.print(
              "TABLE_1_OPEN SEND FAILED. Code: "
            );

            Serial.println(result);
          }


          lastSendTime =
            millis();
        }


        else {

          Serial.println(
            "Button locked out temporarily."
          );
        }
      }
    }
  }


  delay(5);
}
