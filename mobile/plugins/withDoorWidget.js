const {
  withAndroidManifest,
  withDangerousMod,
  AndroidConfig,
} = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const WIDGET_PROVIDER_CLASS = '.DoorWidgetProvider';
const ACTION_OPEN_DOOR = 'com.sanskriti.vajraxsmartdoor.ACTION_OPEN_DOOR';

function withDoorWidgetManifest(config) {
  return withAndroidManifest(config, async (config) => {
    const mainApplication = AndroidConfig.Manifest.getMainApplicationOrThrow(
      config.modResults
    );

    if (!mainApplication.receiver) {
      mainApplication.receiver = [];
    }

    // Filter out any existing registration to prevent duplicates
    mainApplication.receiver = mainApplication.receiver.filter(
      (r) => r.$['android:name'] !== WIDGET_PROVIDER_CLASS
    );

    mainApplication.receiver.push({
      $: {
        'android:name': WIDGET_PROVIDER_CLASS,
        'android:exported': 'true',
        'android:label': 'VAJRAX Smart Door',
      },
      'intent-filter': [
        {
          action: [
            { $: { 'android:name': 'android.appwidget.action.APPWIDGET_UPDATE' } },
            { $: { 'android:name': ACTION_OPEN_DOOR } },
          ],
        },
      ],
      'meta-data': [
        {
          $: {
            'android:name': 'android.appwidget.provider',
            'android:resource': '@xml/door_widget_info',
          },
        },
      ],
    });

    return config;
  });
}

function withDoorWidgetFiles(config) {
  return withDangerousMod(config, [
    'android',
    async (config) => {
      const projectRoot = config.modRequest.projectRoot;
      const androidDir = config.modRequest.platformProjectRoot;
      const resDir = path.join(androidDir, 'app/src/main/res');
      const xmlDir = path.join(resDir, 'xml');
      const layoutDir = path.join(resDir, 'layout');
      const drawableDir = path.join(resDir, 'drawable');
      const valuesDir = path.join(resDir, 'values');
      const javaDir = path.join(
        androidDir,
        'app/src/main/java/com/sanskriti/vajraxsmartdoor'
      );

      fs.mkdirSync(xmlDir, { recursive: true });
      fs.mkdirSync(layoutDir, { recursive: true });
      fs.mkdirSync(drawableDir, { recursive: true });
      fs.mkdirSync(valuesDir, { recursive: true });
      fs.mkdirSync(javaDir, { recursive: true });

      // Read .env if available
      let envSupabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
      let envSupabaseAnonKey =
        process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';

      const envFile = path.join(projectRoot, '.env');
      if (fs.existsSync(envFile)) {
        const envContent = fs.readFileSync(envFile, 'utf8');
        for (const line of envContent.split('\n')) {
          const trimmed = line.trim();
          if (trimmed.startsWith('EXPO_PUBLIC_SUPABASE_URL=')) {
            envSupabaseUrl = trimmed.split('=')[1].trim();
          } else if (
            trimmed.startsWith('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=')
          ) {
            envSupabaseAnonKey = trimmed.split('=')[1].trim();
          }
        }
      }

      const doorId = '2ee86422-92d3-4354-82a5-183c0551d68b';

      // 1. res/xml/door_widget_info.xml
      const widgetInfoContent = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="160dp"
    android:minHeight="90dp"
    android:targetCellWidth="3"
    android:targetCellHeight="2"
    android:updatePeriodMillis="0"
    android:initialLayout="@layout/door_widget_layout"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen"
    android:description="@string/widget_description">
</appwidget-provider>
`;
      fs.writeFileSync(path.join(xmlDir, 'door_widget_info.xml'), widgetInfoContent);

      // 2. res/layout/door_widget_layout.xml
      const layoutContent = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:background="@drawable/door_widget_bg"
    android:padding="14dp"
    android:gravity="center">

    <TextView
        android:id="@+id/widget_title"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="VAJRAX SMART DOOR"
        android:textColor="#FFFFFF"
        android:textSize="13sp"
        android:textStyle="bold"
        android:letterSpacing="0.06"
        android:gravity="center" />

    <TextView
        android:id="@+id/widget_status"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="3dp"
        android:layout_marginBottom="10dp"
        android:text="Admin Access • Ready"
        android:textColor="#94A3B8"
        android:textSize="11sp"
        android:gravity="center" />

    <LinearLayout
        android:id="@+id/btn_open_door"
        android:layout_width="match_parent"
        android:layout_height="44dp"
        android:background="@drawable/door_widget_btn_bg"
        android:gravity="center"
        android:clickable="true"
        android:focusable="true">

        <TextView
            android:id="@+id/btn_open_door_text"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="🔓  OPEN DOOR"
            android:textColor="#FFFFFF"
            android:textSize="14sp"
            android:textStyle="bold"
            android:gravity="center" />
    </LinearLayout>

</LinearLayout>
`;
      fs.writeFileSync(
        path.join(layoutDir, 'door_widget_layout.xml'),
        layoutContent
      );

      // 3. Drawables
      const bgContent = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#0F172A" />
    <corners android:radius="16dp" />
    <stroke
        android:width="1dp"
        android:color="#334155" />
</shape>
`;
      fs.writeFileSync(path.join(drawableDir, 'door_widget_bg.xml'), bgContent);

      const btnBg = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#0284C7" />
    <corners android:radius="10dp" />
</shape>
`;
      fs.writeFileSync(path.join(drawableDir, 'door_widget_btn_bg.xml'), btnBg);

      const btnOpening = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#475569" />
    <corners android:radius="10dp" />
</shape>
`;
      fs.writeFileSync(
        path.join(drawableDir, 'door_widget_btn_opening.xml'),
        btnOpening
      );

      const btnSuccess = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#059669" />
    <corners android:radius="10dp" />
</shape>
`;
      fs.writeFileSync(
        path.join(drawableDir, 'door_widget_btn_success.xml'),
        btnSuccess
      );

      const btnError = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#DC2626" />
    <corners android:radius="10dp" />
</shape>
`;
      fs.writeFileSync(
        path.join(drawableDir, 'door_widget_btn_error.xml'),
        btnError
      );

      // 4. res/values/door_widget_strings.xml
      const stringsContent = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="widget_description">VAJRAX Smart Door Admin quick open widget</string>
    <string name="door_supabase_url">${envSupabaseUrl}</string>
    <string name="door_supabase_anon_key">${envSupabaseAnonKey}</string>
    <string name="door_id">${doorId}</string>
</resources>
`;
      fs.writeFileSync(
        path.join(valuesDir, 'door_widget_strings.xml'),
        stringsContent
      );

      // 5. DoorWidgetProvider.kt
      const kotlinContent = `package com.sanskriti.vajraxsmartdoor

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.util.Log
import android.widget.RemoteViews
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec

class DoorWidgetProvider : AppWidgetProvider() {

    companion object {
        const val TAG = "VajraxDoorWidget"
        const val ACTION_OPEN_DOOR = "com.sanskriti.vajraxsmartdoor.ACTION_OPEN_DOOR"
        private val executor = Executors.newSingleThreadExecutor()
        private val mainHandler = Handler(Looper.getMainLooper())
        private val isOpening = AtomicBoolean(false)
    }

    enum class State {
        READY,
        OPENING,
        SUCCESS,
        EXPIRED,
        ERROR
    }

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        for (appWidgetId in appWidgetIds) {
            updateWidgetUI(context, appWidgetManager, appWidgetId, State.READY, "Admin Access • Ready")
        }
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)

        if (intent.action == ACTION_OPEN_DOOR) {
            Log.d(TAG, "ACTION_OPEN_DOOR triggered from widget")

            // Atomic debounce: prevent multiple accidental taps from firing multiple commands
            if (!isOpening.compareAndSet(false, true)) {
                Log.d(TAG, "Door command already in flight, ignoring duplicate tap")
                return
            }

            val pendingResult = goAsync()

            val appWidgetManager = AppWidgetManager.getInstance(context)
            val thisWidget = ComponentName(context, DoorWidgetProvider::class.java)
            val appWidgetIds = appWidgetManager.getAppWidgetIds(thisWidget)

            // Update UI immediately to indicate working
            for (id in appWidgetIds) {
                updateWidgetUI(context, appWidgetManager, id, State.OPENING, "Opening door...")
            }

            executor.execute {
                try {
                    handleDoorOpen(context, appWidgetManager, appWidgetIds)
                } catch (e: Exception) {
                    Log.e(TAG, "Unexpected error in widget door open", e)
                    updateAll(context, appWidgetManager, appWidgetIds, State.ERROR, "Unexpected Error")
                    scheduleReset(context, appWidgetManager, appWidgetIds, 4000)
                } finally {
                    isOpening.set(false)
                    pendingResult.finish()
                }
            }
        }
    }

    private fun handleDoorOpen(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        // 1. Read admin session token and expiry from SecureStore
        val sessionToken = readSecureStoreItem(context, "vajrax_admin_session_token")
        val sessionExpiry = readSecureStoreItem(context, "vajrax_admin_session_expiry")

        Log.d(TAG, "Session token found: " + (!sessionToken.isNullOrEmpty()))
        Log.d(TAG, "Session expiry: " + sessionExpiry)

        if (sessionToken.isNullOrEmpty() || sessionExpiry.isNullOrEmpty()) {
            Log.w(TAG, "No valid admin session found in SecureStore")
            updateAll(context, appWidgetManager, appWidgetIds, State.EXPIRED, "Login Required • Open App")
            scheduleReset(context, appWidgetManager, appWidgetIds, 4000)
            return
        }

        // 2. Validate expiry
        if (isSessionExpired(sessionExpiry)) {
            Log.w(TAG, "Admin session has expired")
            updateAll(context, appWidgetManager, appWidgetIds, State.EXPIRED, "Session Expired • Open App")
            scheduleReset(context, appWidgetManager, appWidgetIds, 4000)
            return
        }

        // 3. Make HTTP request to request-door-open
        val supabaseUrl = context.getString(R.string.door_supabase_url)
        val supabaseAnonKey = context.getString(R.string.door_supabase_anon_key)
        val doorId = context.getString(R.string.door_id)

        if (supabaseUrl.isEmpty() || supabaseAnonKey.isEmpty()) {
            Log.e(TAG, "Supabase configuration missing in strings")
            updateAll(context, appWidgetManager, appWidgetIds, State.ERROR, "Config Error")
            scheduleReset(context, appWidgetManager, appWidgetIds, 4000)
            return
        }

        if (!supabaseUrl.startsWith("https://")) {
            Log.e(TAG, "Insecure URL rejected - HTTPS required")
            updateAll(context, appWidgetManager, appWidgetIds, State.ERROR, "HTTPS Required")
            scheduleReset(context, appWidgetManager, appWidgetIds, 4000)
            return
        }

        val endpoint = "$supabaseUrl/functions/v1/request-door-open"
        Log.d(TAG, "Calling endpoint: $endpoint")

        var connection: HttpURLConnection? = null
        try {
            val url = URL(endpoint)
            connection = url.openConnection() as HttpURLConnection
            connection.requestMethod = "POST"
            connection.setRequestProperty("Content-Type", "application/json")
            connection.setRequestProperty("Authorization", "Bearer $sessionToken")
            connection.setRequestProperty("apikey", supabaseAnonKey)
            connection.connectTimeout = 10000
            connection.readTimeout = 15000
            connection.doOutput = true
            connection.doInput = true

            val bodyJson = JSONObject()
            bodyJson.put("door_id", doorId)

            val writer = OutputStreamWriter(connection.outputStream, StandardCharsets.UTF_8)
            writer.write(bodyJson.toString())
            writer.flush()
            writer.close()

            val responseCode = connection.responseCode
            Log.d(TAG, "Response code: $responseCode")

            val stream = if (responseCode in 200..299) connection.inputStream else connection.errorStream
            val reader = BufferedReader(InputStreamReader(stream, StandardCharsets.UTF_8))
            val responseText = reader.use { it.readText() }
            Log.d(TAG, "Response body: $responseText")

            if (responseCode in 200..299) {
                val json = JSONObject(responseText)
                if (json.optBoolean("success", false)) {
                    updateAll(context, appWidgetManager, appWidgetIds, State.SUCCESS, "Door Command Sent! 🔓")
                    scheduleReset(context, appWidgetManager, appWidgetIds, 4000)
                    return
                } else {
                    val errMsg = json.optString("error", "Door Command Rejected")
                    updateAll(context, appWidgetManager, appWidgetIds, State.ERROR, errMsg)
                    scheduleReset(context, appWidgetManager, appWidgetIds, 4000)
                    return
                }
            } else if (responseCode == 401 || responseCode == 403) {
                updateAll(context, appWidgetManager, appWidgetIds, State.EXPIRED, "Session Invalid • Open App")
                scheduleReset(context, appWidgetManager, appWidgetIds, 4000)
                return
            } else {
                updateAll(context, appWidgetManager, appWidgetIds, State.ERROR, "Failed (HTTP $responseCode)")
                scheduleReset(context, appWidgetManager, appWidgetIds, 4000)
                return
            }

        } catch (e: Exception) {
            Log.e(TAG, "Network request error", e)
            updateAll(context, appWidgetManager, appWidgetIds, State.ERROR, "Network Error")
            scheduleReset(context, appWidgetManager, appWidgetIds, 4000)
        } finally {
            connection?.disconnect()
        }
    }

    private fun updateAll(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray,
        state: State,
        statusText: String
    ) {
        for (id in appWidgetIds) {
            updateWidgetUI(context, appWidgetManager, id, state, statusText)
        }
    }

    private fun scheduleReset(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray,
        delayMs: Long
    ) {
        mainHandler.postDelayed({
            for (id in appWidgetIds) {
                updateWidgetUI(context, appWidgetManager, id, State.READY, "Admin Access • Ready")
            }
        }, delayMs)
    }

    private fun updateWidgetUI(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetId: Int,
        state: State,
        customStatus: String?
    ) {
        val views = RemoteViews(context.packageName, R.layout.door_widget_layout)

        // Title and status text
        views.setTextViewText(R.id.widget_title, "VAJRAX SMART DOOR")
        views.setTextViewText(R.id.widget_status, customStatus ?: "Admin Access • Ready")

        when (state) {
            State.READY -> {
                views.setTextViewText(R.id.btn_open_door_text, "🔓  OPEN DOOR")
                views.setInt(R.id.btn_open_door, "setBackgroundResource", R.drawable.door_widget_btn_bg)
            }
            State.OPENING -> {
                views.setTextViewText(R.id.btn_open_door_text, "⏳  OPENING...")
                views.setInt(R.id.btn_open_door, "setBackgroundResource", R.drawable.door_widget_btn_opening)
            }
            State.SUCCESS -> {
                views.setTextViewText(R.id.btn_open_door_text, "✅  DOOR OPENED")
                views.setInt(R.id.btn_open_door, "setBackgroundResource", R.drawable.door_widget_btn_success)
            }
            State.EXPIRED -> {
                views.setTextViewText(R.id.btn_open_door_text, "⚠️  LOGIN REQUIRED")
                views.setInt(R.id.btn_open_door, "setBackgroundResource", R.drawable.door_widget_btn_error)
            }
            State.ERROR -> {
                views.setTextViewText(R.id.btn_open_door_text, "❌  FAILED")
                views.setInt(R.id.btn_open_door, "setBackgroundResource", R.drawable.door_widget_btn_error)
            }
        }

        // PendingIntent for OPEN DOOR button
        val openIntent = Intent(context, DoorWidgetProvider::class.java).apply {
            action = ACTION_OPEN_DOOR
        }
        val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        } else {
            PendingIntent.FLAG_UPDATE_CURRENT
        }
        val openPendingIntent = PendingIntent.getBroadcast(
            context,
            appWidgetId,
            openIntent,
            flags
        )
        views.setOnClickPendingIntent(R.id.btn_open_door, openPendingIntent)

        // PendingIntent for title or status click to open the App (MainActivity)
        val appIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
            ?: Intent(Intent.ACTION_VIEW, Uri.parse("vajraxsmartdoor://"))
        val appPendingIntent = PendingIntent.getActivity(
            context,
            appWidgetId + 1000,
            appIntent,
            flags
        )
        views.setOnClickPendingIntent(R.id.widget_title, appPendingIntent)
        views.setOnClickPendingIntent(R.id.widget_status, appPendingIntent)

        appWidgetManager.updateAppWidget(appWidgetId, views)
    }

    private fun readSecureStoreItem(context: Context, key: String): String? {
        try {
            val prefs = context.getSharedPreferences("SecureStore", Context.MODE_PRIVATE)

            // expo-secure-store uses keys with prefix "key_v1-" (or "default-", or plain key)
            val candidateKeys = listOf("key_v1-$key", "default-$key", key)
            var rawJson: String? = null
            for (k in candidateKeys) {
                val found = prefs.getString(k, null)
                if (!found.isNullOrEmpty()) {
                    rawJson = found
                    break
                }
            }

            if (rawJson.isNullOrEmpty()) {
                return null
            }

            val json = JSONObject(rawJson)
            val ct = json.optString("ct")
            val iv = json.optString("iv")
            val tlen = json.optInt("tlen", 128)

            if (ct.isEmpty() || iv.isEmpty()) {
                return null
            }

            val ctBytes = Base64.decode(ct, Base64.DEFAULT)
            val ivBytes = Base64.decode(iv, Base64.DEFAULT)

            val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }

            // Candidate aliases used by expo-secure-store
            val candidateAliases = listOf(
                "AES/GCM/NoPadding:key_v1:keystoreUnauthenticated",
                "AES/GCM/NoPadding:default:keystoreUnauthenticated",
                "key_v1",
                "default"
            )

            var secretKeyEntry: KeyStore.SecretKeyEntry? = null
            for (alias in candidateAliases) {
                if (keyStore.containsAlias(alias)) {
                    val entry = keyStore.getEntry(alias, null)
                    if (entry is KeyStore.SecretKeyEntry) {
                        secretKeyEntry = entry
                        break
                    }
                }
            }

            if (secretKeyEntry == null) {
                Log.w(TAG, "No matching SecretKeyEntry found in AndroidKeyStore")
                return null
            }

            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            val spec = GCMParameterSpec(tlen, ivBytes)
            cipher.init(Cipher.DECRYPT_MODE, secretKeyEntry.secretKey, spec)
            val decryptedBytes = cipher.doFinal(ctBytes)
            return String(decryptedBytes, StandardCharsets.UTF_8)

        } catch (e: Exception) {
            Log.e(TAG, "Failed to decrypt SecureStore item: $key", e)
            return null
        }
    }

    private fun isSessionExpired(expiryStr: String): Boolean {
        return try {
            val formats = listOf(
                "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",
                "yyyy-MM-dd'T'HH:mm:ss'Z'",
                "yyyy-MM-dd'T'HH:mm:ss.SSSXXX",
                "yyyy-MM-dd'T'HH:mm:ssXXX"
            )
            var expiryDate: Date? = null
            for (pattern in formats) {
                try {
                    val sdf = SimpleDateFormat(pattern, Locale.US)
                    sdf.timeZone = TimeZone.getTimeZone("UTC")
                    expiryDate = sdf.parse(expiryStr)
                    if (expiryDate != null) break
                } catch (_: Exception) {}
            }

            if (expiryDate != null) {
                Date().after(expiryDate)
            } else {
                false
            }
        } catch (_: Exception) {
            false
        }
    }
}
`;
      fs.writeFileSync(
        path.join(javaDir, 'DoorWidgetProvider.kt'),
        kotlinContent
      );

      return config;
    },
  ]);
}

module.exports = function withDoorWidget(config) {
  return withDoorWidgetFiles(withDoorWidgetManifest(config));
};
