import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function generateSessionToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);

  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function sha256(value: string): Promise<string> {
  const data = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest("SHA-256", data);

  return Array.from(new Uint8Array(hash))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders,
    });
  }

  try {
    if (req.method !== "POST") {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Method not allowed",
        }),
        {
          status: 405,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        },
      );
    }

    const body = await req.json();
    const loginIdentifier = (typeof body.name === "string" && body.name.trim() !== "")
      ? body.name.trim()
      : (typeof body.access_id === "string" ? body.access_id.trim() : "");
    const passcode = typeof body.passcode === "string" ? body.passcode : "";

    if (loginIdentifier === "" || passcode === "") {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Name and passcode are required",
        }),
        {
          status: 400,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        },
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Call verify_temporary_login RPC
    const { data, error } = await supabase.rpc(
      "verify_temporary_login",
      {
        p_name: loginIdentifier,
        p_passcode: passcode,
      },
    );

    if (error) {
      console.error("Temporary login verification error:", error);
      return new Response(
        JSON.stringify({
          success: false,
          error: "Login verification failed",
        }),
        {
          status: 500,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        },
      );
    }

    if (!data || data.length === 0) {
      // Enumeration prevention: generic error
      try {
        await supabase.from("activity_logs").insert({
          event_type: "TEMPORARY_LOGIN_FAILED",
          status: "FAILED",
          metadata: {
            name: loginIdentifier,
            reason: "INVALID_CREDENTIALS",
          },
        });
      } catch (logErr) {
        console.error("Activity log error:", logErr);
      }

      console.log("TEMP_LOGIN: authentication rejected, reason: INVALID_CREDENTIALS");
      return new Response(
        JSON.stringify({
          success: false,
          error: "ACCESS_NOT_ALLOWED",
          reason: "INVALID_CREDENTIALS",
        }),
        {
          status: 401,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        },
      );
    }

    const result = data[0];

    // Handle error codes returned by verification procedure
    if (result.error_code) {
      let statusEvent = "TEMPORARY_LOGIN_FAILED";
      let httpStatus = 401;

      if (result.error_code === "NOT_STARTED") {
        httpStatus = 403;
      } else if (result.error_code === "EXPIRED") {
        statusEvent = "TEMPORARY_ACCESS_EXPIRED";
        httpStatus = 403;
      } else if (result.error_code === "REVOKED") {
        httpStatus = 403;
      } else if (result.error_code === "DISABLED") {
        httpStatus = 403;
      }

      try {
        await supabase.from("activity_logs").insert({
          temporary_user_id: result.user_id || result.user_uuid || null,
          event_type: statusEvent,
          status: "FAILED",
          metadata: {
            name: loginIdentifier,
            reason: result.error_code,
          },
        });
      } catch (logErr) {
        console.error("Activity log error:", logErr);
      }

      console.log(`TEMP_LOGIN: authentication rejected, status: ${httpStatus}, reason: ${result.error_code}`);
      return new Response(
        JSON.stringify({
          success: false,
          error: "ACCESS_NOT_ALLOWED",
          reason: result.error_code,
        }),
        {
          status: httpStatus,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Login succeeded: generate temporary session token
    const sessionToken = generateSessionToken();
    const tokenHash = await sha256(sessionToken);

    // Session lifetime: min(24h from now, user end_time)
    const userEndTime = new Date(result.end_time).getTime();
    const maxSessionTime = Date.now() + 24 * 60 * 60 * 1000;
    const sessionExpiry = new Date(
      Math.min(maxSessionTime, userEndTime),
    ).toISOString();

    const resolvedUserId = result.user_id || result.user_uuid;
    const resolvedName = result.display_name || result.name;

    const { error: sessionError } = await supabase
      .from("temporary_sessions")
      .insert({
        temporary_user_id: resolvedUserId,
        token_hash: tokenHash,
        expires_at: sessionExpiry,
      });

    if (sessionError) {
      console.error("Temporary session creation error:", sessionError);
      return new Response(
        JSON.stringify({
          success: false,
          error: "Unable to create login session",
        }),
        {
          status: 500,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Log success in activity_logs
    await supabase.from("activity_logs").insert({
      temporary_user_id: resolvedUserId,
      door_id: result.door_id,
      event_type: "TEMPORARY_LOGIN_SUCCESS",
      status: "SUCCESS",
      metadata: {
        access_id: result.access_id,
        name: resolvedName,
      },
    });

    return new Response(
      JSON.stringify({
        success: true,
        access_id: result.access_id,
        name: resolvedName,
        status: result.status,
        expires_at: result.end_time,
        session_token: sessionToken,
        message: "Temporary login successful",
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error) {
    console.error("Unexpected error in temporary login:", error);

    return new Response(
      JSON.stringify({
        success: false,
        error: "Invalid request",
      }),
      {
        status: 400,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      },
    );
  }
});
