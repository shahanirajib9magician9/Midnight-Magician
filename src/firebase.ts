import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  doc,
  getDocFromServer,
  type FirestoreSettings,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

// Firestore database config: keep pointing to the user's active Firestore DB even after Workspace OAuth config updates
const FIRESTORE_DB_ID = 'ai-studio-shahanirajiboffi-0fbf3934-1165-45f0-8de1-85b1b6acd131';
const hasDbInConfig = Boolean((firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId);

const firestoreConfig = hasDbInConfig
  ? firebaseConfig
  : {
      projectId: 'thin-forcaster-tmn89',
      appId: '1:186461683445:web:369e21943fcd424e878fbc',
      apiKey: import.meta.env.VITE_FIREBASE_DB_API_KEY || firebaseConfig.apiKey,
      authDomain: 'thin-forcaster-tmn89.firebaseapp.com',
      firestoreDatabaseId: FIRESTORE_DB_ID,
    };

const firestoreApp = getApps().some((a) => a.name === 'firestore-db')
  ? getApp('firestore-db')
  : initializeApp(firestoreConfig, 'firestore-db');

const targetDbId =
  (firestoreConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId || FIRESTORE_DB_ID;

// Authentication for Firestore must use the same Firebase project as the database.
export const adminAuth = getAuth(firestoreApp);
export const adminAuthConfigured = hasDbInConfig || Boolean(import.meta.env.VITE_FIREBASE_DB_API_KEY);

export const db = (() => {
  try {
    return initializeFirestore(
      firestoreApp,
      {
        experimentalForceLongPolling: true,
        experimentalLongPollingOptions: { timeoutSeconds: 8 },
        useFetchStreams: false,
        ignoreUndefinedProperties: true,
      } as FirestoreSettings,
      targetDbId
    );
  } catch {
    return getFirestore(firestoreApp, targetDbId);
  }
})();

// Read-only fallback reference to previous project (if active config migrated to a new projectId)
export const legacyDb = (() => {
  if ((firebaseConfig as { projectId?: string }).projectId === 'thin-forcaster-tmn89') {
    return null;
  }
  try {
    const legacyConfig = {
      projectId: 'thin-forcaster-tmn89',
      appId: '1:186461683445:web:369e21943fcd424e878fbc',
      apiKey: import.meta.env.VITE_FIREBASE_DB_API_KEY || firebaseConfig.apiKey,
      authDomain: 'thin-forcaster-tmn89.firebaseapp.com',
      firestoreDatabaseId: FIRESTORE_DB_ID,
    };
    const legacyApp = getApps().some((a) => a.name === 'legacy-firestore-db')
      ? getApp('legacy-firestore-db')
      : initializeApp(legacyConfig, 'legacy-firestore-db');
    return getFirestore(legacyApp, FIRESTORE_DB_ID);
  } catch {
    return null;
  }
})();

// Workspace OAuth App (uses firebase-applet-config.json provisioned with OAuth scopes)
const workspaceApp = getApps().some((a) => a.name === '[DEFAULT]')
  ? getApp()
  : initializeApp(firebaseConfig);

export const auth = getAuth(workspaceApp);

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/contacts.readonly',
];

export const googleProvider = new GoogleAuthProvider();
WORKSPACE_SCOPES.forEach((scope) => {
  googleProvider.addScope(scope);
});
googleProvider.setCustomParameters({
  prompt: 'consent',
});

// In-memory cache ONLY for Workspace OAuth access token (never localStorage/sessionStorage)
let isSigningIn = false;
let cachedWorkspaceToken: string | null = null;

export function initWorkspaceAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthCleared?: () => void
) {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedWorkspaceToken) {
        onAuthSuccess?.(user, cachedWorkspaceToken);
      } else if (!isSigningIn) {
        cachedWorkspaceToken = null;
        onAuthCleared?.();
      }
    } else {
      cachedWorkspaceToken = null;
      onAuthCleared?.();
    }
  });
}

export async function connectGoogleWorkspace(): Promise<{ user: User; accessToken: string }> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, googleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('গুগল অ্যাক্সেস টোকেন পাওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
    }
    cachedWorkspaceToken = credential.accessToken;
    return { user: result.user, accessToken: cachedWorkspaceToken };
  } finally {
    isSigningIn = false;
  }
}

export function getWorkspaceAccessToken(): string | null {
  return cachedWorkspaceToken;
}

export function clearWorkspaceAccessToken() {
  cachedWorkspaceToken = null;
}

export async function disconnectGoogleWorkspace() {
  cachedWorkspaceToken = null;
  await signOut(auth);
}

const cloudAdminGoogleProvider = new GoogleAuthProvider();
cloudAdminGoogleProvider.setCustomParameters({
  prompt: 'select_account',
});

function isInIframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

export function isStandalonePWA(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) {
      return true;
    }
    return Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  } catch {
    return false;
  }
}

const POPUP_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/operation-not-supported-in-this-environment',
  'auth/web-storage-unsupported',
  'auth/internal-error',
]);

export async function signInCloudAdminWithGoogle(): Promise<
  { status: 'signed_in'; user: User } | { status: 'redirecting' }
> {
  const canRedirect = !isInIframe();
  try {
    const result = await signInWithPopup(adminAuth, cloudAdminGoogleProvider);
    return { status: 'signed_in', user: result.user };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (canRedirect && (POPUP_FALLBACK_CODES.has(code) || (isStandalonePWA() && code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request' && code !== 'auth/unauthorized-domain' && code !== 'auth/network-request-failed'))) {
      await signInWithRedirect(adminAuth, cloudAdminGoogleProvider);
      return { status: 'redirecting' };
    }
    throw err;
  }
}

export async function resolveCloudAdminRedirectResult(): Promise<User | null> {
  if (!adminAuthConfigured || isInIframe()) return null;
  try {
    const result = await getRedirectResult(adminAuth);
    return result?.user || null;
  } catch {
    return null;
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errMessage = error instanceof Error ? error.message : String(error);
  const errCode = (error as { code?: string })?.code || '';
  const activeUser = adminAuth.currentUser || auth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: errMessage,
    authInfo: {
      userId: activeUser?.uid,
      email: activeUser?.email,
      emailVerified: activeUser?.emailVerified,
      isAnonymous: activeUser?.isAnonymous,
      tenantId: activeUser?.tenantId,
      providerInfo:
        activeUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  const lowerMsg = errMessage.toLowerCase();
  const isTransientNetworkError =
    errCode === 'unavailable' ||
    errCode === 'deadline-exceeded' ||
    errCode === 'aborted' ||
    errCode === 'cancelled' ||
    errCode === 'resource-exhausted' ||
    errCode === 'internal' ||
    errCode === 'unknown' ||
    lowerMsg.includes('offline') ||
    lowerMsg.includes("backend didn't respond") ||
    lowerMsg.includes('could not reach cloud firestore') ||
    lowerMsg.includes('failed to fetch') ||
    lowerMsg.includes('network');

  if (isTransientNetworkError || operationType === OperationType.GET || operationType === OperationType.LIST) {
    console.warn('Firestore notice:', JSON.stringify(errInfo));
    return errInfo;
  }

  console.error('Firestore Error:', JSON.stringify(errInfo));
  return errInfo;
}

let hasTestedConnection = false;

export async function testConnection() {
  if (hasTestedConnection) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  hasTestedConnection = true;
  try {
    await getDocFromServer(doc(db, 'home_tabs', 'intro'));
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    if (msg.includes('the client is offline') || msg.includes('offline') || msg.includes("backend didn't respond") || msg.includes('unavailable')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export async function loginWithGoogle() {
  return await signInWithPopup(auth, googleProvider);
}

export async function logoutUser() {
  cachedWorkspaceToken = null;
  return await signOut(auth);
}
