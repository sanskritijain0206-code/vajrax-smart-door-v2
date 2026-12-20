-- door_status: live door health + progress of one open command, for the app's dashboards.
-- Read-only. Requires a valid admin or temporary-user session token (the same token the
-- app already holds); guests can only see the door they are assigned to.
-- Called at POST /rest/v1/rpc/door_status, so it does not use Edge Function quota.

create or replace function public.door_status(
  p_session_token text,
  p_door_id uuid,
  p_command_id uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_hash        text;
  v_is_admin    boolean := false;
  v_temp_door   uuid;
  v_door        public.doors%rowtype;
  v_cmd         public.door_commands%rowtype;
  v_seen_secs   integer;
  v_cmd_json    jsonb := null;
begin
  if p_session_token is null or p_session_token = '' or p_door_id is null then
    return jsonb_build_object('success', false, 'error', 'SESSION_INVALID');
  end if;

  v_hash := encode(extensions.digest(p_session_token, 'sha256'), 'hex');

  select true into v_is_admin from public.verify_admin_session(v_hash) limit 1;
  if not coalesce(v_is_admin, false) then
    select t.door_id into v_temp_door from public.verify_temporary_session(v_hash) t limit 1;
    if not found then
      return jsonb_build_object('success', false, 'error', 'SESSION_INVALID');
    end if;
    if v_temp_door is not null and v_temp_door <> p_door_id then
      return jsonb_build_object('success', false, 'error', 'ACCESS_NOT_ALLOWED');
    end if;
  end if;

  select * into v_door from public.doors where id = p_door_id;
  if v_door.id is null then
    return jsonb_build_object('success', false, 'error', 'DOOR_NOT_FOUND');
  end if;

  v_seen_secs := case
    when v_door.last_heartbeat_at is null then null
    else greatest(0, floor(extract(epoch from (now() - v_door.last_heartbeat_at)))::int)
  end;

  if p_command_id is not null then
    select * into v_cmd from public.door_commands where id = p_command_id and door_id = p_door_id;
    if v_cmd.id is not null then
      v_cmd_json := jsonb_build_object(
        'id', v_cmd.id,
        -- A PENDING/CLAIMED command past its expiry will never run: report it as EXPIRED.
        'status', case
          when v_cmd.status in ('PENDING', 'CLAIMED') and v_cmd.expires_at <= now() then 'EXPIRED'
          else v_cmd.status end,
        'error', v_cmd.error,
        'executed_at', v_cmd.executed_at
      );
    end if;
  end if;

  return jsonb_build_object(
    'success', true,
    'door', jsonb_build_object(
      'name', v_door.name,
      -- Online = the board checked in within the last 30 s (it polls continuously).
      'online', v_seen_secs is not null and v_seen_secs <= 30,
      'last_seen_seconds', v_seen_secs,
      'remote_access_enabled', v_door.remote_access_enabled
    ),
    'command', v_cmd_json
  );
end;
$$;

revoke all on function public.door_status(text, uuid, uuid) from public;
grant execute on function public.door_status(text, uuid, uuid) to anon, authenticated, service_role;
