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

    let body: any = {};
    try {
      body = await req.json();
    } catch {
      return new Response(
        JSON.stringify({
          success: false,
          error: "ACCESS_NOT_ALLOWED",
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

    const doorId = typeof body?.door_id === "string" ? body.door_id.trim() : "";
    if (!doorId) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "ACCESS_NOT_ALLOWED",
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

    const sessionToken = parts[1];
    const tokenHash = await sha256(sessionToken);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // 1. First check if it's an Admin session
    const { data: sessionData, error: sessionError } =
      await supabase.rpc(
        "verify_admin_session",
        {
          p_token_hash: tokenHash,
        },
      );

    if (sessionError) {
      console.error(
        "Admin session verification error:",
        sessionError,
      );
    }

    let adminUuid: string | null = null;
    let temporaryUserUuid: string | null = null;
    let temporaryUserAccessId: string | null = null;
    let temporaryUserName: string | null = null;

    if (sessionData && sessionData.length > 0) {
      adminUuid = sessionData[0].admin_uuid;
    } else {
      // 2. Check if it's a Temporary User session
      const { data: tempSessionData, error: tempSessionError } =
        await supabase.rpc(
          "verify_temporary_session",
          {
            p_token_hash: tokenHash,
          },
        );

      if (tempSessionError) {
        console.error(
          "Temporary session verification error:",
          tempSessionError,
        );
      }

      if (tempSessionData && tempSessionData.length > 0) {
        temporaryUserUuid = tempSessionData[0].temporary_user_uuid;
        temporaryUserAccessId = tempSessionData[0].access_id;
        temporaryUserName = tempSessionData[0].name;
        // Verify user is assigned to this door if specified
        if (tempSessionData[0].door_id && tempSessionData[0].door_id !== doorId) {
          return new Response(
            JSON.stringify({
              success: false,
              error: "ACCESS_NOT_ALLOWED",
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
      }
    }

    // If neither session is valid, reject request with 401
    if (!adminUuid && !temporaryUserUuid) {
      // Check if this was a known temporary session that failed validation (e.g. expired or revoked)
      try {
        const { data: expiredTempSession } = await supabase
          .from("temporary_sessions")
          .select("temporary_user_id")
          .eq("token_hash", tokenHash)
          .maybeSingle();

        if (expiredTempSession?.temporary_user_id) {
          await supabase.from("activity_logs").insert({
            temporary_user_id: expiredTempSession.temporary_user_id,
            event_type: "TEMPORARY_REMOTE_OPEN_FAILED",
            status: "REJECTED",
            metadata: { reason: "ACCESS_NOT_ALLOWED" },
          });
        }
      } catch (logErr) {
        console.error("Failed to log rejected open attempt:", logErr);
      }

      return new Response(
        JSON.stringify({
          success: false,
          error: "ACCESS_NOT_ALLOWED",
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
          error: "ACCESS_NOT_ALLOWED",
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
          error: "ACCESS_NOT_ALLOWED",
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
      if (temporaryUserUuid) {
        try {
          await supabase.from("activity_logs").insert({
            temporary_user_id: temporaryUserUuid,
            door_id: door.id,
            event_type: "TEMPORARY_REMOTE_OPEN_FAILED",
            status: "REJECTED",
            metadata: { reason: "Remote access is disabled" },
          });
        } catch (logErr) {
          console.error("Activity log error:", logErr);
        }
      }

      return new Response(
        JSON.stringify({
          success: false,
          error: "ACCESS_NOT_ALLOWED",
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

    const insertPayload: Record<string, unknown> = {
      door_id: door.id,
      command: "OPEN",
      status: "PENDING",
      expires_at: expiresAt,
    };

    if (adminUuid) {
      insertPayload.requested_by_admin = adminUuid;
    } else if (temporaryUserUuid) {
      insertPayload.requested_by_temporary_user = temporaryUserUuid;
    }

    const { data: command, error: commandError } =
      await supabase
        .from("door_commands")
        .insert(insertPayload)
        .select(
          "id, door_id, command, status, created_at, expires_at",
        )
        .single();

    if (commandError) {
      console.error(
        "Command creation error:",
        commandError,
      );

      if (temporaryUserUuid) {
        try {
          await supabase.from("activity_logs").insert({
            temporary_user_id: temporaryUserUuid,
            door_id: door.id,
            event_type: "TEMPORARY_REMOTE_OPEN_FAILED",
            status: "FAILED",
            metadata: { error: commandError.message },
          });
        } catch (logErr) {
          console.error("Activity log error:", logErr);
        }
      }

      return new Response(
        JSON.stringify({
          success: false,
          error: "ACCESS_NOT_ALLOWED",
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

    // Log activity safely in try/catch so logging NEVER causes non-2xx after command creation
    try {
      if (adminUuid) {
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
          console.error("Activity log error:", logError);
        }
      } else if (temporaryUserUuid) {
        const { error: logError } =
          await supabase
            .from("activity_logs")
            .insert({
              temporary_user_id: temporaryUserUuid,
              door_id: door.id,
              command_id: command.id,
              event_type: "TEMPORARY_REMOTE_OPEN_REQUEST",
              status: "REQUESTED",
              metadata: {
                command: "OPEN",
                access_id: temporaryUserAccessId,
                name: temporaryUserName,
              },
            });

        if (logError) {
          console.error("Activity log error:", logError);
        }
      }
    } catch (logErr) {
      console.error("Activity log insertion exception:", logErr);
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
      "Unexpected error in request-door-open:",
      error,
    );

    return new Response(
      JSON.stringify({
        success: false,
        error: "ACCESS_NOT_ALLOWED",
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
