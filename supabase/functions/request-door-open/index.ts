import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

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

    const authorization = req.headers.get("Authorization");

    if (!authorization) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Missing session",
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

    const parts = authorization.split(" ");

    if (
      parts.length !== 2 ||
      parts[0] !== "Bearer" ||
      !parts[1]
    ) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Invalid authorization header",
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

    const sessionToken = parts[1];
    const tokenHash = await sha256(sessionToken);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: sessionData, error: sessionError } =
      await supabase.rpc(
        "verify_admin_session",
        {
          p_token_hash: tokenHash,
        },
      );

    if (sessionError) {
      console.error(
        "Session verification error:",
        sessionError,
      );

      return new Response(
        JSON.stringify({
          success: false,
          error: "Session verification failed",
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

    if (
      !sessionData ||
      sessionData.length === 0
    ) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Invalid or expired session",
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

    const adminUuid = sessionData[0].admin_uuid;

    const body = await req.json();

    const doorId = body.door_id;

    if (typeof doorId !== "string" || !doorId) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Door ID is required",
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

    const { data: door, error: doorError } =
      await supabase
        .from("doors")
        .select(
          "id, name, remote_access_enabled",
        )
        .eq("id", doorId)
        .maybeSingle();

    if (doorError) {
      console.error(
        "Door lookup error:",
        doorError,
      );

      return new Response(
        JSON.stringify({
          success: false,
          error: "Unable to verify door",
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

    if (!door) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Door not found",
        }),
        {
          status: 404,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        },
      );
    }

    if (!door.remote_access_enabled) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Remote access is disabled",
        }),
        {
          status: 403,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        },
      );
    }

    const expiresAt = new Date(
      Date.now() + 15 * 1000,
    ).toISOString();

    const { data: command, error: commandError } =
      await supabase
        .from("door_commands")
        .insert({
          door_id: door.id,
          requested_by_admin: adminUuid,
          command: "OPEN",
          status: "PENDING",
          expires_at: expiresAt,
        })
        .select(
          "id, door_id, command, status, created_at, expires_at",
        )
        .single();

    if (commandError) {
      console.error(
        "Command creation error:",
        commandError,
      );

      return new Response(
        JSON.stringify({
          success: false,
          error: "Unable to create door command",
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

    const { error: logError } =
      await supabase
        .from("activity_logs")
        .insert({
          admin_id: adminUuid,
          door_id: door.id,
          command_id: command.id,
          event_type: "REMOTE_OPEN_REQUEST",
          status: "REQUESTED",
          metadata: {
            command: "OPEN",
          },
        });

    if (logError) {
      console.error(
        "Activity log error:",
        logError,
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        command_id: command.id,
        status: command.status,
        expires_at: command.expires_at,
        message: "Door open command created",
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
    console.error(
      "Unexpected error:",
      error,
    );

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
