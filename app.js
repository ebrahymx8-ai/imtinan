(function () {
  'use strict';

  const L = window.ImtinanLogic;
  if (!L) {
    throw new Error('ImtinanLogic failed to load.');
  }

  /* ---------------------------------------------------------
   * Custom Crisp SVG Icons
   * --------------------------------------------------------- */
  const ICONS = {
    study: {
      label: 'المذاكرة',
      svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
        <path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H11v16H4.5A2.5 2.5 0 0 0 2 21.5V5.5z"/>
        <path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H13v16h6.5a2.5 2.5 0 0 1 2.5 2.5V5.5z"/>
        <path d="M6.5 7.5h2M6.5 11h2M15.5 7.5h2"/>
      </svg>`
    },
    coffee: {
      label: 'القهوة',
      svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
        <path d="M17 8h1.5a3.5 3.5 0 0 1 0 7H17"/>
        <path d="M4 8h13v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8z"/>
        <path d="M8 2.5c0 1.3 1 1.8 1 3M12 2.5c0 1.3 1 1.8 1 3"/>
      </svg>`
    },
    water: {
      label: 'الماء',
      svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 2.5s6.5 7.2 6.5 12a6.5 6.5 0 1 1-13 0c0-4.8 6.5-12 6.5-12z"/>
        <path d="M9.5 15.5a3 3 0 0 0 2.5 2.5"/>
      </svg>`
    },
    sleep: {
      label: 'النوم',
      svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"/>
        <path d="M16 4v3M14.5 5.5h3M19 8v2M18 9h2"/>
      </svg>`
    },
    sparkles: {
      label: 'إشراقة',
      svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 3l1.8 4.6L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.9L12 3z"/>
        <path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/>
      </svg>`
    },
    heart: {
      label: 'عناية',
      svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 20.5s-8-5.1-8-11a4.7 4.7 0 0 1 8-3.3 4.7 4.7 0 0 1 8 3.3c0 5.9-8 11-8 11z"/>
      </svg>`
    },
    flower: {
      label: 'زهرة',
      svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="2.5"/>
        <path d="M12 9.5a3 3 0 1 0-3-3c0 1.7 1.3 3 3 3zM14.5 12a3 3 0 1 0 3-3c-1.7 0-3 1.3-3 3zM12 14.5a3 3 0 1 0 3 3c0-1.7-1.3-3-3-3zM9.5 12a3 3 0 1 0-3 3c1.7 0 3-1.3 3-3z"/>
      </svg>`
    },
    fitness: {
      label: 'نشاط',
      svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
        <path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>
      </svg>`
    }
  };

  /* ---------------------------------------------------------
   * Application State & Runtime Flags
   * --------------------------------------------------------- */
  let state = L.loadState(window.localStorage, Date.now());
  L.saveState(window.localStorage, state);

  let editMode = 'duration';
  let editingHabitType = 'custom';
  let selectedNewIcon = 'sparkles';
  let bannerDismissedForIds = new Set();
  let pendingPunishmentQueue = [];
  let isPunishmentModalOpen = false;
  let rouletteTimerId = null;
  let audioCtx = null;
  let pendingConfirmAction = null;

  /* ---------------------------------------------------------
   * DOM References
   * --------------------------------------------------------- */
  const els = {
    todayDateLabel: document.getElementById('todayDateLabel'),
    notifPermBtn: document.getElementById('notifPermBtn'),
    notifPermLabel: document.getElementById('notifPermLabel'),
    soundToggleBtn: document.getElementById('soundToggleBtn'),
    soundIcon: document.getElementById('soundIcon'),
    openSettingsBtn: document.getElementById('openSettingsBtn'),
    activePunishmentBadge: document.getElementById('activePunishmentBadge'),
    openAddSectionBtn: document.getElementById('openAddSectionBtn'),

    progressCountText: document.getElementById('progressCountText'),
    progressPercentText: document.getElementById('progressPercentText'),
    progressMotivation: document.getElementById('progressMotivation'),
    dailyProgressBar: document.getElementById('dailyProgressBar'),
    dailyProgressFill: document.getElementById('dailyProgressFill'),

    warningBanner: document.getElementById('warningBanner'),
    warningBannerText: document.getElementById('warningBannerText'),
    dismissBannerBtn: document.getElementById('dismissBannerBtn'),

    activePunishmentsStrip: document.getElementById('activePunishmentsStrip'),
    activePunishmentsSummary: document.getElementById('activePunishmentsSummary'),
    viewActivePunishmentsBtn: document.getElementById('viewActivePunishmentsBtn'),

    habitsGrid: document.getElementById('habitsGrid'),

    editModal: document.getElementById('editModal'),
    editHabitForm: document.getElementById('editHabitForm'),
    editHabitId: document.getElementById('editHabitId'),
    editHabitName: document.getElementById('editHabitName'),
    editModeGroup: document.getElementById('editModeGroup'),
    editModeDurationBtn: document.getElementById('editModeDurationBtn'),
    editModeTargetBtn: document.getElementById('editModeTargetBtn'),
    editDurationFields: document.getElementById('editDurationFields'),
    editDurationLabel: document.getElementById('editDurationLabel'),
    editTargetFields: document.getElementById('editTargetFields'),
    editTargetLabel: document.getElementById('editTargetLabel'),
    editHoursInput: document.getElementById('editHoursInput'),
    editMinutesInput: document.getElementById('editMinutesInput'),
    editTargetTimeInput: document.getElementById('editTargetTimeInput'),
    targetTimePreview: document.getElementById('targetTimePreview'),
    editWaterGoalGroup: document.getElementById('editWaterGoalGroup'),
    editWaterGoalInput: document.getElementById('editWaterGoalInput'),
    editSleepDurationGroup: document.getElementById('editSleepDurationGroup'),
    editSleepHoursInput: document.getElementById('editSleepHoursInput'),
    editSleepMinutesInput: document.getElementById('editSleepMinutesInput'),

    addModal: document.getElementById('addModal'),
    addHabitForm: document.getElementById('addHabitForm'),
    newHabitName: document.getElementById('newHabitName'),
    newHabitSubtitle: document.getElementById('newHabitSubtitle'),
    iconPickerGrid: document.getElementById('iconPickerGrid'),
    newHoursInput: document.getElementById('newHoursInput'),
    newMinutesInput: document.getElementById('newMinutesInput'),

    confirmWarningModal: document.getElementById('confirmWarningModal'),
    confirmWarningTitle: document.getElementById('confirmWarningTitle'),
    confirmWarningBody: document.getElementById('confirmWarningBody'),
    confirmWarningStayBtn: document.getElementById('confirmWarningStayBtn'),
    confirmWarningProceedBtn: document.getElementById('confirmWarningProceedBtn'),

    punishmentModal: document.getElementById('punishmentModal'),
    punishmentReasonText: document.getElementById('punishmentReasonText'),
    rouletteReel: document.getElementById('rouletteReel'),
    rouletteCardText: document.getElementById('rouletteCardText'),
    punishmentResultBox: document.getElementById('punishmentResultBox'),
    punishmentFinalText: document.getElementById('punishmentFinalText'),
    spinAgainPreviewBtn: document.getElementById('spinAgainPreviewBtn'),
    acceptPunishmentBtn: document.getElementById('acceptPunishmentBtn'),

    settingsDrawerBackdrop: document.getElementById('settingsDrawerBackdrop'),
    settingsDrawer: document.getElementById('settingsDrawer'),
    closeDrawerBtn: document.getElementById('closeDrawerBtn'),
    drawerActiveCount: document.getElementById('drawerActiveCount'),
    activePunishmentsList: document.getElementById('activePunishmentsList'),
    restoreDefaultPunishmentsBtn: document.getElementById('restoreDefaultPunishmentsBtn'),
    addPunishmentForm: document.getElementById('addPunishmentForm'),
    newPunishmentInput: document.getElementById('newPunishmentInput'),
    punishmentsConfigList: document.getElementById('punishmentsConfigList'),
    testRouletteBtn: document.getElementById('testRouletteBtn'),
    drawerSoundBtn: document.getElementById('drawerSoundBtn'),
    resetAllDayBtn: document.getElementById('resetAllDayBtn'),

    toastContainer: document.getElementById('toastContainer'),
    confettiCanvas: document.getElementById('confettiCanvas')
  };

  /* ---------------------------------------------------------
   * Helpers: Persistence, Date, Audio, Notifications, Confetti
   * --------------------------------------------------------- */
  function persist() {
    L.saveState(window.localStorage, state);
  }

  function showToast(message) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    els.toastContainer.appendChild(toast);
    setTimeout(function () {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      toast.style.transition = 'all 0.25s ease';
      setTimeout(function () {
        toast.remove();
      }, 260);
    }, 3600);
  }

  function updateDateHeader() {
    try {
      const formatter = new Intl.DateTimeFormat('ar-SA', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
      els.todayDateLabel.textContent = formatter.format(new Date());
    } catch (_e) {
      els.todayDateLabel.textContent = L.getLocalDateKey(Date.now());
    }
  }

  function ensureAudioContext() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) {
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(function () {});
    }
    return audioCtx;
  }

  function playSoftChime(type) {
    if (!state.settings.soundEnabled && type !== 'test') return;
    const ctx = ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes =
      type === 'celebrate'
        ? [523.25, 659.25, 783.99, 1046.5]
        : type === 'punish'
          ? [440, 392, 349.23]
          : [587.33, 783.99, 880];

    notes.forEach(function (freq, idx) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.13);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.13);
      gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.13 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.13 + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.13);
      osc.stop(now + idx * 0.13 + 0.48);
    });
  }

  function updateNotificationUI() {
    if (!('Notification' in window)) {
      els.notifPermLabel.textContent = 'التنبيهات غير مدعومة';
      els.notifPermBtn.disabled = true;
      return;
    }
    const perm = Notification.permission;
    els.notifPermBtn.classList.remove('notif-granted');
    if (perm === 'granted') {
      els.notifPermLabel.textContent = 'التنبيهات مفعّلة ✓';
      els.notifPermBtn.classList.add('notif-granted');
    } else if (perm === 'denied') {
      els.notifPermLabel.textContent = 'التنبيهات محظورة';
    } else {
      els.notifPermLabel.textContent = 'تفعيل التنبيهات';
    }
  }

  function requestNotificationPermission(silentOnFirstLoad) {
    if (!('Notification' in window)) return;
    if (Notification.permission === 'default') {
      try {
        const result = Notification.requestPermission();
        if (result && typeof result.then === 'function') {
          result
            .then(function (perm) {
              updateNotificationUI();
              if (!silentOnFirstLoad) {
                showToast(
                  perm === 'granted'
                    ? 'تم تفعيل تنبيهات المتصفح بنجاح 🔔'
                    : 'يمكنكِ تفعيل التنبيهات لاحقاً من إعدادات المتصفح'
                );
              }
            })
            .catch(function () {});
        }
      } catch (_err) {}
    } else if (!silentOnFirstLoad) {
      if (Notification.permission === 'granted') {
        showToast('تنبيهات المتصفح مفعّلة وجاهزة ✨');
      } else {
        showToast('يرجى السماح بالتنبيهات من أيقونة القفل في شريط المتصفح');
      }
    }
  }

  function getWarningMessageForHabit(habit) {
    if (habit.type === 'sleep') {
      return `تنبيه من امتنان: اقترب موعد النوم ${L.formatTimeString(habit.targetTime || '01:30')}!`;
    }
    return `تنبيه من امتنان: اقترب وقت ${habit.name} من الانتهاء!`;
  }

  function sendBrowserWarningNotification(habit) {
    if (!('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;
    try {
      new Notification('تنبيه من امتنان 🌸', {
        body: getWarningMessageForHabit(habit),
        tag: `imtinan-warn-${habit.id}`
      });
    } catch (_err) {}
  }

  function formatBanRemaining(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const minutes = Math.floor((totalSec % 3600) / 60);
    const seconds = totalSec % 60;
    const hms = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    return days > 0 ? `${days} يوم • ${hms}` : hms;
  }

  /* ---------------------------------------------------------
   * Confetti Animation
   * --------------------------------------------------------- */
  function launchConfetti() {
    const canvas = els.confettiCanvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ['#E75480', '#FADADD', '#F472B6', '#FBBF24', '#34D399', '#FFFFFF'];
    const particles = Array.from({ length: 75 }, function () {
      return {
        x: Math.random() * canvas.width,
        y: canvas.height * 0.25 + (Math.random() - 0.5) * 140,
        vx: (Math.random() - 0.5) * 9,
        vy: -Math.random() * 8 - 3,
        size: Math.random() * 7 + 5,
        color: colors[Math.floor(Math.random() * colors.length)],
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.2,
        life: 1
      };
    });

    function frame() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      particles.forEach(function (p) {
        if (p.life <= 0) return;
        alive = true;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.26;
        p.rotation += p.rotSpeed;
        p.life -= 0.015;

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      });
      if (alive) {
        requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    requestAnimationFrame(frame);
  }

  /* ---------------------------------------------------------
   * Render Header Progress & Sound/Punishments Status
   * --------------------------------------------------------- */
  function renderProgressHeader() {
    const stats = L.getDailyProgress(state.habits);
    els.progressCountText.textContent = `${stats.completed} من ${stats.total} مهام مكتملة`;
    els.progressPercentText.textContent = `${stats.percentage}%`;
    els.dailyProgressFill.style.width = `${stats.percentage}%`;
    els.dailyProgressBar.setAttribute('aria-valuenow', String(stats.percentage));

    if (stats.total > 0 && stats.completed === stats.total) {
      els.progressMotivation.textContent = 'ما شاء الله! أنجزتِ كل مهامكِ اليوم 🎉✨';
    } else if (stats.completed > 0) {
      els.progressMotivation.textContent = 'استمري يا جميلة، اقتربتِ من إتمام يومكِ 🌸';
    } else {
      els.progressMotivation.textContent = 'خطوة جميلة تصنع يومكِ ✨';
    }

    els.soundIcon.textContent = state.settings.soundEnabled ? '🔊' : '🔇';
    els.soundToggleBtn.title = state.settings.soundEnabled ? 'كتم صوت التنبيه' : 'تفعيل صوت التنبيه';

    const activeCount = state.activePunishments.length;
    els.drawerActiveCount.textContent = String(activeCount);
    if (activeCount > 0) {
      els.activePunishmentBadge.textContent = String(activeCount);
      els.activePunishmentBadge.classList.remove('hidden');
      els.activePunishmentsStrip.classList.remove('hidden');
      els.activePunishmentsSummary.textContent =
        activeCount === 1
          ? `لديكِ عقوبة نشطة واحدة: ${state.activePunishments[0].text}`
          : `لديكِ ${activeCount} عقوبات نشطة بانتظار التنفيذ`;
    } else {
      els.activePunishmentBadge.classList.add('hidden');
      els.activePunishmentsStrip.classList.add('hidden');
    }
  }

  /* ---------------------------------------------------------
   * Build Card View Model per Specialized Habit Type
   * --------------------------------------------------------- */
  function getCardViewModel(habit, evalState) {
    const vm = {
      cardClasses: [],
      counterBadge: '',
      statusLabel: 'قيد التقدم ✨',
      statusClass: 'habit-status-pill',
      displayText: L.formatCountdown(evalState.remainingMs),
      metaText: '',
      miniPct: Math.round(evalState.progressRatio * 100),
      lockNote: '',
      actionsHtml: ''
    };

    if (evalState.phase === 'warning') vm.cardClasses.push('is-warning');
    if (evalState.phase === 'completed') vm.cardClasses.push('is-completed');
    if (evalState.phase === 'expired') vm.cardClasses.push('is-expired');

    // 1. WATER
    if (habit.type === 'water') {
      const goal = habit.dailyGoal || 8;
      const cups = habit.cupsToday || 0;
      vm.counterBadge = `💧 ${cups} / ${goal} أكواب اليوم`;
      if (cups >= goal) {
        vm.cardClasses.push('is-completed');
      }
      vm.statusLabel =
        evalState.phase === 'warning'
          ? 'اقترب موعد شرب الماء!'
          : cups >= goal
            ? 'أتممتِ هدف اليوم واستمري ✨'
            : 'دورة كل ساعة جارية 💧';
      vm.metaText = `كل ${L.formatDurationLabel(habit.durationHours, habit.durationMinutes)} • الكوب القادم ${L.formatClockTime(habit.targetTimestamp)}`;
      vm.actionsHtml = `
        <button type="button" class="done-btn" data-action="water-cup" data-id="${habit.id}">✓ تم (شربت كوباً)</button>
        <button type="button" class="reset-btn" data-action="reset" data-id="${habit.id}" title="إعادة ضبط الساعة">↻ إعادة</button>
      `;
      return vm;
    }

    // 2. COFFEE
    if (habit.type === 'coffee') {
      vm.counterBadge = `☕ ${habit.cupsToday || 0} / 1 كوب اليوم`;
      if (evalState.phase === 'banned') {
        vm.cardClasses.push('is-banned');
        vm.statusLabel = 'ممنوعة بعقوبة 3 أيام 🚫';
        vm.statusClass += ' expired-pill';
        vm.displayText = formatBanRemaining(evalState.remainingMs);
        vm.metaText = 'عقوبة نشطة: عدم شرب القهوة لمدة 3 أيام';
        vm.miniPct = 0;
        vm.actionsHtml = `
          <button type="button" class="done-btn is-locked" data-action="coffee-banned" data-id="${habit.id}">🚫 ممنوع شرب القهوة</button>
        `;
        return vm;
      }
      if (evalState.phase === 'completed') {
        vm.statusLabel = 'تم أخذ جرعة القهوة اليومية ☕';
        vm.statusClass += ' done-pill';
        vm.displayText = '1 / 1 مكتمل ✨';
        vm.metaText = `أُخذت الساعة ${L.formatClockTime(habit.completedAt || Date.now())} — ممنوع كوب إضافي اليوم`;
        vm.miniPct = 100;
        vm.actionsHtml = `
          <button type="button" class="done-btn is-coffee-locked" data-action="coffee-extra-warn" data-id="${habit.id}">✓ تم أخذ الجرعة اليومية ☕</button>
        `;
        return vm;
      }
      if (evalState.phase === 'expired') {
        vm.statusLabel = 'انتهى موعد القهوة اليومي ⏰';
        vm.statusClass += ' expired-pill';
        vm.metaText = `فات الموعد المحدد (${L.formatTimeString(habit.targetTime)})`;
        vm.actionsHtml = `
          <button type="button" class="done-btn is-locked" disabled>انتهى الوقت</button>
          <button type="button" class="reset-btn" data-action="reset" data-id="${habit.id}">↻ إعادة</button>
        `;
        return vm;
      }
      vm.statusLabel = evalState.phase === 'warning' ? 'اقترب انتهاء وقت القهوة!' : 'متاح كوب واحد اليوم ☕';
      vm.metaText = `آخر موعد اليوم: ${L.formatTimeString(habit.targetTime)}`;
      vm.actionsHtml = `
        <button type="button" class="done-btn" data-action="coffee-done" data-id="${habit.id}">✓ تم (شربت قهوتي)</button>
        <button type="button" class="reset-btn" data-action="reset" data-id="${habit.id}">↻ إعادة</button>
      `;
      return vm;
    }

    // 3. STUDY
    if (habit.type === 'study') {
      vm.counterBadge = `📚 جلسات اليوم: ${habit.sessionsToday || 0}`;
      if (evalState.phase === 'idle') {
        vm.cardClasses.push('is-idle');
        vm.statusLabel = 'جاهزة لبدء الجلسة ✨';
        vm.metaText = `مدة الجلسة: ${L.formatDurationLabel(habit.durationHours, habit.durationMinutes)} (قفل صارم)`;
        vm.actionsHtml = `
          <button type="button" class="done-btn" data-action="study-start" data-id="${habit.id}">▶ ابدأ المذاكرة</button>
        `;
        return vm;
      }
      if (evalState.phase === 'completed') {
        vm.statusLabel = 'تم إنجاز الجلسة بنجاح 🎉';
        vm.statusClass += ' done-pill';
        vm.displayText = 'مكتمل 🎉';
        vm.metaText = `أُنهيت الساعة ${L.formatClockTime(habit.completedAt || Date.now())}`;
        vm.miniPct = 100;
        vm.actionsHtml = `
          <button type="button" class="done-btn is-done-state" disabled>✓ تم الإنجاز</button>
          <button type="button" class="reset-btn" data-action="reset" data-id="${habit.id}">↻ جلسة جديدة</button>
        `;
        return vm;
      }
      if (evalState.phase === 'expired') {
        vm.statusLabel = 'تم إيقاف الجلسة مبكراً ⚠️';
        vm.statusClass += ' expired-pill';
        vm.metaText = 'تم تفعيل عقوبة الإيقاف المبكر';
        vm.actionsHtml = `
          <button type="button" class="done-btn is-locked" disabled>متوقفة</button>
          <button type="button" class="reset-btn" data-action="reset" data-id="${habit.id}">↻ جلسة جديدة</button>
        `;
        return vm;
      }

      // Active strict-locked study session
      const unlocked = Boolean(evalState.canCompleteNow);
      vm.statusLabel = unlocked ? 'اللحظات الأخيرة — فُتح الإتمام ✨' : 'جلسة مذاكرة نشطة 🔒';
      vm.metaText = `تنتهي الساعة ${L.formatClockTime(habit.targetTimestamp)} • لا يمكن الإيقاف المؤقت`;
      vm.lockNote = unlocked
        ? 'يمكنكِ الآن الضغط على "تم" أو انتظار الإتمام التلقائي'
        : 'زر "تم" مقفول حتى انتهاء الوقت الكامل 🔒';
      vm.actionsHtml = `
        <button type="button" class="done-btn ${unlocked ? '' : 'is-locked'}" data-action="study-done" data-id="${habit.id}" ${unlocked ? '' : 'disabled'}>
          ${unlocked ? '✓ تم الإنجاز' : '🔒 مقفول'}
        </button>
        <button type="button" class="abort-btn" data-action="study-abort" data-id="${habit.id}">إنهاء مبكر</button>
      `;
      return vm;
    }

    // 4. SLEEP
    if (habit.type === 'sleep') {
      const minSleepLabel = L.formatDurationLabel(habit.minSleepHours || 8, habit.minSleepMinutes || 0);
      if (evalState.phase === 'completed') {
        vm.counterBadge = `🌙 هدف ${minSleepLabel} مكتمل`;
        vm.statusLabel = 'نوم صحي ومكتمل 🎉';
        vm.statusClass += ' done-pill';
        vm.displayText = 'أحسنتِ ☀️';
        vm.metaText = `استيقظتِ بنشاط الساعة ${L.formatClockTime(habit.completedAt || Date.now())}`;
        vm.miniPct = 100;
        vm.actionsHtml = `
          <button type="button" class="done-btn is-done-state" disabled>✓ تم إتمام النوم</button>
          <button type="button" class="reset-btn" data-action="reset" data-id="${habit.id}">↻ دورة جديدة</button>
        `;
        return vm;
      }
      if (evalState.phase === 'expired') {
        vm.counterBadge = '🌙 فات هدف النوم';
        vm.statusLabel = 'لم يكتمل هدف النوم ⏰';
        vm.statusClass += ' expired-pill';
        vm.metaText = 'تم تسجيل عقوبة بسبب التأخر أو الاستيقاظ المبكر';
        vm.actionsHtml = `
          <button type="button" class="done-btn is-locked" disabled>انتهى الوقت</button>
          <button type="button" class="reset-btn" data-action="reset" data-id="${habit.id}">↻ دورة جديدة</button>
        `;
        return vm;
      }
      if (evalState.phase === 'sleeping') {
        vm.cardClasses.push('is-sleeping');
        vm.counterBadge = `💤 المرحلة ٢: مدة النوم (${minSleepLabel})`;
        vm.statusLabel = evalState.goalReached ? 'أتممتِ 8 ساعات نوم بنجاح! ✨' : 'جاري احتساب ساعات النوم 🌙';
        vm.displayText = evalState.goalReached
          ? L.formatDurationFromMs(evalState.elapsedMs)
          : L.formatCountdown(evalState.remainingMs);
        vm.metaText = evalState.goalReached
          ? `نمتِ ${L.formatDurationFromMs(evalState.elapsedMs)} — يمكنكِ الضغط على استيقظت (تم)`
          : `نمتِ: ${L.formatDurationFromMs(evalState.elapsedMs)} • الاستيقاظ المتوقع: ${L.formatClockTime(habit.sleepGoalTimestamp)}`;
        vm.actionsHtml = `
          <button type="button" class="done-btn" data-action="sleep-wakeup" data-id="${habit.id}">☀️ استيقظت (تم)</button>
        `;
        return vm;
      }

      // Stage A: Bedtime countdown
      vm.counterBadge = `🌙 المرحلة ١: قبل النوم (${L.formatTimeString(habit.targetTime)})`;
      vm.statusLabel =
        evalState.phase === 'warning'
          ? `اقترب موعد النوم ${L.formatTimeString(habit.targetTime)}!`
          : 'العد التنازلي لموعد النوم 🌙';
      vm.metaText = `الموعد: ${L.formatTimeString(habit.targetTime)} • الحد الأدنى للنوم: ${minSleepLabel}`;
      vm.actionsHtml = `
        <button type="button" class="done-btn" data-action="sleep-start" data-id="${habit.id}">🌙 بدأت النوم / تصبحين على خير</button>
        <button type="button" class="reset-btn" data-action="reset" data-id="${habit.id}">↻ إعادة</button>
      `;
      return vm;
    }

    // 5. CUSTOM HABIT
    if (evalState.phase === 'completed') {
      vm.statusLabel = 'تم الإنجاز لليوم ✓';
      vm.statusClass += ' done-pill';
      vm.displayText = 'مكتمل 🎉';
      vm.metaText = `أُنجزت الساعة ${L.formatClockTime(habit.completedAt || Date.now())}`;
      vm.miniPct = 100;
    } else if (evalState.phase === 'expired') {
      vm.statusLabel = 'انتهى الوقت ⏰';
      vm.statusClass += ' expired-pill';
      vm.metaText = 'انتهى الوقت المحدد للمهمة';
    } else {
      vm.statusLabel = evalState.phase === 'warning' ? 'اقترب انتهاء الوقت!' : 'قيد التقدم ✨';
      vm.metaText =
        habit.mode === 'targetTime'
          ? `الوقت المستهدف: ${L.formatClockTime(habit.targetTimestamp)}`
          : `المدة المضبوطة: ${L.formatDurationLabel(habit.durationHours, habit.durationMinutes)}`;
    }
    vm.actionsHtml = `
      <button type="button" class="done-btn ${evalState.phase === 'completed' ? 'is-done-state' : ''}" data-action="custom-done" data-id="${habit.id}" ${evalState.phase === 'completed' || evalState.phase === 'expired' ? 'disabled' : ''}>
        ${evalState.phase === 'completed' ? '✓ تم الإنجاز' : evalState.phase === 'expired' ? 'انتهى الوقت' : '✓ تم'}
      </button>
      <button type="button" class="reset-btn" data-action="reset" data-id="${habit.id}" title="إعادة تشغيل المؤقت">↻ إعادة</button>
    `;
    return vm;
  }

  /* ---------------------------------------------------------
   * Render Habit Cards Grid
   * --------------------------------------------------------- */
  function renderCards() {
    const now = Date.now();
    els.habitsGrid.innerHTML = '';

    state.habits.forEach(function (habit) {
      const evalState = L.evaluateHabit(habit, now, state);
      const vm = getCardViewModel(habit, evalState);
      const iconSvg = (ICONS[habit.icon] || ICONS.sparkles).svg;

      const card = document.createElement('article');
      card.className = ['habit-card'].concat(vm.cardClasses).join(' ');
      card.dataset.habitId = habit.id;

      const deleteBtnHtml = habit.isCore
        ? ''
        : `<button type="button" class="card-tool-btn delete-btn" data-action="delete" data-id="${habit.id}" title="حذف القسم" aria-label="حذف القسم">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>
            </svg>
          </button>`;

      const counterHtml = vm.counterBadge
        ? `<div class="habit-counter-row"><span class="habit-counter-badge" data-counter-id="${habit.id}">${vm.counterBadge}</span></div>`
        : '';

      const lockNoteHtml = vm.lockNote
        ? `<div class="lock-note" data-lock-note-id="${habit.id}">${vm.lockNote}</div>`
        : '';

      card.innerHTML = `
        <div class="card-header">
          <div class="card-identity">
            <div class="habit-icon-box" aria-hidden="true">${iconSvg}</div>
            <div class="card-titles">
              <h3 class="habit-name"></h3>
              <p class="habit-subtitle"></p>
            </div>
          </div>
          <div class="card-tool-buttons">
            <button type="button" class="card-tool-btn" data-action="edit" data-id="${habit.id}" title="إعدادات الوقت" aria-label="تعديل الوقت">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="3"/>
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
              </svg>
            </button>
            ${deleteBtnHtml}
          </div>
        </div>

        <div class="card-timer-block">
          ${counterHtml}
          <span class="${vm.statusClass}" data-status-id="${habit.id}">${vm.statusLabel}</span>
          <div class="countdown-display" data-countdown-id="${habit.id}">${vm.displayText}</div>
          <div class="schedule-meta" data-meta-id="${habit.id}">${vm.metaText}</div>
          <div class="mini-progress-track">
            <div class="mini-progress-fill" data-mini-progress-id="${habit.id}" style="width: ${vm.miniPct}%;"></div>
          </div>
        </div>

        ${lockNoteHtml}
        <div class="card-actions">${vm.actionsHtml}</div>
      `;

      card.querySelector('.habit-name').textContent = habit.name;
      card.querySelector('.habit-subtitle').textContent = habit.subtitle || 'عادة يومية جميلة';

      els.habitsGrid.appendChild(card);
    });

    renderProgressHeader();
    updateWarningBanner(now);
  }

  /* ---------------------------------------------------------
   * Warning Banner & Live Tick Loop
   * --------------------------------------------------------- */
  function updateWarningBanner(now) {
    const warningHabits = state.habits.filter(function (h) {
      const ev = L.evaluateHabit(h, now, state);
      return ev.phase === 'warning' && !bannerDismissedForIds.has(h.id);
    });

    if (warningHabits.length === 0) {
      els.warningBanner.classList.add('hidden');
      return;
    }

    els.warningBannerText.textContent =
      warningHabits.length === 1
        ? getWarningMessageForHabit(warningHabits[0])
        : `تنبيه من امتنان: اقترب وقت ${warningHabits.map(function (w) { return w.name; }).join(' و ')} من الانتهاء!`;
    els.warningBanner.classList.remove('hidden');
  }

  function tick() {
    const now = Date.now();
    const rolled = L.applyDailyRollover(state, now);
    if (rolled !== state) {
      state = rolled;
      bannerDismissedForIds.clear();
      persist();
      renderCards();
      return;
    }

    let needsFullRender = false;
    let stateMutated = false;

    state.habits.forEach(function (habit, idx) {
      const ev = L.evaluateHabit(habit, now, state);

      // Study auto-complete when full session finishes
      if (habit.type === 'study' && ev.phase === 'auto_complete') {
        state.habits[idx] = L.completeStudySession(habit, now);
        stateMutated = true;
        needsFullRender = true;
        playSoftChime('celebrate');
        launchConfetti();
        showToast('أحسنتِ! أتممتِ جلسة المذاكرة الكاملة بنجاح 🎉📚');
        return;
      }

      // Water expiry: trigger punishment AND immediately restart hourly cycle
      if (habit.type === 'water' && ev.phase === 'expired') {
        state.habits[idx] = L.resetWaterCycle(habit, now);
        stateMutated = true;
        needsFullRender = true;
        enqueuePunishmentForHabit(state.habits[idx], 'انتهت ساعة الماء دون تسجيل كوب!');
        return;
      }

      // Coffee, Sleep Stage A, Custom expiry
      if (ev.phase === 'expired' && habit.status !== 'expired') {
        const reason =
          habit.type === 'sleep'
            ? `تجاوزتِ موعد النوم (${L.formatTimeString(habit.targetTime)}) دون بدء النوم!`
            : habit.type === 'coffee'
              ? `انتهى الموعد اليومي للقهوة (${L.formatTimeString(habit.targetTime)}) دون تسجيل!`
              : `انتهى وقت "${habit.name}" قبل إتمامه!`;

        state.habits[idx] = Object.assign({}, habit, {
          status: 'expired',
          stage: habit.type === 'sleep' ? 'expired' : habit.stage,
          punishmentTriggered: true
        });
        stateMutated = true;
        needsFullRender = true;
        enqueuePunishmentForHabit(state.habits[idx], reason);
        return;
      }

      if (habit.status === 'expired' && !habit.punishmentTriggered) {
        state.habits[idx] = Object.assign({}, habit, { punishmentTriggered: true });
        stateMutated = true;
        enqueuePunishmentForHabit(state.habits[idx], `انتهى وقت "${habit.name}"!`);
        return;
      }

      // Warning entry
      if (ev.phase === 'warning' && !habit.warningNotified) {
        state.habits[idx] = Object.assign({}, habit, { warningNotified: true });
        bannerDismissedForIds.delete(habit.id);
        stateMutated = true;
        sendBrowserWarningNotification(habit);
        playSoftChime('warning');
      }

      // Live DOM patch without destroying elements
      const cardEl = els.habitsGrid.querySelector(`[data-habit-id="${habit.id}"]`);
      if (!cardEl) return;

      // If Study unlocked in final minute, re-render card cleanly once
      if (habit.type === 'study' && ev.phase === 'active') {
        const doneBtn = cardEl.querySelector('[data-action="study-done"]');
        if (doneBtn && ev.canCompleteNow && doneBtn.disabled) {
          needsFullRender = true;
          return;
        }
      }

      // If Sleep reached 8h while sleeping, re-render card once to update celebratory prompt
      if (habit.type === 'sleep' && ev.phase === 'sleeping') {
        const wasReady = cardEl.dataset.sleepGoalReady === '1';
        if (ev.goalReached && !wasReady) {
          cardEl.dataset.sleepGoalReady = '1';
          playSoftChime('celebrate');
          needsFullRender = true;
          return;
        }
      }

      // If Coffee ban expired naturally while open, re-render
      if (habit.type === 'coffee' && cardEl.classList.contains('is-banned') && ev.phase !== 'banned') {
        needsFullRender = true;
        return;
      }

      const vm = getCardViewModel(habit, ev);
      const wasWarning = cardEl.classList.contains('is-warning');
      if (ev.phase === 'warning' && !wasWarning) {
        cardEl.classList.add('is-warning');
        const statusEl = cardEl.querySelector(`[data-status-id="${habit.id}"]`);
        if (statusEl) statusEl.textContent = vm.statusLabel;
      } else if (ev.phase !== 'warning' && wasWarning) {
        cardEl.classList.remove('is-warning');
      }

      const cdEl = cardEl.querySelector(`[data-countdown-id="${habit.id}"]`);
      if (cdEl) cdEl.textContent = vm.displayText;

      const metaEl = cardEl.querySelector(`[data-meta-id="${habit.id}"]`);
      if (metaEl && (habit.type === 'sleep' || habit.type === 'coffee')) {
        metaEl.textContent = vm.metaText;
      }

      const miniEl = cardEl.querySelector(`[data-mini-progress-id="${habit.id}"]`);
      if (miniEl) miniEl.style.width = `${vm.miniPct}%`;
    });

    if (stateMutated) {
      persist();
    }

    if (needsFullRender) {
      renderCards();
    } else {
      updateWarningBanner(now);
    }
  }

  /* ---------------------------------------------------------
   * Strict Warning Confirmation Modal
   * --------------------------------------------------------- */
  function openStrictConfirmModal(options) {
    els.confirmWarningTitle.textContent = options.title;
    els.confirmWarningBody.textContent = options.body;
    els.confirmWarningStayBtn.textContent = options.stayLabel;
    els.confirmWarningProceedBtn.textContent = options.proceedLabel;
    pendingConfirmAction = options.onConfirm;
    els.confirmWarningModal.classList.remove('hidden');
  }

  /* ---------------------------------------------------------
   * Punishment Roulette Modal & Queue
   * --------------------------------------------------------- */
  function enqueuePunishmentForHabit(habit, reasonText) {
    pendingPunishmentQueue.push({
      isPreview: false,
      habitId: habit.id,
      habitName: habit.name,
      reasonText: reasonText || `لم يتم إنجاز "${habit.name}" في الوقت المحدد!`
    });
    if (!isPunishmentModalOpen) {
      openNextPunishmentModal();
    }
  }

  function openPreviewPunishmentModal() {
    if (isPunishmentModalOpen) return;
    pendingPunishmentQueue.unshift({
      isPreview: true,
      habitId: null,
      habitName: 'تجربة العجلة',
      reasonText: 'وضع التجربة — تدوير عشوائي لاختبار العقوبات'
    });
    openNextPunishmentModal();
  }

  function openNextPunishmentModal() {
    if (pendingPunishmentQueue.length === 0) {
      isPunishmentModalOpen = false;
      els.punishmentModal.classList.add('hidden');
      return;
    }

    const job = pendingPunishmentQueue.shift();
    isPunishmentModalOpen = true;

    els.punishmentReasonText.textContent = job.reasonText;
    els.spinAgainPreviewBtn.classList.toggle('hidden', !job.isPreview);
    els.acceptPunishmentBtn.disabled = true;
    els.acceptPunishmentBtn.textContent = job.isPreview ? 'إغلاق التجربة' : 'حسناً، تقبّلت العقوبة 💪';
    els.punishmentResultBox.classList.add('hidden');
    els.rouletteReel.classList.remove('revealed');
    els.rouletteReel.classList.add('spinning');
    els.punishmentModal.classList.remove('hidden');

    playSoftChime('punish');

    const pool = state.punishments.length ? state.punishments : L.DEFAULT_PUNISHMENTS;
    const chosen = L.pickRandomPunishment(pool);

    if (rouletteTimerId) {
      clearTimeout(rouletteTimerId);
    }

    let step = 0;
    const totalSteps = 16;
    let delay = 65;

    function spinStep() {
      const displayIdx = step % pool.length;
      els.rouletteCardText.textContent = pool[displayIdx];
      step += 1;

      if (step < totalSteps) {
        delay = Math.round(delay * 1.13);
        rouletteTimerId = setTimeout(spinStep, delay);
      } else {
        els.rouletteReel.classList.remove('spinning');
        els.rouletteReel.classList.add('revealed');
        els.rouletteCardText.textContent = chosen.text;
        els.punishmentFinalText.textContent = chosen.text;
        els.punishmentResultBox.classList.remove('hidden');
        els.acceptPunishmentBtn.disabled = false;

        if (!job.isPreview) {
          state = L.applyPunishmentRecord(state, job.habitName, job.habitId, chosen.text, Date.now());
          persist();
          renderCards();
          renderSettingsDrawer();
        }
      }
    }

    spinStep();
  }

  /* ---------------------------------------------------------
   * Specialized Card Actions
   * --------------------------------------------------------- */
  function handleCardAction(action, id) {
    const idx = state.habits.findIndex(function (h) { return h.id === id; });
    if (idx === -1) return;
    const habit = state.habits[idx];
    const now = Date.now();

    if (action === 'water-cup') {
      const updated = L.completeWaterCup(habit, now);
      state.habits[idx] = updated;
      bannerDismissedForIds.delete(id);
      persist();
      renderCards();
      playSoftChime('celebrate');
      if (updated.cupsToday >= (updated.dailyGoal || 8)) {
        launchConfetti();
        showToast(`رائعة! أكملتِ هدف الماء اليومي (${updated.cupsToday}/${updated.dailyGoal || 8}) 💧🎉`);
      } else {
        showToast(`تم تسجيل كوب ماء (${updated.cupsToday}/${updated.dailyGoal || 8}) وبدأت ساعة جديدة 💧`);
      }
      return;
    }

    if (action === 'coffee-done') {
      const res = L.logDailyCoffee(state, habit, now);
      if (!res.ok) {
        showToast(
          res.reason === 'banned'
            ? 'القهوة ممنوعة حالياً بسبب عقوبة الـ 3 أيام ☕🚫'
            : 'تنبيه: يُسمح بكوب قهوة واحد فقط في اليوم! ☕'
        );
        return;
      }
      state.habits[idx] = res.habit;
      bannerDismissedForIds.delete(id);
      persist();
      renderCards();
      playSoftChime('celebrate');
      launchConfetti();
      showToast('بالعافية! تم أخذ جرعة القهوة اليومية ☕✨');
      return;
    }

    if (action === 'coffee-extra-warn') {
      showToast('تنبيه: يُسمح بكوب قهوة واحد فقط في اليوم! تم أخذ جرعتكِ اليومية ☕🚫');
      return;
    }

    if (action === 'coffee-banned') {
      showToast('تذكير: لديكِ عقوبة نشطة بمنع شرب القهوة لمدة 3 أيام ☕🚫');
      return;
    }

    if (action === 'study-start') {
      state.habits[idx] = L.startStudySession(habit, now);
      bannerDismissedForIds.delete(id);
      persist();
      renderCards();
      showToast('بدأت جلسة المذاكرة! بالتوفيق والتركيز 📚✨');
      return;
    }

    if (action === 'study-done') {
      const ev = L.evaluateHabit(habit, now, state);
      if (!ev.canCompleteNow) {
        showToast('لا يمكن إتمام المذاكرة قبل انتهاء الوقت الكامل 🔒');
        return;
      }
      state.habits[idx] = L.completeStudySession(habit, now);
      persist();
      renderCards();
      playSoftChime('celebrate');
      launchConfetti();
      showToast('مبارك! أتممتِ جلسة المذاكرة بنجاح 🎉📚');
      return;
    }

    if (action === 'study-abort') {
      openStrictConfirmModal({
        title: 'تحذير صارم: إيقاف المذاكرة ⚠️',
        body: 'إيقاف جلسة المذاكرة قبل انتهاء الوقت الكامل غير مسموح وسيُفعّل عقوبة عشوائية فوراً! هل أنتِ متأكدة من الإيقاف المبكر؟',
        stayLabel: 'العودة للمذاكرة 💪',
        proceedLabel: 'إيقاف الجلسة وتقبّل العقوبة',
        onConfirm: function () {
          state.habits[idx] = L.abortStudySession(state.habits[idx]);
          persist();
          renderCards();
          enqueuePunishmentForHabit(state.habits[idx], 'تم إيقاف جلسة المذاكرة قبل انتهاء الوقت الكامل!');
        }
      });
      return;
    }

    if (action === 'sleep-start') {
      state.habits[idx] = L.startSleepDuration(habit, now);
      bannerDismissedForIds.delete(id);
      persist();
      renderCards();
      playSoftChime('celebrate');
      showToast(`تصبحين على خير 🌙 تم بدء عداد الـ ${habit.minSleepHours || 8} ساعات نوم`);
      return;
    }

    if (action === 'sleep-wakeup') {
      const ev = L.evaluateHabit(habit, now, state);
      if (ev.goalReached) {
        state.habits[idx] = L.completeSleepGoal(habit, now);
        persist();
        renderCards();
        playSoftChime('celebrate');
        launchConfetti();
        showToast('صباح الخير! أتممتِ ساعات النوم الصحية بنجاح ☀️🌸');
        return;
      }
      openStrictConfirmModal({
        title: 'تنبيه: النوم أقل من 8 ساعات ⚠️',
        body: `لم تكملي مدة النوم المطلوبة بعد (متبقي ${L.formatCountdown(ev.remainingMs)}). الاستيقاظ قبل إتمام 8 ساعات سيُفعّل عقوبة عشوائية!`,
        stayLabel: 'العودة للنوم 🌙',
        proceedLabel: 'استيقظتُ مبكراً وتقبّل العقوبة',
        onConfirm: function () {
          state.habits[idx] = L.failSleepEarly(state.habits[idx]);
          persist();
          renderCards();
          enqueuePunishmentForHabit(state.habits[idx], 'الاستيقاظ قبل إتمام الحد الأدنى للنوم (8 ساعات)!');
        }
      });
      return;
    }

    if (action === 'custom-done') {
      if (habit.status === 'completed' || habit.status === 'expired') return;
      state.habits[idx] = L.markHabitDone(habit, now);
      bannerDismissedForIds.delete(id);
      persist();
      renderCards();
      playSoftChime('celebrate');
      launchConfetti();
      showToast(`أحسنتِ! تم إنجاز "${habit.name}" بنجاح 🌸`);
      return;
    }

    if (action === 'reset') {
      state.habits[idx] = L.resetHabitCycle(habit, now);
      bannerDismissedForIds.delete(id);
      persist();
      renderCards();
      showToast(`تم إعادة ضبط "${habit.name}" ✨`);
      return;
    }

    if (action === 'edit') {
      openEditModal(id);
      return;
    }

    if (action === 'delete') {
      if (habit.isCore) return;
      state.habits = state.habits.filter(function (h) { return h.id !== id; });
      bannerDismissedForIds.delete(id);
      persist();
      renderCards();
      showToast(`تم حذف قسم "${habit.name}"`);
    }
  }

  /* ---------------------------------------------------------
   * Edit Modal (Adapts to Water / Coffee / Study / Sleep / Custom)
   * --------------------------------------------------------- */
  function setEditMode(mode) {
    editMode = mode === 'targetTime' ? 'targetTime' : 'duration';
    els.editModeDurationBtn.classList.toggle('active', editMode === 'duration');
    els.editModeTargetBtn.classList.toggle('active', editMode === 'targetTime');
    els.editDurationFields.classList.toggle('hidden', editMode !== 'duration');
    els.editTargetFields.classList.toggle('hidden', editMode !== 'targetTime');
    updateTargetTimePreview();
  }

  function updateTargetTimePreview() {
    if (els.editTargetFields.classList.contains('hidden')) return;
    const timeVal = els.editTargetTimeInput.value || '20:00';
    const now = Date.now();
    const res = L.computeTargetFromTimeOfDay(timeVal, now);
    const targetDate = new Date(res.targetTimestamp);
    const isTomorrow = L.getLocalDateKey(targetDate.getTime()) !== L.getLocalDateKey(now);
    const dayLabel = isTomorrow ? 'غداً' : 'اليوم';
    els.targetTimePreview.textContent = `سيتم ضبط الموعد للساعة ${L.formatClockTime(res.targetTimestamp)} (${dayLabel}) — متبقي ${L.formatCountdown(res.totalDurationMs)}`;
  }

  function openEditModal(id) {
    const habit = state.habits.find(function (h) { return h.id === id; });
    if (!habit) return;
    editingHabitType = habit.type || 'custom';
    els.editHabitId.value = habit.id;
    els.editHabitName.value = habit.name;

    // Reset panel visibility
    els.editModeGroup.classList.add('hidden');
    els.editDurationFields.classList.add('hidden');
    els.editTargetFields.classList.add('hidden');
    els.editWaterGoalGroup.classList.add('hidden');
    els.editSleepDurationGroup.classList.add('hidden');

    if (editingHabitType === 'water') {
      els.editDurationLabel.textContent = 'تكرار شرب الماء كل';
      els.editHoursInput.value = String(habit.durationHours ?? 1);
      els.editMinutesInput.value = String(habit.durationMinutes ?? 0);
      els.editWaterGoalInput.value = String(habit.dailyGoal || 8);
      els.editDurationFields.classList.remove('hidden');
      els.editWaterGoalGroup.classList.remove('hidden');
    } else if (editingHabitType === 'coffee') {
      els.editTargetLabel.textContent = 'آخر موعد مسموح لشرب القهوة اليوم';
      els.editTargetTimeInput.value = habit.targetTime || '18:00';
      els.editTargetFields.classList.remove('hidden');
      updateTargetTimePreview();
    } else if (editingHabitType === 'study') {
      els.editDurationLabel.textContent = 'مدة جلسة المذاكرة المحمية';
      els.editHoursInput.value = String(habit.durationHours ?? 1);
      els.editMinutesInput.value = String(habit.durationMinutes ?? 0);
      els.editDurationFields.classList.remove('hidden');
    } else if (editingHabitType === 'sleep') {
      els.editTargetLabel.textContent = 'موعد النوم الثابت';
      els.editTargetTimeInput.value = habit.targetTime || '01:30';
      els.editSleepHoursInput.value = String(habit.minSleepHours ?? 8);
      els.editSleepMinutesInput.value = String(habit.minSleepMinutes ?? 0);
      els.editTargetFields.classList.remove('hidden');
      els.editSleepDurationGroup.classList.remove('hidden');
      updateTargetTimePreview();
    } else {
      els.editModeGroup.classList.remove('hidden');
      els.editDurationLabel.textContent = 'مدة العد التنازلي';
      els.editTargetLabel.textContent = 'اختاري وقت الانتهاء المستهدف';
      els.editHoursInput.value = String(habit.durationHours || 0);
      els.editMinutesInput.value = String(habit.durationMinutes || 0);
      els.editTargetTimeInput.value = habit.targetTime || '20:00';
      setEditMode(habit.mode || 'duration');
    }

    els.editModal.classList.remove('hidden');
  }

  /* ---------------------------------------------------------
   * Add Custom Section Modal
   * --------------------------------------------------------- */
  function renderIconPicker() {
    els.iconPickerGrid.innerHTML = '';
    Object.keys(ICONS).forEach(function (key) {
      const item = ICONS[key];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'icon-option' + (key === selectedNewIcon ? ' selected' : '');
      btn.dataset.iconKey = key;
      btn.innerHTML = `${item.svg}<span>${item.label}</span>`;
      btn.addEventListener('click', function () {
        selectedNewIcon = key;
        renderIconPicker();
      });
      els.iconPickerGrid.appendChild(btn);
    });
  }

  function openAddModal() {
    els.newHabitName.value = '';
    els.newHabitSubtitle.value = '';
    els.newHoursInput.value = '0';
    els.newMinutesInput.value = '30';
    selectedNewIcon = 'sparkles';
    renderIconPicker();
    els.addModal.classList.remove('hidden');
  }

  /* ---------------------------------------------------------
   * Settings & Punishments Drawer
   * --------------------------------------------------------- */
  function openSettingsDrawer() {
    renderSettingsDrawer();
    els.settingsDrawerBackdrop.classList.remove('hidden');
    els.settingsDrawer.classList.remove('hidden');
  }

  function closeSettingsDrawer() {
    els.settingsDrawerBackdrop.classList.add('hidden');
    els.settingsDrawer.classList.add('hidden');
  }

  function renderSettingsDrawer() {
    els.activePunishmentsList.innerHTML = '';
    if (state.activePunishments.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'drawer-hint';
      empty.textContent = 'لا توجد عقوبات نشطة حالياً — ممتازة! 🌸';
      els.activePunishmentsList.appendChild(empty);
    } else {
      state.activePunishments.forEach(function (item) {
        const row = document.createElement('div');
        row.className = 'punishment-item-row';

        const meta = document.createElement('div');
        meta.className = 'punishment-item-meta';

        const txt = document.createElement('span');
        txt.textContent = item.text;
        const src = document.createElement('span');
        src.className = 'punishment-item-source';
        src.textContent = `السبب: ${item.habitName}`;

        meta.appendChild(txt);
        meta.appendChild(src);

        const clearBtn = document.createElement('button');
        clearBtn.type = 'button';
        clearBtn.className = 'btn btn-soft btn-sm';
        clearBtn.textContent = 'تم التنفيذ ✓';
        clearBtn.addEventListener('click', function () {
          state = L.clearActivePunishment(state, item.id);
          persist();
          renderCards();
          renderSettingsDrawer();
          showToast('تم إكمال العقوبة وإزالتها من القائمة ✨');
        });

        row.appendChild(meta);
        row.appendChild(clearBtn);
        els.activePunishmentsList.appendChild(row);
      });
    }

    els.punishmentsConfigList.innerHTML = '';
    state.punishments.forEach(function (text, index) {
      const li = document.createElement('li');
      li.className = 'punishment-item-row';

      const span = document.createElement('span');
      span.textContent = text;
      span.style.flex = '1';

      const actions = document.createElement('div');
      actions.className = 'punishment-row-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'card-tool-btn';
      editBtn.title = 'تعديل العقوبة';
      editBtn.textContent = '✎';
      editBtn.addEventListener('click', function () {
        li.innerHTML = '';
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'form-input';
        input.value = text;
        input.maxLength = 100;

        const saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'btn btn-primary btn-sm';
        saveBtn.textContent = 'حفظ';
        saveBtn.addEventListener('click', function () {
          const val = input.value.trim();
          if (val) {
            state.punishments[index] = val;
            persist();
          }
          renderSettingsDrawer();
        });

        li.appendChild(input);
        li.appendChild(saveBtn);
        input.focus();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'card-tool-btn delete-btn';
      delBtn.title = 'حذف العقوبة';
      delBtn.textContent = '✕';
      delBtn.addEventListener('click', function () {
        if (state.punishments.length <= 1) {
          showToast('يجب أن تحتوي القائمة على عقوبة واحدة على الأقل');
          return;
        }
        state.punishments.splice(index, 1);
        persist();
        renderSettingsDrawer();
      });

      actions.appendChild(editBtn);
      actions.appendChild(delBtn);

      li.appendChild(span);
      li.appendChild(actions);
      els.punishmentsConfigList.appendChild(li);
    });
  }

  /* ---------------------------------------------------------
   * Event Bindings
   * --------------------------------------------------------- */
  function bindEvents() {
    els.notifPermBtn.addEventListener('click', function () {
      requestNotificationPermission(false);
    });

    els.soundToggleBtn.addEventListener('click', function () {
      state.settings.soundEnabled = !state.settings.soundEnabled;
      persist();
      renderProgressHeader();
      if (state.settings.soundEnabled) {
        playSoftChime('test');
      }
    });

    els.openSettingsBtn.addEventListener('click', openSettingsDrawer);
    els.viewActivePunishmentsBtn.addEventListener('click', openSettingsDrawer);
    els.closeDrawerBtn.addEventListener('click', closeSettingsDrawer);
    els.settingsDrawerBackdrop.addEventListener('click', closeSettingsDrawer);

    els.openAddSectionBtn.addEventListener('click', openAddModal);

    els.dismissBannerBtn.addEventListener('click', function () {
      const now = Date.now();
      state.habits.forEach(function (h) {
        if (L.evaluateHabit(h, now, state).phase === 'warning') {
          bannerDismissedForIds.add(h.id);
        }
      });
      els.warningBanner.classList.add('hidden');
    });

    els.habitsGrid.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      handleCardAction(btn.dataset.action, btn.dataset.id);
    });

    document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const modalId = btn.getAttribute('data-close-modal');
        document.getElementById(modalId).classList.add('hidden');
      });
    });

    [els.editModal, els.addModal, els.confirmWarningModal].forEach(function (modal) {
      modal.addEventListener('click', function (e) {
        if (e.target === modal) {
          modal.classList.add('hidden');
        }
      });
    });

    els.confirmWarningStayBtn.addEventListener('click', function () {
      pendingConfirmAction = null;
      els.confirmWarningModal.classList.add('hidden');
    });

    els.confirmWarningProceedBtn.addEventListener('click', function () {
      const fn = pendingConfirmAction;
      pendingConfirmAction = null;
      els.confirmWarningModal.classList.add('hidden');
      if (typeof fn === 'function') fn();
    });

    els.editModeDurationBtn.addEventListener('click', function () {
      setEditMode('duration');
    });
    els.editModeTargetBtn.addEventListener('click', function () {
      setEditMode('targetTime');
    });
    els.editTargetTimeInput.addEventListener('input', updateTargetTimePreview);

    els.editDurationFields.querySelectorAll('.preset-chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        els.editHoursInput.value = chip.dataset.h;
        els.editMinutesInput.value = chip.dataset.m;
      });
    });

    els.editHabitForm.addEventListener('submit', function (e) {
      e.preventDefault();
      const id = els.editHabitId.value;
      const idx = state.habits.findIndex(function (h) { return h.id === id; });
      if (idx === -1) return;

      const name = els.editHabitName.value.trim();
      if (!name) return;

      let hours = Math.max(0, Math.min(23, parseInt(els.editHoursInput.value, 10) || 0));
      let minutes = Math.max(0, Math.min(59, parseInt(els.editMinutesInput.value, 10) || 0));
      if (hours === 0 && minutes === 0) minutes = 1;

      const updates = { name };
      if (editingHabitType === 'water') {
        updates.durationHours = hours;
        updates.durationMinutes = minutes;
        updates.dailyGoal = Math.max(1, Math.min(20, parseInt(els.editWaterGoalInput.value, 10) || 8));
      } else if (editingHabitType === 'coffee') {
        updates.targetTime = els.editTargetTimeInput.value || '18:00';
      } else if (editingHabitType === 'study') {
        updates.durationHours = hours;
        updates.durationMinutes = minutes;
      } else if (editingHabitType === 'sleep') {
        updates.targetTime = els.editTargetTimeInput.value || '01:30';
        updates.minSleepHours = Math.max(1, Math.min(16, parseInt(els.editSleepHoursInput.value, 10) || 8));
        updates.minSleepMinutes = Math.max(0, Math.min(59, parseInt(els.editSleepMinutesInput.value, 10) || 0));
      } else {
        updates.mode = editMode;
        updates.durationHours = hours;
        updates.durationMinutes = minutes;
        updates.targetTime = els.editTargetTimeInput.value || '20:00';
      }

      state.habits[idx] = L.updateHabitSchedule(state.habits[idx], updates, Date.now());
      bannerDismissedForIds.delete(id);
      persist();
      renderCards();
      els.editModal.classList.add('hidden');
      showToast(`تم تحديث إعدادات "${name}" ✨`);
    });

    els.addHabitForm.addEventListener('submit', function (e) {
      e.preventDefault();
      const name = els.newHabitName.value.trim();
      if (!name) return;

      const subtitle = els.newHabitSubtitle.value.trim() || 'عادة يومية مخصصة';
      let hours = Math.max(0, Math.min(23, parseInt(els.newHoursInput.value, 10) || 0));
      let minutes = Math.max(0, Math.min(59, parseInt(els.newMinutesInput.value, 10) || 0));
      if (hours === 0 && minutes === 0) minutes = 15;

      const newHabit = L.createHabit(
        {
          id: 'custom_' + Date.now(),
          type: 'custom',
          name,
          subtitle,
          icon: selectedNewIcon,
          isCore: false,
          mode: 'duration',
          durationHours: hours,
          durationMinutes: minutes
        },
        Date.now()
      );

      state.habits.push(newHabit);
      persist();
      renderCards();
      els.addModal.classList.add('hidden');
      showToast(`تمت إضافة قسم "${name}" بنجاح 🌸`);
    });

    els.acceptPunishmentBtn.addEventListener('click', function () {
      openNextPunishmentModal();
    });

    els.spinAgainPreviewBtn.addEventListener('click', function () {
      isPunishmentModalOpen = false;
      openPreviewPunishmentModal();
    });

    els.addPunishmentForm.addEventListener('submit', function (e) {
      e.preventDefault();
      const text = els.newPunishmentInput.value.trim();
      if (!text) return;
      state.punishments.push(text);
      els.newPunishmentInput.value = '';
      persist();
      renderSettingsDrawer();
      showToast('تمت إضافة العقوبة إلى القائمة 🎀');
    });

    els.restoreDefaultPunishmentsBtn.addEventListener('click', function () {
      state.punishments = L.DEFAULT_PUNISHMENTS.slice();
      persist();
      renderSettingsDrawer();
      showToast('تمت استعادة قائمة العقوبات الافتراضية ✨');
    });

    els.testRouletteBtn.addEventListener('click', function () {
      closeSettingsDrawer();
      openPreviewPunishmentModal();
    });

    els.drawerSoundBtn.addEventListener('click', function () {
      playSoftChime('test');
    });

    els.resetAllDayBtn.addEventListener('click', function () {
      const now = Date.now();
      state.habits = state.habits.map(function (h) {
        const fresh = L.resetHabitCycle(h, now);
        if (fresh.type === 'water') fresh.cupsToday = 0;
        if (fresh.type === 'study') fresh.sessionsToday = 0;
        return fresh;
      });
      state.lastActiveDate = L.getLocalDateKey(now);
      bannerDismissedForIds.clear();
      persist();
      renderCards();
      closeSettingsDrawer();
      showToast('تم بدء يوم جديد وتنشيط جميع المؤقتات 🌸');
    });

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) {
        tick();
      }
    });
  }

  /* ---------------------------------------------------------
   * Initialize App
   * --------------------------------------------------------- */
  function init() {
    updateDateHeader();
    updateNotificationUI();
    bindEvents();
    renderCards();
    requestNotificationPermission(true);

    tick();
    setInterval(tick, 250);
  }

  init();
})();
