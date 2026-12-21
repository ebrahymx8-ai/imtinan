'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  type User
} from 'firebase/auth';
import { getFirebaseAuth, isFirebaseConfigured, isLeaderEmail } from '@/lib/firebase';
import {
  subscribeUserProfile,
  upsertUserProfile,
  type UserProfileDoc
} from '@/lib/firestore-sync';

const LOCAL_PROFILE_KEY = 'imtinan_local_profile_v1';

interface AuthContextValue {
  firebaseReady: boolean;
  loading: boolean;
  user: User | null;
  profile: UserProfileDoc | null;
  isLeader: boolean;
  authError: string | null;
  clearError: () => void;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<boolean>;
  quickSignIn: (name: string, email: string) => Promise<boolean>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function translateFirebaseError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: string }).code || '')
      : '';

  switch (code) {
    case 'auth/invalid-email':
      return 'صيغة البريد الإلكتروني غير صحيحة.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
    case 'auth/email-already-in-use':
      return 'هذا البريد الإلكتروني مسجل مسبقاً — جرّبي تسجيل الدخول.';
    case 'auth/weak-password':
      return 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.';
    case 'auth/operation-not-allowed':
      return 'طريقة الدخول هذه غير مفعّلة في Firebase Console (فعّلي Email/Password و Anonymous من Authentication).';
    case 'auth/network-request-failed':
      return 'تعذّر الاتصال بالإنترنت، يرجى المحاولة مرة أخرى.';
    case 'auth/api-key-not-valid.-please-pass-a-valid-api-key.':
    case 'auth/invalid-api-key':
      return 'مفتاح Firebase API غير صالح أو مقيّد في Google Cloud — يرجى نسخ Web API Key الصحيح لمشروع imtinan-5574d وتحديث NEXT_PUBLIC_FIREBASE_API_KEY في Vercel.';
    case 'auth/too-many-requests':
      return 'محاولات كثيرة متكررة، يرجى الانتظار قليلاً ثم المحاولة.';
    default:
      return err instanceof Error && err.message
        ? err.message
        : 'حدث خطأ أثناء تسجيل الدخول، حاولي مرة أخرى.';
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const firebaseReady = isFirebaseConfigured();
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileDoc | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const clearError = useCallback(() => setAuthError(null), []);

  useEffect(() => {
    if (!firebaseReady) {
      // Load local fallback profile if user signed in while Firebase env vars are not yet configured
      try {
        const raw = window.localStorage.getItem(LOCAL_PROFILE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as UserProfileDoc;
          setProfile(parsed);
        }
      } catch {
        // Ignore storage error
      }
      setLoading(false);
      return;
    }

    const auth = getFirebaseAuth();
    if (!auth) {
      setLoading(false);
      return;
    }

    let unsubscribeProfile: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);

      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = null;
      }

      if (!fbUser) {
        setProfile(null);
        setLoading(false);
        return;
      }

      unsubscribeProfile = subscribeUserProfile(
        fbUser.uid,
        (docProfile) => {
          if (docProfile) {
            setProfile(docProfile);
            setLoading(false);
          } else {
            // Auto-create user profile if authenticated user doesn't have one yet
            const fallbackEmail = fbUser.email || '';
            const fallbackName = fbUser.displayName || fallbackEmail.split('@')[0] || 'مشتركة امتنان';
            upsertUserProfile({
              uid: fbUser.uid,
              name: fallbackName,
              email: fallbackEmail
            })
              .then((created) => {
                setProfile(created);
                setLoading(false);
              })
              .catch(() => {
                setProfile({
                  uid: fbUser.uid,
                  name: fallbackName,
                  email: fallbackEmail,
                  role: isLeaderEmail(fallbackEmail) ? 'leader' : 'member',
                  createdAtMs: Date.now(),
                  updatedAtMs: Date.now()
                });
                setLoading(false);
              });
          }
        },
        () => {
          setLoading(false);
        }
      );
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) unsubscribeProfile();
    };
  }, [firebaseReady]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      setAuthError(null);
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !password) {
        setAuthError('يرجى إدخال البريد الإلكتروني وكلمة المرور.');
        return false;
      }

      if (!firebaseReady) {
        const localDoc: UserProfileDoc = {
          uid: `local_${cleanEmail.replace(/[^a-z0-9]/gi, '_')}`,
          name: cleanEmail.split('@')[0] || 'مشتركة امتنان',
          email: cleanEmail,
          role: isLeaderEmail(cleanEmail) ? 'leader' : 'member',
          createdAtMs: Date.now(),
          updatedAtMs: Date.now()
        };
        window.localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(localDoc));
        setProfile(localDoc);
        return true;
      }

      const auth = getFirebaseAuth();
      if (!auth) return false;
      try {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        const created = await upsertUserProfile({
          uid: cred.user.uid,
          name: cred.user.displayName || cleanEmail.split('@')[0] || 'مشتركة امتنان',
          email: cred.user.email || cleanEmail
        });
        setProfile(created);
        return true;
      } catch (err) {
        setAuthError(translateFirebaseError(err));
        return false;
      }
    },
    [firebaseReady]
  );

  const signUpWithEmail = useCallback(
    async (name: string, email: string, password: string): Promise<boolean> => {
      setAuthError(null);
      const cleanName = name.trim();
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanName || !cleanEmail || password.length < 6) {
        setAuthError('يرجى إدخال الاسم، البريد الإلكتروني، وكلمة مرور من 6 أحرف على الأقل.');
        return false;
      }

      if (!firebaseReady) {
        const localDoc: UserProfileDoc = {
          uid: `local_${cleanEmail.replace(/[^a-z0-9]/gi, '_')}`,
          name: cleanName,
          email: cleanEmail,
          role: isLeaderEmail(cleanEmail) ? 'leader' : 'member',
          createdAtMs: Date.now(),
          updatedAtMs: Date.now()
        };
        window.localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(localDoc));
        setProfile(localDoc);
        return true;
      }

      const auth = getFirebaseAuth();
      if (!auth) return false;
      try {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
        const created = await upsertUserProfile({
          uid: cred.user.uid,
          name: cleanName,
          email: cleanEmail
        });
        setProfile(created);
        return true;
      } catch (err) {
        setAuthError(translateFirebaseError(err));
        return false;
      }
    },
    [firebaseReady]
  );

  const quickSignIn = useCallback(
    async (name: string, email: string): Promise<boolean> => {
      setAuthError(null);
      const cleanName = name.trim();
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanName || !cleanEmail) {
        setAuthError('يرجى كتابة الاسم والبريد الإلكتروني للدخول السريع.');
        return false;
      }

      if (!firebaseReady) {
        const localDoc: UserProfileDoc = {
          uid: `local_${cleanEmail.replace(/[^a-z0-9]/gi, '_')}`,
          name: cleanName,
          email: cleanEmail,
          role: isLeaderEmail(cleanEmail) ? 'leader' : 'member',
          createdAtMs: Date.now(),
          updatedAtMs: Date.now()
        };
        window.localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(localDoc));
        setProfile(localDoc);
        return true;
      }

      const auth = getFirebaseAuth();
      if (!auth) return false;
      try {
        const cred = await signInAnonymously(auth);
        await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
        const created = await upsertUserProfile({
          uid: cred.user.uid,
          name: cleanName,
          email: cleanEmail
        });
        setProfile(created);
        return true;
      } catch (err) {
        setAuthError(translateFirebaseError(err));
        return false;
      }
    },
    [firebaseReady]
  );

  const signOut = useCallback(async () => {
    setAuthError(null);
    if (!firebaseReady) {
      window.localStorage.removeItem(LOCAL_PROFILE_KEY);
      setProfile(null);
      return;
    }
    const auth = getFirebaseAuth();
    if (auth) {
      await firebaseSignOut(auth);
    }
    setProfile(null);
    setUser(null);
  }, [firebaseReady]);

  const isLeader = Boolean(
    profile && (profile.role === 'leader' || isLeaderEmail(profile.email))
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      firebaseReady,
      loading,
      user,
      profile,
      isLeader,
      authError,
      clearError,
      signInWithEmail,
      signUpWithEmail,
      quickSignIn,
      signOut
    }),
    [
      firebaseReady,
      loading,
      user,
      profile,
      isLeader,
      authError,
      clearError,
      signInWithEmail,
      signUpWithEmail,
      quickSignIn,
      signOut
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
