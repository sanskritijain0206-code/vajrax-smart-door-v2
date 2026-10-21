import * as SecureStore from 'expo-secure-store';

const SESSION_TOKEN_KEY =
  'vajrax_admin_session_token';

const SESSION_EXPIRY_KEY =
  'vajrax_admin_session_expiry';

const ADMIN_ID_KEY =
  'vajrax_admin_id';

export type AdminSession = {
  sessionToken: string;
  expiresAt: string;
  adminId: string;
};

export async function saveAdminSession(
  sessionToken: string,
  expiresAt: string,
  adminId: string,
) {
  console.log('SESSION: saving admin session');

  await SecureStore.setItemAsync(
    SESSION_TOKEN_KEY,
    sessionToken,
  );

  await SecureStore.setItemAsync(
    SESSION_EXPIRY_KEY,
    expiresAt,
  );

  await SecureStore.setItemAsync(
    ADMIN_ID_KEY,
    adminId,
  );

  console.log('SESSION: session saved successfully');
}

export async function getAdminSession(): Promise<AdminSession | null> {
  console.log('SESSION: reading saved session');

  const sessionToken =
    await SecureStore.getItemAsync(
      SESSION_TOKEN_KEY,
    );

  const expiresAt =
    await SecureStore.getItemAsync(
      SESSION_EXPIRY_KEY,
    );

  const adminId =
    await SecureStore.getItemAsync(
      ADMIN_ID_KEY,
    );

  console.log(
    'SESSION: token exists:',
    !!sessionToken,
  );

  console.log(
    'SESSION: expiry exists:',
    !!expiresAt,
  );

  console.log(
    'SESSION: admin exists:',
    !!adminId,
  );

  if (
    !sessionToken ||
    !expiresAt ||
    !adminId
  ) {
    console.log(
      'SESSION: no complete saved session',
    );

    return null;
  }

  const expiryTime =
    new Date(expiresAt).getTime();

  if (Number.isNaN(expiryTime)) {
    console.log(
      'SESSION: invalid expiry date',
    );

    await clearAdminSession();

    return null;
  }

  console.log(
    'SESSION: expiry:',
    expiresAt,
  );

  console.log(
    'SESSION: current time:',
    new Date().toISOString(),
  );

  if (expiryTime <= Date.now()) {
    console.log(
      'SESSION: saved session has expired',
    );

    await clearAdminSession();

    return null;
  }

  console.log(
    'SESSION: valid saved session found',
  );

  return {
    sessionToken,
    expiresAt,
    adminId,
  };
}

export async function clearAdminSession() {
  console.log(
    'SESSION: clearing admin session',
  );

  await SecureStore.deleteItemAsync(
    SESSION_TOKEN_KEY,
  );

  await SecureStore.deleteItemAsync(
    SESSION_EXPIRY_KEY,
  );

  await SecureStore.deleteItemAsync(
    ADMIN_ID_KEY,
  );

  console.log(
    'SESSION: admin session cleared',
  );
}
