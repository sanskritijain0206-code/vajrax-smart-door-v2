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

    // Authenticate Admin
    const authorization = req.headers.get("Authorization");
    if (!authorization) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Missing authorization",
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
    if (parts.length !== 2 || parts[0] !== "Bearer" || !parts[1]) {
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

    const adminToken = parts[1];
    const tokenHash = await sha256(adminToken);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: adminData, error: adminError } = await supabase.rpc(
      "verify_admin_session",
      {
        p_token_hash: tokenHash,
      },
    );

    if (adminError || !adminData || adminData.length === 0) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Unauthorized: Invalid or expired admin session",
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

    const adminUuid = adminData[0].admin_uuid;
    const body = await req.json();
    const action = body.action;

    // ACTION: CREATE
    if (action === "create") {
      let { name, access_id, passcode, start_time, end_time } = body;
      const door_id = body.door_id || "2ee86422-92d3-4354-82a5-183c0551d68b";

      if (!name || typeof name !== "string" || name.trim() === "") {
        return new Response(
          JSON.stringify({ success: false, error: "Name is required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      // Auto-generate internal unique identifier if not provided
      if (!access_id || typeof access_id !== "string" || access_id.trim() === "") {
        const rand = crypto.randomUUID().replace(/-/g, "").substring(0, 8).toUpperCase();
        access_id = `TMP_${rand}`;
      }

      if (!passcode || typeof passcode !== "string" || passcode.length < 4) {
        return new Response(
          JSON.stringify({ success: false, error: "Passcode must be at least 4 characters" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      const startDate = new Date(start_time);
      const endDate = new Date(end_time);

      if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
        return new Response(
          JSON.stringify({ success: false, error: "Invalid date format for start or end time" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      if (endDate <= startDate) {
        return new Response(
          JSON.stringify({ success: false, error: "End time must be after start time" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      if (endDate.getTime() <= Date.now()) {
        return new Response(
          JSON.stringify({ success: false, error: "Access window has already ended" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      // Maximum access window: 30 days
      const maxWindowMs = 30 * 24 * 60 * 60 * 1000;
      if (endDate.getTime() - startDate.getTime() > maxWindowMs) {
        return new Response(
          JSON.stringify({ success: false, error: "Access window cannot exceed 30 days" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      const { data: createResult, error: createError } = await supabase.rpc(
        "create_temporary_user",
        {
          p_admin_id: adminUuid,
          p_door_id: door_id,
          p_name: name.trim(),
          p_access_id: access_id.trim(),
          p_passcode: passcode,
          p_start_time: startDate.toISOString(),
          p_end_time: endDate.toISOString(),
        },
      );

      if (createError) {
        console.error("Create temporary user RPC error:", createError);
        return new Response(
          JSON.stringify({ success: false, error: "Database error creating temporary access" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      if (!createResult?.success) {
        return new Response(
          JSON.stringify({ success: false, error: createResult?.error || "Failed to create access" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      // Log TEMPORARY_ACCESS_CREATED
      await supabase.from("activity_logs").insert({
        admin_id: adminUuid,
        temporary_user_id: createResult.id,
        door_id: door_id,
        event_type: "TEMPORARY_ACCESS_CREATED",
        status: "CREATED",
        metadata: {
          name: name.trim(),
          access_id: access_id.trim(),
          start_time: startDate.toISOString(),
          end_time: endDate.toISOString(),
        },
      });

      return new Response(
        JSON.stringify({
          success: true,
          user: {
            id: createResult.id,
            name: createResult.name,
            access_id: createResult.access_id,
            start_time: createResult.start_time,
            end_time: createResult.end_time,
            status: createResult.status,
          },
          message: "Temporary access created successfully",
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // ACTION: LIST
    if (action === "list") {
      const now = new Date().toISOString();

      // Automatically transition any expired active/pending users
      await supabase
        .from("temporary_users")
        .update({ status: "EXPIRED", is_active: false, updated_at: now })
        .in("status", ["PENDING", "ACTIVE"])
        .lte("access_expires_at", now);

      const { data: users, error: listError } = await supabase
        .from("temporary_users")
        .select(`
          id,
          name,
          access_id,
          temporary_id,
          status,
          start_time,
          access_starts_at,
          end_time,
          access_expires_at,
          created_at,
          is_active
        `)
        .order("created_at", { ascending: false });

      if (listError) {
        console.error("List temporary users error:", listError);
        return new Response(
          JSON.stringify({ success: false, error: "Failed to fetch temporary users" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      const mappedUsers = (users || []).map((u) => ({
        id: u.id,
        name: u.name,
        access_id: u.access_id || u.temporary_id,
        status: u.status,
        start_time: u.start_time || u.access_starts_at,
        end_time: u.end_time || u.access_expires_at,
        created_at: u.created_at,
      }));

      return new Response(
        JSON.stringify({
          success: true,
          users: mappedUsers,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // ACTION: REVOKE
    if (action === "revoke") {
      const { user_id } = body;
      if (!user_id) {
        return new Response(
          JSON.stringify({ success: false, error: "user_id is required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      const now = new Date().toISOString();

      // Update temporary_users
      const { data: updatedUser, error: updateError } = await supabase
        .from("temporary_users")
        .update({ status: "REVOKED", is_active: false, updated_at: now })
        .eq("id", user_id)
        .select("id, name, access_id, temporary_id")
        .maybeSingle();

      if (updateError || !updatedUser) {
        return new Response(
          JSON.stringify({ success: false, error: "User not found or update failed" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      // Invalidate all active sessions for this user immediately
      await supabase
        .from("temporary_sessions")
        .update({ revoked_at: now })
        .eq("temporary_user_id", user_id)
        .is("revoked_at", null);

      // Log TEMPORARY_ACCESS_REVOKED
      await supabase.from("activity_logs").insert({
        admin_id: adminUuid,
        temporary_user_id: user_id,
        event_type: "TEMPORARY_ACCESS_REVOKED",
        status: "REVOKED",
        metadata: {
          access_id: updatedUser.access_id || updatedUser.temporary_id,
          name: updatedUser.name,
        },
      });

      return new Response(
        JSON.stringify({ success: true, message: "Temporary access revoked successfully" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // ACTION: DISABLE
    if (action === "disable") {
      const { user_id } = body;
      if (!user_id) {
        return new Response(
          JSON.stringify({ success: false, error: "user_id is required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      const now = new Date().toISOString();

      // Update temporary_users
      const { data: updatedUser, error: updateError } = await supabase
        .from("temporary_users")
        .update({ status: "DISABLED", is_active: false, updated_at: now })
        .eq("id", user_id)
        .select("id, name, access_id, temporary_id")
        .maybeSingle();

      if (updateError || !updatedUser) {
        return new Response(
          JSON.stringify({ success: false, error: "User not found or update failed" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      // Invalidate all active sessions for this user immediately
      await supabase
        .from("temporary_sessions")
        .update({ revoked_at: now })
        .eq("temporary_user_id", user_id)
        .is("revoked_at", null);

      // Log TEMPORARY_ACCESS_DISABLED
      await supabase.from("activity_logs").insert({
        admin_id: adminUuid,
        temporary_user_id: user_id,
        event_type: "TEMPORARY_ACCESS_DISABLED",
        status: "DISABLED",
        metadata: {
          access_id: updatedUser.access_id || updatedUser.temporary_id,
          name: updatedUser.name,
        },
      });

      return new Response(
        JSON.stringify({ success: true, message: "Temporary access disabled successfully" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // ACTION: LOGS
    if (action === "logs") {
      const { data: logs, error: logsError } = await supabase
        .from("activity_logs")
        .select(`
          id,
          event_type,
          status,
          created_at,
          metadata,
          admin_id,
          temporary_user_id
        `)
        .order("created_at", { ascending: false })
        .limit(50);

      if (logsError) {
        return new Response(
          JSON.stringify({ success: false, error: "Failed to fetch logs" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      return new Response(
        JSON.stringify({ success: true, logs: logs || [] }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    return new Response(
      JSON.stringify({ success: false, error: "Invalid action" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    console.error("Unexpected error in temporary access manage:", error);
    return new Response(
      JSON.stringify({ success: false, error: "Invalid request" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
