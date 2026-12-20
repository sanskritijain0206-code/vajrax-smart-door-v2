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
    const commandId = body.command_id;
    const commandSuccess = body.success;
    const commandError = body.error;

    if (
      typeof deviceId !== "string" ||
      typeof deviceSecret !== "string" ||
      typeof commandId !== "string" ||
      typeof commandSuccess !== "boolean" ||
      deviceId.trim() === "" ||
      deviceSecret === "" ||
      commandId.trim() === ""
    ) {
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

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const deviceSecretHash = await sha256(deviceSecret);

    const { data: door, error: doorError } =
      await supabase
        .from("doors")
        .select(
          "id, name, device_id, device_secret_hash",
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

    const { data: command, error: commandLookupError } =
      await supabase
        .from("door_commands")
        .select(
          `
          id,
          door_id,
          requested_by_admin,
          requested_by_temporary_user,
          command,
          status,
          created_at,
          expires_at,
          claimed_at
        `,
        )
        .eq("id", commandId.trim())
        .eq("door_id", door.id)
        .maybeSingle();

    if (commandLookupError) {
      console.error(
        "Command lookup error:",
        commandLookupError,
      );

      return new Response(
        JSON.stringify({
          success: false,
          error: "Unable to find command",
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

    if (!command) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Command not found",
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

    if (command.status !== "CLAIMED") {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Command is not in CLAIMED state",
          status: command.status,
        }),
        {
          status: 409,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        },
      );
    }

    if (new Date(command.expires_at).getTime() <= Date.now()) {
      await supabase
        .from("door_commands")
        .update({
          status: "EXPIRED",
          error: "Command expired before acknowledgement",
        })
        .eq("id", command.id)
        .eq("status", "CLAIMED");

      return new Response(
        JSON.stringify({
          success: false,
          error: "Command expired",
        }),
        {
          status: 409,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        },
      );
    }

    const finalStatus = commandSuccess
      ? "EXECUTED"
      : "FAILED";

    const finalError =
      commandSuccess
        ? null
        : typeof commandError === "string" &&
            commandError.trim() !== ""
          ? commandError.trim()
          : "Door command failed";

    const { data: updatedCommand, error: updateError } =
      await supabase
        .from("door_commands")
        .update({
          status: finalStatus,
          executed_at: now,
          error: finalError,
        })
        .eq("id", command.id)
        .eq("status", "CLAIMED")
        .select(
          `
          id,
          door_id,
          command,
          status,
          created_at,
          expires_at,
          claimed_at,
          executed_at,
          error
        `,
        )
        .maybeSingle();

    if (updateError) {
      console.error(
        "Command update error:",
        updateError,
      );

      return new Response(
        JSON.stringify({
          success: false,
          error: "Unable to update command",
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

    if (!updatedCommand) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Command was already acknowledged",
        }),
        {
          status: 409,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        },
      );
    }

    const isTempUser = Boolean(command.requested_by_temporary_user);
    const activityEvent = isTempUser
      ? (commandSuccess ? "TEMPORARY_REMOTE_OPEN_EXECUTED" : "TEMPORARY_REMOTE_OPEN_FAILED")
      : (commandSuccess ? "REMOTE_OPEN_EXECUTED" : "REMOTE_OPEN_FAILED");

    const { error: activityError } =
      await supabase
        .from("activity_logs")
        .insert({
          admin_id: command.requested_by_admin,
          temporary_user_id:
            command.requested_by_temporary_user,
          door_id: door.id,
          command_id: command.id,
          event_type: activityEvent,
          status: finalStatus,
          metadata: {
            device_id: door.device_id,
            device_name: door.name,
            error: finalError,
          },
        });

    if (activityError) {
      console.error(
        "Activity log error:",
        activityError,
      );
    }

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

    return new Response(
      JSON.stringify({
        success: true,
        command: updatedCommand,
        message: commandSuccess
          ? "Command acknowledged as executed"
          : "Command acknowledged as failed",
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
