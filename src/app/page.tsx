'use client';

import React from 'react';
import { useAuth } from '@/components/AuthProvider';
import { AuthGate } from '@/components/AuthGate';
import { ImtinanTracker } from '@/components/ImtinanTracker';

export default function HomePage() {
  const { loading, profile } = useAuth();

  if (loading) {
    return (
      <div className="loading-shell">
        <div className="loading-spinner" />
        <p>جاري تحميل امتنان...</p>
      </div>
    );
  }

  if (!profile) {
    return <AuthGate />;
  }

  return <ImtinanTracker />;
}
