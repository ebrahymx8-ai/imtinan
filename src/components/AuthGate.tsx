'use client';

import React, { useState } from 'react';
import { useAuth } from './AuthProvider';

type AuthTab = 'quick' | 'signin' | 'signup';

export function AuthGate({ subtitle }: { subtitle?: string }) {
  const { firebaseReady, authError, clearError, quickSignIn, signInWithEmail, signUpWithEmail } = useAuth();
  const [tab, setTab] = useState<AuthTab>('quick');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (tab === 'quick') {
        await quickSignIn(name, email);
      } else if (tab === 'signin') {
        await signInWithEmail(email, password);
      } else {
        await signUpWithEmail(name, email, password);
      }
    } finally {
      setSubmitting(false);
    }
  }

  function switchTab(next: AuthTab) {
    clearError();
    setTab(next);
  }

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="brand-emblem auth-emblem">
            <img src="/assets/icon.svg" alt="أيقونة امتنان" className="brand-icon-img" />
          </div>
          <div>
            <div className="title-row">
              <h1 className="app-title">امتنان</h1>
              <span className="sparkle-pill">مزامنة سحابية ✨</span>
            </div>
            <p className="today-date">
              {subtitle || 'سجّلي دخولكِ لحفظ عاداتكِ اليومية لحظياً ومشاركة إنجازكِ'}
            </p>
          </div>
        </div>

        {!firebaseReady && (
          <div className="cloud-config-notice" role="status">
            <strong>تنبيه الإعداد السحابي:</strong> لم يتم ضبط متغيرات{' '}
            <code>NEXT_PUBLIC_FIREBASE_*</code> بعد في <code>.env.local</code> أو Vercel — يعمل
            التطبيق حالياً بوضع المعاينة المحلية حتى إضافة مفاتيح Firebase.
          </div>
        )}

        <div className="mode-tabs auth-tabs" role="tablist">
          <button
            type="button"
            className={`mode-tab ${tab === 'quick' ? 'active' : ''}`}
            onClick={() => switchTab('quick')}
          >
            دخول سريع ✨
          </button>
          <button
            type="button"
            className={`mode-tab ${tab === 'signin' ? 'active' : ''}`}
            onClick={() => switchTab('signin')}
          >
            تسجيل دخول
          </button>
          <button
            type="button"
            className={`mode-tab ${tab === 'signup' ? 'active' : ''}`}
            onClick={() => switchTab('signup')}
          >
            حساب جديد
          </button>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          {(tab === 'quick' || tab === 'signup') && (
            <div className="form-group">
              <label htmlFor="authName" className="form-label">
                الاسم
              </label>
              <input
                id="authName"
                type="text"
                className="form-input"
                placeholder="مثال: سارة، امتنان، نورة..."
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={40}
                autoComplete="name"
              />
            </div>
          )}

          <div className="form-group">
            <label htmlFor="authEmail" className="form-label">
              البريد الإلكتروني
            </label>
            <input
              id="authEmail"
              type="email"
              className="form-input"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              dir="ltr"
              autoComplete="email"
            />
          </div>

          {(tab === 'signin' || tab === 'signup') && (
            <div className="form-group">
              <label htmlFor="authPassword" className="form-label">
                كلمة المرور
              </label>
              <input
                id="authPassword"
                type="password"
                className="form-input"
                placeholder="6 أحرف على الأقل"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                dir="ltr"
                autoComplete={tab === 'signin' ? 'current-password' : 'new-password'}
              />
            </div>
          )}

          {authError && (
            <div className="auth-error-box" role="alert">
              ⚠️ {authError}
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-full auth-submit-btn" disabled={submitting}>
            {submitting
              ? 'جاري الدخول...'
              : tab === 'quick'
                ? 'دخول سريع إلى امتنان 🌸'
                : tab === 'signin'
                  ? 'تسجيل الدخول ✨'
                  : 'إنشاء حساب والبدء 🎀'}
          </button>
        </form>

        <p className="auth-hint">
          {tab === 'quick'
            ? 'الدخول السريع يحفظ اسمكِ وبريدكِ في السحابة مباشرة لمتابعة مهامكِ لحظياً.'
            : 'يُمنح حساب الليدر صلاحية لوحة المتابعة تلقائياً عبر البريد المحدد أو حقل role في Firestore.'}
        </p>
      </div>
    </div>
  );
}
