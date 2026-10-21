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

    const body = await req.json();

    const deviceId = body.device_id;
    const deviceSecret = body.device_secret;

    if (
      typeof deviceId !== "string" ||
      typeof deviceSecret !== "string" ||
      deviceId.trim() === "" ||
      deviceSecret === ""
    ) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Device credentials are required",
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

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const deviceSecretHash = await sha256(deviceSecret);

    const { data: door, error: doorError } =
      await supabase
        .from("doors")
        .select(
          "id, name, device_id, device_secret_hash, remote_access_enabled",
        )
        .eq("device_id", deviceId.trim())
        .maybeSingle();

    if (doorError) {
      console.error("Door lookup error:", doorError);

      return new Response(
        JSON.stringify({
          success: false,
          error: "Unable to verify device",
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
          error: "Unknown device",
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

    if (deviceSecretHash !== door.device_secret_hash) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Invalid device credentials",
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

    const now = new Date().toISOString();

    const { error: heartbeatError } =
      await supabase
        .from("doors")
        .update({
          is_online: true,
          last_heartbeat_at: now,
        })
        .eq("id", door.id);

    if (heartbeatError) {
      console.error(
        "Heartbeat update error:",
        heartbeatError,
      );
    }

    const { data: commands, error: commandError } =
      await supabase
        .from("door_commands")
        .select(
          "id, command, status, created_at, expires_at",
        )
        .eq("door_id", door.id)
        .eq("status", "PENDING")
        .gt("expires_at", now)
        .order("created_at", {
          ascending: true,
        })
        .limit(1);

    if (commandError) {
      console.error(
        "Command lookup error:",
        commandError,
      );

      return new Response(
        JSON.stringify({
          success: false,
          error: "Unable to check door commands",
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

    if (!commands || commands.length === 0) {
      return new Response(
        JSON.stringify({
          success: true,
          command: null,
          message: "No pending command",
        }),
        {
          status: 200,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        },
      );
    }

    const command = commands[0];

    const { data: claimedCommand, error: claimError } =
      await supabase
        .from("door_commands")
        .update({
          status: "CLAIMED",
          claimed_at: now,
        })
        .eq("id", command.id)
        .eq("status", "PENDING")
        .select(
          "id, command, status, created_at, expires_at, claimed_at",
        )
        .maybeSingle();

    if (claimError) {
      console.error(
        "Command claim error:",
        claimError,
      );

      return new Response(
        JSON.stringify({
          success: false,
          error: "Unable to claim command",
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

    if (!claimedCommand) {
      return new Response(
        JSON.stringify({
          success: true,
          command: null,
          message: "Command was already claimed",
        }),
        {
          status: 200,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        },
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        command: claimedCommand,
        message: "Command available",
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
    console.error("Unexpected error:", error);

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
