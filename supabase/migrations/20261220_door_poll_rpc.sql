-- door_poll: the door board's command check, as a Postgres function called through the
-- REST API (POST /rest/v1/rpc/door_poll) instead of the door-poll Edge Function.
-- Same behaviour as supabase/functions/door-poll: verify the device secret against its
-- SHA-256 hash, record a heartbeat, then claim the oldest unexpired PENDING command.
-- Why: the board polls every ~0.7 s, which used up the Free plan's 500K Edge Function
-- invocations; REST/RPC calls are not counted against that quota.

create or replace function public.door_poll(p_device_id text, p_device_secret text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now      timestamptz := now();
  v_door_id  uuid;
  v_hash     text;
  v_cmd_id   uuid;
  v_claimed  public.door_commands%rowtype;
begin
  if p_device_id is null or btrim(p_device_id) = '' or p_device_secret is null or p_device_secret = '' then
    return jsonb_build_object('success', false, 'error', 'Device credentials are required');
  end if;

  select d.id, d.device_secret_hash into v_door_id, v_hash
  from public.doors d
  where d.device_id = btrim(p_device_id);

  if v_door_id is null then
    return jsonb_build_object('success', false, 'error', 'Unknown device');
  end if;

  if encode(extensions.digest(p_device_secret, 'sha256'), 'hex') is distinct from v_hash then
    return jsonb_build_object('success', false, 'error', 'Invalid device credentials');
  end if;

  -- Heartbeat (written at most every 15 s to avoid a database write on every poll)
  update public.doors
  set is_online = true, last_heartbeat_at = v_now
  where id = v_door_id
    and (last_heartbeat_at is null or last_heartbeat_at < v_now - interval '15 seconds');

  select c.id into v_cmd_id
  from public.door_commands c
  where c.door_id = v_door_id and c.status = 'PENDING' and c.expires_at > v_now
  order by c.created_at asc
  limit 1;

  if v_cmd_id is null then
    return jsonb_build_object('success', true, 'command', null, 'message', 'No pending command');
  end if;

  update public.door_commands
  set status = 'CLAIMED', claimed_at = v_now
  where id = v_cmd_id and status = 'PENDING'
  returning * into v_claimed;

  if v_claimed.id is null then
    return jsonb_build_object('success', true, 'command', null, 'message', 'Command was already claimed');
  end if;

  return jsonb_build_object(
    'success', true,
    'command', jsonb_build_object(
      'id', v_claimed.id,
      'command', v_claimed.command,
      'status', v_claimed.status,
      'created_at', v_claimed.created_at,
      'expires_at', v_claimed.expires_at,
      'claimed_at', v_claimed.claimed_at
    ),
    'message', 'Command available'
  );
end;
$$;

-- Callable with the publishable key; access is gated by the device secret inside.
revoke all on function public.door_poll(text, text) from public;
grant execute on function public.door_poll(text, text) to anon, authenticated, service_role;
