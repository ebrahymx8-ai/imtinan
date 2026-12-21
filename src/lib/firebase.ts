import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

function cleanEnv(value?: string): string {
  if (!value) return '';
  return value
    .replace(/[\r\n]/g, '')
    .trim()
    .replace(/^['"]+|['"]+$/g, '')
    .trim();
}

const IMTINAN_PROJECT_CONFIG = {
  authDomain: 'imtinan-5574d.firebaseapp.com',
  projectId: 'imtinan-5574d',
  storageBucket: 'imtinan-5574d.firebasestorage.app',
  messagingSenderId: '112058049305',
  appId: '1:112058049305:web:d392ac331df76806625b88'
} as const;

const envProjectId = cleanEnv(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID);
const useEnvProjectValues = envProjectId === IMTINAN_PROJECT_CONFIG.projectId;

export const firebaseConfig = {
  apiKey: cleanEnv(process.env.NEXT_PUBLIC_FIREBASE_API_KEY),
  authDomain:
    (useEnvProjectValues && cleanEnv(process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN)) ||
    IMTINAN_PROJECT_CONFIG.authDomain,
  projectId: IMTINAN_PROJECT_CONFIG.projectId,
  storageBucket:
    (useEnvProjectValues && cleanEnv(process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET)) ||
    IMTINAN_PROJECT_CONFIG.storageBucket,
  messagingSenderId:
    (useEnvProjectValues && cleanEnv(process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID)) ||
    IMTINAN_PROJECT_CONFIG.messagingSenderId,
  appId:
    (useEnvProjectValues && cleanEnv(process.env.NEXT_PUBLIC_FIREBASE_APP_ID)) ||
    IMTINAN_PROJECT_CONFIG.appId
};

export const LEADER_EMAIL = cleanEnv(process.env.NEXT_PUBLIC_LEADER_EMAIL).toLowerCase();

export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.authDomain &&
      firebaseConfig.projectId &&
      firebaseConfig.storageBucket &&
      firebaseConfig.messagingSenderId &&
      firebaseConfig.appId
  );
}

export function isLeaderEmail(email?: string | null): boolean {
  if (!email || !LEADER_EMAIL) return false;
  return email.trim().toLowerCase() === LEADER_EMAIL;
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;

export function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured()) return null;
  if (cachedApp) return cachedApp;
  cachedApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  return cachedApp;
}

export function getFirebaseAuth(): Auth | null {
  if (typeof window === 'undefined') return null;
  const app = getFirebaseApp();
  if (!app) return null;
  if (!cachedAuth) {
    cachedAuth = getAuth(app);
  }
  return cachedAuth;
}

export function getFirebaseDb(): Firestore | null {
  if (typeof window === 'undefined') return null;
  const app = getFirebaseApp();
  if (!app) return null;
  if (!cachedDb) {
    cachedDb = getFirestore(app);
  }
  return cachedDb;
}
