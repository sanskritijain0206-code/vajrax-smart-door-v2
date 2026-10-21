import * as SecureStore from 'expo-secure-store';

// ==========================================
// Admin Session Keys & Types
// ==========================================
const SESSION_TOKEN_KEY = 'vajrax_admin_session_token';
const SESSION_EXPIRY_KEY = 'vajrax_admin_session_expiry';
const ADMIN_ID_KEY = 'vajrax_admin_id';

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

  const sessionToken = await SecureStore.getItemAsync(
    SESSION_TOKEN_KEY,
  );

  const expiresAt = await SecureStore.getItemAsync(
    SESSION_EXPIRY_KEY,
  );

  const adminId = await SecureStore.getItemAsync(
    ADMIN_ID_KEY,
  );

  if (!sessionToken || !expiresAt || !adminId) {
    return null;
  }

  const expiryTime = new Date(expiresAt).getTime();

  if (Number.isNaN(expiryTime)) {
    console.log('SESSION: invalid expiry date');
    await clearAdminSession();
    return null;
  }

  if (expiryTime <= Date.now()) {
    console.log('SESSION: saved session has expired');
    await clearAdminSession();
    return null;
  }

  console.log('SESSION: valid saved session found');

  return {
    sessionToken,
    expiresAt,
    adminId,
  };
}

export async function clearAdminSession() {
  console.log('SESSION: clearing admin session');

  await SecureStore.deleteItemAsync(SESSION_TOKEN_KEY);
  await SecureStore.deleteItemAsync(SESSION_EXPIRY_KEY);
  await SecureStore.deleteItemAsync(ADMIN_ID_KEY);

  console.log('SESSION: admin session cleared');
}

// ==========================================
// Temporary User Session Keys & Functions
// Strict Isolation: Never uses or clears Admin keys
// ==========================================
const TEMP_SESSION_TOKEN_KEY = 'vajrax_temp_session_token';
const TEMP_SESSION_EXPIRY_KEY = 'vajrax_temp_session_expiry';
const TEMP_ACCESS_ID_KEY = 'vajrax_temp_access_id';
const TEMP_USER_NAME_KEY = 'vajrax_temp_user_name';

export type TemporarySession = {
  sessionToken: string;
  expiresAt: string;
  accessId: string;
  name: string;
};

export async function saveTemporarySession(
  sessionToken: string,
  expiresAt: string,
  accessId: string,
  name: string,
) {
  console.log('TEMP_SESSION: saving temporary session');

  await SecureStore.setItemAsync(
    TEMP_SESSION_TOKEN_KEY,
    sessionToken,
  );

  await SecureStore.setItemAsync(
    TEMP_SESSION_EXPIRY_KEY,
    expiresAt,
  );

  await SecureStore.setItemAsync(
    TEMP_ACCESS_ID_KEY,
    accessId,
  );

  await SecureStore.setItemAsync(
    TEMP_USER_NAME_KEY,
    name || '',
  );

  console.log('TEMP_SESSION: temporary session saved successfully');
}

export async function getTemporarySession(): Promise<TemporarySession | null> {
  console.log('TEMP_SESSION: reading saved temporary session');

  const sessionToken = await SecureStore.getItemAsync(
    TEMP_SESSION_TOKEN_KEY,
  );

  const expiresAt = await SecureStore.getItemAsync(
    TEMP_SESSION_EXPIRY_KEY,
  );

  const accessId = await SecureStore.getItemAsync(
    TEMP_ACCESS_ID_KEY,
  );

  const name = (await SecureStore.getItemAsync(
    TEMP_USER_NAME_KEY,
  )) || accessId || '';

  if (!sessionToken || !expiresAt || !accessId) {
    return null;
  }

  const expiryTime = new Date(expiresAt).getTime();

  if (Number.isNaN(expiryTime) || expiryTime <= Date.now()) {
    console.log('TEMP_SESSION: temporary session expired or invalid');
    await clearTemporarySession();
    return null;
  }

  return {
    sessionToken,
    expiresAt,
    accessId,
    name,
  };
}

export async function clearTemporarySession() {
  console.log('TEMP_SESSION: clearing temporary session');

  await SecureStore.deleteItemAsync(TEMP_SESSION_TOKEN_KEY);
  await SecureStore.deleteItemAsync(TEMP_SESSION_EXPIRY_KEY);
  await SecureStore.deleteItemAsync(TEMP_ACCESS_ID_KEY);
  await SecureStore.deleteItemAsync(TEMP_USER_NAME_KEY);

  console.log('TEMP_SESSION: temporary session cleared');
}
