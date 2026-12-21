'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/AuthProvider';
import { AuthGate } from '@/components/AuthGate';
import { LeaderDashboard } from '@/components/LeaderDashboard';

export default function LeaderPage() {
  const { loading, profile, isLeader, signOut } = useAuth();

  if (loading) {
    return (
      <div className="loading-shell">
        <div className="loading-spinner" />
        <p>جاري التحقق من صلاحيات الليدر...</p>
      </div>
    );
  }

  if (!profile) {
    return <AuthGate subtitle="سجّلي الدخول بحساب الليدر لفتح لوحة المتابعة المباشرة 👑" />;
  }

  if (!isLeader) {
    return (
      <div className="app-shell">
        <div className="access-denied-card">
          <div style={{ fontSize: '2.6rem' }} aria-hidden="true">
            🔒
          </div>
          <h1 className="modal-title" style={{ fontSize: '1.35rem' }}>
            هذه الصفحة مخصصة لحساب الليدر فقط
          </h1>
          <p className="drawer-hint" style={{ fontSize: '0.92rem', lineHeight: 1.7 }}>
            حسابكِ الحالي ({profile.email || profile.name}) مسجّل بصلاحية <strong>مشتركة</strong>.
            للدخول إلى لوحة الليدر، سجّلي الدخول بالبريد المحدد في{' '}
            <code>NEXT_PUBLIC_LEADER_EMAIL</code> أو عيّني <code>role: &apos;leader&apos;</code> في
            Firestore.
          </p>
          <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', justifyContent: 'center' }}>
            <Link href="/" className="btn btn-primary" style={{ textDecoration: 'none' }}>
              العودة إلى صفحة مهامي 🌸
            </Link>
            <button type="button" className="btn btn-soft" onClick={() => signOut()}>
              تسجيل الخروج وتبديل الحساب
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <LeaderDashboard />;
}
