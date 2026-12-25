import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type User
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/calendar.events'
] as const;

let appInstance: FirebaseApp | null = null;
// Strictly IN-MEMORY ONLY access token cache (never localStorage or sessionStorage)
let cachedAccessToken: string | null = null;
let cachedTokenExpiresAt = 0;

function getFirebaseApp(): FirebaseApp {
  if (appInstance) return appInstance;
  appInstance = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  return appInstance;
}

function getFirebaseAuth() {
  return getAuth(getFirebaseApp());
}

export interface WorkspaceAuthState {
  user: User | null;
  hasToken: boolean;
  email: string | null;
  displayName: string | null;
}

export function initWorkspaceAuth(onChange: (state: WorkspaceAuthState) => void): () => void {
  const auth = getFirebaseAuth();
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedAccessToken = null;
      cachedTokenExpiresAt = 0;
      onChange({ user: null, hasToken: false, email: null, displayName: null });
      return;
    }
    const tokenValid = Boolean(cachedAccessToken && Date.now() < cachedTokenExpiresAt - 60_000);
    onChange({
      user,
      hasToken: tokenValid,
      email: user.email,
      displayName: user.displayName
    });
  });
}

export function getCachedWorkspaceAccessToken(): string | null {
  if (cachedAccessToken && Date.now() < cachedTokenExpiresAt - 60_000) {
    return cachedAccessToken;
  }
  return null;
}

export async function signInWithGoogleWorkspace(): Promise<WorkspaceAuthState> {
  const auth = getFirebaseAuth();
  const provider = new GoogleAuthProvider();
  for (const scope of WORKSPACE_SCOPES) {
    provider.addScope(scope);
  }
  provider.setCustomParameters({ prompt: 'select_account' });

  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const token = credential?.accessToken || null;
  if (!token) {
    throw new Error('Google sign-in completed but no Workspace access token was returned. Please grant the requested permissions and try again.');
  }
  cachedAccessToken = token;
  cachedTokenExpiresAt = Date.now() + 55 * 60 * 1000;
  return {
    user: result.user,
    hasToken: true,
    email: result.user.email,
    displayName: result.user.displayName
  };
}

export async function signOutGoogleWorkspace(): Promise<void> {
  const auth = getFirebaseAuth();
  cachedAccessToken = null;
  cachedTokenExpiresAt = 0;
  await signOut(auth);
}

export class WorkspaceAuthRequiredError extends Error {
  public readonly status = 401;
  constructor(message = 'Please sign in with Google Workspace to continue.') {
    super(message);
    this.name = 'WorkspaceAuthRequiredError';
  }
}

export async function workspaceFetch<T = any>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getCachedWorkspaceAccessToken();
  if (!token) {
    throw new WorkspaceAuthRequiredError('Your Google Workspace session needs to be connected or refreshed.');
  }
  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(url, { ...options, headers });
  if (response.status === 401) {
    cachedAccessToken = null;
    cachedTokenExpiresAt = 0;
    throw new WorkspaceAuthRequiredError('Google Workspace access expired. Please click "Sign in with Google" to reconnect.');
  }
  const text = await response.text();
  let parsed: any = null;
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    parsed = { raw: text };
  }
  if (!response.ok) {
    const errMsg = parsed?.error?.message || parsed?.message || `Google API request failed (HTTP ${response.status}).`;
    throw new Error(errMsg);
  }
  return parsed as T;
}
