'use client';

import React, { useEffect, useState } from 'react';
import { NameEntryGate } from '@/components/NameEntryGate';
import { ImtinanTracker } from '@/components/ImtinanTracker';
import {
  clearLocalMemberIdentity,
  loadLocalMemberIdentity,
  type LocalMemberIdentity
} from '@/lib/firestore-sync';

export default function HomePage() {
  const [hydrated, setHydrated] = useState(false);
  const [member, setMember] = useState<LocalMemberIdentity | null>(null);

  useEffect(() => {
    setMember(loadLocalMemberIdentity());
    setHydrated(true);
  }, []);

  if (!hydrated) {
    return (
      <div className="loading-shell">
        <div className="loading-spinner" />
        <p>جاري تحميل امتنان...</p>
      </div>
    );
  }

  if (!member) {
    return <NameEntryGate onEnter={(identity) => setMember(identity)} />;
  }

  return (
    <ImtinanTracker
      member={member}
      onRename={(updated) => setMember(updated)}
      onSwitchMember={() => {
        clearLocalMemberIdentity();
        setMember(null);
      }}
    />
  );
}
