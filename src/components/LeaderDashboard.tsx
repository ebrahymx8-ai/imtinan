'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useAuth } from './AuthProvider';
import {
  CORE_HABIT_TEMPLATES,
  createHabit,
  evaluateHabit,
  formatClockTime,
  formatCountdown,
  formatDurationFromMs,
  formatRelativeTimeAr,
  getDailyProgress,
  isHabitCompletedForDay,
  type ActivityLogEntry,
  type Habit
} from '@/lib/imtinan-logic';
import { HabitIcon } from '@/lib/icons';
import {
  leaderAddMemberNote,
  leaderClearMemberPunishment,
  subscribeAllMembers,
  subscribeMemberLogs,
  type UserProfileDoc
} from '@/lib/firestore-sync';

type FilterMode = 'all' | 'alerts' | 'punishments' | 'completed';

interface ToastItem {
  id: string;
  message: string;
}

export function LeaderDashboard() {
  const { firebaseReady, profile, signOut } = useAuth();
  const [members, setMembers] = useState<UserProfileDoc[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);
  const [now, setNow] = useState<number>(() => Date.now());
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [busyMap, setBusyMap] = useState<Record<string, boolean>>({});
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Logs modal state
  const [selectedLogsMember, setSelectedLogsMember] = useState<UserProfileDoc | null>(null);
  const [memberLogs, setMemberLogs] = useState<ActivityLogEntry[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const pushToast = (message: string) => {
    const id = `ltoast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  };

  // Real-time subscription to all members
  useEffect(() => {
    if (!firebaseReady) {
      setLoadingMembers(false);
      return;
    }

    setLoadingMembers(true);
    setFirestoreError(null);

    const unsub = subscribeAllMembers(
      (list) => {
        setMembers(list);
        setLoadingMembers(false);
      },
      (err) => {
        setFirestoreError(
          err.message ||
            'تعذّر قراءة بيانات المشتركين. تأكدي من رفع قواعد firestore.rules وتفعيل صلاحية الليدر.'
        );
        setLoadingMembers(false);
      }
    );

    return () => unsub();
  }, [firebaseReady]);

  // Live 1-second clock so countdowns and red expired alerts update dynamically
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Subscribe to selected member's real-time logs
  useEffect(() => {
    if (!selectedLogsMember || !firebaseReady) {
      setMemberLogs([]);
      return;
    }
    setLoadingLogs(true);
    const unsub = subscribeMemberLogs(
      selectedLogsMember.uid,
      (logs) => {
        setMemberLogs(logs);
        setLoadingLogs(false);
      },
      () => {
        setLoadingLogs(false);
      }
    );
    return () => unsub();
  }, [selectedLogsMember, firebaseReady]);

  // Enrich each member with live evaluated habits & alerts
  const enrichedMembers = useMemo(() => {
    return members.map((member) => {
      const summary = member.todaySummary;
      const habits: Habit[] =
        summary?.habits && summary.habits.length > 0
          ? summary.habits
          : CORE_HABIT_TEMPLATES.map((tpl) => createHabit(tpl, member.createdAtMs || now));
      const coffeeBanUntil = summary?.coffeeBanUntil ?? null;
      const progress = getDailyProgress(habits);
      const activePunishments = summary?.activePunishments || [];
      const leaderNotes = summary?.leaderNotes || [];

      let expiredCount = 0;
      let warningCount = 0;

      const evaluatedHabits = habits.map((habit) => {
        const ev = evaluateHabit(habit, now, { coffeeBanUntil });
        const completed = isHabitCompletedForDay(habit);
        const isRedAlert =
          !completed && (ev.phase === 'expired' || ev.phase === 'banned');
        if (isRedAlert) expiredCount += 1;
        if (!completed && ev.phase === 'warning') warningCount += 1;
        return { habit, ev, completed, isRedAlert };
      });

      return {
        member,
        habits: evaluatedHabits,
        progress,
        activePunishments,
        leaderNotes,
        expiredCount,
        warningCount,
        lastActivityText: summary?.lastActivityText || 'لا يوجد نشاط مسجّل اليوم بعد',
        lastActivityAt: summary?.lastActivityAt || member.updatedAtMs
      };
    });
  }, [members, now]);

  // KPIs
  const kpis = useMemo(() => {
    const totalMembers = enrichedMembers.length;
    const avgPct =
      totalMembers === 0
        ? 0
        : Math.round(
            enrichedMembers.reduce((sum, item) => sum + item.progress.percentage, 0) / totalMembers
          );
    const totalRedAlerts = enrichedMembers.reduce((sum, item) => sum + item.expiredCount, 0);
    const totalActivePunishments = enrichedMembers.reduce(
      (sum, item) => sum + item.activePunishments.length,
      0
    );
    return { totalMembers, avgPct, totalRedAlerts, totalActivePunishments };
  }, [enrichedMembers]);

  // Search & Filter
  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedMembers.filter((item) => {
      if (q) {
        const matchName = item.member.name.toLowerCase().includes(q);
        const matchEmail = item.member.email.toLowerCase().includes(q);
        if (!matchName && !matchEmail) return false;
      }
      if (filter === 'alerts') return item.expiredCount > 0 || item.warningCount > 0;
      if (filter === 'punishments') return item.activePunishments.length > 0;
      if (filter === 'completed') return item.progress.percentage === 100;
      return true;
    });
  }, [enrichedMembers, search, filter]);

  const handleClearPunishment = async (memberUid: string, punishmentId: string | 'ALL') => {
    if (!profile) return;
    const busyKey = `${memberUid}_${punishmentId}`;
    setBusyMap((prev) => ({ ...prev, [busyKey]: true }));
    try {
      await leaderClearMemberPunishment(memberUid, punishmentId, profile.name);
      pushToast(
        punishmentId === 'ALL'
          ? 'تم تصفير جميع عقوبات المشترك بنجاح ✨'
          : 'تمت إزالة العقوبة من سجل المشترك ✓'
      );
    } catch {
      pushToast('تعذّر تحديث العقوبة، يرجى التحقق من صلاحيات Firestore.');
    } finally {
      setBusyMap((prev) => ({ ...prev, [busyKey]: false }));
    }
  };

  const handleAddNote = async (e: React.FormEvent, memberUid: string) => {
    e.preventDefault();
    if (!profile) return;
    const text = (noteDrafts[memberUid] || '').trim();
    if (!text) return;

    const busyKey = `note_${memberUid}`;
    setBusyMap((prev) => ({ ...prev, [busyKey]: true }));
    try {
      await leaderAddMemberNote(memberUid, text, {
        name: profile.name,
        email: profile.email
      });
      setNoteDrafts((prev) => ({ ...prev, [memberUid]: '' }));
      pushToast('تم إرسال الملاحظة للمشترك لحظياً 💌');
    } catch {
      pushToast('تعذّر حفظ الملاحظة، يرجى المحاولة مرة أخرى.');
    } finally {
      setBusyMap((prev) => ({ ...prev, [busyKey]: false }));
    }
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        {/* Top Leader Account Bar */}
        {profile && (
          <div className="user-bar">
            <div className="user-bar-info">
              <span className="user-avatar-badge" aria-hidden="true">
                👑
              </span>
              <div>
                <div className="user-greeting">لوحة الليدر — {profile.name}</div>
                {profile.email && <div className="user-email-muted">{profile.email}</div>}
              </div>
              <span className="role-badge is-leader">👑 صلاحية الليدر</span>
              <span className={`sync-pill ${firebaseReady ? 'synced' : 'offline'}`}>
                <span className="sync-dot" aria-hidden="true" />
                {firebaseReady ? 'بث مباشر (onSnapshot) ☁️' : 'Firebase غير مضبوط بعد'}
              </span>
            </div>

            <div className="user-bar-actions">
              <Link href="/" className="leader-nav-link secondary-link">
                <span>🌸</span>
                <span>صفحة مهامي</span>
              </Link>
              <button type="button" className="pill-btn" onClick={() => signOut()}>
                تسجيل الخروج
              </button>
            </div>
          </div>
        )}

        {/* Brand Heading */}
        <div className="header-top">
          <div className="brand-group">
            <div className="brand-emblem">
              <img src="/assets/icon.svg" alt="أيقونة امتنان" className="brand-icon-img" />
            </div>
            <div className="brand-text">
              <div className="title-row">
                <h1 className="app-title">لوحة متابعة امتنان</h1>
                <span className="sparkle-pill">متابعة لحظية 👑</span>
              </div>
              <p className="today-date">
                متابعة التزام المشتركين في الماء، القهوة، المذاكرة، النوم، وسجل العقوبات مباشرةً
              </p>
            </div>
          </div>
        </div>
      </header>

      {!firebaseReady && (
        <div className="cloud-config-notice" style={{ marginBottom: '1.25rem' }}>
          <strong>تنبيه:</strong> يرجى إضافة متغيرات <code>NEXT_PUBLIC_FIREBASE_*</code> و{' '}
          <code>NEXT_PUBLIC_LEADER_EMAIL</code> في <code>.env.local</code> وVercel لتفعيل التحديث
          اللحظي بين جميع المشتركين.
        </div>
      )}

      {firestoreError && (
        <div className="auth-error-box" style={{ marginBottom: '1.25rem' }} role="alert">
          ⚠️ {firestoreError}
        </div>
      )}

      {/* KPI Summary Cards */}
      <section className="leader-kpi-grid" aria-label="ملخص المتابعة اليومية">
        <div className="kpi-card">
          <span className="kpi-label">إجمالي المشتركين</span>
          <span className="kpi-value">{kpis.totalMembers}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">متوسط الالتزام اليوم</span>
          <span className="kpi-value">{kpis.avgPct}%</span>
        </div>
        <div className={`kpi-card ${kpis.totalRedAlerts > 0 ? 'kpi-alert' : ''}`}>
          <span className="kpi-label">مهام منتهية / متأخرة</span>
          <span className="kpi-value">{kpis.totalRedAlerts}</span>
        </div>
        <div className={`kpi-card ${kpis.totalActivePunishments > 0 ? 'kpi-alert' : ''}`}>
          <span className="kpi-label">عقوبات نشطة حالياً</span>
          <span className="kpi-value">{kpis.totalActivePunishments}</span>
        </div>
      </section>

      {/* Search & Filter Toolbar */}
      <section className="leader-toolbar">
        <input
          type="search"
          className="form-input leader-search"
          placeholder="ابحث باسم المشترك أو البريد الإلكتروني..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <div className="leader-filters">
          {(
            [
              { key: 'all', label: `الكل (${enrichedMembers.length})` },
              { key: 'alerts', label: 'تنبيهات حمراء ⚠️' },
              { key: 'punishments', label: 'لديهم عقوبات 🎀' },
              { key: 'completed', label: 'مكتملون 100% 🎉' }
            ] as Array<{ key: FilterMode; label: string }>
          ).map((f) => (
            <button
              key={f.key}
              type="button"
              className={`filter-chip ${filter === f.key ? 'active' : ''}`}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </section>

      {/* Live Members Cards Grid */}
      <main>
        {loadingMembers ? (
          <div className="empty-state-card">جاري تحميل بيانات المشتركين لحظياً... 🌸</div>
        ) : filteredMembers.length === 0 ? (
          <div className="empty-state-card">
            {members.length === 0
              ? 'لا يوجد مشتركون مسجلون بعد — بمجرد تسجيل دخول أي مشترك ستظهر بطاقته هنا فوراً 🌸'
              : 'لا توجد نتائج مطابقة للبحث أو الفلتر المحدد.'}
          </div>
        ) : (
          <section className="members-grid" aria-label="بطاقات المشتركين">
            {filteredMembers.map((item) => {
              const {
                member,
                habits,
                progress,
                activePunishments,
                leaderNotes,
                expiredCount,
                lastActivityText,
                lastActivityAt
              } = item;

              return (
                <article
                  key={member.uid}
                  className={`member-card ${expiredCount > 0 ? 'has-red-alert' : ''}`}
                >
                  {/* Member Header */}
                  <div className="member-card-head">
                    <div className="member-identity">
                      <span className="user-avatar-badge" aria-hidden="true">
                        {(member.name || 'م').slice(0, 1)}
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <h2 className="member-name">
                          {member.name}{' '}
                          {member.role === 'leader' && (
                            <span className="role-badge is-leader">ليدر</span>
                          )}
                        </h2>
                        <p className="member-email">{member.email || 'دخول سريع'}</p>
                      </div>
                    </div>

                    <span
                      className={`member-pct-pill ${progress.percentage === 100 ? 'is-full' : ''}`}
                    >
                      {progress.percentage}% ({progress.completed}/{progress.total})
                    </span>
                  </div>

                  {/* Member Progress Bar */}
                  <div className="progress-track" style={{ height: '10px' }}>
                    <div className="progress-fill" style={{ width: `${progress.percentage}%` }} />
                  </div>

                  {/* Per-Habit Status Chips (Water, Coffee, Study, Sleep, Custom) */}
                  <div className="member-habits-grid">
                    {habits.map(({ habit, ev, completed, isRedAlert }) => {
                      const chipClass = [
                        'member-habit-chip',
                        completed ? 'chip-done' : '',
                        isRedAlert ? 'chip-alert' : '',
                        !completed && ev.phase === 'warning' ? 'chip-warning' : '',
                        ev.phase === 'sleeping' ? 'chip-sleeping' : ''
                      ]
                        .filter(Boolean)
                        .join(' ');

                      const stateBadge = completed
                        ? '✓ منجز'
                        : isRedAlert
                          ? '⚠️ تنبيه أحمر'
                          : ev.phase === 'warning'
                            ? '⏰ قارب الانتهاء'
                            : ev.phase === 'sleeping'
                              ? '🌙 نائمة'
                              : ev.phase === 'idle'
                                ? '⏳ لم تبدأ'
                                : '✨ جاري';

                      let detail = '';
                      if (habit.type === 'water') {
                        const cups = habit.cupsToday || 0;
                        const goal = habit.dailyGoal || 8;
                        detail = isRedAlert
                          ? `${cups}/${goal} أكواب • انتهت الساعة!`
                          : `${cups}/${goal} أكواب • متبقي ${formatCountdown(ev.remainingMs)}`;
                      } else if (habit.type === 'coffee') {
                        detail =
                          ev.phase === 'banned'
                            ? 'ممنوعة بعقوبة 3 أيام 🚫'
                            : completed
                              ? '1/1 تم أخذ كوب اليوم ☕'
                              : isRedAlert
                                ? 'انتهى موعد القهوة دون تسجيل!'
                                : `متبقي ${formatCountdown(ev.remainingMs)}`;
                      } else if (habit.type === 'study') {
                        detail = completed
                          ? `مكتمل (${habit.sessionsToday || 1} جلسة) 🎉`
                          : ev.phase === 'active'
                            ? `جلسة نشطة • متبقي ${formatCountdown(ev.remainingMs)}`
                            : isRedAlert
                              ? 'تم إيقاف الجلسة مبكراً!'
                              : 'لم تبدأ جلسة اليوم بعد';
                      } else if (habit.type === 'sleep') {
                        detail = completed
                          ? 'أتمّت 8 ساعات نوم بنجاح ☀️'
                          : ev.phase === 'sleeping'
                            ? `نائمة منذ ${formatDurationFromMs(ev.elapsedMs || 0)}`
                            : isRedAlert
                              ? 'تجاوزت موعد 1:30 ص أو استيقظت مبكراً!'
                              : `قبل النوم • متبقي ${formatCountdown(ev.remainingMs)}`;
                      } else {
                        detail = completed
                          ? 'تم الإنجاز ✓'
                          : isRedAlert
                            ? 'انتهى الوقت دون إنجاز!'
                            : `متبقي ${formatCountdown(ev.remainingMs)}`;
                      }

                      return (
                        <div key={habit.id} className={chipClass}>
                          <div className="member-habit-top">
                            <span className="member-habit-title">
                              <HabitIcon icon={habit.icon} size={15} />
                              <span>{habit.name}</span>
                            </span>
                            <span className="member-habit-state-icon">{stateBadge}</span>
                          </div>
                          <div className="member-habit-detail">{detail}</div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Last Activity */}
                  <div className="member-activity-box">
                    <span className="member-activity-text" title={lastActivityText}>
                      ⚡ {lastActivityText}
                    </span>
                    <span className="member-activity-time">
                      {formatRelativeTimeAr(lastActivityAt, now)}
                    </span>
                  </div>

                  {/* Active Punishments Log + Reset Controls */}
                  <div
                    className={`member-punishments-box ${activePunishments.length > 0 ? 'has-punishments' : ''}`}
                  >
                    <div className="member-box-head">
                      <span>🎀 سجل العقوبات النشطة ({activePunishments.length})</span>
                      {activePunishments.length > 0 && (
                        <button
                          type="button"
                          className="text-link-btn"
                          disabled={Boolean(busyMap[`${member.uid}_ALL`])}
                          onClick={() => handleClearPunishment(member.uid, 'ALL')}
                        >
                          تصفير الكل
                        </button>
                      )}
                    </div>

                    {activePunishments.length === 0 ? (
                      <p className="drawer-hint">لا توجد عقوبات نشطة على هذا المشترك ✨</p>
                    ) : (
                      activePunishments.map((pun) => (
                        <div key={pun.id} className="member-punishment-item">
                          <div style={{ minWidth: 0 }}>
                            <div>{pun.text}</div>
                            <div className="punishment-item-source">
                              السبب: {pun.habitName} • {formatClockTime(pun.createdAt)}
                            </div>
                          </div>
                          <button
                            type="button"
                            className="btn btn-soft btn-sm"
                            disabled={Boolean(busyMap[`${member.uid}_${pun.id}`])}
                            onClick={() => handleClearPunishment(member.uid, pun.id)}
                          >
                            إزالة ✓
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Leader Notes Section */}
                  <div className="member-punishments-box">
                    <div className="member-box-head">
                      <span>💌 ملاحظات الليدر ({leaderNotes.length})</span>
                    </div>

                    {leaderNotes.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                        {leaderNotes.slice(0, 2).map((note) => (
                          <div key={note.id} className="leader-note-bubble">
                            <span>{note.text}</span>
                            <span className="leader-note-time">
                              {formatRelativeTimeAr(note.createdAt, now)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <form
                      className="member-note-form"
                      onSubmit={(e) => handleAddNote(e, member.uid)}
                    >
                      <input
                        type="text"
                        className="form-input"
                        placeholder="أضف ملاحظة تشجيعية أو تنبيه..."
                        maxLength={140}
                        value={noteDrafts[member.uid] || ''}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({ ...prev, [member.uid]: e.target.value }))
                        }
                      />
                      <button
                        type="submit"
                        className="btn btn-primary btn-sm"
                        disabled={
                          Boolean(busyMap[`note_${member.uid}`]) ||
                          !(noteDrafts[member.uid] || '').trim()
                        }
                      >
                        إرسال
                      </button>
                    </form>
                  </div>

                  {/* Card Footer: Open Full Real-Time Logs */}
                  <div className="member-card-footer">
                    <button
                      type="button"
                      className="btn btn-soft btn-sm btn-full"
                      onClick={() => setSelectedLogsMember(member)}
                    >
                      📜 عرض سجل النشاط الكامل لحظياً
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </main>

      {/* Member Full Activity Logs Modal */}
      {selectedLogsMember && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedLogsMember(null);
          }}
        >
          <div className="modal-card logs-modal-card">
            <div className="modal-header">
              <h2 className="modal-title">سجل نشاط {selectedLogsMember.name} 📜</h2>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setSelectedLogsMember(null)}
                aria-label="إغلاق"
              >
                ✕
              </button>
            </div>
            <div className="modal-body">
              {loadingLogs ? (
                <p className="drawer-hint">جاري تحميل السجل اللحظي...</p>
              ) : memberLogs.length === 0 ? (
                <p className="drawer-hint">لا توجد سجلات نشاط مسجّلة لهذا المشترك بعد.</p>
              ) : (
                <div className="logs-modal-list">
                  {memberLogs.map((entry) => {
                    const isPunish =
                      entry.action.includes('punishment') ||
                      entry.action.includes('expired') ||
                      entry.action.includes('abort') ||
                      entry.action.includes('fail');
                    return (
                      <div key={entry.id} className={`log-row ${isPunish ? 'is-punish' : ''}`}>
                        <div className="log-message">{entry.message}</div>
                        <div className="log-time">{formatClockTime(entry.createdAtMs)}</div>
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setSelectedLogsMember(null)}
                >
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toasts */}
      <div className="toast-container" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="toast">
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}
