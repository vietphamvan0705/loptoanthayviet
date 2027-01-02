// Giao diện gọn gàng, dịu mắt — Quản lý theo từng Nhóm, Khung giờ tùy chỉnh, Điểm danh + Báo vắng Zalo & Nhiều đợt nộp
(function (global) {
  const { esc, removeDiacritics, buildVietQrUrl, copyText, isMobileDevice, normalizeZaloPhone, zaloBridge, openZaloWithMessage, openZaloRecipientPicker, phoneButtons, shiftLabel, shiftBadge, openModal, confirmModal, promptModal, showToast } = global.UI;
  const BRAND_OPTIONS = ['TOÁN THẦY VIỆT', 'HKD DICH VU GIAO DUC THAO VIET'];
  const getBrandName = () => (global.Store && global.Store.getReceiptBrandName ? global.Store.getReceiptBrandName() : 'TOÁN THẦY VIỆT');

  const BANKS = [
    { id: 'MB', name: 'MB Bank' },
    { id: 'VCB', name: 'Vietcombank' },
    { id: 'BIDV', name: 'BIDV' },
    { id: 'ICB', name: 'VietinBank' },
    { id: 'TCB', name: 'Techcombank' },
    { id: 'ACB', name: 'ACB' },
    { id: 'VPB', name: 'VPBank' },
    { id: 'VBA', name: 'Agribank' },
    { id: 'TPB', name: 'TPBank' },
    { id: 'STB', name: 'Sacombank' },
    { id: 'VIB', name: 'VIB' },
    { id: 'SHB', name: 'SHB' }
  ];

  function isoToday(offsetDays = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function isoToVN(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    if (!m) return iso;
    return `${Number(m[3])}/${Number(m[2])}/${m[1]}`;
  }

  function vnToIso(vn) {
    const dt = global.Store.parseVNDate(vn);
    if (!dt) return isoToday(0);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }

  // Avatar chữ cái pastel tinh tế theo tên học sinh
  const AVATAR_PALETTE = [
    'bg-blue-50 text-blue-700',
    'bg-emerald-50 text-emerald-700',
    'bg-violet-50 text-violet-700',
    'bg-amber-50 text-amber-700',
    'bg-rose-50 text-rose-700',
    'bg-cyan-50 text-cyan-700'
  ];
  function studentAvatar(fullName) {
    const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
    const initials = parts.length >= 2
      ? (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase()
      : (parts[0] ? parts[0].slice(0, 2).toUpperCase() : '?');
    let hash = 0;
    for (let i = 0; i < fullName.length; i++) hash = (hash * 31 + fullName.charCodeAt(i)) % 997;
    const cls = AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
    return `<span class="avatar-chip ${cls}">${esc(initials)}</span>`;
  }

  // ===== MÀN HÌNH CHÍNH CỦA 1 NHÓM (GỌN 1 KHỐI ĐẦU, DỊU MẮT) =====
  function renderGroupWorkspace(uiState) {
    const grp = global.Store.getGroup(uiState.activeGroup) || global.Store.data.groups[0];
    const canRevenue = global.Store.canViewRevenue();
    const isAdmin = global.Store.isAdmin();
    const periods = global.Store.getGroupPeriods(grp.code);
    const subMode = uiState.groupSubMode || 'students'; // 'students' | 'sessions' | 'scores' | 'school-scores'

    const allInGroup = global.Store.data.students.filter((s) => s.groupCode === grp.code);
    const activeAll = allInGroup.filter((s) => s.status === 'active');
    const droppedAll = allInGroup.filter((s) => s.status === 'dropped');
    const sessions = global.Store.data.sessions.filter((b) => b.groupCode === grp.code);
    const lastSess = sessions[sessions.length - 1];
    const groupTotalRev = canRevenue ? allInGroup.reduce((sum, s) => sum + global.Store.getStudentTotalPaid(s), 0) : null;
    const periodProgress = global.Store.getGroupPeriodProgress(grp.code);
    const fullTkbLabel = (global.Store.formatWeeklyScheduleLabel && grp.weeklySchedule && grp.weeklySchedule.length > 0)
      ? global.Store.formatWeeklyScheduleLabel(grp.weeklySchedule)
      : (grp.scheduleLabel || '');

    // Lịch dạy Hôm nay & Buổi sắp tới kế tiếp của riêng nhóm này
    const todaySchedAll = global.Store.getScheduledGroupsForOffset(0);
    const todayItem = (todaySchedAll.items || []).find((it) => it.group.code === grp.code) || null;
    const todayDateVN = todaySchedAll.dateVN;
    const todayExistingSess = sessions.find((s) => s.dateStr === todayDateVN) || (todayItem && todayItem.todaySession) || null;
    const todayOffRec = (todayItem && todayItem.offRecord)
      || (global.Store.data.cancelledSessions || []).find((c) => c.groupCode === grp.code && c.dateStr === todayDateVN)
      || null;
    const todaySlotTxt = (todayItem && todayItem.defaultSlot) || (todayExistingSess && shiftLabel(todayExistingSess.timeSlot || todayExistingSess.shift)) || grp.defaultSlot || '';
    const lastTopicSess = sessions.slice().reverse().find((b) => String(b.lessonTopic || '').trim() || String(b.materialLink || '').trim()) || null;

    let nextUpcoming = null;
    for (let off = 1; off <= 14; off++) {
      const sc = global.Store.getScheduledGroupsForOffset(off);
      const found = (sc.items || []).find((it) => it.group.code === grp.code);
      if (found) {
        nextUpcoming = {
          offset: off,
          iso: isoToday(off),
          dayLabel: sc.dayLabel,
          dateVN: sc.dateVN,
          slot: found.defaultSlot || grp.defaultSlot || '',
          offRecord: found.offRecord || null
        };
        break;
      }
    }

    const totalPlanned = periodProgress.reduce((a, p) => a + (Number(p.plannedSessions) || 0), 0);
    const totalTaught = sessions.length;
    const totalLeft = Math.max(0, totalPlanned - totalTaught);
    const totalPct = totalPlanned > 0 ? Math.min(100, Math.round((totalTaught / totalPlanned) * 100)) : 0;
    const totalDone = totalPlanned > 0 && totalLeft === 0;
    const totalCollected = canRevenue ? periodProgress.reduce((a, p) => a + (Number(p.actualCollected) || 0), 0) : null;
    const totalExpected = canRevenue ? periodProgress.reduce((a, p) => a + (Number(p.expectedGroupRev) || 0), 0) : null;

    const infoTabHtml = `
      <div class="space-y-3.5 tabular-nums">
        <!-- 1. THÔNG TIN CHI TIẾT & 4 Ô CHỈ SỐ NHÓM CHUẨN iOS 27 -->
        <div class="space-y-2.5">
          <div class="ios27-section-label">
            <span>Thông tin nhóm ${esc(grp.code)}</span>
            <span class="font-bold text-teal-800 normal-case tracking-normal">${global.Store.formatMoney(grp.pricePerSession)}/buổi</span>
          </div>
          ${fullTkbLabel ? `
            <div style="--card-tint: #0d9488;" class="glass-tint-card px-3.5 py-2.5 flex items-center gap-2 text-xs text-slate-800 font-bold">
              <i data-lucide="calendar-clock" class="w-4 h-4 theme-accent-text shrink-0"></i>
              <span class="min-w-0 truncate">TKB: ${esc(fullTkbLabel)}</span>
            </div>
          ` : ''}
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
            <div style="--card-tint: #0284c7;" class="glass-tint-card px-3.5 py-3 flex flex-col justify-center">
              <span class="text-[11px] text-sky-900/75 font-semibold">HS đang học</span>
              <span class="text-xl font-bold text-sky-950 mt-0.5 leading-tight">${activeAll.length} <span class="text-[11px] font-semibold text-slate-500">HS</span></span>
            </div>
            <div style="--card-tint: #6366f1;" class="glass-tint-card px-3.5 py-3 flex flex-col justify-center">
              <span class="text-[11px] text-indigo-900/75 font-semibold">Buổi đã dạy</span>
              <span class="text-xl font-bold text-indigo-950 mt-0.5 leading-tight">${sessions.length} <span class="text-[11px] font-semibold text-slate-500">buổi</span></span>
            </div>
            ${lastSess ? `
              <button type="button" data-action="open-attendance" data-id="${esc(lastSess.id)}" style="--card-tint: #0d9488;" class="glass-tint-card px-3.5 py-3 text-left flex flex-col justify-center transition active:scale-[0.98]">
                <span class="text-[11px] text-teal-900/75 font-semibold">Buổi gần nhất</span>
                <span class="text-[15px] font-bold theme-accent-text mt-0.5 truncate">${esc(lastSess.dateStr)} ›</span>
              </button>
            ` : `
              <div style="--card-tint: #64748b;" class="glass-tint-card px-3.5 py-3 flex flex-col justify-center">
                <span class="text-[11px] text-slate-600 font-semibold">Buổi gần nhất</span>
                <span class="text-sm font-bold text-slate-400 mt-0.5">—</span>
              </div>
            `}
            ${canRevenue ? `
              <div style="--card-tint: #059669;" class="glass-tint-card px-3.5 py-3 flex flex-col justify-center">
                <span class="text-[11px] text-emerald-800 font-semibold">Tổng thu nhóm</span>
                <span class="text-base font-bold text-emerald-800 mt-0.5 whitespace-nowrap truncate">${global.Store.formatMoney(groupTotalRev)}</span>
              </div>
            ` : ''}
          </div>
          <div class="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
            ${grp.zaloGroupUrl ? `
              <a href="${esc(grp.zaloGroupUrl)}" target="_blank" rel="noopener" class="h-9 px-3.5 rounded-full bg-white/90 hover:bg-sky-50 text-sky-700 border border-sky-200/90 text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-xs transition">
                <i data-lucide="message-circle" class="w-3.5 h-3.5 shrink-0"></i><span>Mở nhóm Zalo</span>
              </a>
            ` : ''}
            ${isAdmin ? `
              <button type="button" data-action="edit-group" data-group="${esc(grp.code)}" class="h-9 px-3.5 rounded-full bg-white/90 hover:bg-slate-50 text-slate-700 border border-slate-200/90 text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-xs transition">
                <i data-lucide="settings-2" class="w-3.5 h-3.5 shrink-0"></i><span>Cài đặt nhóm</span>
              </button>
            ` : ''}
            <button type="button" data-action="open-add-student" class="h-9 px-3.5 rounded-full bg-white/90 hover:bg-slate-50 text-slate-700 border border-slate-200/90 text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-xs transition">
              <i data-lucide="user-plus" class="w-3.5 h-3.5 shrink-0"></i><span>Thêm học sinh</span>
            </button>
            <button type="button" data-action="open-new-session" class="h-9 px-3.5 rounded-full theme-accent-btn text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-xs transition ${!grp.zaloGroupUrl && isAdmin ? 'col-span-2 sm:col-span-1' : ''}">
              <i data-lucide="plus" class="w-3.5 h-3.5 shrink-0"></i><span>Buổi dạy mới</span>
            </button>
          </div>
        </div>

        <!-- 2. LỊCH HÔM NAY & BUỔI SẮP TỚI CỦA NHÓM -->
        ${(todayItem || todayExistingSess || todayOffRec || nextUpcoming) ? `
          <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            ${(todayItem || todayExistingSess || todayOffRec) ? `
              <div style="--card-tint: ${todayOffRec ? '#e11d48' : todayExistingSess ? '#059669' : '#0d9488'};" class="glass-tint-card p-3.5 flex flex-col gap-2.5 text-xs">
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5">
                    <span class="px-2 py-0.5 rounded-full theme-accent-btn text-[10px] font-bold shrink-0">Hôm nay</span>
                    <span class="font-bold text-slate-900 truncate">${esc(todaySchedAll.dayLabel)} (${esc(todayDateVN)})</span>
                  </div>
                  <div class="text-[11.5px] font-bold theme-accent-text mt-1 tabular-nums">${esc(todaySlotTxt)}${todayOffRec && todayOffRec.reason ? ` · <span class="text-rose-600">${esc(todayOffRec.reason)}</span>` : ''}</div>
                  ${lastTopicSess && lastTopicSess.lessonTopic ? `<div class="text-[11px] text-slate-600 mt-0.5 truncate" title="${esc(lastTopicSess.lessonTopic)}">📝 Bài gần nhất (B${lastTopicSess.sessionNumber}): <b>${esc(lastTopicSess.lessonTopic)}</b></div>` : ''}
                </div>
                <div class="grid grid-flow-col auto-cols-fr gap-1.5 w-full">
                  ${todayExistingSess
                    ? `<button data-action="open-attendance" data-id="${esc(todayExistingSess.id)}" class="h-8 px-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center w-full truncate">✓ Điểm danh B${todayExistingSess.sessionNumber}</button>`
                    : todayOffRec
                      ? `<button data-action="view-cancelled-session" data-off-id="${esc(todayOffRec.id)}" class="h-8 px-3 rounded-full bg-rose-100 hover:bg-rose-200 text-rose-700 text-xs font-bold inline-flex items-center justify-center w-full truncate">Đã báo nghỉ</button>`
                      : `
                        <button data-action="remind-schedule" data-group="${esc(grp.code)}" data-date="${esc(isoToday(0))}" data-slot="${esc(todaySlotTxt)}" class="h-8 px-2.5 rounded-full bg-white/90 hover:bg-teal-50 theme-accent-text border border-teal-200 text-xs font-bold inline-flex items-center justify-center w-full truncate">Nhắc</button>
                        <button data-action="cancel-session-today" data-group="${esc(grp.code)}" data-slot="${esc(todaySlotTxt)}" class="h-8 px-2.5 rounded-full bg-white/90 hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-200 text-xs font-bold inline-flex items-center justify-center w-full truncate">Nghỉ</button>
                        <button data-action="quick-attend-today" data-group="${esc(grp.code)}" data-slot="${esc(todaySlotTxt)}" class="h-8 px-2.5 rounded-full theme-accent-btn text-white text-xs font-bold inline-flex items-center justify-center w-full truncate">Điểm danh</button>
                      `}
                </div>
              </div>
            ` : ''}
            ${nextUpcoming ? `
              <div style="--card-tint: ${nextUpcoming.offRecord ? '#e11d48' : '#d97706'};" class="glass-tint-card p-3.5 flex flex-col justify-between gap-2.5 text-xs ${!(todayItem || todayExistingSess || todayOffRec) ? 'md:col-span-2' : ''}">
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5">
                    <span class="px-2 py-0.5 rounded-full bg-amber-400/90 text-slate-950 text-[10px] font-bold shrink-0">${nextUpcoming.offset === 1 ? 'Ngày mai' : 'Buổi sắp tới'}</span>
                    <span class="font-bold ${nextUpcoming.offRecord ? 'text-rose-800 line-through' : 'text-slate-900'} truncate">${esc(nextUpcoming.dayLabel)} (${esc(nextUpcoming.dateVN)})</span>
                  </div>
                  <div class="text-[11.5px] font-bold text-amber-800 mt-1 tabular-nums">${esc(nextUpcoming.slot)}${nextUpcoming.offRecord && nextUpcoming.offRecord.reason ? ` · <span class="text-rose-600">${esc(nextUpcoming.offRecord.reason)}</span>` : ''}</div>
                </div>
                <div class="grid grid-flow-col auto-cols-fr gap-1.5 w-full">
                  ${nextUpcoming.offRecord
                    ? `<button data-action="view-cancelled-session" data-off-id="${esc(nextUpcoming.offRecord.id)}" class="h-8 px-3 rounded-full bg-rose-100 hover:bg-rose-200 text-rose-700 text-xs font-bold inline-flex items-center justify-center w-full truncate">Đã báo nghỉ</button>`
                    : `
                      <button data-action="remind-schedule" data-group="${esc(grp.code)}" data-date="${esc(nextUpcoming.iso)}" data-slot="${esc(nextUpcoming.slot)}" class="h-8 px-2.5 rounded-full bg-white/90 hover:bg-teal-50 theme-accent-text border border-teal-200 text-xs font-bold inline-flex items-center justify-center w-full truncate">Nhắc lịch</button>
                      <button data-action="cancel-session-date" data-group="${esc(grp.code)}" data-date="${esc(nextUpcoming.iso)}" data-slot="${esc(nextUpcoming.slot)}" class="h-8 px-2.5 rounded-full bg-white/90 hover:bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center justify-center w-full truncate">Báo nghỉ sớm</button>
                    `}
                </div>
              </div>
            ` : ''}
          </div>
        ` : ''}

        <!-- 3. TIẾN ĐỘ CÁC ĐỢT HỌC PHÍ CỦA NHÓM -->
        <div>
          <div class="ios27-section-label">
            <span>Tiến độ các đợt (${totalTaught}/${totalPlanned || '?'}b)</span>
            ${totalLeft > 0 ? `<span class="font-semibold opacity-75 normal-case tracking-normal">Còn ${totalLeft}b</span>` : '<span class="font-bold text-emerald-700 normal-case tracking-normal">✓ Hoàn thành</span>'}
          </div>
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            ${periodProgress.map((pp) => {
              const pct = pp.plannedSessions > 0 ? Math.min(100, Math.round((pp.taughtSessions / pp.plannedSessions) * 100)) : 0;
              const done = pp.plannedSessions > 0 && pp.remainingSessions === 0;
              return `
                <button data-action="${isAdmin ? 'edit-group' : ''}" data-group="${esc(grp.code)}" style="--card-tint: ${done ? '#059669' : '#0d9488'};" class="glass-tint-card p-3 text-left transition active:scale-[0.98] space-y-1.5">
                  <div class="flex items-center justify-between gap-1 text-xs">
                    <span class="font-bold text-slate-900 truncate">${esc(pp.name)}</span>
                    <span class="tabular-nums font-bold shrink-0 ${done ? 'text-emerald-700' : 'text-teal-800'}">${pp.taughtSessions}/${pp.plannedSessions || '?'}b</span>
                  </div>
                  <div class="mini-progress">
                    <div class="mini-progress-bar ${done ? 'bg-emerald-500' : 'theme-accent-bar'}" style="width:${pct}%"></div>
                  </div>
                  <div class="flex flex-wrap items-center justify-between gap-1 text-[10.5px] text-slate-500 tabular-nums">
                    <span>${done ? 'Hoàn thành' : `Còn ${pp.remainingSessions}b`}</span>
                    ${canRevenue ? `<span class="truncate"><b class="text-slate-800">${global.Store.formatMoney(pp.actualCollected)}</b>${pp.expectedGroupRev > 0 ? ` / ${global.Store.formatMoney(pp.expectedGroupRev)}` : ''}</span>` : ''}
                  </div>
                </button>
              `;
            }).join('')}
            <button data-action="${isAdmin ? 'edit-group' : ''}" data-group="${esc(grp.code)}" style="--card-tint: #4f46e5;" class="glass-tint-card col-span-2 lg:col-span-1 p-3 text-left transition active:scale-[0.98] space-y-1.5">
              <div class="flex items-center justify-between gap-2 text-xs">
                <span class="font-bold text-indigo-950 truncate">Tổng chung (${periodProgress.length} đợt)</span>
                <span class="tabular-nums font-bold shrink-0 ${totalDone ? 'text-emerald-700' : 'text-indigo-700'}">${totalTaught}/${totalPlanned || '?'} buổi</span>
              </div>
              <div class="mini-progress">
                <div class="mini-progress-bar ${totalDone ? 'bg-emerald-500' : 'theme-accent-bar'}" style="width:${totalPct}%"></div>
              </div>
              <div class="flex items-center justify-between text-[11px] text-indigo-800/80 tabular-nums">
                <span>${totalDone ? 'Đã đủ buổi' : `Còn ${totalLeft} buổi`}</span>
                ${canRevenue ? `<span><b class="text-indigo-950">${global.Store.formatMoney(totalCollected)}</b>${totalExpected > 0 ? ` / ${global.Store.formatMoney(totalExpected)}` : ''}</span>` : ''}
              </div>
            </button>
          </div>
        </div>
      </div>
    `;

    const overflowBannerHtml = (() => {
      const ov = global.Store.getGroupOverflowStatus(grp.code);
      if (!ov.hasOverflow) return '';
      return `
        <div class="p-2.5 rounded-2xl bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="flex items-center gap-2 text-amber-950">
            <span class="px-2 py-0.5 rounded-md bg-amber-500 text-white font-bold text-[10px] shrink-0">Vượt +${ov.overflowSessions}b</span>
            <span>Đã dạy <b>${ov.totalTaught}/${ov.totalPlanned}b</b> (hết <b>${esc(ov.lastPeriodName)}</b>).</span>
          </div>
          ${isAdmin ? `
            <button data-action="advance-group-period" data-group="${esc(grp.code)}" class="px-2.5 py-1 rounded-full bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shrink-0">
              ${ov.nextExistingPeriod ? `+ Bật ${esc(ov.suggestedName)}` : `+ Sang ${esc(ov.suggestedName)}`}
            </button>
          ` : ''}
        </div>
      `;
    })();

    return `
      <div class="space-y-3">
        <!-- HEADER NHÓM CỐ ĐỊNH 1 DÒNG SIÊU GỌN + THANH TAB CON iOS 27 -->
        <div class="grp-fixed-head">
          <div class="card-pro overflow-hidden">
            <div class="theme-hero-head px-3.5 py-2.5 flex items-center justify-between gap-2 text-white">
              <div class="flex items-center gap-2 min-w-0">
                <button type="button" data-action="open-groups-picker" class="lg:hidden w-8 h-8 rounded-full bg-white/18 hover:bg-white/28 border border-white/25 text-white inline-flex items-center justify-center shrink-0 transition" title="Chọn nhóm lớp khác" aria-label="Về danh sách nhóm">
                  <i data-lucide="chevron-left" class="w-4 h-4"></i>
                </button>
                <span class="w-2.5 h-2.5 rounded-full shrink-0 ring-2 ring-white/50" style="background:${grp.color}"></span>
                <h1 class="text-[17px] sm:text-xl font-bold text-white tracking-[-0.01em] truncate">${esc(grp.name)}</h1>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <button type="button" data-action="open-add-student" class="h-8 px-2.5 rounded-full bg-white/18 hover:bg-white/28 border border-white/25 text-white text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap transition" title="Thêm học sinh mới">
                  <i data-lucide="user-plus" class="w-3.5 h-3.5 shrink-0"></i><span>HS</span>
                </button>
                <button type="button" data-action="open-new-session" class="h-8 px-3 rounded-full bg-white text-teal-900 hover:bg-white/90 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shadow-xs transition" title="Tạo buổi dạy mới">
                  <i data-lucide="plus" class="w-3.5 h-3.5 shrink-0"></i><span>Buổi</span>
                </button>
                ${isAdmin ? `
                  <button type="button" data-action="edit-group" data-group="${esc(grp.code)}" class="w-8 h-8 rounded-full bg-white/18 hover:bg-white/28 border border-white/25 text-white inline-flex items-center justify-center shrink-0 transition" title="Cài đặt nhóm" aria-label="Cài đặt nhóm">
                    <i data-lucide="settings-2" class="w-3.5 h-3.5"></i>
                  </button>
                ` : ''}
              </div>
            </div>

            <!-- TAB CON KIỂU iOS 27 PILL SEGMENTED CONTROL -->
            <div class="px-2 py-1.5 bg-white/90 border-t border-slate-200/80">
              <div class="grid ${grp.grade === 10 ? 'grid-cols-5' : 'grid-cols-4'} gap-0.5 p-1 rounded-full bg-teal-900/10 text-[11px] sm:text-xs">
                ${[
                  ['students', `HS (${activeAll.length})`],
                  ['info', `Thông tin`],
                  ['sessions', `Buổi (${sessions.length})`],
                  ['scores', `Điểm`],
                  ...(grp.grade === 10 ? [['school-scores', 'Trường']] : [])
                ].map(([id, lbl]) => `
                  <button data-action="group-sub" data-sub="${id}"
                    class="py-1.5 px-0.5 rounded-full font-bold whitespace-nowrap truncate transition ${subMode === id ? 'theme-accent-btn shadow-sm' : 'text-teal-950/75 hover:text-teal-950'}">
                    ${lbl}
                  </button>
                `).join('')}
              </div>
            </div>
          </div>
        </div>

        <!-- NỘI DUNG THEO TAB CON -->
        <div class="grp-scroll-body space-y-3">
          ${overflowBannerHtml}
          ${subMode === 'info'
            ? infoTabHtml
            : subMode === 'sessions'
              ? renderGroupSessionsTab(grp, sessions)
              : subMode === 'scores'
                ? renderGroupScores(grp)
                : subMode === 'school-scores'
                  ? renderSchoolScoresCompare(uiState)
                  : renderGroupStudentsTab(uiState, grp, periods, activeAll, droppedAll, canRevenue, isAdmin)}
        </div>
      </div>
    `;
  }

  // ===== TAB 1: DANH SÁCH HỌC SINH & HỌC PHÍ (THOÁNG, ÍT RỐI) =====
  function renderGroupStudentsTab(uiState, grp, periods, activeAll, droppedAll, canRevenue, isAdmin) {
    const q = (uiState.groupSearch || '').trim().toLowerCase();
    const filterVal = uiState.groupPayFilter || 'all';
    const sortVal = uiState.groupSort || 'name';

    const hasCustomPeriodFees = (s) => s.customPeriodFees && typeof s.customPeriodFees === 'object' && Object.keys(s.customPeriodFees).length > 0;
    const isCustomFeeStudent = (s) => (s.feeMode || 'group') !== 'group' || hasCustomPeriodFees(s);
    const customFeeCount = activeAll.filter(isCustomFeeStudent).length;
    const renderCustomFeeBadge = (s) => {
      const m = s.feeMode || 'group';
      if (m === 'custom_rate') {
        const k = Math.round((Number(s.customRate) || 0) / 1000);
        return `<span class="px-2 py-0.5 rounded-full bg-violet-600 text-white text-[10px] font-bold shadow-xs shrink-0" title="Tính tiền riêng: ${global.Store.formatMoney(s.customRate)}/buổi">★ ${k}k/b</span>`;
      }
      if (m === 'fixed') {
        return `<span class="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-bold shadow-xs shrink-0" title="Trọn gói cố định: ${global.Store.formatMoney(s.fixedFee)}">★ Trọn gói</span>`;
      }
      if (m === 'exempt') {
        return `<span class="px-2 py-0.5 rounded-full bg-fuchsia-600 text-white text-[10px] font-bold shadow-xs shrink-0" title="Miễn học phí">★ Miễn HP</span>`;
      }
      if (hasCustomPeriodFees(s)) {
        const cnt = Object.keys(s.customPeriodFees).length;
        return `<span class="px-2 py-0.5 rounded-full bg-violet-600 text-white text-[10px] font-bold shadow-xs shrink-0" title="Đặt số tiền riêng cho ${cnt} đợt">★ Mức riêng (${cnt} đợt)</span>`;
      }
      return '';
    };
    const customRowCls = (s) => {
      const m = s.feeMode || 'group';
      if (m === 'custom_rate' || hasCustomPeriodFees(s)) return 'bg-violet-50/45 hover:bg-violet-50/80 border-l-4 border-l-violet-500';
      if (m === 'fixed') return 'bg-amber-50/45 hover:bg-amber-50/80 border-l-4 border-l-amber-500';
      if (m === 'exempt') return 'bg-fuchsia-50/40 hover:bg-fuchsia-50/75 border-l-4 border-l-fuchsia-500';
      return 'hover:bg-zinc-50/70';
    };

    const progList = global.Store.getGroupPeriodProgress(grp.code);
    const completedPeriodIds = new Set(
      progList.filter((pp) => pp.plannedSessions > 0 && pp.remainingSessions === 0).map((pp) => pp.id)
    );
    const canHideCompleted = periods.length > 1 && completedPeriodIds.size > 0 && completedPeriodIds.size < periods.length;
    const hideCompleted = !!(uiState.hideCompletedPeriods && canHideCompleted);
    const visiblePeriods = hideCompleted ? periods.filter((p) => !completedPeriodIds.has(p.id)) : periods;

    const filtered = activeAll.filter((s) => {
      if (filterVal === 'owing') {
        if (global.Store.getStudentTuitionSummary(s).remaining <= 0) return false;
      } else if (filterVal === 'custom_fee') {
        if (!isCustomFeeStudent(s)) return false;
      } else if (filterVal.startsWith('unpaid:')) {
        const pid = filterVal.split(':')[1];
        if (pid === 'p1' && grp.code === '10.3') return false;
        const pay = global.Store.getStudentPayment(s, pid);
        if (pay.exempt || pay.amount > 0) return false;
        const sCfg = global.Store.getStudentPeriodConfig(s, pid);
        if (sCfg.missedWholePeriod || sCfg.expectedPerStudent <= 0) return false;
      }
      if (q) {
        const qTokens = removeDiacritics(q).toLowerCase().split(/\s+/).filter(Boolean);
        const hay = removeDiacritics([s.studentCode, s.fullName, s.schoolClass, s.phone1, s.phone2, s.studentPhone, s.fatherPhone, s.motherPhone, s.note].join(' ')).toLowerCase();
        if (!qTokens.every((tk) => hay.includes(tk))) return false;
      }
      return true;
    });

    const cmpName = (a, b) => {
      const na = a.fullName.trim().split(/\s+/).pop() || a.fullName;
      const nb = b.fullName.trim().split(/\s+/).pop() || b.fullName;
      return na.localeCompare(nb, 'vi') || a.fullName.localeCompare(b.fullName, 'vi');
    };
    const startTs = (s) => {
      const d = global.Store.parseVNDate(s.startDate);
      return d ? d.getTime() : 0;
    };
    const sumMap = new Map();
    const getSum = (s) => {
      if (!sumMap.has(s.id)) sumMap.set(s.id, global.Store.getStudentTuitionSummary(s));
      return sumMap.get(s.id);
    };

    if (sortVal === 'name') {
      filtered.sort(cmpName);
    } else if (sortVal === 'name_desc') {
      filtered.sort((a, b) => cmpName(b, a));
    } else if (sortVal === 'code') {
      filtered.sort((a, b) => String(a.studentCode || 'zzz').localeCompare(String(b.studentCode || 'zzz'), 'vi', { numeric: true }));
    } else if (sortVal === 'start_asc') {
      filtered.sort((a, b) => (startTs(a) - startTs(b)) || cmpName(a, b));
    } else if (sortVal === 'start_desc') {
      filtered.sort((a, b) => (startTs(b) - startTs(a)) || cmpName(a, b));
    } else if (sortVal === 'sessions_desc') {
      filtered.sort((a, b) => (getSum(b).attendedSessions - getSum(a).attendedSessions) || cmpName(a, b));
    } else if (sortVal === 'absent') {
      filtered.sort((a, b) => (global.Store.getStudentAbsences(b.id).length - global.Store.getStudentAbsences(a.id).length) || cmpName(a, b));
    } else if (sortVal === 'owing') {
      filtered.sort((a, b) => (getSum(b).remaining - getSum(a).remaining) || cmpName(a, b));
    } else if (sortVal === 'owing_periods') {
      filtered.sort((a, b) => (getSum(b).remainingByPeriods - getSum(a).remainingByPeriods) || cmpName(a, b));
    } else if (sortVal === 'paid_desc') {
      filtered.sort((a, b) => (getSum(b).paidTotal - getSum(a).paidTotal) || cmpName(a, b));
    } else if (sortVal === 'paid_asc') {
      filtered.sort((a, b) => (getSum(a).paidTotal - getSum(b).paidTotal) || cmpName(a, b));
    } else if (sortVal === 'class') {
      filtered.sort((a, b) => String(a.schoolClass || 'zzz').localeCompare(String(b.schoolClass || 'zzz'), 'vi', { numeric: true }) || cmpName(a, b));
    } else if (sortVal === 'school') {
      filtered.sort((a, b) => String(a.school || 'zzz').localeCompare(String(b.school || 'zzz'), 'vi') || cmpName(a, b));
    }

    return `
      <!-- THANH TÌM KIẾM & LỌC VIÊN THUỐC CHUẨN iOS 27 -->
      <div class="ios-inset-list p-3 space-y-2.5">
        <div class="grid grid-cols-1 md:grid-cols-12 gap-2">
          <div class="relative md:col-span-5">
            <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"></i>
            <input id="grp-search" value="${esc(uiState.groupSearch)}" placeholder="Tìm học sinh, mã HS, lớp, SĐT..."
              class="w-full h-10 pl-10 pr-9 rounded-full border border-slate-200/90 bg-slate-50/80 focus:bg-white text-base sm:text-sm focus:border-teal-500 outline-none transition" />
            <button type="button" id="grp-search-clear" title="Xóa từ khóa" class="${uiState.groupSearch ? '' : 'hidden'} w-6 h-6 rounded-full bg-slate-200/85 hover:bg-slate-300/85 text-slate-600 inline-flex items-center justify-center text-[11px] font-bold absolute right-2 top-1/2 -translate-y-1/2 transition">✕</button>
          </div>
          <div class="grid grid-cols-2 md:contents gap-2">
            <div class="md:col-span-3">
              ${(() => {
                const owingList = activeAll.filter((s) => global.Store.getStudentTuitionSummary(s).remaining > 0);
                const owingTotal = owingList.reduce((acc, s) => acc + Math.max(0, global.Store.getStudentTuitionSummary(s).remaining || 0), 0);
                return `
              <select id="grp-filter-select" class="w-full h-9 px-3 rounded-full border border-slate-200/90 bg-white text-xs sm:text-sm font-semibold text-slate-700 outline-none focus:border-teal-500">
                <option value="all" ${filterVal === 'all' ? 'selected' : ''}>Tất cả (${activeAll.length})</option>
                <option value="owing" ${filterVal === 'owing' ? 'selected' : ''}>Thiếu tiền (${owingList.length} HS · ${global.Store.formatMoney(owingTotal)})</option>
                <option value="custom_fee" ${filterVal === 'custom_fee' ? 'selected' : ''}>★ Tính tiền riêng (${customFeeCount})</option>
                ${periods.map((p) => {
                  if (p.id === 'p1' && grp.code === '10.3') return '';
                  const key = 'unpaid:' + p.id;
                  const pName = global.Store.getGroupPeriodName(grp.code, p);
                  return `<option value="${esc(key)}" ${filterVal === key ? 'selected' : ''}>Chưa nộp ${esc(pName)}</option>`;
                }).join('')}
              </select>`;
              })()}
            </div>
            <div class="md:col-span-4">
              <select id="grp-sort-select" class="w-full h-9 px-3 rounded-full border border-slate-200/90 bg-white text-xs sm:text-sm font-semibold text-slate-700 outline-none focus:border-teal-500" title="Sắp xếp danh sách học sinh">
                <optgroup label="Theo tên & Mã HS">
                  <option value="name" ${sortVal === 'name' ? 'selected' : ''}>Sắp: Tên (A → Z)</option>
                  <option value="name_desc" ${sortVal === 'name_desc' ? 'selected' : ''}>Tên (Z → A)</option>
                  <option value="code" ${sortVal === 'code' ? 'selected' : ''}>Theo Mã HS (HS0001 → ...)</option>
                  <option value="default" ${sortVal === 'default' ? 'selected' : ''}>Thứ tự gốc trong sổ</option>
                </optgroup>
                <optgroup label="Theo ngày nhập học & Chuyên cần">
                  <option value="start_desc" ${sortVal === 'start_desc' ? 'selected' : ''}>Ngày nhập học: Mới nhất → Cũ nhất</option>
                  <option value="start_asc" ${sortVal === 'start_asc' ? 'selected' : ''}>Ngày nhập học: Cũ nhất → Mới nhất</option>
                  <option value="sessions_desc" ${sortVal === 'sessions_desc' ? 'selected' : ''}>Số buổi đã học nhiều nhất</option>
                  <option value="absent" ${sortVal === 'absent' ? 'selected' : ''}>Vắng nhiều nhất</option>
                </optgroup>
                <optgroup label="Theo số tiền & Học phí">
                  <option value="owing" ${sortVal === 'owing' ? 'selected' : ''}>Thiếu tiền (theo buổi) nhiều nhất</option>
                  <option value="owing_periods" ${sortVal === 'owing_periods' ? 'selected' : ''}>Thiếu tiền (theo đợt) nhiều nhất</option>
                  <option value="paid_desc" ${sortVal === 'paid_desc' ? 'selected' : ''}>Đã nộp nhiều nhất</option>
                  <option value="paid_asc" ${sortVal === 'paid_asc' ? 'selected' : ''}>Đã nộp ít nhất (chưa nộp lên đầu)</option>
                </optgroup>
                <optgroup label="Theo Lớp & Trường">
                  <option value="class" ${sortVal === 'class' ? 'selected' : ''}>Theo lớp trường</option>
                  <option value="school" ${sortVal === 'school' ? 'selected' : ''}>Theo trường học</option>
                </optgroup>
              </select>
            </div>
          </div>
        </div>

        <!-- Hàng nút chức năng viên thuốc gọn đều -->
        <div class="pt-2 border-t border-slate-100 grid grid-cols-2 md:grid-cols-3 gap-2 w-full">
          <button data-action="open-batch-collect" data-group="${esc(grp.code)}" class="h-9 px-3 rounded-full border border-emerald-200 bg-emerald-50/80 hover:bg-emerald-100/80 text-emerald-800 text-xs font-bold inline-flex items-center justify-center gap-1.5 w-full transition" title="Tích chọn nhiều học sinh đã nộp để tự đẩy tiền đợt vào">
            <i data-lucide="check-square" class="w-3.5 h-3.5 shrink-0 text-emerald-600"></i> <span class="truncate">Thu nhanh đợt</span>
          </button>
          <button data-action="batch-remind" data-group="${esc(grp.code)}" class="h-9 px-3 rounded-full border border-slate-200/90 bg-white hover:bg-amber-50 text-slate-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 w-full transition">
            <i data-lucide="bell" class="w-3.5 h-3.5 shrink-0 text-amber-600"></i> <span class="truncate">Nhắc HP (${activeAll.filter((s) => (Number(global.Store.getStudentTuitionSummary(s).remainingByPeriods) || 0) > 0).length})</span>
          </button>
          <button type="button" data-action="toggle-compact-students" class="md:hidden h-9 px-3 rounded-full border text-xs font-bold inline-flex items-center justify-center gap-1.5 w-full transition ${uiState.compactStudents ? 'border-teal-300 bg-teal-50 text-teal-800' : 'border-slate-200/90 bg-white text-slate-700'}" title="Chuyển giữa thẻ đầy đủ và thẻ gọn">
            <i data-lucide="${uiState.compactStudents ? 'maximize-2' : 'minimize-2'}" class="w-3.5 h-3.5 shrink-0 theme-accent-text"></i> <span class="truncate">${uiState.compactStudents ? 'Xem đầy đủ' : 'Xem gọn'}</span>
          </button>
          <button type="button" data-action="group-more-tools" data-group="${esc(grp.code)}" class="h-9 px-3 rounded-full border border-slate-200/90 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 w-full transition" title="Thống kê đợt, In DS, Excel, Tính tiền riêng, Đợt nộp...">
            <i data-lucide="more-horizontal" class="w-3.5 h-3.5 shrink-0 text-slate-600"></i> <span class="truncate">Công cụ khác</span>
          </button>
        </div>
      </div>

      <!-- BẢNG HỌC SINH SANG TRỌNG, THOÁNG MẮT -->
      <div class="card-pro overflow-hidden">
        <!-- Máy tính -->
        <div class="hidden md:block table-scroll">
          <table class="w-full data-table text-sm">
            <thead>
              <tr class="border-b border-zinc-100 text-left">
                <th class="py-3 px-4 w-10 text-center">#</th>
                <th class="py-3 px-3">Học sinh</th>
                <th class="py-3 px-2.5 text-right">HP theo buổi</th>
                <th class="py-3 px-2.5 text-right">HP dự thu đợt</th>
                ${visiblePeriods.map((p) => `<th class="py-2.5 px-2.5 text-center leading-tight"><div class="text-[9px] font-semibold text-emerald-600/90 tracking-wider">ĐÃ NỘP</div><div class="text-[11px] font-bold text-slate-600 mt-0.5">${esc(global.Store.getGroupPeriodName(grp.code, p))}</div></th>`).join('')}
                <th class="py-3 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-zinc-100">
              ${filtered.length === 0 ? `
                <tr><td colspan="${5 + visiblePeriods.length}" class="py-12 text-center text-zinc-400">Không có học sinh nào.</td></tr>
              ` : filtered.map((s, idx) => {
                const absences = global.Store.getStudentAbsences(s.id);
                const sum = global.Store.getStudentTuitionSummary(s);
                const zaloCnt = global.Store.getStudentZaloContacts(s).length;
                return `
                  <tr class="${customRowCls(s)} transition">
                    <td class="py-3 px-4 text-center text-xs text-zinc-400 tabular-nums">${idx + 1}</td>
                    <td class="py-3 px-3">
                      <div class="flex items-center gap-3">
                        ${studentAvatar(s.fullName)}
                        <div class="min-w-0">
                          <div class="flex flex-wrap items-center gap-1.5">
                            <button data-action="view-student" data-id="${esc(s.id)}" class="font-semibold text-zinc-900 hover:text-blue-600 text-left truncate" title="Xem hồ sơ học sinh">${esc(s.fullName)}</button>
                            ${s.schoolClass ? `<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold shrink-0">${esc(s.schoolClass)}</span>` : ''}
                            ${renderPriorityBadge(s.priorityTag)}
                            ${renderCustomFeeBadge(s)}
                            <span class="text-[11px] font-mono text-zinc-400">${esc(s.studentCode)}</span>
                            <button data-action="quick-note" data-id="${esc(s.id)}" class="${s.note ? 'px-1.5 py-0.5 rounded bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/80 text-[10px] font-semibold max-w-[160px] truncate' : 'px-1 py-0.5 rounded text-zinc-300 hover:text-amber-600 hover:bg-amber-50 text-[10px] font-semibold'}" title="${s.note ? esc(s.note) + ' (bấm để sửa nhanh)' : 'Thêm ghi chú nhanh'}">${s.note ? `📝 ${esc(s.note)}` : '📝'}</button>
                            ${absences.length > 0 ? `<button data-action="view-absences" data-id="${esc(s.id)}" class="text-[11px] font-semibold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded-md hover:bg-rose-100">Vắng ${absences.length}b</button>` : ''}
                          </div>
                          <div class="text-xs text-zinc-400 mt-0.5 tabular-nums flex flex-wrap items-center gap-1.5">
                            <button data-action="config-student-fee" data-id="${esc(s.id)}" class="hover:text-zinc-700 hover:underline">
                              Từ ${esc(sum.startDate)} · ${sum.attendedSessions} buổi
                            </button>
                            ${s.rejoinDate ? `<span class="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">Học lại: ${esc(s.rejoinDate)}</span>` : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td class="py-3 px-2.5 text-right tabular-nums">
                      <button data-action="config-student-fee" data-id="${esc(s.id)}" class="px-2 py-1 rounded-lg hover:bg-zinc-100 transition text-right" title="Tính theo số buổi thực học (${sum.billableSessions} buổi)">
                        <div class="text-xs font-bold text-zinc-900">${global.Store.formatMoney(sum.expectedTotal)}</div>
                        <div class="text-[11px] font-medium ${sum.remaining > 0 ? 'text-rose-600' : 'text-emerald-600'}">
                          ${sum.remaining > 0 ? `Thiếu ${global.Store.formatMoney(sum.remaining)}` : 'Đã đủ'}
                        </div>
                      </button>
                    </td>
                    <td class="py-3 px-2.5 text-right tabular-nums">
                      <button data-action="${isAdmin ? 'manage-periods' : 'config-student-fee'}" data-id="${esc(s.id)}" class="px-2 py-1 rounded-lg hover:bg-zinc-100 transition text-right" title="Tổng dự thu các đợt của nhóm — bấm để chỉnh trong Đợt nộp">
                        <div class="text-xs font-bold text-indigo-800">${global.Store.formatMoney(sum.expectedByPeriods)}</div>
                        <div class="text-[11px] font-medium ${sum.remainingByPeriods > 0 ? 'text-amber-700' : 'text-emerald-600'}">
                          ${sum.remainingByPeriods > 0 ? `Thiếu ${global.Store.formatMoney(sum.remainingByPeriods)}` : 'Đã đủ'}
                        </div>
                      </button>
                    </td>
                    ${visiblePeriods.map((p) => `<td class="py-3 px-2 text-center">${renderMoneyButton(s, p, grp.code, false)}</td>`).join('')}
                    <td class="py-2.5 px-3.5 text-right whitespace-nowrap">
                      <div class="act-grid">
                        <button data-action="zalo-student" data-id="${esc(s.id)}" class="act-pill ${zaloCnt > 0 ? 'sky' : ''}" title="${zaloCnt > 0 ? `Chọn gửi Zalo (${zaloCnt} số)` : 'Chưa có SĐT Zalo — bấm để copy tin'}">
                          <i data-lucide="message-circle" class="w-3 h-3"></i><span>Zalo</span>
                        </button>
                        <button data-action="open-qr" data-id="${esc(s.id)}" class="act-pill indigo" title="Tạo mã VietQR học phí">
                          <i data-lucide="qr-code" class="w-3 h-3"></i><span>QR</span>
                        </button>
                        <button data-action="open-report-card" data-id="${esc(s.id)}" class="act-pill emerald" title="Xuất ảnh Phiếu báo học tập & học phí">
                          <i data-lucide="image" class="w-3 h-3"></i><span>Phiếu</span>
                        </button>
                        <button data-action="edit-student" data-id="${esc(s.id)}" class="act-pill" title="Sửa thông tin cá nhân & SĐT Zalo">
                          <i data-lucide="pencil" class="w-3 h-3"></i><span>Sửa</span>
                        </button>
                        <button data-action="quick-transfer" data-id="${esc(s.id)}" class="act-pill" title="Chuyển học sinh sang nhóm khác">
                          <i data-lucide="arrow-left-right" class="w-3 h-3"></i><span>Chuyển</span>
                        </button>
                        <button data-action="quick-drop" data-id="${esc(s.id)}" class="act-pill rose" title="Cho nghỉ học & tính tiền chốt sổ">
                          <i data-lucide="user-x" class="w-3 h-3"></i><span>Nghỉ</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>

        <!-- Điện thoại: Chế độ gọn = 1 hàng kiểu Danh bạ iOS 27 đồng bộ với Tất cả HS (bấm ra popup HS); Chế độ đầy đủ = thẻ từng đợt -->
        <div class="md:hidden p-2 list-zone">
          ${filtered.length === 0 ? `<div class="p-8 text-center text-sm text-slate-500 bg-white rounded-2xl">Không có học sinh nào.</div>` : (uiState.compactStudents ? `
            <div class="ios-inset-list">
              ${(() => {
                const avPalette = ['#0d9488', '#0284c7', '#6366f1', '#ec4899', '#d97706', '#059669', '#8b5cf6'];
                const getInit = (full) => {
                  const parts = String(full || '').trim().split(/\s+/).filter(Boolean);
                  if (parts.length === 0) return '?';
                  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
                  return (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase();
                };
                return filtered.map((s, idx) => {
                  const absences = global.Store.getStudentAbsences(s.id);
                  const sum = global.Store.getStudentTuitionSummary(s);
                  const remAmt = Math.max(0, Number(sum.remainingByPeriods) || 0);
                  const shortRem = remAmt >= 1000000
                    ? `${(remAmt / 1000000).toFixed(remAmt % 1000000 === 0 ? 0 : 2).replace(/\.?0+$/, '').replace('.', ',')}tr`
                    : `${Math.round(remAmt / 1000)}k`;
                  const avColor = avPalette[idx % avPalette.length];
                  const subParts = [`<span class="font-semibold text-slate-400 tabular-nums">#${idx + 1}</span>`];
                  if (s.schoolClass) subParts.push(`<span class="font-semibold text-teal-800/80">${esc(s.schoolClass)}</span>`);
                  if (absences.length > 0) subParts.push(`<span class="font-semibold text-rose-600">Vắng ${absences.length}b</span>`);
                  return `
                    <button type="button" data-action="view-student" data-id="${esc(s.id)}" class="ios-list-row">
                      <div class="flex items-center gap-2.5 min-w-0">
                        <span class="gsp-avatar" style="--av-c:${avColor}">${esc(getInit(s.fullName))}</span>
                        <div class="min-w-0">
                          <div class="font-bold text-[16.5px] leading-snug tracking-[-0.01em] text-slate-900 truncate">${esc(s.fullName)}</div>
                          <div class="flex items-center gap-1.5 mt-0.5 text-[11.5px] text-slate-500 truncate">${subParts.join(' · ')}</div>
                        </div>
                      </div>
                      <div class="flex items-center gap-1 shrink-0 tabular-nums">
                        ${remAmt > 0
                          ? `<span class="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10.5px] font-bold whitespace-nowrap">Thiếu ${shortRem}</span>`
                          : ''}
                        <span class="ios-chevron">›</span>
                      </div>
                    </button>
                  `;
                }).join('');
              })()}
            </div>
          ` : `
            <div class="space-y-2">
              ${filtered.map((s, idx) => {
                const phone = s.fatherPhone || s.motherPhone || s.studentPhone || s.phone1 || s.phone2;
                const absences = global.Store.getStudentAbsences(s.id);
                const sum = global.Store.getStudentTuitionSummary(s);
                const zaloCnt = global.Store.getStudentZaloContacts(s).length;
                const statusBarCls = (s.feeMode && s.feeMode !== 'group')
                  ? 'status-bar-custom'
                  : (sum.remaining > 0 ? 'status-bar-owing' : 'status-bar-paid');
                return `
                  <div class="list-card overflow-hidden ${statusBarCls} ${customRowCls(s)}">
                    <div class="stu-card-head px-3.5 py-2.5 flex items-start justify-between gap-2">
                      <div class="min-w-0">
                        <div class="flex flex-wrap items-center gap-1.5">
                          <button data-action="view-student" data-id="${esc(s.id)}" class="font-bold text-sm text-white hover:text-sky-200 text-left leading-snug">
                            ${idx + 1}. ${esc(s.fullName)}
                          </button>
                          ${s.schoolClass ? `<span class="px-1.5 py-0.5 rounded bg-white/20 border border-white/25 text-white text-[10px] font-bold shrink-0">${esc(s.schoolClass)}</span>` : ''}
                          ${s.rejoinDate ? `<span class="px-1.5 py-0.5 rounded bg-emerald-400/25 border border-emerald-200/40 text-emerald-100 text-[10px] font-bold shrink-0">Học lại: ${esc(s.rejoinDate)}</span>` : ''}
                          ${renderPriorityBadge(s.priorityTag)}
                          ${renderCustomFeeBadge(s)}
                        </div>
                        <div class="text-xs text-blue-100 mt-1 flex flex-wrap items-center gap-2">
                          <button data-action="config-student-fee" data-id="${esc(s.id)}" class="text-sky-200 font-semibold hover:underline">Từ ${esc(sum.startDate)} · ${sum.attendedSessions}b</button>
                          <button data-action="quick-note" data-id="${esc(s.id)}" class="${s.note ? 'px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-semibold max-w-[150px] truncate' : 'px-1.5 py-0.5 rounded bg-white/15 text-blue-100 hover:bg-white/25 text-[10px]'}" title="Ghi chú nhanh">${s.note ? `📝 ${esc(s.note)}` : '📝'}</button>
                          ${absences.length > 0 ? `<button data-action="view-absences" data-id="${esc(s.id)}" class="text-rose-800 font-bold bg-rose-100 border border-rose-300 px-1.5 py-0.5 rounded-md">Vắng ${absences.length}b</button>` : ''}
                        </div>
                      </div>
                      <span class="text-[11px] font-mono font-bold text-slate-800 bg-white px-2 py-0.5 rounded-md shrink-0 shadow-xs">${esc(s.studentCode || '')}</span>
                    </div>

                    <div class="p-3.5 space-y-2.5">
                      <div class="grid grid-cols-2 gap-2 text-xs tabular-nums">
                        <button data-action="config-student-fee" data-id="${esc(s.id)}" class="p-2.5 rounded-xl bg-slate-50 border border-slate-300/80 text-left">
                          <div class="text-[10px] text-slate-500 font-semibold">HP theo buổi (${sum.attendedSessions}b)</div>
                          <div class="font-bold text-slate-900 mt-0.5">${global.Store.formatMoney(sum.expectedTotal)}</div>
                          <div class="text-[10px] font-bold ${sum.remaining > 0 ? 'text-rose-600' : 'text-emerald-600'}">${sum.remaining > 0 ? 'Thiếu ' + global.Store.formatMoney(sum.remaining) : '✓ Đã đủ'}</div>
                        </button>
                        <button data-action="${isAdmin ? 'manage-periods' : 'config-student-fee'}" data-id="${esc(s.id)}" class="p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200 text-left">
                          <div class="text-[10px] theme-accent-text font-semibold">HP dự thu đợt</div>
                          <div class="font-bold text-indigo-900 mt-0.5">${global.Store.formatMoney(sum.expectedByPeriods)}</div>
                          <div class="text-[10px] font-bold ${sum.remainingByPeriods > 0 ? 'text-amber-700' : 'text-emerald-600'}">${sum.remainingByPeriods > 0 ? 'Thiếu ' + global.Store.formatMoney(sum.remainingByPeriods) : '✓ Đã đủ'}</div>
                        </button>
                      </div>

                      <div class="grid grid-cols-2 gap-2">
                        ${periods.map((p) => `
                          <div>
                            <div class="text-[10px] font-semibold text-slate-500 mb-0.5"><span class="text-emerald-700">Đã nộp</span> · ${esc(global.Store.getGroupPeriodName(grp.code, p))}</div>
                            ${renderMoneyButton(s, p, grp.code, true)}
                          </div>
                        `).join('')}
                      </div>

                      <div class="space-y-1.5 pt-2 border-t border-slate-200 text-xs">
                        ${(phone || zaloCnt > 0) ? `
                          <div class="grid grid-flow-col auto-cols-fr gap-1.5">
                            ${phone ? `<a href="tel:${esc(phone)}" class="h-8 px-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold inline-flex items-center justify-center w-full truncate">Gọi</a>` : ''}
                            ${zaloCnt > 0 ? `<button data-action="zalo-student" data-id="${esc(s.id)}" class="h-8 px-2 rounded-lg bg-sky-50 border border-sky-200 text-sky-700 font-bold inline-flex items-center justify-center w-full truncate">Zalo (${zaloCnt})</button>` : ''}
                            <button data-action="open-qr" data-id="${esc(s.id)}" class="h-8 px-2 rounded-lg bg-indigo-50 border border-indigo-200 theme-accent-text font-bold inline-flex items-center justify-center w-full truncate">QR</button>
                          </div>
                        ` : `
                          <button data-action="open-qr" data-id="${esc(s.id)}" class="h-8 px-2 rounded-lg bg-indigo-50 border border-indigo-200 theme-accent-text font-bold inline-flex items-center justify-center w-full">Mã QR học phí</button>
                        `}
                        <div class="grid grid-cols-4 gap-1.5 text-slate-700 font-semibold">
                          <button data-action="open-report-card" data-id="${esc(s.id)}" class="h-8 px-1.5 rounded-lg bg-slate-100 border border-slate-300/80 text-slate-700 inline-flex items-center justify-center w-full truncate">Phiếu</button>
                          <button data-action="quick-transfer" data-id="${esc(s.id)}" class="h-8 px-1.5 rounded-lg bg-slate-100 border border-slate-300/80 text-slate-700 inline-flex items-center justify-center w-full truncate">Chuyển</button>
                          <button data-action="edit-student" data-id="${esc(s.id)}" class="h-8 px-1.5 rounded-lg bg-slate-100 border border-slate-300/80 text-slate-700 inline-flex items-center justify-center w-full truncate">Sửa</button>
                          <button data-action="quick-drop" data-id="${esc(s.id)}" class="h-8 px-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-600 inline-flex items-center justify-center w-full truncate">Nghỉ</button>
                        </div>
                      </div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          `)}
        </div>
      </div>

      <!-- HỌC SINH ĐÃ NGHỈ (THU GỌN CHUẨN iOS 27) -->
      ${droppedAll.length > 0 ? `
        <div class="ios-inset-list">
          <button type="button" data-action="toggle-dropped" class="ios-list-row">
            <span class="flex items-center gap-2.5 min-w-0">
              <span class="ios-list-ico ios27-squircle bg-slate-500 text-white"><i data-lucide="user-x" class="w-4 h-4"></i></span>
              <span class="font-bold text-[14.5px] text-slate-800 truncate">Học sinh đã nghỉ (${droppedAll.length})</span>
            </span>
            <span class="text-xs font-bold text-teal-700 shrink-0">${uiState.showDropped ? 'Ẩn ▴' : 'Hiện ▾'}</span>
          </button>
          ${uiState.showDropped ? `
            <div class="ios27-row-details-body space-y-2">
              ${droppedAll.map((s) => {
                const grossPaid = global.Store.getStudentGrossPaid ? global.Store.getStudentGrossPaid(s) : global.Store.getStudentTotalPaid(s);
                const refAmt = global.Store.getStudentRefundAmount ? global.Store.getStudentRefundAmount(s) : 0;
                return `
                <div class="px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div class="min-w-0">
                    <span class="font-bold text-slate-500 line-through">${esc(s.fullName)}</span>
                    ${s.note ? `<span class="text-slate-400 ml-2">${esc(s.note)}</span>` : ''}
                  </div>
                  <div class="flex flex-wrap items-center gap-2 shrink-0">
                    <span class="text-slate-500 tabular-nums">Đã nộp: <b>${global.Store.formatMoney(grossPaid)}</b></span>
                    ${refAmt > 0 ? `<span class="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 font-bold text-[11px]">Hoàn: −${global.Store.formatMoney(refAmt)}</span>` : ''}
                    ${isAdmin ? `<button data-action="refund-student" data-id="${esc(s.id)}" class="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 font-bold">${refAmt > 0 ? 'Sửa hoàn' : 'Hoàn tiền'}</button>` : ''}
                    <button data-action="restore-student" data-id="${esc(s.id)}" class="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold">Học lại</button>
                  </div>
                </div>
              `;
              }).join('')}
            </div>
          ` : ''}
        </div>
      ` : ''}
    `;
  }

  function renderMoneyButton(s, period, groupCode, fullWidth) {
    const w = fullWidth ? 'w-full' : 'min-w-[100px]';
    const pay = global.Store.getStudentPayment(s, period.id);
    if (pay.exempt) {
      return `<button data-action="quick-money" data-id="${esc(s.id)}" data-period="${esc(period.id)}" class="${w} px-2.5 py-1.5 rounded-lg bg-zinc-100 text-zinc-600 text-xs font-medium hover:bg-zinc-200 transition">Miễn phí</button>`;
    }
    if (pay.amount > 0) {
      const hasExtra = (pay.materialFee > 0) || (pay.otherFee > 0);
      const subText = hasExtra
        ? `HP ${(pay.tuitionFee / 1000).toFixed(0)}k${pay.materialFee ? ` + TL ${(pay.materialFee / 1000).toFixed(0)}k` : ''}${pay.otherFee ? ` + Khác ${(pay.otherFee / 1000).toFixed(0)}k` : ''}`
        : ([pay.method, pay.paidDate].filter(Boolean).join(' · ') || 'Đã nộp');
      return `<button data-action="quick-money" data-id="${esc(s.id)}" data-period="${esc(period.id)}" class="${w} px-2.5 py-1 rounded-lg bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100/80 transition text-center tabular-nums" title="${esc(subText)}">
        <div class="text-xs font-bold">${global.Store.formatMoney(pay.amount)}</div>
        <div class="text-[10px] text-emerald-700/75 truncate">${esc(subText)}</div>
      </button>`;
    }
    const sCfg = global.Store.getStudentPeriodConfig(s, period);
    if (sCfg && sCfg.missedWholePeriod) {
      return `<button data-action="quick-money" data-id="${esc(s.id)}" data-period="${esc(period.id)}" class="${w} px-2 py-1.5 rounded-lg bg-slate-50 text-slate-400 text-[11px] font-medium hover:bg-slate-100 hover:text-slate-600 transition" title="Học sinh vào học từ ${esc(s.startDate || '—')} (sau khi đợt này kết thúc)">Vào sau đợt</button>`;
    }
    if (period.id === 'p1' && groupCode === '10.3' && !sCfg.expectedPerStudent) {
      return `<button data-action="quick-money" data-id="${esc(s.id)}" data-period="${esc(period.id)}" class="${w} px-2 py-1.5 rounded-lg text-zinc-300 text-xs hover:bg-zinc-50">—</button>`;
    }
    if (sCfg && sCfg.billingOpen === false) {
      return `<button data-action="quick-money" data-id="${esc(s.id)}" data-period="${esc(period.id)}" class="${w} px-2 py-1.5 rounded-lg border border-dashed border-sky-200 bg-sky-50/50 text-sky-700 text-[11px] font-semibold hover:bg-sky-100 transition" title="Đợt này đang ở chế độ Đếm buổi · Chưa thu HP (bấm nếu phụ huynh đóng sớm)">Chưa thu</button>`;
    }
    return `<button data-action="quick-money" data-id="${esc(s.id)}" data-period="${esc(period.id)}" class="${w} px-2.5 py-1.5 rounded-lg border border-dashed border-zinc-200 text-zinc-400 text-xs font-medium hover:border-zinc-900 hover:text-zinc-900 transition">+ Nhập</button>`;
  }

  // ===== TAB 2: LỊCH & ĐIỂM DANH CỦA NHÓM (CHUẨN iOS 27) =====
  function renderGroupSessionsTab(grp, sessions) {
    const list = sessions.slice().reverse();
    const absSessionsCount = list.filter((b) => Object.values(b.attendance || {}).includes('absent')).length;
    const unmarkedCount = list.filter((b) => Object.keys(b.attendance || {}).length === 0).length;
    const filterJs = (mode) => `const w=this.closest('[data-gsess-wrap]');if(!w)return;w.querySelectorAll('[data-gsess-f]').forEach(btn=>{const on=btn.dataset.gsessF==='${mode}';btn.className=on?'h-8 px-3 rounded-full theme-accent-btn text-xs font-bold whitespace-nowrap shadow-xs transition':'h-8 px-3 rounded-full bg-white/90 border border-slate-200 text-slate-600 text-xs font-bold whitespace-nowrap transition';});let shown=0;w.querySelectorAll('[data-gsess-row]').forEach(r=>{const ok='${mode}'==='all'||('${mode}'==='absent'&&r.dataset.hasAbs==='1')||('${mode}'==='unmarked'&&r.dataset.unmarked==='1');r.style.display=ok?'':'none';if(ok)shown++;});const em=w.querySelector('[data-gsess-empty]');if(em)em.classList.toggle('hidden',shown>0);`;
    return `
      <div class="space-y-3" data-gsess-wrap="1">
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button data-action="open-period-stats" data-group="${esc(grp.code)}" class="h-9 px-3 rounded-full bg-white/90 border border-teal-200/90 text-xs font-bold theme-accent-text hover:bg-teal-50 text-center w-full truncate shadow-xs transition">Thống kê đợt</button>
          <button data-action="reschedule-group-session" data-group="${esc(grp.code)}" class="h-9 px-3 rounded-full bg-white/90 border border-amber-200 text-xs font-bold text-amber-800 hover:bg-amber-50 text-center w-full truncate shadow-xs transition">Đổi giờ / Bù</button>
          <button data-action="cancel-next-group-session" data-group="${esc(grp.code)}" class="h-9 px-3 rounded-full bg-white/90 border border-rose-200 text-xs font-bold text-rose-700 hover:bg-rose-50 text-center w-full truncate shadow-xs transition">Báo nghỉ sớm</button>
          <button data-action="manage-slots" class="h-9 px-3 rounded-full bg-white/90 border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 text-center w-full truncate shadow-xs transition">Khung giờ</button>
        </div>

        ${list.length > 0 ? `
          <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 tabular-nums">
            <button type="button" data-gsess-f="all" onclick="${filterJs('all')}" class="h-8 px-3 rounded-full theme-accent-btn text-xs font-bold whitespace-nowrap shadow-xs transition">Tất cả (${list.length})</button>
            <button type="button" data-gsess-f="absent" onclick="${filterJs('absent')}" class="h-8 px-3 rounded-full bg-white/90 border border-slate-200 text-slate-600 text-xs font-bold whitespace-nowrap transition">Có vắng (${absSessionsCount})</button>
            <button type="button" data-gsess-f="unmarked" onclick="${filterJs('unmarked')}" class="h-8 px-3 rounded-full bg-white/90 border border-slate-200 text-slate-600 text-xs font-bold whitespace-nowrap transition">Chưa ĐD (${unmarkedCount})</button>
          </div>
        ` : ''}

        <div>
          <div class="ios27-section-label">
            <span>Buổi dạy nhóm ${esc(grp.code)}</span>
            <span class="font-semibold opacity-75 normal-case tracking-normal tabular-nums">${list.length} buổi</span>
          </div>
          ${list.length === 0 ? `<div class="ios-inset-list p-6 text-center text-sm text-slate-400">Chưa có buổi dạy nào.</div>` : `
            <div class="ios-inset-list">
              ${list.map((b) => {
                const vals = Object.values(b.attendance || {});
                const abs = vals.filter((v) => v === 'absent').length;
                const exc = vals.filter((v) => v === 'excused').length;
                const slotTxt = shiftLabel(b.timeSlot || b.shift);
                const badgeBg = abs > 0 ? '#e11d48' : vals.length ? '#059669' : (grp.color || '#007aff');
                const hasDraft = (() => {
                  try {
                    const raw = localStorage.getItem(`ql_att_draft_v1_${b.id}`);
                    if (!raw) return false;
                    const d = JSON.parse(raw);
                    return !!(d && d.sessionId === b.id && Date.now() - (d.savedAt || 0) < 24 * 3600 * 1000);
                  } catch { return false; }
                })();
                return `
                  <button type="button" data-action="open-attendance" data-id="${esc(b.id)}" data-gsess-row="1" data-has-abs="${abs > 0 ? '1' : '0'}" data-unmarked="${vals.length === 0 ? '1' : '0'}" class="ios-list-row">
                    <div class="flex items-center gap-3 min-w-0 flex-1">
                      <span class="ios27-group-badge !w-9 !h-9 !rounded-[11px] !text-[11.5px] tabular-nums" style="--grp-color:${badgeBg}">B${b.sessionNumber}</span>
                      <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-1.5 min-w-0">
                          <span class="font-bold text-[15px] text-slate-900 tabular-nums shrink-0">${esc(b.dateStr)}</span>
                          <span class="text-xs font-semibold theme-accent-text truncate">· ${esc(slotTxt)}</span>
                          ${b.isMakeup ? '<span class="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold shrink-0">Bù</span>' : ''}
                          ${hasDraft ? '<span class="px-1.5 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10px] font-bold shrink-0 whitespace-nowrap">● Nháp</span>' : ''}
                        </div>
                        ${b.lessonTopic ? `<div class="text-xs text-slate-500 truncate mt-0.5" title="${esc(b.lessonTopic)}">📝 ${esc(b.lessonTopic)}</div>` : ''}
                      </div>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                      <span class="text-[11.5px] whitespace-nowrap ${abs > 0 ? 'px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 font-bold' : vals.length ? 'text-emerald-700 font-bold' : 'text-slate-400 font-semibold'}">
                        ${vals.length ? (abs > 0 ? `Vắng ${abs}${exc ? ` · P${exc}` : ''}` : exc > 0 ? `Phép ${exc}` : '✓ Đủ') : 'Điểm danh'}
                      </span>
                      <span class="ios-chevron">›</span>
                    </div>
                  </button>
                `;
              }).join('')}
              <div data-gsess-empty="1" class="hidden p-6 text-center text-sm text-slate-400">Không có buổi nào khớp bộ lọc.</div>
            </div>
          `}
        </div>
      </div>
    `;
  }

  // ===== TAB 3: BẢNG ĐIỂM NHÓM (CHUẨN iOS 27) =====
  function renderGroupScores(grp) {
    const allScores = global.Store.data.scores.filter((r) => r.groupCode === grp.code);
    const stMap = new Map();
    global.Store.data.students.forEach((s) => stMap.set(s.fullName.trim().toLowerCase(), s));
    const s1Nums = allScores.map((r) => r.score1).filter((v) => v !== null && v !== undefined && v !== '').map(Number).filter((n) => !Number.isNaN(n));
    const avgL1 = s1Nums.length ? (s1Nums.reduce((a, b) => a + b, 0) / s1Nums.length).toFixed(2) : '—';
    const lowCount = allScores.filter((r) => {
      const a = r.score1 !== null && r.score1 !== undefined && r.score1 !== '' ? Number(r.score1) : null;
      const b = r.score2 !== null && r.score2 !== undefined && r.score2 !== '' ? Number(r.score2) : null;
      return (a !== null && a < 5) || (b !== null && b < 5);
    }).length;
    const fmt = (v) => {
      if (v === null || v === undefined || v === '') return '<span class="text-slate-300">—</span>';
      const n = Number(v);
      const cls = n >= 8 ? 'text-emerald-700' : n >= 6.5 ? 'text-blue-700' : n >= 5 ? 'text-amber-600' : 'text-rose-600';
      return `<span class="font-bold ${cls}">${n.toFixed(2).replace(/\.00$/, '')}</span>`;
    };
    return `
      <div class="space-y-3" data-scores-wrap="1">
        <div class="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          <button data-action="batch-add-score" data-group="${esc(grp.code)}" class="h-9 px-3.5 rounded-full theme-accent-btn text-white text-xs font-bold inline-flex items-center justify-center text-center w-full sm:w-auto truncate shadow-xs">⚡ Nhập điểm cả lớp</button>
          <button data-action="add-score" data-grade="${grp.grade}" data-group="${esc(grp.code)}" class="h-9 px-3.5 rounded-full bg-white/90 border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold inline-flex items-center justify-center text-center w-full sm:w-auto truncate shadow-xs">+ Thêm 1 HS</button>
          ${lowCount > 0 ? `<button type="button" onclick="const box=this.closest('[data-scores-wrap]');const on=this.dataset.on!=='1';this.dataset.on=on?'1':'0';this.className=on?'col-span-2 sm:col-span-1 h-9 px-3.5 rounded-full bg-rose-600 text-white text-xs font-bold inline-flex items-center justify-center text-center w-full sm:w-auto':'col-span-2 sm:col-span-1 h-9 px-3.5 rounded-full bg-white/90 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center justify-center text-center w-full sm:w-auto';box.querySelectorAll('[data-score-card]').forEach(c=>{c.style.display=(!on||c.dataset.low==='1')?'':'none';});" class="col-span-2 sm:col-span-1 h-9 px-3.5 rounded-full bg-white/90 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center justify-center text-center w-full sm:w-auto">Lọc dưới TB (${lowCount})</button>` : ''}
        </div>

        <div>
          <div class="ios27-section-label">
            <span>Bảng điểm nhóm ${esc(grp.code)} (${allScores.length} HS)</span>
            <span class="font-bold text-teal-800 normal-case tracking-normal tabular-nums">TB L1: ${avgL1}</span>
          </div>
          ${allScores.length === 0 ? '<div class="ios-inset-list p-6 text-center text-sm text-slate-400">Nhóm này chưa có dữ liệu điểm.</div>' : `
            <div class="ios-inset-list">
              ${allScores.map((r, i) => {
                const st = stMap.get(r.studentName.trim().toLowerCase());
                const phone = st ? (st.phone1 || st.phone2) : '';
                const n1 = r.score1 !== null && r.score1 !== undefined && r.score1 !== '' ? Number(r.score1) : null;
                const n2 = r.score2 !== null && r.score2 !== undefined && r.score2 !== '' ? Number(r.score2) : null;
                const isLow = (n1 !== null && n1 < 5) || (n2 !== null && n2 < 5);
                let trendBadge = '';
                if (n1 !== null && n2 !== null) {
                  const diff = Number((n2 - n1).toFixed(2));
                  if (diff > 0) trendBadge = `<span class="px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">↑ +${diff}</span>`;
                  else if (diff < 0) trendBadge = `<span class="px-1.5 py-0.5 rounded-full bg-rose-50 text-rose-600 text-[10px] font-bold">↓ ${diff}</span>`;
                }
                return `
                  <div data-score-card="1" data-low="${isLow ? '1' : '0'}" class="ios-list-row !cursor-default">
                    <div class="min-w-0 flex-1">
                      <div class="flex items-center gap-1.5 min-w-0">
                        <span class="w-2 h-2 rounded-full shrink-0 ${isLow ? 'bg-rose-500' : 'bg-emerald-500'}"></span>
                        <span class="font-bold text-[15px] text-slate-900 truncate">${i + 1}. ${esc(r.studentName)}</span>
                        ${trendBadge}
                      </div>
                      <div class="flex flex-wrap items-center gap-2.5 text-xs text-slate-600 mt-0.5 pl-3.5 tabular-nums">
                        <span>L1: ${fmt(r.score1)}</span>
                        ${(grp.grade === 10 || n2 !== null) ? `<span>L2: ${fmt(r.score2)}</span>` : ''}
                        ${r.note ? `<span class="text-[11px] text-slate-400 truncate">· ${esc(r.note)}</span>` : ''}
                      </div>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                      <button data-action="zalo-score" data-name="${esc(r.studentName)}" data-group="${esc(grp.code)}" data-s1="${r.score1 ?? ''}" data-s2="${r.score2 ?? ''}" data-phone="${esc(phone)}"
                        class="h-7 px-2.5 rounded-full bg-sky-50 border border-sky-200 text-sky-700 hover:bg-sky-100 text-[11px] font-bold">Zalo</button>
                      <button data-action="edit-score" data-id="${esc(r.id)}" class="h-7 px-2.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 hover:bg-slate-200 text-[11px] font-semibold">Sửa</button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          `}
        </div>
      </div>
    `;
  }

  // ===== TAB 4: ĐỐI CHIẾU LỚP TRƯỜNG (10A5-10A10 · CHUẨN iOS 27) =====
  function renderSchoolScoresCompare(uiState) {
    const f = uiState.schoolScoreFilter || { search: '', schoolClass: 'all', issueOnly: false };
    const q = (f.search || '').trim().toLowerCase();
    const tutoringMap = new Map();
    global.Store.data.students.forEach((s) => {
      if (s.grade === 10) tutoringMap.set(s.fullName.trim().toLowerCase(), s.groupCode);
    });
    const rows = (global.Store.data.schoolScores || []).filter((r) => {
      if (f.schoolClass !== 'all' && r.schoolClass !== f.schoolClass) return false;
      if (f.issueOnly && !r.note) return false;
      if (q && !`${r.studentName} ${r.schoolClass} ${r.note}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const fmt = (v) => (v === null || v === undefined || v === '') ? '—' : Number(v).toFixed(2).replace(/\.00$/, '');

    return `
      <div class="space-y-3">
        <div class="ios-inset-list p-3 flex flex-wrap gap-2">
          <input id="ssc-search" value="${esc(f.search)}" placeholder="Tìm tên HS, Sai SBD..." class="flex-1 min-w-[180px] h-10 px-3.5 rounded-full border border-slate-200 bg-white text-base sm:text-sm" />
          <select id="ssc-class" class="h-10 px-3 rounded-full border border-slate-200 text-base sm:text-xs font-semibold bg-white">
            <option value="all" ${f.schoolClass === 'all' ? 'selected' : ''}>Tất cả lớp (10A5–10A10)</option>
            ${['10A5', '10A7', '10A9', '10A10'].map((c) => `<option value="${c}" ${f.schoolClass === c ? 'selected' : ''}>Lớp ${c}</option>`).join('')}
          </select>
          <label class="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full bg-rose-50 border border-rose-200/80 text-xs font-bold text-rose-700 cursor-pointer">
            <input id="ssc-issue" type="checkbox" ${f.issueOnly ? 'checked' : ''} /> Chỉ lọc lỗi
          </label>
        </div>
        <div>
          <div class="ios27-section-label">
            <span>Đối chiếu điểm trên trường</span>
            <span class="font-semibold opacity-75 normal-case tracking-normal tabular-nums">${rows.length} HS</span>
          </div>
          ${rows.length === 0 ? '<div class="ios-inset-list p-6 text-center text-sm text-slate-400">Không có dữ liệu phù hợp.</div>' : `
            <div class="ios-inset-list">
              ${rows.map((r) => {
                const grp = tutoringMap.get(r.studentName.trim().toLowerCase());
                return `
                  <div class="ios-list-row !cursor-default">
                    <div class="min-w-0 flex-1">
                      <div class="flex items-center gap-2 min-w-0">
                        <span class="font-bold text-[15px] text-slate-900 truncate">${esc(r.studentName)}</span>
                        <span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10.5px] font-bold shrink-0">${esc(r.schoolClass)}</span>
                      </div>
                      <div class="text-xs text-slate-500 mt-0.5 truncate">
                        ${grp ? `<b class="text-teal-700">Nhóm ${esc(grp)}</b>` : '<span>Ngoài nhóm</span>'}${r.note ? ` · <span class="text-rose-600 font-bold">${esc(r.note)}</span>` : ''}
                      </div>
                    </div>
                    <div class="flex items-center gap-2.5 text-xs font-bold shrink-0 tabular-nums">
                      <span class="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700">B1: ${fmt(r.exam1)}</span>
                      <span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">B2: ${fmt(r.exam2)}</span>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          `}
        </div>
      </div>
    `;
  }

  // ===== MÀN HÌNH TRANG CHỦ (LỊCH TUẦN MINI T2-CN · NGÀY ĐANG CHỌN · NGÀY MAI · 7 NGÀY TỚI) =====
  function renderHome(uiState = {}) {
    const isAdmin = global.Store.isAdmin();
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const parseRangeMin = (slotStr) => {
      const parts = String(slotStr || '').split(/\s*[-–]\s*/);
      const toM = (s, fb) => {
        const m = /(\d{1,2})\s*[hH:]\s*(\d{0,2})/.exec(String(s || ''));
        return m ? Number(m[1]) * 60 + Number(m[2] || 0) : fb;
      };
      const st = toM(parts[0], 17 * 60);
      const en = toM(parts[1], st + 120);
      return [st, en];
    };
    const pad2 = (n) => String(n).padStart(2, '0');
    const nowClock = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;

    // Lấy đủ ca dạy của một ngày (gồm cả lịch cố định lẫn buổi dạy bù đã mở ngoài lịch)
    const normVNDate = (s) => {
      const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(s || '').trim());
      return m ? `${Number(m[1])}/${Number(m[2])}/${m[3]}` : String(s || '').trim();
    };
    const getDayScheduleBundle = (offset) => {
      const sc = global.Store.getScheduledGroupsForOffset(offset);
      const scNorm = normVNDate(sc.dateVN);
      const list = (sc.items || []).slice();
      const existingGroupCodes = new Set(list.map((it) => it.group.code));
      (global.Store.data.sessions || []).forEach((b) => {
        if (normVNDate(b.dateStr) !== scNorm || existingGroupCodes.has(b.groupCode)) return;
        const g = global.Store.getGroup(b.groupCode);
        if (!g) return;
        const activeCount = (global.Store.data.students || []).filter((s) => s.groupCode === g.code && s.status === 'active').length;
        list.push({
          group: g,
          activeCount,
          todaySession: b,
          offRecord: null,
          defaultSlot: b.timeSlot || b.shift || g.defaultSlot || ''
        });
      });
      list.sort((a, b) => parseRangeMin(a.defaultSlot)[0] - parseRangeMin(b.defaultSlot)[0]);
      return { ...sc, iso: isoToday(offset), items: list };
    };

    // Dải 7 ngày trong tuần đang chọn (T2 -> CN, hỗ trợ lùi/tiến tuần)
    const todayDow = now.getDay(); // 0=CN, 1=T2..6=T7
    const weekOffset = Number.isFinite(Number(uiState.homeWeekOffset)) ? Number(uiState.homeWeekOffset) : 0;
    const monOffset = (todayDow === 0 ? -6 : 1 - todayDow) + weekOffset * 7;
    const shortLabels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
    const selectedOffset = Number.isFinite(Number(uiState.homeDayOffset)) ? Number(uiState.homeDayOffset) : 0;
    const weekStrip = shortLabels.map((lbl, idx) => {
      const off = monOffset + idx;
      const dt = new Date(now);
      dt.setDate(now.getDate() + off);
      const bundle = getDayScheduleBundle(off);
      return {
        lbl,
        off,
        dayNum: dt.getDate(),
        fullDate: `${pad2(dt.getDate())}/${pad2(dt.getMonth() + 1)}/${dt.getFullYear()}`,
        isToday: off === 0,
        isSelected: off === selectedOffset,
        bundle
      };
    });
    const weekRangeLabel = `${weekStrip[0].fullDate} – ${weekStrip[6].fullDate}`;
    const gridByCount = (n) => (n <= 1 ? 'grid-cols-1' : (n === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'));
    const renderPeriodProgress = (prep, maxW = '200px', extraWrapCls = '') => {
      if (!prep || !prep.periodText) return '';
      const pct = Number(prep.periodPct) || 0;
      const isUrgent = prep.hasPlanned && pct >= 95;
      const isNear = prep.hasPlanned && pct >= 80 && pct < 95;
      const textCls = isUrgent ? 'font-bold text-rose-700' : (isNear ? 'font-bold text-amber-700' : 'text-slate-500 font-medium');
      const pctCls = isUrgent ? 'text-rose-700' : (isNear ? 'text-amber-700' : 'text-slate-400');
      const barStyle = isUrgent
        ? 'background:linear-gradient(90deg,#e11d48,#f43f5e);'
        : isNear
          ? 'background:linear-gradient(90deg,#d97706,#f59e0b);'
          : '';
      const barCls = (isUrgent || isNear) ? '' : 'theme-accent-bar';
      const billBadge = (prep.hasPlanned && prep.billingOpen === false)
        ? `<span class="text-[10px] font-semibold text-sky-700 shrink-0">· Chưa thu HP</span>`
        : '';
      return `
        <div class="${extraWrapCls} pt-0.5">
          <div class="flex items-center justify-between gap-1.5 text-[11px]" style="max-width:${maxW}">
            <span class="inline-flex items-center gap-1 min-w-0">
              <span class="truncate ${textCls}">${esc(prep.periodText)}</span>
              ${billBadge}
            </span>
            ${prep.hasPlanned ? `<span class="text-[10px] font-bold tabular-nums shrink-0 ${pctCls}">${pct}%</span>` : ''}
          </div>
          ${prep.hasPlanned ? `<div class="mt-1 h-1 rounded-full bg-slate-200/80 overflow-hidden" style="max-width:${maxW}"><div class="h-full rounded-full ${barCls}" style="width:${pct}%;${barStyle}"></div></div>` : ''}
        </div>
      `;
    };
    const fmtDur = (mins) => {
      const m = Math.max(1, Math.round(mins));
      if (m < 60) return `${m}p`;
      const h = Math.floor(m / 60);
      const r = m % 60;
      return r > 0 ? `${h}g ${r}p` : `${h}g`;
    };

    const selectedEntry = weekStrip.find((d) => d.isSelected);
    const selBundle = selectedEntry ? selectedEntry.bundle : getDayScheduleBundle(selectedOffset);
    const todayBundle = getDayScheduleBundle(0);
    const canRevenue = global.Store.canViewRevenue();
    const curHour = now.getHours();
    const greetPrefix = curHour < 12 ? 'Chào buổi sáng' : (curHour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối');
    const homeHeroTitle = isAdmin ? `${greetPrefix}, thầy Việt!` : `${greetPrefix}, Trợ giảng!`;
    const todayActiveItems = (todayBundle.items || []).filter((it) => !it.offRecord);
    const todayActiveCnt = todayActiveItems.length;
    const todayDoneCnt = todayActiveItems.filter((it) => !!it.todaySession).length;
    const todayOffCnt = (todayBundle.items || []).length - todayActiveCnt;
    const todayRingPct = todayActiveCnt > 0 ? Math.round((todayDoneCnt / todayActiveCnt) * 100) : 0;
    const ringCirc = 2 * Math.PI * 15;
    const ringOffset = ringCirc * (1 - todayRingPct / 100);
    const homeHeroSub = `${todayBundle.dayLabel}, ${todayBundle.dateVN} · ${todayActiveCnt > 0 ? `${todayActiveCnt} ca dạy` : (todayOffCnt > 0 ? 'Nghỉ toàn bộ' : 'Trống lịch')}${todayOffCnt > 0 && todayActiveCnt > 0 ? ` · ${todayOffCnt} nghỉ` : ''}`;
    const selTitle = selectedOffset === 0
      ? 'Hôm nay'
      : selectedOffset === 1
        ? `Ngày mai · ${selBundle.dayLabel}`
        : selectedOffset === -1
          ? `Hôm qua · ${selBundle.dayLabel}`
          : selBundle.dayLabel;
    const selSub = selectedOffset === 0
      ? `${selBundle.dayLabel}, ${selBundle.dateVN}`
      : `${selBundle.dateVN}`;
    const homeSub = (uiState.homeSubMode === 'week' || uiState.homeSubMode === 'alerts') ? uiState.homeSubMode : 'day';
    const todayAlerts = global.Store.getSmartAlerts ? global.Store.getSmartAlerts() : {};
    const upcomingBdays = global.Store.getUpcomingBirthdays ? global.Store.getUpcomingBirthdays(7) : [];
    const overflowGroups = todayAlerts.overflowGroups || [];
    const endingGroups = todayAlerts.endingGroups || [];
    const highAbsenceStudents = todayAlerts.highAbsenceStudents || [];
    const totalAlertCount = upcomingBdays.length + overflowGroups.length + endingGroups.length + highAbsenceStudents.length;

    const upcomingDays = [];
    let totalUpcoming = 0;
    for (let off = 1; off <= 7; off++) {
      const b = getDayScheduleBundle(off);
      if (b.items.length > 0) {
        upcomingDays.push({
          offset: off,
          iso: b.iso,
          dayLabel: off === 1 ? `Ngày mai · ${b.dayLabel}` : b.dayLabel,
          dateVN: b.dateVN,
          items: b.items
        });
        totalUpcoming += b.items.length;
      }
    }

    // Lấy tiến độ đợt, tên bài dạy gần nhất & ghi chú buổi sau cho từng nhóm
    const getPrepInfo = (groupCode) => {
      const prog = global.Store.getGroupPeriodProgress ? global.Store.getGroupPeriodProgress(groupCode) : [];
      const curP = prog.find((p) => p.plannedSessions > 0 && p.remainingSessions > 0) || prog[prog.length - 1] || null;
      const gSessions = (global.Store.data.sessions || []).filter((s) => s.groupCode === groupCode);
      const revSessions = gSessions.slice().reverse();
      const lastTopicSess = revSessions.find((s) => String(s.lessonTopic || '').trim()) || null;
      const lastNextSess = revSessions.find((s) => String(s.nextLessonNote || '').trim()) || null;
      const pct = curP && curP.plannedSessions > 0
        ? Math.min(100, Math.round((curP.taughtSessions / curP.plannedSessions) * 100))
        : 0;
      return {
        periodText: curP && curP.plannedSessions > 0
          ? `${curP.name}: ${curP.taughtSessions}/${curP.plannedSessions}b`
          : (gSessions.length > 0 ? `Đã dạy ${gSessions.length}b` : ''),
        periodPct: pct,
        hasPlanned: !!(curP && curP.plannedSessions > 0),
        billingOpen: curP ? (curP.billingOpen !== false) : true,
        lastTopic: lastTopicSess ? `B${lastTopicSess.sessionNumber}: ${lastTopicSess.lessonTopic}` : '',
        nextNote: lastNextSess ? String(lastNextSess.nextLessonNote || '').trim() : ''
      };
    };

    const dayTabHtml = `
      <div class="space-y-2.5">
        <!-- DẢI LỊCH TUẦN MINI T2 -> CN (ĐỒNG BỘ 100% VỚI LỊCH THÁNG APPLE CALENDAR iOS 27) -->
        <div class="ios-inset-list overflow-hidden">
          <div class="px-2.5 py-2 flex items-center justify-between gap-1.5 border-b border-slate-100">
            <button type="button" data-action="shift-home-week" data-step="-1" class="w-8 h-8 rounded-full ios27-spring bg-slate-100/80 hover:bg-slate-200/80 text-slate-700 inline-flex items-center justify-center font-bold text-base shrink-0 transition" title="Tuần trước">‹</button>
            <button type="button" data-action="shift-home-week" data-step="0" class="px-3 py-1 rounded-full hover:bg-slate-100 text-xs font-bold text-slate-800 inline-flex items-center justify-center gap-1.5 min-w-0 transition" title="Quay về tuần này / Hôm nay">
              <span class="tabular-nums truncate">Tuần ${esc(weekRangeLabel)}</span>
              ${weekOffset !== 0 ? `<span class="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-bold shrink-0 whitespace-nowrap">Tuần này</span>` : ''}
            </button>
            <button type="button" data-action="shift-home-week" data-step="1" class="w-8 h-8 rounded-full ios27-spring bg-slate-100/80 hover:bg-slate-200/80 text-slate-700 inline-flex items-center justify-center font-bold text-base shrink-0 transition" title="Tuần sau">›</button>
          </div>
          <div class="px-2 py-2 grid grid-cols-7 gap-1 tabular-nums">
            ${weekStrip.map((d) => {
              const activeDots = d.bundle.items.filter((it) => !it.offRecord);
              const btnCls = d.isSelected
                ? 'theme-accent-btn ios27-pill-glow'
                : d.isToday
                  ? 'border theme-accent-soft-btn'
                  : 'border border-transparent hover:bg-slate-100 text-slate-700';
              return `
                <button type="button" data-action="select-home-day" data-offset="${d.off}"
                  class="py-1.5 px-0.5 rounded-2xl ios27-spring flex flex-col items-center justify-center gap-0.5 transition ${btnCls}">
                  <span class="text-[10.5px] font-bold leading-none ${d.isSelected ? 'text-white/90' : (d.isToday ? 'theme-accent-text' : 'text-slate-500')}">${d.lbl}</span>
                  <span class="text-[14px] font-bold leading-tight ${d.isSelected ? 'text-white' : 'text-slate-900'}">${d.dayNum}</span>
                  <div class="h-2 flex items-center justify-center gap-0.5">
                    ${activeDots.slice(0, 3).map((it) => `
                      <span class="w-1.5 h-1.5 rounded-full ${d.isSelected ? 'bg-white/90' : ''}" ${d.isSelected ? '' : `style="background:${it.group.color}"`}></span>
                    `).join('')}
                  </div>
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <!-- TIÊU ĐỀ NGÀY CHỈ HIỆN KHI XEM NGÀY KHÁC HÔM NAY (TRÁNH LẶP VỚI BANNER) -->
        ${selectedOffset !== 0 ? `
          <div class="px-1 pt-0.5 flex items-center justify-between gap-2">
            <div class="flex items-baseline gap-2 min-w-0">
              <h2 class="text-sm sm:text-base font-bold text-slate-900 tracking-tight truncate">${esc(selTitle)}</h2>
              <span class="text-xs font-medium text-slate-500 tabular-nums truncate">${esc(selSub)}</span>
            </div>
            <button type="button" data-action="select-home-day" data-offset="0" class="h-7 px-2.5 rounded-full border theme-accent-soft-btn text-[11px] font-bold shrink-0 whitespace-nowrap transition">← Hôm nay</button>
          </div>
        ` : ''}

        <!-- DANH SÁCH CA DẠY TRONG NGÀY (TÁCH RIÊNG CA ĐÃ BÁO NGHỈ CÓ THỂ ẨN/HIỆN) -->
        ${(() => {
          if (selBundle.items.length === 0) {
            return `
              <div class="ios-inset-list p-5 text-center space-y-2.5">
                <div class="w-11 h-11 mx-auto rounded-2xl bg-slate-100 text-slate-400 inline-flex items-center justify-center">
                  <i data-lucide="calendar-off" class="w-5 h-5"></i>
                </div>
                <div>
                  <div class="text-sm font-bold text-slate-800">Không có ca dạy</div>
                  <div class="text-xs text-slate-500 mt-0.5">Ngày này trống lịch cố định.</div>
                </div>
                <button type="button" data-action="home-sub" data-sub="week" class="h-8 px-3.5 rounded-full ios27-spring border theme-accent-soft-btn text-xs font-bold inline-flex items-center gap-1 transition">
                  <span>Xem Lịch tháng →</span>
                </button>
              </div>
            `;
          }
          const activeDayItems = selBundle.items.filter((it) => !it.offRecord);
          const offDayItems = selBundle.items.filter((it) => !!it.offRecord);
          const showOff = !!uiState.showHomeOffSessions;
          const nextFocusCode = (() => {
            if (selectedOffset !== 0) return null;
            const candidate = activeDayItems.find((it) => {
              if (it.todaySession) return false;
              const [, enM] = parseRangeMin(it.defaultSlot);
              return nowMin <= enM;
            });
            return candidate ? candidate.group.code : null;
          })();
          const renderDaySlotCard = (it) => {
            const [stM, enM] = parseRangeMin(it.defaultSlot);
            const isTodayView = selectedOffset === 0;
            const isInClass = isTodayView && nowMin >= stM && nowMin <= enM;
            const isAboutToStart = isTodayView && nowMin >= stM - 15 && nowMin < stM;
            const isLive = isInClass || isAboutToStart;
            const isUpcoming = isTodayView && nowMin < stM - 15;
            const isNextFocus = isTodayView && !it.todaySession && !it.offRecord && it.group.code === nextFocusCode;
            const minsToStart = stM - nowMin;
            const prep = getPrepInfo(it.group.code);
            const todayShiftTag = stM < 12 * 60
              ? { lbl: 'Sáng', cls: 'bg-amber-50 text-amber-700' }
              : stM < 17 * 60
                ? { lbl: 'Chiều', cls: 'bg-emerald-50 text-emerald-700' }
                : stM < 19 * 60 + 15
                  ? { lbl: 'Tối', cls: 'bg-sky-50 text-sky-700' }
                  : { lbl: 'Ca muộn', cls: 'bg-violet-50 text-violet-700' };
            const statusBadge = it.todaySession
              ? '<span class="text-[11px] font-bold text-emerald-700">✓ Đã điểm danh</span>'
              : it.offRecord
                ? '<span class="text-[11px] font-bold text-rose-600">Nghỉ nhóm</span>'
                : isInClass
                  ? `<span class="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 tabular-nums"><span class="ios27-live-dot bg-rose-500"></span>Đang dạy · ${fmtDur(enM - nowMin)}</span>`
                  : isAboutToStart
                    ? `<span class="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 tabular-nums"><span class="ios27-live-dot bg-rose-500"></span>Còn ${fmtDur(minsToStart)}</span>`
                    : isUpcoming
                      ? `<span class="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 tabular-nums">${isNextFocus ? '<span class="ios27-live-dot bg-amber-500"></span>' : ''}${minsToStart <= 180 ? `Còn ${fmtDur(minsToStart)}` : 'Sắp vào ca'}</span>`
                      : selectedOffset > 0
                        ? '<span class="text-[11px] font-bold text-teal-700">Dự kiến</span>'
                        : '<span class="text-[11px] font-semibold text-slate-500">Chưa điểm danh</span>';
            const cardTint = it.todaySession
              ? '#10b981'
              : it.offRecord
                ? '#f43f5e'
                : isLive
                  ? '#f59e0b'
                  : '#0d9488';
            const topicLine = (it.todaySession && it.todaySession.lessonTopic)
              ? `Bài dạy: ${it.todaySession.lessonTopic}`
              : (prep.lastTopic ? `Gần nhất · ${prep.lastTopic}` : '');
            const attSummaryHtml = (() => {
              if (!it.todaySession) return '';
              const vals = Object.values(it.todaySession.attendance || {});
              if (vals.length === 0) return '';
              const presentCnt = vals.filter((v) => v === 'present' || v === 'late' || v === 'makeup').length;
              const lateCnt = vals.filter((v) => v === 'late').length;
              const absentCnt = vals.filter((v) => v === 'absent' || v === 'excused').length;
              const totalCnt = Math.max(vals.length, it.activeCount || 0);
              return `
                <div class="text-[11px] font-semibold flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                  <span class="text-emerald-700">✓ Có mặt ${presentCnt}/${totalCnt}</span>
                  ${absentCnt > 0 ? `<span class="text-rose-600">· Vắng ${absentCnt}</span>` : ''}
                  ${lateCnt > 0 ? `<span class="text-amber-700">· Muộn ${lateCnt}</span>` : ''}
                </div>
              `;
            })();
            const hasDraft = (() => {
              if (!it.todaySession) return false;
              try {
                const raw = localStorage.getItem(`ql_att_draft_v1_${it.todaySession.id}`);
                if (!raw) return false;
                const d = JSON.parse(raw);
                return !!(d && d.sessionId === it.todaySession.id && Date.now() - (d.savedAt || 0) < 24 * 3600 * 1000);
              } catch { return false; }
            })();
            const nextNoteHtml = (!it.todaySession && !it.offRecord && prep.nextNote)
              ? `<div class="pt-1 text-[11px] font-semibold text-teal-800 truncate" title="${esc(prep.nextNote)}">📌 Buổi này: ${esc(prep.nextNote)}</div>`
              : '';
            return `
              <div style="--card-tint: ${cardTint};" class="glass-tint-card ${isNextFocus ? 'ios27-next-card' : ''} text-slate-900 overflow-hidden">
                <div class="px-3.5 pt-2.5 pb-1 flex items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5 min-w-0">
                    <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${it.group.color}"></span>
                    <button data-action="select-group" data-group="${esc(it.group.code)}" class="font-bold text-[15px] text-slate-900 theme-hover-accent truncate">${esc(it.group.name)}</button>
                    <span class="px-1.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${todayShiftTag.cls}">${todayShiftTag.lbl}</span>
                  </div>
                  <div class="flex items-center gap-1.5 shrink-0">${hasDraft ? '<span class="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 border border-sky-200/80 text-[10.5px] font-bold whitespace-nowrap">● Nháp chưa lưu</span>' : statusBadge}</div>
                </div>
                <div class="px-3.5 pb-2.5 pt-0.5 space-y-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <div class="min-w-0 text-xs text-slate-600 font-medium">
                      <div class="tabular-nums font-semibold text-slate-800 whitespace-nowrap">${esc(it.defaultSlot || it.group.scheduleLabel)} · <b>${it.activeCount} HS</b></div>
                      ${it.offRecord && it.offRecord.reason ? `<div class="text-[11px] text-rose-600 truncate mt-0.5">${esc(it.offRecord.reason)}</div>` : ''}
                    </div>
                    <div class="grid ${(!it.todaySession && !it.offRecord && selectedOffset > 0) ? 'grid-cols-3 w-[186px]' : 'grid-cols-2 w-[172px]'} gap-1.5 shrink-0">
                      ${it.todaySession
                        ? `<button data-action="open-attendance" data-id="${esc(it.todaySession.id)}" class="col-span-2 h-8 px-3 rounded-full ios27-spring bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center w-full truncate shadow-xs">✓ Buổi ${it.todaySession.sessionNumber}</button>`
                        : it.offRecord
                          ? `<button data-action="view-cancelled-session" data-off-id="${esc(it.offRecord.id)}" class="col-span-2 h-8 px-2.5 rounded-full ios27-spring bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center justify-center w-full truncate">Chi tiết nghỉ</button>`
                          : selectedOffset === 0
                            ? `
                              <button data-action="cancel-session-today" data-group="${esc(it.group.code)}" data-slot="${esc(it.defaultSlot || '')}" class="h-8 px-2 rounded-full ios27-spring bg-slate-100/90 hover:bg-rose-50 hover:text-rose-700 border border-slate-300/80 text-slate-700 text-xs font-bold inline-flex items-center justify-center w-full whitespace-nowrap" title="Báo nghỉ nhóm buổi này">Nghỉ</button>
                              <button data-action="quick-attend-today" data-group="${esc(it.group.code)}" data-slot="${esc(it.defaultSlot || '')}" class="h-8 px-2 rounded-full ios27-spring theme-accent-btn text-xs font-bold inline-flex items-center justify-center w-full whitespace-nowrap shadow-xs">Điểm danh</button>
                            `
                            : selectedOffset > 0
                              ? `
                                <button data-action="remind-schedule" data-group="${esc(it.group.code)}" data-date="${esc(selBundle.iso)}" data-slot="${esc(it.defaultSlot || '')}" class="h-8 px-1 rounded-full ios27-spring border theme-accent-soft-btn text-[11px] font-bold inline-flex items-center justify-center w-full whitespace-nowrap">Nhắc</button>
                                <button data-action="cancel-session-date" data-group="${esc(it.group.code)}" data-date="${esc(selBundle.iso)}" data-slot="${esc(it.defaultSlot || '')}" class="h-8 px-1 rounded-full ios27-spring bg-slate-100/90 hover:bg-rose-50 hover:text-rose-700 border border-slate-300/80 text-slate-700 text-[11px] font-bold inline-flex items-center justify-center w-full whitespace-nowrap">Nghỉ</button>
                                <button data-action="open-new-session-date" data-group="${esc(it.group.code)}" data-date="${esc(selBundle.iso)}" data-slot="${esc(it.defaultSlot || '')}" class="h-8 px-1 rounded-full ios27-spring theme-accent-btn text-[11px] font-bold inline-flex items-center justify-center w-full whitespace-nowrap">Mở</button>
                              `
                              : `
                                <button data-action="cancel-session-date" data-group="${esc(it.group.code)}" data-date="${esc(selBundle.iso)}" data-slot="${esc(it.defaultSlot || '')}" class="h-8 px-1 rounded-full ios27-spring bg-slate-100/90 hover:bg-rose-50 hover:text-rose-700 border border-slate-300/80 text-slate-700 text-xs font-bold inline-flex items-center justify-center w-full whitespace-nowrap">Nghỉ</button>
                                <button data-action="open-new-session-date" data-group="${esc(it.group.code)}" data-date="${esc(selBundle.iso)}" data-slot="${esc(it.defaultSlot || '')}" class="h-8 px-1 rounded-full ios27-spring theme-accent-btn text-xs font-bold inline-flex items-center justify-center w-full whitespace-nowrap">Điểm danh</button>
                              `}
                    </div>
                  </div>
                  ${attSummaryHtml}
                  ${renderPeriodProgress(prep, '100%')}
                  ${nextNoteHtml}
                  ${topicLine ? `<div class="pt-1.5 border-t border-slate-200/70 text-[11px] text-slate-600 truncate" title="${esc(topicLine)}">📝 ${esc(topicLine)}</div>` : ''}
                </div>
              </div>
            `;
          };

          return `
            <div data-home-day-list="1" class="space-y-2.5">
              ${activeDayItems.length > 0 ? `
                <div class="grid ${gridByCount(activeDayItems.length)} gap-2.5">
                  ${activeDayItems.map(renderDaySlotCard).join('')}
                </div>
              ` : `
                <div class="card-pro p-4 text-center text-xs text-slate-600 bg-white">
                  Ngày này đã báo nghỉ toàn bộ <b class="text-rose-600">${offDayItems.length} ca</b>.
                </div>
              `}

              ${offDayItems.length > 0 ? `
                <div class="space-y-2">
                  <button type="button" data-action="toggle-home-off" class="w-full px-3.5 py-2 rounded-2xl bg-rose-50/85 hover:bg-rose-100/80 border border-rose-200/90 flex items-center justify-between gap-2 text-xs transition">
                    <span class="font-bold text-rose-800">Đã báo nghỉ (${offDayItems.length} ca)</span>
                    <span class="text-[11px] font-bold text-rose-600 shrink-0">${showOff ? 'Ẩn ▴' : 'Hiện ▾'}</span>
                  </button>
                  ${showOff ? `
                    <div class="grid ${gridByCount(offDayItems.length)} gap-2.5">
                      ${offDayItems.map(renderDaySlotCard).join('')}
                    </div>
                  ` : ''}
                </div>
              ` : ''}
            </div>
          `;
        })()}

        ${isAdmin ? `
          <button type="button" data-action="open-sms-reconcile" style="--card-tint: var(--accent, #007aff);" class="w-full glass-tint-card ios27-spring px-3.5 py-3 flex items-center justify-between gap-3 text-left transition">
            <div class="flex items-center gap-3 min-w-0">
              <span class="ios-list-ico ios27-squircle theme-accent-btn text-white shrink-0"><i data-lucide="message-square-text" class="w-4 h-4"></i></span>
              <div class="min-w-0">
                <div class="font-bold text-[15px] text-slate-900 leading-snug truncate">Dán SMS gạch nợ</div>
                <div class="text-xs text-slate-500 leading-snug truncate mt-0.5">Tự khớp biến động số dư &amp; cập nhật học phí</div>
              </div>
            </div>
            <span class="ios-chevron shrink-0">›</span>
          </button>
        ` : ''}
      </div>
    `;

    const weekTabHtml = (() => {
      const upGrade = uiState.homeUpcomingGrade || 'all';
      const getGrade = (grp) => {
        const m = String((grp && (grp.code || grp.name)) || '').match(/\b(10|11|12)\b/);
        return m ? m[1] : '';
      };
      const monthOffset = Number.isFinite(Number(uiState.homeMonthOffset)) ? Number(uiState.homeMonthOffset) : 0;
      const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
      const viewFirst = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1, 12, 0, 0);
      const viewYear = viewFirst.getFullYear();
      const viewMonth = viewFirst.getMonth();
      const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
      const startMonIdx = (viewFirst.getDay() + 6) % 7;
      const totalCells = Math.ceil((startMonIdx + daysInMonth) / 7) * 7;
      const todayIsoStr = isoToday(0);
      const defaultSelIso = monthOffset === 0
        ? todayIsoStr
        : `${viewYear}-${pad2(viewMonth + 1)}-01`;
      let selIso = uiState.homeMonthSelectedIso || defaultSelIso;

      let monthTaught = 0;
      let monthOff = 0;
      let monthPlanned = 0;
      const cells = [];
      for (let i = 0; i < totalCells; i++) {
        const dt = new Date(viewYear, viewMonth, 1 - startMonIdx + i, 12, 0, 0);
        const inMonth = dt.getMonth() === viewMonth;
        const off = Math.round((dt - todayMid) / 86400000);
        const b = getDayScheduleBundle(off);
        const rawItems = upGrade === 'all' ? b.items : b.items.filter((it) => getGrade(it.group) === upGrade);
        // Quá khứ xa hơn 7 ngày: chỉ hiển thị buổi thực tế đã dạy hoặc đã báo nghỉ (không vẽ lịch TKB ảo)
        const items = off < -7 ? rawItems.filter((it) => !!(it.todaySession || it.offRecord)) : rawItems;
        if (inMonth) {
          items.forEach((it) => {
            if (it.todaySession) monthTaught += 1;
            else if (it.offRecord) monthOff += 1;
            else if (off >= 0) monthPlanned += 1;
          });
        }
        cells.push({
          iso: b.iso,
          off,
          dayNum: dt.getDate(),
          inMonth,
          isToday: b.iso === todayIsoStr,
          bundle: { ...b, items }
        });
      }
      if (!cells.some((c) => c.iso === selIso)) selIso = defaultSelIso;
      const selCell = cells.find((c) => c.iso === selIso) || cells.find((c) => c.inMonth);

      const gradeChips = [
        ['all', 'Tất cả'],
        ['10', 'Khối 10'],
        ['11', 'Khối 11'],
        ['12', 'Khối 12'],
      ];

      return `
        <div class="space-y-2.5">
          <!-- NÚT THAO TÁC TKB + LỌC KHỐI -->
          <div class="grid ${isAdmin ? 'grid-cols-2' : 'grid-cols-1'} gap-2 w-full">
            ${isAdmin ? `
              <button data-action="edit-all-weekly-schedules" class="h-9 px-3 rounded-full ios27-spring border theme-accent-soft-btn bg-white shadow-xs text-xs font-bold inline-flex items-center justify-center gap-1.5 w-full whitespace-nowrap transition">
                <i data-lucide="pencil" class="w-3.5 h-3.5 shrink-0"></i> <span>Sửa TKB</span>
              </button>
            ` : ''}
            <button data-action="open-weekly-schedule" class="h-9 px-3 rounded-full ios27-spring theme-accent-btn shadow-xs text-xs font-bold inline-flex items-center justify-center gap-1.5 w-full whitespace-nowrap transition">
              <i data-lucide="calendar" class="w-3.5 h-3.5 shrink-0"></i> <span>Bảng TKB tuần →</span>
            </button>
          </div>

          <div class="grid grid-cols-4 gap-1.5">
            ${gradeChips.map(([val, lbl]) => `
              <button type="button" data-action="filter-home-upcoming-grade" data-grade="${val}" class="h-8 rounded-full ios27-spring text-[11px] font-bold transition w-full whitespace-nowrap ${upGrade === val ? 'theme-accent-btn shadow-xs' : 'bg-white border border-slate-200/90 text-slate-600 hover:bg-slate-50'}">${lbl}</button>
            `).join('')}
          </div>

          <!-- BẢNG LỊCH THÁNG KIỂU APPLE CALENDAR -->
          <div data-home-month-grid="1" class="card-pro overflow-hidden bg-white">
            <div class="px-2.5 py-2 flex items-center justify-between gap-2 border-b border-slate-100">
              <button type="button" data-action="shift-home-month" data-step="-1" class="w-8 h-8 rounded-full bg-slate-100/80 hover:bg-slate-200/80 text-slate-700 inline-flex items-center justify-center font-bold text-base shrink-0 transition" title="Tháng trước">‹</button>
              <div class="flex items-center justify-center gap-1.5 min-w-0">
                <button type="button" data-action="toggle-home-month-picker" class="px-3 py-1 rounded-full hover:bg-slate-100 text-sm font-bold text-slate-900 inline-flex items-center gap-1 transition tabular-nums" title="Chọn nhanh tháng">
                  <span>Tháng ${viewMonth + 1} / ${viewYear}</span>
                  <span class="text-xs opacity-60">${uiState.homeMonthPickerOpen ? '▴' : '▾'}</span>
                </button>
                ${monthOffset !== 0 ? `<button type="button" data-action="shift-home-month" data-step="0" class="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-bold whitespace-nowrap">Hôm nay</button>` : ''}
              </div>
              <button type="button" data-action="shift-home-month" data-step="1" class="w-8 h-8 rounded-full bg-slate-100/80 hover:bg-slate-200/80 text-slate-700 inline-flex items-center justify-center font-bold text-base shrink-0 transition" title="Tháng sau">›</button>
            </div>
            ${uiState.homeMonthPickerOpen ? (() => {
              const sessMonths = new Set();
              (global.Store.data.sessions || []).forEach((s) => {
                const m = String(s.dateStr || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
                if (m) sessMonths.add(`${Number(m[3])}-${Number(m[2]) - 1}`);
              });
              const nowY = now.getFullYear();
              const nowM = now.getMonth();
              const prevYearOff = (viewYear - 1 - nowY) * 12 + (viewMonth - nowM);
              const nextYearOff = (viewYear + 1 - nowY) * 12 + (viewMonth - nowM);
              return `
                <div class="p-2.5 bg-slate-50/70 border-b border-slate-100 space-y-2">
                  <div class="flex items-center justify-between px-1 text-xs font-bold text-slate-600">
                    <button type="button" data-action="jump-home-month" data-offset="${prevYearOff}" class="px-2.5 py-1 rounded-full bg-white border border-slate-200/80 hover:bg-slate-100">‹ ${viewYear - 1}</button>
                    <span class="text-slate-900 tabular-nums">Năm ${viewYear}</span>
                    <button type="button" data-action="jump-home-month" data-offset="${nextYearOff}" class="px-2.5 py-1 rounded-full bg-white border border-slate-200/80 hover:bg-slate-100">${viewYear + 1} ›</button>
                  </div>
                  <div class="grid grid-cols-4 gap-1.5">
                    ${Array.from({ length: 12 }, (_, mIdx) => {
                      const offM = (viewYear - nowY) * 12 + (mIdx - nowM);
                      const isCurView = mIdx === viewMonth;
                      const isRealToday = viewYear === nowY && mIdx === nowM;
                      const hasData = sessMonths.has(`${viewYear}-${mIdx}`);
                      return `
                        <button type="button" data-action="jump-home-month" data-offset="${offM}"
                          class="h-9 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 transition tabular-nums ${isCurView ? 'theme-accent-btn shadow-xs' : (isRealToday ? 'bg-teal-50 text-teal-800 border border-teal-300' : 'bg-white border border-slate-200/80 text-slate-700 hover:bg-slate-100')}">
                          <span>Thg ${mIdx + 1}</span>
                          ${hasData ? `<span class="w-1.5 h-1.5 rounded-full ${isCurView ? 'bg-white' : 'bg-emerald-500'}"></span>` : ''}
                        </button>
                      `;
                    }).join('')}
                  </div>
                </div>
              `;
            })() : ''}

            <!-- HÀNG THỨ T2 -> CN -->
            <div class="grid grid-cols-7 bg-slate-50/80 border-b border-slate-100 text-center py-1.5 text-[10px] font-bold text-slate-500">
              <div>T2</div><div>T3</div><div>T4</div><div>T5</div><div>T6</div><div>T7</div><div class="text-rose-600">CN</div>
            </div>

            <!-- LƯỚI NGÀY TRONG THÁNG (MẶC ĐỊNH CHẤM MÀU APPLE CALENDAR DỊU MẮT) -->
            <div class="grid grid-cols-7 tabular-nums">
              ${cells.map((c, idx) => {
                const isSel = selCell && c.iso === selCell.iso;
                const showCodes = !!uiState.homeMonthShowCodes;
                const colIdx = idx % 7;
                if (showCodes) {
                  const chips = c.bundle.items.slice(0, 3);
                  const extra = c.bundle.items.length - chips.length;
                  return `
                    <button type="button" data-action="select-home-month-day" data-iso="${esc(c.iso)}"
                      class="min-h-[62px] sm:min-h-[76px] p-0.5 sm:p-1 flex flex-col items-center gap-0.5 border-b border-slate-100 ${colIdx < 6 ? 'border-r border-slate-100' : ''} transition text-left ${isSel ? 'bg-teal-50/90 ring-2 ring-inset ring-teal-600 z-10' : 'hover:bg-slate-50'} ${c.inMonth ? '' : 'opacity-35'}">
                      <span class="w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] font-bold leading-none ${c.isToday ? 'theme-accent-btn text-white shadow-xs' : (colIdx === 6 ? 'text-rose-600' : 'text-slate-700')}">${c.dayNum}</span>
                      <div class="w-full flex flex-col gap-[2px] px-[1px]">
                        ${chips.map((it) => {
                          const cls = it.todaySession
                            ? 'bg-emerald-600 text-white'
                            : it.offRecord
                              ? 'bg-rose-100 text-rose-700 line-through'
                              : c.off < 0
                                ? 'bg-slate-100 text-slate-500 border border-slate-200/80'
                                : 'bg-teal-50 text-teal-800 border border-teal-200/80';
                          return `<span class="block w-full text-center rounded-[4px] px-0.5 text-[9px] sm:text-[10px] leading-[13px] font-bold truncate ${cls}">${esc(it.group.code)}</span>`;
                        }).join('')}
                        ${extra > 0 ? `<span class="block text-center text-[8.5px] leading-none font-bold text-slate-400">+${extra}</span>` : ''}
                      </div>
                    </button>
                  `;
                }
                const dots = c.bundle.items.slice(0, 4);
                return `
                  <button type="button" data-action="select-home-month-day" data-iso="${esc(c.iso)}"
                    class="h-[46px] sm:h-[52px] flex flex-col items-center justify-center gap-1 rounded-xl transition ${isSel ? 'bg-teal-50/95 ring-2 ring-inset ring-teal-600 z-10' : 'hover:bg-slate-50'} ${c.inMonth ? '' : 'opacity-30'}">
                    <span class="w-6 h-6 rounded-full inline-flex items-center justify-center text-[13px] font-bold leading-none ${c.isToday ? 'theme-accent-btn text-white shadow-xs' : (colIdx === 6 ? 'text-rose-600' : 'text-slate-800')}">${c.dayNum}</span>
                    <div class="h-1.5 flex items-center justify-center gap-[3px]">
                      ${dots.map((it) => {
                        const dCls = it.todaySession
                          ? 'bg-emerald-500'
                          : it.offRecord
                            ? 'bg-rose-500'
                            : c.off < 0
                              ? 'bg-slate-300'
                              : 'bg-teal-500';
                        return `<span class="w-1.5 h-1.5 rounded-full ${dCls}"></span>`;
                      }).join('')}
                    </div>
                  </button>
                `;
              }).join('')}
            </div>

            <!-- TỔNG KẾT THÁNG, CHÚ THÍCH 3 MÀU & NÚT CHUYỂN CHẤM / MÃ -->
            <div class="px-3 py-2 bg-slate-50/90 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
              <div class="flex items-center gap-2.5 font-semibold text-slate-600">
                <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-emerald-500"></span>Đã dạy <b class="text-emerald-700">${monthTaught}</b></span>
                <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-rose-500"></span>Nghỉ <b class="text-rose-600">${monthOff}</b></span>
                <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-teal-500"></span>Dự kiến <b class="text-teal-800">${monthPlanned}</b></span>
              </div>
              <button type="button" data-action="toggle-home-month-codes" class="px-2 py-0.5 rounded-full bg-white border border-slate-200 hover:bg-slate-100 text-[10.5px] font-bold text-slate-700 shrink-0 whitespace-nowrap transition">${uiState.homeMonthShowCodes ? 'Chấm gọn' : 'Hiện mã'}</button>
            </div>
          </div>

          <!-- CHI TIẾT CÁC CA CỦA NGÀY ĐANG CHỌN NGAY DƯỚI LỊCH THÁNG (SIÊU GỌN CHUẨN APPLE CALENDAR iOS 27) -->
          ${selCell ? `
            <div data-home-month-list="1">
              <div class="ios27-section-label">
                <span>${esc(selCell.bundle.dayLabel)}, ${esc(selCell.bundle.dateVN)}${selCell.isToday ? ' · Hôm nay' : ''}</span>
                <span class="font-semibold opacity-75 normal-case tracking-normal tabular-nums">${selCell.bundle.items.length > 0 ? `${selCell.bundle.items.length} ca` : 'Trống lịch'}</span>
              </div>
              ${selCell.bundle.items.length > 0 ? `
                <div class="ios-inset-list">
                  ${selCell.bundle.items.map((it) => {
                    const slotRaw = String(it.defaultSlot || it.group.scheduleLabel || '');
                    const startHour = (slotRaw.match(/\d{1,2}:\d{2}/) || [''])[0] || '—';
                    const barColor = it.todaySession ? '#10b981' : (it.offRecord ? '#f43f5e' : (selCell.off < 0 ? '#94a3b8' : (it.group.color || '#0d9488')));
                    const statusSub = it.todaySession
                      ? `<span class="text-emerald-700 font-bold">Đã dạy B${it.todaySession.sessionNumber}</span>`
                      : it.offRecord
                        ? `<span class="text-rose-600 font-bold">Đã nghỉ${it.offRecord.reason ? ` · ${esc(it.offRecord.reason)}` : ''}</span>`
                        : selCell.off < 0
                          ? `<span class="text-slate-500 font-semibold">Chưa điểm danh</span>`
                          : `<span class="text-teal-700 font-semibold">Dự kiến · ${it.activeCount} HS</span>`;
                    return `
                      <div class="ios-list-row !min-h-[56px] !py-2.5 !px-3 !cursor-default">
                        <div class="flex items-center gap-2.5 min-w-0 flex-1">
                          <span class="w-1 h-8 rounded-full shrink-0" style="background:${barColor}"></span>
                          <span class="w-10 text-[12px] font-bold text-slate-600 tabular-nums shrink-0">${esc(startHour)}</span>
                          <div class="min-w-0 flex-1">
                            <button type="button" data-action="select-group" data-group="${esc(it.group.code)}" class="font-bold text-[15px] leading-snug text-left truncate block max-w-full ${it.offRecord ? 'text-rose-700 line-through' : 'text-slate-900 theme-hover-accent'}">${esc(it.group.name)}</button>
                            <div class="text-[11.5px] text-slate-500 truncate mt-0.5 tabular-nums">${esc(slotRaw)} · ${statusSub}</div>
                          </div>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                          ${it.todaySession
                            ? `<button type="button" data-action="open-attendance" data-id="${esc(it.todaySession.id)}" class="h-8 px-3 rounded-full ios27-spring bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11.5px] inline-flex items-center justify-center whitespace-nowrap">✓ B${it.todaySession.sessionNumber}</button>`
                            : it.offRecord
                              ? `<button type="button" data-action="view-cancelled-session" data-off-id="${esc(it.offRecord.id)}" class="h-8 px-2.5 rounded-full ios27-spring bg-rose-50 border border-rose-200 text-rose-700 font-bold text-[11px] inline-flex items-center justify-center whitespace-nowrap">Chi tiết</button>`
                              : `
                                <button type="button" data-action="cancel-session-date" data-group="${esc(it.group.code)}" data-date="${esc(selCell.iso)}" data-slot="${esc(it.defaultSlot || '')}" class="h-8 px-2.5 rounded-full ios27-spring bg-slate-100/90 hover:bg-rose-50 hover:text-rose-700 border border-slate-200 text-slate-700 font-bold text-[11px] inline-flex items-center justify-center whitespace-nowrap">Nghỉ</button>
                                <button type="button" data-action="${selCell.off === 0 ? 'quick-attend-today' : 'open-new-session-date'}" data-group="${esc(it.group.code)}" data-date="${esc(selCell.iso)}" data-slot="${esc(it.defaultSlot || '')}" class="h-8 px-3 rounded-full ios27-spring theme-accent-btn font-bold text-[11px] inline-flex items-center justify-center whitespace-nowrap">${selCell.off <= 0 ? 'Điểm danh' : 'Mở'}</button>
                              `}
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              ` : `<div class="ios-inset-list p-4 text-center text-xs text-slate-500">Ngày ${esc(selCell.bundle.dateVN)} không có ca dạy nào.</div>`}
            </div>
          ` : ''}
        </div>
      `;
    })();

    const alertsTabHtml = `
      <div class="space-y-3.5">
        ${totalAlertCount === 0 ? `
          <div class="ios-inset-list p-6 text-center space-y-1">
            <div class="text-sm font-bold text-emerald-700">✓ Mọi thứ đều ổn định</div>
            <div class="text-xs text-slate-500">Không có sinh nhật, nhóm hết đợt hay HS vắng nhiều cần xử lý.</div>
          </div>
        ` : ''}

        ${upcomingBdays.length > 0 ? `
          <div>
            <div class="ios27-section-label"><span>Sinh nhật (${upcomingBdays.length})</span></div>
            <div class="ios-inset-list">
              ${upcomingBdays.map((b) => `
                <div class="ios-list-row !cursor-default">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <span class="ios-list-ico ios27-squircle bg-pink-500 text-white text-sm">🎂</span>
                    <div class="min-w-0">
                      <div class="font-bold text-[15px] text-slate-900 truncate">${esc(b.student.fullName)} <span class="text-xs font-semibold text-teal-700">· ${esc(b.student.groupCode)}</span></div>
                      <div class="text-xs ${b.diffDays === 0 ? 'text-pink-700 font-bold' : 'text-slate-500'}">${b.diffDays === 0 ? 'Hôm nay' : `Còn ${b.diffDays} ngày`} · ${esc(b.dateLabel || '')}</div>
                    </div>
                  </div>
                  <button type="button" data-action="wish-birthday" data-id="${esc(b.student.id)}" class="h-8 px-3 rounded-full bg-pink-50 hover:bg-pink-100 border border-pink-200 text-pink-800 text-xs font-bold shrink-0 whitespace-nowrap transition">Chúc Zalo</button>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        ${(overflowGroups.length > 0 || endingGroups.length > 0) ? `
          <div>
            <div class="ios27-section-label"><span>Tiến độ đợt cần chú ý</span></div>
            <div class="ios-inset-list">
              ${overflowGroups.map((og) => `
                <button type="button" data-action="select-group" data-group="${esc(og.groupCode)}" class="ios-list-row">
                  <span class="flex items-center gap-2.5 min-w-0">
                    <span class="ios-list-ico ios27-squircle bg-rose-500 text-white"><i data-lucide="alert-triangle" class="w-4 h-4"></i></span>
                    <span class="font-bold text-[15px] text-rose-700 truncate">${esc(og.groupName)}</span>
                  </span>
                  <span class="flex items-center gap-1.5 shrink-0">
                    <span class="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 text-xs font-bold whitespace-nowrap">Vượt +${og.overflowSessions}b</span>
                    <span class="ios-chevron">›</span>
                  </span>
                </button>
              `).join('')}
              ${endingGroups.map((eg) => `
                <button type="button" data-action="select-group" data-group="${esc(eg.groupCode)}" class="ios-list-row">
                  <span class="flex items-center gap-2.5 min-w-0">
                    <span class="ios-list-ico ios27-squircle bg-amber-500 text-white"><i data-lucide="hourglass" class="w-4 h-4"></i></span>
                    <span class="font-bold text-[15px] text-slate-900 truncate">Nhóm ${esc(eg.groupCode)}</span>
                  </span>
                  <span class="flex items-center gap-1.5 shrink-0">
                    <span class="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 text-xs font-bold whitespace-nowrap">Còn ${eg.remaining}b</span>
                    <span class="ios-chevron">›</span>
                  </span>
                </button>
              `).join('')}
            </div>
          </div>
        ` : ''}

        ${highAbsenceStudents.length > 0 ? `
          <div>
            <div class="ios27-section-label"><span>HS vắng nhiều (${highAbsenceStudents.length})</span></div>
            <div class="ios-inset-list">
              ${highAbsenceStudents.map((it) => `
                <div class="ios-list-row !cursor-default">
                  <button type="button" data-action="view-student" data-id="${esc(it.student.id)}" class="min-w-0 flex-1 text-left">
                    <div class="font-bold text-[15px] text-slate-900 theme-hover-accent truncate">${esc(it.student.fullName)}</div>
                    <div class="text-xs text-slate-500 mt-0.5"><span class="font-semibold text-teal-700">${esc(it.student.groupCode)}</span> · <span class="text-rose-600 font-bold">Vắng ${it.count}b</span></div>
                  </button>
                  <button type="button" data-action="ask-absence-zalo" data-id="${esc(it.student.id)}" class="h-8 px-3 rounded-full bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-bold shrink-0 whitespace-nowrap transition">Hỏi thăm</button>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    `;

    return `
      <div class="space-y-2.5">
        <!-- KHỐI ĐẦU TRANG CHỦ CỐ ĐỊNH: BANNER THÔNG MINH + VÒNG TIẾN ĐỘ NGÀY + 3 TAB CON -->
        <div class="grp-fixed-head">
          <div class="card-pro overflow-hidden">
            <div class="px-3.5 py-2.5 theme-hero-head text-white flex items-center justify-between gap-2.5">
              <div class="flex items-center gap-2.5 min-w-0">
                <span class="w-9 h-9 rounded-2xl bg-white/18 border border-white/25 text-white inline-flex items-center justify-center shrink-0">
                  <i data-lucide="${curHour < 12 ? 'sunrise' : curHour < 18 ? 'sun' : 'moon'}" class="w-4 h-4"></i>
                </span>
                <div class="min-w-0">
                  <h1 class="text-[16px] sm:text-[18px] font-bold text-white tracking-[-0.01em] leading-tight truncate">${esc(homeHeroTitle)}</h1>
                  <p class="text-[11px] text-white/85 font-medium leading-tight mt-0.5 truncate tabular-nums">${esc(homeHeroSub)}</p>
                </div>
              </div>
              ${todayActiveCnt > 0 ? `
                <div class="flex items-center gap-2 shrink-0 pl-1" title="Tiến độ ca dạy hôm nay: ${todayDoneCnt}/${todayActiveCnt} ca">
                  <div class="relative w-10 h-10 flex items-center justify-center">
                    <svg class="w-10 h-10 -rotate-90" viewBox="0 0 38 38" aria-hidden="true">
                      <circle cx="19" cy="19" r="15" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="3.2" />
                      <circle cx="19" cy="19" r="15" fill="none" stroke="${todayDoneCnt >= todayActiveCnt ? '#a7f3d0' : '#fde68a'}" stroke-width="3.2" stroke-linecap="round"
                        stroke-dasharray="${ringCirc.toFixed(1)}" stroke-dashoffset="${ringOffset.toFixed(1)}" />
                    </svg>
                    <span class="absolute text-[10px] font-bold text-white tabular-nums">${todayDoneCnt}/${todayActiveCnt}</span>
                  </div>
                </div>
              ` : `
                <span class="px-2.5 py-1 rounded-full bg-white/18 border border-white/25 text-white text-[11px] font-bold shrink-0 whitespace-nowrap">${todayOffCnt > 0 ? 'Nghỉ hết' : 'Trống lịch'}</span>
              `}
            </div>
            <div class="p-1.5 bg-white/90">
              <div class="grid grid-cols-3 gap-1 p-1 rounded-full bg-teal-900/10">
                <button type="button" data-action="home-sub" data-sub="day" class="py-1.5 px-2 rounded-full text-xs font-bold transition whitespace-nowrap ${homeSub === 'day' ? 'theme-accent-btn shadow-sm' : 'text-teal-950/75 hover:text-teal-950'}">Theo ngày</button>
                <button type="button" data-action="home-sub" data-sub="week" class="py-1.5 px-2 rounded-full text-xs font-bold transition whitespace-nowrap ${homeSub === 'week' ? 'theme-accent-btn shadow-sm' : 'text-teal-950/75 hover:text-teal-950'}">Lịch tháng</button>
                <button type="button" data-action="home-sub" data-sub="alerts" class="py-1.5 px-2 rounded-full text-xs font-bold transition whitespace-nowrap inline-flex items-center justify-center gap-1 ${homeSub === 'alerts' ? 'theme-accent-btn shadow-sm' : 'text-teal-950/75 hover:text-teal-950'}">Lưu ý${totalAlertCount > 0 ? `<span class="px-1.5 py-0.2 rounded-full ${homeSub === 'alerts' ? 'bg-white/25 text-white' : 'bg-rose-500 text-white'} text-[10px] leading-tight tabular-nums">${totalAlertCount}</span>` : ''}</button>
              </div>
            </div>
          </div>
        </div>

        <div class="grp-scroll-body space-y-2.5">
          ${homeSub === 'week' ? weekTabHtml : homeSub === 'alerts' ? alertsTabHtml : dayTabHtml}

          ${(() => {
            const cs = global.CloudSync && global.CloudSync.state;
            if (!cs || !cs.configured) return '';
            const syncLabel = cs.status === 'syncing'
              ? 'Đang đồng bộ Cloud...'
              : (cs.lastSyncAt ? `Đồng bộ gần nhất: ${esc(cs.lastSyncAt)}` : 'Đã kết nối Cloud');
            return `<div class="text-center text-[11px] font-medium text-slate-400 pt-0.5 tabular-nums">${syncLabel}</div>`;
          })()}
        </div>
      </div>
    `;
  }

  // ===== MÀN HÌNH TỔNG HỢP (BANNER + 3 TAB CON iOS 27: SỐ LIỆU · DOANH THU · CÔNG CỤ) =====
  function renderOverview(uiState = {}) {
    const stats = global.Store.getStats();
    const canRevenue = global.Store.canViewRevenue();
    const isAdmin = global.Store.isAdmin();
    const alerts = global.Store.getSmartAlerts();
    const validSubs = canRevenue ? ['stats', 'revenue', 'tools'] : ['stats', 'tools'];
    const ovSub = validSubs.includes(uiState.overviewSubMode) ? uiState.overviewSubMode : 'stats';

    const weekStripHtml = (() => {
      const nowD = new Date();
      const dayIdx = (nowD.getDay() + 6) % 7;
      const monD = new Date(nowD);
      monD.setDate(nowD.getDate() - dayIdx);
      const sunD = new Date(monD);
      sunD.setDate(monD.getDate() + 6);
      const fmtIso = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      const wStart = fmtIso(monD);
      const wEnd = fmtIso(sunD);
      const wSessions = (global.Store.data.sessions || []).filter((s) => s.date >= wStart && s.date <= wEnd);
      const wAbsent = wSessions.reduce((acc, s) => {
        const att = s.attendance || {};
        return acc + Object.values(att).filter((v) => v === 'absent').length;
      }, 0);
      const wCollected = canRevenue
        ? (global.Store.data.paymentLogs || []).filter((p) => {
            const d = String(p.paidAt || p.date || '').slice(0, 10);
            return d >= wStart && d <= wEnd;
          }).reduce((acc, p) => acc + (Number(p.amount) || 0), 0)
        : 0;
      return `
        <div style="--card-tint: #0d9488;" class="glass-tint-card px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs tabular-nums">
          <span class="font-semibold text-slate-600">Tuần này: <b class="text-slate-900">${wSessions.length} buổi</b> · vắng <b class="${wAbsent > 0 ? 'text-rose-600' : 'text-slate-700'}">${wAbsent} lượt</b></span>
          ${canRevenue ? `<span class="font-semibold text-emerald-700">Thực thu tuần: <b>${global.Store.formatMoney(wCollected)}</b></span>` : ''}
        </div>
      `;
    })();

    const statsTabHtml = `
      <div class="space-y-2.5 tabular-nums">
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div style="--card-tint: #0284c7;" class="glass-tint-card px-3.5 py-3 flex flex-col justify-between">
            <div class="flex items-center justify-between gap-1 text-[11px] font-semibold text-sky-900/75">
              <span class="truncate">HS đang học</span>
              <span class="text-[10px] font-medium text-slate-500 shrink-0">Nghỉ: ${stats.droppedStudents}</span>
            </div>
            <div class="text-xl font-bold text-sky-950 leading-tight mt-1">${stats.activeStudents} <span class="text-[11px] font-semibold text-slate-500">HS</span></div>
          </div>
          <div style="--card-tint: #6366f1;" class="glass-tint-card px-3.5 py-3 flex flex-col justify-between">
            <div class="flex items-center justify-between gap-1 text-[11px] font-semibold text-indigo-900/75">
              <span class="truncate">Buổi đã dạy</span>
              <span class="text-[10px] font-medium text-slate-500 shrink-0">${global.Store.data.groups.length} nhóm</span>
            </div>
            <div class="text-xl font-bold text-indigo-950 leading-tight mt-1">${stats.totalSessions} <span class="text-[11px] font-semibold text-slate-500">buổi</span></div>
          </div>
          ${canRevenue ? `
            <button data-action="open-all-debt-modal" style="--card-tint: #e11d48;" class="glass-tint-card ios27-spring px-3.5 py-3 text-left transition flex flex-col justify-between w-full">
              <div class="flex items-center justify-between gap-1 text-[11px] font-semibold text-rose-700 w-full">
                <span class="truncate">Thiếu HP</span>
                <span class="text-[10px] font-bold text-rose-600 shrink-0">DS →</span>
              </div>
              <div class="flex items-baseline justify-between gap-1.5 mt-1 w-full">
                <span class="text-xl font-bold text-rose-600 leading-tight shrink-0">${stats.unpaidActiveCount} <span class="text-[11px] font-semibold text-slate-500">HS</span></span>
                <span class="text-[10px] font-semibold text-rose-600 truncate">${global.Store.formatMoney(stats.totalRemainingDebt)}</span>
              </div>
            </button>
            <button type="button" data-action="overview-sub" data-sub="revenue" style="--card-tint: #059669;" class="glass-tint-card ios27-spring px-3.5 py-3 text-left flex flex-col justify-between min-w-0 overflow-hidden w-full">
              <div class="flex items-center justify-between gap-1 text-[11px] font-semibold text-emerald-800 w-full">
                <span class="truncate">Doanh thu</span>
                <span class="text-[10px] font-bold text-emerald-700 shrink-0">Chi tiết →</span>
              </div>
              <div class="text-base sm:text-lg font-bold tracking-tight text-[#065f46] leading-tight mt-1 truncate w-full">${global.Store.formatMoney(stats.grandTotal)}</div>
              <div class="text-[10px] font-medium text-emerald-700 truncate mt-0.5 w-full">T${esc(stats.monthLabel)}: <b>${global.Store.formatMoney(stats.monthCollected)}</b></div>
            </button>
          ` : `
            <button data-action="open-all-debt-modal" style="--card-tint: #d97706;" class="glass-tint-card ios27-spring col-span-2 px-3.5 py-3 text-left transition flex items-center justify-between gap-2 w-full">
              <div>
                <div class="text-[11px] font-semibold text-amber-800">HS còn thiếu học phí</div>
                <div class="text-xl font-bold text-amber-600 leading-tight mt-1">${stats.unpaidActiveCount} <span class="text-[11px] font-semibold text-slate-500">HS</span></div>
              </div>
              <span class="text-[11px] font-bold text-amber-700 shrink-0">Xem DS →</span>
            </button>
          `}
        </div>

        ${weekStripHtml}

        ${isAdmin && alerts.backupReminder && alerts.backupReminder.needed ? `
          <div style="--card-tint: #4f46e5;" class="glass-tint-card p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <div class="text-slate-700 leading-relaxed min-w-0">
              <b class="text-indigo-800">Nhắc sao lưu:</b>
              ${alerts.backupReminder.never ? 'Bạn chưa tải file sao lưu (.json) trên máy này.' : `Đã <b>${alerts.backupReminder.days} ngày</b> kể từ lần sao lưu gần nhất.`}
            </div>
            <button data-action="backup-json" class="w-full sm:w-auto px-4 py-2 rounded-full theme-accent-btn text-xs font-bold shrink-0 inline-flex items-center justify-center whitespace-nowrap">Sao lưu ngay</button>
          </div>
        ` : ''}

        <!-- TIẾN ĐỘ NHANH CÁC NHÓM (CHUẨN iOS 27) -->
        <div>
          <div class="ios27-section-label">
            <span>Tiến độ &amp; Học phí theo nhóm</span>
            <span class="font-semibold opacity-75 normal-case tracking-normal">${(stats.byGroup || []).length} nhóm</span>
          </div>
          <div class="ios-inset-list">
            ${(stats.byGroup || []).map((row) => {
              const pct = row.periodPlanned > 0 ? Math.min(100, Math.max(0, Math.round((row.periodTaught / row.periodPlanned) * 100))) : 0;
              return `
              <button data-action="select-group" data-group="${esc(row.group.code)}" class="ios-list-row">
                <div class="flex items-center gap-3 min-w-0 flex-1">
                  <span class="ios27-group-badge tabular-nums" style="--grp-color:${row.group.color}">${esc(row.group.code)}</span>
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-1.5 min-w-0">
                      <span class="font-bold text-[15.5px] leading-snug text-slate-900 truncate">${esc(row.group.name)}</span>
                      <span class="text-xs font-medium text-slate-500 shrink-0">· ${row.activeCount} HS</span>
                    </div>
                    <div class="text-xs text-slate-500 mt-0.5 truncate">
                      ${esc(row.periodName || 'Tổng')}: <b class="text-slate-700">${row.periodTaught}${row.periodPlanned > 0 ? '/' + row.periodPlanned : ''}b</b>${row.periodPlanned > 0 && row.periodRemaining > 0 ? ` · Còn ${row.periodRemaining}b` : ''}
                    </div>
                    ${row.periodPlanned > 0 ? `
                      <div class="mt-1.5 h-[3px] w-full max-w-[140px] rounded-full overflow-hidden" style="background:rgba(148,163,184,0.24);">
                        <div class="h-full rounded-full" style="width:${pct}%;background:${row.group.color};"></div>
                      </div>
                    ` : ''}
                  </div>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  <div class="text-right">
                    ${row.unpaidCount > 0
                      ? `<div class="text-[13px] font-bold text-rose-600">Thiếu ${row.unpaidCount} HS</div>${canRevenue ? `<div class="text-[11px] font-medium text-slate-500">${global.Store.formatMoney(row.remainingDebt)}</div>` : ''}`
                      : `<span class="text-xs font-bold text-emerald-700">✓ Đủ HP</span>`}
                  </div>
                  <span class="ios-chevron">›</span>
                </div>
              </button>
            `;
            }).join('')}
          </div>
        </div>
      </div>
    `;

    const revenueTabHtml = !canRevenue ? '' : `
      <div class="space-y-3 tabular-nums">
        <div style="--card-tint: #059669;" class="glass-tint-card p-4 space-y-3">
          <div class="flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="text-xs font-semibold text-slate-500">Tổng thực thu ${esc(global.Store.data.termName)}</div>
              <div class="text-xl font-bold text-emerald-700 mt-0.5">${global.Store.formatMoney(stats.grandTotal)}</div>
            </div>
            <button data-action="manage-periods" class="h-9 px-3.5 rounded-full ios27-spring bg-white/90 border border-emerald-200 text-xs font-bold text-emerald-800 hover:bg-emerald-50 shrink-0 whitespace-nowrap shadow-xs transition">Quản lý đợt</button>
          </div>

          ${(() => {
            const totExp = Number(stats.totalExpectedRevenue) || 0;
            const totAct = Number(stats.grandTotal) || 0;
            const totRem = Math.max(0, totExp - totAct);
            const totPct = totExp > 0 ? Math.min(100, Math.round((totAct / totExp) * 100)) : 0;
            return `
              <div class="pt-2.5 border-t border-emerald-900/10 space-y-1.5">
                <div class="flex items-center justify-between gap-2 text-xs">
                  <span class="text-slate-600">Dự thu (HS thật): <b class="text-slate-900">${global.Store.formatMoney(totExp)}</b></span>
                  <span class="font-bold text-emerald-700">${totPct}%</span>
                </div>
                <div class="h-2 rounded-full bg-slate-200/80 overflow-hidden">
                  <div class="h-full rounded-full theme-accent-bar transition-all" style="width:${totPct}%"></div>
                </div>
                ${totRem > 0 ? `<div class="text-[11px] text-slate-500">Còn lại: <b class="text-rose-600">${global.Store.formatMoney(totRem)}</b></div>` : `<div class="text-[11px] font-bold text-emerald-700">✓ Đã thu đủ</div>`}
              </div>
            `;
          })()}
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          ${(global.Store.data.periods || []).map((p) => {
            const actual = stats.revenueByPeriod[p.id] || 0;
            const grpRows = (global.Store.data.groups || []).map((g) => {
              const pp = global.Store.getGroupPeriodProgress(g.code).find((x) => x.id === p.id);
              return pp ? { group: g, pp } : null;
            }).filter(Boolean);
            const expectedTotal = grpRows.reduce((sum, r) => sum + (r.pp.expectedGroupRev || 0), 0);
            const pct = expectedTotal > 0 ? Math.min(100, Math.round((actual / expectedTotal) * 100)) : 0;
            const sessCounts = grpRows.map((r) => Number(r.pp.plannedSessions) || 0).filter((n) => n > 0);
            const minS = sessCounts.length ? Math.min(...sessCounts) : 0;
            const maxS = sessCounts.length ? Math.max(...sessCounts) : 0;
            const sessBadge = grpRows.length === 0
              ? 'Chưa bật'
              : minS === maxS
                ? `${grpRows.length} nhóm · ${maxS}b`
                : `${grpRows.length} nhóm · ${minS}–${maxS}b`;
            return `
              <details style="--card-tint: #059669;" class="glass-tint-card ios27-row-details overflow-hidden">
                <summary class="p-3 space-y-1.5 cursor-pointer select-none">
                  <div class="flex items-center justify-between gap-2 text-xs">
                    <span class="font-bold text-slate-900 truncate">${esc(p.name)}</span>
                    <span class="flex items-center gap-1 text-[11px] font-semibold text-emerald-800 shrink-0 tabular-nums">
                      <span>${esc(sessBadge)}</span>
                      <span class="ios-chevron !text-sm">›</span>
                    </span>
                  </div>
                  <div class="text-base font-bold text-emerald-700">${global.Store.formatMoney(actual)}</div>
                  <div class="flex items-center justify-between text-[11px] text-slate-600">
                    <span>Dự thu (theo nhóm): <b>${global.Store.formatMoney(expectedTotal)}</b></span>
                    <span class="font-bold text-emerald-700">${pct}%</span>
                  </div>
                  <div class="h-1 rounded-full bg-slate-200/80 overflow-hidden">
                    <div class="h-full rounded-full theme-accent-bar" style="width:${pct}%"></div>
                  </div>
                </summary>
                ${grpRows.length > 0 ? `
                  <div class="px-3 pb-2.5 pt-2 border-t border-emerald-900/10 bg-white/65 divide-y divide-slate-100 text-[11.5px]">
                    ${grpRows.map(({ group: g, pp }) => {
                      const gAct = Number(pp.actualCollected) || 0;
                      const gExp = Number(pp.expectedGroupRev) || 0;
                      const gPct = gExp > 0 ? Math.min(100, Math.round((gAct / gExp) * 100)) : 0;
                      return `
                        <button type="button" data-action="select-group" data-group="${esc(g.code)}" class="w-full py-1.5 flex items-center justify-between gap-2 text-left hover:bg-emerald-50/50 transition">
                          <span class="flex items-center gap-1.5 min-w-0">
                            <span class="w-2 h-2 rounded-full shrink-0" style="background:${g.color}"></span>
                            <span class="font-bold text-slate-800 truncate">${esc(g.code)}</span>
                            <span class="text-slate-500 shrink-0">(${pp.plannedSessions}b${pp.billingOpen === false ? ' · chưa thu' : ''})</span>
                          </span>
                          <span class="shrink-0 tabular-nums text-right">
                            <b class="text-emerald-700">${global.Store.formatMoney(gAct)}</b>
                            <span class="text-slate-400"> / ${global.Store.formatMoney(gExp)}</span>
                            <span class="ml-1 font-bold text-teal-700">${gPct}%</span>
                          </span>
                        </button>
                      `;
                    }).join('')}
                  </div>
                ` : ''}
              </details>
            `;
          }).join('')}
        </div>

        ${(() => {
          const series = global.Store.getMonthlyRevenueSeries ? global.Store.getMonthlyRevenueSeries(6) : null;
          if (!series) return '';
          const maxVal = Math.max(1, ...series.map((m) => m.total));
          const sum6m = series.reduce((a, m) => a + (Number(m.total) || 0), 0);
          const fmtShort = (v) => v >= 1000000 ? `${(v / 1000000).toFixed(1).replace(/\.0$/, '')}Tr` : v >= 1000 ? `${Math.round(v / 1000)}k` : '0';
          const lastM = series[series.length - 1];
          const fmtDetail = (m) => `${m.fullLabel}: ${global.Store.formatMoney(m.total)}\nTM: ${global.Store.formatMoney(m.cash)} · CK: ${global.Store.formatMoney(m.transfer)}`;
          const initDetail = lastM ? fmtDetail(lastM) : '';
          return `
            <div class="ios-inset-list p-3.5 space-y-3" data-rev6m-wrap="1">
              <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <div class="font-bold text-sm text-slate-900">Thực thu 6 tháng</div>
                  <div class="text-[11px] font-semibold text-emerald-700 mt-0.5 tabular-nums">Tổng 6T: ${global.Store.formatMoney(sum6m)}</div>
                </div>
                <div class="flex items-center gap-2.5 text-[11px] font-semibold text-slate-600">
                  <span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span> Tiền mặt</span>
                  <span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-block"></span> Chuyển khoản</span>
                </div>
              </div>
              <div class="grid grid-cols-6 gap-2 items-end h-32 pt-1">
                ${series.map((m, idx) => {
                  const val = m.total;
                  const isCur = idx === series.length - 1;
                  const pctTot = val > 0 ? Math.max(10, Math.round((val / maxVal) * 100)) : 0;
                  const cashPct = m.total > 0 ? Math.round((m.cash / m.total) * 100) : 0;
                  const trPct = 100 - cashPct;
                  const tip = fmtDetail(m);
                  return `
                    <button type="button" onclick="const w=this.closest('[data-rev6m-wrap]');const d=w&&w.querySelector('[data-rev6m-detail]');if(d)d.textContent=this.dataset.tip||'';w&&w.querySelectorAll('[data-rev6m-col]').forEach(c=>c.classList.remove('ring-2','ring-teal-500'));this.querySelector('[data-rev6m-col]')?.classList.add('ring-2','ring-teal-500');" data-tip="${esc(tip)}" class="flex flex-col items-center justify-end h-full gap-1 cursor-pointer group" title="${esc(tip.replace(/\n/g, ' · '))}">
                      <span class="text-[10.5px] font-bold tabular-nums ${val > 0 ? 'text-slate-700' : 'text-slate-400'}">${fmtShort(val)}</span>
                      <div data-rev6m-col="1" class="w-full max-w-[36px] h-16 flex flex-col justify-end rounded-xl overflow-hidden bg-slate-100 transition ${isCur ? 'ring-2 ring-teal-500' : ''}">
                        ${val > 0 ? `
                          <div class="w-full flex flex-col justify-end" style="height:${pctTot}%">
                            ${trPct > 0 ? `<div class="w-full bg-indigo-500" style="height:${trPct}%"></div>` : ''}${cashPct > 0 ? `<div class="w-full bg-emerald-500" style="height:${cashPct}%"></div>` : ''}
                          </div>
                        ` : ''}
                      </div>
                      <span class="text-[10.5px] font-bold tabular-nums ${isCur ? 'theme-accent-text' : 'text-slate-500'}">${esc(m.label)}</span>
                    </button>
                  `;
                }).join('')}
              </div>
              <div data-rev6m-detail="1" class="px-3 py-2 rounded-2xl bg-slate-50/90 border border-slate-200/70 text-[11.5px] font-semibold text-slate-600 text-center tabular-nums leading-snug whitespace-pre-line">${esc(initDetail)}</div>
            </div>
          `;
        })()}
      </div>
    `;

    const toolsTabHtml = `
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        <button data-action="open-curriculum" style="--card-tint: #7c3aed;" class="glass-tint-card ios27-spring p-3.5 text-left space-y-2">
          <div class="flex items-center justify-between gap-1">
            <span class="ios-list-ico ios27-squircle bg-violet-600 text-white"><i data-lucide="notebook-pen" class="w-4 h-4"></i></span>
            <span class="ios-chevron">›</span>
          </div>
          <div>
            <div class="font-bold text-[13.5px] text-slate-900 leading-snug">Sổ đầu bài</div>
            <div class="text-[11px] text-slate-500 leading-snug mt-0.5">So sánh bài dạy giữa các nhóm</div>
          </div>
        </button>

        <button data-action="open-trial-students" style="--card-tint: #d97706;" class="glass-tint-card ios27-spring p-3.5 text-left space-y-2">
          <div class="flex items-center justify-between gap-1">
            <span class="ios-list-ico ios27-squircle bg-amber-500 text-white"><i data-lucide="user-round-plus" class="w-4 h-4"></i></span>
            ${(global.Store.data.trialStudents || []).length > 0 ? `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">${global.Store.data.trialStudents.length} HS</span>` : '<span class="ios-chevron">›</span>'}
          </div>
          <div>
            <div class="font-bold text-[13.5px] text-slate-900 leading-snug">Học thử</div>
            <div class="text-[11px] text-slate-500 leading-snug mt-0.5">HS học thử &amp; chờ xếp lớp</div>
          </div>
        </button>

        <button data-action="open-monthly-report" style="--card-tint: #0284c7;" class="glass-tint-card ios27-spring p-3.5 text-left space-y-2">
          <div class="flex items-center justify-between gap-1">
            <span class="ios-list-ico ios27-squircle bg-sky-600 text-white"><i data-lucide="bar-chart-3" class="w-4 h-4"></i></span>
            <span class="ios-chevron">›</span>
          </div>
          <div>
            <div class="font-bold text-[13.5px] text-slate-900 leading-snug">Báo cáo tháng</div>
            <div class="text-[11px] text-slate-500 leading-snug mt-0.5">Tổng kết chuyên cần &amp; thu chi</div>
          </div>
        </button>

        ${isAdmin ? `
          <button data-action="open-payment-logs" style="--card-tint: #059669;" class="glass-tint-card ios27-spring p-3.5 text-left space-y-2">
            <div class="flex items-center justify-between gap-1">
              <span class="ios-list-ico ios27-squircle bg-emerald-600 text-white"><i data-lucide="book-open" class="w-4 h-4"></i></span>
              <span class="ios-chevron">›</span>
            </div>
            <div>
              <div class="font-bold text-[13.5px] text-slate-900 leading-snug">Sổ Thu–Chi</div>
              <div class="text-[11px] text-slate-500 leading-snug mt-0.5">Lịch sử nộp tiền &amp; chi phí</div>
            </div>
          </button>

          <button data-action="open-sms-reconcile" style="--card-tint: #4f46e5;" class="glass-tint-card ios27-spring p-3.5 text-left col-span-2 sm:col-span-1 flex sm:flex-col items-center sm:items-start justify-between gap-3 sm:gap-2">
            <div class="flex items-center gap-3 sm:block min-w-0">
              <span class="ios-list-ico ios27-squircle bg-indigo-600 text-white sm:mb-2"><i data-lucide="message-square-text" class="w-4 h-4"></i></span>
              <div class="min-w-0">
                <div class="font-bold text-[13.5px] text-slate-900 leading-snug">Dán SMS gạch nợ</div>
                <div class="text-[11px] text-slate-500 leading-snug mt-0.5">Tự khớp biến động số dư &amp; cập nhật HP</div>
              </div>
            </div>
            <span class="ios-chevron sm:hidden">›</span>
          </button>
        ` : ''}
      </div>
    `;

    return `
      <div class="space-y-2.5">
        <!-- BANNER TỔNG HỢP CỐ ĐỊNH GỘP LIỀN THANH TAB CON iOS 27 -->
        <div class="grp-fixed-head">
          <div class="card-pro overflow-hidden">
            <div class="px-3.5 py-2.5 theme-hero-head text-white flex items-center justify-between gap-2.5">
              <div class="flex items-center gap-2.5 min-w-0">
                <span class="w-9 h-9 rounded-xl bg-white/18 border border-white/25 text-white inline-flex items-center justify-center shrink-0">
                  <i data-lucide="layout-grid" class="w-4 h-4"></i>
                </span>
                <div class="min-w-0">
                  <h1 class="text-[17px] sm:text-[19px] font-bold text-white tracking-[-0.01em] leading-tight truncate">Tổng hợp</h1>
                  <p class="text-[11px] text-white/85 font-medium leading-tight mt-0.5 truncate tabular-nums">Năm học ${esc(global.Store.data.termName)} · ${stats.activeStudents} HS</p>
                </div>
              </div>
              <span class="px-2.5 py-1 rounded-full ${canRevenue ? 'bg-[#fef3c7] text-[#92400e] border border-amber-200/90' : 'bg-white/20 text-white border border-white/30'} text-[11px] font-bold shrink-0 whitespace-nowrap">${canRevenue ? 'Giáo viên' : 'Trợ giảng'}</span>
            </div>
            <div class="p-1.5 bg-white/90">
              <div class="grid ${canRevenue ? 'grid-cols-3' : 'grid-cols-2'} gap-1 p-1 rounded-full bg-teal-900/10">
                <button type="button" data-action="overview-sub" data-sub="stats" class="py-1.5 px-2 rounded-full text-xs font-bold transition whitespace-nowrap ${ovSub === 'stats' ? 'theme-accent-btn shadow-sm' : 'text-teal-950/75 hover:text-teal-950'}">Số liệu</button>
                ${canRevenue ? `<button type="button" data-action="overview-sub" data-sub="revenue" class="py-1.5 px-2 rounded-full text-xs font-bold transition whitespace-nowrap ${ovSub === 'revenue' ? 'theme-accent-btn shadow-sm' : 'text-teal-950/75 hover:text-teal-950'}">Doanh thu</button>` : ''}
                <button type="button" data-action="overview-sub" data-sub="tools" class="py-1.5 px-2 rounded-full text-xs font-bold transition whitespace-nowrap ${ovSub === 'tools' ? 'theme-accent-btn shadow-sm' : 'text-teal-950/75 hover:text-teal-950'}">Công cụ</button>
              </div>
            </div>
          </div>
        </div>

        <div class="grp-scroll-body space-y-2.5">
          ${ovSub === 'revenue' ? revenueTabHtml : ovSub === 'tools' ? toolsTabHtml : statsTabHtml}
        </div>
      </div>
    `;
  }

  // ===== TAB CÀI ĐẶT HỆ THỐNG (RIÊNG BIỆT NGAY SAU TAB TỔNG HỢP) =====
  function renderSettings(appVersion = '') {
    const isAdmin = global.Store.isAdmin();
    const banks = global.Store.data.bankAccounts || [];
    const pins = global.Store.getPins();
    const driveLinks = global.Store.data.driveLinks || [];
    const terms = global.Store.getTermList();
    const cloudSynced = global.CloudSync && global.CloudSync.state.status === 'synced';
    const currentBrand = getBrandName();
    const savedThemeId = localStorage.getItem('ql_theme_v4') || 'moc89';
    const effThemeId = document.documentElement.getAttribute('data-theme') || savedThemeId;
    const activeThemeName = savedThemeId === 'auto' ? (effThemeId === 'twilight' ? 'Tự động (Tối)' : 'Tự động (Sáng)')
      : savedThemeId === 'apple' ? 'Trắng sáng Apple'
      : savedThemeId === 'moc89' ? 'Đại Lâm Mộc 89'
      : savedThemeId === 'flat' ? 'Phẳng tối giản'
      : savedThemeId === 'bank' ? 'Ngân hàng số'
      : savedThemeId === 'minimal' ? 'Ngọc Lục Bảo'
      : savedThemeId === 'burgundy' ? 'Đỏ đô'
      : savedThemeId === 'royal' ? 'Tím Hoàng Gia'
      : savedThemeId === 'graphite' ? 'Xám Than Chì'
      : savedThemeId === 'twilight' ? 'Nền tối OLED' : 'Sáng cao cấp';

    return `
      <div class="space-y-4">
        <!-- THẺ HỒ SƠ ĐẦU TRANG CỐ ĐỊNH CHUẨN APPLE SETTINGS iOS 27 -->
        <div class="grp-fixed-head">
          <div class="card-pro px-3.5 py-2.5 flex items-center justify-between gap-3 theme-hero-head text-white shadow-md">
            <div class="flex items-center gap-3 min-w-0">
              <img src="./icon-192.png?v=20261229a" decoding="sync" alt="Toán Thầy Việt" class="w-10 h-10 rounded-[12px] bg-[#14535c] border border-white/30 shadow-sm object-cover shrink-0" />
              <div class="min-w-0">
                <h1 class="text-[17px] sm:text-[19px] font-bold text-white tracking-[-0.01em] leading-tight truncate">Cài đặt</h1>
                <p class="text-[11.5px] text-white/85 font-medium mt-0.5 truncate">Năm học ${esc(global.Store.data.termName)} · ${isAdmin ? 'Giáo viên' : 'Trợ giảng'}</p>
              </div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <button type="button" data-action="open-cloud-sync" class="h-8 px-2.5 rounded-full bg-white/18 hover:bg-white/28 border border-white/25 text-[11px] font-bold text-white inline-flex items-center gap-1.5 whitespace-nowrap transition">
                <span class="w-2 h-2 rounded-full ${cloudSynced ? 'bg-emerald-300' : 'bg-amber-300'}"></span>
                <span>${cloudSynced ? 'Cloud OK' : 'Cloud'}</span>
              </button>
              <button data-action="open-home" class="hero-action-btn hidden sm:inline-flex items-center gap-1 h-8 px-3 rounded-full bg-white/18 hover:bg-white/28 border border-white/25 text-xs font-bold text-white shrink-0 whitespace-nowrap transition">
                <i data-lucide="arrow-left" class="w-3.5 h-3.5"></i> Trang chủ
              </button>
            </div>
          </div>
        </div>

        <div class="grp-scroll-body no-filter space-y-4">
        <!-- 1. CẤU HÌNH LỚP HỌC -->
        <div>
          <div class="ios27-section-label"><span>Cấu hình lớp học</span></div>
          <div class="ios-inset-list">
            ${isAdmin ? `
              <button type="button" data-action="open-message-templates" class="ios-list-row">
                <span class="flex items-center gap-3 min-w-0">
                  <span class="ios-list-ico ios27-squircle bg-indigo-500 text-white"><i data-lucide="message-square-text" class="w-4 h-4"></i></span>
                  <span class="font-bold text-[15px] text-slate-900 truncate">Mẫu tin nhắn Zalo</span>
                </span>
                <span class="ios-chevron">›</span>
              </button>
              <button type="button" data-action="manage-slots" class="ios-list-row">
                <span class="flex items-center gap-3 min-w-0">
                  <span class="ios-list-ico ios27-squircle bg-sky-500 text-white"><i data-lucide="clock" class="w-4 h-4"></i></span>
                  <span class="font-bold text-[15px] text-slate-900 truncate">Khung giờ dạy</span>
                </span>
                <span class="ios-chevron">›</span>
              </button>
              <button type="button" data-action="manage-periods" class="ios-list-row">
                <span class="flex items-center gap-3 min-w-0">
                  <span class="ios-list-ico ios27-squircle bg-emerald-500 text-white"><i data-lucide="layers" class="w-4 h-4"></i></span>
                  <span class="font-bold text-[15px] text-slate-900 truncate">Các đợt học phí</span>
                </span>
                <span class="ios-chevron">›</span>
              </button>
              <button type="button" data-action="edit-all-weekly-schedules" class="ios-list-row">
                <span class="flex items-center gap-3 min-w-0">
                  <span class="ios-list-ico ios27-squircle bg-amber-500 text-white"><i data-lucide="calendar-days" class="w-4 h-4"></i></span>
                  <span class="font-bold text-[15px] text-slate-900 truncate">Thời khóa biểu tất cả nhóm</span>
                </span>
                <span class="ios-chevron">›</span>
              </button>
              <button type="button" data-action="cycle-theme" class="ios-list-row">
                <span class="flex items-center gap-3 min-w-0">
                  <span class="ios-list-ico ios27-squircle bg-teal-600 text-white"><i data-lucide="palette" class="w-4 h-4"></i></span>
                  <span class="font-bold text-[15px] text-slate-900 truncate">Giao diện hiển thị</span>
                </span>
                <span class="flex items-center gap-1.5 shrink-0 max-w-[46%]">
                  <span class="text-xs font-semibold text-teal-700 truncate">${esc(activeThemeName)}</span>
                  <span class="ios-chevron">›</span>
                </span>
              </button>
            ` : `
              <button type="button" data-action="manage-slots" class="ios-list-row">
                <span class="flex items-center gap-3 min-w-0">
                  <span class="ios-list-ico ios27-squircle bg-sky-500 text-white"><i data-lucide="clock" class="w-4 h-4"></i></span>
                  <span class="font-bold text-[15px] text-slate-900 truncate">Khung giờ dạy</span>
                </span>
                <span class="ios-chevron">›</span>
              </button>
            `}
          </div>
        </div>

        <!-- 2. DỮ LIỆU, EXCEL & CLOUD -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          <div>
            <div class="ios27-section-label"><span>Đồng bộ &amp; Thông báo</span></div>
            <div class="ios-inset-list">
              <button type="button" data-action="open-cloud-sync" class="ios-list-row">
                <span class="flex items-center gap-3 min-w-0">
                  <span class="ios-list-ico ios27-squircle ${cloudSynced ? 'bg-emerald-500' : 'bg-slate-500'} text-white">
                    <i data-lucide="cloud" class="w-4 h-4"></i>
                  </span>
                  <span class="font-bold text-[15px] text-slate-900 truncate">Đồng bộ Cloud</span>
                </span>
                <span class="flex items-center gap-1.5 shrink-0">
                  <span class="text-xs font-semibold ${cloudSynced ? 'text-emerald-700' : 'text-slate-500'}">${cloudSynced ? 'Đã đồng bộ' : 'Cài đặt'}</span>
                  <span class="ios-chevron">›</span>
                </span>
              </button>
              ${isAdmin ? `
                <button type="button" data-action="open-auto-qr" class="ios-list-row">
                  <span class="flex items-center gap-3 min-w-0">
                    <span class="ios-list-ico ios27-squircle bg-violet-500 text-white"><i data-lucide="qr-code" class="w-4 h-4"></i></span>
                    <span class="font-bold text-[15px] text-slate-900 truncate">Tự động QR (SePay)</span>
                  </span>
                  <span class="ios-chevron">›</span>
                </button>
              ` : ''}
              <button type="button" data-action="open-lock-push" class="ios-list-row">
                <span class="flex items-center gap-3 min-w-0">
                  <span class="ios-list-ico ios27-squircle bg-rose-500 text-white"><i data-lucide="bell-ring" class="w-4 h-4"></i></span>
                  <span class="font-bold text-[15px] text-slate-900 truncate">Thông báo màn hình khóa</span>
                </span>
                <span class="ios-chevron">›</span>
              </button>
            </div>
          </div>

          <div>
            <div class="ios27-section-label"><span>Excel &amp; Sao lưu</span></div>
            <div class="ios-inset-list">
              <button type="button" data-action="download-template" class="ios-list-row">
                <span class="flex items-center gap-3 min-w-0">
                  <span class="ios-list-ico ios27-squircle bg-blue-500 text-white"><i data-lucide="file-down" class="w-4 h-4"></i></span>
                  <span class="font-bold text-[15px] text-slate-900 truncate">Tải file Excel mẫu</span>
                </span>
                <span class="ios-chevron">›</span>
              </button>
              <label class="ios-list-row">
                <span class="flex items-center gap-3 min-w-0">
                  <span class="ios-list-ico ios27-squircle bg-emerald-600 text-white"><i data-lucide="file-up" class="w-4 h-4"></i></span>
                  <span class="font-bold text-[15px] text-slate-900 truncate">Nhập danh sách từ Excel</span>
                </span>
                <span class="ios-chevron">›</span>
                <input type="file" id="inp-import-excel" accept=".xlsx,.xls" class="hidden" />
              </label>
              <button type="button" data-action="export-excel" class="ios-list-row">
                <span class="flex items-center gap-3 min-w-0">
                  <span class="ios-list-ico ios27-squircle bg-teal-600 text-white"><i data-lucide="download" class="w-4 h-4"></i></span>
                  <span class="font-bold text-[15px] text-slate-900 truncate">Xuất toàn bộ ra Excel</span>
                </span>
                <span class="ios-chevron">›</span>
              </button>
              <button type="button" data-action="backup-json" class="ios-list-row">
                <span class="flex items-center gap-3 min-w-0">
                  <span class="ios-list-ico ios27-squircle bg-cyan-600 text-white"><i data-lucide="hard-drive-download" class="w-4 h-4"></i></span>
                  <span class="font-bold text-[15px] text-slate-900 truncate">Sao lưu dữ liệu (.json)</span>
                </span>
                <span class="ios-chevron">›</span>
              </button>
              ${isAdmin ? `
                <label class="ios-list-row">
                  <span class="flex items-center gap-3 min-w-0">
                    <span class="ios-list-ico ios27-squircle bg-amber-600 text-white"><i data-lucide="rotate-ccw" class="w-4 h-4"></i></span>
                    <span class="font-bold text-[15px] text-slate-900 truncate">Khôi phục từ file (.json)</span>
                  </span>
                  <span class="ios-chevron">›</span>
                  <input type="file" id="inp-restore-json" accept=".json" class="hidden" />
                </label>
              ` : ''}
            </div>
          </div>
        </div>

        <!-- 3. NĂM HỌC, THANH TOÁN & BẢO MẬT (THU GỌN CHUẨN iOS 27) -->
        <div>
          <div class="ios27-section-label"><span>Năm học, Thanh toán &amp; Hệ thống</span></div>
          <div class="ios-inset-list">
            <details data-details-key="set-terms" class="ios27-row-details">
              <summary class="ios-list-row">
                <span class="flex items-center gap-3 min-w-0">
                  <span class="ios-list-ico ios27-squircle bg-blue-600 text-white"><i data-lucide="calendar-range" class="w-4 h-4"></i></span>
                  <span class="font-bold text-[15px] text-slate-900 truncate">Năm học</span>
                </span>
                <span class="flex items-center gap-1.5 shrink-0">
                  <span class="text-xs font-semibold text-slate-500 tabular-nums">${esc(global.Store.data.termName)}</span>
                  <span class="ios-chevron">›</span>
                </span>
              </summary>
              <div class="ios27-row-details-body space-y-3">
                <div class="flex flex-col sm:flex-row sm:items-center gap-2">
                  <select id="ov-term-select" class="w-full sm:flex-1 min-w-0 h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-xs font-bold text-slate-800">
                    ${terms.map((t) => `<option value="${esc(t)}" ${t === global.Store.data.termName ? 'selected' : ''}>Năm học: ${esc(t)}</option>`).join('')}
                  </select>
                  ${isAdmin ? `
                    <div class="grid grid-cols-2 gap-2 w-full sm:w-auto sm:shrink-0">
                      <button type="button" data-action="rename-term" class="btn-secondary !rounded-full px-3 text-xs w-full justify-center whitespace-nowrap">Đổi tên</button>
                      <button type="button" data-action="create-new-term" class="btn-primary !rounded-full px-3.5 text-xs w-full justify-center whitespace-nowrap">+ Tạo năm mới</button>
                    </div>
                  ` : ''}
                </div>
                <p class="text-xs text-slate-500 leading-relaxed">Khi tạo năm học mới (VD: <b>2027–2028</b>), dữ liệu <b>${esc(global.Store.data.termName)}</b> được lưu riêng để xem lại bất cứ lúc nào.</p>
              </div>
            </details>

            ${isAdmin ? `
              <details data-details-key="set-vietqr" class="ios27-row-details">
                <summary class="ios-list-row">
                  <span class="flex items-center gap-3 min-w-0">
                    <span class="ios-list-ico ios27-squircle bg-emerald-600 text-white"><i data-lucide="landmark" class="w-4 h-4"></i></span>
                    <span class="font-bold text-[15px] text-slate-900 truncate">Tài khoản VietQR</span>
                  </span>
                  <span class="flex items-center gap-1.5 shrink-0">
                    <span class="text-xs font-semibold text-slate-500">${banks.length} TK</span>
                    <span class="ios-chevron">›</span>
                  </span>
                </summary>
                <form id="banks-form" class="ios27-row-details-body space-y-2.5">
                  ${banks.map((b, i) => `
                    <div class="grid grid-cols-1 sm:grid-cols-4 gap-2">
                      <input name="label_${i}" value="${esc(b.label)}" placeholder="Tên gợi nhớ" class="px-3 py-2 rounded-xl border border-slate-200 bg-white text-base sm:text-xs font-bold" />
                      <select name="bankId_${i}" class="px-3 py-2 rounded-xl border border-slate-200 text-base sm:text-xs bg-white">
                        ${BANKS.map((bk) => `<option value="${bk.id}" ${b.bankId === bk.id ? 'selected' : ''}>${bk.name}</option>`).join('')}
                      </select>
                      <input name="accountNo_${i}" value="${esc(b.accountNo)}" placeholder="Số tài khoản" class="px-3 py-2 rounded-xl border border-slate-200 bg-white text-base sm:text-xs" />
                      <input name="accountName_${i}" value="${esc(b.accountName)}" placeholder="TÊN CHỦ TK" class="px-3 py-2 rounded-xl border border-slate-200 bg-white text-base sm:text-xs uppercase" />
                    </div>
                  `).join('')}
                  <button type="submit" class="px-4 py-2 rounded-full theme-accent-btn text-white text-xs font-bold">Lưu tài khoản VietQR</button>
                </form>
              </details>

              <details data-details-key="set-brand" class="ios27-row-details">
                <summary class="ios-list-row">
                  <span class="flex items-center gap-3 min-w-0">
                    <span class="ios-list-ico ios27-squircle bg-slate-700 text-white"><i data-lucide="file-text" class="w-4 h-4"></i></span>
                    <span class="font-bold text-[15px] text-slate-900 truncate">Tên trên phiếu &amp; biên lai</span>
                  </span>
                  <span class="flex items-center gap-1.5 shrink-0 max-w-[44%]">
                    <span class="text-xs font-semibold text-slate-500 truncate">${esc(currentBrand)}</span>
                    <span class="ios-chevron">›</span>
                  </span>
                </summary>
                <div class="ios27-row-details-body grid grid-cols-1 sm:grid-cols-2 gap-2">
                  ${BRAND_OPTIONS.map((opt) => {
                    const on = currentBrand === opt;
                    return `<button type="button" data-action="set-receipt-brand" data-brand="${esc(opt)}" class="h-10 px-3 rounded-full border text-xs font-bold inline-flex items-center justify-center gap-1.5 w-full transition ${on ? 'border-transparent theme-accent-btn' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}">${on ? '✓ ' : ''}${esc(opt)}</button>`;
                  }).join('')}
                </div>
              </details>

              <details data-details-key="set-pins" class="ios27-row-details">
                <summary class="ios-list-row">
                  <span class="flex items-center gap-3 min-w-0">
                    <span class="ios-list-ico ios27-squircle bg-rose-600 text-white"><i data-lucide="shield-check" class="w-4 h-4"></i></span>
                    <span class="font-bold text-[15px] text-slate-900 truncate">Mã PIN &amp; Dữ liệu gốc</span>
                  </span>
                  <span class="flex items-center gap-1.5 shrink-0">
                    <span class="text-xs font-semibold text-slate-500">Bảo mật</span>
                    <span class="ios-chevron">›</span>
                  </span>
                </summary>
                <form id="pins-form" class="ios27-row-details-body grid grid-cols-2 sm:flex sm:flex-wrap items-end gap-2.5">
                  <div><label class="block text-xs font-bold text-slate-600 mb-1">PIN Giáo viên</label><input name="adminPin" value="${esc(pins.admin)}" class="w-full sm:w-32 h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm font-bold" /></div>
                  <div><label class="block text-xs font-bold text-slate-600 mb-1">PIN Trợ giảng</label><input name="assistantPin" value="${esc(pins.assistant)}" class="w-full sm:w-32 h-10 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm font-bold" /></div>
                  <div class="col-span-2 grid grid-cols-2 gap-2 sm:flex-1 sm:max-w-[340px] sm:ml-auto">
                    <button type="submit" class="h-10 px-4 rounded-full bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold inline-flex items-center justify-center w-full">Lưu PIN</button>
                    <button type="button" data-action="reset-seed" class="h-10 px-3 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center justify-center w-full truncate">Khôi phục gốc</button>
                  </div>
                </form>
              </details>
            ` : ''}

            ${driveLinks.length > 0 ? `
              <details data-details-key="set-drive" class="ios27-row-details">
                <summary class="ios-list-row">
                  <span class="flex items-center gap-3 min-w-0">
                    <span class="ios-list-ico ios27-squircle bg-sky-600 text-white"><i data-lucide="folder-open" class="w-4 h-4"></i></span>
                    <span class="font-bold text-[15px] text-slate-900 truncate">Google Drive</span>
                  </span>
                  <span class="flex items-center gap-1.5 shrink-0">
                    <span class="text-xs font-semibold text-slate-500">${driveLinks.length} thư mục</span>
                    <span class="ios-chevron">›</span>
                  </span>
                </summary>
                <div class="ios27-row-details-body grid grid-cols-1 sm:grid-cols-3 gap-2">
                  ${driveLinks.map((l) => `
                    <a href="${esc(l.url)}" target="_blank" rel="noopener" class="p-2.5 rounded-2xl border border-slate-200 bg-white hover:border-teal-400 text-xs font-semibold text-slate-700 flex items-center justify-between">
                      <span class="truncate">${esc(l.label)}</span>
                      <i data-lucide="external-link" class="w-3.5 h-3.5 text-teal-600 shrink-0"></i>
                    </a>
                  `).join('')}
                </div>
              </details>
            ` : ''}
          </div>
        </div>

        ${appVersion ? `
          <div class="pt-1 pb-2 text-center text-[11px] font-semibold text-slate-400 tabular-nums">
            Toán Thầy Việt · Phiên bản ${esc(appVersion)}
          </div>
        ` : ''}
        </div>
      </div>
    `;
  }

  // ===== POPUP TẠO BUỔI DẠY (TỰ ĐƯA CÁC KHUNG GIỜ MẶC ĐỊNH CỦA NHÓM LÊN ĐẦU) =====
  // Điểm danh nhanh 1 chạm từ thẻ Hôm nay: có buổi hôm nay thì mở thẳng, chưa có thì tạo ngay theo TKB và mở bảng điểm danh luôn
  function quickAttendToday(groupCode, presetSlot = '') {
    const dateVN = isoToVN(isoToday(0));
    const existing = (global.Store.data.sessions || []).find(
      (s) => s.groupCode === groupCode && s.dateStr === dateVN
    );
    if (existing) {
      openAttendanceModal(existing.id);
      return existing;
    }
    const g = global.Store.getGroup(groupCode);
    const todayDowSlots = (global.Store.getGroupSlotsForDow && global.Store.getGroupSlotsForDow(groupCode, new Date().getDay())) || [];
    const slot = String(presetSlot || todayDowSlots[0] || (g && g.defaultSlot) || (global.Store.data.timeSlots && global.Store.data.timeSlots[0]) || '17:00 - 19:00').trim();
    const prevOv = global.Store.getGroupOverflowStatus(groupCode);
    const prevProgress = global.Store.getGroupPeriodProgress(groupCode);
    const sess = global.Store.addSession(groupCode, slot, dateVN, { isMakeup: false, makeupNote: '' });
    const nextOv = global.Store.getGroupOverflowStatus(groupCode);
    if (global.Store.isAdmin() && nextOv.hasOverflow && nextOv.overflowSessions > prevOv.overflowSessions) {
      openAttendanceModal(sess.id, { isNewDraft: true });
      confirmModal({
        title: `Nhóm ${groupCode} đã vượt kế hoạch ${nextOv.lastPeriodName}!`,
        message: `Nhóm đã dạy ${nextOv.totalTaught}/${nextOv.totalPlanned} buổi (vượt +${nextOv.overflowSessions} buổi).\nBạn có muốn chuyển riêng nhóm ${groupCode} sang "${nextOv.suggestedName}" ngay không? (Đợt cũ sẽ được chốt riêng, không ảnh hưởng các nhóm khác.)`,
        confirmText: nextOv.nextExistingPeriod ? `Bật ${nextOv.suggestedName}` : `Chuyển sang ${nextOv.suggestedName}`,
        cancelText: 'Để sau (Điểm danh trước)',
        onConfirm: () => openAdvancePeriodModal(groupCode)
      });
      return sess;
    }
    let cum = 0;
    for (let i = 0; i < prevProgress.length - 1; i++) {
      cum += (Number(prevProgress[i].plannedSessions) || 0);
      if (cum > 0 && nextOv.totalTaught === cum + 1) {
        showToast(`Nhóm ${groupCode} đã hoàn thành ${prevProgress[i].name} và tự chuyển sang ${prevProgress[i + 1].name}!`, 'info');
        break;
      }
    }
    openAttendanceModal(sess.id, { isNewDraft: true });
    return sess;
  }

  function openNewSessionModal(groupCode, presetDateIso = '', presetSlot = '') {
    const slots = global.Store.data.timeSlots || [];
    const curCount = global.Store.data.sessions.filter((b) => b.groupCode === groupCode).length;
    const defInfo = global.Store.getDefaultSlotForGroup(groupCode);
    const defaultSet = new Set(defInfo.defaultSlots || []);
    const otherSlots = slots.filter((s) => !defaultSet.has(s));
    const orderedSlots = [...defInfo.defaultSlots, ...otherSlots];
    let selectedSlot = (presetSlot && orderedSlots.includes(presetSlot)) ? presetSlot : defInfo.slot;
    const initDateIso = presetDateIso || isoToday(0);

    openModal({
      title: `Tạo Buổi ${curCount + 1} — Nhóm ${groupCode}`,
      size: 'sm',
      bodyHtml: `
        <div class="space-y-4">
          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="text-xs font-bold text-slate-700">Khung giờ dạy</label>
              <button type="button" id="ns-manage-slots" class="text-xs font-bold text-teal-700 hover:underline">+ Thêm / Sửa</button>
            </div>
            <div class="text-[11px] text-slate-500 mb-2">
              Các khung có dấu ★ là mặc định của nhóm ${esc(groupCode)}${defInfo.periodName ? ` (${esc(defInfo.periodName)})` : ''}.
            </div>
            <div id="ns-slots" class="grid grid-cols-2 gap-2">
              ${orderedSlots.map((sl) => {
                const isDef = defaultSet.has(sl);
                return `
                  <button type="button" data-slot="${esc(sl)}"
                    class="slot-pill py-2.5 px-3 rounded-full border text-xs font-bold transition ${sl === selectedSlot ? 'theme-accent-btn border-transparent shadow-xs' : isDef ? 'bg-teal-50/80 text-teal-900 border-teal-200 hover:border-teal-400' : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'}">
                    ${isDef ? '★ ' : ''}${esc(sl)}
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <div>
            <div class="flex items-center justify-between mb-1.5">
              <label class="text-xs font-bold text-slate-700">Ngày dạy</label>
              <div class="flex gap-1.5">
                <button type="button" id="ns-today" class="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 text-[11px] font-bold">Hôm nay</button>
                <button type="button" id="ns-yest" class="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold">Hôm qua</button>
              </div>
            </div>
            <input id="ns-date" type="date" value="${esc(initDateIso)}" class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-white text-sm font-bold" />
          </div>

          <div style="--card-tint: #7c3aed;" class="glass-tint-card p-3 space-y-2">
            <label class="inline-flex items-center gap-2 text-xs font-bold text-violet-900 cursor-pointer">
              <input type="checkbox" id="ns-makeup" class="accent-violet-600" /> Đây là buổi dạy bù cho nhóm
            </label>
            <input id="ns-makeup-note" placeholder="Ghi chú bù cho ngày nào (VD: Bù buổi Thứ 6 ngày 18/12)..." class="hidden w-full h-9 px-3 rounded-full border border-violet-200 bg-white text-xs" />
          </div>
        </div>
      `,
      footerHtml: `
        <button type="button" id="ns-off-btn" class="mr-auto px-3 py-2 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold">Báo nghỉ</button>
        <button type="button" id="ns-cancel" class="btn-secondary !rounded-full">Đóng</button>
        <button type="button" id="ns-start" class="btn-primary !rounded-full">Tạo &amp; Điểm danh</button>
      `,
      onMount: (root, close) => {
        const highlightSlot = (slotVal) => {
          selectedSlot = slotVal;
          root.querySelectorAll('.slot-pill').forEach((p) => {
            const on = p.dataset.slot === selectedSlot;
            p.className = `slot-pill py-2.5 px-3 rounded-full border text-xs font-bold transition ${on ? 'theme-accent-btn border-transparent shadow-xs' : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'}`;
          });
        };
        const syncSlotFromDate = (isoVal) => {
          const dt = global.Store.parseVNDate(isoToVN(isoVal));
          if (!dt) return;
          const daySlots = global.Store.getGroupSlotsForDow(groupCode, dt.getDay());
          if (daySlots.length > 0 && orderedSlots.includes(daySlots[0])) {
            highlightSlot(daySlots[0]);
          }
        };
        root.querySelector('#ns-slots')?.addEventListener('click', (e) => {
          const b = e.target.closest('.slot-pill');
          if (!b) return;
          highlightSlot(b.dataset.slot);
        });
        root.querySelector('#ns-date')?.addEventListener('change', (e) => syncSlotFromDate(e.target.value));
        root.querySelector('#ns-today')?.addEventListener('click', () => { const v = isoToday(0); root.querySelector('#ns-date').value = v; syncSlotFromDate(v); });
        root.querySelector('#ns-yest')?.addEventListener('click', () => { const v = isoToday(-1); root.querySelector('#ns-date').value = v; syncSlotFromDate(v); });
        root.querySelector('#ns-manage-slots')?.addEventListener('click', () => openManageTimeSlotsModal(() => openNewSessionModal(groupCode, root.querySelector('#ns-date')?.value, selectedSlot)));
        if (!presetSlot) syncSlotFromDate(initDateIso);
        root.querySelector('#ns-makeup')?.addEventListener('change', (e) => {
          root.querySelector('#ns-makeup-note')?.classList.toggle('hidden', !e.target.checked);
        });
        root.querySelector('#ns-off-btn')?.addEventListener('click', () => {
          const dIso = root.querySelector('#ns-date')?.value || isoToday(0);
          openCancelSessionModal(groupCode, dIso, selectedSlot);
        });
        root.querySelector('#ns-cancel')?.addEventListener('click', close);
        root.querySelector('#ns-start')?.addEventListener('click', () => {
          const dateVN = isoToVN(root.querySelector('#ns-date').value || isoToday(0));
          const isMakeup = !!root.querySelector('#ns-makeup')?.checked;
          const makeupNote = String(root.querySelector('#ns-makeup-note')?.value || '').trim();
          confirmModal({
            title: isMakeup ? `Tạo buổi dạy bù nhóm ${groupCode}?` : `Tạo buổi dạy mới nhóm ${groupCode}?`,
            message: `Ngày dạy: ${dateVN}\nKhung giờ: ${selectedSlot}${isMakeup ? `\nLoại buổi: Dạy bù${makeupNote ? ' (' + makeupNote + ')' : ''}` : ''}`,
            confirmText: 'Tạo & điểm danh',
            onConfirm: () => {
              const prevOv = global.Store.getGroupOverflowStatus(groupCode);
              const prevProgress = global.Store.getGroupPeriodProgress(groupCode);
              const sess = global.Store.addSession(groupCode, selectedSlot, dateVN, { isMakeup, makeupNote });
              showToast(`Đã tạo Buổi ${sess.sessionNumber}${isMakeup ? ' (Dạy bù)' : ''} (${selectedSlot} · ${dateVN})!`);
              const nextOv = global.Store.getGroupOverflowStatus(groupCode);
              if (global.Store.isAdmin() && nextOv.hasOverflow && nextOv.overflowSessions > prevOv.overflowSessions) {
                openAttendanceModal(sess.id);
                confirmModal({
                  title: `Nhóm ${groupCode} đã vượt kế hoạch ${nextOv.lastPeriodName}!`,
                  message: `Nhóm đã dạy ${nextOv.totalTaught}/${nextOv.totalPlanned} buổi (vượt +${nextOv.overflowSessions} buổi).\nBạn có muốn chuyển riêng nhóm ${groupCode} sang "${nextOv.suggestedName}" ngay không? (Đợt cũ sẽ được chốt riêng, không ảnh hưởng các nhóm khác.)`,
                  confirmText: nextOv.nextExistingPeriod ? `Bật ${nextOv.suggestedName}` : `Chuyển sang ${nextOv.suggestedName}`,
                  cancelText: 'Để sau (Điểm danh trước)',
                  onConfirm: () => openAdvancePeriodModal(groupCode)
                });
                return;
              }
              // Kiểm tra xem có vừa chuyển từ Đợt k sang Đợt k+1 đã có sẵn không
              let cum = 0;
              for (let i = 0; i < prevProgress.length - 1; i++) {
                cum += (Number(prevProgress[i].plannedSessions) || 0);
                if (cum > 0 && nextOv.totalTaught === cum + 1) {
                  showToast(`Nhóm ${groupCode} đã hoàn thành ${prevProgress[i].name} và tự chuyển sang ${prevProgress[i + 1].name}!`, 'info');
                  break;
                }
              }
              openAttendanceModal(sess.id);
            }
          });
        });
      }
    });
  }

  // ===== POPUP QUẢN LÝ KHUNG GIỜ (2 Ô TỪ -> ĐẾN CỐ ĐỊNH GIỜ HH:MM + LƯU TẤT CẢ) =====
  function parseSlotRange(slotStr) {
    const parts = String(slotStr || '').split(/\s*[-–]\s*/);
    const norm = (s, fb) => {
      const m = /^(\d{1,2})\s*[hH:]\s*(\d{0,2})$/.exec(String(s || '').trim());
      if (!m) return fb;
      const hh = String(Math.min(23, Math.max(0, Number(m[1])))).padStart(2, '0');
      const mm = String(Math.min(59, Math.max(0, Number(m[2] || 0)))).padStart(2, '0');
      return `${hh}:${mm}`;
    };
    return { start: norm(parts[0], '17:30'), end: norm(parts[1], '19:30') };
  }

  function formatSlotRange(start, end) {
    return `${start} - ${end}`;
  }

  function openManageTimeSlotsModal(onDone) {
    const slots = global.Store.data.timeSlots || [];
    openModal({
      title: `Quản lý khung giờ dạy (${slots.length})`,
      size: 'md',
      bodyHtml: `
        <div class="space-y-4">
          <form id="ts-add-form" style="--card-tint: #0d9488;" class="glass-tint-card p-3 space-y-2">
            <div class="text-xs font-bold text-teal-950">Thêm khung giờ mới</div>
            <div class="flex flex-wrap items-center gap-2">
              <div class="flex items-center gap-1.5 flex-1 min-w-[120px]">
                <span class="text-xs font-bold text-slate-600">Từ</span>
                <input id="ts-new-start" type="time" value="09:30" required class="flex-1 h-9 px-3 rounded-full border border-teal-200 bg-white text-xs font-bold tabular-nums" />
              </div>
              <span class="text-slate-400 font-bold">→</span>
              <div class="flex items-center gap-1.5 flex-1 min-w-[120px]">
                <span class="text-xs font-bold text-slate-600">Đến</span>
                <input id="ts-new-end" type="time" value="11:30" required class="flex-1 h-9 px-3 rounded-full border border-teal-200 bg-white text-xs font-bold tabular-nums" />
              </div>
              <button type="submit" class="h-9 px-4 rounded-full theme-accent-btn text-xs font-bold shrink-0">+ Thêm</button>
            </div>
          </form>

          <div id="ts-list" class="ios-inset-list divide-y divide-slate-100">
            ${slots.map((sl, idx) => {
              const r = parseSlotRange(sl);
              return `
                <div class="ts-row px-3 py-2.5 flex flex-wrap items-center gap-2" data-old="${esc(sl)}">
                  <span class="text-[11px] font-bold text-slate-400 w-5 text-center tabular-nums">${idx + 1}.</span>
                  <div class="flex items-center gap-1.5 flex-1 min-w-[115px]">
                    <span class="text-[11px] font-semibold text-slate-500">Từ</span>
                    <input name="start" type="time" value="${esc(r.start)}" required class="flex-1 h-8 px-2.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-xs font-bold text-slate-800 tabular-nums" />
                  </div>
                  <span class="text-slate-400 font-bold">→</span>
                  <div class="flex items-center gap-1.5 flex-1 min-w-[115px]">
                    <span class="text-[11px] font-semibold text-slate-500">Đến</span>
                    <input name="end" type="time" value="${esc(r.end)}" required class="flex-1 h-8 px-2.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-xs font-bold text-slate-800 tabular-nums" />
                  </div>
                  ${slots.length > 1 ? `<button type="button" data-ts-del="${esc(sl)}" class="h-8 px-3 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold shrink-0">Xóa</button>` : ''}
                </div>
              `;
            }).join('')}
          </div>
          <p class="text-[11px] text-slate-400">Chọn giờ <b>Từ → Đến</b> theo chuẩn 24h rồi bấm <b>Lưu tất cả</b> để cập nhật đồng bộ.</p>
        </div>
      `,
      footerHtml: `
        <span id="ts-status" class="text-xs font-bold text-emerald-700 mr-auto"></span>
        <button type="button" id="ts-cancel" class="btn-secondary !rounded-full">${typeof onDone === 'function' ? '← Quay lại' : 'Đóng'}</button>
        <button type="button" id="ts-save-all" class="btn-primary !rounded-full">Lưu tất cả</button>
      `,
      onMount: (root, close) => {
        root.querySelector('#ts-add-form')?.addEventListener('submit', (e) => {
          e.preventDefault();
          const st = root.querySelector('#ts-new-start').value;
          const en = root.querySelector('#ts-new-end').value;
          if (!st || !en) return showToast('Vui lòng chọn đủ giờ Từ và Đến.', 'error');
          if (en <= st) return showToast('Giờ kết thúc phải sau giờ bắt đầu.', 'error');
          const val = formatSlotRange(st, en);
          confirmModal({
            title: 'Thêm khung giờ mới?',
            message: `Thêm khung giờ "${val}" vào danh sách khung giờ dạy?`,
            confirmText: 'Thêm khung giờ',
            onConfirm: () => {
              if (!global.Store.addTimeSlot(val)) return showToast('Khung giờ này đã có.', 'warning');
              showToast(`Đã thêm khung giờ "${val}"!`);
              openManageTimeSlotsModal(onDone);
            }
          });
        });
        root.querySelectorAll('[data-ts-del]').forEach((b) => {
          b.addEventListener('click', () => {
            const targetSlot = b.dataset.tsDel;
            confirmModal({
              title: 'Xóa khung giờ này?',
              message: `Bạn có chắc muốn xóa khung giờ "${targetSlot}" khỏi danh sách?`,
              confirmText: 'Xóa khung giờ',
              danger: true,
              onConfirm: () => {
                global.Store.deleteTimeSlot(targetSlot);
                showToast(`Đã xóa khung giờ "${targetSlot}".`, 'info');
                openManageTimeSlotsModal(onDone);
              }
            });
          });
        });
        root.querySelector('#ts-cancel')?.addEventListener('click', () => {
          close();
          if (typeof onDone === 'function') onDone();
        });
        root.querySelector('#ts-save-all')?.addEventListener('click', () => {
          const rows = Array.from(root.querySelectorAll('.ts-row'));
          const pairs = [];
          for (const row of rows) {
            const st = row.querySelector('input[name="start"]').value;
            const en = row.querySelector('input[name="end"]').value;
            if (!st || !en) return showToast('Vui lòng chọn đủ giờ Từ và Đến.', 'error');
            if (en <= st) return showToast(`Khung giờ ${st} → ${en} không hợp lệ (giờ Đến phải sau giờ Từ).`, 'error');
            pairs.push({ oldLabel: row.dataset.old, newLabel: formatSlotRange(st, en) });
          }
          confirmModal({
            title: 'Lưu thay đổi khung giờ?',
            message: `Cập nhật đồng bộ ${pairs.length} khung giờ cho các nhóm và buổi dạy liên quan?`,
            confirmText: 'Lưu tất cả',
            onConfirm: () => {
              global.Store.saveAllTimeSlots(pairs);
              showToast('Đã lưu tất cả khung giờ!');
              close();
              if (typeof onDone === 'function') onDone();
            }
          });
        });
      }
    });
  }

  // ===== POPUP HỒ SƠ HỌC SINH (CHUYỂN NHANH: TÓM TẮT / XEM ĐẦY ĐỦ) =====
  function renderPriorityBadge(tag) {
    if (!tag) return '';
    const map = {
      need_help: { lbl: '⭐ Cần kèm', cls: 'bg-amber-100 text-amber-800 border-amber-200' },
      no_hw: { lbl: '⚠ Hay thiếu BTVN', cls: 'bg-purple-100 text-purple-800 border-purple-200' },
      top: { lbl: '🏆 Nòng cốt', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
      long_leave: { lbl: '💬 Xin phép dài', cls: 'bg-sky-100 text-sky-800 border-sky-200' }
    };
    const it = map[tag];
    return it ? `<span class="px-1.5 py-0.5 rounded-md border text-[10px] font-bold shrink-0 ${it.cls}">${it.lbl}</span>` : '';
  }

  function openStudentDetailModal(studentId, initialView = 'overview') {
    const st = global.Store.data.students.find((s) => s.id === studentId);
    if (!st) return;
    try {
      const prev = JSON.parse(localStorage.getItem('ql_recent_stu_v1') || '[]');
      const next = [st.id, ...(Array.isArray(prev) ? prev.filter((id) => id !== st.id) : [])].slice(0, 5);
      localStorage.setItem('ql_recent_stu_v1', JSON.stringify(next));
    } catch {}
    const sum = global.Store.getStudentTuitionSummary(st);
    const absences = global.Store.getStudentAbsences(st.id);
    const unmadeAbsences = absences.filter((a) => a.type !== 'makeup');
    const attStat = (() => {
      let present = 0, late = 0, excused = 0, absent = 0;
      (global.Store.data.sessions || []).forEach((s) => {
        const v = s.attendance && s.attendance[st.id];
        if (!v) return;
        if (v === 'present') present++;
        else if (v === 'late') late++;
        else if (v === 'excused') excused++;
        else if (v === 'absent') absent++;
      });
      const total = present + late + excused + absent;
      const rate = total > 0 ? Math.round(((present + late) / total) * 100) : null;
      return { present, late, excused, absent, total, rate };
    })();
    const periods = (global.Store.data.periods || []).filter((p) => {
      if (global.Store.isGroupPeriodEnabled(st.groupCode, p)) return true;
      const pay = global.Store.getStudentPayment(st, p.id);
      return pay && (pay.amount > 0 || pay.exempt);
    });
    const scores = (global.Store.data.scores || []).filter((sc) => sc.studentName.trim().toLowerCase() === st.fullName.trim().toLowerCase());
    const zaloContacts = global.Store.getStudentZaloContacts(st);
    const feeModeLabel = sum.feeMode === 'group' ? 'Theo nhóm'
      : sum.feeMode === 'custom_rate' ? 'Đơn giá riêng'
      : sum.feeMode === 'fixed' ? 'Trọn gói' : 'Miễn phí';
    let activeTab = (initialView === 'tuition' || initialView === 'study') ? initialView : 'overview';

    function renderInfoRow(label, valueHtml) {
      return `
        <div class="flex items-start justify-between gap-3 px-3.5 py-2.5 text-xs">
          <span class="text-slate-500 shrink-0">${label}</span>
          <div class="text-right font-semibold text-slate-900 min-w-0 break-words">${valueHtml}</div>
        </div>
      `;
    }

    function renderBody() {
      const hasTuitionDebt = sum.remaining > 0 || sum.remainingByPeriods > 0;
      const studyCount = absences.length + scores.length;

      const avPal = ['#0d9488', '#0284c7', '#6366f1', '#ec4899', '#d97706', '#059669', '#8b5cf6'];
      const nameParts = String(st.fullName || '').trim().split(/\s+/).filter(Boolean);
      const stInit = nameParts.length === 0 ? '?' : nameParts.length === 1 ? nameParts[0].slice(0, 2).toUpperCase() : (nameParts[nameParts.length - 2][0] + nameParts[nameParts.length - 1][0]).toUpperCase();
      const stAvBg = avPal[(String(st.fullName || '').length + (st.studentCode || '').length) % avPal.length];
      const primaryPhone = String(st.fatherPhone || st.motherPhone || st.studentPhone || st.guardianPhone || '').replace(/[^\d+]/g, '');

      const overviewHtml = `
        <div class="space-y-3">
          <!-- 1. APPLE CONTACT HEADER iOS 27 + NÚT TÁC VỤ 1 CHẠM -->
          <div class="ios-inset-list p-3.5 space-y-3">
            <div class="flex items-center gap-3">
              <span class="w-11 h-11 rounded-full text-white text-sm font-bold inline-flex items-center justify-center shrink-0 shadow-xs" style="background:${stAvBg}">${esc(stInit)}</span>
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="font-mono text-xs font-bold text-slate-700">${esc(st.studentCode)}</span>
                  <span class="text-slate-300">·</span>
                  <span class="text-xs font-bold theme-accent-text">Nhóm ${esc(st.groupCode)}</span>
                </div>
                <div class="flex flex-wrap items-center gap-1.5 mt-1">
                  ${st.status === 'active'
                    ? '<span class="badge bg-emerald-100 text-emerald-800">Đang học</span>'
                    : '<span class="badge bg-rose-100 text-rose-700">Đã nghỉ</span>'}
                  ${renderPriorityBadge(st.priorityTag)}
                </div>
              </div>
            </div>
            <div class="grid ${zaloContacts.length > 0 && primaryPhone ? 'grid-cols-3' : (zaloContacts.length > 0 || primaryPhone ? 'grid-cols-2' : 'grid-cols-2')} gap-2">
              <button type="button" id="sd-quick-pay" class="h-9 px-2.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/80 text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition">
                <i data-lucide="wallet" class="w-3.5 h-3.5 shrink-0"></i><span>Thu tiền</span>
              </button>
              ${zaloContacts.length > 0 ? `
                <button type="button" id="sd-quick-zalo" class="h-9 px-2.5 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200/80 text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition">
                  <i data-lucide="message-circle" class="w-3.5 h-3.5 shrink-0"></i><span>Nhắn Zalo</span>
                </button>
              ` : `
                <button type="button" id="sd-quick-report" class="h-9 px-2.5 rounded-full bg-indigo-50 hover:bg-indigo-100 theme-accent-text border border-indigo-200/80 text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition">
                  <i data-lucide="file-text" class="w-3.5 h-3.5 shrink-0"></i><span>Phiếu báo</span>
                </button>
              `}
              ${primaryPhone ? `
                <a href="tel:${esc(primaryPhone)}" class="h-9 px-2.5 rounded-full bg-slate-100/90 hover:bg-slate-200/80 text-slate-800 border border-slate-200/80 text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition">
                  <i data-lucide="phone" class="w-3.5 h-3.5 shrink-0"></i><span>Gọi điện</span>
                </a>
              ` : ''}
            </div>
          </div>

          <!-- 2. THẺ HỌC PHÍ KÍNH MỜ 2 CỘT SỐ LIỆU CĂN THẲNG -->
          <div style="--card-tint: ${hasTuitionDebt ? '#dc2626' : '#059669'};" class="glass-tint-card p-3 space-y-2.5 tabular-nums">
            <div class="flex items-center justify-between gap-2 text-xs">
              <span class="font-semibold text-slate-600">Học phí · ${esc(feeModeLabel)}</span>
              <span class="px-2 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${sum.remaining > 0 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-800'}">
                ${sum.remaining > 0 ? 'Thiếu ' + global.Store.formatMoney(sum.remaining) : '✓ Đã đủ buổi'}
              </span>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <div class="rounded-xl bg-white/85 border border-slate-200/80 px-3 py-2">
                <div class="text-[11px] text-slate-500">Phải đóng (${sum.attendedSessions}b)</div>
                <div class="text-sm font-bold text-slate-900 mt-0.5 whitespace-nowrap">${global.Store.formatMoney(sum.expectedTotal)}</div>
              </div>
              <div class="rounded-xl bg-white/85 border border-slate-200/80 px-3 py-2">
                <div class="text-[11px] text-slate-500">HP đã nộp</div>
                <div class="text-sm font-bold text-emerald-700 mt-0.5 whitespace-nowrap">${global.Store.formatMoney(sum.tuitionPaid)}</div>
                ${sum.extraPaid > 0 ? `<div class="text-[10px] font-semibold text-slate-500 whitespace-nowrap">+ ${global.Store.formatMoney(sum.extraPaid)} photo/khác</div>` : ''}
              </div>
            </div>
            <div class="pt-2 border-t border-slate-200/70 flex items-center justify-between gap-2 text-[11px]">
              <span class="text-slate-600 truncate">Theo đợt: <b class="text-slate-900 whitespace-nowrap">${global.Store.formatMoney(sum.paidTotal)}</b> / <span class="whitespace-nowrap">${global.Store.formatMoney(sum.expectedByPeriods)}</span></span>
              <span class="font-bold whitespace-nowrap shrink-0 ${sum.remainingByPeriods > 0 ? 'text-amber-700' : 'text-emerald-700'}">
                ${sum.remainingByPeriods > 0 ? 'Thiếu ' + global.Store.formatMoney(sum.remainingByPeriods) : '✓ Đủ các đợt'}
              </span>
            </div>
          </div>

          <!-- 2B. THẺ CHUYÊN CẦN NHANH (NẾU ĐÃ CÓ DỮ LIỆU ĐIỂM DANH) -->
          ${attStat.total > 0 ? (() => {
            const barColor = attStat.rate >= 85 ? '#059669' : attStat.rate >= 70 ? '#d97706' : '#e11d48';
            const rateCls = attStat.rate >= 85 ? 'text-emerald-700 bg-emerald-100' : attStat.rate >= 70 ? 'text-amber-800 bg-amber-100' : 'text-rose-700 bg-rose-100';
            return `
              <div class="ios-inset-list p-3 space-y-2 tabular-nums">
                <div class="flex items-center justify-between gap-2 text-xs">
                  <span class="font-semibold text-slate-600">Chuyên cần (${attStat.present + attStat.late}/${attStat.total} buổi)</span>
                  <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${rateCls}">${attStat.rate}%</span>
                </div>
                <div class="h-[4px] w-full rounded-full overflow-hidden" style="background:rgba(148,163,184,0.24);">
                  <div class="h-full rounded-full" style="width:${attStat.rate}%;background:${barColor};"></div>
                </div>
                <div class="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
                  <span>Có mặt: <b class="text-slate-800">${attStat.present}</b></span>
                  ${attStat.late > 0 ? `<span>Muộn: <b class="text-amber-700">${attStat.late}</b></span>` : ''}
                  ${attStat.excused > 0 ? `<span>Phép: <b class="text-sky-700">${attStat.excused}</b></span>` : ''}
                  ${attStat.absent > 0 ? `<span>Vắng: <b class="text-rose-600">${attStat.absent}</b></span>` : ''}
                </div>
              </div>
            `;
          })() : ''}

          <!-- 3. THÔNG TIN CÁ NHÂN (iOS GROUPED LIST — KHÔNG LẶP) -->
          <div>
            <div class="px-1 mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">Thông tin cá nhân</div>
            <div class="rounded-2xl bg-white border border-slate-200/90 divide-y divide-slate-100 overflow-hidden">
              ${renderInfoRow('Lớp · Trường', esc([st.schoolClass, st.school].filter(Boolean).join(' · ') || '—'))}
              ${renderInfoRow('Ngày sinh', esc(st.birthday || st.dob || '—'))}
              ${st.rejoinDate
                ? renderInfoRow('Học lại từ', `<span class="text-emerald-700">${esc(st.rejoinDate)}</span> · ${sum.attendedSessions} buổi${unmadeAbsences.length ? ` <span class="text-rose-600">(Vắng ${unmadeAbsences.length}b)</span>` : ''}`)
                : renderInfoRow('Nhập học', `${esc(sum.startDate || st.startDate || '—')} · ${sum.attendedSessions} buổi${unmadeAbsences.length ? ` <span class="text-rose-600">(Vắng ${unmadeAbsences.length}b)</span>` : ''}`)}
              ${st.address ? renderInfoRow('Địa chỉ', esc(st.address)) : ''}
              ${st.academicGoal ? renderInfoRow('Mục tiêu', esc(st.academicGoal)) : ''}
              ${(st.joinedNote || st.note) ? renderInfoRow('Ghi chú', `<span class="font-normal text-slate-700">${esc([st.joinedNote, st.note].filter(Boolean).join(' · '))}</span>`) : ''}
              ${st.transferNote ? renderInfoRow('Chuyển nhóm', `<span class="text-purple-700">${esc(st.transferNote)}</span>`) : ''}
              ${st.extraInfo ? renderInfoRow('Thông tin thêm', `<span class="font-normal text-slate-700">${esc(st.extraInfo)}</span>`) : ''}
            </div>
          </div>

          <!-- 4. LIÊN HỆ ZALO (iOS GROUPED LIST) -->
          <div>
            <div class="px-1 mb-1 flex items-center justify-between gap-2">
              <span class="text-[11px] font-bold uppercase tracking-wider text-slate-500">Liên hệ Zalo (${zaloContacts.length} số)</span>
              ${zaloContacts.length > 0 ? `<button type="button" id="sd-zalo-pick" class="px-2.5 py-1 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold transition">Gửi Zalo...</button>` : ''}
            </div>
            <div class="rounded-2xl bg-white border border-slate-200/90 divide-y divide-slate-100 overflow-hidden">
              ${st.studentPhone ? renderInfoRow('Học sinh', phoneButtons(st.studentPhone)) : ''}
              ${(st.fatherPhone || st.fatherName) ? renderInfoRow(
                `Bố${st.fatherName ? ` (${esc(st.fatherName)})` : ''}`,
                `${st.fatherPhone ? phoneButtons(st.fatherPhone) : '<span class="text-slate-400">—</span>'}${st.fatherJob ? (/mất/i.test(st.fatherJob) ? ` <span class="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-slate-200 text-slate-700 ml-1">${esc(st.fatherJob)}</span>` : `<div class="text-[10px] font-normal text-slate-500 mt-0.5">${esc(st.fatherJob)}</div>`) : ''}`
              ) : ''}
              ${(st.motherPhone || st.motherName) ? renderInfoRow(
                `Mẹ${st.motherName ? ` (${esc(st.motherName)})` : ''}`,
                `${st.motherPhone ? phoneButtons(st.motherPhone) : '<span class="text-slate-400">—</span>'}${st.motherJob ? (/mất/i.test(st.motherJob) ? ` <span class="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-slate-200 text-slate-700 ml-1">${esc(st.motherJob)}</span>` : `<div class="text-[10px] font-normal text-slate-500 mt-0.5">${esc(st.motherJob)}</div>`) : ''}`
              ) : ''}
              ${(st.guardianPhone || st.guardianName) ? renderInfoRow(
                `Bảo hộ${st.guardianName ? ` (${esc(st.guardianName)})` : ''}`,
                st.guardianPhone ? phoneButtons(st.guardianPhone) : '<span class="text-slate-400">—</span>'
              ) : ''}
              ${(!st.studentPhone && !st.fatherPhone && !st.fatherName && !st.motherPhone && !st.motherName && !st.guardianPhone && !st.guardianName)
                ? `<div class="px-3.5 py-3 text-xs text-slate-400 text-center">Chưa cập nhật số điện thoại / Zalo</div>` : ''}
            </div>
          </div>
        </div>
      `;

      const tuitionHtml = `
        <div class="space-y-3 tabular-nums">
          <!-- CHẾ ĐỘ PHÍ & NÚT CHỈNH MỨC PHÍ RIÊNG -->
          <div class="rounded-2xl bg-slate-50 border border-slate-200/90 p-3 flex items-center justify-between gap-2 text-xs">
            <div class="min-w-0">
              <div class="text-[11px] text-slate-500">Chế độ học phí</div>
              <div class="font-bold text-slate-900 mt-0.5">${esc(feeModeLabel)}</div>
            </div>
            <button type="button" id="sd-fee" class="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 shadow-xs">
              <i data-lucide="sliders-horizontal" class="w-3.5 h-3.5"></i><span>Mức phí riêng</span>
            </button>
          </div>

          <!-- TỔNG HỢP THEO ĐỢT -->
          <div class="grid grid-cols-2 gap-2 text-xs">
            <div class="rounded-2xl bg-white border border-slate-200/90 px-3 py-2.5">
              <div class="text-[11px] text-slate-500">Tổng dự thu các đợt</div>
              <div class="text-sm font-bold text-slate-900 mt-0.5 whitespace-nowrap">${global.Store.formatMoney(sum.expectedByPeriods)}</div>
            </div>
            <div class="rounded-2xl bg-emerald-50/70 border border-emerald-200/90 px-3 py-2.5">
              <div class="text-[11px] text-emerald-800">Tổng đã nộp</div>
              <div class="text-sm font-bold text-emerald-700 mt-0.5 whitespace-nowrap">${global.Store.formatMoney(sum.paidTotal)}</div>
            </div>
          </div>

          <!-- DANH SÁCH TỪNG ĐỢT -->
          <div>
            <div class="px-1 mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">Chi tiết các đợt nộp tiền (${periods.length})</div>
            <div class="rounded-2xl bg-white border border-slate-200/90 divide-y divide-slate-100 overflow-hidden">
              ${periods.length === 0
                ? `<div class="px-3.5 py-4 text-xs text-slate-400 text-center">Chưa có đợt thu nào</div>`
                : periods.map((p) => {
                    const pay = global.Store.getStudentPayment(st, p.id);
                    const subMeta = [pay.method, pay.paidDate].filter(Boolean).join(' · ');
                    return `
                      <div class="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                        <div class="min-w-0">
                          <div class="font-bold text-slate-800 truncate">${esc(global.Store.getGroupPeriodName(st.groupCode, p))}</div>
                          <div class="text-[11px] text-slate-500 truncate">${subMeta ? esc(subMeta) : (pay.exempt ? 'Được miễn phí đợt này' : 'Chưa ghi nhận ngày nộp')}</div>
                        </div>
                        <div class="font-bold whitespace-nowrap shrink-0 ${pay.exempt ? 'text-purple-700' : pay.amount > 0 ? 'text-emerald-700' : 'text-rose-600'}">
                          ${pay.exempt ? 'Miễn phí' : pay.amount > 0 ? global.Store.formatMoney(pay.amount) : 'Chưa nộp'}
                        </div>
                      </div>
                    `;
                  }).join('')}
            </div>
          </div>
        </div>
      `;

      const studyHtml = `
        <div class="space-y-3 tabular-nums">
          <!-- CHUYÊN CẦN -->
          <div class="grid grid-cols-2 gap-2 text-xs">
            <div class="rounded-2xl bg-white border border-slate-200/90 px-3 py-2.5">
              <div class="text-[11px] text-slate-500">Đã học</div>
              <div class="text-base font-bold text-slate-900 mt-0.5">${sum.attendedSessions} <span class="text-[11px] font-semibold text-slate-400">buổi</span></div>
            </div>
            <div class="rounded-2xl ${unmadeAbsences.length > 0 ? 'bg-rose-50/70 border-rose-200/90' : 'bg-emerald-50/60 border-emerald-200/90'} border px-3 py-2.5">
              <div class="text-[11px] ${unmadeAbsences.length > 0 ? 'text-rose-700' : 'text-emerald-800'}">Buổi vắng</div>
              <div class="text-base font-bold ${unmadeAbsences.length > 0 ? 'text-rose-700' : 'text-emerald-700'} mt-0.5">${absences.length} <span class="text-[11px] font-semibold opacity-75">buổi</span></div>
            </div>
          </div>

          <!-- LỊCH SỬ VẮNG / HỌC BÙ -->
          <div>
            <div class="px-1 mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">Chi tiết vắng & học bù</div>
            <div class="rounded-2xl bg-white border border-slate-200/90 divide-y divide-slate-100 overflow-hidden">
              ${absences.length === 0
                ? `<div class="px-3.5 py-3.5 text-xs text-emerald-700 font-semibold text-center">✓ Đi học đầy đủ, chưa vắng buổi nào</div>`
                : absences.map((a) => {
                    const stLbl = a.type === 'makeup' ? 'Đã học bù' : a.type === 'excused' ? 'Có phép' : 'Không phép';
                    const stCls = a.type === 'makeup' ? 'bg-emerald-100 text-emerald-800' : a.type === 'excused' ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-700';
                    return `
                      <div class="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                        <div class="min-w-0">
                          <div class="font-bold text-slate-800 truncate">Buổi ${a.sessionNumber} · ${esc(a.dateStr)}</div>
                          ${a.makeupNote ? `<div class="text-[11px] text-emerald-700 truncate">${esc(a.makeupNote)}</div>` : `<div class="text-[11px] text-slate-400">Nhóm ${esc(a.groupCode)}</div>`}
                        </div>
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap shrink-0 ${stCls}">${stLbl}</span>
                      </div>
                    `;
                  }).join('')}
            </div>
          </div>

          <!-- ĐIỂM KIỂM TRA -->
          <div>
            <div class="px-1 mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">Điểm kiểm tra (${scores.length})</div>
            <div class="rounded-2xl bg-white border border-slate-200/90 divide-y divide-slate-100 overflow-hidden">
              ${scores.length === 0
                ? `<div class="px-3.5 py-3.5 text-xs text-slate-400 text-center">Chưa có dữ liệu điểm kiểm tra</div>`
                : scores.map((sc) => `
                    <div class="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                      <span class="font-semibold text-slate-700">Nhóm ${esc(sc.groupCode)}</span>
                      <span class="text-slate-600">Lần 1: <b class="text-slate-900">${sc.score1 ?? '—'}</b>${sc.score2 !== null && sc.score2 !== undefined ? ` · Lần 2: <b class="text-slate-900">${sc.score2}</b>` : ''}</span>
                    </div>
                  `).join('')}
            </div>
          </div>
        </div>
      `;

      return `
        <div class="space-y-3">
          <div class="grid grid-cols-3 gap-1 p-1 rounded-full bg-teal-900/10">
            <button type="button" data-sd-tab="overview" class="py-1.5 px-2 rounded-full text-xs font-bold transition whitespace-nowrap ${activeTab === 'overview' ? 'theme-accent-btn shadow-sm' : 'text-teal-950/75 hover:text-teal-950'}">Tổng quan</button>
            <button type="button" data-sd-tab="tuition" class="py-1.5 px-2 rounded-full text-xs font-bold transition whitespace-nowrap inline-flex items-center justify-center gap-1 ${activeTab === 'tuition' ? 'theme-accent-btn shadow-sm' : 'text-teal-950/75 hover:text-teal-950'}">Học phí${hasTuitionDebt ? `<span class="w-1.5 h-1.5 rounded-full ${activeTab === 'tuition' ? 'bg-white' : 'bg-rose-500'}"></span>` : ''}</button>
            <button type="button" data-sd-tab="study" class="py-1.5 px-2 rounded-full text-xs font-bold transition whitespace-nowrap ${activeTab === 'study' ? 'theme-accent-btn shadow-sm' : 'text-teal-950/75 hover:text-teal-950'}">Học tập${studyCount > 0 ? ` (${studyCount})` : ''}</button>
          </div>
          ${activeTab === 'tuition' ? tuitionHtml : activeTab === 'study' ? studyHtml : overviewHtml}
        </div>
      `;
    }

    openModal({
      title: st.fullName,
      size: 'md',
      headerActionsHtml: `
        <button type="button" id="sd-edit" class="px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition" title="Sửa thông tin học sinh">
          <i data-lucide="pencil" class="w-3.5 h-3.5"></i><span>Sửa</span>
        </button>
      `,
      bodyHtml: `<div id="sd-root">${renderBody()}</div>`,
      footerHtml: `
        <button type="button" id="sd-pay" class="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">💰 Thu tiền</button>
        <button type="button" id="sd-qr" class="px-3 py-2 rounded-xl bg-white border border-blue-300 text-blue-700 text-xs font-bold hover:bg-blue-50">VietQR</button>
        <button type="button" id="sd-report" class="px-3 py-2 rounded-xl bg-white border border-indigo-300 theme-accent-text text-xs font-bold hover:bg-indigo-50">🖼 Phiếu báo</button>
      `,
      onMount: (root) => {
        const bindTabEvents = () => {
          root.querySelectorAll('[data-sd-tab]').forEach((b) => {
            b.addEventListener('click', () => {
              activeTab = b.dataset.sdTab;
              root.querySelector('#sd-root').innerHTML = renderBody();
              if (global.lucide) global.lucide.createIcons();
              bindTabEvents();
            });
          });
          root.querySelector('#sd-zalo-pick')?.addEventListener('click', () => {
            openZaloRecipientPicker(st, `Kính chào Quý phụ huynh em ${st.fullName} (Nhóm ${st.groupCode}),\n\nTrân trọng cảm ơn Quý phụ huynh!`, `Gửi Zalo — ${st.fullName}`);
          });
          root.querySelector('#sd-quick-zalo')?.addEventListener('click', () => {
            openZaloRecipientPicker(st, `Kính chào Quý phụ huynh em ${st.fullName} (Nhóm ${st.groupCode}),\n\nTrân trọng cảm ơn Quý phụ huynh!`, `Gửi Zalo — ${st.fullName}`);
          });
          root.querySelector('#sd-quick-pay')?.addEventListener('click', () => openQuickMoneyModal(st.id));
          root.querySelector('#sd-quick-report')?.addEventListener('click', () => openReportCardModal(st.id));
          root.querySelector('#sd-fee')?.addEventListener('click', () => openStudentFeeConfigModal(st.id));
        };
        bindTabEvents();
        // Vuốt trái/phải trong popup Hồ sơ học sinh để chuyển nhanh giữa 3 tab con
        const sdTabs = ['overview', 'tuition', 'study'];
        const sdBody = root.querySelector('.modal-body');
        if (sdBody) {
          let sx = 0, sy = 0, st = 0, tracking = false;
          sdBody.addEventListener('touchstart', (e) => {
            tracking = false;
            if (!e.touches || e.touches.length !== 1) return;
            sx = e.touches[0].clientX;
            sy = e.touches[0].clientY;
            st = Date.now();
            tracking = true;
          }, { passive: true });
          sdBody.addEventListener('touchend', (e) => {
            if (!tracking) return;
            tracking = false;
            if (!e.changedTouches || e.changedTouches.length !== 1) return;
            if (Date.now() - st > 650) return;
            const dx = e.changedTouches[0].clientX - sx;
            const dy = e.changedTouches[0].clientY - sy;
            if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
            const cur = sdTabs.indexOf(activeTab);
            const next = cur + (dx < 0 ? 1 : -1);
            if (next < 0 || next >= sdTabs.length) return;
            activeTab = sdTabs[next];
            const sdRoot = root.querySelector('#sd-root');
            if (sdRoot) {
              sdRoot.innerHTML = renderBody();
              if (global.lucide) global.lucide.createIcons();
              bindTabEvents();
            }
          }, { passive: true });
        }
        root.querySelector('#sd-pay')?.addEventListener('click', () => openQuickMoneyModal(st.id));
        root.querySelector('#sd-report')?.addEventListener('click', () => openReportCardModal(st.id));
        root.querySelector('#sd-qr')?.addEventListener('click', () => openVietQrModal(st.id));
        root.querySelector('#sd-edit')?.addEventListener('click', () => openStudentModal(st.id));
      }
    });
  }

  // ===== POPUP CHO HỌC SINH ĐÃ NGHỈ ĐI HỌC LẠI (CÓ NGÀY/THÁNG/NĂM NHẬP HỌC LẠI) =====
  function openRejoinStudentModal(studentId, defaultGroupCode, optionalPatch, onDone) {
    const st = (global.Store.data.students || []).find((s) => s.id === studentId);
    if (!st) return;
    const groups = global.Store.data.groups || [];
    const targetGrpDefault = defaultGroupCode || st.groupCode;
    const totalPaid = global.Store.getStudentTotalPaid(st);

    openModal({
      title: `Cho học sinh đi học lại`,
      size: 'sm',
      bodyHtml: `
        <form id="rejoin-form" class="space-y-3">
          <div class="p-3 rounded-xl bg-emerald-50/80 border border-emerald-200 space-y-1">
            <div class="flex items-center justify-between gap-2">
              <span class="font-bold text-sm text-emerald-950">${esc(st.fullName)}</span>
              <span class="text-[11px] font-mono text-emerald-700 bg-white px-2 py-0.5 rounded-lg border border-emerald-200">${esc(st.studentCode)}</span>
            </div>
            <div class="text-xs text-emerald-800">
              Nhóm cũ: <b>${esc(st.groupCode)}</b>${st.schoolClass ? ` · Lớp ${esc(st.schoolClass)}` : ''}${st.dropDate ? ` · Đã nghỉ từ <b>${esc(st.dropDate)}</b>` : ''}
            </div>
            <div class="text-xs text-emerald-800">
              Học phí đã nộp trước đây: <b>${global.Store.formatMoney(totalPaid)}</b> (được giữ nguyên 100%)
            </div>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Ngày tháng năm nhập học lại *</label>
            <input name="rejoinDateIso" type="date" required value="${esc(isoToday(0))}" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-base sm:text-sm font-bold text-slate-800" />
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Nhóm nhập học lại</label>
            <select name="targetGroupCode" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-base sm:text-sm font-bold text-slate-800 bg-white">
              ${groups.map((g) => `<option value="${esc(g.code)}" ${g.code === targetGrpDefault ? 'selected' : ''}>Nhóm ${esc(g.code)} — ${esc(g.name || '')}</option>`).join('')}
            </select>
          </div>

          <p class="text-[11px] text-slate-500 leading-relaxed">
            Hệ thống sẽ khôi phục đúng mã <b>${esc(st.studentCode)}</b>, lưu ngày nhập học lại và tự động <b>không tính buổi/học phí</b> cho khoảng thời gian em đã nghỉ trước đó.
          </p>
        </form>
      `,
      footerHtml: `
        <button type="button" id="rj-cancel" class="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold">Hủy</button>
        <button type="button" id="rj-confirm" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">Xác nhận cho đi học lại</button>
      `,
      onMount: (root, close) => {
        root.querySelector('#rj-cancel')?.addEventListener('click', close);
        root.querySelector('#rj-confirm')?.addEventListener('click', () => {
          const fd = new FormData(root.querySelector('#rejoin-form'));
          const iso = String(fd.get('rejoinDateIso') || '').trim() || isoToday(0);
          const rejoinDate = isoToVN(iso);
          const targetGroupCode = String(fd.get('targetGroupCode') || '').trim() || st.groupCode;
          global.Store.restoreActive(st.id, {
            rejoinDate,
            targetGroupCode,
            patch: optionalPatch || {}
          });
          close();
          showToast(`Đã cho "${st.fullName}" đi học lại nhóm ${targetGroupCode} từ ngày ${rejoinDate}!`);
          if (typeof onDone === 'function') onDone();
        });
      }
    });
  }

  // ===== DỰNG KHỐI CẢNH BÁO TRÙNG HỌC SINH (DÙNG CHUNG CHO POPUP THÊM & FORM NHANH) =====
  function buildDuplicateCardsHtml(matches, targetGroupCode, defaultDateIso) {
    const todayIso = defaultDateIso || isoToday(0);
    return matches.map((m) => {
      const s = m.student;
      const phone = s.fatherPhone || s.motherPhone || s.studentPhone || s.phone1 || s.phone2 || '';
      const isDropped = m.isDropped;
      const reasonStr = (m.reasons || []).join(' · ');
      return `
        <div class="p-2.5 rounded-xl border ${isDropped ? 'bg-amber-50/90 border-amber-300' : 'bg-rose-50/85 border-rose-200'} space-y-2">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="font-bold text-xs text-slate-900">${esc(s.fullName)}</span>
                <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600">${esc(s.studentCode)}</span>
                ${isDropped
                  ? `<span class="px-1.5 py-0.5 rounded bg-amber-200/80 text-amber-900 text-[10px] font-bold">Đã nghỉ${s.dropDate ? ` (${esc(s.dropDate)})` : ''}</span>`
                  : `<span class="px-1.5 py-0.5 rounded bg-rose-200/80 text-rose-900 text-[10px] font-bold">Đang học</span>`}
              </div>
              <div class="text-[11px] text-slate-600 mt-0.5">
                Nhóm <b>${esc(s.groupCode)}</b>${s.schoolClass ? ` · Lớp ${esc(s.schoolClass)}` : ''}${phone ? ` · SĐT: <b>${esc(phone)}</b>` : ''}
              </div>
              <div class="text-[11px] font-bold ${isDropped ? 'text-amber-800' : 'text-rose-700'} mt-0.5">
                ⚠ ${esc(reasonStr)}
              </div>
            </div>
            ${!isDropped ? `
              <button type="button" data-dup-view="${esc(s.id)}" class="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-rose-300 text-rose-700 text-[11px] font-bold shrink-0">
                Xem hồ sơ
              </button>
            ` : ''}
          </div>
          ${isDropped ? `
            <div class="pt-2 border-t border-amber-200/80 flex flex-wrap items-center gap-2">
              <label class="text-[11px] font-bold text-amber-900 shrink-0">Ngày học lại:</label>
              <input type="date" data-dup-date="${esc(s.id)}" value="${esc(todayIso)}" class="px-2 py-1 rounded-lg border border-amber-300 bg-white text-xs font-bold text-slate-800" />
              <button type="button" data-dup-rejoin="${esc(s.id)}" class="ml-auto px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-sm">
                ✓ Cho đi học lại (${esc(targetGroupCode)})
              </button>
            </div>
          ` : ''}
        </div>
      `;
    }).join('');
  }

  // ===== POPUP CẢNH BÁO TRÙNG KHI BẤM THÊM NHANH HOẶC XÁC NHẬN LƯU =====
  function openDuplicateWarningModal({ matches, groupCode, pendingStudent, defaultDateIso, onForceAdd, onRejoined }) {
    const hasDropped = matches.some((m) => m.isDropped);
    openModal({
      title: `Cảnh báo: Phát hiện ${matches.length} HS có khả năng trùng`,
      size: 'md',
      bodyHtml: `
        <div class="space-y-3">
          <div class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
            Bạn đang thêm <b>${esc(pendingStudent.fullName)}</b> vào nhóm <b>${esc(groupCode)}</b>.
            ${hasDropped
              ? 'Hệ thống tìm thấy HS cũ <b>đã nghỉ học</b> trùng khớp — thầy có thể chọn ngày và bấm <b>Cho đi học lại</b> ngay bên dưới để giữ nguyên mã HS &amp; lịch sử học phí.'
              : 'Hệ thống tìm thấy HS <b>đang học</b> có khả năng trùng — thầy kiểm tra lại tránh tạo 2 hồ sơ trùng nhau.'}
          </div>
          <div id="dup-warn-list" class="space-y-2 max-h-[50vh] overflow-y-auto pr-0.5">
            ${buildDuplicateCardsHtml(matches, groupCode, defaultDateIso)}
          </div>
        </div>
      `,
      footerHtml: `
        <button type="button" id="dw-cancel" class="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold">Quay lại</button>
        <button type="button" id="dw-force" class="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold">Vẫn thêm mới (khác người)</button>
      `,
      onMount: (root, close) => {
        root.querySelector('#dw-cancel')?.addEventListener('click', close);
        root.querySelector('#dw-force')?.addEventListener('click', () => {
          close();
          if (typeof onForceAdd === 'function') onForceAdd();
        });
        root.querySelectorAll('[data-dup-view]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const sid = btn.getAttribute('data-dup-view');
            close();
            openStudentDetailModal(sid, 'summary');
          });
        });
        root.querySelectorAll('[data-dup-rejoin]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const sid = btn.getAttribute('data-dup-rejoin');
            const dateInput = root.querySelector(`[data-dup-date="${sid}"]`);
            const rejoinIso = dateInput ? dateInput.value : (defaultDateIso || isoToday(0));
            const rejoinDate = isoToVN(rejoinIso || isoToday(0));
            const st = global.Store.restoreActive(sid, {
              rejoinDate,
              targetGroupCode: groupCode,
              patch: pendingStudent || {}
            });
            close();
            if (st) showToast(`Đã cho "${st.fullName}" đi học lại nhóm ${groupCode} từ ngày ${rejoinDate}!`);
            if (typeof onRejoined === 'function') onRejoined(st);
          });
        });
      }
    });
  }

  // ===== POPUP THÊM HỌC SINH MỚI (GỌN 4 Ô + CẢNH BÁO TRÙNG THỜI GIAN THỰC + MỞ RỘNG THÔNG TIN CÁ NHÂN) =====
  function openAddStudentModal(groupCode) {
    openModal({
      title: `Thêm học sinh vào nhóm ${groupCode}`,
      size: 'md',
      bodyHtml: `
        <form id="as-form" class="space-y-3">
          <div class="ios-inset-list p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div class="sm:col-span-2"><label class="block text-xs font-bold text-slate-600 mb-1">Họ tên học sinh *</label><input name="fullName" required autofocus class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-base sm:text-sm font-semibold outline-none focus:border-teal-500" /></div>
            <div><label class="block text-xs font-bold text-slate-600 mb-1">Lớp trường</label><input name="schoolClass" placeholder="10A5..." class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-base sm:text-sm outline-none focus:border-teal-500" /></div>
            <div><label class="block text-xs font-bold text-slate-600 mb-1">Ngày bắt đầu học</label><input name="startDateIso" type="date" value="${esc(isoToday(0))}" class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-base sm:text-xs font-bold outline-none focus:border-teal-500" /></div>
            <div class="sm:col-span-2"><label class="block text-xs font-bold text-slate-600 mb-1">SĐT / Zalo phụ huynh</label><input name="phone1" placeholder="09xx..." class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-base sm:text-sm outline-none focus:border-teal-500" /></div>
          </div>

          <div id="as-dup-box" class="hidden space-y-2"></div>

          <button type="button" id="as-toggle-more" class="px-3.5 py-1.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200/80 text-xs font-bold inline-flex items-center gap-1 hover:bg-teal-100 transition">
            + Nhập thêm thông tin cá nhân (tùy chọn)
          </button>

          <div id="as-more" class="hidden ios-inset-list p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div><label class="block text-xs font-semibold text-slate-600 mb-1">Trường</label><input name="school" placeholder="THPT Sáng Sơn" class="w-full h-9 px-3 rounded-full border border-slate-200 bg-white text-xs" /></div>
            <div><label class="block text-xs font-semibold text-slate-600 mb-1">Số Zalo Học sinh</label><input name="studentPhone" placeholder="09xx..." class="w-full h-9 px-3 rounded-full border border-slate-200 bg-white text-xs" /></div>
            <div class="sm:col-span-2"><label class="block text-xs font-semibold text-slate-600 mb-1">Địa chỉ</label><input name="address" placeholder="Thôn / Xã / Huyện..." class="w-full h-9 px-3 rounded-full border border-slate-200 bg-white text-xs" /></div>
            <div><label class="block text-xs font-semibold text-slate-600 mb-1">Họ tên Bố</label><input name="fatherName" class="w-full h-9 px-3 rounded-full border border-slate-200 bg-white text-xs" /></div>
            <div><label class="block text-xs font-semibold text-slate-600 mb-1">Nghề nghiệp Bố</label><input name="fatherJob" placeholder="VD: Công nhân, Làm ruộng..." class="w-full h-9 px-3 rounded-full border border-slate-200 bg-white text-xs" /></div>
            <div><label class="block text-xs font-semibold text-slate-600 mb-1">Số Zalo Bố</label><input name="fatherPhone" placeholder="09xx..." class="w-full h-9 px-3 rounded-full border border-slate-200 bg-white text-xs" /></div>
            <div><label class="block text-xs font-semibold text-slate-600 mb-1">Họ tên Mẹ</label><input name="motherName" class="w-full h-9 px-3 rounded-full border border-slate-200 bg-white text-xs" /></div>
            <div><label class="block text-xs font-semibold text-slate-600 mb-1">Nghề nghiệp Mẹ</label><input name="motherJob" placeholder="VD: Công nhân, Làm ruộng..." class="w-full h-9 px-3 rounded-full border border-slate-200 bg-white text-xs" /></div>
            <div><label class="block text-xs font-semibold text-slate-600 mb-1">Số Zalo Mẹ</label><input name="motherPhone" placeholder="09xx..." class="w-full h-9 px-3 rounded-full border border-slate-200 bg-white text-xs" /></div>
            <div><label class="block text-xs font-semibold text-slate-600 mb-1">Họ tên Người bảo hộ</label><input name="guardianName" class="w-full h-9 px-3 rounded-full border border-slate-200 bg-white text-xs" /></div>
            <div><label class="block text-xs font-semibold text-slate-600 mb-1">Số Zalo Người bảo hộ</label><input name="guardianPhone" placeholder="09xx..." class="w-full h-9 px-3 rounded-full border border-slate-200 bg-white text-xs" /></div>
            <div class="sm:col-span-2"><label class="block text-xs font-semibold text-slate-600 mb-1">Ghi chú thêm</label><input name="extraInfo" class="w-full h-9 px-3 rounded-full border border-slate-200 bg-white text-xs" /></div>
          </div>
        </form>
      `,
      footerHtml: `<button type="button" id="as-cancel" class="btn-secondary !rounded-full">Đóng</button><button type="button" id="as-save" class="btn-primary !rounded-full">Thêm học sinh</button>`,
      onMount: (root, close) => {
        const form = root.querySelector('#as-form');
        const dupBox = root.querySelector('#as-dup-box');
        let liveTimer = null;

        const getFormPayload = () => {
          const fd = new FormData(form);
          const p = Object.fromEntries(fd.entries());
          p.groupCode = groupCode;
          return p;
        };

        const refreshLiveDuplicates = () => {
          const p = getFormPayload();
          const matches = global.Store.findPossibleDuplicateStudents(p);
          if (!matches.length) {
            dupBox.classList.add('hidden');
            dupBox.innerHTML = '';
            return;
          }
          dupBox.classList.remove('hidden');
          dupBox.innerHTML = `
            <div class="text-xs font-bold text-amber-800 flex items-center gap-1.5">
              <span>⚠ Phát hiện ${matches.length} HS cũ có khả năng trùng — kiểm tra trước khi thêm mới:</span>
            </div>
            ${buildDuplicateCardsHtml(matches, groupCode, p.startDateIso || isoToday(0))}
          `;
          dupBox.querySelectorAll('[data-dup-view]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const sid = btn.getAttribute('data-dup-view');
              close();
              openStudentDetailModal(sid, 'summary');
            });
          });
          dupBox.querySelectorAll('[data-dup-rejoin]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const sid = btn.getAttribute('data-dup-rejoin');
              const dateInput = dupBox.querySelector(`[data-dup-date="${sid}"]`);
              const rejoinIso = dateInput ? dateInput.value : (p.startDateIso || isoToday(0));
              const rejoinDate = isoToVN(rejoinIso || isoToday(0));
              const curPatch = getFormPayload();
              const st = global.Store.restoreActive(sid, {
                rejoinDate,
                targetGroupCode: groupCode,
                patch: curPatch
              });
              close();
              if (st) showToast(`Đã cho "${st.fullName}" đi học lại nhóm ${groupCode} từ ngày ${rejoinDate}!`);
            });
          });
        };

        ['fullName', 'phone1', 'fatherPhone', 'motherPhone', 'studentPhone', 'guardianPhone'].forEach((fname) => {
          form.querySelector(`[name="${fname}"]`)?.addEventListener('input', () => {
            clearTimeout(liveTimer);
            liveTimer = setTimeout(refreshLiveDuplicates, 140);
          });
        });

        root.querySelector('#as-toggle-more')?.addEventListener('click', (e) => {
          const box = root.querySelector('#as-more');
          const hidden = box.classList.toggle('hidden');
          e.target.textContent = hidden ? '+ Nhập thêm thông tin cá nhân (tùy chọn)' : '− Thu gọn thông tin cá nhân';
        });
        root.querySelector('#as-cancel')?.addEventListener('click', close);
        root.querySelector('#as-save')?.addEventListener('click', () => {
          const p = getFormPayload();
          if (!String(p.fullName || '').trim()) return showToast('Vui lòng nhập họ tên.', 'error');
          const startDateIso = p.startDateIso || isoToday(0);
          p.startDate = isoToVN(startDateIso);
          delete p.startDateIso;

          const matches = global.Store.findPossibleDuplicateStudents(p);
          if (matches.length > 0) {
            close();
            openDuplicateWarningModal({
              matches,
              groupCode,
              pendingStudent: p,
              defaultDateIso: startDateIso,
              onForceAdd: () => {
                global.Store.addStudent(p);
                showToast(`Đã thêm "${p.fullName.trim()}" vào nhóm ${groupCode}!`);
              }
            });
            return;
          }

          confirmModal({
            title: 'Xác nhận thêm học sinh mới?',
            message: `Thêm "${p.fullName.trim()}" vào nhóm ${groupCode} (bắt đầu từ ${p.startDate}).`,
            confirmText: 'Thêm học sinh',
            onConfirm: () => {
              global.Store.addStudent(p);
              close();
              showToast(`Đã thêm "${p.fullName.trim()}" vào nhóm ${groupCode}!`);
            }
          });
        });
      }
    });
  }

  // ===== POPUP ĐIỂM DANH + XUẤT TIN NHẮN THÔNG BÁO + BÁO VẮNG ZALO PHỤ HUYNH =====
  function openAttendanceModal(sessionId, opts = {}) {
    const sess = global.Store.data.sessions.find((s) => s.id === sessionId);
    if (!sess) return;
    const isNewDraft = !!(opts && opts.isNewDraft);
    let isSaved = !isNewDraft;
    let keepForSubModal = false;
    const students = global.Store.data.students
      .filter((s) => s.groupCode === sess.groupCode && s.status === 'active')
      .sort((a, b) => {
        const na = a.fullName.trim().split(/\s+/).pop() || a.fullName;
        const nb = b.fullName.trim().split(/\s+/).pop() || b.fullName;
        return na.localeCompare(nb, 'vi') || a.fullName.localeCompare(b.fullName, 'vi');
      });
    const att = {};
    students.forEach((st) => { att[st.id] = (sess.attendance && sess.attendance[st.id]) ? sess.attendance[st.id] : 'present'; });
    const notified = { ...(sess.zaloNotified || {}) };
    const flags = JSON.parse(JSON.stringify(sess.flags || {}));
    let slotText = shiftLabel(sess.timeSlot || sess.shift);
    let currentDateStr = sess.dateStr;
    let lessonTopic = sess.lessonTopic || '';
    let materialLink = sess.materialLink || '';
    let nextLessonNote = sess.nextLessonNote || '';
    const draftKey = `ql_att_draft_v1_${sess.id}`;
    let restoredDraft = false;
    try {
      const rawDraft = localStorage.getItem(draftKey);
      if (rawDraft) {
        const d = JSON.parse(rawDraft);
        if (d && d.sessionId === sess.id && Date.now() - (d.savedAt || 0) < 24 * 3600 * 1000) {
          if (d.att && typeof d.att === 'object') Object.assign(att, d.att);
          if (d.flags && typeof d.flags === 'object') {
            Object.keys(d.flags).forEach((k) => { flags[k] = d.flags[k]; });
          }
          if (d.slotText) slotText = d.slotText;
          if (d.currentDateStr) currentDateStr = d.currentDateStr;
          if (typeof d.lessonTopic === 'string') lessonTopic = d.lessonTopic;
          if (typeof d.materialLink === 'string') materialLink = d.materialLink;
          if (typeof d.nextLessonNote === 'string') nextLessonNote = d.nextLessonNote;
          restoredDraft = true;
        }
      }
    } catch {}
    const saveAttDraft = () => {
      try {
        localStorage.setItem(draftKey, JSON.stringify({
          sessionId: sess.id,
          savedAt: Date.now(),
          att,
          flags,
          slotText,
          currentDateStr,
          lessonTopic,
          materialLink,
          nextLessonNote
        }));
      } catch {}
    };
    const clearAttDraft = () => {
      try { localStorage.removeItem(draftKey); } catch {}
    };
    const allSlots = [...new Set([...(global.Store.data.timeSlots || []), slotText])];

    function buildSessionNoticeMessage() {
      const absentNo = students.filter((st) => att[st.id] === 'absent');
      const excused = students.filter((st) => att[st.id] === 'excused');
      const late = students.filter((st) => att[st.id] === 'present' && flags[st.id]?.late);
      const noHw = students.filter((st) => att[st.id] === 'present' && flags[st.id]?.noHw);
      const presentCnt = students.length - absentNo.length - excused.length;

      const sn = global.Store.getMessageSnippets();
      const baiHoc = lessonTopic ? `\n${sn.lessonPrefix} ${lessonTopic}.` : '';
      const taiLieu = materialLink ? `\n${sn.materialPrefix} ${materialLink}` : '';

      const detailLines = [];
      if (absentNo.length === 0 && excused.length === 0 && late.length === 0 && noHw.length === 0) {
        detailLines.push(sn.grpAllGood);
      } else {
        let idx = 1;
        if (absentNo.length > 0) {
          detailLines.push(`${idx++}. ${sn.grpAbsentTitle} (${absentNo.length} em):`);
          absentNo.forEach((st) => detailLines.push(`   - ${st.fullName}`));
        }
        if (excused.length > 0) {
          detailLines.push(`${idx++}. ${sn.grpExcusedTitle} (${excused.length} em):`);
          excused.forEach((st) => {
            const mg = flags[st.id]?.makeupGroup;
            detailLines.push(`   - ${st.fullName}${mg ? ` (học bù tại ${mg})` : ''}`);
          });
        }
        if (late.length > 0) {
          detailLines.push(`${idx++}. ${sn.grpLateTitle} (${late.length} em):`);
          late.forEach((st) => detailLines.push(`   - ${st.fullName}`));
        }
        if (noHw.length > 0) {
          detailLines.push(`${idx++}. ${sn.grpNoHwTitle} (${noHw.length} em):`);
          noHw.forEach((st) => detailLines.push(`   - ${st.fullName}`));
        }
      }

      return global.Store.renderMessageTemplate('session_notice', {
        Nhom: sess.groupCode,
        BuoiSo: String(sess.sessionNumber),
        Ngay: currentDateStr,
        KhungGio: slotText,
        SiSo: `${presentCnt}/${students.length}`,
        BaiHoc: baiHoc,
        TaiLieu: taiLieu,
        DanhSachLuuY: detailLines.join('\n')
      });
    }

    function openNoticePreviewModal() {
      const msgText = buildSessionNoticeMessage();
      const grpObj = global.Store.getGroup(sess.groupCode) || {};
      const zaloGrpUrl = String(grpObj.zaloGroupUrl || '').trim();
      const overlay = document.createElement('div');
      overlay.className = 'modal-backdrop';
      overlay.dataset.topOverlay = 'true';
      overlay.style.zIndex = '82';
      const closeOv = () => overlay.remove();

      overlay.innerHTML = `
        <div class="modal-box modal-md" role="dialog" aria-modal="true">
          <div class="modal-header">
            <h3 class="min-w-0 truncate">Xuất tin nhắn điểm danh · Nhóm ${esc(sess.groupCode)}</h3>
            <button type="button" id="np-x" class="w-8 h-8 rounded-full inline-flex items-center justify-center bg-black/10 hover:bg-black/18 transition shrink-0" aria-label="Đóng">✕</button>
          </div>
          <div class="modal-body space-y-3">
            <p class="text-xs text-slate-500">Có thể sửa nhanh nội dung rồi bấm <b>Copy tin nhắn</b>${zaloGrpUrl ? ' hoặc <b>Copy & Mở Zalo</b>' : ''}.</p>
            <textarea id="np-text" rows="12" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-white text-xs leading-relaxed font-medium text-slate-800">${esc(msgText)}</textarea>
          </div>
          <div class="modal-footer">
            ${global.Store.isAdmin() ? `<button type="button" id="np-edit-tpl" class="h-9 px-3 rounded-full ios27-spring border border-indigo-200 bg-indigo-50 theme-accent-text hover:bg-indigo-100 text-xs font-bold whitespace-nowrap">⚙ Mẫu tin</button>` : ''}
            <button type="button" id="np-close" class="btn-secondary !rounded-full">Đóng</button>
            <button type="button" id="np-png" class="h-9 px-3 rounded-full ios27-spring border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-xs font-bold whitespace-nowrap">Ảnh PNG</button>
            <button type="button" id="np-copy" class="${zaloGrpUrl ? 'btn-soft' : 'btn-primary'} !rounded-full">Copy tin</button>
            ${zaloGrpUrl ? `<button type="button" id="np-copy-zalo" class="btn-primary !rounded-full">Copy & Mở Zalo</button>` : ''}
          </div>
        </div>
      `;
      document.body.appendChild(overlay);
      overlay.querySelector('#np-x')?.addEventListener('click', closeOv);
      overlay.querySelector('#np-close')?.addEventListener('click', closeOv);
      overlay.querySelector('#np-edit-tpl')?.addEventListener('click', () => {
        closeOv();
        openMessageTemplatesModal('session_notice');
      });
      overlay.querySelector('#np-png')?.addEventListener('click', () => {
        const absentNo = students.filter((st) => att[st.id] === 'absent');
        const excused = students.filter((st) => att[st.id] === 'excused');
        const late = students.filter((st) => att[st.id] === 'present' && flags[st.id]?.late);
        const noHw = students.filter((st) => att[st.id] === 'present' && flags[st.id]?.noHw);
        const presentCnt = students.length - absentNo.length - excused.length;
        const sections = [];
        if (absentNo.length > 0) sections.push({ title: `Vắng không phép (${absentNo.length} em)`, color: '#be123c', bg: '#fff1f2', bd: '#fecdd3', names: absentNo.map((s) => s.fullName) });
        if (excused.length > 0) sections.push({ title: `Nghỉ có phép (${excused.length} em)`, color: '#b45309', bg: '#fffbeb', bd: '#fde68a', names: excused.map((s) => s.fullName) });
        if (late.length > 0) sections.push({ title: `Đi học muộn (${late.length} em)`, color: '#9a3412', bg: '#fff7ed', bd: '#fed7aa', names: late.map((s) => s.fullName) });
        if (noHw.length > 0) sections.push({ title: `Thiếu BTVN (${noHw.length} em)`, color: '#6b21a8', bg: '#faf5ff', bd: '#e9d5ff', names: noHw.map((s) => s.fullName) });
        openPngExportPreviewModal({
          title: `Ảnh Phiếu điểm danh — Nhóm ${sess.groupCode} (Buổi ${sess.sessionNumber})`,
          filename: `DiemDanh_${removeDiacritics(sess.groupCode)}_B${sess.sessionNumber}.png`,
          zaloGroupUrl: zaloGrpUrl,
          onCopied: () => global.Store.markSessionGroupNotified(sess.id),
          draw: (canvas, th) => {
            const W = 820;
            const ctxTmp = canvas.getContext('2d');
            ctxTmp.font = '700 14px "Be Vietnam Pro", system-ui, sans-serif';
            const topicLines = lessonTopic ? wrapCanvasText(ctxTmp, `Nội dung bài học: ${lessonTopic}`, W - 108, 2) : [];
            let estH = 256 + (topicLines.length ? (24 + topicLines.length * 22 + 14) : 0);
            if (sections.length === 0) estH += 88;
            else sections.forEach((sec) => { estH += 56 + Math.ceil(sec.names.length / 2) * 32 + 18; });
            estH += 56;
            const H = Math.max(430, estH);
            const ctx = initHiDpiCanvas(canvas, W, H);
            drawPosterHeader(ctx, W, th, {
              badge: 'THÔNG BÁO ĐIỂM DANH',
              title: `NHÓM ${String(sess.groupCode).toUpperCase()} — BUỔI ${sess.sessionNumber}${sess.isMakeup ? ' (DẠY BÙ)' : ''}`,
              subtitle: `Ngày ${currentDateStr}  ·  Khung giờ ${slotText}  ·  Năm học ${global.Store.data.termName}`,
              height: 132
            });

            let y = 152;
            const stats = [
              { label: 'Có mặt', val: `${presentCnt}/${students.length}`, bg: '#ecfdf5', fg: '#047857', bd: '#a7f3d0' },
              { label: 'Vắng không phép', val: String(absentNo.length), bg: absentNo.length ? '#fff1f2' : '#f8fafc', fg: absentNo.length ? '#be123c' : '#64748b', bd: absentNo.length ? '#fecdd3' : '#e2e8f0' },
              { label: 'Nghỉ có phép', val: String(excused.length), bg: excused.length ? '#fffbeb' : '#f8fafc', fg: excused.length ? '#b45309' : '#64748b', bd: excused.length ? '#fde68a' : '#e2e8f0' },
              { label: 'Muộn / BTVN', val: `${late.length} / ${noHw.length}`, bg: (late.length || noHw.length) ? '#fff7ed' : '#f8fafc', fg: (late.length || noHw.length) ? '#9a3412' : '#64748b', bd: (late.length || noHw.length) ? '#fed7aa' : '#e2e8f0' }
            ];
            const boxW = (W - 72 - 36) / 4;
            stats.forEach((st, i) => {
              const bx = 36 + i * (boxW + 12);
              drawRoundedBox(ctx, bx, y, boxW, 70, 12, st.bg, st.bd, 1.5, true);
              ctx.fillStyle = '#64748b';
              ctx.font = '700 12px "Be Vietnam Pro", system-ui, sans-serif';
              ctx.fillText(st.label, bx + 14, y + 24);
              ctx.fillStyle = st.fg;
              ctx.font = '700 24px "Be Vietnam Pro", system-ui, sans-serif';
              ctx.fillText(st.val, bx + 14, y + 54);
            });
            y += 88;

            if (topicLines.length) {
              const thH = 22 + topicLines.length * 22;
              drawRoundedBox(ctx, 36, y, W - 72, thH, 12, th.softBg, th.softBd, 1.5);
              ctx.fillStyle = th.accentDark;
              ctx.font = '700 14px "Be Vietnam Pro", system-ui, sans-serif';
              topicLines.forEach((ln, idx) => ctx.fillText(ln, 52, y + 24 + idx * 22));
              y += thH + 16;
            }

            if (sections.length === 0) {
              drawRoundedBox(ctx, 36, y, W - 72, 68, 14, '#ecfdf5', '#a7f3d0', 1.5, true);
              ctx.fillStyle = '#047857';
              ctx.font = '700 18px "Be Vietnam Pro", system-ui, sans-serif';
              ctx.fillText('✓ Lớp đi học đầy đủ, đúng giờ và hoàn thành tốt BTVN!', 56, y + 41);
            } else {
              sections.forEach((sec) => {
                const rows = Math.ceil(sec.names.length / 2);
                const sh = 46 + rows * 32 + 12;
                drawRoundedBox(ctx, 36, y, W - 72, sh, 14, sec.bg, sec.bd, 1.5, true);
                ctx.fillStyle = sec.color;
                ctx.font = '700 16px "Be Vietnam Pro", system-ui, sans-serif';
                ctx.fillText(sec.title, 54, y + 30);
                ctx.fillStyle = '#1e293b';
                ctx.font = '600 15px "Be Vietnam Pro", system-ui, sans-serif';
                const half = Math.ceil(sec.names.length / 2);
                sec.names.forEach((nm, idx) => {
                  const col = idx < half ? 0 : 1;
                  const r = idx < half ? idx : idx - half;
                  const nx = col === 0 ? 56 : (W / 2 + 14);
                  const ny = y + 60 + r * 32;
                  ctx.fillText(`${idx + 1}. ${nm}`, nx, ny);
                });
                y += sh + 16;
              });
            }
            drawPosterFooter(ctx, W, H, th, `${getBrandName()} — Kính gửi Quý phụ huynh & các em học sinh!`);
          }
        });
      });
      overlay.querySelector('#np-copy-zalo')?.addEventListener('click', () => {
        const val = overlay.querySelector('#np-text').value;
        copyText(val).then(() => {
          global.Store.markSessionGroupNotified(sess.id);
          showToast(`Đã copy tin nhắn & mở nhóm Zalo ${sess.groupCode}!`);
          window.open(zaloGrpUrl, '_blank', 'noopener');
        });
      });
      overlay.querySelector('#np-copy')?.addEventListener('click', () => {
        const val = overlay.querySelector('#np-text').value;
        copyText(val).then(() => {
          global.Store.markSessionGroupNotified(sess.id);
          showToast('Đã copy tin nhắn thông báo! Dán gửi ngay vào nhóm Zalo.');
          closeOv();
        });
      });
    }

    function sendParentZaloForStudent(sid, root) {
      const st = students.find((x) => x.id === sid);
      if (!st) return;
      const a = att[sid];
      const fl = flags[sid] || {};
      const sn = global.Store.getMessageSnippets();
      const notes = [];
      if (a === 'absent') notes.push(sn.stAbsent);
      else if (a === 'excused') notes.push(sn.stExcused);
      else {
        if (fl.late) notes.push(sn.stLate);
        if (fl.noHw) notes.push(sn.stNoHw);
      }
      const topicExtra = lessonTopic ? `\n${sn.lessonPrefix} ${lessonTopic}.` : '';
      const linkExtra = materialLink ? `\n${sn.materialPrefix} ${materialLink}` : '';
      const msg = global.Store.renderMessageTemplate('absent', {
        HoTen: st.fullName,
        Nhom: sess.groupCode,
        Ngay: currentDateStr,
        KhungGio: slotText,
        BuoiSo: sess.sessionNumber,
        TrangThai: notes.join(' và '),
        ChiTietBai: `${topicExtra}${linkExtra}`
      });
      openZaloRecipientPicker(st, msg, `Gửi Zalo phụ huynh — ${st.fullName}`, () => {
        notified[sid] = true;
        global.Store.updateAttendance(sess.id, att, notified, flags);
        renderAbsentPanel(root);
      });
    }

    function openQuickReattendOverlay(sid, root) {
      const st = students.find((x) => x.id === sid);
      if (!st) return;
      const ov = document.createElement('div');
      ov.className = 'modal-backdrop';
      ov.dataset.topOverlay = 'true';
      ov.style.zIndex = '84';
      const closeOv = () => ov.remove();
      const cur = att[sid];
      const fl = flags[sid] || {};
      ov.innerHTML = `
        <div class="modal-box modal-sm" role="dialog" aria-modal="true">
          <div class="modal-header">
            <h3>Điểm danh lại — ${esc(st.fullName)}</h3>
            <button type="button" id="qra-x" class="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">✕</button>
          </div>
          <div class="modal-body space-y-3">
            <div class="text-xs text-slate-500">Chọn nhanh trạng thái mới cho em <b>${esc(st.fullName)}</b>:</div>
            <div class="grid grid-cols-3 gap-2">
              <button type="button" data-qra-v="present" class="py-2.5 px-2 rounded-xl text-xs font-bold border transition ${cur === 'present' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-400'}">Có mặt</button>
              <button type="button" data-qra-v="absent" class="py-2.5 px-2 rounded-xl text-xs font-bold border transition ${cur === 'absent' ? 'bg-rose-600 text-white border-rose-600' : 'bg-white text-slate-700 border-slate-200 hover:border-rose-400'}">Vắng KP</button>
              <button type="button" data-qra-v="excused" class="py-2.5 px-2 rounded-xl text-xs font-bold border transition ${cur === 'excused' ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-slate-700 border-slate-200 hover:border-amber-400'}">Có phép</button>
            </div>
            <div class="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100">
              <button type="button" data-qra-flag="late" class="py-2.5 px-2 rounded-xl text-xs font-bold border transition ${fl.late ? 'bg-amber-100 text-amber-800 border-amber-300' : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-amber-300'}">${fl.late ? '✓ Đang: Đi muộn' : 'Đi muộn (Có mặt)'}</button>
              <button type="button" data-qra-flag="noHw" class="py-2.5 px-2 rounded-xl text-xs font-bold border transition ${fl.noHw ? 'bg-purple-100 text-purple-800 border-purple-300' : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-purple-300'}">${fl.noHw ? '✓ Đang: Thiếu BTVN' : 'Thiếu BTVN'}</button>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" id="qra-close" class="btn-secondary w-full">Đóng</button>
          </div>
        </div>
      `;
      document.body.appendChild(ov);
      const syncAll = () => {
        const row = root.querySelector(`#att-list .att-row[data-sid="${sid}"]`);
        if (row) {
          const v = att[sid];
          const f = flags[sid] || {};
          row.querySelectorAll('.ab').forEach((b) => {
            const bv = b.dataset.v;
            b.className = 'ab px-3 py-1.5 rounded-lg text-xs font-bold border ' + (
              bv === v ? (bv === 'present' ? 'bg-emerald-600 text-white border-emerald-600' : bv === 'absent' ? 'bg-rose-600 text-white border-rose-600' : 'bg-amber-500 text-white border-amber-500') : 'bg-white text-slate-600 border-slate-200'
            );
          });
          row.querySelectorAll('.fb').forEach((fb) => {
            const fk = fb.dataset.flag;
            const on = !!f[fk];
            fb.className = 'fb px-2.5 py-1.5 rounded-lg text-[11px] font-bold border ' + (
              on ? (fk === 'late' ? 'bg-amber-100 text-amber-800 border-amber-300' : 'bg-purple-100 text-purple-800 border-purple-300') : 'bg-white text-slate-500 border-slate-200'
            );
          });
        }
        renderAbsentPanel(root);
      };
      ov.querySelector('#qra-x')?.addEventListener('click', closeOv);
      ov.querySelector('#qra-close')?.addEventListener('click', closeOv);
      ov.querySelectorAll('[data-qra-v]').forEach((b) => b.addEventListener('click', () => {
        const v = b.dataset.qraV;
        att[sid] = v;
        if (v !== 'present' && flags[sid]) {
          flags[sid].late = false;
          flags[sid].noHw = false;
        }
        syncAll();
        closeOv();
      }));
      ov.querySelectorAll('[data-qra-flag]').forEach((b) => b.addEventListener('click', () => {
        const fk = b.dataset.qraFlag;
        if (!flags[sid]) flags[sid] = {};
        flags[sid][fk] = !flags[sid][fk];
        if (flags[sid][fk] && att[sid] !== 'present') att[sid] = 'present';
        syncAll();
        closeOv();
      }));
    }

    let statFilter = 'all';

    function renderAbsentPanel(root) {
      const stickyBar = root.querySelector('#att-sticky-bar');
      if (stickyBar) {
        let cntPresent = 0, cntAbsent = 0, cntExcused = 0, cntLate = 0, cntNoHw = 0;
        students.forEach((st) => {
          const a = att[st.id];
          const fl = flags[st.id] || {};
          if (a === 'absent') cntAbsent++;
          else if (a === 'excused') cntExcused++;
          else {
            cntPresent++;
            if (fl.late) cntLate++;
            if (fl.noHw) cntNoHw++;
          }
        });
        const pillRing = (k, ringCls) => (statFilter === k ? ` ring-2 ring-offset-1 ${ringCls} shadow-xs` : '');
        stickyBar.innerHTML = `
          <button type="button" data-att-stat="present" class="h-7 px-1.5 rounded-full bg-emerald-100 text-emerald-800 font-bold inline-flex items-center justify-center w-full whitespace-nowrap transition${pillRing('present', 'ring-emerald-500')}">Mặt: ${cntPresent}/${students.length}</button>
          <button type="button" data-att-stat="absent" class="h-7 px-1.5 rounded-full ${cntAbsent > 0 ? 'bg-rose-100 text-rose-700 font-bold' : 'bg-slate-100 text-slate-500 font-semibold'} inline-flex items-center justify-center w-full whitespace-nowrap transition${pillRing('absent', 'ring-rose-500')}">Vắng: ${cntAbsent}</button>
          <button type="button" data-att-stat="excused" class="h-7 px-1.5 rounded-full ${cntExcused > 0 ? 'bg-amber-100 text-amber-800 font-bold' : 'bg-slate-100 text-slate-500 font-semibold'} inline-flex items-center justify-center w-full whitespace-nowrap transition${pillRing('excused', 'ring-amber-500')}">Phép: ${cntExcused}</button>
          <button type="button" data-att-stat="late" class="h-7 px-1.5 rounded-full ${cntLate > 0 ? 'bg-amber-50 text-amber-700 border border-amber-200 font-bold' : 'bg-slate-100 text-slate-500 font-semibold'} inline-flex items-center justify-center w-full whitespace-nowrap transition${pillRing('late', 'ring-amber-500')}">Muộn: ${cntLate}</button>
          ${cntNoHw > 0 ? `<button type="button" data-att-stat="noHw" class="col-span-4 h-6 px-2.5 rounded-full bg-purple-100 text-purple-800 font-bold inline-flex items-center justify-center w-full whitespace-nowrap transition${pillRing('noHw', 'ring-purple-500')}">Thiếu BTVN: ${cntNoHw}</button>` : ''}
        `;
      }
      const box = root.querySelector('#absent-zalo-panel');
      if (!box) return;
      const notifyList = students.filter((st) => {
        const a = att[st.id];
        const fl = flags[st.id] || {};
        return a === 'absent' || a === 'excused' || fl.late || fl.noHw;
      });
      if (notifyList.length === 0) {
        box.className = 'p-3 rounded-2xl bg-emerald-50/85 border border-emerald-200';
        box.innerHTML = `
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div class="text-xs text-emerald-700 font-semibold leading-snug">Đủ sĩ số (${students.length}/${students.length} HS) · Tích Vắng/Phép để báo Zalo</div>
            <div class="grid ${global.Store.isAdmin() ? 'grid-cols-2' : 'grid-cols-1'} sm:grid-flow-col sm:auto-cols-fr items-center gap-1.5 w-full sm:w-auto shrink-0">
              ${global.Store.isAdmin() ? `<button type="button" id="btn-edit-att-tpl" class="px-3 py-1.5 rounded-full bg-white border border-indigo-200 theme-accent-text hover:bg-indigo-50 text-[11px] font-bold text-center w-full">⚙ Sửa mẫu tin</button>` : ''}
              <button type="button" id="btn-export-abs-msg" class="px-3 py-1.5 rounded-full bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-50 text-[11px] font-bold text-center w-full">Xuất tin nhắn lớp</button>
            </div>
          </div>
        `;
        box.querySelector('#btn-export-abs-msg')?.addEventListener('click', openNoticePreviewModal);
        box.querySelector('#btn-edit-att-tpl')?.addEventListener('click', () => openMessageTemplatesModal('session_notice'));
        return;
      }
      box.className = 'p-3 rounded-2xl bg-rose-50/85 border border-rose-200';
      box.innerHTML = `
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2.5">
          <div class="text-xs font-bold text-rose-800">HS vắng / cần lưu ý (${notifyList.length} HS):</div>
          <div class="grid ${global.Store.isAdmin() ? 'grid-cols-3' : 'grid-cols-2'} sm:grid-flow-col sm:auto-cols-fr items-center gap-1.5 w-full sm:w-auto">
            ${!isMobileDevice() ? `<button type="button" id="btn-pc-send-abs-all" class="hidden px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold text-center w-full">⚡ Gửi tất cả qua Zalo PC</button>` : ''}
            ${global.Store.isAdmin() ? `<button type="button" id="btn-edit-att-tpl" class="px-2.5 py-1.5 rounded-full bg-white border border-indigo-200 theme-accent-text hover:bg-indigo-50 text-[11px] font-bold text-center w-full whitespace-nowrap">⚙ Mẫu tin</button>` : ''}
            <button type="button" id="btn-export-abs-msg" class="px-2.5 py-1.5 rounded-full theme-accent-btn text-[11px] font-bold text-center w-full whitespace-nowrap">Xuất tin lớp</button>
            <button type="button" id="btn-copy-abs-list" class="px-2 py-1.5 rounded-lg bg-white border border-rose-200 text-rose-700 text-[11px] font-bold text-center w-full truncate">Copy nhanh</button>
          </div>
        </div>
        <div class="p-2 list-zone space-y-2">
          ${notifyList.map((st) => {
            const a = att[st.id];
            const fl = flags[st.id] || {};
            const tags = [];
            if (a === 'absent') tags.push('Vắng KP');
            if (a === 'excused') tags.push('Có phép');
            if (fl.makeupGroup) tags.push(`Học bù tại ${fl.makeupGroup}`);
            if (fl.late) tags.push('Đi muộn');
            if (fl.noHw) tags.push('Thiếu BTVN');
            const sent = !!notified[st.id];
            const contacts = global.Store.getStudentZaloContacts(st);
            const contactHint = contacts.length > 0 ? contacts.map((c) => c.roleLabel).join(', ') : 'Chưa có SĐT';
            const headCls = a === 'absent'
              ? 'is-absent'
              : (fl.late || fl.noHw)
                ? 'is-warn'
                : a === 'excused'
                  ? 'is-excused'
                  : fl.makeupGroup
                    ? 'is-makeup'
                    : 'is-other';
            return `
              <div class="list-card overflow-hidden">
                <div class="att-alert-head ${headCls} px-3 py-2 flex items-center justify-between gap-2 text-white">
                  <button type="button" data-att-jump="${esc(st.id)}" title="Bấm để cuộn tới dòng học sinh này và điểm danh lại" class="font-bold text-sm text-white hover:underline text-left cursor-pointer truncate">${esc(st.fullName)}</button>
                  <span class="px-2 py-0.5 rounded bg-white/20 text-white text-[10px] font-bold shrink-0">${esc(tags.join(' · '))}</span>
                </div>
                <div class="p-2.5 bg-white flex items-center justify-between gap-2">
                  <div class="text-[11px] ${contacts.length > 0 ? 'text-slate-600' : 'text-amber-700 font-semibold'} truncate">Zalo: ${esc(contactHint)}</div>
                  <button type="button" data-send-zalo="${esc(st.id)}"
                    class="w-[98px] h-8 rounded-lg text-xs font-bold inline-flex items-center justify-center shrink-0 ${sent ? 'bg-emerald-100 text-emerald-800' : 'theme-accent-btn'}">
                    ${sent ? '✓ Đã báo PH' : 'Gửi Zalo PH'}
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;

      box.querySelector('#btn-export-abs-msg')?.addEventListener('click', openNoticePreviewModal);
      box.querySelector('#btn-edit-att-tpl')?.addEventListener('click', () => openMessageTemplatesModal('absent'));
      box.querySelector('#btn-copy-abs-list')?.addEventListener('click', () => {
        copyText(buildSessionNoticeMessage()).then(() => {
          global.Store.markSessionGroupNotified(sess.id);
          showToast('Đã copy tin nhắn thông báo HS vắng!');
        });
      });
      box.querySelectorAll('[data-send-zalo]').forEach((zBtn) => {
        zBtn.addEventListener('click', () => sendParentZaloForStudent(zBtn.dataset.sendZalo, root));
      });
      box.querySelectorAll('[data-att-jump]').forEach((jBtn) => {
        jBtn.addEventListener('click', () => openQuickReattendOverlay(jBtn.dataset.attJump, root));
      });
      if (!isMobileDevice()) {
        zaloBridge.ping().then((stBr) => {
          const pcAllBtn = box.querySelector('#btn-pc-send-abs-all');
          if (!pcAllBtn || !stBr.connected) return;
          pcAllBtn.classList.remove('hidden');
          pcAllBtn.addEventListener('click', () => {
            const items = notifyList
              .filter((st) => !notified[st.id])
              .map((st) => {
                const contacts = global.Store.getStudentZaloContacts(st);
                const c = contacts[0];
                if (!c || !normalizeZaloPhone(c.phone)) return null;
                const a = att[st.id];
                const fl = flags[st.id] || {};
                const sn = global.Store.getMessageSnippets();
                const notes = [];
                if (a === 'absent') notes.push(sn.stAbsent);
                else if (a === 'excused') notes.push(sn.stExcused);
                else {
                  if (fl.late) notes.push(sn.stLate);
                  if (fl.noHw) notes.push(sn.stNoHw);
                }
                const topicExtra = lessonTopic ? `\n${sn.lessonPrefix} ${lessonTopic}.` : '';
                const linkExtra = materialLink ? `\n${sn.materialPrefix} ${materialLink}` : '';
                const msg = global.Store.renderMessageTemplate('absent', {
                  HoTen: st.fullName,
                  Nhom: sess.groupCode,
                  Ngay: currentDateStr,
                  KhungGio: slotText,
                  BuoiSo: sess.sessionNumber,
                  TrangThai: notes.join(' và '),
                  ChiTietBai: `${topicExtra}${linkExtra}`
                });
                return { sid: st.id, name: st.fullName, phone: normalizeZaloPhone(c.phone), message: msg };
              })
              .filter(Boolean);
            if (items.length === 0) return showToast('Không có học sinh nào còn lại có SĐT Zalo để gửi.', 'warning');
            confirmModal({
              title: `Gửi báo vắng qua Zalo PC (${items.length} HS)?`,
              message: `ZaloBridge sẽ lần lượt mở thẳng zalo://conversation?phone= và dán thông báo cho ${items.length} phụ huynh.\n(Nếu đang bật Chế độ An toàn trên ZaloBridge, máy sẽ dán sẵn để bạn kiểm tra rồi bấm Enter).`,
              confirmText: 'Bắt đầu gửi',
              onConfirm: async () => {
                const res = await zaloBridge.send(items, !stBr.safeMode);
                if (res && res.ok) {
                  items.forEach((it) => { notified[it.sid] = true; });
                  global.Store.updateAttendance(sess.id, att, notified, flags);
                  renderAbsentPanel(root);
                  showToast(`Đã chuyển ${items.length} tin báo vắng sang ZaloBridge!`);
                } else {
                  showToast((res && res.message) || 'Không gửi được qua ZaloBridge.', 'error');
                }
              }
            });
          });
        });
      }
    }

    const prevTopicSess = (global.Store.data.sessions || [])
      .filter((s) => s.groupCode === sess.groupCode && s.id !== sess.id && (Number(s.sessionNumber) || 0) < (Number(sess.sessionNumber) || 99999))
      .sort((a, b) => (Number(b.sessionNumber) || 0) - (Number(a.sessionNumber) || 0))
      .find((s) => String(s.lessonTopic || '').trim() || String(s.materialLink || '').trim() || String(s.nextLessonNote || '').trim()) || null;

    openModal({
      title: `Điểm danh ${sess.groupCode} · Buổi ${sess.sessionNumber}`,
      size: 'lg',
      bodyHtml: `
        <div class="space-y-3">
          ${restoredDraft ? `
            <div id="att-draft-banner" class="px-3 py-2 rounded-2xl bg-sky-50 border border-sky-200 text-xs text-sky-900 flex items-center justify-between gap-2">
              <span class="font-semibold">↺ Đã khôi phục bản nháp chưa lưu</span>
              <button type="button" id="att-discard-draft" class="px-2.5 py-0.5 rounded-full bg-white border border-sky-300 text-sky-700 text-[11px] font-bold shrink-0 whitespace-nowrap">Bỏ nháp</button>
            </div>
          ` : ''}
          <!-- Giờ, ngày, nội dung bài dạy & link tài liệu — mặc định thu gọn, chạm để mở chi tiết -->
          <details id="att-info-details" class="ios-inset-list ios27-row-details text-xs">
            <summary class="flex items-center justify-between gap-2 px-3.5 py-2.5 cursor-pointer select-none">
              <div class="min-w-0 flex-1">
                <div class="font-bold text-slate-900 leading-snug">Thông tin Buổi ${sess.sessionNumber} &amp; Bài dạy</div>
                <div id="att-info-summary" class="text-[11px] text-slate-500 truncate mt-0.5">${esc(slotText)} · ${esc(currentDateStr)}${lessonTopic ? ` · ${esc(lessonTopic)}` : ''}</div>
              </div>
              <span class="inline-flex items-center gap-1.5 text-[11px] font-bold theme-accent-text shrink-0">
                <span id="att-info-badge" class="${(lessonTopic || nextLessonNote) ? '' : 'hidden '}px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold whitespace-nowrap">Đã ghi bài</span>
                <span>Chi tiết</span>
                <span class="ios-chevron">›</span>
              </span>
            </summary>
            <div class="px-3 pb-3 pt-2 border-t border-slate-100 space-y-2.5">
              <div class="flex items-center justify-between gap-2">
                <span class="text-[11px] font-semibold text-slate-500">Khung giờ &amp; ngày học</span>
                <button type="button" id="att-edit-slots" class="px-2.5 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-200/80 text-[11px] font-bold hover:bg-teal-100 shrink-0">+ Khung giờ</button>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select id="att-slot-sel" class="w-full min-w-0 h-9 px-3 rounded-full border border-slate-200 bg-slate-50/70 text-xs font-bold text-slate-800">
                  ${allSlots.map((sl) => `<option value="${esc(sl)}" ${sl === slotText ? 'selected' : ''}>${esc(sl)}</option>`).join('')}
                </select>
                <input id="att-date-inp" type="date" value="${esc(vnToIso(currentDateStr))}" class="w-full min-w-0 max-w-full h-9 px-3 rounded-full border border-slate-200 bg-slate-50/70 text-xs font-bold text-slate-800" />
              </div>
              ${prevTopicSess ? `
                <div class="px-3 py-2 rounded-2xl bg-teal-50/70 border border-teal-200/80 text-[11px] text-teal-950 space-y-0.5">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <span>📝 <b>Buổi trước (B${prevTopicSess.sessionNumber} · ${esc(prevTopicSess.dateStr)}):</b> ${esc(prevTopicSess.lessonTopic || 'Có tài liệu đính kèm')}</span>
                    ${prevTopicSess.materialLink ? `<a href="${esc(prevTopicSess.materialLink)}" target="_blank" rel="noopener" class="font-bold theme-accent-text hover:underline shrink-0">Mở tài liệu ↗</a>` : ''}
                  </div>
                  ${prevTopicSess.nextLessonNote ? `<div class="text-teal-800 font-semibold">📌 Ghi chú cho buổi này / BTVN: ${esc(prevTopicSess.nextLessonNote)}</div>` : ''}
                </div>
              ` : ''}
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input id="att-topic" value="${esc(lessonTopic)}" placeholder="Nội dung bài dạy (VD: Cực trị hàm bậc 3)..." class="h-9 px-3 rounded-full border border-slate-200 bg-white text-xs" />
                <input id="att-link" value="${esc(materialLink)}" placeholder="Link tài liệu / đề bài (Google Drive, PDF)..." class="h-9 px-3 rounded-full border border-slate-200 bg-white text-xs" />
              </div>
              <input id="att-next-note" value="${esc(nextLessonNote)}" placeholder="📌 Bài buổi sau / BTVN cần kiểm tra..." class="w-full h-9 px-3 rounded-full border border-teal-200 bg-teal-50/40 text-xs text-slate-800" />
            </div>
          </details>

          <div id="absent-zalo-panel" class="p-3 rounded-2xl bg-rose-50/85 border border-rose-200"></div>
          <div class="sticky -top-4 sm:-top-5 z-20 -mx-4 sm:-mx-5 px-4 sm:px-5 pt-2.5 pb-2.5 bg-white/88 backdrop-blur-md border-y border-slate-200/80 space-y-2">
            <div id="att-sticky-bar" class="grid grid-cols-4 gap-1.5 text-[11px] tabular-nums"></div>
            <div class="flex items-center gap-1.5">
              <input id="att-search" placeholder="Tìm tên học sinh..." class="h-9 flex-1 min-w-0 px-3.5 rounded-full border border-slate-200 bg-slate-50/80 focus:bg-white text-xs outline-none" />
              <button type="button" id="att-filter-issue" class="h-9 px-3 rounded-full border border-slate-200 bg-white hover:bg-rose-50 text-slate-700 text-[11px] font-bold whitespace-nowrap shrink-0 inline-flex items-center justify-center transition">Vắng / Muộn</button>
              <button type="button" id="att-toggle-compact" class="h-9 px-3 rounded-full border border-teal-200 bg-teal-50 text-teal-800 text-[11px] font-bold whitespace-nowrap shrink-0 inline-flex items-center justify-center transition" title="Chuyển chế độ gọn 1 chạm hoặc hiện đầy đủ nút phụ">Đầy đủ</button>
            </div>
          </div>
          <div id="att-list" class="ios-inset-list divide-y divide-slate-100">
            ${(() => {
              const initCompact = localStorage.getItem('ql_att_compact_v1') !== '0';
              const avPal = ['#0d9488', '#0284c7', '#6366f1', '#ec4899', '#d97706', '#059669', '#8b5cf6'];
              const getInit = (full) => {
                const parts = String(full || '').trim().split(/\s+/).filter(Boolean);
                if (parts.length === 0) return '?';
                if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
                return (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase();
              };
              const renderFlagPills = (fl) => {
                const p = [];
                if (fl && fl.late) p.push('<span class="px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">Muộn</span>');
                if (fl && fl.noHw) p.push('<span class="px-1.5 py-0.2 rounded-full bg-purple-100 text-purple-800 text-[10px] font-bold">BTVN</span>');
                if (fl && fl.makeupGroup) p.push(`<span class="px-1.5 py-0.2 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-bold">Bù ${esc(fl.makeupGroup)}</span>`);
                return p.join(' ');
              };
              return students.map((st, i) => {
                const cur = att[st.id];
                const fl = flags[st.id] || {};
                const canRev = global.Store.canViewRevenue();
                const sum = canRev ? global.Store.getStudentTuitionSummary(st) : null;
                const oweAmt = sum ? Math.max(0, Number(sum.totalRemainingPeriodFee || 0), Number(sum.remaining || 0)) : 0;
                const metaParts = [`<span class="text-slate-400 tabular-nums">#${i + 1}</span>`];
                if (st.schoolClass) metaParts.push(`<span class="font-semibold text-teal-800/80">${esc(st.schoolClass)}</span>`);
                if (st.note) metaParts.push(`<span class="text-amber-700 truncate">📝 ${esc(st.note)}</span>`);
                const hasFl = !!(fl.late || fl.noHw || fl.makeupGroup);
                return `
                  <div class="att-row px-3.5 py-2.5 space-y-2 transition-colors" data-sid="${esc(st.id)}" data-name="${esc(st.fullName.toLowerCase())}">
                    <div class="flex items-center justify-between gap-2">
                      <div class="flex items-center gap-2.5 min-w-0">
                        <span class="gsp-avatar !w-8 !h-8 !text-[11px]" style="--av-c:${avPal[i % avPal.length]}">${esc(getInit(st.fullName))}</span>
                        <div class="min-w-0">
                          <div class="flex items-center gap-1.5 min-w-0">
                            <span class="font-bold text-[15px] leading-snug text-slate-900 truncate">${esc(st.fullName)}</span>
                            ${renderPriorityBadge(st.priorityTag)}
                          </div>
                          <div class="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 truncate">
                            ${metaParts.join(' · ')}
                            <span class="att-flag-pills inline-flex items-center gap-1">${renderFlagPills(fl)}</span>
                          </div>
                        </div>
                      </div>
                      ${canRev && oweAmt > 0 ? `<span class="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10px] font-bold shrink-0" title="Còn thiếu ${global.Store.formatMoney(oweAmt)}">Thiếu HP</span>` : ''}
                    </div>
                    <div class="space-y-1.5">
                      <div class="flex items-center gap-1.5">
                        <div class="flex-1 grid grid-cols-3 gap-1 p-1 rounded-full bg-slate-100/90">
                          <button type="button" data-v="present" class="ab h-8 px-2 rounded-full text-xs font-bold inline-flex items-center justify-center w-full truncate transition ${cur === 'present' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'}">Có mặt</button>
                          <button type="button" data-v="absent" class="ab h-8 px-2 rounded-full text-xs font-bold inline-flex items-center justify-center w-full truncate transition ${cur === 'absent' ? 'bg-rose-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'}">Vắng</button>
                          <button type="button" data-v="excused" class="ab h-8 px-2 rounded-full text-xs font-bold inline-flex items-center justify-center w-full truncate transition ${cur === 'excused' ? 'bg-amber-500 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'}">Có phép</button>
                        </div>
                        <button type="button" class="att-more-btn w-9 h-9 rounded-full border shrink-0 inline-flex items-center justify-center text-xs font-bold transition ${hasFl ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'}" title="Đi muộn / Thiếu BTVN / Bù nhóm">⋯</button>
                      </div>
                      <div class="att-extra-row grid grid-cols-3 gap-1.5 ${initCompact ? 'hidden' : ''}">
                        <button type="button" data-flag="late" class="fb h-8 px-2 rounded-full text-[11px] font-bold border inline-flex items-center justify-center w-full truncate transition ${fl.late ? 'bg-amber-100 text-amber-800 border-amber-300' : 'bg-white text-slate-600 border-slate-200'}">Đi muộn</button>
                        <button type="button" data-flag="noHw" class="fb h-8 px-2 rounded-full text-[11px] font-bold border inline-flex items-center justify-center w-full truncate transition ${fl.noHw ? 'bg-purple-100 text-purple-800 border-purple-300' : 'bg-white text-slate-600 border-slate-200'}">Thiếu BTVN</button>
                        <select data-makeup-sel class="h-8 px-2 rounded-full text-[11px] font-bold border text-center w-full ${fl.makeupGroup ? 'bg-indigo-100 text-indigo-800 border-indigo-300' : 'bg-white text-slate-600 border-slate-200'}" title="Học bù tại nhóm khác">
                          <option value="">Bù nhóm...</option>
                          ${(global.Store.data.groups || []).filter((g) => g.code !== sess.groupCode).map((g) => `<option value="${esc(g.code)}" ${fl.makeupGroup === g.code ? 'selected' : ''}>Bù ${esc(g.code)}</option>`).join('')}
                        </select>
                      </div>
                    </div>
                  </div>
                `;
              }).join('');
            })()}
          </div>
        </div>
      `,
      footerHtml: `
        ${global.Store.isAdmin() && !isNewDraft ? `<button type="button" id="att-del" class="mr-auto px-3 py-2 rounded-full bg-rose-50 text-rose-700 text-xs font-bold">Xóa buổi</button>` : ''}
        <button type="button" id="att-cancel" class="btn-secondary !rounded-full">${isNewDraft ? 'Hủy' : 'Đóng'}</button>
        <button type="button" id="att-save" class="btn-primary !rounded-full">Lưu điểm danh</button>
      `,
      onClose: () => {
        if (!isSaved && !keepForSubModal && (global.Store.data.sessions || []).some((x) => x.id === sess.id)) {
          global.Store.deleteSession(sess.id);
          showToast('Đã hủy buổi nháp chưa lưu.', 'info');
        }
      },
      onMount: (root, close) => {
        let onlyIssues = false;
        let compactAtt = localStorage.getItem('ql_att_compact_v1') !== '0';
        const syncCompactBtn = () => {
          const btn = root.querySelector('#att-toggle-compact');
          if (!btn) return;
          btn.textContent = compactAtt ? 'Đầy đủ' : 'Gọn 1 chạm';
          btn.className = compactAtt
            ? 'h-9 px-3 rounded-full border border-teal-200 bg-teal-50 text-teal-800 text-[11px] font-bold whitespace-nowrap shrink-0 inline-flex items-center justify-center transition'
            : 'h-9 px-3 rounded-full theme-accent-btn text-white text-[11px] font-bold whitespace-nowrap shrink-0 inline-flex items-center justify-center transition';
        };
        syncCompactBtn();
        root.querySelector('#att-toggle-compact')?.addEventListener('click', () => {
          compactAtt = !compactAtt;
          try { localStorage.setItem('ql_att_compact_v1', compactAtt ? '1' : '0'); } catch {}
          syncCompactBtn();
          root.querySelectorAll('#att-list .att-extra-row').forEach((el) => el.classList.toggle('hidden', compactAtt));
        });
        const applyAttFilter = () => {
          const t = (root.querySelector('#att-search')?.value || '').trim().toLowerCase();
          const tNorm = removeDiacritics(t).toLowerCase();
          const tokens = tNorm.split(/\s+/).filter(Boolean);
          root.querySelectorAll('.att-row').forEach((r) => {
            const sid = r.dataset.sid;
            const rawName = r.dataset.name || '';
            const normName = removeDiacritics(rawName).toLowerCase();
            const matchName = !t || rawName.includes(t) || (tNorm && normName.includes(tNorm)) || (tokens.length > 0 && tokens.every((tk) => normName.includes(tk)));
            const fl = flags[sid] || {};
            const hasIssue = att[sid] === 'absent' || att[sid] === 'excused' || !!(fl.late || fl.noHw);
            let matchStat = true;
            if (statFilter === 'present') matchStat = att[sid] !== 'absent' && att[sid] !== 'excused';
            else if (statFilter === 'absent') matchStat = att[sid] === 'absent';
            else if (statFilter === 'excused') matchStat = att[sid] === 'excused';
            else if (statFilter === 'late') matchStat = att[sid] !== 'absent' && att[sid] !== 'excused' && !!fl.late;
            else if (statFilter === 'noHw') matchStat = att[sid] !== 'absent' && att[sid] !== 'excused' && !!fl.noHw;
            r.style.display = (matchName && matchStat && (!onlyIssues || hasIssue)) ? '' : 'none';
          });
        };
        renderAbsentPanel(root);
        root.querySelector('#att-sticky-bar')?.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-att-stat]');
          if (!btn) return;
          const k = btn.dataset.attStat;
          statFilter = (statFilter === k) ? 'all' : k;
          if (statFilter !== 'all' && onlyIssues) {
            onlyIssues = false;
            const fBtn = root.querySelector('#att-filter-issue');
            if (fBtn) fBtn.className = 'h-9 px-3 rounded-full border border-slate-200 bg-white hover:bg-rose-50 text-slate-700 text-[11px] font-bold whitespace-nowrap shrink-0 inline-flex items-center justify-center transition';
          }
          renderAbsentPanel(root);
          applyAttFilter();
        });
        root.querySelector('#att-search')?.addEventListener('input', applyAttFilter);
        root.querySelector('#att-filter-issue')?.addEventListener('click', (e) => {
          onlyIssues = !onlyIssues;
          if (onlyIssues && statFilter !== 'all') {
            statFilter = 'all';
            renderAbsentPanel(root);
          }
          e.currentTarget.className = onlyIssues
            ? 'h-9 px-3 rounded-full bg-rose-600 text-white text-[11px] font-bold whitespace-nowrap shrink-0 inline-flex items-center justify-center transition'
            : 'h-9 px-3 rounded-full border border-slate-200 bg-white hover:bg-rose-50 text-slate-700 text-[11px] font-bold whitespace-nowrap shrink-0 inline-flex items-center justify-center transition';
          applyAttFilter();
        });
        const syncInfoSummary = () => {
          const sumEl = root.querySelector('#att-info-summary');
          const badgeEl = root.querySelector('#att-info-badge');
          const sl = root.querySelector('#att-slot-sel')?.value || slotText;
          const dtIso = root.querySelector('#att-date-inp')?.value || '';
          const dtShow = dtIso ? isoToVn(dtIso) : currentDateStr;
          const tp = String(lessonTopic || '').trim();
          const nt = String(nextLessonNote || '').trim();
          if (sumEl) sumEl.textContent = `${sl} · ${dtShow}${tp ? ` · ${tp}` : ''}`;
          if (badgeEl) badgeEl.classList.toggle('hidden', !(tp || nt));
        };
        root.querySelector('#att-discard-draft')?.addEventListener('click', () => {
          clearAttDraft();
          keepForSubModal = true;
          close();
          openAttendanceModal(sess.id, { isNewDraft: !isSaved });
        });
        root.querySelector('#att-slot-sel')?.addEventListener('change', (e) => { slotText = e.target.value; syncInfoSummary(); saveAttDraft(); });
        root.querySelector('#att-date-inp')?.addEventListener('change', (e) => { currentDateStr = isoToVN(e.target.value); syncInfoSummary(); saveAttDraft(); });
        root.querySelector('#att-topic')?.addEventListener('input', (e) => { lessonTopic = e.target.value; syncInfoSummary(); saveAttDraft(); });
        root.querySelector('#att-link')?.addEventListener('input', (e) => { materialLink = e.target.value; saveAttDraft(); });
        root.querySelector('#att-next-note')?.addEventListener('input', (e) => { nextLessonNote = e.target.value; syncInfoSummary(); saveAttDraft(); });
        const syncRowUI = (row, sid) => {
          const val = att[sid];
          const fl = flags[sid] || {};
          row.querySelectorAll('.ab').forEach((b) => {
            const v = b.dataset.v;
            b.className = 'ab h-8 px-2 rounded-full text-xs font-bold inline-flex items-center justify-center w-full truncate transition ' + (
              v === val ? (v === 'present' ? 'bg-emerald-600 text-white shadow-xs' : v === 'absent' ? 'bg-rose-600 text-white shadow-xs' : 'bg-amber-500 text-white shadow-xs') : 'text-slate-600 hover:text-slate-900'
            );
          });
          row.querySelectorAll('.fb').forEach((fb) => {
            const fk = fb.dataset.flag;
            const on = !!fl[fk];
            fb.className = 'fb h-8 px-2 rounded-full text-[11px] font-bold border inline-flex items-center justify-center w-full truncate transition ' + (
              on ? (fk === 'late' ? 'bg-amber-100 text-amber-800 border-amber-300' : 'bg-purple-100 text-purple-800 border-purple-300') : 'bg-white text-slate-600 border-slate-200'
            );
          });
          const mSel = row.querySelector('[data-makeup-sel]');
          if (mSel) {
            mSel.value = fl.makeupGroup || '';
            mSel.className = 'h-8 px-2 rounded-full text-[11px] font-bold border text-center w-full ' + (
              fl.makeupGroup ? 'bg-indigo-100 text-indigo-800 border-indigo-300' : 'bg-white text-slate-600 border-slate-200'
            );
          }
          const fpBox = row.querySelector('.att-flag-pills');
          if (fpBox) {
            const p = [];
            if (fl.late) p.push('<span class="px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">Muộn</span>');
            if (fl.noHw) p.push('<span class="px-1.5 py-0.2 rounded-full bg-purple-100 text-purple-800 text-[10px] font-bold">BTVN</span>');
            if (fl.makeupGroup) p.push(`<span class="px-1.5 py-0.2 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-bold">Bù ${esc(fl.makeupGroup)}</span>`);
            fpBox.innerHTML = p.join(' ');
          }
          const moreBtn = row.querySelector('.att-more-btn');
          if (moreBtn) {
            const hasFl = !!(fl.late || fl.noHw || fl.makeupGroup);
            moreBtn.className = 'att-more-btn w-9 h-9 rounded-full border shrink-0 inline-flex items-center justify-center text-xs font-bold transition ' + (
              hasFl ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
            );
          }
        };
        root.querySelector('#att-list')?.addEventListener('change', (e) => {
          const mSel = e.target.closest('[data-makeup-sel]');
          if (!mSel) return;
          const row = mSel.closest('[data-sid]');
          const sid = row.dataset.sid;
          if (!flags[sid]) flags[sid] = {};
          flags[sid].makeupGroup = mSel.value || '';
          if (mSel.value && att[sid] === 'present') {
            att[sid] = 'excused';
          }
          syncRowUI(row, sid);
          renderAbsentPanel(root);
          saveAttDraft();
        });
        root.querySelector('#att-list')?.addEventListener('click', (e) => {
          const moreBtn = e.target.closest('.att-more-btn');
          if (moreBtn) {
            const row = moreBtn.closest('[data-sid]');
            row?.querySelector('.att-extra-row')?.classList.toggle('hidden');
            return;
          }
          const fBtn = e.target.closest('.fb');
          if (fBtn) {
            const row = fBtn.closest('[data-sid]');
            const sid = row.dataset.sid;
            const fk = fBtn.dataset.flag;
            if (!flags[sid]) flags[sid] = {};
            flags[sid][fk] = !flags[sid][fk];
            // Đang tích Vắng / Có phép mà bấm Đi muộn hoặc Thiếu BTVN => tự chuyển sang Có mặt
            if (flags[sid][fk] && att[sid] !== 'present') {
              att[sid] = 'present';
            }
            syncRowUI(row, sid);
            renderAbsentPanel(root);
            saveAttDraft();
            return;
          }
          const btn = e.target.closest('.ab');
          if (!btn) return;
          const row = btn.closest('[data-sid]');
          const sid = row.dataset.sid;
          const clickedVal = btn.dataset.v;
          // Bấm lại vào nút Vắng / Có phép đang chọn => tự tích bỏ nghỉ (quay về Có mặt)
          if ((clickedVal === 'absent' || clickedVal === 'excused') && att[sid] === clickedVal) {
            att[sid] = 'present';
          } else {
            att[sid] = clickedVal;
          }
          // Chuyển sang Vắng / Có phép => tự tắt cờ Đi muộn & Thiếu BTVN
          if (att[sid] !== 'present' && flags[sid]) {
            flags[sid] = {};
          }
          syncRowUI(row, sid);
          renderAbsentPanel(root);
          saveAttDraft();
        });
        root.querySelector('#att-del')?.addEventListener('click', () => {
          confirmModal({
            title: 'Xóa buổi học?',
            message: `Bạn có chắc muốn xóa buổi ${sess.sessionNumber} (${slotText} · ${currentDateStr}) không?`,
            confirmText: 'Xóa buổi',
            danger: true,
            onConfirm: () => {
              clearAttDraft();
              global.Store.deleteSession(sess.id);
              close();
              showToast('Đã xóa buổi học.', 'info');
            }
          });
        });
        root.querySelector('#att-edit-slots')?.addEventListener('click', () => {
          keepForSubModal = true;
          openManageTimeSlotsModal(() => openAttendanceModal(sess.id, { isNewDraft: !isSaved }));
        });
        root.querySelector('#att-cancel')?.addEventListener('click', close);
        root.querySelector('#att-save')?.addEventListener('click', () => {
          confirmModal({
            title: `Lưu điểm danh Buổi ${sess.sessionNumber}?`,
            message: `Cập nhật thông tin buổi dạy (${slotText} · ${currentDateStr}) và trạng thái điểm danh của nhóm ${sess.groupCode}.`,
            confirmText: 'Lưu điểm danh',
            onConfirm: () => {
              isSaved = true;
              clearAttDraft();
              global.Store.updateSessionInfo(sess.id, slotText, currentDateStr, lessonTopic, materialLink, nextLessonNote);
              global.Store.updateAttendance(sess.id, att, notified, flags);
              const cancelBtn = root.querySelector('#att-cancel');
              if (cancelBtn) cancelBtn.textContent = 'Đóng';
              renderAbsentPanel(root);
              showToast('Đã lưu điểm danh & bài dạy!');
              const panel = root.querySelector('#absent-zalo-panel');
              if (panel && panel.scrollIntoView) {
                panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }
            }
          });
        });
      }
    });
  }

  // ===== CÁC POPUP CÒN LẠI (LỊCH SỬ VẮNG, NHẬP TIỀN, QUẢN LÝ ĐỢT, VIETQR, CẤU HÌNH HS, NHÓM, CHUYỂN, SỬA, ĐIỂM) =====
  function openAbsenceHistoryModal(studentId) {
    const st = global.Store.data.students.find((s) => s.id === studentId);
    if (!st) return;
    const list = global.Store.getStudentAbsences(studentId);
    openModal({
      title: `Buổi vắng & Học bù — ${st.fullName} (${list.length} buổi)`,
      size: 'md',
      bodyHtml: list.length === 0 ? '<p class="text-sm text-emerald-700">Chưa vắng buổi nào.</p>' : `
        <div class="space-y-2">
          ${list.map((a) => `
            <div class="p-2.5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <div class="font-bold text-slate-800">Buổi ${a.sessionNumber} · ${esc(shiftLabel(a.shift))} (${esc(a.dateStr)})</div>
                <div class="text-slate-400">Nhóm ${esc(a.groupCode)}${a.makeupNote ? ` · <span class="text-emerald-700 font-semibold">${esc(a.makeupNote)}</span>` : ''}</div>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <span class="badge ${a.type === 'makeup' ? 'bg-emerald-100 text-emerald-800' : a.type === 'excused' ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-700'}">
                  ${a.type === 'makeup' ? '✓ Đã học bù' : a.type === 'excused' ? 'Có phép' : 'Không phép'}
                </span>
                ${a.type !== 'makeup' ? `<button type="button" data-makeup-sess="${esc(a.sessionId)}" class="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold">Đã học bù</button>` : ''}
              </div>
            </div>
          `).join('')}
        </div>
      `,
      onMount: (root) => {
        root.querySelectorAll('[data-makeup-sess]').forEach((b) => {
          b.addEventListener('click', () => {
            const sessId = b.dataset.makeupSess;
            promptModal({
              title: `Xác nhận học bù — ${st.fullName}`,
              message: 'Học sinh sẽ được đánh dấu đã học bù và không bị trừ buổi học.',
              label: 'Ghi chú học bù (VD: Học bù nhóm 12.2 ngày 20/12)',
              defaultValue: 'Đã học bù',
              confirmText: 'Xác nhận học bù',
              onConfirm: (note) => {
                global.Store.markMakeup(sessId, studentId, note);
                showToast('Đã đánh dấu học bù (không bị trừ buổi học)!');
                openAbsenceHistoryModal(studentId);
              }
            });
          });
        });
      }
    });
  }

  function buildTuitionRemindMessage(st, sum, mode, amt, bank, info, qrUrl, unpaidPeriods) {
    const ckBlock = global.Store.renderBankBlock(bank, info, qrUrl);
    let detailBlock = '';
    let tenDot = '';
    if (mode === 'periods' && Array.isArray(unpaidPeriods) && unpaidPeriods.length > 0) {
      tenDot = unpaidPeriods.map((up) => up.name).join(' + ');
      detailBlock = unpaidPeriods.map((up) => {
        const extraParts = [];
        if (up.materialFeePerStudent > 0) extraParts.push(`Photo ${global.Store.formatMoney(up.materialFeePerStudent)}`);
        if (up.otherFeePerStudent > 0) extraParts.push(`${up.otherFeeNote || 'Phí khác'} ${global.Store.formatMoney(up.otherFeePerStudent)}`);
        const extraTxt = extraParts.length > 0 ? ` (gồm ${extraParts.join(', ')})` : '';
        const statusTxt = up.paidInPeriod > 0 ? 'còn thiếu ' : '';
        return `- ${up.name} (${up.plannedSessions} buổi)${extraTxt}: ${statusTxt}${global.Store.formatMoney(up.remainingInPeriod)}`;
      }).join('\n');
    } else {
      tenDot = 'Theo buổi thực học';
      detailBlock = `- Học phí theo số buổi thực học (${sum.attendedSessions} buổi từ ngày ${sum.startDate || '—'}): ${global.Store.formatMoney(amt)}`;
    }
    return global.Store.renderMessageTemplate('tuition_remind', {
      HoTen: st.fullName,
      Nhom: st.groupCode,
      TenDot: tenDot,
      ChiTietHocPhi: detailBlock,
      SoBuoi: sum.attendedSessions,
      NgayVaoHoc: sum.startDate || '',
      SoTien: global.Store.formatMoney(amt),
      ChiTietDot: detailBlock ? `\n${detailBlock}` : '',
      ThongTinCK: ckBlock
    });
  }

  // ===== 1. NHẮC HỌC PHÍ HÀNG LOẠT TRONG NHÓM =====
  function openBatchRemindModal(groupCode, initialMode = 'periods') {
    const banks = (global.Store.data.bankAccounts || []).filter((b) => b.accountNo);
    const defaultBank = banks[0] || null;
    const allPeriods = global.Store.getGroupPeriods(groupCode);
    const grpStudentsActive = (global.Store.data.students || []).filter((s) => s.groupCode === groupCode && s.status === 'active');
    const progByPid = new Map(global.Store.getGroupPeriodProgress(groupCode).map((pp) => [pp.id, pp]));
    // Chỉ tự tick đợt đang mở thu HP và đã có HS nộp hoặc đã dạy; đợt chưa mở thu mặc định bỏ tick để tránh nhắc nhầm PH
    const activeAutoIds = allPeriods.filter((p) => {
      const cfg = global.Store.getGroupPeriodConfig(groupCode, p);
      if (cfg.billingOpen === false) return false;
      const anyPaid = grpStudentsActive.some((s) => (Number(global.Store.getStudentPayment(s, p.id).amount) || 0) > 0);
      const prog = progByPid.get(p.id);
      return anyPaid || (prog && prog.taughtSessions > 0);
    }).map((p) => p.id);
    const selectedBatchPeriodIds = new Set(activeAutoIds.length > 0 ? activeAutoIds : (allPeriods[0] ? [allPeriods[0].id] : []));
    let remindMode = initialMode; // 'periods' | 'sessions'
    let onlyUnremindedToday = false;
    const todayVN = isoToVN(isoToday(0));
    const uncheckedStudentIds = new Set(); // Mặc định tích chọn tất cả HS đang lọc

    const getOwingList = () => global.Store.data.students
      .filter((s) => s.groupCode === groupCode && s.status === 'active')
      .map((s) => {
        const sum = global.Store.getStudentTuitionSummary(s);
        const rawUnpaid = global.Store.getStudentPeriodBreakdown(s).filter((x) => !x.missedWholePeriod && !x.exempt && x.remainingInPeriod > 0);
        const unpaidPeriods = remindMode === 'periods' ? rawUnpaid.filter((x) => selectedBatchPeriodIds.has(x.id)) : rawUnpaid;
        const unpaidPeriodsTotal = unpaidPeriods.reduce((a, x) => a + x.remainingInPeriod, 0);
        const amt = remindMode === 'periods' ? unpaidPeriodsTotal : Math.max(0, Number(sum.remaining) || 0);
        return { st: s, sum, unpaidPeriods, amt };
      })
      .filter((x) => x.amt > 0);

    openModal({
      title: `Nhắc học phí nhóm ${groupCode}`,
      size: 'lg',
      bodyHtml: `
        <div class="space-y-3">
          <div class="space-y-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <div class="grid grid-cols-2 gap-1.5">
              <button type="button" data-br-mode="periods" class="h-9 px-2 rounded-lg font-bold transition truncate"></button>
              <button type="button" data-br-mode="sessions" class="h-9 px-2 rounded-lg font-bold transition truncate"></button>
            </div>
            ${allPeriods.length > 1 ? `
              <div id="br-period-bar" class="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/80 ${remindMode === 'periods' ? '' : 'hidden'}">
                <span class="text-[10px] font-semibold text-slate-500 mr-0.5">Chọn đợt:</span>
                ${allPeriods.map((p) => `
                  <label class="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white border border-slate-200 hover:border-emerald-300 cursor-pointer text-[11px] font-semibold text-slate-700 transition">
                    <input type="checkbox" data-br-period="${esc(p.id)}" ${selectedBatchPeriodIds.has(p.id) ? 'checked' : ''} class="w-3.5 h-3.5 accent-emerald-600 shrink-0" />
                    <span class="whitespace-nowrap">${esc(global.Store.getGroupPeriodName(groupCode, p))}</span>
                  </label>
                `).join('')}
              </div>
            ` : ''}
            <div class="grid grid-cols-2 sm:grid-flow-col sm:auto-cols-fr gap-1.5">
              <button type="button" id="br-export-qr-all" class="col-span-2 sm:col-span-1 h-9 sm:h-8 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-xs truncate" title="Xuất mỗi HS 1 ảnh phiếu QR riêng để gửi vào nhóm Zalo">📷 Xuất phiếu QR (0)</button>
              <button type="button" id="br-filter-today" class="h-8 px-2 rounded-lg border border-slate-300 bg-white font-bold text-slate-700 hover:bg-slate-100 truncate">Chỉ chưa nhắc hôm nay</button>
              <button type="button" id="br-copy-all" class="h-8 px-2 rounded-lg bg-white border border-slate-300 font-bold text-slate-700 hover:bg-slate-100 truncate">Copy DS chưa đóng</button>
              <button type="button" id="br-reset-today" class="col-span-2 sm:col-span-1 h-8 px-2 rounded-lg bg-white border border-slate-200 font-semibold text-slate-500 hover:text-rose-600 truncate">Xóa dấu hôm nay</button>
              ${!isMobileDevice() ? `<button type="button" id="br-pc-send-all" class="hidden h-8 px-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold truncate">⚡ Gửi Zalo PC</button>` : ''}
            </div>
            <div id="br-sel-bar" class="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/80 text-[11px]">
              <span id="br-sel-count" class="font-bold text-slate-600"></span>
              <div class="flex items-center gap-2">
                <button type="button" id="br-sel-all" class="theme-accent-text font-bold hover:underline">Chọn tất cả</button>
                <span class="text-slate-300">|</span>
                <button type="button" id="br-sel-none" class="text-slate-500 font-semibold hover:underline">Bỏ chọn</button>
              </div>
            </div>
          </div>
          <div id="br-list" class="space-y-2 max-h-[55vh] overflow-y-auto pr-1"></div>
        </div>
      `,
      onMount: (root) => {
        let bridgeReady = null;
        const getVisibleOwing = () => {
          const allOwing = getOwingList();
          return onlyUnremindedToday ? allOwing.filter((x) => x.st.lastRemindedAt !== todayVN) : allOwing;
        };
        const syncSelectedCounters = (owing) => {
          const selItems = owing.filter((x) => !uncheckedStudentIds.has(x.st.id));
          const expBtn = root.querySelector('#br-export-qr-all');
          if (expBtn) {
            expBtn.textContent = `📷 Xuất phiếu QR (${selItems.length} HS)`;
            expBtn.disabled = selItems.length === 0;
            expBtn.classList.toggle('opacity-50', selItems.length === 0);
          }
          const cntEl = root.querySelector('#br-sel-count');
          if (cntEl) cntEl.textContent = `Đang chọn ${selItems.length}/${owing.length} HS để xuất phiếu QR`;
          const selBar = root.querySelector('#br-sel-bar');
          if (selBar) selBar.classList.toggle('hidden', owing.length === 0);
        };
        const renderBatch = () => {
          const allOwing = getOwingList();
          const owing = onlyUnremindedToday ? allOwing.filter((x) => x.st.lastRemindedAt !== todayVN) : allOwing;
          const unremindedCnt = allOwing.filter((x) => x.st.lastRemindedAt !== todayVN).length;
          root.querySelectorAll('[data-br-mode]').forEach((b) => {
            const on = b.dataset.brMode === remindMode;
            const lbl = b.dataset.brMode === 'periods' ? 'Theo từng đợt' : 'Theo buổi thực học';
            b.textContent = (on ? '✓ ' : '') + lbl;
            b.className = on
              ? 'h-9 px-2 rounded-lg font-bold transition theme-accent-btn shadow-xs truncate'
              : 'h-9 px-2 rounded-lg font-bold transition bg-white text-slate-600 border border-slate-200 hover:bg-slate-100 truncate';
          });
          const fBtn = root.querySelector('#br-filter-today');
          if (fBtn) {
            fBtn.textContent = onlyUnremindedToday ? `✓ Chưa nhắc hôm nay (${unremindedCnt})` : `Chưa nhắc hôm nay (${unremindedCnt})`;
            fBtn.className = onlyUnremindedToday
              ? 'h-8 px-2 rounded-lg bg-emerald-600 text-white font-bold truncate'
              : 'h-8 px-2 rounded-lg border border-slate-300 bg-white font-bold text-slate-700 hover:bg-slate-100 truncate';
          }
          const listEl = root.querySelector('#br-list');
          if (owing.length === 0) {
            listEl.innerHTML = `<div class="ios-inset-list p-6 text-sm text-emerald-700 font-semibold text-center">${allOwing.length === 0 ? 'Tuyệt vời! Tất cả học sinh đang học trong nhóm đã đóng đủ học phí.' : 'Đã nhắc hết tất cả học sinh còn thiếu trong hôm nay!'}</div>`;
          } else {
            const avPal = ['#0d9488', '#0284c7', '#6366f1', '#ec4899', '#d97706', '#059669', '#8b5cf6'];
            const getInit = (full) => {
              const pts = String(full || '').trim().split(/\s+/).filter(Boolean);
              if (pts.length === 0) return '?';
              if (pts.length === 1) return pts[0].slice(0, 2).toUpperCase();
              return (pts[pts.length - 2][0] + pts[pts.length - 1][0]).toUpperCase();
            };
            listEl.innerHTML = `<div class="ios-inset-list">` + owing.map(({ st, sum, unpaidPeriods, amt }, i) => {
              const subDesc = remindMode === 'periods'
                ? unpaidPeriods.map((up) => `${up.name} (${up.plannedSessions}b)`).join(' + ')
                : `Thực học ${sum.attendedSessions}b từ ${sum.startDate || '—'}`;
              const isToday = st.lastRemindedAt === todayVN;
              const isChecked = !uncheckedStudentIds.has(st.id);
              return `
                <div class="ios-debt-row space-y-2 text-xs">
                  <div class="flex items-center justify-between gap-2">
                    <label class="inline-flex items-center gap-2.5 min-w-0 cursor-pointer flex-1">
                      <input type="checkbox" data-br-sel="${esc(st.id)}" ${isChecked ? 'checked' : ''} class="w-4 h-4 accent-emerald-600 rounded shrink-0" />
                      <span class="gsp-avatar !w-8 !h-8 !text-[11px]" style="--av-c:${avPal[i % avPal.length]}">${esc(getInit(st.fullName))}</span>
                      <div class="min-w-0">
                        <div class="font-bold text-[15px] text-slate-900 truncate leading-snug">${esc(st.fullName)}</div>
                        <div class="text-[11px] text-slate-500 truncate">${esc(subDesc)}${st.lastRemindedAt && !isToday ? ` · Đã nhắc ${esc(st.lastRemindedAt)}` : ''}</div>
                      </div>
                    </label>
                    ${isToday
                      ? '<span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10.5px] font-bold shrink-0">✓ Đã nhắc</span>'
                      : `<span class="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 text-xs font-bold shrink-0 tabular-nums">${global.Store.formatMoney(amt)}</span>`}
                  </div>
                  <div class="flex items-center justify-end gap-1.5 pl-14">
                    <button type="button" data-br-qr="${esc(st.id)}" class="h-8 px-3 rounded-full border theme-accent-soft-btn font-bold text-[11px] inline-flex items-center justify-center whitespace-nowrap" title="Mở phiếu ảnh ghép nội dung + mã QR">Phiếu QR</button>
                    <button type="button" data-br-send="${esc(st.id)}" class="h-8 px-3.5 rounded-full font-bold inline-flex items-center justify-center shrink-0 whitespace-nowrap ${isToday ? 'bg-emerald-100 text-emerald-800' : 'theme-accent-btn'}">
                      ${isToday ? '✓ Nhắc lại' : 'Gửi Zalo'}
                    </button>
                  </div>
                </div>
              `;
            }).join('') + `</div>`;
          }

          syncSelectedCounters(owing);
          listEl.querySelectorAll('[data-br-sel]').forEach((chk) => {
            chk.addEventListener('change', () => {
              if (chk.checked) uncheckedStudentIds.delete(chk.dataset.brSel);
              else uncheckedStudentIds.add(chk.dataset.brSel);
              syncSelectedCounters(owing);
            });
          });

          listEl.querySelectorAll('[data-br-qr]').forEach((b) => {
            b.addEventListener('click', () => {
              const sid = b.dataset.brQr;
              if (!sid) return;
              openVietQrModal(sid, {
                mode: remindMode,
                periodIds: Array.from(selectedBatchPeriodIds),
              });
            });
          });
          listEl.querySelectorAll('[data-br-send]').forEach((b) => {
            b.addEventListener('click', () => {
              const item = owing.find((x) => x.st.id === b.dataset.brSend);
              if (!item) return;
              const { st, sum, unpaidPeriods, amt } = item;
              const info = buildQrTransferInfo(st, remindMode === 'periods' ? unpaidPeriods : null);
              const qrUrl = defaultBank ? buildVietQrUrl(defaultBank, amt, info) : '';
              const msg = buildTuitionRemindMessage(st, sum, remindMode, amt, defaultBank, info, qrUrl, unpaidPeriods);
              openZaloRecipientPicker(st, msg, `Nhắc học phí Zalo — ${st.fullName}`, () => {
                global.Store.markStudentReminded(st.id);
                openBatchRemindModal(groupCode, remindMode);
              });
            });
          });
        };

        root.querySelectorAll('[data-br-mode]').forEach((b) => {
          b.addEventListener('click', () => {
            remindMode = b.dataset.brMode;
            const pBar = root.querySelector('#br-period-bar');
            if (pBar) pBar.classList.toggle('hidden', remindMode !== 'periods');
            renderBatch();
          });
        });
        root.querySelectorAll('[data-br-period]').forEach((chk) => {
          chk.addEventListener('change', () => {
            const pid = chk.dataset.brPeriod;
            if (!chk.checked && selectedBatchPeriodIds.size <= 1 && selectedBatchPeriodIds.has(pid)) {
              chk.checked = true;
              showToast('Cần chọn ít nhất 1 đợt.', 'info');
              return;
            }
            if (chk.checked) selectedBatchPeriodIds.add(pid);
            else selectedBatchPeriodIds.delete(pid);
            renderBatch();
          });
        });

        root.querySelector('#br-sel-all')?.addEventListener('click', () => {
          uncheckedStudentIds.clear();
          renderBatch();
        });
        root.querySelector('#br-sel-none')?.addEventListener('click', () => {
          getVisibleOwing().forEach((x) => uncheckedStudentIds.add(x.st.id));
          renderBatch();
        });
        root.querySelector('#br-export-qr-all')?.addEventListener('click', () => {
          const selItems = getVisibleOwing().filter((x) => !uncheckedStudentIds.has(x.st.id));
          if (selItems.length === 0) return showToast('Vui lòng tích chọn ít nhất 1 học sinh.', 'warning');
          if (!defaultBank) return showToast('Chưa cài đặt tài khoản ngân hàng (vào Cài đặt để thêm).', 'error');
          openBatchQrExportModal(groupCode, selItems, remindMode, () => openBatchRemindModal(groupCode, remindMode));
        });

        root.querySelector('#br-filter-today')?.addEventListener('click', () => {
          onlyUnremindedToday = !onlyUnremindedToday;
          renderBatch();
        });

        root.querySelector('#br-reset-today')?.addEventListener('click', () => {
          const cnt = global.Store.clearGroupRemindedToday ? global.Store.clearGroupRemindedToday(groupCode) : 0;
          showToast(cnt > 0 ? `Đã xóa dấu đã nhắc hôm nay của ${cnt} HS.` : 'Chưa có HS nào được đánh dấu hôm nay.', 'info');
          renderBatch();
        });

        root.querySelector('#br-copy-all')?.addEventListener('click', () => {
          const owing = getOwingList();
          const lines = owing.map(({ st, amt }, i) => `${i + 1}. ${st.fullName}: còn thiếu ${global.Store.formatMoney(amt)}`);
          copyText(`Danh sách học phí còn thiếu — Nhóm ${groupCode}:\n${lines.join('\n')}`).then(() => showToast('Đã copy danh sách!'));
        });

        if (!isMobileDevice()) {
          zaloBridge.ping().then((stBr) => {
            bridgeReady = stBr;
            const pcBtn = root.querySelector('#br-pc-send-all');
            if (!pcBtn || !stBr.connected) return;
            pcBtn.classList.remove('hidden');
            pcBtn.addEventListener('click', () => {
              const owing = getOwingList();
              const items = owing.map(({ st, sum, unpaidPeriods, amt }) => {
                const c = global.Store.getStudentZaloContacts(st)[0];
                if (!c || !normalizeZaloPhone(c.phone)) return null;
                const info = buildQrTransferInfo(st, remindMode === 'periods' ? unpaidPeriods : null);
                const qrUrl = defaultBank ? buildVietQrUrl(defaultBank, amt, info) : '';
                const msg = buildTuitionRemindMessage(st, sum, remindMode, amt, defaultBank, info, qrUrl, unpaidPeriods);
                return { sid: st.id, name: st.fullName, phone: normalizeZaloPhone(c.phone), message: msg };
              }).filter(Boolean);
              if (items.length === 0) return showToast('Không có học sinh nào có SĐT Zalo hợp lệ.', 'warning');
              confirmModal({
                title: `Nhắc học phí hàng loạt qua Zalo PC (${items.length} HS)?`,
                message: `Chế độ: ${remindMode === 'periods' ? 'Theo từng đợt (tách rõ số buổi từng đợt)' : 'Theo buổi thực học'}.\nChuyển ${items.length} phụ huynh sang ZaloBridge.\n${bridgeReady.safeMode ? 'Đang bật Chế độ An toàn: máy sẽ dán sẵn để bạn kiểm tra trước khi Enter.' : 'Đang bật Tự gửi: máy sẽ tự giãn cách an toàn 4.5–7 giây giữa mỗi phụ huynh.'}`,
                confirmText: 'Bắt đầu gửi',
                onConfirm: async () => {
                  const res = await zaloBridge.send(items, !bridgeReady.safeMode);
                  if (res && res.ok) {
                    items.forEach((it) => global.Store.markStudentReminded(it.sid));
                    showToast(`Đã chuyển ${items.length} tin nhắc học phí sang ZaloBridge!`);
                    openBatchRemindModal(groupCode, remindMode);
                  } else {
                    showToast((res && res.message) || 'Không gửi được qua ZaloBridge.', 'error');
                  }
                }
              });
            });
          });
        }

        renderBatch();
      }
    });
  }

  // Tạo file ZIP chuẩn (STORE + CRC32, không cần thư viện ngoài — mở mượt trên Windows/macOS/iOS)
  function buildUncompressedZipBlob(entries) {
    const encoder = new TextEncoder();
    const crcTable = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      crcTable[i] = c >>> 0;
    }
    const crc32 = (bytes) => {
      let c = 0xffffffff;
      for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
      return (c ^ 0xffffffff) >>> 0;
    };
    const now = new Date();
    const dosTime = ((now.getHours() & 0x1f) << 11) | ((now.getMinutes() & 0x3f) << 5) | ((now.getSeconds() >> 1) & 0x1f);
    const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) | (((now.getMonth() + 1) & 0x0f) << 5) | (now.getDate() & 0x1f);

    const localParts = [];
    const centralParts = [];
    let offset = 0;
    for (const entry of entries) {
      const nameBytes = encoder.encode(entry.name);
      const data = entry.data instanceof Uint8Array ? entry.data : new Uint8Array(entry.data);
      const crc = crc32(data);
      const size = data.length;

      const lh = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
      lv.setUint16(8, 0, true);      // STORE (JPG đã nén sẵn)
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);
      localParts.push(lh, data);

      const ch = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);
      centralParts.push(ch);

      offset += lh.length + size;
    }

    const centralSize = centralParts.reduce((a, b) => a + b.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob([...localParts, ...centralParts, eocd], { type: 'application/zip' });
  }

  // ===== 1B. XUẤT & GỬI HÀNG LOẠT PHIẾU QR RIÊNG TỪNG HS (MỖI HS 1 ẢNH PHIẾU) =====
  function openBatchQrExportModal(groupCode, selectedItems, remindMode, onDoneBack) {
    const banks = (global.Store.data.bankAccounts || []).filter((b) => b.accountNo);
    let selectedBankIdx = 0;
    let selectedBrand = getBrandName();
    const BANK_BINS = {
      MB: 970422, VCB: 970436, BIDV: 970418, ICB: 970415,
      TCB: 970407, ACB: 970416, VPB: 970432, VBA: 970405,
      TPB: 970423, STB: 970403, VIB: 970441, SHB: 970443,
    };
    const CHUNK_SIZE = 9;
    let generatedList = []; // [{ st, amt, file, previewUrl, filename, error }]
    let sentChunkIndices = new Set();
    let buildToken = 0;

    const wrapLines = (ctx, text, maxWidth, styleFn) => {
      const out = [];
      const paras = String(text || '').split(/\r?\n/);
      for (const para of paras) {
        if (!para.trim()) { out.push({ text: '', style: null }); continue; }
        const stInfo = styleFn(para);
        ctx.font = stInfo.font;
        const words = para.split(/\s+/);
        let line = '';
        for (const w of words) {
          const test = line ? `${line} ${w}` : w;
          if (ctx.measureText(test).width > maxWidth && line) {
            out.push({ text: line, style: stInfo });
            line = w;
          } else {
            line = test;
          }
        }
        if (line) out.push({ text: line, style: stInfo });
      }
      return out;
    };

    const drawSinglePosterBlob = (qrImg, item, bank, info, brand) => new Promise((resolve) => {
      try {
        const { st, sum, unpaidPeriods, amt } = item;
        const W = 900;
        const PAD = 36;
        const FONT_STACK = "'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        const cs = getComputedStyle(document.documentElement);
        const acc1 = (cs.getPropertyValue('--accent') || '').trim() || '#1d7382';
        const acc2 = (cs.getPropertyValue('--accent-2') || '').trim() || '#2c8c99';
        const rawMsg = buildTuitionRemindMessage(st, sum, remindMode, amt, bank, info, '', unpaidPeriods);
        const msgText = String(rawMsg || '')
          .replace(/^.*https?:\/\/\S+.*$/gim, '')
          .replace(/^[ \t]*[-•*]?\s*Mở\s*ảnh\s*QR[^\n]*$/gim, '')
          .replace(/^(\s*[-•*]?\s*Số tài khoản\s*:\s*[^\n(]+?)\s*\(\s*([^-\n)]+?)\s*-\s*([^\n)]+?)\s*\)\s*$/gim, '$1 ($2)\n- Chủ tài khoản: $3')
          .replace(/\n{3,}/g, '\n\n')
          .trim();

        const measureCv = document.createElement('canvas');
        const mCtx = measureCv.getContext('2d');
        const getParaStyle = (para) => {
          const lower = para.toLowerCase();
          if (lower.includes('tổng số tiền cần nộp')) return { font: `700 22.5px ${FONT_STACK}`, color: acc1 };
          if (lower.includes('thông tin chuyển khoản') || lower.includes('số tài khoản:') || lower.includes('chủ tài khoản:') || lower.includes('nội dung chuyển khoản:')) {
            return { font: `700 21px ${FONT_STACK}`, color: '#0f172a' };
          }
          return { font: `500 21.5px ${FONT_STACK}`, color: '#1e293b' };
        };
        const wrapped = wrapLines(mCtx, msgText, W - PAD * 2 - 44, getParaStyle);
        const lineH = 33;
        const headerH = 122;
        const msgPadY = 24;
        const msgBoxH = Math.max(76, wrapped.length * lineH + msgPadY * 2);
        const qrNaturalW = qrImg.naturalWidth || 540;
        const qrNaturalH = qrImg.naturalHeight || 640;
        const qrDrawW = 468;
        const qrDrawH = Math.round(qrDrawW * (qrNaturalH / qrNaturalW));
        const footerH = 54;
        const H = headerH + 22 + msgBoxH + 20 + qrDrawH + 26 + footerH;

        const cv = document.createElement('canvas');
        cv.width = W;
        cv.height = H;
        const ctx = cv.getContext('2d');

        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, W, H);

        const hGrad = ctx.createLinearGradient(0, 0, W, 0);
        hGrad.addColorStop(0, acc1);
        hGrad.addColorStop(1, acc2);
        ctx.fillStyle = hGrad;
        ctx.fillRect(0, 0, W, headerH);

        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.font = `600 18px ${FONT_STACK}`;
        ctx.textAlign = 'left';
        ctx.fillText(`${brand} · THÔNG BÁO HỌC PHÍ`, PAD, 45);

        ctx.fillStyle = '#ffffff';
        ctx.font = `700 32px ${FONT_STACK}`;
        ctx.fillText(st.fullName, PAD, 90);

        const badgeText = `${st.studentCode ? st.studentCode + ' · ' : ''}Nhóm ${st.groupCode}`;
        ctx.font = `700 18px ${FONT_STACK}`;
        const bw = ctx.measureText(badgeText).width + 32;
        const bh = 38;
        const bx = W - PAD - bw;
        const by = Math.round((headerH - bh) / 2);
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.strokeStyle = 'rgba(255,255,255,0.38)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 12);
        else ctx.rect(bx, by, bw, bh);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.fillText(badgeText, bx + bw / 2, by + 25);
        ctx.textAlign = 'left';

        const msgY = headerH + 22;
        const msgX = PAD;
        const msgW = W - PAD * 2;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(msgX, msgY, msgW, msgBoxH, 18);
        else ctx.rect(msgX, msgY, msgW, msgBoxH);
        ctx.fill();
        ctx.stroke();

        let ty = msgY + msgPadY + 22;
        for (const it of wrapped) {
          if (it.text && it.style) {
            ctx.fillStyle = it.style.color;
            ctx.font = it.style.font;
            ctx.fillText(it.text, msgX + 22, ty);
          }
          ty += lineH;
        }

        const qrY = msgY + msgBoxH + 20;
        const qrX = Math.round((W - qrDrawW) / 2);
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(qrX - 16, qrY - 8, qrDrawW + 32, qrDrawH + 16, 20);
        else ctx.rect(qrX - 16, qrY - 8, qrDrawW + 32, qrDrawH + 16);
        ctx.fill();
        ctx.stroke();
        ctx.drawImage(qrImg, qrX, qrY, qrDrawW, qrDrawH);

        ctx.fillStyle = '#64748b';
        ctx.font = `600 18px ${FONT_STACK}`;
        ctx.textAlign = 'center';
        ctx.fillText(`Quét mã VietQR để chuyển khoản nhanh  ·  Ngày xuất: ${isoToVN(isoToday(0))}`, W / 2, H - 22);

        const previewUrl = cv.toDataURL('image/jpeg', 0.9);
        const cleanName = removeDiacritics(st.fullName).replace(/[^a-zA-Z0-9\s-]/g, '').replace(/\s+/g, ' ').trim();
        const filename = `Phieu QR - ${cleanName} - ${st.groupCode}.jpg`;
        if (cv.toBlob) {
          cv.toBlob((blob) => {
            const file = blob ? new File([blob], filename, { type: 'image/jpeg' }) : null;
            resolve({ file, previewUrl, filename });
          }, 'image/jpeg', 0.9);
        } else {
          resolve({ file: null, previewUrl, filename });
        }
      } catch (e) {
        resolve({ error: e && e.message || 'Lỗi vẽ ảnh' });
      }
    });

    const generateOne = async (item, bank, brand) => {
      const { st, amt, unpaidPeriods } = item;
      const info = buildQrTransferInfo(st, remindMode === 'periods' ? unpaidPeriods : null);
      const acqId = BANK_BINS[String(bank && bank.bankId || '').toUpperCase()] || Number(bank && bank.bankId) || 0;
      if (!bank || !bank.accountNo || !acqId) return { st, amt, error: 'Thiếu mã ngân hàng' };
      try {
        const res = await fetch('https://api.vietqr.io/v2/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            accountNo: String(bank.accountNo).replace(/\s+/g, ''),
            accountName: removeDiacritics(bank.accountName || '').toUpperCase(),
            acqId,
            amount: Math.max(0, Number(amt) || 0),
            addInfo: removeDiacritics(info || '').slice(0, 50),
            format: 'text',
            template: 'compact2',
          }),
        });
        const json = await res.json();
        const dataUrl = json && json.data && json.data.qrDataURL;
        if (!(json && json.code === '00' && dataUrl && dataUrl.startsWith('data:image/'))) {
          return { st, amt, error: (json && json.desc) || 'Lỗi tạo QR' };
        }
        const img = await new Promise((resolve, reject) => {
          const im = new Image();
          im.onload = () => resolve(im);
          im.onerror = () => reject(new Error('Không tải được QR'));
          im.src = dataUrl;
        });
        const built = await drawSinglePosterBlob(img, item, bank, info, brand);
        return { st, amt, ...built };
      } catch (err) {
        return { st, amt, error: (err && err.message) || 'Lỗi mạng' };
      }
    };

    openModal({
      title: `Xuất ${selectedItems.length} phiếu QR riêng — Nhóm ${groupCode}`,
      size: 'lg',
      bodyHtml: `
        <div class="space-y-3 text-xs">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
            <div>
              <label class="block text-[10px] font-bold text-slate-500 mb-1">Tài khoản nhận</label>
              <select id="bq-bank" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold">
                ${banks.map((b, idx) => `<option value="${idx}">${esc(b.label)} — ${esc(b.accountNo)}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block text-[10px] font-bold text-slate-500 mb-1">Tiêu đề trên phiếu</label>
              <select id="bq-brand" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold">
                ${BRAND_OPTIONS.map((br) => `<option value="${esc(br)}" ${br === selectedBrand ? 'selected' : ''}>${esc(br)}</option>`).join('')}
              </select>
            </div>
          </div>

          <div id="bq-progress-box" class="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-1.5">
            <div class="flex items-center justify-between font-bold text-indigo-900">
              <span id="bq-status-text">Đang tạo phiếu QR...</span>
              <span id="bq-status-pct" class="tabular-nums">0%</span>
            </div>
            <div class="h-2 rounded-full bg-indigo-100 overflow-hidden">
              <div id="bq-bar" class="h-full rounded-full theme-accent-bar transition-all" style="width:0%"></div>
            </div>
          </div>

          <div id="bq-actions" class="hidden space-y-2"></div>
          <div id="bq-grid" class="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[46vh] overflow-y-auto pr-1"></div>
        </div>
      `,
      footerHtml: `
        <button type="button" id="bq-back" class="btn-secondary">Quay lại</button>
        <button type="button" id="bq-mark-done" class="btn-primary">✓ Đánh dấu đã nhắc (${selectedItems.length} HS)</button>
      `,
      onMount: (root, close) => {
        const renderReadyActions = () => {
          const okList = generatedList.filter((x) => x.file);
          const actEl = root.querySelector('#bq-actions');
          if (!actEl) return;
          if (okList.length === 0) {
            actEl.classList.remove('hidden');
            actEl.innerHTML = `<div class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold text-center">Không tạo được phiếu nào. Kiểm tra kết nối mạng rồi thử lại.</div>`;
            return;
          }
          const canShareMulti = typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && (() => {
            try { return navigator.canShare({ files: [okList[0].file] }); } catch { return false; }
          })();
          const chunks = [];
          for (let i = 0; i < okList.length; i += CHUNK_SIZE) {
            chunks.push({ idx: chunks.length, start: i + 1, end: Math.min(okList.length, i + CHUNK_SIZE), items: okList.slice(i, i + CHUNK_SIZE) });
          }
          actEl.classList.remove('hidden');
          actEl.innerHTML = `
            <div class="p-2.5 rounded-xl bg-emerald-50/80 border border-emerald-200 space-y-2">
              <div class="text-[11px] font-bold text-emerald-900">
                ${canShareMulti
                  ? `Đã tạo xong ${okList.length} phiếu QR riêng! Bấm nút bên dưới → chọn <b>Zalo</b> → chọn <b>nhóm lớp ${esc(groupCode)}</b> để gửi thẳng:`
                  : `Đã tạo xong ${okList.length} phiếu QR riêng! Bấm tải bộ ảnh rồi kéo thả thẳng vào nhóm Zalo ${esc(groupCode)}:`}
              </div>
              <div class="flex flex-wrap gap-1.5">
                ${canShareMulti ? chunks.map((ch) => {
                  const sent = sentChunkIndices.has(ch.idx);
                  const lbl = chunks.length === 1
                    ? `📤 Gửi tất cả (${okList.length} phiếu) sang Zalo`
                    : `📤 Gửi lô ${ch.idx + 1} (HS ${ch.start}–${ch.end}) sang Zalo`;
                  return `<button type="button" data-bq-share="${ch.idx}" class="h-9 px-3 rounded-xl font-bold text-xs inline-flex items-center justify-center gap-1.5 transition ${sent ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'}">${sent ? '✓ Đã gửi lô ' + (ch.idx + 1) : lbl}</button>`;
                }).join('') : ''}
                <button type="button" id="bq-download-zip" class="h-9 px-3 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 font-bold text-xs inline-flex items-center justify-center gap-1.5">📦 Tải file ZIP (${okList.length} phiếu)</button>
              </div>
            </div>
          `;
          actEl.querySelectorAll('[data-bq-share]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const ch = chunks[Number(btn.dataset.bqShare)];
              if (!ch) return;
              const files = ch.items.map((x) => x.file);
              // Gọi đồng bộ trực tiếp trong click handler để iOS Safari / PWA luôn mở Share Sheet
              try {
                navigator.share({ files, title: `Phiếu học phí nhóm ${groupCode}` })
                  .then(() => {
                    sentChunkIndices.add(ch.idx);
                    ch.items.forEach((x) => global.Store.markStudentReminded(x.st.id));
                    showToast(`Đã gửi ${files.length} phiếu QR (HS ${ch.start}–${ch.end})!`);
                    renderReadyActions();
                  })
                  .catch((err) => {
                    if (err && err.name === 'AbortError') return;
                    showToast('Trình duyệt không hỗ trợ gửi nhiều ảnh cùng lúc, hãy bấm "Tải file ZIP" nhé.', 'warning');
                  });
              } catch {
                showToast('Không mở được menu chia sẻ, hãy bấm "Tải file ZIP" nhé.', 'warning');
              }
            });
          });
          actEl.querySelector('#bq-download-zip')?.addEventListener('click', async () => {
            try {
              const entries = await Promise.all(okList.map(async (x, idx) => {
                const buf = new Uint8Array(await x.file.arrayBuffer());
                const padIdx = String(idx + 1).padStart(2, '0');
                return { name: `${padIdx} - ${x.filename}`, data: buf };
              }));
              const zipBlob = buildUncompressedZipBlob(entries);
              const url = URL.createObjectURL(zipBlob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `Phieu QR Nhom ${groupCode} (${okList.length} HS).zip`;
              document.body.appendChild(a);
              a.click();
              a.remove();
              setTimeout(() => URL.revokeObjectURL(url), 4000);
              showToast(`Đã tải file ZIP gồm ${okList.length} phiếu QR riêng!`);
            } catch (e) {
              showToast('Không tạo được file ZIP: ' + (e && e.message || 'Lỗi'), 'error');
            }
          });
        };

        const renderGrid = () => {
          const grid = root.querySelector('#bq-grid');
          if (!grid) return;
          grid.innerHTML = generatedList.map((x, idx) => `
            <div class="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col">
              <div class="px-2 py-1 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-1 text-[10px] font-bold">
                <span class="truncate text-slate-800">${idx + 1}. ${esc(x.st.fullName)}</span>
                <span class="text-rose-600 shrink-0 tabular-nums">${global.Store.formatMoney(x.amt)}</span>
              </div>
              ${x.previewUrl
                ? `<a href="${x.previewUrl}" download="${esc(x.filename)}" class="block p-1.5 bg-slate-50/40 hover:opacity-90" title="Bấm để tải riêng phiếu này"><img src="${x.previewUrl}" alt="${esc(x.st.fullName)}" class="w-full h-auto rounded-lg border border-slate-200" /></a>`
                : `<div class="p-4 text-center text-[10px] text-rose-600 font-semibold">${esc(x.error || 'Đang tạo...')}</div>`}
            </div>
          `).join('');
        };

        const runBuildAll = async () => {
          const myToken = ++buildToken;
          const bank = banks[selectedBankIdx] || banks[0];
          generatedList = [];
          sentChunkIndices = new Set();
          root.querySelector('#bq-actions')?.classList.add('hidden');
          root.querySelector('#bq-progress-box')?.classList.remove('hidden');
          const statusEl = root.querySelector('#bq-status-text');
          const pctEl = root.querySelector('#bq-status-pct');
          const barEl = root.querySelector('#bq-bar');
          renderGrid();

          const total = selectedItems.length;
          let done = 0;
          const results = new Array(total);
          const CONCURRENCY = 3;
          let cursor = 0;
          const worker = async () => {
            while (cursor < total) {
              const i = cursor++;
              if (myToken !== buildToken) return;
              results[i] = await generateOne(selectedItems[i], bank, selectedBrand);
              if (myToken !== buildToken) return;
              done++;
              const pct = Math.round((done / total) * 100);
              if (statusEl) statusEl.textContent = done < total ? `Đang tạo phiếu ${done}/${total}: ${selectedItems[i].st.fullName}...` : `Hoàn tất ${total}/${total} phiếu QR!`;
              if (pctEl) pctEl.textContent = `${pct}%`;
              if (barEl) barEl.style.width = `${pct}%`;
              generatedList = results.filter(Boolean);
              renderGrid();
            }
          };
          await Promise.all(Array.from({ length: Math.min(CONCURRENCY, total) }, () => worker()));
          if (myToken !== buildToken) return;
          generatedList = results.filter(Boolean);
          renderGrid();
          renderReadyActions();
        };

        root.querySelector('#bq-bank')?.addEventListener('change', (e) => {
          selectedBankIdx = Number(e.target.value) || 0;
          runBuildAll();
        });
        root.querySelector('#bq-brand')?.addEventListener('change', (e) => {
          selectedBrand = e.target.value || getBrandName();
          if (global.Store.isAdmin() && global.Store.setReceiptBrandName) {
            global.Store.setReceiptBrandName(selectedBrand);
          }
          runBuildAll();
        });
        root.querySelector('#bq-back')?.addEventListener('click', () => {
          close();
          if (typeof onDoneBack === 'function') onDoneBack();
        });
        root.querySelector('#bq-mark-done')?.addEventListener('click', () => {
          selectedItems.forEach((x) => global.Store.markStudentReminded(x.st.id));
          showToast(`Đã đánh dấu nhắc học phí hôm nay cho ${selectedItems.length} HS!`);
          close();
          if (typeof onDoneBack === 'function') onDoneBack();
        });

        runBuildAll();
      }
    });
  }

  // ===== 2. TẠO ẢNH PHIẾU BÁO HỌC TẬP, THỐNG KÊ TỪNG ĐỢT & HỌC PHÍ (GỬI ZALO PHỤ HUYNH) =====
  function openReportCardModal(studentId) {
    const st = global.Store.data.students.find((s) => s.id === studentId);
    if (!st) return;
    const sum = global.Store.getStudentTuitionSummary(st);
    const periodStats = global.Store.getStudentPeriodSessionSummary(st);
    const scores = (global.Store.data.scores || []).filter((sc) => sc.studentName.trim().toLowerCase() === st.fullName.trim().toLowerCase());
    const banks = (global.Store.data.bankAccounts || []).filter((b) => b.accountNo);
    const bank = banks[0] || null;
    const info = buildQrTransferInfo(st);
    const qrAmt = sum.remaining > 0 ? sum.remaining : 0;

    const OPT_KEY = 'ql_report_card_opts_v1';
    const defaultOpts = { showAttendance: true, showAbsenceDetails: true, showScores: true, showTuition: true, showQr: true };
    let opts = { ...defaultOpts };
    try {
      const saved = JSON.parse(localStorage.getItem(OPT_KEY) || 'null');
      if (saved && typeof saved === 'object') opts = { ...defaultOpts, ...saved };
    } catch {}
    let teacherNote = '';
    let loadedQrImg = null;

    const saveOpts = () => {
      try { localStorage.setItem(OPT_KEY, JSON.stringify(opts)); } catch {}
    };

    const buildHeaderTitle = () => {
      const hasStudy = opts.showAttendance || (opts.showScores && scores.length > 0);
      if (hasStudy && opts.showTuition) return 'PHIẾU BÁO HỌC TẬP & HỌC PHÍ';
      if (opts.showTuition && !hasStudy) return 'THÔNG BÁO HỌC PHÍ';
      return 'PHIẾU BÁO TÌNH HÌNH HỌC TẬP';
    };

    const buildStudentSummaryText = () => {
      const lines = [
        buildHeaderTitle(),
        `Kính chào Quý phụ huynh em ${st.fullName} (Nhóm ${st.groupCode}),`
      ];

      if (opts.showAttendance) {
        lines.push(``, `Thầy xin trân trọng gửi thống kê số buổi học từng đợt của em (từ ngày ${sum.startDate || '—'}):`);
        periodStats.forEach((ps, i) => {
          let detail = '';
          if (opts.showAbsenceDetails) {
            const absParts = [];
            if (ps.absentDates.length) absParts.push(`vắng KP: ${ps.absentDates.join(', ')}`);
            if (ps.excusedDates.length) absParts.push(`có phép: ${ps.excusedDates.join(', ')}`);
            if (ps.makeupDates.length) absParts.push(`đã học bù: ${ps.makeupDates.join(', ')}`);
            detail = absParts.length ? ` (${absParts.join('; ')})` : ' (đi học đầy đủ)';
          }
          lines.push(`${i + 1}. ${ps.name}: Đã học ${ps.attended}/${ps.plannedSessions || ps.taughtSessions} buổi${detail}.`);
        });
        lines.push(`- Tổng cộng: Đã học ${sum.attendedSessions} buổi · Vắng ${sum.absentCount + sum.excusedCount} buổi.`);
      }

      if (opts.showScores && scores.length > 0) {
        const sc = scores[0];
        lines.push(``, `Kết quả kiểm tra: Lần 1: ${sc.score1 ?? '—'}${sc.score2 !== null && sc.score2 !== undefined ? ' · Lần 2: ' + sc.score2 : ''}.`);
      }

      if (teacherNote.trim()) {
        lines.push(``, `Nhận xét của thầy: ${teacherNote.trim()}`);
      }

      if (opts.showTuition) {
        lines.push(
          ``,
          `Tình hình học phí:`,
          ...(sum.discountSaved > 0 ? [`- Ưu đãi / Giảm học phí${sum.discountReason ? ` (${sum.discountReason})` : ''}: -${global.Store.formatMoney(sum.discountSaved)}`] : []),
          `- Tổng học phí (theo buổi): ${global.Store.formatMoney(sum.expectedTotal)}`,
          `- Học phí đã nộp: ${global.Store.formatMoney(sum.tuitionPaid)}${sum.extraPaid > 0 ? ` (+ ${global.Store.formatMoney(sum.extraPaid)} photo/phí khác)` : ''}`,
          sum.remaining > 0 ? `- Còn thiếu: ${global.Store.formatMoney(sum.remaining)}` : `- Trạng thái: Đã đóng đủ.`
        );
        if (opts.showQr && bank && qrAmt > 0) {
          lines.push(
            ``,
            `Thông tin chuyển khoản:`,
            `- Số tài khoản: ${bank.accountNo} (${bank.bankId}${bank.accountName ? ' - ' + bank.accountName : ''})`,
            `- Nội dung chuyển khoản: ${info}`
          );
        }
      }

      lines.push(``, `Trân trọng cảm ơn sự phối hợp của Quý phụ huynh!`);
      return lines.join('\n');
    };

    openModal({
      title: `Phiếu báo & Thống kê — ${st.fullName}`,
      size: 'md',
      bodyHtml: `
        <div class="space-y-3">
          <!-- Tích chọn nội dung muốn hiển thị trên phiếu (tự ghi nhớ) -->
          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <div class="font-bold text-slate-800">Chọn nội dung hiển thị trên Phiếu &amp; Tin nhắn:</div>
            <div class="flex flex-wrap gap-x-4 gap-y-1.5">
              <label class="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                <input type="checkbox" id="rc-opt-att" class="accent-indigo-600" ${opts.showAttendance ? 'checked' : ''} /> Chuyên cần &amp; số buổi đợt
              </label>
              <label class="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                <input type="checkbox" id="rc-opt-abs" class="accent-indigo-600" ${opts.showAbsenceDetails ? 'checked' : ''} /> Chi tiết ngày vắng
              </label>
              <label class="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                <input type="checkbox" id="rc-opt-score" class="accent-indigo-600" ${opts.showScores ? 'checked' : ''} /> Điểm kiểm tra
              </label>
              <label class="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                <input type="checkbox" id="rc-opt-fee" class="accent-indigo-600" ${opts.showTuition ? 'checked' : ''} /> Học phí &amp; công nợ
              </label>
              <label class="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                <input type="checkbox" id="rc-opt-qr" class="accent-indigo-600" ${opts.showQr ? 'checked' : ''} /> Mã VietQR
              </label>
            </div>
            <input id="rc-note" placeholder="Nhận xét riêng của thầy (tùy chọn — để trống sẽ tự ẩn)..." class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs" />
          </div>

          <div class="text-center space-y-2">
            ${renderPngThemeBar()}
            <canvas id="rc-canvas" class="hidden"></canvas>
            <img id="rc-preview-img" alt="Phiếu báo học sinh" class="w-full max-w-md mx-auto rounded-2xl border border-slate-200 shadow-sm" />
            <p class="text-[11px] text-slate-500">Ảnh <b>Retina 2x</b>. Bấm <b>Copy ảnh</b>, <b>Gửi Zalo</b>${isMobileDevice() ? ' hoặc <b>nhấn giữ vào ảnh</b> để Sao chép / Lưu' : ''}.</p>
          </div>
        </div>
      `,
      footerHtml: `
        <button type="button" id="rc-close" class="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold">Đóng</button>
        <button type="button" id="rc-copy-text" class="px-3 py-2 rounded-xl bg-indigo-50 theme-accent-text border border-indigo-200 text-xs font-bold hover:bg-indigo-100">Copy tin nhắn</button>
        <button type="button" id="rc-download" class="px-3 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold">${isMobileDevice() ? 'Lưu / Chia sẻ' : 'Tải ảnh'}</button>
        <button type="button" id="rc-copy" class="px-3 py-2 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold hover:bg-blue-100">Copy ảnh</button>
        <button type="button" id="rc-send-zalo" class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">Gửi Zalo</button>
      `,
      onMount: (root, close) => {
        const canvas = root.querySelector('#rc-canvas');
        const previewImg = root.querySelector('#rc-preview-img');

        function drawCard(themeOverride) {
          const th = themeOverride || getPngTheme();
          const W = 780;
          const hasScoresBox = opts.showScores && scores.length > 0;
          const noteClean = teacherNote.trim();
          const tmpCtx = canvas.getContext('2d');
          tmpCtx.font = '600 17px "Be Vietnam Pro", system-ui, sans-serif';
          const noteLines = noteClean ? wrapCanvasText(tmpCtx, noteClean, W - 124, 5) : [];
          const showQrBlock = opts.showTuition && opts.showQr && bank && qrAmt > 0;

          // Tính chiều cao vừa khít nội dung đã tích chọn
          let totalH = 248;
          if (opts.showAttendance) totalH += (92 + periodStats.length * 38) + 18;
          if (hasScoresBox) totalH += 86 + 18;
          if (noteLines.length > 0) totalH += (52 + noteLines.length * 25) + 18;
          if (opts.showTuition) totalH += (sum.discountSaved > 0 ? 178 : 148) + 20;
          totalH += showQrBlock ? 228 : 66;
          const H = Math.max(380, totalH);
          const ctx = initHiDpiCanvas(canvas, W, H);

          drawPosterHeader(ctx, W, th, {
            badge: 'PHIẾU BÁO HỌC TẬP',
            title: buildHeaderTitle(),
            subtitle: `Năm học ${global.Store.data.termName}  ·  Ngày lập: ${isoToVN(isoToday(0))}`,
            height: 138
          });

          // Student info
          let y = 180;
          ctx.fillStyle = '#0f172a';
          ctx.font = '700 30px "Be Vietnam Pro", system-ui, sans-serif';
          ctx.fillText(st.fullName, 38, y);
          y += 30;
          ctx.fillStyle = '#475569';
          ctx.font = '600 18px "Be Vietnam Pro", system-ui, sans-serif';
          ctx.fillText(`Nhóm ${st.groupCode}${st.school ? '  ·  ' + st.school : ''}`, 38, y);
          y += 24;

          // 1. Attendance + Per-period breakdown
          if (opts.showAttendance) {
            const attBoxH = 92 + periodStats.length * 38;
            drawRoundedBox(ctx, 38, y, W - 76, attBoxH, 16, '#f8fafc', '#e2e8f0', 1.5, true);
            ctx.fillStyle = th.accentDark;
            ctx.font = '700 15px "Be Vietnam Pro", system-ui, sans-serif';
            ctx.fillText('CHUYÊN CẦN & THỐNG KÊ TỪNG ĐỢT', 58, y + 32);
            ctx.fillStyle = '#0f172a';
            ctx.font = '700 17px "Be Vietnam Pro", system-ui, sans-serif';
            ctx.fillText(`Bắt đầu: ${sum.startDate || '—'}   ·   Đã học: ${sum.attendedSessions} buổi   ·   Vắng: ${sum.absentCount + sum.excusedCount} buổi`, 58, y + 64);

            let py = y + 98;
            periodStats.forEach((ps) => {
              let suffix = '';
              if (opts.showAbsenceDetails) {
                const absAll = [...ps.absentDates.map((d) => `${d} (KP)`), ...ps.excusedDates.map((d) => `${d} (P)`)];
                const absNote = absAll.length > 0 ? `Vắng: ${absAll.slice(0, 3).join(', ')}${absAll.length > 3 ? '...' : ''}` : 'Đi học đầy đủ';
                suffix = `  —  ${absNote}`;
              }
              ctx.fillStyle = '#334155';
              ctx.font = '600 16px "Be Vietnam Pro", system-ui, sans-serif';
              ctx.fillText(`• ${ps.name}: ${ps.attended}/${ps.plannedSessions || ps.taughtSessions} buổi${suffix}`, 62, py);
              py += 36;
            });
            y += attBoxH + 18;
          }

          // 2. Scores
          if (hasScoresBox) {
            const sc = scores[0];
            drawRoundedBox(ctx, 38, y, W - 76, 86, 16, '#f0fdf4', '#bbf7d0', 1.5, true);
            ctx.fillStyle = '#166534';
            ctx.font = '700 15px "Be Vietnam Pro", system-ui, sans-serif';
            ctx.fillText('KẾT QUẢ KIỂM TRA', 58, y + 30);
            ctx.fillStyle = '#0f172a';
            ctx.font = '700 19px "Be Vietnam Pro", system-ui, sans-serif';
            ctx.fillText(`Điểm lần 1: ${sc.score1 ?? '—'}${sc.score2 !== null && sc.score2 !== undefined ? '   ·   Điểm lần 2: ' + sc.score2 : ''}`, 58, y + 64);
            y += 104;
          }

          // 3. Optional teacher comment
          if (noteLines.length > 0) {
            const noteH = 52 + noteLines.length * 25;
            drawRoundedBox(ctx, 38, y, W - 76, noteH, 16, '#fffbeb', '#fde68a', 1.5, true);
            ctx.fillStyle = '#92400e';
            ctx.font = '700 15px "Be Vietnam Pro", system-ui, sans-serif';
            ctx.fillText('NHẬN XÉT CỦA THẦY', 58, y + 30);
            ctx.fillStyle = '#1e293b';
            ctx.font = '600 17px "Be Vietnam Pro", system-ui, sans-serif';
            noteLines.forEach((ln, idx) => {
              ctx.fillText(ln, 58, y + 58 + idx * 25);
            });
            y += noteH + 18;
          }

          // 4. Tuition box
          if (opts.showTuition) {
            const hasDisc = sum.discountSaved > 0;
            const tuitionBoxH = hasDisc ? 178 : 148;
            drawRoundedBox(ctx, 38, y, W - 76, tuitionBoxH, 16, th.softBg, th.softBd, 1.5, true);
            ctx.fillStyle = th.accentDark;
            ctx.font = '700 15px "Be Vietnam Pro", system-ui, sans-serif';
            ctx.fillText('TÌNH HÌNH HỌC PHÍ', 58, y + 32);
            let ty = y + 66;
            if (hasDisc) {
              ctx.fillStyle = '#b45309';
              ctx.font = '700 17px "Be Vietnam Pro", system-ui, sans-serif';
              ctx.fillText(`Ưu đãi / Giảm học phí${sum.discountReason ? ' (' + sum.discountReason + ')' : ''}:  -${global.Store.formatMoney(sum.discountSaved)}`, 58, ty);
              ty += 30;
            }
            ctx.fillStyle = '#0f172a';
            ctx.font = '600 19px "Be Vietnam Pro", system-ui, sans-serif';
            ctx.fillText(`HP phải đóng (theo buổi):  ${global.Store.formatMoney(sum.expectedTotal)}`, 58, ty);
            ctx.fillStyle = '#047857';
            ctx.fillText(`HP đã nộp:  ${global.Store.formatMoney(sum.tuitionPaid)}${sum.extraPaid > 0 ? `  (+ ${global.Store.formatMoney(sum.extraPaid)} photo/khác)` : ''}`, 58, ty + 32);
            ctx.fillStyle = sum.remaining > 0 ? '#be123c' : '#047857';
            ctx.font = '700 21px "Be Vietnam Pro", system-ui, sans-serif';
            ctx.fillText(sum.remaining > 0 ? `Còn thiếu:  ${global.Store.formatMoney(sum.remaining)}` : 'Trạng thái:  ĐÃ ĐÓNG ĐỦ', 58, ty + 64);
            y += tuitionBoxH + 20;
          }

          // 5. VietQR or Footer
          if (showQrBlock) {
            drawRoundedBox(ctx, 38, y, W - 76, 174, 16, '#f8fafc', '#e2e8f0', 1.2);
            ctx.fillStyle = '#0f172a';
            ctx.font = '700 16px "Be Vietnam Pro", system-ui, sans-serif';
            ctx.fillText('THÔNG TIN CHUYỂN KHOẢN', 56, y + 32);
            ctx.fillStyle = '#334155';
            ctx.font = '600 16px "Be Vietnam Pro", system-ui, sans-serif';
            ctx.fillText(`Ngân hàng: ${bank.bankId}`, 56, y + 64);
            ctx.fillText(`Số TK: ${bank.accountNo}`, 56, y + 92);
            if (bank.accountName) ctx.fillText(`Chủ TK: ${bank.accountName}`, 56, y + 120);
            ctx.fillStyle = th.accentDark;
            ctx.font = '700 15px "Be Vietnam Pro", system-ui, sans-serif';
            ctx.fillText(`Nội dung: ${info}`, 56, y + 148);
            if (loadedQrImg) {
              drawRoundedBox(ctx, W - 216, y + 10, 154, 154, 12, '#ffffff', '#e2e8f0', 1);
              ctx.drawImage(loadedQrImg, W - 212, y + 14, 146, 146);
            }
            drawPosterFooter(ctx, W, H, th, 'Trân trọng cảm ơn Quý phụ huynh đã đồng hành cùng lớp học!');
          } else {
            drawPosterFooter(ctx, W, H, th, 'Trân trọng cảm ơn Quý phụ huynh đã đồng hành cùng lớp học!');
          }
          syncCanvasToImg(canvas, previewImg);
        }

        bindPngThemeBar(root, (th) => drawCard(th));

        const bindOpt = (id, key) => {
          root.querySelector(id)?.addEventListener('change', (e) => {
            opts[key] = e.target.checked;
            saveOpts();
            drawCard();
          });
        };
        bindOpt('#rc-opt-att', 'showAttendance');
        bindOpt('#rc-opt-abs', 'showAbsenceDetails');
        bindOpt('#rc-opt-score', 'showScores');
        bindOpt('#rc-opt-fee', 'showTuition');
        bindOpt('#rc-opt-qr', 'showQr');
        root.querySelector('#rc-note')?.addEventListener('input', (e) => {
          teacherNote = e.target.value;
          drawCard();
        });

        drawCard();
        if (bank && qrAmt > 0) {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => { loadedQrImg = img; drawCard(); };
          img.src = buildVietQrUrl(bank, qrAmt, info);
        }

        const rcFilename = `PhieuBao_${removeDiacritics(st.fullName).replace(/\s+/g, '_')}.png`;
        root.querySelector('#rc-close')?.addEventListener('click', close);
        root.querySelector('#rc-copy-text')?.addEventListener('click', () => {
          copyText(buildStudentSummaryText()).then(() => showToast('Đã copy tin nhắn theo đúng các mục đã chọn!'));
        });
        root.querySelector('#rc-download')?.addEventListener('click', () => {
          shareOrDownloadCanvasPng(canvas, rcFilename, `Phiếu báo — ${st.fullName}`);
        });
        root.querySelector('#rc-copy')?.addEventListener('click', () => {
          copyCanvasPngSmart(canvas, rcFilename);
        });
        root.querySelector('#rc-send-zalo')?.addEventListener('click', () => {
          sendCanvasPngToZalo(canvas, rcFilename, `Gửi Phiếu báo — ${st.fullName}`, {
            student: st,
            messageText: buildStudentSummaryText()
          });
        });
      }
    });
  }

  // ===== 3. SỔ NHẬT KÝ THU TIỀN & CHI PHÍ LỚP HỌC (ADMIN ONLY) =====
  function openPaymentLogModal() {
    if (!global.Store.isAdmin()) return;
    let activeTab = 'income'; // 'income' | 'expense'
    let roleFilter = 'all';
    let monthFilter = 'all';
    let groupFilter = 'all';

    const getLogMonthKey = (l) => {
      const iso = l.timeIso || l.timestamp;
      if (iso) {
        const d = new Date(iso);
        if (!Number.isNaN(d.getTime())) {
          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        }
      }
      const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(l.dateStr || ''));
      if (m) return `${m[3]}-${String(Number(m[2])).padStart(2, '0')}`;
      return '';
    };

    const formatMonthLabel = (mk) => {
      const [y, m] = mk.split('-');
      return `Tháng ${Number(m)}/${y}`;
    };

    function renderLogBody() {
      const allLogs = global.Store.data.paymentLogs || [];
      const allExpenses = global.Store.data.expenses || [];
      const monthSet = new Set();
      const now = new Date();
      const curMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      monthSet.add(curMonthKey);
      allLogs.forEach((l) => { const mk = getLogMonthKey(l); if (mk) monthSet.add(mk); });
      allExpenses.forEach((e) => { const mk = getLogMonthKey(e); if (mk) monthSet.add(mk); });
      (global.Store.data.sessions || []).forEach((s) => { const mk = getLogMonthKey(s); if (mk) monthSet.add(mk); });
      const months = Array.from(monthSet).sort((a, b) => b.localeCompare(a));
      const groups = global.Store.data.groups || [];

      const logs = allLogs.filter((l) => {
        if (roleFilter !== 'all' && l.collectorRole !== roleFilter) return false;
        if (monthFilter !== 'all' && getLogMonthKey(l) !== monthFilter) return false;
        if (groupFilter !== 'all' && l.groupCode !== groupFilter) return false;
        return true;
      });
      const total = logs.reduce((a, l) => a + (Number(l.amount) || 0), 0);
      const cash = logs.filter((l) => /tiền mặt|tm/i.test(l.method)).reduce((a, l) => a + (Number(l.amount) || 0), 0);
      const transfer = total - cash;

      const filteredExp = allExpenses.filter((e) => monthFilter === 'all' || getLogMonthKey(e) === monthFilter);
      const totalExp = filteredExp.reduce((a, e) => a + (Number(e.amount) || 0), 0);
      const filteredSessions = (global.Store.data.sessions || []).filter((s) => {
        if (monthFilter !== 'all' && getLogMonthKey(s) !== monthFilter) return false;
        if (activeTab === 'income' && groupFilter !== 'all' && s.groupCode !== groupFilter) return false;
        return true;
      });
      const earnedIncome = filteredSessions.reduce((acc, s) => {
        const res = global.Store.calcSessionEarnedIncome(s);
        return acc + (res ? res.earned : 0);
      }, 0);
      const earnedNet = earnedIncome - totalExp;

      const tabHeader = `
        <div class="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200/80">
          <div class="grid grid-cols-2 sm:inline-flex w-full sm:w-auto rounded-full bg-teal-900/10 p-1 text-xs font-bold gap-1">
            <button type="button" data-pl-tab="income" class="px-3.5 py-1.5 rounded-full transition ${activeTab === 'income' ? 'theme-accent-btn shadow-xs' : 'text-teal-950/75 hover:text-teal-950'}">Sổ thu (${allLogs.length})</button>
            <button type="button" data-pl-tab="expense" class="px-3.5 py-1.5 rounded-full transition ${activeTab === 'expense' ? 'bg-rose-600 text-white shadow-xs' : 'text-teal-950/75 hover:text-teal-950'}">Chi &amp; Lãi (${allExpenses.length})</button>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 text-xs w-full sm:w-auto">
            <select id="pl-month" class="flex-1 sm:flex-none h-9 px-3 rounded-full border border-slate-200 bg-white text-xs font-bold text-slate-700">
              <option value="all" ${monthFilter === 'all' ? 'selected' : ''}>Tất cả các tháng</option>
              ${months.map((mk) => `<option value="${esc(mk)}" ${monthFilter === mk ? 'selected' : ''}>${esc(formatMonthLabel(mk))}</option>`).join('')}
            </select>
            ${activeTab === 'income' ? `
              <select id="pl-group" class="flex-1 sm:flex-none h-9 px-3 rounded-full border border-slate-200 bg-white text-xs font-bold text-slate-700">
                <option value="all" ${groupFilter === 'all' ? 'selected' : ''}>Tất cả các nhóm</option>
                ${groups.map((g) => `<option value="${esc(g.code)}" ${groupFilter === g.code ? 'selected' : ''}>${esc(g.name || ('Nhóm ' + g.code))}</option>`).join('')}
              </select>
            ` : ''}
          </div>
        </div>
      `;

      if (activeTab === 'expense') {
        return `
          <div class="space-y-3 text-xs">
            ${tabHeader}
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 tabular-nums">
              <div style="--card-tint: #6366f1;" class="glass-tint-card p-3"><div class="text-[11px] text-indigo-800 font-bold">Thu nhập dạy (${filteredSessions.length}b)</div><div class="text-sm font-bold text-indigo-950 mt-0.5">${global.Store.formatMoney(earnedIncome)}</div></div>
              <div style="--card-tint: #059669;" class="glass-tint-card p-3"><div class="text-[11px] text-emerald-800 font-bold">Thực thu dòng tiền</div><div class="text-sm font-bold text-emerald-900 mt-0.5">${global.Store.formatMoney(total)}</div></div>
              <div style="--card-tint: #e11d48;" class="glass-tint-card p-3"><div class="text-[11px] text-rose-700 font-bold">Tổng chi phí</div><div class="text-sm font-bold text-rose-700 mt-0.5">${global.Store.formatMoney(totalExp)}</div></div>
              <div style="--card-tint: #0d9488;" class="glass-tint-card p-3"><div class="text-[11px] text-teal-800 font-bold">Thu nhập ròng</div><div class="text-sm font-bold ${earnedNet >= 0 ? 'text-emerald-700' : 'text-rose-600'} mt-0.5">${global.Store.formatMoney(earnedNet)}</div></div>
            </div>
            <form id="exp-add-form" class="ios-inset-list p-3 grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
              <div class="sm:col-span-3">
                <label class="block text-[11px] font-bold text-slate-600 mb-0.5">Loại chi</label>
                <select name="category" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold">
                  <option value="In ấn / Photo">In ấn / Photo</option>
                  <option value="Thuê phòng / Điện nước">Thuê phòng / Điện nước</option>
                  <option value="Trả trợ giảng">Trả trợ giảng</option>
                  <option value="Thiết bị / Bút phấn">Thiết bị / Bút phấn</option>
                  <option value="Khác">Khác</option>
                </select>
              </div>
              <div class="sm:col-span-4">
                <label class="block text-[11px] font-bold text-slate-600 mb-0.5">Nội dung chi *</label>
                <input name="title" required placeholder="VD: Photo đề cương HK1..." class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs" />
              </div>
              <div class="sm:col-span-2">
                <label class="block text-[11px] font-bold text-slate-600 mb-0.5">Số tiền (VNĐ) *</label>
                <input name="amount" type="number" min="1000" step="10000" required placeholder="200000" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-rose-700" />
              </div>
              <div class="sm:col-span-3 flex gap-1.5">
                <input name="dateIso" type="date" value="${esc(isoToday(0))}" class="flex-1 min-w-0 px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-[11px] font-bold" />
                <button type="submit" class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shrink-0">+ Chi</button>
              </div>
            </form>
            ${filteredExp.length === 0 ? '<p class="text-sm text-slate-400 py-6 text-center">Chưa có khoản chi nào trong khoảng thời gian này.</p>' : `
              <div class="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                ${filteredExp.map((e) => `
                  <div class="p-2.5 flex flex-wrap items-center justify-between gap-2 bg-white">
                    <div>
                      <span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold mr-1">${esc(e.category)}</span>
                      <span class="font-bold text-slate-900">${esc(e.title)}</span>
                      <div class="text-[11px] text-slate-400 mt-0.5">${esc(e.dateStr)}</div>
                    </div>
                    <div class="flex items-center gap-2 shrink-0">
                      <span class="font-bold text-rose-600">-${global.Store.formatMoney(e.amount)}</span>
                      <button type="button" data-exp-del="${esc(e.id)}" class="px-2 py-1 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-700 text-[11px] font-bold">Xóa</button>
                    </div>
                  </div>
                `).join('')}
              </div>
            `}
          </div>
        `;
      }

      return `
        <div class="space-y-3">
          ${tabHeader}
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
              <button type="button" data-pl-f="all" class="px-3 py-1 rounded-lg ${roleFilter === 'all' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-500'}">Tất cả</button>
              <button type="button" data-pl-f="assistant" class="px-3 py-1 rounded-lg ${roleFilter === 'assistant' ? 'bg-white text-amber-700 shadow-xs' : 'text-slate-500'}">Trợ giảng thu</button>
              <button type="button" data-pl-f="admin" class="px-3 py-1 rounded-lg ${roleFilter === 'admin' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-500'}">Giáo viên thu</button>
            </div>
            <div class="text-xs text-slate-500">Thu nhập buổi (${filteredSessions.length}b): <b class="theme-accent-text">${global.Store.formatMoney(earnedIncome)}</b> · Chi phí: <b class="text-rose-600">${global.Store.formatMoney(totalExp)}</b> · Ròng: <b class="text-emerald-700">${global.Store.formatMoney(earnedNet)}</b></div>
          </div>

          <div class="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span class="font-bold text-slate-700">Có <b>${logs.length}</b> giao dịch${monthFilter !== 'all' ? ` trong <b>${esc(formatMonthLabel(monthFilter))}</b>` : ''}${groupFilter !== 'all' ? ` · Nhóm <b>${esc(groupFilter)}</b>` : ''}</span>
            <div class="flex flex-wrap items-center gap-3">
              <span>Tổng: <b class="text-emerald-700 text-sm">${global.Store.formatMoney(total)}</b></span>
              <span>Tiền mặt: <b class="text-slate-800">${global.Store.formatMoney(cash)}</b></span>
              <span>CK: <b class="text-blue-700">${global.Store.formatMoney(transfer)}</b></span>
            </div>
          </div>

          ${logs.length === 0 ? '<p class="text-sm text-slate-400 py-6 text-center">Không có giao dịch thu tiền nào khớp bộ lọc.</p>' : `
            <div class="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              ${logs.slice(0, 150).map((l) => `
                <div class="p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs bg-white">
                  <div>
                    <span class="font-bold text-slate-900">${esc(l.studentName)}</span>
                    <span class="text-slate-400 ml-1">(${esc(l.groupCode)} · ${esc(l.periodName)})</span>
                    <div class="text-[11px] text-slate-500">${esc(l.dateStr)} · Người thu: <b class="${l.collectorRole === 'assistant' ? 'text-amber-700' : 'text-blue-700'}">${esc(l.collectorName)}</b></div>
                  </div>
                  <div class="flex items-center gap-2.5 shrink-0">
                    <div class="text-right">
                      <div class="font-bold text-emerald-700">${global.Store.formatMoney(l.amount)}</div>
                      <div class="text-[10px] text-slate-400">${esc(l.method)}</div>
                    </div>
                    <button type="button" data-pl-undo="${esc(l.id)}" data-pl-name="${esc(l.studentName)}" data-pl-amt="${Number(l.amount) || 0}" class="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold" title="Hoàn tác giao dịch này (trừ lại tiền cho HS & xóa dòng log)">Hoàn tác</button>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      `;
    }

    openModal({
      title: 'Sổ Thu – Chi & Đối soát lớp học',
      size: 'lg',
      bodyHtml: `<div id="pl-root">${renderLogBody()}</div>`,
      onMount: (root) => {
        const rerender = () => {
          root.querySelector('#pl-root').innerHTML = renderLogBody();
          bind();
        };
        const bind = () => {
          root.querySelectorAll('[data-pl-tab]').forEach((b) => b.addEventListener('click', () => {
            activeTab = b.dataset.plTab;
            rerender();
          }));
          root.querySelectorAll('[data-pl-f]').forEach((b) => b.addEventListener('click', () => {
            roleFilter = b.dataset.plF;
            rerender();
          }));
          root.querySelector('#pl-month')?.addEventListener('change', (e) => {
            monthFilter = e.target.value;
            rerender();
          });
          root.querySelector('#pl-group')?.addEventListener('change', (e) => {
            groupFilter = e.target.value;
            rerender();
          });
          root.querySelector('#exp-add-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const rec = global.Store.addExpense({
              category: fd.get('category'),
              title: fd.get('title'),
              amount: Number(fd.get('amount')) || 0,
              dateStr: isoToVN(fd.get('dateIso') || isoToday(0))
            });
            if (rec) {
              showToast(`Đã ghi nhận khoản chi "${rec.title}"!`);
              rerender();
            } else {
              showToast('Vui lòng nhập nội dung và số tiền hợp lệ.', 'error');
            }
          });
          root.querySelectorAll('[data-exp-del]').forEach((b) => b.addEventListener('click', () => {
            const id = b.dataset.expDel;
            confirmModal({
              title: 'Xóa khoản chi này?',
              message: 'Khoản chi sẽ bị xóa khỏi Sổ Thu–Chi và tính lại thực lãi.',
              confirmText: 'Xóa',
              danger: true,
              onConfirm: () => {
                global.Store.deleteExpense(id);
                showToast('Đã xóa khoản chi.', 'info');
                rerender();
              }
            });
          }));
          root.querySelectorAll('[data-pl-undo]').forEach((b) => b.addEventListener('click', () => {
            const logId = b.dataset.plUndo;
            const stName = b.dataset.plName;
            const amt = Number(b.dataset.plAmt) || 0;
            confirmModal({
              title: `Hoàn tác giao dịch của ${stName}?`,
              message: `Hệ thống sẽ khôi phục lại số tiền học phí trước giao dịch (${global.Store.formatMoney(amt)}) của học sinh ${stName} và xóa dòng này khỏi Sổ thu tiền.`,
              confirmText: 'Hoàn tác ngay',
              danger: true,
              onConfirm: () => {
                if (global.Store.undoPaymentLog(logId)) {
                  showToast(`Đã hoàn tác giao dịch của ${stName}!`, 'info');
                  rerender();
                } else {
                  showToast('Không thể hoàn tác giao dịch này.', 'error');
                }
              }
            });
          }));
        };
        bind();
      }
    });
  }

  // ===== TRANG TOÀN MÀN HÌNH: THỜI KHÓA BIỂU TUẦN (TAB LỊCH DẠY) =====
  function buildWeeklyScheduleData(weekOffset = 0) {
    const parseStartMin = (slotStr) => {
      const m = /(\d{1,2})\s*[hH:]\s*(\d{0,2})/.exec(String(slotStr || ''));
      if (!m) return 18 * 60;
      return Number(m[1]) * 60 + Number(m[2] || 0);
    };
    const getSlotTheme = (slotStr) => {
      const min = parseStartMin(slotStr);
      if (min < 12 * 60) {
        return { min, label: 'Sáng', cardCls: 'bg-amber-50/85 border-amber-300 hover:border-amber-500', titleCls: 'text-amber-900', badgeCls: 'bg-amber-100 text-amber-800' };
      }
      if (min < 17 * 60) {
        return { min, label: 'Chiều', cardCls: 'bg-emerald-50/85 border-emerald-300 hover:border-emerald-500', titleCls: 'text-emerald-900', badgeCls: 'bg-emerald-100 text-emerald-800' };
      }
      if (min < 19 * 60 + 15) {
        return { min, label: 'Tối', cardCls: 'bg-blue-50/85 border-blue-300 hover:border-blue-500', titleCls: 'text-blue-900', badgeCls: 'bg-blue-100 text-blue-800' };
      }
      return { min, label: 'Ca muộn', cardCls: 'bg-violet-50/85 border-violet-300 hover:border-violet-500', titleCls: 'text-violet-900', badgeCls: 'bg-violet-100 text-violet-800' };
    };
    const dated = (global.Store.data.sessions || [])
      .map((s) => ({ ...s, dt: global.Store.parseVNDate(s.dateStr) }))
      .filter((s) => s.dt);
    const todayNow = new Date();
    const todayKey = `${todayNow.getFullYear()}-${todayNow.getMonth()}-${todayNow.getDate()}`;
    const anchor = new Date(todayNow.getFullYear(), todayNow.getMonth(), todayNow.getDate());
    const day = anchor.getDay();
    const diffToMon = (day === 0 ? -6 : 1 - day) + weekOffset * 7;
    const mon = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + diffToMon);
    const labels = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
    const days = Array.from({ length: 7 }, (_, i) => {
      const dt = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i);
      const dateIso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      const isToday = `${dt.getFullYear()}-${dt.getMonth()}-${dt.getDate()}` === todayKey;
      const actuals = dated
        .filter((s) => s.dt.getFullYear() === dt.getFullYear() && s.dt.getMonth() === dt.getMonth() && s.dt.getDate() === dt.getDate())
        .map((s) => ({ kind: 'actual', session: s, groupCode: s.groupCode, slotTxt: shiftLabel(s.timeSlot || s.shift) }));
      const actualGroupSet = new Set(actuals.map((x) => x.groupCode));
      const cancelledList = (global.Store.data.cancelledSessions || [])
        .filter((c) => {
          const cDt = global.Store.parseVNDate(c.dateStr);
          return cDt && cDt.getFullYear() === dt.getFullYear() && cDt.getMonth() === dt.getMonth() && cDt.getDate() === dt.getDate();
        })
        .map((c) => ({ kind: 'cancelled', off: c, groupCode: c.groupCode, slotTxt: c.timeSlot || '17:00 - 19:00' }));
      const cancelledGroupSet = new Set(cancelledList.map((x) => x.groupCode));
      const planned = [];
      (global.Store.data.groups || []).forEach((g) => {
        if (actualGroupSet.has(g.code) || cancelledGroupSet.has(g.code)) return;
        const daySlots = global.Store.getGroupSlotsForDow(g.code, dt.getDay());
        daySlots.forEach((sl) => {
          planned.push({ kind: 'planned', group: g, groupCode: g.code, slotTxt: sl });
        });
      });
      const list = [...actuals, ...cancelledList, ...planned].sort((a, b) => parseStartMin(a.slotTxt) - parseStartMin(b.slotTxt));
      return { label: labels[i], dateText: `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}`, dateIso, isToday, list };
    });
    return { mon, days, getSlotTheme, wkRange: `${days[0].dateText} — ${days[6].dateText}/${mon.getFullYear()}` };
  }

  function renderWeeklySchedulePage(weekOffset = 0) {
    const { days, getSlotTheme, wkRange } = buildWeeklyScheduleData(weekOffset);
    const isAdmin = global.Store.isAdmin();
    const getGroupActiveCount = (gc) => (global.Store.data.students || []).filter((s) => s.groupCode === gc && s.status === 'active').length;
    return `
      <div class="space-y-3">
        <!-- BANNER LỊCH DẠY TUẦN CỐ ĐỊNH KHI CUỘN (CHUẨN iOS 27) -->
        <div class="wkp-fixed-banner">
          <div class="card-pro overflow-hidden shadow-sm">
            <div class="theme-hero-head px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-white">
              <div class="flex items-center gap-2.5 min-w-0">
                <button type="button" data-action="open-home" class="h-9 px-3 rounded-full ios27-spring bg-white/95 text-slate-900 hover:bg-white text-xs font-bold inline-flex items-center gap-1 shadow-xs shrink-0 whitespace-nowrap" title="Quay lại Trang chủ">
                  <i data-lucide="chevron-left" class="w-4 h-4 -ml-0.5"></i><span>Quay lại</span>
                </button>
                <div class="min-w-0">
                  <h1 class="text-base sm:text-lg font-bold text-white leading-tight truncate">Lịch dạy tuần</h1>
                  <p class="text-xs text-white/85 mt-0.5 truncate">Tuần ${esc(wkRange)}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="wkp-scroll-body space-y-3">
        <!-- THANH ĐIỀU HƯỚNG TUẦN & CÔNG CỤ VIÊN THUỐC iOS 27 -->
        <div class="ios-inset-list p-3 space-y-2.5">
          <div class="grid grid-cols-3 gap-1 p-1 rounded-full bg-teal-900/10">
            <button type="button" id="wkp-prev" class="h-8 px-2 rounded-full ios27-spring text-xs font-bold text-slate-700 hover:bg-white/80 inline-flex items-center justify-center w-full whitespace-nowrap transition">← Trước</button>
            <button type="button" id="wkp-now" class="h-8 px-2 rounded-full ios27-spring theme-accent-btn shadow-xs text-xs font-bold inline-flex items-center justify-center w-full whitespace-nowrap transition">Tuần này</button>
            <button type="button" id="wkp-next" class="h-8 px-2 rounded-full ios27-spring text-xs font-bold text-slate-700 hover:bg-white/80 inline-flex items-center justify-center w-full whitespace-nowrap transition">Sau →</button>
          </div>
          <div class="grid ${isAdmin ? 'grid-cols-3' : 'grid-cols-2'} gap-2">
            <button type="button" id="wkp-pdf" class="h-9 px-3 rounded-full ios27-spring bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold inline-flex items-center justify-center w-full whitespace-nowrap transition">PDF / In A4</button>
            <button type="button" id="wkp-open-modal" class="h-9 px-3 rounded-full ios27-spring bg-emerald-50 text-emerald-800 border border-emerald-200/90 hover:bg-emerald-100 text-xs font-bold inline-flex items-center justify-center w-full whitespace-nowrap transition">Ảnh PNG</button>
            ${isAdmin ? `<button type="button" id="wkp-edit-all" class="h-9 px-3 rounded-full ios27-spring bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold shadow-xs inline-flex items-center justify-center w-full whitespace-nowrap transition">✎ Sửa TKB</button>` : ''}
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
          ${days.map((d, dIdx) => `
            <div ${d.isToday ? 'style="--card-tint: #0284c7;"' : ''} class="${dIdx < 4 ? 'lg:col-span-3' : 'lg:col-span-4'} ${d.isToday ? 'glass-tint-card' : 'ios-inset-list'} overflow-hidden">
              <div class="px-3.5 py-2.5 flex items-center justify-between border-b border-slate-200/70 text-xs">
                <span class="font-bold ${d.isToday ? 'theme-accent-text' : 'text-slate-900'} inline-flex items-center gap-1.5">
                  ${d.isToday ? '<span class="w-2 h-2 rounded-full theme-accent-bar"></span>' : ''}
                  <span>${d.label}${d.isToday ? ' · Hôm nay' : ''}</span>
                </span>
                <span class="tabular-nums ${d.isToday ? 'theme-accent-text font-bold' : 'text-slate-500 font-semibold'}">${d.dateText}</span>
              </div>
              <div class="p-2.5">
                ${d.list.length === 0 ? '<div class="px-1 py-2 text-xs text-slate-400">Trống lịch</div>' : `
                  <div class="space-y-2">
                    ${d.list.map((item) => {
                      const th = getSlotTheme(item.slotTxt);
                      const grpObj = item.group || global.Store.getGroup(item.groupCode || (item.session && item.session.groupCode) || (item.off && item.off.groupCode));
                      const barColor = (grpObj && grpObj.color) || '#0d9488';
                      if (item.kind === 'actual') {
                        const s = item.session;
                        const hsCnt = getGroupActiveCount(s.groupCode);
                        return `
                          <button type="button" data-wkp-att="${esc(s.id)}" class="w-full text-left p-2.5 rounded-2xl border transition text-xs flex items-stretch gap-2.5 ios27-spring ${th.cardCls}">
                            <span class="w-1 rounded-full shrink-0" style="background:${barColor}"></span>
                            <div class="min-w-0 flex-1">
                              <div class="flex items-center justify-between gap-1.5">
                                <span class="font-bold truncate ${th.titleCls}">✓ Nhóm ${esc(s.groupCode)} · B${s.sessionNumber}${s.isMakeup ? ' (Bù)' : ''}</span>
                                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${th.badgeCls}">${th.label}</span>
                              </div>
                              <div class="text-[11.5px] text-slate-600 mt-0.5 font-medium tabular-nums">${esc(item.slotTxt)} · <b>${hsCnt} HS</b></div>
                            </div>
                          </button>
                        `;
                      }
                      if (item.kind === 'cancelled') {
                        const c = item.off;
                        return `
                          <button type="button" data-wkp-off="${esc(c.id)}" class="w-full text-left p-2.5 rounded-2xl border border-rose-200 bg-rose-50/70 hover:border-rose-400 transition text-xs flex items-stretch gap-2.5 ios27-spring">
                            <span class="w-1 rounded-full bg-rose-500 shrink-0"></span>
                            <div class="min-w-0 flex-1">
                              <div class="flex items-center justify-between gap-1.5">
                                <span class="font-bold text-rose-800 line-through truncate">Nhóm ${esc(c.groupCode)}</span>
                                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 shrink-0">Nghỉ nhóm</span>
                              </div>
                              <div class="text-[11.5px] text-rose-700/80 mt-0.5 truncate">${esc(c.reason || item.slotTxt)}</div>
                            </div>
                          </button>
                        `;
                      }
                      const hsCntP = getGroupActiveCount(item.groupCode);
                      return `
                        <div class="p-2.5 rounded-2xl border border-dashed transition text-xs flex items-stretch gap-2.5 ${th.cardCls}">
                          <span class="w-1 rounded-full opacity-75 shrink-0" style="background:${barColor}"></span>
                          <div class="min-w-0 flex-1">
                            <button type="button" data-wkp-new-grp="${esc(item.groupCode)}" data-wkp-date="${esc(d.dateIso)}" data-wkp-slot="${esc(item.slotTxt)}" class="w-full text-left">
                              <div class="flex items-center justify-between gap-1.5">
                                <span class="font-bold truncate ${th.titleCls}">${esc(item.group.name)}</span>
                                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${th.badgeCls}">${th.label}</span>
                              </div>
                              <div class="text-[11.5px] text-slate-600 font-medium mt-0.5 tabular-nums">${esc(item.slotTxt)} · <b>${hsCntP} HS</b></div>
                            </button>
                            <div class="flex items-center justify-between gap-2 mt-2 pt-1.5 border-t border-slate-200/60">
                              <button type="button" data-wkp-new-grp="${esc(item.groupCode)}" data-wkp-date="${esc(d.dateIso)}" data-wkp-slot="${esc(item.slotTxt)}" class="text-[11px] font-bold theme-accent-text hover:underline">+ Điểm danh</button>
                              <button type="button" data-wkp-cancel-grp="${esc(item.groupCode)}" data-wkp-date="${esc(d.dateIso)}" data-wkp-slot="${esc(item.slotTxt)}" class="px-2.5 py-0.5 rounded-full bg-white/85 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10.5px] font-bold">Báo nghỉ</button>
                            </div>
                          </div>
                        </div>
                      `;
                    }).join('')}
                  </div>
                `}
              </div>
            </div>
          `).join('')}
        </div>
        ${isAdmin ? `
          <div class="flex justify-end pt-1">
            <button type="button" id="wkp-reinfer" class="h-9 px-3.5 rounded-full ios27-spring border border-indigo-200 bg-indigo-50/70 theme-accent-text hover:bg-indigo-100 text-xs font-bold shrink-0 transition">↻ Tự suy TKB từ buổi gần nhất</button>
          </div>
        ` : ''}
        </div>
      </div>
    `;
  }

  function bindWeeklySchedulePage(root, weekOffset, onChangeOffset) {
    if (!root) return;
    root.querySelector('#wkp-prev')?.addEventListener('click', () => onChangeOffset(weekOffset - 1));
    root.querySelector('#wkp-now')?.addEventListener('click', () => onChangeOffset(0));
    root.querySelector('#wkp-next')?.addEventListener('click', () => onChangeOffset(weekOffset + 1));
    root.querySelector('#wkp-open-modal')?.addEventListener('click', () => {
      const { mon, days, wkRange } = buildWeeklyScheduleData(weekOffset);
      openPngExportPreviewModal({
        title: `Ảnh Thời khóa biểu tuần (${wkRange})`,
        filename: `TKB_Tuan_${days[0].dateText.replace('/', '-')}_${mon.getFullYear()}.png`,
        draw: (canvas, th) => {
          const W = 960;
          const colW = (W - 72 - 36) / 4;
          const calcRowH = (slice) => 52 + Math.max(1, ...slice.map((d) => d.list.length)) * 56 + 14;
          const r1H = calcRowH(days.slice(0, 4));
          const r2H = calcRowH(days.slice(4, 7));
          const H = Math.max(480, 148 + r1H + 16 + r2H + 56);
          const ctx = initHiDpiCanvas(canvas, W, H);
          drawPosterHeader(ctx, W, th, {
            badge: 'LỊCH GIẢNG DẠY HÀNG TUẦN',
            title: `THỜI KHÓA BIỂU TUẦN — ${getBrandName()}`,
            subtitle: `Tuần ${wkRange}  ·  Năm học ${global.Store.data.termName}`,
            height: 126
          });
          const drawDayCard = (d, bx, by, bw, bh) => {
            drawRoundedBox(ctx, bx, by, bw, bh, 14, d.isToday ? th.softBg : '#f8fafc', d.isToday ? th.accent : '#e2e8f0', d.isToday ? 2 : 1.5, true);
            ctx.fillStyle = d.isToday ? th.accentDark : '#0f172a';
            ctx.font = '700 15px "Be Vietnam Pro", system-ui, sans-serif';
            ctx.fillText(`${d.label}`, bx + 14, by + 27);
            ctx.fillStyle = d.isToday ? th.accent : '#64748b';
            ctx.font = '700 13px "Be Vietnam Pro", system-ui, sans-serif';
            const dtW = ctx.measureText(d.dateText).width;
            ctx.fillText(d.dateText, bx + bw - 14 - dtW, by + 27);
            ctx.strokeStyle = d.isToday ? th.softBd : '#e2e8f0';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(bx + 12, by + 38);
            ctx.lineTo(bx + bw - 12, by + 38);
            ctx.stroke();
            if (d.list.length === 0) {
              ctx.fillStyle = '#94a3b8';
              ctx.font = '500 13px "Be Vietnam Pro", system-ui, sans-serif';
              ctx.fillText('Trống lịch', bx + 14, by + 64);
            } else {
              d.list.forEach((it, idx) => {
                const iy = by + 48 + idx * 56;
                const isOff = it.kind === 'cancelled';
                const bg = isOff ? '#fff1f2' : (it.kind === 'actual' ? '#ecfdf5' : '#ffffff');
                const bd = isOff ? '#fecdd3' : (it.kind === 'actual' ? '#a7f3d0' : '#cbd5e1');
                drawRoundedBox(ctx, bx + 10, iy, bw - 20, 48, 10, bg, bd, 1.2);
                ctx.fillStyle = isOff ? '#be123c' : (it.kind === 'actual' ? '#047857' : '#0f172a');
                ctx.font = '700 14px "Be Vietnam Pro", system-ui, sans-serif';
                const headTxt = isOff ? `Nghỉ: Nhóm ${it.groupCode}` : (it.kind === 'actual' ? `✓ Nhóm ${it.groupCode} · B${it.session.sessionNumber}` : `Nhóm ${it.groupCode}`);
                ctx.fillText(headTxt, bx + 18, iy + 20);
                ctx.fillStyle = isOff ? '#9f1239' : '#475569';
                ctx.font = '600 12px "Be Vietnam Pro", system-ui, sans-serif';
                ctx.fillText(isOff ? (it.off.reason || it.slotTxt).slice(0, 24) : it.slotTxt, bx + 18, iy + 39);
              });
            }
          };
          days.slice(0, 4).forEach((d, i) => drawDayCard(d, 36 + i * (colW + 12), 144, colW, r1H));
          days.slice(4, 7).forEach((d, i) => drawDayCard(d, 36 + i * (colW + 12), 144 + r1H + 16, colW, r2H));
          drawPosterFooter(ctx, W, H, th, `Cập nhật ngày ${isoToVN(isoToday(0))} — ${getBrandName()}`);
        }
      });
    });
    root.querySelector('#wkp-reinfer')?.addEventListener('click', () => {
      confirmModal({
        title: 'Tự suy lại TKB từ các buổi gần nhất?',
        message: 'Hệ thống sẽ đọc 10 buổi dạy chính gần nhất của từng nhóm để cập nhật lại Thứ & Khung giờ cố định cho cả 7 nhóm.',
        confirmText: 'Cập nhật TKB',
        danger: false,
        onConfirm: () => {
          const cnt = global.Store.reInferAllWeeklySchedules(10);
          showToast(`Đã suy luận và cập nhật TKB cho ${cnt} nhóm từ dữ liệu thực tế.`);
          onChangeOffset(weekOffset);
        }
      });
    });
    root.querySelector('#wkp-edit-all')?.addEventListener('click', () => openEditAllWeeklySchedulesModal(() => onChangeOffset(weekOffset)));
    root.querySelector('#wkp-pdf')?.addEventListener('click', () => {
      const { days, wkRange } = buildWeeklyScheduleData(weekOffset);
      const html = `
        <div class="doc-head">
          <h1>THỜI KHÓA BIỂU TUẦN (${esc(wkRange)})</h1>
          <p>${esc(getBrandName())} · Năm học ${esc(global.Store.data.termName)} · In ngày ${esc(isoToVN(isoToday(0)))}</p>
        </div>
        <table>
          <thead><tr>${days.map((d) => `<th style="width:14.28%">${esc(d.label)}<br><small>${esc(d.dateText)}</small></th>`).join('')}</tr></thead>
          <tbody><tr>
            ${days.map((d) => `<td style="vertical-align:top;padding:8px">${d.list.length === 0 ? '<span style="color:#94a3b8">Trống lịch</span>' : d.list.map((it) => {
              if (it.kind === 'cancelled') return `<div style="margin-bottom:6px;padding:6px;border:1px solid #fecdd3;background:#fff1f2;border-radius:6px"><b style="color:#be123c;text-decoration:line-through">Nhóm ${esc(it.groupCode)}</b><div style="font-size:11px;color:#9f1239">Nghỉ: ${esc(it.off.reason || it.slotTxt)}</div></div>`;
              const head = it.kind === 'actual' ? `✓ Nhóm ${it.groupCode} (B${it.session.sessionNumber})` : `Nhóm ${it.groupCode}`;
              return `<div style="margin-bottom:6px;padding:6px;border:1px solid #cbd5e1;background:${it.kind === 'actual' ? '#ecfdf5' : '#f8fafc'};border-radius:6px"><b>${esc(head)}</b><div style="font-size:11px;color:#475569">${esc(it.slotTxt)}</div></div>`;
            }).join('')}</td>`).join('')}
          </tr></tbody>
        </table>
      `;
      openA4PrintWindow(`Thời khóa biểu tuần ${wkRange}`, html, true);
    });
    root.querySelectorAll('[data-wkp-att]').forEach((b) => b.addEventListener('click', () => openAttendanceModal(b.dataset.wkpAtt)));
    root.querySelectorAll('[data-wkp-off]').forEach((b) => b.addEventListener('click', () => openCancelledSessionDetailModal(b.dataset.wkpOff)));
    root.querySelectorAll('[data-wkp-new-grp]').forEach((b) => b.addEventListener('click', () => openNewSessionModal(b.dataset.wkpNewGrp, b.dataset.wkpDate, b.dataset.wkpSlot)));
    root.querySelectorAll('[data-wkp-cancel-grp]').forEach((b) => b.addEventListener('click', () => openCancelSessionModal(b.dataset.wkpCancelGrp, b.dataset.wkpDate, b.dataset.wkpSlot)));
  }

  // ===== TRANG TOÀN MÀN HÌNH: TÌM NHANH HỌC SINH (TAB TÌM HS) =====
  function renderGlobalSearchPage(initialQuery = '') {
    const allSt = global.Store.data.students || [];
    const total = allSt.length;
    const activeCnt = allSt.filter((s) => s.status === 'active').length;
    const owingCnt = allSt.filter((s) => s.status === 'active' && (Number(global.Store.getStudentTuitionSummary(s).remainingByPeriods) || 0) > 0).length;
    return `
      <div class="gsp-mobile-shell">
        <div class="gsp-fixed-head space-y-2">
          <!-- ĐẦU TRANG TỐI GIẢN KIỂU DANH BẠ iOS 27 -->
          <div class="px-1 flex items-center justify-between gap-2">
            <div class="flex items-baseline gap-2 min-w-0">
              <h1 class="text-[20px] font-bold text-slate-900 tracking-[-0.02em] leading-tight truncate">Tất cả HS</h1>
              <span id="gsp-meta" class="text-xs font-semibold text-slate-500 truncate">${activeCnt} HS</span>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button type="button" id="gsp-sort" class="h-7 px-2.5 rounded-full bg-white/90 border border-slate-200/90 hover:bg-slate-50 text-[11px] font-bold text-slate-700 whitespace-nowrap shadow-xs">Sắp: A–Z</button>
              <button type="button" data-action="open-home" class="hidden sm:inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-white/90 border border-slate-200/90 text-xs font-bold text-slate-700 shrink-0">← Trang chủ</button>
            </div>
          </div>

          <!-- THANH TÌM KIẾM VIÊN THUỐC KÍNH LỎNG (ỔN ĐỊNH 100% VỚI BÀN PHÍM iOS) -->
          <div class="gsp-search-pill">
            <i data-lucide="search" class="w-4 h-4 text-slate-500 shrink-0"></i>
            <input id="gsp-input" type="text" value="${esc(initialQuery)}" placeholder="Tìm kiếm tên, SĐT, nhóm..." autocomplete="off" />
            <button type="button" id="gsp-clear" class="${initialQuery ? '' : 'hidden'} w-7 h-7 rounded-full bg-slate-200/80 hover:bg-slate-300/80 text-slate-600 inline-flex items-center justify-center text-xs font-bold shrink-0" title="Xóa nhanh">✕</button>
          </div>

          <!-- LỌC NHANH VIÊN THUỐC GỌN KÈM SỐ ĐẾM -->
          <div class="grid grid-cols-3 gap-1 p-1 rounded-full bg-teal-900/10 tabular-nums" id="gsp-filters">
            <button type="button" data-gsp-filter="all" class="py-1.5 px-1.5 rounded-full text-[11.5px] font-bold transition text-teal-950/75 hover:text-teal-950 w-full whitespace-nowrap">Tất cả (${total})</button>
            <button type="button" data-gsp-filter="active" class="py-1.5 px-1.5 rounded-full text-[11.5px] font-bold transition theme-accent-btn shadow-sm w-full whitespace-nowrap">Đang học (${activeCnt})</button>
            <button type="button" data-gsp-filter="owing" class="py-1.5 px-1.5 rounded-full text-[11.5px] font-bold transition text-teal-950/75 hover:text-teal-950 w-full whitespace-nowrap">Thiếu HP (${owingCnt})</button>
          </div>
        </div>

        <div class="gsp-scroll-body">
          <div id="gsp-results" class="space-y-2"></div>
        </div>
        <div id="gsp-az-rail" class="gsp-az-rail hidden"></div>
      </div>
    `;
  }

  function bindGlobalSearchPage(root, uiState, onJumpGroup) {
    const inp = root?.querySelector('#gsp-input');
    const clearBtn = root?.querySelector('#gsp-clear');
    const resBox = root?.querySelector('#gsp-results');
    const metaEl = root?.querySelector('#gsp-meta');
    const filterWrap = root?.querySelector('#gsp-filters');
    const sortBtn = root?.querySelector('#gsp-sort');
    const azRail = root?.querySelector('#gsp-az-rail');
    if (!inp || !resBox || !metaEl) return;
    const allStudents = global.Store.data.students || [];
    let filterMode = (uiState && uiState.globalSearchFilter) || 'active';
    const SORT_CYCLE = ['name', 'group', 'debt'];
    const SORT_LABELS = { name: 'Sắp: A–Z', group: 'Sắp: Nhóm', debt: 'Sắp: Nợ nhiều' };
    let sortMode = (uiState && uiState.globalSearchSort) || 'name';
    const syncSortBtn = () => {
      if (sortBtn) sortBtn.textContent = SORT_LABELS[sortMode] || 'Sắp: A–Z';
    };
    const getGivenName = (full) => {
      const parts = String(full || '').trim().split(/\s+/);
      return parts.length ? parts[parts.length - 1] : '';
    };
    const getInitials = (full) => {
      const parts = String(full || '').trim().split(/\s+/).filter(Boolean);
      if (parts.length === 0) return '?';
      if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
      return (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase();
    };
    const getSectionLetter = (full) => {
      const gn = getGivenName(full);
      if (!gn) return '#';
      const first = gn[0].toUpperCase();
      if (first === 'Đ') return 'Đ';
      const base = removeDiacritics(first).toUpperCase();
      return /^[A-Z]$/.test(base) ? base : '#';
    };

    const syncFilterBtns = () => {
      if (!filterWrap) return;
      filterWrap.querySelectorAll('[data-gsp-filter]').forEach((b) => {
        const on = b.dataset.gspFilter === filterMode;
        b.className = on
          ? 'py-1.5 px-1.5 rounded-full text-[11.5px] font-bold transition theme-accent-btn shadow-sm w-full whitespace-nowrap'
          : 'py-1.5 px-1.5 rounded-full text-[11.5px] font-bold transition text-teal-950/75 hover:text-teal-950 w-full whitespace-nowrap';
      });
    };

    const highlightMatch = (text, rawQuery) => {
      const s = String(text || '');
      const q = String(rawQuery || '').trim();
      if (!q) return esc(s);
      const qNorm = removeDiacritics(q).toLowerCase();
      if (!qNorm) return esc(s);
      const normChars = [];
      const origIdx = [];
      for (let i = 0; i < s.length; i++) {
        const ch = removeDiacritics(s[i]).toLowerCase();
        for (let k = 0; k < ch.length; k++) {
          normChars.push(ch[k]);
          origIdx.push(i);
        }
      }
      const normStr = normChars.join('');
      const tokens = qNorm.split(/\s+/).filter(Boolean);
      const ranges = [];
      if (tokens.length >= 2) {
        // Tô sáng từng từ khớp ở đầu từ (vd "Nguyễn An" tô sáng cả "Nguyễn" và "An")
        const wordRe = /\S+/g;
        let m;
        while ((m = wordRe.exec(normStr)) !== null) {
          const w = m[0];
          const matchedTk = tokens.find((tk) => w.startsWith(tk));
          if (matchedTk) {
            const startOrig = origIdx[m.index];
            const endOrig = origIdx[m.index + matchedTk.length - 1] + 1;
            ranges.push([startOrig, endOrig]);
          }
        }
      } else {
        let from = 0;
        while (from <= normStr.length - qNorm.length) {
          const pos = normStr.indexOf(qNorm, from);
          if (pos === -1) break;
          const startOrig = origIdx[pos];
          const endOrig = origIdx[pos + qNorm.length - 1] + 1;
          ranges.push([startOrig, endOrig]);
          from = pos + qNorm.length;
        }
      }
      if (!ranges.length) return esc(s);
      ranges.sort((a, b) => a[0] - b[0]);
      const merged = [];
      for (const [st, en] of ranges) {
        if (merged.length && st <= merged[merged.length - 1][1]) {
          merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], en);
        } else {
          merged.push([st, en]);
        }
      }
      let out = '';
      let cursor = 0;
      for (const [st, en] of merged) {
        if (st > cursor) out += esc(s.slice(cursor, st));
        out += `<mark class="search-hl">${esc(s.slice(st, en))}</mark>`;
        cursor = en;
      }
      if (cursor < s.length) out += esc(s.slice(cursor));
      return out;
    };

    const renderResults = () => {
      if (clearBtn) clearBtn.classList.toggle('hidden', !(inp.value || '').length);
      const rawQ = (inp.value || '').trim();
      if (uiState) {
        uiState.globalSearchQuery = inp.value || '';
        uiState.globalSearchFilter = filterMode;
      }
      const q = rawQ.toLowerCase();
      const qNorm = removeDiacritics(rawQ).toLowerCase();
      const byStatus = allStudents.filter((s) => {
        if (filterMode === 'active') return s.status === 'active';
        if (filterMode === 'owing') return s.status === 'active' && (Number(global.Store.getStudentTuitionSummary(s).remainingByPeriods) || 0) > 0;
        return true;
      });
      const qTokens = qNorm.split(/\s+/).filter(Boolean);
      const matchedRaw = !q
        ? byStatus
        : byStatus.filter((s) => {
            const nameNorm = removeDiacritics(s.fullName || '').toLowerCase();
            const metaHay = removeDiacritics([s.studentCode, s.groupCode, s.schoolClass, s.school, s.phone1, s.phone2, s.studentPhone, s.fatherPhone, s.motherPhone, s.guardianPhone].join(' ')).toLowerCase();
            if (qTokens.length >= 2) {
              const nameWords = nameNorm.split(/\s+/).filter(Boolean);
              // Khớp theo ranh giới từ liên tiếp trên tên (vd "an an" khớp "Nguyễn An An", không cắt ngang "Tuấn Anh")
              const seqMatch = nameWords.some((_, idx) => {
                if (idx + qTokens.length > nameWords.length) return false;
                return qTokens.every((tk, k) => nameWords[idx + k].startsWith(tk));
              });
              if (seqMatch) return true;
              // Hoặc mọi từ đều khớp đầu một từ bất kỳ trong tên (hỗ trợ gõ "Nguyễn An")
              const used = new Set();
              const allWordStart = qTokens.every((tk) => {
                const pos = nameWords.findIndex((w, i) => !used.has(i) && w.startsWith(tk));
                if (pos === -1) return false;
                used.add(pos);
                return true;
              });
              if (allWordStart) return true;
              return metaHay.includes(qNorm);
            }
            const hay = `${nameNorm} ${metaHay}`;
            return hay.includes(qNorm) || String(s.fullName || '').toLowerCase().includes(q);
          });
      const matched = matchedRaw.slice().sort((a, b) => {
        if (sortMode === 'group') {
          const gc = String(a.groupCode || '').localeCompare(String(b.groupCode || ''), 'vi');
          if (gc !== 0) return gc;
        } else if (sortMode === 'debt') {
          const da = a.status === 'active' ? (Number(global.Store.getStudentTuitionSummary(a).remainingByPeriods) || 0) : -1;
          const db = b.status === 'active' ? (Number(global.Store.getStudentTuitionSummary(b).remainingByPeriods) || 0) : -1;
          if (db !== da) return db - da;
        }
        const na = getGivenName(a.fullName).localeCompare(getGivenName(b.fullName), 'vi');
        if (na !== 0) return na;
        return String(a.fullName || '').localeCompare(String(b.fullName || ''), 'vi');
      });
      if (uiState) uiState.globalSearchSort = sortMode;
      syncSortBtn();
      metaEl.textContent = q ? `${matched.length} kết quả` : `${matched.length} HS`;
      if (matched.length === 0) {
        if (azRail) azRail.classList.add('hidden');
        resBox.innerHTML = `<div class="p-6 text-center text-xs text-slate-500 bg-white rounded-2xl border border-slate-200">Không tìm thấy học sinh nào phù hợp.</div>`;
        return;
      }
      const grpColorMap = new Map((global.Store.data.groups || []).map((g) => [g.code, g.color || '#0d9488']));
      const renderRow = (s) => {
        const sum = global.Store.getStudentTuitionSummary(s);
        const dropped = s.status === 'dropped';
        const remPer = Math.max(0, Number(sum.remainingByPeriods) || 0);
        const gColor = dropped ? '#94a3b8' : (grpColorMap.get(s.groupCode) || '#0d9488');
        const shortRem = remPer >= 1000000
          ? `${(remPer / 1000000).toFixed(remPer % 1000000 === 0 ? 0 : 2).replace(/\.?0+$/, '').replace('.', ',')}tr`
          : `${Math.round(remPer / 1000)}k`;
        return `
          <button type="button" data-gs-view="${esc(s.id)}" class="ios-list-row ${dropped ? 'opacity-65' : ''}">
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="gsp-avatar" style="--av-c:${gColor}">${esc(getInitials(s.fullName))}</span>
              <div class="min-w-0">
                <div class="font-bold text-[16.5px] leading-snug tracking-[-0.01em] text-slate-900 truncate">${highlightMatch(s.fullName, rawQ)}</div>
                <div class="flex items-center gap-1.5 mt-0.5 text-[11px] text-slate-500">
                  <span class="font-bold theme-accent-text">${esc(s.groupCode)}</span>
                  ${s.schoolClass ? `<span>· ${highlightMatch(s.schoolClass, rawQ)}</span>` : ''}
                  ${dropped ? '<span class="text-slate-400">· Đã nghỉ</span>' : ''}
                </div>
              </div>
            </div>
            <div class="flex items-center gap-1 shrink-0 tabular-nums">
              ${!dropped && remPer > 0
                ? `<span class="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10.5px] font-bold whitespace-nowrap">Thiếu ${shortRem}</span>`
                : ''}
              <span class="ios-chevron">›</span>
            </div>
          </button>
        `;
      };

      const recentHtml = (() => {
        if (q) return '';
        try {
          const ids = JSON.parse(localStorage.getItem('ql_recent_stu_v1') || '[]');
          if (!Array.isArray(ids) || ids.length === 0) return '';
          const recents = ids.map((id) => allStudents.find((s) => s.id === id)).filter(Boolean);
          if (recents.length === 0) return '';
          return `
            <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 pr-6">
              <span class="text-[11px] font-bold text-slate-500 shrink-0 pl-1">Gần đây:</span>
              ${recents.map((s) => `
                <button type="button" data-gs-view="${esc(s.id)}" class="h-7 px-2.5 rounded-full ios27-spring bg-white/90 border border-slate-200/90 text-[11.5px] font-bold text-slate-800 inline-flex items-center gap-1 shrink-0 whitespace-nowrap shadow-xs">
                  <span class="truncate max-w-[130px]">${esc(s.fullName)}</span>
                  <span class="text-[10px] theme-accent-text">${esc(s.groupCode)}</span>
                </button>
              `).join('')}
            </div>
          `;
        } catch { return ''; }
      })();

      const useAZ = sortMode === 'name' && !q && matched.length >= 12;
      if (useAZ) {
        const groupsAZ = new Map();
        matched.forEach((s) => {
          const lt = getSectionLetter(s.fullName);
          if (!groupsAZ.has(lt)) groupsAZ.set(lt, []);
          groupsAZ.get(lt).push(s);
        });
        const letters = [...groupsAZ.keys()];
        resBox.innerHTML = recentHtml + `<div class="ios-inset-list">` + letters.map((lt) => `
          <div id="gsp-sec-${esc(lt)}" class="gsp-sec-head">${esc(lt)}</div>
          ${groupsAZ.get(lt).map(renderRow).join('')}
        `).join('') + `</div>`;
        if (azRail) {
          azRail.innerHTML = letters.map((lt) => `<button type="button" data-az="${esc(lt)}" class="gsp-az-btn">${esc(lt)}</button>`).join('');
          azRail.classList.remove('hidden');
        }
      } else {
        if (azRail) azRail.classList.add('hidden');
        resBox.innerHTML = recentHtml + `<div class="ios-inset-list">` + matched.map(renderRow).join('') + `</div>`;
      }
      if (global.lucide) global.lucide.createIcons();
    };
    const jumpToLetter = (lt) => {
      if (!lt) return;
      const sec = document.getElementById(`gsp-sec-${lt}`);
      if (sec) sec.scrollIntoView({ behavior: 'auto', block: 'start' });
    };
    azRail?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-az]');
      if (b) jumpToLetter(b.dataset.az);
    });
    azRail?.addEventListener('touchmove', (e) => {
      if (!e.touches || !e.touches.length) return;
      const t = e.touches[0];
      const el = document.elementFromPoint(t.clientX, t.clientY);
      const b = el && el.closest ? el.closest('[data-az]') : null;
      if (b) jumpToLetter(b.dataset.az);
    }, { passive: true });

    resBox.addEventListener('click', (e) => {
      const jBtn = e.target.closest('[data-gs-jump]');
      if (jBtn) {
        if (typeof onJumpGroup === 'function') onJumpGroup(jBtn.dataset.gsJump, jBtn.dataset.gsName);
        return;
      }
      const payBtn = e.target.closest('[data-gs-pay]');
      if (payBtn) {
        const st = allStudents.find((x) => x.id === payBtn.dataset.gsPay);
        if (st) openQuickMoneyModal(st.id);
        return;
      }
      const qrBtn = e.target.closest('[data-gs-qr]');
      if (qrBtn) return openVietQrModal(qrBtn.dataset.gsQr);
      const editBtn = e.target.closest('[data-gs-edit]');
      if (editBtn) return openStudentModal(editBtn.dataset.gsEdit);
      const vBtn = e.target.closest('[data-gs-view]');
      if (vBtn) return openStudentDetailModal(vBtn.dataset.gsView, 'summary');
      const zBtn = e.target.closest('[data-gs-zalo]');
      if (zBtn) {
        const st = allStudents.find((x) => x.id === zBtn.dataset.gsZalo);
        if (st) openZaloRecipientPicker(st, '', `Nhắn tin Zalo — ${st.fullName}`);
      }
    });

    clearBtn?.addEventListener('click', () => {
      inp.value = '';
      renderResults();
      inp.focus();
    });
    filterWrap?.addEventListener('click', (e) => {
      const fb = e.target.closest('[data-gsp-filter]');
      if (!fb) return;
      filterMode = fb.dataset.gspFilter || 'all';
      syncFilterBtns();
      renderResults();
    });
    inp.addEventListener('focus', () => {
      if (window.innerWidth < 1024) {
        setTimeout(() => {
          if (window.scrollY > 0) window.scrollTo(0, 0);
        }, 80);
      }
    });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        inp.blur();
      }
    });
    // Vuốt lên bất kỳ đâu trên vùng kết quả (kể cả khoảng trống dưới DS ngắn) để tự ẩn bàn phím ngay
    const shell = root.querySelector('.gsp-mobile-shell') || resBox;
    let gspTouchY = 0;
    let gspTouchValid = false;
    shell.addEventListener('touchstart', (e) => {
      gspTouchValid = false;
      if (document.activeElement !== inp) return;
      if (e.target === inp || (e.target && e.target.closest && e.target.closest('.gsp-search-pill'))) return;
      if (e.touches && e.touches.length === 1) {
        gspTouchY = e.touches[0].clientY;
        gspTouchValid = true;
      }
    }, { passive: true });
    shell.addEventListener('touchmove', (e) => {
      if (!gspTouchValid || document.activeElement !== inp) return;
      if (!e.touches || e.touches.length !== 1) return;
      const dy = gspTouchY - e.touches[0].clientY; // vuốt lên: dy > 0
      if (dy >= 10 || Math.abs(dy) >= 18) {
        gspTouchValid = false;
        inp.blur();
      }
    }, { passive: true });
    inp.addEventListener('input', renderResults);
    sortBtn?.addEventListener('click', () => {
      const nextIdx = (SORT_CYCLE.indexOf(sortMode) + 1) % SORT_CYCLE.length;
      sortMode = SORT_CYCLE[nextIdx];
      renderResults();
    });
    syncFilterBtns();
    renderResults();
  }

  // ===== 4. THỜI KHÓA BIỂU TUẦN (THỨ 2 -> CN, PHÂN 4 MÀU SÁNG / CHIỀU / TỐI / CA MUỘN) =====
  function openWeeklyScheduleModal(weekOffset = 0) {
    const parseStartMin = (slotStr) => {
      const m = /(\d{1,2})\s*[hH:]\s*(\d{0,2})/.exec(String(slotStr || ''));
      if (!m) return 18 * 60;
      return Number(m[1]) * 60 + Number(m[2] || 0);
    };
    const getSlotTheme = (slotStr) => {
      const min = parseStartMin(slotStr);
      if (min < 12 * 60) {
        return {
          min,
          label: 'Sáng',
          cardCls: 'bg-amber-50/85 border-amber-300 hover:border-amber-500',
          titleCls: 'text-amber-900',
          badgeCls: 'bg-amber-100 text-amber-800'
        };
      }
      if (min < 17 * 60) {
        return {
          min,
          label: 'Chiều',
          cardCls: 'bg-emerald-50/85 border-emerald-300 hover:border-emerald-500',
          titleCls: 'text-emerald-900',
          badgeCls: 'bg-emerald-100 text-emerald-800'
        };
      }
      if (min < 19 * 60 + 15) {
        return {
          min,
          label: 'Tối',
          cardCls: 'bg-blue-50/85 border-blue-300 hover:border-blue-500',
          titleCls: 'text-blue-900',
          badgeCls: 'bg-blue-100 text-blue-800'
        };
      }
      return {
        min,
        label: 'Ca muộn',
        cardCls: 'bg-violet-50/85 border-violet-300 hover:border-violet-500',
        titleCls: 'text-violet-900',
        badgeCls: 'bg-violet-100 text-violet-800'
      };
    };

    const dated = (global.Store.data.sessions || [])
      .map((s) => ({ ...s, dt: global.Store.parseVNDate(s.dateStr) }))
      .filter((s) => s.dt);
    const todayNow = new Date();
    const todayKey = `${todayNow.getFullYear()}-${todayNow.getMonth()}-${todayNow.getDate()}`;
    const anchor = new Date(todayNow.getFullYear(), todayNow.getMonth(), todayNow.getDate());
    const day = anchor.getDay();
    const diffToMon = (day === 0 ? -6 : 1 - day) + weekOffset * 7;
    const mon = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + diffToMon);
    const labels = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];

    const groupMatchesDow = (label, dow) => {
      const s = String(label || '').toLowerCase();
      if (!s) return false;
      if (dow === 0) return /\bcn\b|chủ nhật|chu nhat/.test(s);
      const vnNum = dow + 1;
      return new RegExp(`(?:^|[^0-9])${vnNum}(?:$|[^0-9])`).test(s);
    };

    const days = Array.from({ length: 7 }, (_, i) => {
      const dt = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i);
      const dateIso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      const isToday = `${dt.getFullYear()}-${dt.getMonth()}-${dt.getDate()}` === todayKey;
      const actuals = dated
        .filter((s) => s.dt.getFullYear() === dt.getFullYear() && s.dt.getMonth() === dt.getMonth() && s.dt.getDate() === dt.getDate())
        .map((s) => ({ kind: 'actual', session: s, groupCode: s.groupCode, slotTxt: shiftLabel(s.timeSlot || s.shift) }));

      const actualGroupSet = new Set(actuals.map((x) => x.groupCode));
      const cancelledList = (global.Store.data.cancelledSessions || [])
        .filter((c) => {
          const cDt = global.Store.parseVNDate(c.dateStr);
          return cDt && cDt.getFullYear() === dt.getFullYear() && cDt.getMonth() === dt.getMonth() && cDt.getDate() === dt.getDate();
        })
        .map((c) => ({ kind: 'cancelled', off: c, groupCode: c.groupCode, slotTxt: c.timeSlot || '17:00 - 19:00' }));
      const cancelledGroupSet = new Set(cancelledList.map((x) => x.groupCode));

      const planned = [];
      (global.Store.data.groups || []).forEach((g) => {
        if (actualGroupSet.has(g.code) || cancelledGroupSet.has(g.code)) return;
        const daySlots = global.Store.getGroupSlotsForDow(g.code, dt.getDay());
        daySlots.forEach((sl) => {
          planned.push({ kind: 'planned', group: g, groupCode: g.code, slotTxt: sl });
        });
      });

      const list = [...actuals, ...cancelledList, ...planned].sort((a, b) => parseStartMin(a.slotTxt) - parseStartMin(b.slotTxt));
      return { label: labels[i], dateText: `${dt.getDate()}/${dt.getMonth() + 1}`, dateIso, isToday, list };
    });

    openModal({
      title: `Thời khóa biểu tuần (${days[0].dateText} — ${days[6].dateText}/${mon.getFullYear()})`,
      size: 'lg',
      bodyHtml: `
        <div class="space-y-3">
          <div class="space-y-2">
            <div class="grid grid-cols-3 gap-2">
              <button type="button" id="wk-prev" class="h-9 px-2 rounded-xl border border-slate-200 bg-white text-xs font-bold hover:bg-slate-50 inline-flex items-center justify-center w-full truncate">← Tuần trước</button>
              <button type="button" id="wk-cur" class="h-9 px-2 rounded-xl bg-indigo-50 theme-accent-text border border-indigo-200/70 text-xs font-bold inline-flex items-center justify-center w-full truncate">Tuần hiện tại</button>
              <button type="button" id="wk-next" class="h-9 px-2 rounded-xl border border-slate-200 bg-white text-xs font-bold hover:bg-slate-50 inline-flex items-center justify-center w-full truncate">Tuần sau →</button>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px] font-bold">
              <span class="px-2 py-1 rounded-lg bg-amber-100 text-amber-800 border border-amber-200 text-center truncate">Sáng (&lt;12h)</span>
              <span class="px-2 py-1 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-200 text-center truncate">Chiều (12h–17h)</span>
              <span class="px-2 py-1 rounded-lg bg-blue-100 text-blue-800 border border-blue-200 text-center truncate">Tối (17h–19h15)</span>
              <span class="px-2 py-1 rounded-lg bg-violet-100 text-violet-800 border border-violet-200 text-center truncate">Ca muộn (≥19h15)</span>
            </div>
            <div class="grid ${global.Store.isAdmin() ? 'grid-cols-3' : 'grid-cols-2'} gap-2">
              <button type="button" id="wk-png" class="h-9 px-2 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 text-xs font-bold inline-flex items-center justify-center w-full truncate">Ảnh PNG</button>
              <button type="button" id="wk-pdf" class="h-9 px-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold inline-flex items-center justify-center w-full truncate">PDF / In A4</button>
              ${global.Store.isAdmin() ? `<button type="button" id="wk-edit-all" class="h-9 px-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-xs inline-flex items-center justify-center w-full truncate">✎ Sửa TKB</button>` : ''}
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            ${days.map((d) => `
              <div class="rounded-xl border overflow-hidden ${d.isToday ? 'border-indigo-400 bg-indigo-50/30 ring-1 ring-indigo-300' : 'border-slate-200 bg-white'}">
                <div class="px-3 py-2 flex items-center justify-between border-b ${d.isToday ? 'bg-indigo-100/90 border-indigo-200' : 'bg-slate-100/90 border-slate-200'} text-xs">
                  <span class="font-bold ${d.isToday ? 'text-indigo-900' : 'text-slate-800'}">${d.label}${d.isToday ? ' · Hôm nay' : ''}</span>
                  <span class="${d.isToday ? 'theme-accent-text font-bold' : 'text-slate-500 font-semibold'}">${d.dateText}</span>
                </div>
                <div class="p-2.5">
                ${d.list.length === 0 ? '<div class="text-[11px] text-slate-400">Trống lịch</div>' : `
                  <div class="space-y-1.5">
                    ${d.list.map((item) => {
                      const th = getSlotTheme(item.slotTxt);
                      if (item.kind === 'actual') {
                        const s = item.session;
                        return `
                          <button type="button" data-wk-att="${esc(s.id)}" class="w-full text-left p-2 rounded-lg border transition text-xs ${th.cardCls}">
                            <div class="flex items-center justify-between gap-1">
                              <span class="font-bold ${th.titleCls}">✓ Nhóm ${esc(s.groupCode)} · B${s.sessionNumber}${s.isMakeup ? ' (Bù)' : ''}</span>
                              <span class="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${th.badgeCls}">${th.label}</span>
                            </div>
                            <div class="text-[11px] text-slate-600 mt-0.5 font-medium">${esc(item.slotTxt)}</div>
                          </button>
                        `;
                      }
                      if (item.kind === 'cancelled') {
                        const c = item.off;
                        return `
                          <button type="button" data-wk-off="${esc(c.id)}" class="w-full text-left p-2 rounded-lg border border-rose-200 bg-rose-50/70 hover:border-rose-400 transition text-xs">
                            <div class="flex items-center justify-between gap-1">
                              <span class="font-bold text-rose-800 line-through">Nhóm ${esc(c.groupCode)}</span>
                              <span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700 shrink-0">Nghỉ nhóm</span>
                            </div>
                            <div class="text-[11px] text-rose-700/80 mt-0.5 truncate">${esc(c.reason || item.slotTxt)}</div>
                          </button>
                        `;
                      }
                      return `
                        <div class="p-2 rounded-lg border border-dashed transition text-xs ${th.cardCls}">
                          <button type="button" data-wk-new-grp="${esc(item.groupCode)}" data-wk-date="${esc(d.dateIso)}" data-wk-slot="${esc(item.slotTxt)}" class="w-full text-left">
                            <div class="flex items-center justify-between gap-1">
                              <span class="font-bold ${th.titleCls}">${esc(item.group.name)}</span>
                              <span class="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${th.badgeCls}">${th.label}</span>
                            </div>
                            <div class="text-[11px] text-slate-600 font-medium mt-0.5">${esc(item.slotTxt)}</div>
                          </button>
                          <div class="flex items-center justify-between gap-1 mt-1.5 pt-1 border-t border-slate-200/60">
                            <button type="button" data-wk-new-grp="${esc(item.groupCode)}" data-wk-date="${esc(d.dateIso)}" data-wk-slot="${esc(item.slotTxt)}" class="text-[10px] font-bold theme-accent-text hover:underline">+ Điểm danh</button>
                            <button type="button" data-wk-cancel-grp="${esc(item.groupCode)}" data-wk-date="${esc(d.dateIso)}" data-wk-slot="${esc(item.slotTxt)}" class="px-1.5 py-0.5 rounded bg-white/80 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold">Báo nghỉ</button>
                          </div>
                        </div>
                      `;
                    }).join('')}
                  </div>
                `}
                </div>
              </div>
            `).join('')}
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p class="text-[11px] text-slate-400">Viền liền có dấu <b>✓</b> là buổi đã mở (bấm để xem/sửa điểm danh). Viền nét đứt là <b>lịch dự kiến theo thứ</b> (bấm để tạo buổi & điểm danh ngay).</p>
            ${global.Store.isAdmin() ? `
              <button type="button" id="wk-reinfer" class="px-2.5 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 theme-accent-text hover:bg-indigo-100 text-[11px] font-bold shrink-0">↻ Tự suy TKB từ buổi gần nhất</button>
            ` : ''}
          </div>
        </div>
      `,
      onMount: (root) => {
        root.querySelector('#wk-prev')?.addEventListener('click', () => openWeeklyScheduleModal(weekOffset - 1));
        root.querySelector('#wk-cur')?.addEventListener('click', () => openWeeklyScheduleModal(0));
        root.querySelector('#wk-next')?.addEventListener('click', () => openWeeklyScheduleModal(weekOffset + 1));
        root.querySelector('#wk-png')?.addEventListener('click', () => {
          const wkRange = `${days[0].dateText} — ${days[6].dateText}/${mon.getFullYear()}`;
          openPngExportPreviewModal({
            title: `Ảnh Thời khóa biểu tuần (${wkRange})`,
            filename: `TKB_Tuan_${days[0].dateText.replace('/', '-')}_${mon.getFullYear()}.png`,
            draw: (canvas, th) => {
              const W = 960;
              const colW = (W - 72 - 36) / 4;
              const calcRowH = (slice) => {
                const maxItems = Math.max(1, ...slice.map((d) => d.list.length));
                return 52 + maxItems * 56 + 14;
              };
              const r1H = calcRowH(days.slice(0, 4));
              const r2H = calcRowH(days.slice(4, 7));
              const H = Math.max(480, 148 + r1H + 16 + r2H + 56);
              const ctx = initHiDpiCanvas(canvas, W, H);
              drawPosterHeader(ctx, W, th, {
                badge: 'LỊCH GIẢNG DẠY HÀNG TUẦN',
                title: `THỜI KHÓA BIỂU TUẦN — ${getBrandName()}`,
                subtitle: `Tuần ${wkRange}  ·  Năm học ${global.Store.data.termName}`,
                height: 126
              });

              const drawDayCard = (d, bx, by, bw, bh) => {
                drawRoundedBox(ctx, bx, by, bw, bh, 14, d.isToday ? th.softBg : '#f8fafc', d.isToday ? th.accent : '#e2e8f0', d.isToday ? 2 : 1.5, true);
                ctx.fillStyle = d.isToday ? th.accentDark : '#0f172a';
                ctx.font = '700 15px "Be Vietnam Pro", system-ui, sans-serif';
                ctx.fillText(`${d.label}`, bx + 14, by + 27);
                ctx.fillStyle = d.isToday ? th.accent : '#64748b';
                ctx.font = '700 13px "Be Vietnam Pro", system-ui, sans-serif';
                const dtW = ctx.measureText(d.dateText).width;
                ctx.fillText(d.dateText, bx + bw - 14 - dtW, by + 27);

                ctx.strokeStyle = d.isToday ? th.softBd : '#e2e8f0';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(bx + 12, by + 38);
                ctx.lineTo(bx + bw - 12, by + 38);
                ctx.stroke();

                if (d.list.length === 0) {
                  ctx.fillStyle = '#94a3b8';
                  ctx.font = '500 13px "Be Vietnam Pro", system-ui, sans-serif';
                  ctx.fillText('Trống lịch', bx + 14, by + 64);
                } else {
                  d.list.forEach((it, idx) => {
                    const iy = by + 48 + idx * 56;
                    const isOff = it.kind === 'cancelled';
                    const bg = isOff ? '#fff1f2' : (it.kind === 'actual' ? '#ecfdf5' : '#ffffff');
                    const bd = isOff ? '#fecdd3' : (it.kind === 'actual' ? '#a7f3d0' : '#cbd5e1');
                    drawRoundedBox(ctx, bx + 10, iy, bw - 20, 48, 10, bg, bd, 1.2);

                    ctx.fillStyle = isOff ? '#be123c' : (it.kind === 'actual' ? '#047857' : '#0f172a');
                    ctx.font = '700 14px "Be Vietnam Pro", system-ui, sans-serif';
                    const headTxt = isOff
                      ? `Nghỉ: Nhóm ${it.groupCode}`
                      : (it.kind === 'actual' ? `✓ Nhóm ${it.groupCode} · B${it.session.sessionNumber}` : `Nhóm ${it.groupCode}`);
                    ctx.fillText(headTxt, bx + 18, iy + 20);

                    ctx.fillStyle = isOff ? '#9f1239' : '#475569';
                    ctx.font = '600 12px "Be Vietnam Pro", system-ui, sans-serif';
                    ctx.fillText(isOff ? (it.off.reason || it.slotTxt).slice(0, 24) : it.slotTxt, bx + 18, iy + 39);
                  });
                }
              };

              days.slice(0, 4).forEach((d, i) => drawDayCard(d, 36 + i * (colW + 12), 144, colW, r1H));
              days.slice(4, 7).forEach((d, i) => drawDayCard(d, 36 + i * (colW + 12), 144 + r1H + 16, colW, r2H));
              drawPosterFooter(ctx, W, H, th, `Cập nhật ngày ${isoToVN(isoToday(0))} — ${getBrandName()}`);
            }
          });
        });
        root.querySelector('#wk-pdf')?.addEventListener('click', () => {
          const wkRange = `${days[0].dateText} — ${days[6].dateText}/${mon.getFullYear()}`;
          const html = `
            <div class="doc-head">
              <h1>THỜI KHÓA BIỂU TUẦN (${esc(wkRange)})</h1>
              <p>${esc(getBrandName())} · Năm học ${esc(global.Store.data.termName)} · In ngày ${esc(isoToVN(isoToday(0)))}</p>
            </div>
            <table>
              <thead>
                <tr>${days.map((d) => `<th style="width:14.28%">${esc(d.label)}<br><small>${esc(d.dateText)}</small></th>`).join('')}</tr>
              </thead>
              <tbody>
                <tr>
                  ${days.map((d) => `<td style="vertical-align:top;padding:8px">${d.list.length === 0 ? '<span style="color:#94a3b8">Trống lịch</span>' : d.list.map((it) => {
                    if (it.kind === 'cancelled') return `<div style="margin-bottom:6px;padding:6px;border:1px solid #fecdd3;background:#fff1f2;border-radius:6px"><b style="color:#be123c;text-decoration:line-through">Nhóm ${esc(it.groupCode)}</b><div style="font-size:11px;color:#9f1239">Nghỉ: ${esc(it.off.reason || it.slotTxt)}</div></div>`;
                    const head = it.kind === 'actual' ? `✓ Nhóm ${it.groupCode} (B${it.session.sessionNumber})` : `Nhóm ${it.groupCode}`;
                    return `<div style="margin-bottom:6px;padding:6px;border:1px solid #cbd5e1;background:${it.kind === 'actual' ? '#ecfdf5' : '#f8fafc'};border-radius:6px"><b>${esc(head)}</b><div style="font-size:11px;color:#475569">${esc(it.slotTxt)}</div></div>`;
                  }).join('')}</td>`).join('')}
                </tr>
              </tbody>
            </table>
          `;
          openA4PrintWindow(`Thời khóa biểu tuần ${wkRange}`, html, true);
        });
        root.querySelector('#wk-edit-all')?.addEventListener('click', () => openEditAllWeeklySchedulesModal(() => openWeeklyScheduleModal(weekOffset)));
        root.querySelector('#wk-reinfer')?.addEventListener('click', () => {
          confirmModal({
            title: 'Tự suy lại TKB từ các buổi gần nhất?',
            message: 'Hệ thống sẽ đọc 10 buổi dạy chính gần nhất của từng nhóm để cập nhật lại Thứ & Khung giờ cố định cho cả 7 nhóm.',
            confirmText: 'Cập nhật TKB',
            danger: false,
            onConfirm: () => {
              const cnt = global.Store.reInferAllWeeklySchedules(10);
              showToast(`Đã suy luận và cập nhật TKB cho ${cnt} nhóm từ dữ liệu thực tế.`);
              openWeeklyScheduleModal(weekOffset);
            }
          });
        });
        root.querySelectorAll('[data-wk-att]').forEach((b) => b.addEventListener('click', () => openAttendanceModal(b.dataset.wkAtt)));
        root.querySelectorAll('[data-wk-off]').forEach((b) => b.addEventListener('click', () => openCancelledSessionDetailModal(b.dataset.wkOff)));
        root.querySelectorAll('[data-wk-new-grp]').forEach((b) => b.addEventListener('click', () => {
          openNewSessionModal(b.dataset.wkNewGrp, b.dataset.wkDate, b.dataset.wkSlot);
        }));
        root.querySelectorAll('[data-wk-cancel-grp]').forEach((b) => b.addEventListener('click', () => {
          openCancelSessionModal(b.dataset.wkCancelGrp, b.dataset.wkDate, b.dataset.wkSlot);
        }));
      }
    });
  }

  // ===== SỬA TKB TẬP TRUNG CHO TẤT CẢ CÁC NHÓM TRÊN 1 MÀN HÌNH =====
  function openEditAllWeeklySchedulesModal(onAfterSave) {
    if (!global.Store.isAdmin()) return showToast('Chỉ Giáo viên mới được sửa TKB cố định.', 'error');
    const groups = global.Store.data.groups || [];
    const slots = global.Store.data.timeSlots || [];
    const weekDays = [
      { day: 1, label: 'T2' },
      { day: 2, label: 'T3' },
      { day: 3, label: 'T4' },
      { day: 4, label: 'T5' },
      { day: 5, label: 'T6' },
      { day: 6, label: 'T7' },
      { day: 0, label: 'CN' }
    ];
    const extraSlots = [];
    groups.forEach((g) => {
      (Array.isArray(g.weeklySchedule) ? g.weeklySchedule : []).forEach((ws) => {
        if (ws.slot && !slots.includes(ws.slot)) extraSlots.push(ws.slot);
      });
    });
    const allSlotOpts = [...new Set([...slots, ...extraSlots])];

    openModal({
      title: 'Sửa Thời khóa biểu cố định — Tất cả nhóm',
      size: 'lg',
      bodyHtml: `
        <form id="all-tkb-form" class="space-y-3">
          <div style="--card-tint: #0d9488;" class="glass-tint-card flex flex-wrap items-center justify-between gap-2 p-3 text-xs">
            <span class="text-teal-950 font-semibold">Tích chọn các Thứ dạy và chọn Khung giờ riêng cho từng thứ của mỗi nhóm.</span>
            <div class="flex items-center gap-2 shrink-0">
              <button type="button" id="all-tkb-infer" class="px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold">↻ Tự suy từ buổi gần nhất</button>
              <button type="button" id="all-tkb-slots" class="px-3 py-1.5 rounded-full bg-white hover:bg-slate-50 theme-accent-text border border-teal-200 font-bold">Khung giờ</button>
            </div>
          </div>
          <div class="space-y-2.5 max-h-[60vh] overflow-y-auto pr-0.5">
            ${groups.map((g) => {
              const wsMap = new Map();
              (Array.isArray(g.weeklySchedule) ? g.weeklySchedule : []).forEach((ws) => {
                if (!wsMap.has(Number(ws.day))) wsMap.set(Number(ws.day), ws.slot || g.defaultSlot || allSlotOpts[0] || '');
              });
              const gKey = esc(g.code);
              return `
                <div class="ios-inset-list p-3 space-y-2.5" data-tkb-group="${gKey}">
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2 min-w-0">
                      <span class="ios27-group-badge !w-8 !h-8 !rounded-[10px] !text-[11px] tabular-nums" style="--grp-color:${g.color}">${gKey}</span>
                      <span class="font-bold text-sm text-slate-900 truncate">${esc(g.name)}</span>
                    </div>
                    <span class="text-[11px] theme-accent-text font-semibold shrink-0" data-tkb-preview="${gKey}">${esc(g.scheduleLabel || 'Chưa chọn')}</span>
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5">
                    ${weekDays.map((wd) => {
                      const isOn = wsMap.has(wd.day);
                      const curSl = wsMap.get(wd.day) || g.defaultSlot || allSlotOpts[0] || '';
                      return `
                        <div class="tkb-cell px-2.5 py-1.5 rounded-full border ${isOn ? 'border-teal-300 bg-teal-50/50' : 'border-slate-200/80 bg-slate-50/50'} flex items-center gap-1.5">
                          <label class="inline-flex items-center gap-1.5 text-xs font-bold ${isOn ? 'text-teal-900' : 'text-slate-400'} cursor-pointer shrink-0">
                            <input type="checkbox" class="tkb-chk accent-teal-600" data-g="${gKey}" data-day="${wd.day}" ${isOn ? 'checked' : ''} />
                            <span class="w-6">${wd.label}</span>
                          </label>
                          <select class="tkb-sel flex-1 min-w-0 px-2 py-1 rounded-full border border-slate-200 bg-white text-[11px] font-semibold text-slate-800 ${isOn ? '' : 'opacity-40'}" data-g="${gKey}" data-day="${wd.day}" ${isOn ? '' : 'disabled'}>
                            ${allSlotOpts.map((sl) => `<option value="${esc(sl)}" ${sl === curSl ? 'selected' : ''}>${esc(sl)}</option>`).join('')}
                          </select>
                        </div>
                      `;
                    }).join('')}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </form>
      `,
      footerHtml: `<span id="all-tkb-status" class="text-xs font-bold text-emerald-700 mr-auto"></span><button type="button" id="all-tkb-cancel" class="btn-secondary !rounded-full">${typeof onAfterSave === 'function' ? '← TKB tuần' : 'Đóng'}</button><button type="button" id="all-tkb-save" class="btn-primary !rounded-full">Lưu TKB</button>`,
      onMount: (root, close) => {
        const updateGroupPreview = (gCode) => {
          const arr = [];
          weekDays.forEach((wd) => {
            const chk = root.querySelector(`.tkb-chk[data-g="${CSS.escape(gCode)}"][data-day="${wd.day}"]`);
            const sel = root.querySelector(`.tkb-sel[data-g="${CSS.escape(gCode)}"][data-day="${wd.day}"]`);
            if (chk && chk.checked && sel) arr.push({ day: wd.day, slot: sel.value });
          });
          const el = root.querySelector(`[data-tkb-preview="${CSS.escape(gCode)}"]`);
          if (el) el.textContent = global.Store.formatWeeklyScheduleLabel(arr) || 'Chưa chọn';
        };

        root.querySelectorAll('.tkb-cell').forEach((cell) => {
          const chk = cell.querySelector('.tkb-chk');
          const sel = cell.querySelector('.tkb-sel');
          const lbl = cell.querySelector('label');
          const syncStyle = () => {
            const on = chk.checked;
            sel.disabled = !on;
            sel.classList.toggle('opacity-40', !on);
            cell.className = `tkb-cell p-1.5 rounded-lg border ${on ? 'border-indigo-300 bg-indigo-50/40' : 'border-slate-200/80 bg-slate-50/40'} flex items-center gap-1.5`;
            if (lbl) lbl.className = `inline-flex items-center gap-1.5 text-xs font-bold ${on ? 'text-indigo-900' : 'text-slate-400'} cursor-pointer shrink-0`;
            updateGroupPreview(chk.dataset.g);
          };
          chk?.addEventListener('change', syncStyle);
          sel?.addEventListener('change', () => updateGroupPreview(sel.dataset.g));
        });

        root.querySelector('#all-tkb-slots')?.addEventListener('click', () => {
          openManageTimeSlotsModal(() => openEditAllWeeklySchedulesModal(onAfterSave));
        });

        root.querySelector('#all-tkb-infer')?.addEventListener('click', () => {
          groups.forEach((g) => {
            const inferred = global.Store.inferGroupWeeklySchedule(g.code, 10);
            if (!inferred || inferred.length === 0) return;
            const infMap = new Map(inferred.map((x) => [Number(x.day), x.slot]));
            weekDays.forEach((wd) => {
              const chk = root.querySelector(`.tkb-chk[data-g="${CSS.escape(g.code)}"][data-day="${wd.day}"]`);
              const sel = root.querySelector(`.tkb-sel[data-g="${CSS.escape(g.code)}"][data-day="${wd.day}"]`);
              if (!chk || !sel) return;
              const on = infMap.has(wd.day);
              chk.checked = on;
              if (on) {
                const targetSlot = infMap.get(wd.day);
                if (targetSlot && !Array.from(sel.options).some((o) => o.value === targetSlot)) {
                  const opt = document.createElement('option');
                  opt.value = targetSlot;
                  opt.textContent = targetSlot;
                  sel.appendChild(opt);
                }
                if (targetSlot) sel.value = targetSlot;
              }
              chk.dispatchEvent(new Event('change'));
            });
          });
          showToast('Đã điền TKB suy ra từ 10 buổi gần nhất cho các nhóm. Kiểm tra rồi bấm "Lưu TKB tất cả nhóm".');
        });

        root.querySelector('#all-tkb-cancel')?.addEventListener('click', () => {
          close();
          if (typeof onAfterSave === 'function') onAfterSave();
        });
        root.querySelector('#all-tkb-save')?.addEventListener('click', () => {
          confirmModal({
            title: 'Lưu Thời khóa biểu cố định?',
            message: `Áp dụng TKB mới cho toàn bộ ${groups.length} nhóm lớp và đồng bộ lên thẻ Hôm nay / Thời khóa biểu tuần.`,
            confirmText: 'Lưu TKB',
            onConfirm: () => {
              const scheduleMap = {};
              groups.forEach((g) => {
                const arr = [];
                weekDays.forEach((wd) => {
                  const chk = root.querySelector(`.tkb-chk[data-g="${CSS.escape(g.code)}"][data-day="${wd.day}"]`);
                  const sel = root.querySelector(`.tkb-sel[data-g="${CSS.escape(g.code)}"][data-day="${wd.day}"]`);
                  if (chk && chk.checked && sel) {
                    arr.push({ day: wd.day, slot: sel.value });
                  }
                });
                scheduleMap[g.code] = arr;
              });
              const cnt = global.Store.updateAllWeeklySchedules(scheduleMap);
              showToast(`Đã lưu Thời khóa biểu cho ${cnt} nhóm!`);
              close();
              if (typeof onAfterSave === 'function') onAfterSave();
            }
          });
        });
      }
    });
  }

  function pickDefaultCollectPeriodId(st) {
    if (!st) return '';
    const gPeriods = global.Store.getGroupPeriods(st.groupCode);
    const allPeriods = global.Store.data.periods || [];
    const list = gPeriods.length > 0 ? gPeriods : allPeriods;
    if (list.length === 0) return '';
    const bds = global.Store.getStudentPeriodBreakdown(st) || [];
    const bdMap = new Map(bds.map((b) => [b.id, b]));
    // 1. Ưu tiên đợt ĐANG MỞ THU đầu tiên mà HS còn thiếu tiền
    const firstOwingOpen = list.find((p) => {
      const bd = bdMap.get(p.id);
      return bd && bd.billingOpen !== false && !bd.missedWholePeriod && !bd.exempt && bd.remainingInPeriod > 0;
    });
    if (firstOwingOpen) return firstOwingOpen.id;
    // 2. Tiếp theo lấy đợt ĐANG MỞ THU gần nhất (tránh nhảy sang đợt mới chưa tích Mở thu HP)
    const openPeriods = list.filter((p) => global.Store.getGroupPeriodConfig(st.groupCode, p).billingOpen !== false);
    if (openPeriods.length > 0) return openPeriods[openPeriods.length - 1].id;
    // 3. Fallback
    return list[0].id;
  }

  function openQuickMoneyModal(studentId, periodId) {
    const st = global.Store.data.students.find((s) => s.id === studentId);
    if (!st) return;
    const resolvedPid = periodId || pickDefaultCollectPeriodId(st);
    const period = (global.Store.data.periods || []).find((p) => p.id === resolvedPid);
    if (!period) return;
    periodId = period.id;
    const groupPeriods = global.Store.getGroupPeriods(st.groupCode);
    const selectablePeriods = groupPeriods.length > 0 ? groupPeriods : (global.Store.data.periods || []);
    const cur = global.Store.getStudentPayment(st, periodId);
    const sum = global.Store.getStudentTuitionSummary(st);
    const periodCfg = global.Store.getStudentPeriodConfig(st, period);
    const grpPeriodCfg = global.Store.getGroupPeriodConfig(st.groupCode, period);
    const isBillingOpen = grpPeriodCfg.billingOpen !== false;
    const periodName = periodCfg.name || period.name;
    const allBreakdown = global.Store.getStudentPeriodBreakdown(st);
    const bdByPid = new Map(allBreakdown.map((x) => [x.id, x]));
    const curIdx = allBreakdown.findIndex((x) => x.id === periodId);
    const priorDebts = curIdx > 0
      ? allBreakdown.slice(0, curIdx).filter((x) => x.billingOpen !== false && !x.missedWholePeriod && !x.exempt && x.remainingInPeriod > 0)
      : [];
    const priorDebtSum = priorDebts.reduce((a, x) => a + x.remainingInPeriod, 0);
    const combinedTotal = priorDebtSum + (periodCfg.expectedPerStudent || 0);
    const remainingBeforeThis = Math.max(0, sum.expectedTotal - (sum.tuitionPaid - (Number(cur.tuitionFee) || 0)));
    const bankLabels = (global.Store.data.bankAccounts || []).map((b) => b.label);
    const methods = [...new Set(['Tiền mặt', 'Chuyển khoản', ...bankLabels, 'Miễn học phí'])];
    const defaultDateIso = cur.paidDate ? vnToIso(cur.paidDate) : isoToday(0);
    const initTuition = cur.amount > 0 ? cur.tuitionFee : (periodCfg.tuitionPerStudent || remainingBeforeThis || 0);
    const initMaterial = cur.amount > 0 ? (cur.materialFee || 0) : (periodCfg.materialFeePerStudent || 0);
    const initOther = cur.amount > 0 ? (cur.otherFee || 0) : (periodCfg.otherFeePerStudent || 0);
    const initOtherNote = cur.amount > 0 ? (cur.otherFeeNote || '') : (periodCfg.otherFeeNote || '');
    const fmtShortM = (v) => v >= 1000000 ? `${(v / 1000000).toFixed(2).replace(/\.?0+$/, '')}Tr` : v >= 1000 ? `${Math.round(v / 1000)}k` : '0';

    openModal({
      title: `Thu tiền ${periodName} — ${st.fullName}`,
      size: 'sm',
      bodyHtml: `
        <form id="qm-form" class="space-y-3">
          ${selectablePeriods.length > 1 ? `
            <div class="p-1.5 rounded-2xl bg-teal-900/8 flex flex-wrap items-center gap-1">
              <span class="text-[10.5px] font-bold text-slate-500 px-1.5">Đợt:</span>
              ${selectablePeriods.map((p) => {
                const on = p.id === periodId;
                const pName = global.Store.getGroupPeriodName(st.groupCode, p);
                const gCfg = global.Store.getGroupPeriodConfig(st.groupCode, p);
                const bd = bdByPid.get(p.id);
                const pay = global.Store.getStudentPayment(st, p.id);
                const paidAmt = Number(pay.amount) || 0;
                let tag = '';
                if (pay.exempt || (bd && bd.exempt)) tag = ' (Miễn)';
                else if (bd && bd.missedWholePeriod && paidAmt === 0) tag = ' (—)';
                else if (gCfg.billingOpen === false && paidAmt === 0) tag = ' (Chưa thu)';
                else if (bd && bd.remainingInPeriod <= 0 && (paidAmt > 0 || (bd.creditFromPrior || 0) > 0 || bd.expectedPerStudent > 0)) tag = ' ✓';
                else if (bd && bd.remainingInPeriod > 0) tag = ` (-${fmtShortM(bd.remainingInPeriod)})`;
                return `<button type="button" data-qm-switch-pid="${esc(p.id)}" class="px-2.5 py-1 rounded-full text-[11px] font-bold transition ${on ? 'theme-accent-btn shadow-xs' : 'bg-white/90 border border-slate-200/80 text-slate-700 hover:bg-white'}">${esc(pName)}${esc(tag)}</button>`;
              }).join('')}
            </div>
          ` : ''}
          ${!isBillingOpen ? `
            <div class="p-2.5 rounded-2xl bg-sky-50/90 border border-sky-200 text-[11px] text-sky-900 flex flex-wrap items-center justify-between gap-2">
              <span>ℹ <b>${esc(periodName)}</b> hiện chưa tích <b>"Mở thu HP"</b> — chỉ nhập nếu phụ huynh chủ động đóng trước.</span>
              ${priorDebts.length > 0 ? `<button type="button" data-qm-switch-pid="${esc(priorDebts[0].id)}" class="px-2.5 py-1 rounded-full bg-emerald-600 text-white font-bold text-[10.5px] shrink-0">→ Thu ${esc(priorDebts[0].name)}</button>` : ''}
            </div>
          ` : ''}
          ${priorDebts.length > 0 ? `
            <div style="--card-tint: #e11d48;" class="glass-tint-card p-3 text-[11px] text-rose-900 space-y-1.5">
              <div class="font-bold">Thiếu đợt cũ (tách riêng, không trộn vào ${esc(periodName)}):</div>
              <div class="space-y-0.5">
                ${priorDebts.map((pd) => `<div class="flex items-center justify-between gap-2"><span>• <b>${esc(pd.name)}</b> (${pd.plannedSessions}b): còn thiếu <b class="text-rose-700">${global.Store.formatMoney(pd.remainingInPeriod)}</b></span><button type="button" data-qm-switch-pid="${esc(pd.id)}" class="text-[10.5px] font-bold text-rose-700 underline shrink-0">Mở đợt này →</button></div>`).join('')}
              </div>
              ${isBillingOpen && periodCfg.expectedPerStudent > 0 ? `
                <div class="pt-1.5 border-t border-rose-200/80 space-y-1.5">
                  <div class="font-bold text-rose-950">Thu gộp 1 lần (${global.Store.formatMoney(combinedTotal)}) — Tự tách sổ ${priorDebts.length + 1} đợt:</div>
                  <div class="grid grid-cols-2 gap-1.5">
                    <button type="button" data-quick-combined="Tiền mặt" class="qm-quick-combined h-8 px-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition">✓ Gộp (Tiền mặt)</button>
                    <button type="button" data-quick-combined="Chuyển khoản" class="qm-quick-combined h-8 px-2.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold transition">✓ Gộp (CK)</button>
                  </div>
                </div>
              ` : ''}
            </div>
          ` : ''}
          ${periodCfg.expectedPerStudent > 0 ? `
            <div style="--card-tint: #059669;" class="glass-tint-card p-3 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <div class="text-[11.5px] font-bold text-emerald-950">Tích nhanh đủ ${esc(periodName)} (${global.Store.formatMoney(periodCfg.expectedPerStudent)})</div>
                <button type="button" id="qm-open-fee-cfg" class="px-2.5 py-0.5 rounded-full bg-white border border-violet-200 text-violet-700 hover:bg-violet-50 text-[10.5px] font-bold shrink-0">Mức riêng</button>
              </div>
              ${periodCfg.customPeriodFee ? `<div class="text-[10.5px] font-semibold text-violet-700">★ Đang dùng số tiền đặt riêng cho đợt này.</div>` : periodCfg.missedBeforeStart > 0 ? `<div class="text-[10.5px] font-semibold text-amber-800">Đã tự trừ ${periodCfg.missedBeforeStart} buổi trước ngày vào học ${esc(st.startDate)} (còn ${periodCfg.plannedSessions}/${periodCfg.groupPlannedSessions} buổi).</div>` : ''}
              <div class="grid grid-cols-2 gap-1.5">
                <button type="button" data-quick-full="Tiền mặt" class="qm-quick-full h-9 px-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-xs">✓ Đủ (Tiền mặt)</button>
                <button type="button" data-quick-full="Chuyển khoản" class="qm-quick-full h-9 px-2.5 rounded-full theme-accent-btn text-xs font-bold transition shadow-xs">✓ Đủ (CK)</button>
              </div>
            </div>
          ` : `
            <div class="p-2.5 rounded-2xl bg-amber-50/90 border border-amber-200 text-[11px] text-amber-900 flex items-center justify-between gap-2">
              <span class="font-semibold">${periodCfg.missedWholePeriod ? `HS vào học từ <b>${esc(st.startDate)}</b> (dự thu đợt này 0 đ).` : `Dự thu đợt này đang là <b>0 đ</b>.`}</span>
              <button type="button" id="qm-open-fee-cfg" class="px-2.5 py-0.5 rounded-full bg-white border border-violet-200 text-violet-700 hover:bg-violet-50 text-[10.5px] font-bold shrink-0">Mức riêng</button>
            </div>
          `}

          <div class="flex flex-wrap gap-1.5">
            ${periodCfg.tuitionPerStudent > 0 ? `<button type="button" data-preset="${periodCfg.tuitionPerStudent}" data-preset-mat="${periodCfg.materialFeePerStudent || 0}" data-preset-oth="${periodCfg.otherFeePerStudent || 0}" class="qm-preset px-3 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-xs font-bold">HP đợt: ${global.Store.formatMoney(periodCfg.tuitionPerStudent)}</button>` : ''}
            ${remainingBeforeThis > 0 ? `<button type="button" data-preset="${remainingBeforeThis}" data-preset-mat="0" data-preset-oth="0" class="qm-preset px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold">Thiếu theo buổi: ${global.Store.formatMoney(remainingBeforeThis)}</button>` : ''}
            <button type="button" data-preset="0" data-preset-zero="1" class="qm-preset px-3 py-1 rounded-full bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-600 text-xs font-bold">0 đ</button>
            ${cur.amount > 0 ? `<button type="button" id="qm-clear-saved" class="px-3 py-1 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold">✕ Xóa đã nộp</button>` : ''}
          </div>

          <!-- Nhập nhanh 1 ô chính, tách photo/phí khác thu gọn -->
          <div class="ios-inset-list p-3.5 space-y-2.5">
            <div>
              <label class="block text-xs font-bold text-slate-600 mb-1">Số tiền thu đợt này (VNĐ)</label>
              <input id="qm-tuition" name="tuitionFee" type="number" step="1000" min="0" value="${initTuition}"
                class="w-full h-11 px-4 rounded-full border border-slate-200 bg-slate-50/80 focus:bg-white text-base font-bold text-emerald-700 tabular-nums outline-none focus:border-teal-500" />
            </div>
            <button type="button" id="qm-toggle-extra" class="text-[11.5px] font-bold text-teal-700 hover:underline">
              ${(initMaterial > 0 || initOther > 0 || initOtherNote) ? '▾ Ẩn tách tiền photo / phí khác' : '+ Tách tiền photo / phí khác (tùy chọn)'}
            </button>
            <div id="qm-extra-wrap" class="${(initMaterial > 0 || initOther > 0 || initOtherNote) ? '' : 'hidden'} space-y-2 pt-1">
              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label class="block text-[11px] font-bold text-slate-600 mb-1">Photo tài liệu</label>
                  <input id="qm-material" name="materialFee" type="number" step="1000" min="0" value="${initMaterial}"
                    class="w-full h-9 px-3 rounded-full border border-slate-200 bg-white text-sm font-bold text-slate-800 tabular-nums" />
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-slate-600 mb-1">Phí khác</label>
                  <input id="qm-other" name="otherFee" type="number" step="1000" min="0" value="${initOther}"
                    class="w-full h-9 px-3 rounded-full border border-slate-200 bg-white text-sm font-bold text-slate-800 tabular-nums" />
                </div>
              </div>
              <input name="otherFeeNote" value="${esc(initOtherNote)}" placeholder="Ghi chú phí khác (VD: Sách bài tập, đề thi thử...)"
                class="w-full h-9 px-3 rounded-full border border-slate-200 bg-white text-xs" />
            </div>
            <div class="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
              <span class="font-bold text-slate-600">Tổng cộng thu đợt này:</span>
              <span id="qm-total-display" class="text-base font-bold text-emerald-700 tabular-nums"></span>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block text-xs font-bold text-slate-600 mb-1">Hình thức</label>
              <select name="method" class="w-full h-10 px-3 rounded-full border border-slate-200 text-xs font-semibold bg-white">
                ${methods.map((m) => `<option value="${esc(m)}" ${(cur.method || 'Tiền mặt') === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}
              </select>
            </div>
            <div class="min-w-0">
              <label class="block text-xs font-bold text-slate-600 mb-1">Ngày nộp</label>
              <input name="paidDateIso" type="date" value="${esc(defaultDateIso)}" class="w-full max-w-full min-w-0 h-10 px-3 rounded-full border border-slate-200 bg-white text-xs font-bold" />
            </div>
          </div>
          <label class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-purple-50 text-xs font-bold text-purple-700 cursor-pointer">
            <input type="checkbox" id="qm-exempt" name="exempt" ${cur.exempt ? 'checked' : ''} /> Miễn học phí đợt này
          </label>
        </form>
      `,
      footerHtml: `
        <button type="button" id="qm-receipt" class="mr-auto btn-soft !rounded-full">🖼 Biên lai</button>
        <button type="button" id="qm-cancel" class="btn-secondary !rounded-full">Đóng</button>
        <button type="button" id="qm-save" class="btn-primary !rounded-full">Lưu &amp; Xong</button>
      `,
      onMount: (root, close) => {
        const refreshTotal = () => {
          const ex = root.querySelector('#qm-exempt').checked;
          const t = Number(root.querySelector('#qm-tuition').value) || 0;
          const m = Number(root.querySelector('#qm-material').value) || 0;
          const o = Number(root.querySelector('#qm-other').value) || 0;
          root.querySelector('#qm-total-display').textContent = ex ? 'Miễn học phí (0 đ)' : global.Store.formatMoney(t + m + o);
        };
        root.querySelectorAll('[data-qm-switch-pid]').forEach((btn) => btn.addEventListener('click', () => {
          const nextPid = btn.dataset.qmSwitchPid;
          if (!nextPid || nextPid === periodId) return;
          close();
          openQuickMoneyModal(st.id, nextPid);
        }));
        root.querySelector('#qm-open-fee-cfg')?.addEventListener('click', () => {
          close();
          openStudentFeeConfigModal(st.id);
        });
        root.querySelector('#qm-toggle-extra')?.addEventListener('click', (e) => {
          const wrap = root.querySelector('#qm-extra-wrap');
          if (!wrap) return;
          const hidden = wrap.classList.toggle('hidden');
          e.currentTarget.textContent = hidden ? '+ Tách tiền photo / phí khác (tùy chọn)' : '▾ Ẩn tách tiền photo / phí khác';
        });
        root.querySelectorAll('#qm-tuition, #qm-material, #qm-other, #qm-exempt').forEach((el) => {
          el.addEventListener('input', refreshTotal);
          el.addEventListener('change', refreshTotal);
        });
        root.querySelectorAll('.qm-preset').forEach((btn) => btn.addEventListener('click', () => {
          root.querySelector('#qm-tuition').value = btn.dataset.preset;
          const matEl = root.querySelector('#qm-material');
          const othEl = root.querySelector('#qm-other');
          const noteEl = root.querySelector('input[name="otherFeeNote"]');
          const exEl = root.querySelector('#qm-exempt');
          if (btn.dataset.presetZero === '1' || Number(btn.dataset.preset) === 0) {
            if (matEl) matEl.value = '0';
            if (othEl) othEl.value = '0';
            if (noteEl) noteEl.value = '';
            if (exEl) exEl.checked = false;
          } else {
            if (matEl && btn.dataset.presetMat !== undefined) matEl.value = btn.dataset.presetMat;
            if (othEl && btn.dataset.presetOth !== undefined) othEl.value = btn.dataset.presetOth;
          }
          refreshTotal();
        }));
        root.querySelector('#qm-clear-saved')?.addEventListener('click', () => {
          global.Store.saveStudentPayment(st.id, periodId, {
            tuitionFee: 0,
            materialFee: 0,
            otherFee: 0,
            otherFeeNote: '',
            method: '',
            exempt: false,
            paidDate: '',
            note: ''
          });
          showToast(`Đã xóa khoản thu ${periodName} của ${st.fullName} (về 0 đ)!`);
          close();
        });
        root.querySelectorAll('.qm-quick-combined').forEach((btn) => btn.addEventListener('click', () => {
          const method = btn.dataset.quickCombined;
          const paidDate = isoToVN(root.querySelector('input[name="paidDateIso"]')?.value || isoToday(0));
          const splitLines = [
            ...priorDebts.map((pd) => `- ${pd.name}: ${global.Store.formatMoney(pd.expectedPerStudent)} (thu phần thiếu ${global.Store.formatMoney(pd.remainingInPeriod)})`),
            `- ${periodName}: ${global.Store.formatMoney(periodCfg.expectedPerStudent)}`
          ].join('\n');
          confirmModal({
            title: `Xác nhận thu gộp & tự tách sổ ${priorDebts.length + 1} đợt?`,
            message: `Học sinh: ${st.fullName}\nHình thức: ${method} · Ngày nộp: ${paidDate}\n\nChi tiết tự động tách riêng từng đợt:\n${splitLines}\n\nTổng cộng thu lần này: ${global.Store.formatMoney(combinedTotal)}`,
            confirmText: '✓ Xác nhận thu gộp',
            onConfirm: () => {
              priorDebts.forEach((pd) => {
                global.Store.saveStudentPayment(st.id, pd.id, {
                  tuitionFee: pd.tuitionPerStudent,
                  materialFee: pd.materialFeePerStudent,
                  otherFee: pd.otherFeePerStudent,
                  otherFeeNote: pd.otherFeeNote || '',
                  method,
                  exempt: false,
                  paidDate,
                  note: `Thu gộp cùng ${periodName}`
                });
              });
              global.Store.saveStudentPayment(st.id, periodId, {
                tuitionFee: periodCfg.tuitionPerStudent,
                materialFee: periodCfg.materialFeePerStudent,
                otherFee: periodCfg.otherFeePerStudent,
                otherFeeNote: periodCfg.otherFeeNote || '',
                method,
                exempt: false,
                paidDate
              });
              const allCollectedIds = [...priorDebts.map((pd) => pd.id), periodId];
              showToast(`Đã thu gộp ${global.Store.formatMoney(combinedTotal)} và tự tách sổ riêng ${allCollectedIds.length} đợt cho ${st.fullName}!`);
              openReceiptModal(st.id, allCollectedIds);
            }
          });
        }));
        root.querySelectorAll('.qm-quick-full').forEach((btn) => btn.addEventListener('click', () => {
          const method = btn.dataset.quickFull;
          root.querySelector('#qm-tuition').value = periodCfg.tuitionPerStudent || 0;
          root.querySelector('#qm-material').value = periodCfg.materialFeePerStudent || 0;
          root.querySelector('#qm-other').value = periodCfg.otherFeePerStudent || 0;
          const noteEl = root.querySelector('input[name="otherFeeNote"]');
          if (noteEl && periodCfg.otherFeeNote) noteEl.value = periodCfg.otherFeeNote;
          const sel = root.querySelector('select[name="method"]');
          if (sel) sel.value = method;
          root.querySelector('#qm-exempt').checked = false;
          refreshTotal();
          const p = readFormPayload();
          confirmModal({
            title: `Xác nhận đã nộp đủ ${periodName}?`,
            message: buildSummaryMsg(p),
            confirmText: 'Xác nhận đã nộp',
            onConfirm: () => {
              global.Store.saveStudentPayment(st.id, periodId, p);
              close();
              showToast(`Đã ghi nhận ${st.fullName} nộp đủ ${periodName} (${method})!`);
            }
          });
        }));
        refreshTotal();

        root.querySelector('#qm-cancel')?.addEventListener('click', close);
        const readFormPayload = () => {
          const fd = new FormData(root.querySelector('#qm-form'));
          const tuitionFee = Number(fd.get('tuitionFee')) || 0;
          const materialFee = Number(fd.get('materialFee')) || 0;
          const otherFee = Number(fd.get('otherFee')) || 0;
          const otherFeeNote = String(fd.get('otherFeeNote') || '').trim();
          const method = fd.get('method') || '';
          const exempt = fd.get('exempt') === 'on' || method === 'Miễn học phí';
          const total = tuitionFee + materialFee + otherFee;
          const paidDate = total > 0 ? isoToVN(fd.get('paidDateIso')) : '';
          return { tuitionFee, materialFee, otherFee, otherFeeNote, method, exempt, paidDate, total };
        };
        const buildSummaryMsg = (p) => {
          if (p.exempt) return `Xác nhận đánh dấu MIỄN HỌC PHÍ (${periodName}) cho ${st.fullName}?`;
          return `Học sinh: ${st.fullName} (${periodName})\nHọc phí: ${global.Store.formatMoney(p.tuitionFee)} · Photo: ${global.Store.formatMoney(p.materialFee)} · Khác: ${global.Store.formatMoney(p.otherFee)}\nTổng cộng: ${global.Store.formatMoney(p.total)}${p.method ? ` (${p.method})` : ''}`;
        };
        root.querySelector('#qm-receipt')?.addEventListener('click', () => {
          const p = readFormPayload();
          confirmModal({
            title: 'Lưu thu tiền & xuất biên lai?',
            message: buildSummaryMsg(p),
            confirmText: 'Lưu & xem biên lai',
            onConfirm: () => {
              global.Store.saveStudentPayment(st.id, periodId, p);
              openReceiptModal(st.id, periodId);
            }
          });
        });
        root.querySelector('#qm-save')?.addEventListener('click', () => {
          const p = readFormPayload();
          confirmModal({
            title: 'Xác nhận lưu thông tin thu tiền?',
            message: buildSummaryMsg(p),
            confirmText: 'Lưu thu tiền',
            onConfirm: () => {
              global.Store.saveStudentPayment(st.id, periodId, p);
              close();
              showToast(`Đã lưu ${periodName} cho ${st.fullName}.`);
            }
          });
        });
      }
    });
  }

  // ===== ẢNH BIÊN LAI XÁC NHẬN ĐÃ NỘP TIỀN — HỖ TRỢ CẢ 1 ĐỢT VÀ THU GỘP NHIỀU ĐỢT (GỬI ZALO) =====
  function openReceiptModal(studentId, periodIdOrIds) {
    const st = global.Store.data.students.find((s) => s.id === studentId);
    if (!st) return;
    const rawIds = Array.isArray(periodIdOrIds) ? periodIdOrIds : [periodIdOrIds];
    const items = rawIds
      .map((pid) => {
        const period = (global.Store.data.periods || []).find((p) => p.id === pid);
        if (!period) return null;
        return {
          period,
          name: global.Store.getGroupPeriodName(st.groupCode, period),
          pay: global.Store.getStudentPayment(st, pid)
        };
      })
      .filter(Boolean);
    if (items.length === 0) return;

    const isCombined = items.length > 1;
    const primaryPay = items[items.length - 1].pay;
    const allExempt = items.every((x) => x.pay.exempt);
    const totalAmt = items.reduce((acc, x) => acc + (x.pay.exempt ? 0 : (Number(x.pay.amount) || 0)), 0);
    const collector = (global.Store.user && global.Store.user.name) || 'Giáo viên';
    const canvasH = isCombined ? (540 + items.length * 42) : 560;

    openModal({
      title: isCombined ? `Ảnh biên lai gộp (${items.length} đợt) — ${st.fullName}` : `Ảnh biên lai xác nhận — ${st.fullName}`,
      size: 'sm',
      bodyHtml: `
        <div class="space-y-3 text-center">
          ${renderPngThemeBar()}
          <canvas id="rcp-canvas" class="hidden"></canvas>
          <img id="rcp-preview-img" alt="Biên lai học phí" class="w-full rounded-xl border border-slate-200 shadow-sm" />
          <p class="text-xs text-slate-500">Ảnh <b>Retina 2x</b>. Bấm <b>Copy ảnh</b>, <b>Gửi Zalo</b>${isMobileDevice() ? ' hoặc <b>nhấn giữ vào ảnh</b> để Sao chép / Lưu' : ''}.</p>
        </div>
      `,
      footerHtml: `
        <button type="button" id="rcp-close" class="btn-secondary">Đóng</button>
        <button type="button" id="rcp-dl" class="btn-secondary">${isMobileDevice() ? 'Lưu / Chia sẻ' : 'Tải ảnh'}</button>
        <button type="button" id="rcp-copy" class="btn-soft">Copy ảnh</button>
        <button type="button" id="rcp-send-zalo" class="btn-primary">Gửi Zalo</button>
      `,
      onMount: (root, close) => {
        const canvas = root.querySelector('#rcp-canvas');
        const previewImg = root.querySelector('#rcp-preview-img');
        const drawReceipt = (thOverride) => {
          const th = thOverride || getPngTheme();
          const W = 740, H = canvasH;
          const ctx = initHiDpiCanvas(canvas, W, H);
          const subHeader = items.map((x) => x.name).join(' + ');
          drawPosterHeader(ctx, W, th, {
            badge: 'XÁC NHẬN ĐÃ NỘP HỌC PHÍ',
            title: isCombined ? 'BIÊN LAI HỌC PHÍ (GỘP ĐỢT)' : 'BIÊN LAI XÁC NHẬN HỌC PHÍ',
            subtitle: `Năm học ${global.Store.data.termName}  ·  ${subHeader}`,
            height: 132
          });

          let y = 178;
          ctx.fillStyle = '#0f172a';
          ctx.font = '700 28px "Be Vietnam Pro", system-ui, sans-serif';
          ctx.fillText(st.fullName, 36, y);
          y += 30;
          ctx.fillStyle = '#64748b';
          ctx.font = '600 17px "Be Vietnam Pro", system-ui, sans-serif';
          ctx.fillText(`Mã HS: ${st.studentCode}   ·   Nhóm ${st.groupCode}`, 36, y);

          y += 24;
          drawRoundedBox(ctx, 36, y, W - 72, 108, 16, th.softBg, th.softBd, 2, true);
          ctx.fillStyle = th.accentDark;
          ctx.font = '700 14px "Be Vietnam Pro", system-ui, sans-serif';
          ctx.fillText(isCombined ? `TỔNG SỐ TIỀN ĐÃ NHẬN (${items.length} ĐỢT)` : 'SỐ TIỀN ĐÃ NHẬN', 58, y + 34);
          ctx.fillStyle = th.accent;
          ctx.font = '700 38px "Be Vietnam Pro", system-ui, sans-serif';
          ctx.fillText(allExempt ? 'MIỄN HỌC PHÍ' : global.Store.formatMoney(totalAmt), 58, y + 84);

          y += 138;
          ctx.fillStyle = '#334155';
          if (isCombined) {
            ctx.font = '700 15px "Be Vietnam Pro", system-ui, sans-serif';
            ctx.fillStyle = '#0f172a';
            ctx.fillText('Chi tiết tách riêng từng đợt:', 36, y);
            y += 28;
            items.forEach((it) => {
              const p = it.pay;
              const detParts = [];
              if (!p.exempt && (p.materialFee > 0 || p.otherFee > 0)) {
                detParts.push(`HP ${global.Store.formatMoney(p.tuitionFee)}`);
                if (p.materialFee > 0) detParts.push(`Photo ${global.Store.formatMoney(p.materialFee)}`);
                if (p.otherFee > 0) detParts.push(`${p.otherFeeNote || 'Khác'} ${global.Store.formatMoney(p.otherFee)}`);
              }
              const detStr = detParts.length > 0 ? `  (${detParts.join(' + ')})` : '';
              ctx.fillStyle = '#334155';
              ctx.font = '600 16px "Be Vietnam Pro", system-ui, sans-serif';
              ctx.fillText(`• ${it.name}${detStr}`, 44, y);
              ctx.fillStyle = th.accent;
              ctx.font = '700 16px "Be Vietnam Pro", system-ui, sans-serif';
              const amtTxt = p.exempt ? 'Miễn phí' : global.Store.formatMoney(p.amount);
              const tw = ctx.measureText(amtTxt).width;
              ctx.fillText(amtTxt, W - 40 - tw, y);
              y += 30;
            });
            y += 10;
          } else {
            const pay = primaryPay;
            ctx.font = '600 17px "Be Vietnam Pro", system-ui, sans-serif';
            if (!pay.exempt && (pay.materialFee > 0 || pay.otherFee > 0)) {
              const parts = [`Học phí: ${global.Store.formatMoney(pay.tuitionFee)}`];
              if (pay.materialFee > 0) parts.push(`Photo TL: ${global.Store.formatMoney(pay.materialFee)}`);
              if (pay.otherFee > 0) parts.push(`${pay.otherFeeNote || 'Phí khác'}: ${global.Store.formatMoney(pay.otherFee)}`);
              ctx.fillText(parts.join('  ·  '), 36, y);
              y += 30;
            }
          }
          ctx.fillStyle = '#334155';
          ctx.font = '600 16px "Be Vietnam Pro", system-ui, sans-serif';
          ctx.fillText(`Hình thức:  ${primaryPay.method || 'Đã nộp'}   ·   Ngày nộp:  ${primaryPay.paidDate || isoToVN(isoToday(0))}`, 36, y);
          y += 28;
          ctx.fillText(`Người xác nhận:  ${collector}`, 36, y);
          drawPosterFooter(ctx, W, H, th, '✓ Trân trọng cảm ơn Quý phụ huynh đã hoàn thành học phí!');
          syncCanvasToImg(canvas, previewImg);
        };
        drawReceipt();
        bindPngThemeBar(root, (th) => drawReceipt(th));

        const rcpFilename = `BienLai_${removeDiacritics(st.fullName).replace(/\s+/g, '_')}.png`;
        const rcpMsg = `Thầy xác nhận đã nhận học phí ${items.map((x) => x.name).join(' + ')} của em ${st.fullName} (${allExempt ? 'Miễn học phí' : global.Store.formatMoney(totalAmt)}). Trân trọng cảm ơn Quý phụ huynh!`;
        root.querySelector('#rcp-close')?.addEventListener('click', close);
        root.querySelector('#rcp-dl')?.addEventListener('click', () => {
          shareOrDownloadCanvasPng(canvas, rcpFilename, `Biên lai — ${st.fullName}`);
        });
        root.querySelector('#rcp-copy')?.addEventListener('click', () => {
          copyCanvasPngSmart(canvas, rcpFilename);
        });
        root.querySelector('#rcp-send-zalo')?.addEventListener('click', () => {
          sendCanvasPngToZalo(canvas, rcpFilename, `Gửi Biên lai — ${st.fullName}`, {
            student: st,
            messageText: rcpMsg
          });
        });
      }
    });
  }

  function openManagePeriodsModal(initialScope = 'all') {
    const groups = global.Store.data.groups || [];
    const defaultUnit = (groups[0] && Number(groups[0].pricePerSession)) || 50000;
    let scope = initialScope || 'all';

    const calcRowTotal = (sess, unit, mat, oth, fallbackUnit = defaultUnit) => {
      const effUnit = unit > 0 ? unit : fallbackUnit;
      const tuition = sess * effUnit;
      const total = tuition + mat + oth;
      const parts = [`${sess}b × ${global.Store.formatMoney(effUnit)}`];
      if (mat > 0) parts.push(`Photo ${global.Store.formatMoney(mat)}`);
      if (oth > 0) parts.push(`Khác ${global.Store.formatMoney(oth)}`);
      return {
        total,
        text: unit > 0 ? `${global.Store.formatMoney(total)} / HS` : `${global.Store.formatMoney(total)} / HS (theo giá nhóm)`,
        sub: parts.join(' + ')
      };
    };

    const renderBody = () => {
      const periods = global.Store.data.periods || [];
      const isGlobal = scope === 'all';
      const curGrp = isGlobal ? null : groups.find((g) => g.code === scope);
      const grpUnit = curGrp ? (Number(curGrp.pricePerSession) || defaultUnit) : defaultUnit;

      return `
        <div class="space-y-3.5">
          <div class="ios-inset-list p-2.5 space-y-2">
            <div class="text-[11px] font-bold text-slate-500 pl-1">Chọn phạm vi cấu hình đợt học phí:</div>
            <div class="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
              <button type="button" data-mp-scope="all" class="h-8 px-2 rounded-full text-xs font-bold transition truncate ${isGlobal ? 'theme-accent-btn shadow-xs' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}">Chung</button>
              ${groups.map((g) => `
                <button type="button" data-mp-scope="${esc(g.code)}" class="h-8 px-2 rounded-full text-xs font-bold transition truncate ${scope === g.code ? 'theme-accent-btn shadow-xs' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}">${esc(g.code)}</button>
              `).join('')}
            </div>
          </div>

          ${isGlobal ? `
            <form id="mp-add-form" style="--card-tint: #0d9488;" class="glass-tint-card p-3 space-y-2">
              <div class="text-xs font-bold text-teal-950">Thêm đợt nộp mới (dùng chung cho hệ thống)</div>
              <div class="grid grid-cols-2 sm:grid-cols-12 gap-2 items-end">
                <div class="col-span-2 sm:col-span-3">
                  <label class="block text-[10.5px] font-bold text-teal-900 mb-0.5">Tên đợt mới *</label>
                  <input id="mp-new-name" required placeholder="VD: Đợt 3..." class="w-full h-9 px-3 rounded-full border border-teal-200 bg-white text-xs font-bold" />
                </div>
                <div class="sm:col-span-2">
                  <label class="block text-[10.5px] font-bold text-teal-900 mb-0.5">Số buổi</label>
                  <input id="mp-new-sessions" type="number" min="0" value="24" class="w-full h-9 px-3 rounded-full border border-teal-200 bg-white text-xs font-bold tabular-nums" />
                </div>
                <div class="sm:col-span-2">
                  <label class="block text-[10.5px] font-bold text-teal-900 mb-0.5">Tiền / buổi</label>
                  <input id="mp-new-unit" type="number" step="1000" min="0" value="${defaultUnit}" class="w-full h-9 px-3 rounded-full border border-teal-200 bg-white text-xs font-bold tabular-nums" />
                </div>
                <div class="sm:col-span-2">
                  <label class="block text-[10.5px] font-bold text-teal-900 mb-0.5">Photo tài liệu</label>
                  <input id="mp-new-mat" type="number" step="1000" min="0" value="0" class="w-full h-9 px-3 rounded-full border border-teal-200 bg-white text-xs font-bold tabular-nums" />
                </div>
                <div class="col-span-2 sm:col-span-3">
                  <label class="block text-[10.5px] font-bold text-teal-900 mb-0.5">Phí khác (VNĐ)</label>
                  <input id="mp-new-oth" type="number" step="1000" min="0" value="0" class="w-full h-9 px-3 rounded-full border border-teal-200 bg-white text-xs font-bold tabular-nums" />
                </div>
                <div class="col-span-2 sm:col-span-9">
                  <input id="mp-new-othnote" placeholder="Tên phí khác (VD: Sách bài tập, Đề cương...)" class="w-full h-9 px-3 rounded-full border border-teal-200 bg-white text-xs" />
                </div>
                <div class="col-span-2 sm:col-span-3">
                  <button type="submit" class="w-full h-9 rounded-full theme-accent-btn text-xs font-bold">+ Thêm đợt</button>
                </div>
              </div>
              <div id="mp-new-preview" class="text-[11px] font-bold text-teal-800">
                Tự tính: 24b × ${global.Store.formatMoney(defaultUnit)} = ${global.Store.formatMoney(24 * defaultUnit)} / HS
              </div>
            </form>

            <div class="space-y-2.5">
              ${periods.map((p, idx) => {
                const sess = Number(p.plannedSessions) || 0;
                const unit = Number(p.pricePerSession) || 0;
                const mat = p.materialFeePerStudent !== undefined ? (Number(p.materialFeePerStudent) || 0) : (Number(p.extraFeePerStudent) || 0);
                const oth = Number(p.otherFeePerStudent) || 0;
                const othNote = p.otherFeeNote || '';
                const calc = calcRowTotal(sess, unit, mat, oth);
                return `
                <form class="mp-edit-row p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2" data-pid="${esc(p.id)}">
                  <div class="grid grid-cols-2 sm:grid-cols-12 gap-2 items-end">
                    <div class="col-span-2 sm:col-span-3">
                      <label class="block text-[10px] font-bold text-slate-500 mb-0.5">Đợt ${idx + 1} (mặc định)</label>
                      <input name="name" value="${esc(p.name)}" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold" />
                    </div>
                    <div class="sm:col-span-2">
                      <label class="block text-[10px] font-bold text-slate-500 mb-0.5">Số buổi</label>
                      <input name="plannedSessions" type="number" min="0" value="${sess}" class="mp-sess-inp w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold tabular-nums" />
                    </div>
                    <div class="sm:col-span-2">
                      <label class="block text-[10px] font-bold text-slate-500 mb-0.5">Tiền / buổi</label>
                      <input name="pricePerSession" type="number" step="1000" min="0" value="${unit}" placeholder="${defaultUnit}" class="mp-unit-inp w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold theme-accent-text tabular-nums" />
                    </div>
                    <div class="sm:col-span-2">
                      <label class="block text-[10px] font-bold text-slate-500 mb-0.5">Photo tài liệu</label>
                      <input name="materialFeePerStudent" type="number" step="1000" min="0" value="${mat}" class="mp-mat-inp w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 tabular-nums" />
                    </div>
                    <div class="sm:col-span-2">
                      <label class="block text-[10px] font-bold text-slate-500 mb-0.5">Phí khác</label>
                      <input name="otherFeePerStudent" type="number" step="1000" min="0" value="${oth}" class="mp-oth-inp w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-amber-800 tabular-nums" />
                    </div>
                    <div class="sm:col-span-1 flex justify-end">
                      ${periods.length > 1 ? `<button type="button" data-mp-del="${esc(p.id)}" data-cur="${esc(p.name)}" class="px-2 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-bold hover:bg-rose-100">Xóa</button>` : ''}
                    </div>
                  </div>
                  <div class="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/70">
                    <input name="otherFeeNote" value="${esc(othNote)}" placeholder="Tên phí khác đợt này..." class="flex-1 min-w-[180px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-[11px]" />
                    <div class="mp-row-preview px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-700 tabular-nums shrink-0" title="${esc(calc.sub)}">
                      Tổng: ${global.Store.formatMoney(calc.total)} / HS
                    </div>
                  </div>
                </form>
              `;
              }).join('')}
            </div>
          ` : `
            <div class="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-950 flex flex-wrap items-center justify-between gap-2">
              <span>Đang cấu hình riêng cho <b>${esc(curGrp ? curGrp.name : scope)}</b> (Đơn giá nhóm: <b>${global.Store.formatMoney(grpUnit)}/buổi</b>)</span>
              <span class="text-[11px] text-emerald-700 font-semibold">Bỏ tick "Mở thu HP" để vẫn đếm buổi đợt mới mà chưa báo thiếu HP</span>
            </div>
            <div class="space-y-2.5">
              ${periods.map((p) => {
                const ov = (p.groupOverrides && p.groupOverrides[scope]) || {};
                const disabled = !!ov.disabled;
                const billingOpen = ov.billingOpen !== false;
                const cfg = global.Store.getGroupPeriodConfig(scope, p);
                const sess = ov.plannedSessions !== undefined ? (Number(ov.plannedSessions) || 0) : cfg.plannedSessions;
                const unit = ov.pricePerSession !== undefined ? (Number(ov.pricePerSession) || 0) : cfg.unitPrice;
                const mat = ov.materialFeePerStudent !== undefined ? (Number(ov.materialFeePerStudent) || 0) : cfg.materialFeePerStudent;
                const oth = ov.otherFeePerStudent !== undefined ? (Number(ov.otherFeePerStudent) || 0) : cfg.otherFeePerStudent;
                const othNote = ov.otherFeeNote !== undefined ? ov.otherFeeNote : cfg.otherFeeNote;
                const customName = ov.customName || p.name;
                const calc = calcRowTotal(sess, unit, mat, oth, grpUnit);
                return `
                <form class="mp-grp-row p-3 rounded-xl border ${disabled ? 'border-slate-200 bg-slate-100/80 opacity-75' : (billingOpen ? 'border-emerald-200/80 bg-white' : 'border-sky-200 bg-sky-50/30')} space-y-2" data-pid="${esc(p.id)}">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-3">
                      <label class="inline-flex items-center gap-2 cursor-pointer text-xs font-bold ${disabled ? 'text-slate-500' : 'text-emerald-900'}">
                        <input type="checkbox" name="enabled" ${disabled ? '' : 'checked'} class="mp-grp-en w-4 h-4 accent-emerald-600" />
                        <span>Áp dụng <span class="mp-grp-title">${esc(customName)}</span></span>
                      </label>
                      <label class="mp-grp-bill-wrap inline-flex items-center gap-1.5 cursor-pointer text-[11px] font-bold px-2 py-0.5 rounded-lg border ${billingOpen ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-sky-50 border-sky-200 text-sky-800'} ${disabled ? 'hidden' : ''}" title="Tắt để vẫn đếm buổi học đợt mới nhưng chưa tính vào danh sách thiếu học phí">
                        <input type="checkbox" name="billingOpen" ${billingOpen ? 'checked' : ''} class="mp-grp-bill w-3.5 h-3.5 accent-emerald-600" />
                        <span>Mở thu HP</span>
                      </label>
                    </div>
                    <div class="mp-row-preview px-2.5 py-0.5 rounded-lg ${disabled ? 'bg-slate-200 text-slate-500' : (billingOpen ? 'bg-emerald-50 border border-emerald-200 text-emerald-700' : 'bg-sky-100 border border-sky-200 text-sky-800')} text-[11px] font-bold tabular-nums">
                      ${disabled ? 'Đã tắt cho nhóm này' : (billingOpen ? `Tổng: ${global.Store.formatMoney(calc.total)} / HS` : `Đếm buổi · Chưa thu HP (${global.Store.formatMoney(calc.total)})`)}
                    </div>
                  </div>
                  <div class="mp-grp-fields grid grid-cols-2 sm:grid-cols-12 gap-2 items-end ${disabled ? 'hidden' : ''}">
                    <div class="col-span-2 sm:col-span-4">
                      <label class="block text-[10px] font-bold text-slate-500 mb-0.5">Tên hiển thị riêng nhóm ${esc(scope)}</label>
                      <input name="customName" value="${esc(customName)}" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold" />
                    </div>
                    <div class="sm:col-span-2">
                      <label class="block text-[10px] font-bold text-slate-500 mb-0.5">Số buổi</label>
                      <input name="plannedSessions" type="number" min="0" value="${sess}" class="mp-sess-inp w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold tabular-nums" />
                    </div>
                    <div class="sm:col-span-2">
                      <label class="block text-[10px] font-bold text-slate-500 mb-0.5">Tiền / buổi</label>
                      <input name="pricePerSession" type="number" step="1000" min="0" value="${unit}" class="mp-unit-inp w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold theme-accent-text tabular-nums" />
                    </div>
                    <div class="sm:col-span-2">
                      <label class="block text-[10px] font-bold text-slate-500 mb-0.5">Photo tài liệu</label>
                      <input name="materialFeePerStudent" type="number" step="1000" min="0" value="${mat}" class="mp-mat-inp w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 tabular-nums" />
                    </div>
                    <div class="sm:col-span-2">
                      <label class="block text-[10px] font-bold text-slate-500 mb-0.5">Phí khác</label>
                      <input name="otherFeePerStudent" type="number" step="1000" min="0" value="${oth}" class="mp-oth-inp w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-amber-800 tabular-nums" />
                    </div>
                    <div class="col-span-2 sm:col-span-12">
                      <input name="otherFeeNote" value="${esc(othNote)}" placeholder="Tên phí khác (VD: Đề cương, Sách bài tập...)" class="w-full px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-[11px]" />
                    </div>
                  </div>
                </form>
              `;
              }).join('')}
            </div>
          `}

          <div id="mp-grand-summary" class="p-3 rounded-xl bg-indigo-50 border border-indigo-200 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-indigo-900 tabular-nums"></div>
        </div>
      `;
    };

    openModal({
      title: 'Quản lý các đợt học phí (Chung & Riêng từng nhóm)',
      size: 'lg',
      bodyHtml: `<div id="mp-root">${renderBody()}</div>`,
      footerHtml: `
        <button type="button" id="mp-close" class="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold">Đóng</button>
        <button type="button" id="mp-save-all" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">Lưu cấu hình</button>
      `,
      onMount: (root, close) => {
        const bindScopeContent = () => {
          const isGlobal = scope === 'all';
          const curGrp = isGlobal ? null : groups.find((g) => g.code === scope);
          const grpUnit = curGrp ? (Number(curGrp.pricePerSession) || defaultUnit) : defaultUnit;

          const saveBtn = root.querySelector('#mp-save-all');
          if (saveBtn) saveBtn.textContent = isGlobal ? 'Lưu cấu hình chung' : `Lưu riêng nhóm ${scope}`;

          root.querySelectorAll('[data-mp-scope]').forEach((btn) => {
            btn.addEventListener('click', () => {
              scope = btn.dataset.mpScope;
              root.querySelector('#mp-root').innerHTML = renderBody();
              bindScopeContent();
            });
          });

          const updateGrandSummary = () => {
            let totSess = 0;
            let totMoney = 0;
            let activeCnt = 0;
            const selector = isGlobal ? '.mp-edit-row' : '.mp-grp-row';
            root.querySelectorAll(selector).forEach((form) => {
              if (!isGlobal && !form.querySelector('.mp-grp-en')?.checked) return;
              activeCnt++;
              const s = Number(form.querySelector('.mp-sess-inp')?.value) || 0;
              const u = Number(form.querySelector('.mp-unit-inp')?.value) || 0;
              const m = Number(form.querySelector('.mp-mat-inp')?.value) || 0;
              const o = Number(form.querySelector('.mp-oth-inp')?.value) || 0;
              totSess += s;
              totMoney += calcRowTotal(s, u, m, o, grpUnit).total;
            });
            const box = root.querySelector('#mp-grand-summary');
            if (box) {
              const lbl = isGlobal ? `Tổng chung (${activeCnt} đợt)` : `Tổng nhóm ${scope} (${activeCnt} đợt đang bật)`;
              box.innerHTML = `<span>${lbl}: <b>${totSess} buổi</b></span><span>Tổng dự thu / 1 HS: <b class="text-emerald-700">${global.Store.formatMoney(totMoney)}</b></span>`;
            }
          };

          if (isGlobal) {
            const updateAddPreview = () => {
              const s = Number(root.querySelector('#mp-new-sessions')?.value) || 0;
              const u = Number(root.querySelector('#mp-new-unit')?.value) || 0;
              const m = Number(root.querySelector('#mp-new-mat')?.value) || 0;
              const o = Number(root.querySelector('#mp-new-oth')?.value) || 0;
              const c = calcRowTotal(s, u, m, o);
              const el = root.querySelector('#mp-new-preview');
              if (el) el.textContent = `Tự tính: ${c.sub} = ${c.text}`;
            };
            root.querySelector('#mp-add-form')?.addEventListener('input', updateAddPreview);
            root.querySelector('#mp-add-form')?.addEventListener('submit', (e) => {
              e.preventDefault();
              if (!global.Store.isAdmin()) return showToast('Chỉ tài khoản Giáo viên mới được sửa đợt nộp.', 'error');
              const name = root.querySelector('#mp-new-name').value.trim();
              const planned = Number(root.querySelector('#mp-new-sessions').value) || 0;
              const unit = Number(root.querySelector('#mp-new-unit').value) || 0;
              const mat = Number(root.querySelector('#mp-new-mat').value) || 0;
              const oth = Number(root.querySelector('#mp-new-oth').value) || 0;
              const othNote = root.querySelector('#mp-new-othnote').value.trim();
              if (!name) return;
              const c = calcRowTotal(planned, unit, mat, oth);
              confirmModal({
                title: `Thêm đợt nộp "${name}"?`,
                message: `${c.sub} = ${c.text}.`,
                confirmText: 'Thêm đợt',
                onConfirm: () => {
                  global.Store.addPaymentPeriod(name, planned, unit, mat, oth, othNote);
                  showToast(`Đã thêm "${name}" (${planned} buổi)!`);
                  openManagePeriodsModal('all');
                }
              });
            });
            root.querySelectorAll('.mp-edit-row').forEach((form) => {
              form.addEventListener('submit', (e) => { e.preventDefault(); root.querySelector('#mp-save-all')?.click(); });
              form.addEventListener('input', () => {
                const s = Number(form.querySelector('.mp-sess-inp')?.value) || 0;
                const u = Number(form.querySelector('.mp-unit-inp')?.value) || 0;
                const m = Number(form.querySelector('.mp-mat-inp')?.value) || 0;
                const o = Number(form.querySelector('.mp-oth-inp')?.value) || 0;
                const c = calcRowTotal(s, u, m, o);
                const prev = form.querySelector('.mp-row-preview');
                if (prev) { prev.textContent = `Tổng: ${global.Store.formatMoney(c.total)} / HS`; prev.title = c.sub; }
                updateGrandSummary();
              });
            });
            root.querySelectorAll('[data-mp-del]').forEach((b) => b.addEventListener('click', () => {
              const pid = b.dataset.mpDel;
              const curName = b.dataset.cur;
              confirmModal({
                title: `Xóa đợt nộp "${curName}"?`,
                message: 'Cột đợt nộp này sẽ bị xóa khỏi danh sách các đợt thu.',
                confirmText: 'Xóa đợt',
                danger: true,
                onConfirm: () => {
                  global.Store.deletePaymentPeriod(pid);
                  showToast(`Đã xóa đợt "${curName}".`, 'info');
                  openManagePeriodsModal('all');
                }
              });
            }));
          } else {
            root.querySelectorAll('.mp-grp-row').forEach((form) => {
              const refreshGrpRow = () => {
                const en = !!form.querySelector('.mp-grp-en')?.checked;
                const bill = !!form.querySelector('.mp-grp-bill')?.checked;
                const titleEl = form.querySelector('.mp-grp-title');
                const customNameVal = String(form.querySelector('input[name="customName"]')?.value || '').trim();
                if (titleEl && customNameVal) titleEl.textContent = customNameVal;
                form.querySelector('.mp-grp-fields')?.classList.toggle('hidden', !en);
                const billWrap = form.querySelector('.mp-grp-bill-wrap');
                if (billWrap) {
                  billWrap.classList.toggle('hidden', !en);
                  billWrap.className = `mp-grp-bill-wrap inline-flex items-center gap-1.5 cursor-pointer text-[11px] font-bold px-2 py-0.5 rounded-lg border ${bill ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-sky-50 border-sky-200 text-sky-800'} ${en ? '' : 'hidden'}`;
                }
                form.className = `mp-grp-row p-3 rounded-xl border ${en ? (bill ? 'border-emerald-200/80 bg-white' : 'border-sky-200 bg-sky-50/30') : 'border-slate-200 bg-slate-100/80 opacity-75'} space-y-2`;
                const s = Number(form.querySelector('.mp-sess-inp')?.value) || 0;
                const u = Number(form.querySelector('.mp-unit-inp')?.value) || 0;
                const m = Number(form.querySelector('.mp-mat-inp')?.value) || 0;
                const o = Number(form.querySelector('.mp-oth-inp')?.value) || 0;
                const c = calcRowTotal(s, u, m, o, grpUnit);
                const prev = form.querySelector('.mp-row-preview');
                if (prev) {
                  prev.className = `mp-row-preview px-2.5 py-0.5 rounded-lg ${en ? (bill ? 'bg-emerald-50 border border-emerald-200 text-emerald-700' : 'bg-sky-100 border border-sky-200 text-sky-800') : 'bg-slate-200 text-slate-500'} text-[11px] font-bold tabular-nums`;
                  prev.textContent = !en ? 'Đã tắt cho nhóm này' : (bill ? `Tổng: ${global.Store.formatMoney(c.total)} / HS` : `Đếm buổi · Chưa thu HP (${global.Store.formatMoney(c.total)})`);
                }
                updateGrandSummary();
              };
              form.addEventListener('input', refreshGrpRow);
              form.addEventListener('change', refreshGrpRow);
            });
          }
          updateGrandSummary();
        };

        root.querySelector('#mp-close')?.addEventListener('click', close);
        root.querySelector('#mp-save-all')?.addEventListener('click', () => {
          if (!global.Store.isAdmin()) return showToast('Chỉ tài khoản Giáo viên mới được sửa đợt nộp.', 'error');
          if (scope === 'all') {
            const rows = Array.from(root.querySelectorAll('.mp-edit-row')).map((form) => {
              const fd = new FormData(form);
              return {
                pid: form.dataset.pid,
                patch: {
                  name: fd.get('name'),
                  plannedSessions: Number(fd.get('plannedSessions')) || 0,
                  pricePerSession: Number(fd.get('pricePerSession')) || 0,
                  materialFeePerStudent: Number(fd.get('materialFeePerStudent')) || 0,
                  otherFeePerStudent: Number(fd.get('otherFeePerStudent')) || 0,
                  otherFeeNote: String(fd.get('otherFeeNote') || '').trim()
                }
              };
            });
            rows.forEach((r) => global.Store.updatePaymentPeriod(r.pid, r.patch));
            showToast('Đã lưu cấu hình chung các đợt học phí!');
          } else {
            const overrides = {};
            root.querySelectorAll('.mp-grp-row').forEach((form) => {
              const fd = new FormData(form);
              const enabled = !!form.querySelector('.mp-grp-en')?.checked;
              const billingOpen = !!form.querySelector('.mp-grp-bill')?.checked;
              overrides[form.dataset.pid] = {
                disabled: !enabled,
                billingOpen,
                customName: String(fd.get('customName') || '').trim(),
                plannedSessions: Number(fd.get('plannedSessions')) || 0,
                pricePerSession: Number(fd.get('pricePerSession')) || 0,
                materialFeePerStudent: Number(fd.get('materialFeePerStudent')) || 0,
                otherFeePerStudent: Number(fd.get('otherFeePerStudent')) || 0,
                otherFeeNote: String(fd.get('otherFeeNote') || '').trim()
              };
            });
            global.Store.setGroupPeriodOverrides(scope, overrides);
            showToast(`Đã lưu các đợt học phí riêng cho nhóm ${scope}!`);
          }
        });
        bindScopeContent();
      }
    });
  }

  function openStudentFeeConfigModal(studentId) {
    const st = global.Store.data.students.find((s) => s.id === studentId);
    if (!st) return;
    const grp = global.Store.getGroup(st.groupCode);
    const groupPrice = grp ? (Number(grp.pricePerSession) || 0) : 50000;
    const firstSessDate = (global.Store.data.sessions.find((b) => b.groupCode === st.groupCode) || {}).dateStr || isoToVN(isoToday(0));
    const groupPeriods = global.Store.getGroupPeriods(st.groupCode);
    const curCpf = (st.customPeriodFees && typeof st.customPeriodFees === 'object') ? st.customPeriodFees : {};
    const hasDiscount = (Number(st.discountPercent) || 0) > 0 || (Number(st.discountAmount) || 0) > 0 || !!String(st.discountReason || '').trim();

    openModal({
      title: `Mức học phí riêng — ${st.fullName}`,
      size: 'md',
      bodyHtml: `
        <form id="sfc-form" class="space-y-3">
          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="text-xs font-bold text-slate-700">Ngày nhập học</label>
              <div class="flex gap-2 text-[11px] font-bold">
                <button type="button" id="sfc-first" class="text-blue-600 hover:underline">Buổi 1 (${esc(firstSessDate)})</button>
                <button type="button" id="sfc-today" class="text-slate-500 hover:underline">Hôm nay</button>
              </div>
            </div>
            <input id="sfc-start" name="startDateIso" type="date" value="${esc(vnToIso(st.startDate))}" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold" />
          </div>

          <!-- ĐẶT SỐ TIỀN THU RIÊNG CHO TỪNG ĐỢT (NHANH & TRỰC QUAN) -->
          ${groupPeriods.length > 0 ? `
            <div class="p-3 rounded-xl bg-violet-50/70 border border-violet-200 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-bold text-violet-950">Số tiền cần thu riêng theo từng đợt</span>
                <span class="text-[10px] text-violet-700 font-semibold">Để trống = tự tính theo nhóm</span>
              </div>
              <div class="space-y-1.5">
                ${(() => {
                  const stBreak = global.Store.getStudentPeriodBreakdown(st) || [];
                  return groupPeriods.map((p) => {
                    const gCfg = global.Store.getGroupPeriodConfig(st.groupCode, p);
                    const pb = stBreak.find((x) => x.id === p.id);
                    const pay = global.Store.getStudentPayment(st, p.id);
                    const paidAmt = Number(pay.amount) || 0;
                    const creditAmt = pb ? (Number(pb.creditFromPrior) || 0) : 0;
                    const settleVal = paidAmt + creditAmt;
                    const val = curCpf[p.id] !== undefined && curCpf[p.id] !== null && curCpf[p.id] !== '' ? curCpf[p.id] : '';
                    return `
                      <div class="flex flex-wrap items-center gap-1.5 bg-white/90 px-3 py-2 rounded-2xl border border-violet-200/80">
                        <div class="min-w-0 flex-1">
                          <div class="text-xs font-bold text-slate-800 truncate">${esc(gCfg.name)}</div>
                          <div class="text-[10.5px] text-slate-500">Mặc định: ${global.Store.formatMoney(gCfg.expectedPerStudent)} · ${paidAmt > 0 ? `<b class="text-emerald-700">Đã nộp: ${global.Store.formatMoney(paidAmt)}</b>` : 'Chưa nộp'}${creditAmt > 0 ? ` <b class="text-teal-700">(+ bù ${global.Store.formatMoney(creditAmt)})</b>` : ''}</div>
                        </div>
                        <input type="number" step="10000" min="0" data-cpf-pid="${esc(p.id)}" value="${esc(val)}" placeholder="Theo nhóm"
                          class="sfc-cpf-inp w-[118px] h-9 px-3 rounded-full border border-slate-200 bg-white text-sm font-bold text-violet-800 text-right tabular-nums" />
                        ${paidAmt > 0 && settleVal !== gCfg.expectedPerStudent ? `<button type="button" data-cpf-paid="${esc(p.id)}" data-paid-val="${settleVal}" class="h-7 px-2.5 rounded-full ios27-spring bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold hover:bg-emerald-100 shrink-0 whitespace-nowrap" title="Đặt mức cần thu đúng bằng số đã nộp${creditAmt > 0 ? ' + tiền bù đợt trước' : ''}">=Đã nộp</button>` : ''}
                        <button type="button" data-cpf-zero="${esc(p.id)}" class="h-7 px-2.5 rounded-full ios27-spring bg-fuchsia-50 border border-fuchsia-200 text-fuchsia-700 text-[11px] font-bold hover:bg-fuchsia-100 shrink-0 whitespace-nowrap" title="Miễn đợt này (0 đ)">0đ</button>
                        <button type="button" data-cpf-clear="${esc(p.id)}" class="w-7 h-7 rounded-full ios27-spring bg-slate-100 text-slate-500 text-xs font-bold hover:bg-slate-200 inline-flex items-center justify-center shrink-0" title="Về mặc định nhóm">×</button>
                      </div>
                    `;
                  }).join('');
                })()}
              </div>
            </div>
          ` : ''}

          <div class="grid grid-cols-2 gap-1.5">
            ${[
              ['group', 'Theo nhóm', `${global.Store.formatMoney(groupPrice)}/buổi`],
              ['exempt', 'Miễn toàn bộ', '0 đ mọi đợt'],
              ['custom_rate', 'Đơn giá riêng/b', 'Tùy chỉnh'],
              ['fixed', 'Trọn gói cố định', '1 mức chung']
            ].map(([val, title, sub]) => `
              <label class="p-2.5 rounded-2xl border border-slate-200 bg-white/90 flex items-center gap-2 cursor-pointer hover:border-teal-300 transition">
                <input type="radio" name="feeMode" value="${val}" class="accent-teal-600" ${(st.feeMode || 'group') === val ? 'checked' : ''} />
                <div class="text-xs"><div class="font-bold text-slate-900 leading-tight">${title}</div><div class="text-slate-400 text-[10px]">${sub}</div></div>
              </label>
            `).join('')}
          </div>

          <div id="sfc-custom-rate-wrap" class="${st.feeMode === 'custom_rate' ? '' : 'hidden'} space-y-1.5">
            <div class="flex items-center justify-between">
              <label class="text-xs font-bold text-slate-600">Đơn giá riêng (VNĐ / buổi)</label>
              <div class="flex gap-1">
                ${[30000, 40000, 45000, 50000].map((r) => `<button type="button" data-rate-preset="${r}" class="px-2 py-0.5 rounded-full bg-slate-100 hover:bg-teal-100 text-[10px] font-bold text-slate-700">${r / 1000}k</button>`).join('')}
              </div>
            </div>
            <input id="sfc-custom-rate" name="customRate" type="number" step="5000" min="0" value="${st.customRate || groupPrice}" class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-white text-sm font-bold" />
          </div>
          <div id="sfc-fixed-wrap" class="${st.feeMode === 'fixed' ? '' : 'hidden'}">
            <label class="block text-xs font-bold text-slate-600 mb-1">Số tiền trọn gói cố định (VNĐ)</label>
            <input name="fixedFee" type="number" step="50000" min="0" value="${st.fixedFee || 1200000}" class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-white text-sm font-bold" />
          </div>

          <div class="${st.feeMode === 'exempt' ? 'hidden' : ''}" id="sfc-discount-toggle-box">
            <button type="button" id="sfc-toggle-disc" class="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800 hover:bg-amber-100 transition">
              ${hasDiscount ? '▾ Ẩn ưu đãi / giảm học phí' : '+ Thêm ưu đãi / giảm học phí'}
            </button>
          </div>
          <div id="sfc-discount-wrap" style="--card-tint: #d97706;" class="glass-tint-card p-3 space-y-2 ${(st.feeMode === 'exempt' || !hasDiscount) ? 'hidden' : ''}">
            <div class="flex flex-wrap items-center justify-between gap-1">
              <span class="text-xs font-bold text-amber-950">Ưu đãi / Giảm học phí</span>
              <div class="flex flex-wrap gap-1">
                ${['Anh em ruột', 'Học bổng', 'Hoàn cảnh', 'HS giỏi'].map((rs) => `<button type="button" data-disc-preset="${rs}" class="px-2 py-0.5 rounded-full bg-white border border-amber-200 text-[10px] font-bold text-amber-800 hover:bg-amber-100">${rs}</button>`).join('')}
              </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div><label class="block text-[11px] font-bold text-slate-600 mb-0.5">Giảm theo %</label><input name="discountPercent" type="number" min="0" max="100" step="5" value="${Number(st.discountPercent) || 0}" class="w-full h-9 px-3 rounded-full border border-slate-200 bg-white text-xs font-bold" /></div>
              <div><label class="block text-[11px] font-bold text-slate-600 mb-0.5">Hoặc trừ cố định</label><input name="discountAmount" type="number" min="0" step="50000" value="${Number(st.discountAmount) || 0}" class="w-full h-9 px-3 rounded-full border border-slate-200 bg-white text-xs font-bold" /></div>
              <div><label class="block text-[11px] font-bold text-slate-600 mb-0.5">Lý do ưu đãi</label><input id="sfc-disc-reason" name="discountReason" value="${esc(st.discountReason || '')}" placeholder="VD: Anh em ruột..." class="w-full h-9 px-3 rounded-full border border-slate-200 bg-white text-xs" /></div>
            </div>
          </div>
          <div id="sfc-preview" style="--card-tint: #0d9488;" class="glass-tint-card p-3 text-slate-800 text-xs space-y-1.5 tabular-nums"></div>
        </form>
      `,
      footerHtml: `<button type="button" id="sfc-cancel" class="btn-secondary !rounded-full">Đóng</button><button type="button" id="sfc-save" class="btn-primary !rounded-full">Lưu mức phí</button>`,
      onMount: (root, close) => {
        const readCustomPeriodFees = () => {
          const map = {};
          root.querySelectorAll('.sfc-cpf-inp').forEach((el) => {
            const raw = String(el.value || '').trim();
            if (raw !== '' && !isNaN(Number(raw))) {
              map[el.dataset.cpfPid] = Math.max(0, Number(raw));
            }
          });
          return map;
        };
        const update = () => {
          const fd = new FormData(root.querySelector('#sfc-form'));
          const mode = fd.get('feeMode') || 'group';
          root.querySelector('#sfc-custom-rate-wrap').classList.toggle('hidden', mode !== 'custom_rate');
          root.querySelector('#sfc-fixed-wrap').classList.toggle('hidden', mode !== 'fixed');
          root.querySelector('#sfc-discount-toggle-box')?.classList.toggle('hidden', mode === 'exempt');
          if (mode === 'exempt') root.querySelector('#sfc-discount-wrap')?.classList.add('hidden');
          const simStudent = {
            ...st,
            startDate: isoToVN(fd.get('startDateIso')),
            feeMode: mode,
            customRate: Number(fd.get('customRate')) || 0,
            fixedFee: Number(fd.get('fixedFee')) || 0,
            customPeriodFees: readCustomPeriodFees(),
            discountPercent: Number(fd.get('discountPercent')) || 0,
            discountAmount: Number(fd.get('discountAmount')) || 0,
            discountReason: String(fd.get('discountReason') || '').trim()
          };
          const sum = global.Store.getStudentTuitionSummary(simStudent);
          const pBreak = global.Store.getStudentPeriodBreakdown(simStudent);
          root.querySelector('#sfc-preview').innerHTML = `
            <div class="font-semibold text-teal-950">Từ <b>${esc(sum.startDate)}</b>: Đã học <b class="text-teal-700">${sum.attendedSessions}b</b> · Đã nộp <b class="text-emerald-700">${global.Store.formatMoney(sum.paidTotal)}</b></div>
            ${pBreak.length > 0 ? `
              <div class="pt-1.5 border-t border-teal-900/10 space-y-1 text-[11px] text-slate-700">
                ${pBreak.map((pb) => `
                  <div class="flex items-center justify-between gap-2">
                    <span>${esc(pb.name)}${pb.customPeriodFee ? ' <span class="text-violet-700 font-bold">(Mức riêng)</span>' : ''}:</span>
                    <span>Cần thu <b class="${pb.expectedPerStudent > 0 ? 'text-slate-900' : 'text-slate-400'}">${global.Store.formatMoney(pb.expectedPerStudent)}</b> · ${pb.remainingInPeriod > 0 ? `<b class="text-rose-600">Thiếu ${global.Store.formatMoney(pb.remainingInPeriod)}</b>` : '<b class="text-emerald-700">✓ Đủ</b>'}</span>
                  </div>
                `).join('')}
              </div>
            ` : ''}
          `;
        };
        root.querySelector('#sfc-toggle-disc')?.addEventListener('click', (e) => {
          const wrap = root.querySelector('#sfc-discount-wrap');
          if (!wrap) return;
          const hidden = wrap.classList.toggle('hidden');
          e.currentTarget.textContent = hidden ? '+ Thêm ưu đãi / giảm học phí (tùy chọn)' : '▾ Ẩn ưu đãi / giảm học phí';
        });
        root.querySelectorAll('[data-cpf-paid]').forEach((b) => b.addEventListener('click', () => {
          const inp = root.querySelector(`.sfc-cpf-inp[data-cpf-pid="${b.dataset.cpfPaid}"]`);
          if (inp) { inp.value = b.dataset.paidVal; update(); }
        }));
        root.querySelectorAll('[data-cpf-zero]').forEach((b) => b.addEventListener('click', () => {
          const inp = root.querySelector(`.sfc-cpf-inp[data-cpf-pid="${b.dataset.cpfZero}"]`);
          if (inp) { inp.value = '0'; update(); }
        }));
        root.querySelectorAll('[data-cpf-clear]').forEach((b) => b.addEventListener('click', () => {
          const inp = root.querySelector(`.sfc-cpf-inp[data-cpf-pid="${b.dataset.cpfClear}"]`);
          if (inp) { inp.value = ''; update(); }
        }));
        root.querySelectorAll('[data-rate-preset]').forEach((b) => b.addEventListener('click', () => {
          const inp = root.querySelector('#sfc-custom-rate');
          if (inp) { inp.value = b.dataset.ratePreset; update(); }
        }));
        root.querySelectorAll('[data-disc-preset]').forEach((b) => b.addEventListener('click', () => {
          const inp = root.querySelector('#sfc-disc-reason');
          if (inp) { inp.value = b.dataset.discPreset; update(); }
        }));
        root.querySelector('#sfc-first')?.addEventListener('click', () => { root.querySelector('#sfc-start').value = vnToIso(firstSessDate); update(); });
        root.querySelector('#sfc-today')?.addEventListener('click', () => { root.querySelector('#sfc-start').value = isoToday(0); update(); });
        root.querySelector('#sfc-form')?.addEventListener('input', update);
        root.querySelector('#sfc-form')?.addEventListener('change', update);
        update();
        root.querySelector('#sfc-cancel')?.addEventListener('click', close);
        root.querySelector('#sfc-save')?.addEventListener('click', () => {
          const fd = new FormData(root.querySelector('#sfc-form'));
          const payload = {
            startDate: isoToVN(fd.get('startDateIso')),
            feeMode: fd.get('feeMode') || 'group',
            customRate: Number(fd.get('customRate')) || 0,
            fixedFee: Number(fd.get('fixedFee')) || 0,
            customPeriodFees: readCustomPeriodFees(),
            discountPercent: Math.min(100, Math.max(0, Number(fd.get('discountPercent')) || 0)),
            discountAmount: Math.max(0, Number(fd.get('discountAmount')) || 0),
            discountReason: String(fd.get('discountReason') || '').trim()
          };
          global.Store.updateStudent(st.id, payload);
          close();
          showToast('Đã lưu mức học phí cá nhân!');
        });
      }
    });
  }

  function openVietQrModal(studentId, opts = {}) {
    const st = global.Store.data.students.find((s) => s.id === studentId);
    if (!st) return;
    const banks = (global.Store.data.bankAccounts || []).filter((b) => b.accountNo);
    const sum = global.Store.getStudentTuitionSummary(st);
    const unpaidPeriods = global.Store.getStudentPeriodBreakdown(st).filter((x) => !x.missedWholePeriod && !x.exempt && x.remainingInPeriod > 0);
    const initialPeriodSet = (() => {
      if (opts && Array.isArray(opts.periodIds) && opts.periodIds.length > 0) {
        const matched = unpaidPeriods.filter((up) => opts.periodIds.includes(up.id)).map((up) => up.id);
        if (matched.length > 0) return new Set(matched);
      }
      return new Set(unpaidPeriods.map((up) => up.id));
    })();
    const unpaidPeriodsTotal = unpaidPeriods.filter((up) => initialPeriodSet.has(up.id)).reduce((a, x) => a + x.remainingInPeriod, 0);
    const sessionAmt = sum.remaining > 0 ? sum.remaining : (sum.expectedTotal || 0);
    let selectedMode = (opts && opts.mode === 'sessions')
      ? 'sessions'
      : (unpaidPeriods.length > 0 ? 'periods' : 'sessions'); // 'periods' | 'sessions' | 'custom'
    const defaultAmt = selectedMode === 'periods' ? unpaidPeriodsTotal : sessionAmt;
    const zContacts = global.Store.getStudentZaloContacts ? global.Store.getStudentZaloContacts(st) : [];
    const zHintButtons = zContacts.length
      ? zContacts.slice(0, 3).map((c) => {
        const cleanP = (normalizeZaloPhone ? normalizeZaloPhone(c.phone) : String(c.phone || '').replace(/\D/g, '')) || c.phone;
        return `<button type="button" data-copy-zalo-phone="${esc(cleanP)}" data-copy-zalo-role="${esc(c.roleLabel)}" class="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-[11px] font-semibold text-slate-700 active:scale-95 transition tabular-nums whitespace-nowrap" title="Chạm để copy SĐT ${esc(c.roleLabel)}"><span>${esc(c.roleLabel)}</span> <b class="theme-accent-text">${esc(cleanP)}</b></button>`;
      }).join('')
      : '';

    openModal({
      title: `VietQR & Nhắc học phí — ${st.fullName}`,
      size: 'sm',
      bodyHtml: `
        <div class="space-y-3">
          <div class="ios-inset-list p-3 text-xs space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <span class="font-bold text-slate-800 whitespace-nowrap truncate">Chọn cách tính:</span>
              <span id="qr-mode-badge" class="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold shrink-0 whitespace-nowrap"></span>
            </div>
            <div class="grid grid-cols-2 gap-2">
              ${unpaidPeriods.length > 0 ? `
                <button type="button" data-qr-mode="periods" data-qr-amt="${unpaidPeriodsTotal}" class="qr-mode-btn p-2.5 rounded-2xl border text-left transition">
                  <div class="text-[11px] font-bold flex items-center gap-1"><span class="qr-chk"></span> <span id="qr-periods-lbl">Theo đợt (${initialPeriodSet.size})</span></div>
                  <div id="qr-periods-amt" class="text-sm font-bold tabular-nums mt-0.5">${global.Store.formatMoney(unpaidPeriodsTotal)}</div>
                </button>
              ` : ''}
              <button type="button" data-qr-mode="sessions" data-qr-amt="${sessionAmt}" class="qr-mode-btn p-2.5 rounded-2xl border text-left transition ${unpaidPeriods.length === 0 ? 'col-span-2' : ''}">
                <div class="text-[11px] font-bold flex items-center gap-1"><span class="qr-chk"></span> Theo buổi (${sum.attendedSessions}b)</div>
                <div class="text-sm font-bold tabular-nums mt-0.5">${global.Store.formatMoney(sessionAmt)}</div>
              </button>
            </div>
            ${unpaidPeriods.length > 0 ? `
              <div class="pt-2 border-t border-slate-100 space-y-1.5 text-[11px] text-slate-600">
                ${unpaidPeriods.length > 1 ? `<div class="text-[10.5px] font-semibold text-slate-400">Tích chọn đợt cần tạo QR &amp; gửi tin:</div>` : ''}
                ${unpaidPeriods.map((up) => `
                  <label class="flex items-center justify-between gap-2 px-3 py-1.5 rounded-full bg-slate-50/80 border border-slate-200/80 hover:border-emerald-300 cursor-pointer transition">
                    <span class="flex items-center gap-2 min-w-0">
                      <input type="checkbox" data-qr-period="${esc(up.id)}" ${initialPeriodSet.has(up.id) ? 'checked' : ''} class="w-4 h-4 accent-emerald-600 shrink-0" />
                      <span class="truncate text-slate-700 font-semibold">${esc(up.name)} <span class="text-slate-400 font-normal">(${up.plannedSessions}b)</span></span>
                    </span>
                    <b class="text-slate-800 shrink-0 tabular-nums">${global.Store.formatMoney(up.remainingInPeriod)}</b>
                  </label>
                `).join('')}
              </div>
            ` : ''}
          </div>
          <div class="grid grid-cols-2 gap-1 p-1 rounded-full bg-teal-900/10" id="qr-brand-toggle">
            ${BRAND_OPTIONS.map((opt) => {
              const on = getBrandName() === opt;
              const shortLbl = opt === 'TOÁN THẦY VIỆT' ? 'Toán Thầy Việt' : 'HKD Thao Viet';
              return `<button type="button" data-qr-brand="${esc(opt)}" class="h-8 px-2.5 rounded-full text-[11px] font-bold transition truncate ${on ? 'theme-accent-btn shadow-xs' : 'text-teal-950/75 hover:text-teal-950'}">${on ? '✓ ' : ''}${shortLbl}</button>`;
            }).join('')}
          </div>
          ${banks.length === 0 ? `<div class="p-3 rounded-2xl bg-amber-50 text-xs text-amber-900">Vào mục <b>Cài đặt → Tài khoản VietQR</b> để điền số tài khoản ngân hàng.</div>` : `
            <div>
              <label class="block text-xs font-bold text-slate-600 mb-1">Tài khoản nhận</label>
              <select id="qr-bank" class="w-full h-10 px-3.5 rounded-full border border-slate-200 text-xs font-semibold bg-white">
                ${banks.map((b, i) => `<option value="${i}">${esc(b.label)} (${esc(b.bankId)})</option>`).join('')}
              </select>
            </div>
          `}
          <div class="grid grid-cols-2 gap-2">
            <div>
              <div class="flex items-center justify-between gap-1 mb-1">
                <label class="text-xs font-bold text-slate-600">Số tiền</label>
                <span id="qr-amt-fmt" class="text-[11px] font-bold text-emerald-700 tabular-nums whitespace-nowrap">${global.Store.formatMoney(defaultAmt)}</span>
              </div>
              <input id="qr-amt" type="number" step="50000" value="${defaultAmt}" class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-white text-sm font-bold text-emerald-700 tabular-nums" />
            </div>
            <div><label class="block text-xs font-bold text-slate-600 mb-1">Nội dung CK</label><input id="qr-info" value="${esc(buildQrTransferInfo(st, selectedMode === 'periods' ? unpaidPeriods.filter((up) => initialPeriodSet.has(up.id)) : null))}" class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-white text-xs" /></div>
          </div>
          ${banks.length > 0 ? `<div class="flex justify-center p-2.5 ios-inset-list"><img id="qr-img" src="" alt="Phiếu VietQR" class="max-h-80 w-auto rounded-2xl object-contain shadow-xs" /></div>` : ''}
          ${zHintButtons ? `<div class="flex flex-wrap items-center justify-center gap-1.5 bg-slate-50/80 border border-slate-200/80 rounded-2xl px-2.5 py-2"><span class="text-[10.5px] font-semibold text-slate-500">Chạm copy SĐT Zalo:</span>${zHintButtons}</div>` : ''}
        </div>
      `,
      footerHtml: `${global.Store.isAdmin() ? `<button type="button" id="qr-edit-tpl" class="mr-auto px-3 py-2 rounded-full border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 text-xs font-bold whitespace-nowrap">Mẫu tin</button>` : ''}<button type="button" id="qr-close" class="btn-secondary !rounded-full whitespace-nowrap">Đóng</button>${banks.length > 0 ? `<button type="button" id="qr-share-img" class="px-3 py-2 rounded-full border theme-accent-soft-btn text-xs font-bold whitespace-nowrap">${isMobileDevice() ? 'Gửi phiếu QR' : 'Copy QR'}</button>` : ''}<button type="button" id="qr-zalo" class="btn-primary !rounded-full whitespace-nowrap">Mở Zalo</button>`,
      onMount: (root, close) => {
        let copiedZaloPhone = '';
        let selectedQrBrand = getBrandName();
        root.querySelector('#qr-close')?.addEventListener('click', close);
        root.querySelectorAll('[data-copy-zalo-phone]').forEach((b) => b.addEventListener('click', () => {
          const rawPhone = b.dataset.copyZaloPhone || '';
          const phone = (normalizeZaloPhone ? normalizeZaloPhone(rawPhone) : rawPhone.replace(/\D/g, '')) || rawPhone;
          const role = b.dataset.copyZaloRole || '';
          if (!phone) return;
          copiedZaloPhone = phone;
          copyText(phone);
          root.querySelectorAll('[data-copy-zalo-phone]').forEach((x) => {
            x.classList.remove('border-emerald-500', 'bg-emerald-50', 'ring-1', 'ring-emerald-300');
          });
          b.classList.add('border-emerald-500', 'bg-emerald-50', 'ring-1', 'ring-emerald-300');
          showToast(`Đã copy SĐT ${role ? role + ': ' : ''}${phone} — sẽ giữ nguyên khi bấm Gửi phiếu QR.`, 'success');
        }));
        root.querySelector('#qr-edit-tpl')?.addEventListener('click', () => {
          close();
          openMessageTemplatesModal('tuition_remind');
        });
        const selectedPeriodIds = new Set(initialPeriodSet);
        const getSelectedPeriods = () => unpaidPeriods.filter((up) => selectedPeriodIds.has(up.id));
        const getSelectedPeriodsTotal = () => getSelectedPeriods().reduce((a, x) => a + x.remainingInPeriod, 0);
        const syncPeriodSummary = () => {
          const sel = getSelectedPeriods();
          const tot = getSelectedPeriodsTotal();
          const pBtn = root.querySelector('[data-qr-mode="periods"]');
          const pLbl = root.querySelector('#qr-periods-lbl');
          const pAmt = root.querySelector('#qr-periods-amt');
          if (pBtn) pBtn.dataset.qrAmt = String(tot);
          if (pLbl) pLbl.textContent = `Theo đợt (${sel.length})`;
          if (pAmt) pAmt.textContent = global.Store.formatMoney(tot);
        };
        const syncModeStyles = () => {
          root.querySelectorAll('.qr-mode-btn').forEach((btn) => {
            const on = btn.dataset.qrMode === selectedMode;
            const chk = btn.querySelector('.qr-chk');
            if (chk) chk.textContent = on ? '✓' : '○';
            btn.className = on
              ? `qr-mode-btn p-2 rounded-xl border border-transparent theme-accent-btn shadow-sm text-left transition ${unpaidPeriods.length === 0 ? 'col-span-2' : ''}`
              : `qr-mode-btn p-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:border-indigo-300 text-left transition ${unpaidPeriods.length === 0 ? 'col-span-2' : ''}`;
          });
          const badge = root.querySelector('#qr-mode-badge');
          if (badge) {
            if (selectedMode === 'periods') {
              badge.textContent = 'Đang chọn: Theo đợt';
              badge.className = 'px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-100 text-indigo-800 shrink-0 whitespace-nowrap';
            } else if (selectedMode === 'sessions') {
              badge.textContent = 'Đang chọn: Theo buổi';
              badge.className = 'px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 text-emerald-800 shrink-0 whitespace-nowrap';
            } else {
              badge.textContent = 'Số tiền tự nhập';
              badge.className = 'px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-800 shrink-0 whitespace-nowrap';
            }
          }
        };
        const BANK_BINS = {
          MB: 970422, VCB: 970436, BIDV: 970418, ICB: 970415,
          TCB: 970407, ACB: 970416, VPB: 970432, VBA: 970405,
          TPB: 970423, STB: 970403, VIB: 970441, SHB: 970443,
        };
        const dataUrlToPngBlob = (dataUrl) => {
          const comma = dataUrl.indexOf(',');
          if (comma === -1) return null;
          const b64 = dataUrl.slice(comma + 1);
          const bin = atob(b64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          return new Blob([bytes], { type: 'image/png' });
        };
        let cachedQrBlob = null;
        let cachedQrJpegBlob = null;
        let cachedQrKey = '';
        let qrLastErr = '';
        let qrLoadToken = 0;
        const qrImgEl = root.querySelector('#qr-img');
        const shareBtnEl = root.querySelector('#qr-share-img');
        const defaultShareLabel = isMobileDevice() ? 'Gửi phiếu QR' : 'Copy phiếu QR';
        const setShareReady = (state) => {
          if (!shareBtnEl) return;
          if (state === 'loading') {
            shareBtnEl.textContent = 'Đang tạo phiếu...';
            shareBtnEl.disabled = true;
            shareBtnEl.classList.add('opacity-60');
          } else {
            shareBtnEl.textContent = defaultShareLabel;
            shareBtnEl.disabled = false;
            shareBtnEl.classList.remove('opacity-60');
          }
        };
        const getCleanRemindMsg = (bank, amt, info) => {
          const msgMode = selectedMode === 'periods' ? 'periods' : 'sessions';
          const msgRaw = buildTuitionRemindMessage(st, sum, msgMode, amt, bank, info, '', getSelectedPeriods());
          return msgRaw
            .replace(/\n?\s*[-•*]?\s*Mã QR thanh toán\s*:.*(?:\r?\n)?/gi, '\n')
            .replace(/https?:\/\/img\.vietqr\.io\S*/gi, '')
            // Tách tên chủ TK dài sang dòng riêng cho gọn, dễ đọc trên phiếu
            .replace(/^(\s*[-•*]?\s*Số tài khoản\s*:\s*[^\n(]+?)\s*\(\s*([^-\n)]+?)\s*-\s*([^\n)]+?)\s*\)\s*$/gim, '$1 ($2)\n- Chủ tài khoản: $3')
            .replace(/\n{3,}/g, '\n\n')
            .trim();
        };
        const wrapCanvasStyledLines = (ctx, text, maxWidth, styleFn) => {
          const out = [];
          const paras = String(text || '').split(/\r?\n/);
          for (const para of paras) {
            if (!para.trim()) { out.push({ text: '', style: null }); continue; }
            const stInfo = styleFn(para);
            ctx.font = stInfo.font;
            const words = para.split(/\s+/);
            let line = '';
            for (const w of words) {
              const test = line ? `${line} ${w}` : w;
              if (ctx.measureText(test).width > maxWidth && line) {
                out.push({ text: line, style: stInfo });
                line = w;
              } else {
                line = test;
              }
            }
            if (line) out.push({ text: line, style: stInfo });
          }
          return out;
        };
        const renderCombinedQrCard = (qrImg, bank, amt, info, token) => {
          try {
            const W = 900;
            const PAD = 36;
            const FONT_STACK = "'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
            const cs = getComputedStyle(document.documentElement);
            const acc1 = (cs.getPropertyValue('--accent') || '').trim() || '#1d7382';
            const acc2 = (cs.getPropertyValue('--accent-2') || '').trim() || '#2c8c99';
            const msgText = getCleanRemindMsg(bank, amt, info);

            const measureCv = document.createElement('canvas');
            const mCtx = measureCv.getContext('2d');
            const getParaStyle = (para) => {
              const lower = para.toLowerCase();
              if (lower.includes('tổng số tiền cần nộp')) {
                return { font: `700 22.5px ${FONT_STACK}`, color: acc1 };
              }
              if (
                lower.includes('thông tin chuyển khoản')
                || lower.includes('số tài khoản:')
                || lower.includes('chủ tài khoản:')
                || lower.includes('nội dung chuyển khoản:')
              ) {
                return { font: `700 21px ${FONT_STACK}`, color: '#0f172a' };
              }
              return { font: `500 21.5px ${FONT_STACK}`, color: '#1e293b' };
            };
            const maxTextW = W - PAD * 2 - 44;
            const wrapped = wrapCanvasStyledLines(mCtx, msgText, maxTextW, getParaStyle);
            const lineH = 33;
            const headerH = 122;
            const msgPadY = 24;
            const msgBoxH = Math.max(76, wrapped.length * lineH + msgPadY * 2);
            const qrNaturalW = qrImg.naturalWidth || 540;
            const qrNaturalH = qrImg.naturalHeight || 640;
            const qrDrawW = 468;
            const qrDrawH = Math.round(qrDrawW * (qrNaturalH / qrNaturalW));
            const footerH = 54;
            const H = headerH + 22 + msgBoxH + 20 + qrDrawH + 26 + footerH;

            const cv = document.createElement('canvas');
            cv.width = W;
            cv.height = H;
            const ctx = cv.getContext('2d');

            // Nền tổng thể trắng sạch
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(0, 0, W, H);

            // Header gradient theo giao diện đang chọn
            const hGrad = ctx.createLinearGradient(0, 0, W, 0);
            hGrad.addColorStop(0, acc1);
            hGrad.addColorStop(1, acc2);
            ctx.fillStyle = hGrad;
            ctx.fillRect(0, 0, W, headerH);

            ctx.fillStyle = 'rgba(255,255,255,0.88)';
            ctx.font = `600 18px ${FONT_STACK}`;
            ctx.textAlign = 'left';
            ctx.fillText(`${selectedQrBrand} · THÔNG BÁO HỌC PHÍ`, PAD, 45);

            ctx.fillStyle = '#ffffff';
            ctx.font = `700 32px ${FONT_STACK}`;
            const titleLine = st.fullName;
            ctx.fillText(titleLine, PAD, 90);

            // Nhãn Mã HS & Nhóm căn phải cho cân đối 2 bên đầu phiếu
            const badgeText = `${st.studentCode ? st.studentCode + ' · ' : ''}Nhóm ${st.groupCode}`;
            ctx.font = `700 18px ${FONT_STACK}`;
            const bw = ctx.measureText(badgeText).width + 32;
            const bh = 38;
            const bx = W - PAD - bw;
            const by = Math.round((headerH - bh) / 2);
            ctx.fillStyle = 'rgba(255,255,255,0.18)';
            ctx.strokeStyle = 'rgba(255,255,255,0.38)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 12);
            else ctx.rect(bx, by, bw, bh);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.fillText(badgeText, bx + bw / 2, by + 25);
            ctx.textAlign = 'left';

            // Khung nội dung tin nhắn có nhấn đậm các dòng quan trọng
            const msgY = headerH + 22;
            const msgX = PAD;
            const msgW = W - PAD * 2;
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 2;
            ctx.beginPath();
            if (ctx.roundRect) ctx.roundRect(msgX, msgY, msgW, msgBoxH, 18);
            else ctx.rect(msgX, msgY, msgW, msgBoxH);
            ctx.fill();
            ctx.stroke();

            let ty = msgY + msgPadY + 22;
            for (const item of wrapped) {
              if (item.text && item.style) {
                ctx.fillStyle = item.style.color;
                ctx.font = item.style.font;
                ctx.fillText(item.text, msgX + 22, ty);
              }
              ty += lineH;
            }

            // Khung mã VietQR sắc nét, thu gọn khoảng trống thừa
            const qrY = msgY + msgBoxH + 20;
            const qrX = Math.round((W - qrDrawW) / 2);
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#e2e8f0';
            ctx.lineWidth = 2;
            ctx.beginPath();
            if (ctx.roundRect) ctx.roundRect(qrX - 16, qrY - 8, qrDrawW + 32, qrDrawH + 16, 20);
            else ctx.rect(qrX - 16, qrY - 8, qrDrawW + 32, qrDrawH + 16);
            ctx.fill();
            ctx.stroke();
            ctx.drawImage(qrImg, qrX, qrY, qrDrawW, qrDrawH);

            // Chân phiếu gọn gàng kèm ngày xuất phiếu
            ctx.fillStyle = '#64748b';
            ctx.font = `600 18px ${FONT_STACK}`;
            ctx.textAlign = 'center';
            ctx.fillText(`Quét mã VietQR để chuyển khoản nhanh  ·  Ngày xuất: ${isoToVN(isoToday(0))}`, W / 2, H - 22);

            const previewUrl = cv.toDataURL('image/jpeg', 0.92);
            if (token === qrLoadToken && qrImgEl) qrImgEl.src = previewUrl;
            if (cv.toBlob) {
              cv.toBlob((jb) => {
                if (token === qrLoadToken && jb && jb.size > 0) cachedQrJpegBlob = jb;
              }, 'image/jpeg', 0.92);
              cv.toBlob((pb) => {
                if (token === qrLoadToken && pb && pb.size > 0) cachedQrBlob = pb;
              }, 'image/png');
            }
          } catch {}
        };
        const preloadQrBlob = (bank, amt, info) => {
          cachedQrBlob = null;
          cachedQrJpegBlob = null;
          qrLastErr = '';
          const acqId = BANK_BINS[String(bank && bank.bankId || '').toUpperCase()] || Number(bank && bank.bankId) || 0;
          const periodKey = Array.from(selectedPeriodIds).sort().join(',');
          const key = `${acqId}|${bank && bank.accountNo || ''}|${amt}|${info}|${selectedMode}|${periodKey}|${selectedQrBrand}`;
          cachedQrKey = key;
          const myToken = ++qrLoadToken;
          if (!bank || !bank.accountNo || !acqId) {
            qrLastErr = 'Mã ngân hàng chưa hợp lệ';
            setShareReady('ready');
            return;
          }
          setShareReady('loading');
          fetch('https://api.vietqr.io/v2/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              accountNo: String(bank.accountNo).replace(/\s+/g, ''),
              accountName: removeDiacritics(bank.accountName || '').toUpperCase(),
              acqId,
              amount: Math.max(0, Number(amt) || 0),
              addInfo: removeDiacritics(info || '').slice(0, 50),
              format: 'text',
              template: 'compact2',
            }),
          })
            .then((res) => res.json())
            .then((json) => {
              if (myToken !== qrLoadToken) return;
              const dataUrl = json && json.data && json.data.qrDataURL;
              if (json && json.code === '00' && dataUrl && dataUrl.startsWith('data:image/')) {
                const pngBlob = dataUrlToPngBlob(dataUrl);
                if (pngBlob && pngBlob.size > 0) {
                  cachedQrBlob = pngBlob;
                  const tmpImg = new Image();
                  tmpImg.onload = () => {
                    if (myToken !== qrLoadToken) return;
                    renderCombinedQrCard(tmpImg, bank, amt, info, myToken);
                    setShareReady('ready');
                  };
                  tmpImg.onerror = () => {
                    if (myToken !== qrLoadToken) return;
                    if (qrImgEl) qrImgEl.src = dataUrl;
                    setShareReady('ready');
                  };
                  tmpImg.src = dataUrl;
                  return;
                }
              }
              qrLastErr = (json && (json.desc || ('code ' + json.code))) || 'Không tạo được PNG';
              setShareReady('ready');
            })
            .catch((err) => {
              if (myToken !== qrLoadToken) return;
              qrLastErr = (err && err.message) || 'Lỗi mạng';
              setShareReady('ready');
            });
        };
        const upd = () => {
          syncModeStyles();
          const amtFmtEl = root.querySelector('#qr-amt-fmt');
          if (amtFmtEl) amtFmtEl.textContent = global.Store.formatMoney(Number(root.querySelector('#qr-amt')?.value) || 0);
          if (!banks.length) return;
          const b = banks[Number(root.querySelector('#qr-bank').value) || 0];
          const amt = Number(root.querySelector('#qr-amt').value) || 0;
          const info = root.querySelector('#qr-info').value;
          const nextUrl = buildVietQrUrl(b, amt, info);
          if (qrImgEl && !cachedQrBlob && qrImgEl.src !== nextUrl) qrImgEl.src = nextUrl;
          const acqId = BANK_BINS[String(b && b.bankId || '').toUpperCase()] || Number(b && b.bankId) || 0;
          const periodKey = Array.from(selectedPeriodIds).sort().join(',');
          const key = `${acqId}|${b && b.accountNo || ''}|${amt}|${info}|${selectedMode}|${periodKey}|${selectedQrBrand}`;
          if (key !== cachedQrKey) {
            if (qrImgEl) qrImgEl.src = nextUrl;
            preloadQrBlob(b, amt, info);
          }
        };
        root.querySelector('#qr-bank')?.addEventListener('change', upd);
        root.querySelectorAll('[data-qr-brand]').forEach((b) => b.addEventListener('click', () => {
          selectedQrBrand = b.dataset.qrBrand || 'TOÁN THẦY VIỆT';
          if (global.Store.isAdmin() && global.Store.setReceiptBrandName) {
            global.Store.setReceiptBrandName(selectedQrBrand);
          }
          root.querySelectorAll('[data-qr-brand]').forEach((x) => {
            const on = x.dataset.qrBrand === selectedQrBrand;
            const shortLbl = x.dataset.qrBrand === 'TOÁN THẦY VIỆT' ? 'Toán Thầy Việt' : 'HKD Thao Viet';
            x.textContent = `${on ? '✓ ' : ''}${shortLbl}`;
            x.className = `h-8 px-2 rounded-lg border text-[11px] font-bold transition truncate ${on ? 'border-transparent theme-accent-btn' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`;
          });
          upd();
        }));
        root.querySelector('#qr-amt')?.addEventListener('input', () => {
          const val = Number(root.querySelector('#qr-amt').value) || 0;
          if (unpaidPeriods.length > 0 && val === getSelectedPeriodsTotal()) selectedMode = 'periods';
          else if (val === sessionAmt) selectedMode = 'sessions';
          else selectedMode = 'custom';
          upd();
        });
        root.querySelector('#qr-info')?.addEventListener('input', upd);
        root.querySelectorAll('[data-qr-period]').forEach((chk) => chk.addEventListener('change', () => {
          const pid = chk.dataset.qrPeriod;
          if (!chk.checked && selectedPeriodIds.size <= 1 && selectedPeriodIds.has(pid)) {
            chk.checked = true;
            showToast('Cần chọn ít nhất 1 đợt (hoặc bấm nút Theo buổi).', 'info');
            return;
          }
          if (chk.checked) selectedPeriodIds.add(pid);
          else selectedPeriodIds.delete(pid);
          syncPeriodSummary();
          selectedMode = 'periods';
          root.querySelector('#qr-amt').value = String(getSelectedPeriodsTotal());
          const infoEl = root.querySelector('#qr-info');
          if (infoEl && !infoEl.dataset.manualEdit) {
            infoEl.value = buildQrTransferInfo(st, getSelectedPeriods());
          }
          upd();
        }));
        root.querySelector('#qr-info')?.addEventListener('input', (e) => { e.target.dataset.manualEdit = '1'; });
        root.querySelectorAll('.qr-mode-btn').forEach((b) => b.addEventListener('click', () => {
          selectedMode = b.dataset.qrMode;
          root.querySelector('#qr-amt').value = selectedMode === 'periods' ? String(getSelectedPeriodsTotal()) : b.dataset.qrAmt;
          const infoEl = root.querySelector('#qr-info');
          if (infoEl && !infoEl.dataset.manualEdit) {
            infoEl.value = buildQrTransferInfo(st, selectedMode === 'periods' ? getSelectedPeriods() : null);
          }
          upd();
        }));
        upd();
        root.querySelector('#qr-share-img')?.addEventListener('click', () => {
          const b = banks.length ? banks[Number(root.querySelector('#qr-bank').value) || 0] : null;
          const amt = Number(root.querySelector('#qr-amt').value) || 0;
          const info = root.querySelector('#qr-info').value;
          const qrUrl = b ? buildVietQrUrl(b, amt, info) : '';
          if (!qrUrl) return showToast('Chưa có thông tin ngân hàng VietQR.', 'error');
          const msgMode = selectedMode === 'periods' ? 'periods' : 'sessions';
          const msgRaw = buildTuitionRemindMessage(st, sum, msgMode, amt, b, info, '', getSelectedPeriods());
          // Đã gửi kèm ảnh PNG mã QR nên lược bỏ dòng link ảnh QR thừa trong tin nhắn
          const msg = msgRaw.replace(/\n?\s*[-•*]?\s*Mã QR thanh toán\s*:.*(?:\r?\n)?/gi, '\n').replace(/\n{3,}/g, '\n\n').trim();
          const safeName = `VietQR-${removeDiacritics(st.fullName || 'hoc-sinh').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '')}.png`;
          const blob = cachedQrBlob;
          if (!blob) {
            copyText(msg);
            showToast(`Chưa tạo được ảnh QR PNG${qrLastErr ? ` (${qrLastErr})` : ''}. Đã copy sẵn tin nhắn.`, 'info');
            return;
          }
          // Mobile: gọi navigator.share ĐỒNG BỘ, KHÔNG gọi clipboard.writeText trước đó (tránh iOS WebKit khóa/đơ Zalo Share Extension)
          if (isMobileDevice() && typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof File !== 'undefined') {
            const shareBlob = cachedQrJpegBlob || blob;
            const shareExt = cachedQrJpegBlob ? '.jpg' : '.png';
            const shareType = cachedQrJpegBlob ? 'image/jpeg' : 'image/png';
            const shareFile = new File([shareBlob], safeName.replace(/\.png$/i, shareExt), { type: shareType });
            const canShareFile = typeof navigator.canShare !== 'function' || navigator.canShare({ files: [shareFile] });
            if (canShareFile) {
              try {
                navigator.share({ files: [shareFile] })
                  .then(() => {
                    if (global.Store.markStudentReminded) global.Store.markStudentReminded(st.id);
                    if (copiedZaloPhone) {
                      showToast(`Đã giữ SĐT ${copiedZaloPhone} để dán tìm trên Zalo (đã đánh dấu nhắc hôm nay).`, 'success');
                    } else {
                      showToast('Đã chia sẻ phiếu học phí & đánh dấu nhắc hôm nay.', 'success');
                    }
                  })
                  .catch((err) => {
                    if (err && err.name === 'AbortError') return;
                    if (!copiedZaloPhone) copyText(msg);
                    showToast('Nhấn giữ trực tiếp ảnh QR ở trên để Lưu/Gửi Zalo.', 'info');
                  });
                return;
              } catch {}
            }
          }
          // PC (hoặc trình duyệt không hỗ trợ Share Sheet): mở bộ chọn SĐT Zalo kèm imageBase64 (tự dán qua Zalo PC Bridge) + copy PNG dự phòng để Ctrl+V
          if (!isMobileDevice()) {
            const reader = new FileReader();
            reader.onloadend = () => {
              const b64 = typeof reader.result === 'string' ? reader.result : '';
              if (navigator.clipboard && typeof ClipboardItem !== 'undefined' && navigator.clipboard.write) {
                navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).catch(() => {});
              }
              openZaloRecipientPicker(st, msg, `Gửi ảnh QR Zalo — ${st.fullName}`, () => {
                if (global.Store.markStudentReminded) global.Store.markStudentReminded(st.id);
              }, b64 ? { imageBase64: b64 } : {});
            };
            reader.readAsDataURL(blob);
            return;
          }
          if (navigator.clipboard && typeof ClipboardItem !== 'undefined' && navigator.clipboard.write) {
            navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
              .then(() => showToast('Đã copy ảnh QR! Sang Zalo bấm Ctrl + V để dán gửi.', 'success'))
              .catch(() => {
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = safeName;
                a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 1500);
                copyText(msg);
                showToast('Đã tải ảnh QR & copy tin nhắn để gửi Zalo.', 'info');
              });
            return;
          }
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = safeName;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1500);
          copyText(msg);
          showToast('Đã tải ảnh QR & copy tin nhắn để gửi Zalo.', 'info');
        });
        root.querySelector('#qr-zalo')?.addEventListener('click', () => {
          const b = banks.length ? banks[Number(root.querySelector('#qr-bank').value) || 0] : null;
          const amt = Number(root.querySelector('#qr-amt').value) || 0;
          const info = root.querySelector('#qr-info').value;
          const qrUrl = b ? buildVietQrUrl(b, amt, info) : '';
          const msgMode = selectedMode === 'periods' ? 'periods' : 'sessions';
          const msg = buildTuitionRemindMessage(st, sum, msgMode, amt, b, info, qrUrl, getSelectedPeriods());
          openZaloRecipientPicker(st, msg, `Gửi VietQR Zalo — ${st.fullName}`);
        });
      }
    });
  }

  function openGroupModal(groupCode, onSaved) {
    const existing = groupCode ? global.Store.getGroup(groupCode) : null;
    const slots = global.Store.data.timeSlots || [];
    const periods = global.Store.data.periods || [];
    const g = existing || { code: '', grade: 10, name: '', scheduleLabel: '', pricePerSession: 50000, deductAbsent: true, defaultSlot: slots[2] || slots[0] || '', defaultSlots: [], weeklySchedule: [], periodSlots: {}, color: '#2563eb' };
    const weekDays = [
      { day: 1, label: 'Thứ 2' },
      { day: 2, label: 'Thứ 3' },
      { day: 3, label: 'Thứ 4' },
      { day: 4, label: 'Thứ 5' },
      { day: 5, label: 'Thứ 6' },
      { day: 6, label: 'Thứ 7' },
      { day: 0, label: 'Chủ nhật' }
    ];
    const wsMap = new Map();
    (Array.isArray(g.weeklySchedule) ? g.weeklySchedule : []).forEach((ws) => {
      if (!wsMap.has(Number(ws.day))) wsMap.set(Number(ws.day), ws.slot || g.defaultSlot || slots[0] || '');
    });
    const allSlotOpts = [...new Set([...slots, ...(Array.from(wsMap.values()).filter(Boolean))])];

    openModal({
      title: existing ? `Cài đặt & Đổi tên — ${existing.name}` : 'Tạo nhóm lớp mới',
      size: 'lg',
      bodyHtml: `
        <form id="grp-form" class="space-y-3.5">
          <div class="ios-inset-list p-3.5 space-y-3">
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div><label class="block text-xs font-bold text-slate-600 mb-1">Mã nhóm *</label><input name="code" required value="${esc(g.code)}" placeholder="10.4" class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-sm font-bold" /></div>
              <div><label class="block text-xs font-bold text-slate-600 mb-1">Khối</label>
                <select name="grade" class="w-full h-10 px-3.5 rounded-full border border-slate-200 text-sm font-semibold bg-white">
                  <option value="12" ${g.grade === 12 ? 'selected' : ''}>Khối 12</option>
                  <option value="11" ${g.grade === 11 ? 'selected' : ''}>Khối 11</option>
                  <option value="10" ${g.grade === 10 ? 'selected' : ''}>Khối 10</option>
                </select>
              </div>
              <div><label class="block text-xs font-bold text-slate-600 mb-1">Tên hiển thị</label><input name="name" value="${esc(g.name)}" placeholder="Nhóm 10.4" class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-sm" /></div>
              <div><label class="block text-xs font-bold text-slate-600 mb-1">Màu nhóm</label><input name="color" type="color" value="${esc(g.color)}" class="w-full h-10 rounded-full border border-slate-200 p-1 bg-white cursor-pointer" /></div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div><label class="block text-xs font-bold text-slate-600 mb-1">Đơn giá 1 buổi mặc định (VNĐ)</label><input name="pricePerSession" type="number" step="1000" min="0" value="${Number(g.pricePerSession) || 50000}" class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-sm font-bold text-emerald-700 tabular-nums" /></div>
              <div class="flex items-end pb-1.5">
                <label class="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input type="checkbox" name="deductAbsent" ${g.deductAbsent !== false ? 'checked' : ''} class="accent-teal-600" /> Trừ tiền buổi vắng (chỉ tính buổi thực học)
                </label>
              </div>
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-600 mb-1">Link nhóm Zalo lớp <span class="font-normal text-slate-400">(tùy chọn)</span></label>
              <input name="zaloGroupUrl" type="url" value="${esc(g.zaloGroupUrl || '')}" placeholder="https://zalo.me/g/..." class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-xs font-medium text-teal-700" />
            </div>
          </div>

          <!-- THỜI KHÓA BIỂU CỐ ĐỊNH CỦA NHÓM (CHỌN THỨ & KHUNG GIỜ RIÊNG TỪNG THỨ) -->
          <div style="--card-tint: #0d9488;" class="glass-tint-card p-3.5 space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div class="text-xs font-bold text-teal-950">Thời khóa biểu cố định của nhóm</div>
                <div class="text-[11px] text-teal-800/80">Tự động hiển thị lên Trang chủ &amp; Lịch tháng.</div>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                ${existing ? `<button type="button" id="g-infer-ws" class="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">↻ Tự suy</button>` : ''}
                <button type="button" id="g-edit-slots" class="px-2.5 py-1 rounded-full bg-white text-teal-800 border border-teal-200 text-[11px] font-bold">Khung giờ</button>
              </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              ${weekDays.map((wd) => {
                const isOn = wsMap.has(wd.day);
                const curSl = wsMap.get(wd.day) || g.defaultSlot || allSlotOpts[0] || '';
                return `
                  <div class="ws-day-row px-3 py-1.5 rounded-full border ${isOn ? 'border-teal-300 bg-white' : 'border-slate-200/80 bg-white/60'} flex items-center justify-between gap-2">
                    <label class="inline-flex items-center gap-2 text-xs font-bold ${isOn ? 'text-teal-950' : 'text-slate-500'} cursor-pointer shrink-0">
                      <input type="checkbox" class="ws-day-chk accent-teal-600" name="ws_day_${wd.day}" ${isOn ? 'checked' : ''} />
                      <span class="w-14">${wd.label}</span>
                    </label>
                    <select name="ws_slot_${wd.day}" class="ws-day-sel flex-1 px-2.5 py-1 rounded-full border border-slate-200 bg-white text-xs font-semibold text-slate-800 ${isOn ? '' : 'opacity-45'}" ${isOn ? '' : 'disabled'}>
                      ${allSlotOpts.map((sl) => `<option value="${esc(sl)}" ${sl === curSl ? 'selected' : ''}>${esc(sl)}</option>`).join('')}
                    </select>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div class="text-xs font-bold text-slate-800">Tên đợt, Học phí, Photo & Phí khác theo từng đợt — Nhóm ${esc(g.code || 'mới')}</div>
                <div class="text-[11px] text-slate-500">Sửa tên đợt ở đây chỉ áp dụng riêng cho nhóm này (không ảnh hưởng các nhóm khác).</div>
              </div>
              <button type="button" id="g-manage-periods" class="text-xs font-bold theme-accent-text hover:underline shrink-0">⚙ Quản lý đợt chung</button>
            </div>
            <div class="space-y-2">
              ${periods.map((per) => {
                const cfg = existing
                  ? global.Store.getGroupPeriodConfig(existing.code, per)
                  : {
                      name: per.name,
                      disabled: false,
                      plannedSessions: per.plannedSessions || 24,
                      rawPlannedSessions: per.plannedSessions || 24,
                      unitPrice: Number(g.pricePerSession) || 50000,
                      materialFeePerStudent: per.materialFeePerStudent || 0,
                      rawMaterialFeePerStudent: per.materialFeePerStudent || 0,
                      otherFeePerStudent: per.otherFeePerStudent || 0,
                      rawOtherFeePerStudent: per.otherFeePerStudent || 0,
                      otherFeeNote: per.otherFeeNote || '',
                      expectedPerStudent: (per.plannedSessions || 24) * (Number(g.pricePerSession) || 50000) + (per.materialFeePerStudent || 0) + (per.otherFeePerStudent || 0)
                    };
                const isOff = !!cfg.disabled;
                const dispSess = cfg.rawPlannedSessions !== undefined ? cfg.rawPlannedSessions : cfg.plannedSessions;
                const dispMat = cfg.rawMaterialFeePerStudent !== undefined ? cfg.rawMaterialFeePerStudent : cfg.materialFeePerStudent;
                const dispOth = cfg.rawOtherFeePerStudent !== undefined ? cfg.rawOtherFeePerStudent : cfg.otherFeePerStudent;
                return `
                  <div class="gp-card p-2.5 rounded-xl border space-y-1.5 text-xs transition ${isOff ? 'bg-slate-100/70 border-slate-200 opacity-70' : 'bg-white border-slate-200'}" data-gp-pid="${esc(per.id)}">
                    <input type="hidden" name="gp_disabled_${esc(per.id)}" value="${isOff ? '1' : '0'}" />
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div class="flex items-center gap-1.5 flex-1 min-w-[160px]">
                        <span class="text-[10px] font-bold text-slate-400 shrink-0">Tên đợt:</span>
                        <input name="gp_name_${esc(per.id)}" value="${esc(cfg.name || per.name)}" placeholder="${esc(per.name)}" class="flex-1 min-w-0 px-2 py-1 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800 ${isOff ? 'line-through text-slate-400' : ''}" />
                      </div>
                      <div class="flex items-center gap-2 shrink-0">
                        <span id="gp_tot_${esc(per.id)}" class="font-bold ${isOff ? 'text-slate-400' : 'text-emerald-700'} tabular-nums">${isOff ? 'Đã bỏ khỏi nhóm này' : `Tổng: ${global.Store.formatMoney(cfg.expectedPerStudent)} / HS`}</span>
                        <button type="button" data-gp-toggle="${esc(per.id)}" class="px-2 py-1 rounded-lg text-[11px] font-bold transition ${isOff ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200' : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'}">
                          ${isOff ? '↺ Bật lại' : '✕ Bỏ đợt này'}
                        </button>
                      </div>
                    </div>
                    <div class="gp-fields space-y-1.5 ${isOff ? 'hidden' : ''}">
                      <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        <div>
                          <label class="block text-[10px] font-bold text-slate-400 mb-0.5">Số buổi</label>
                          <input name="gp_sess_${esc(per.id)}" type="number" min="0" value="${dispSess}" class="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold tabular-nums" />
                        </div>
                        <div>
                          <label class="block text-[10px] font-bold text-slate-400 mb-0.5">Tiền / buổi</label>
                          <input name="gp_unit_${esc(per.id)}" type="number" step="1000" min="0" value="${cfg.unitPrice}" class="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold theme-accent-text tabular-nums" />
                        </div>
                        <div>
                          <label class="block text-[10px] font-bold text-slate-400 mb-0.5">Photo tài liệu</label>
                          <input name="gp_mat_${esc(per.id)}" type="number" step="1000" min="0" value="${dispMat}" class="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 tabular-nums" />
                        </div>
                        <div>
                          <label class="block text-[10px] font-bold text-slate-400 mb-0.5">Phí khác</label>
                          <input name="gp_oth_${esc(per.id)}" type="number" step="1000" min="0" value="${dispOth}" class="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-amber-800 tabular-nums" />
                        </div>
                      </div>
                      <div>
                        <input name="gp_othnote_${esc(per.id)}" value="${esc(cfg.otherFeeNote || '')}" placeholder="Tên phí khác đợt ${esc(cfg.name || per.name)} (VD: Đề cương, Sách bài tập...)" class="w-full px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50/60 text-[11px]" />
                      </div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
            <div id="gp-total-row" class="pt-2 border-t border-slate-200 flex items-center justify-between text-xs font-bold text-indigo-900 tabular-nums"></div>
          </div>
        </form>
      `,
      footerHtml: `<button type="button" id="g-cancel" class="btn-secondary">Đóng</button><button type="button" id="g-save" class="btn-primary">Lưu cài đặt</button>`,
      onMount: (root, close) => {
        root.querySelector('#g-edit-slots')?.addEventListener('click', () => openManageTimeSlotsModal(() => openGroupModal(groupCode, onSaved)));
        root.querySelector('#g-manage-periods')?.addEventListener('click', () => openManagePeriodsModal());
        root.querySelector('#g-infer-ws')?.addEventListener('click', () => {
          if (!existing) return;
          const inferred = global.Store.inferGroupWeeklySchedule(existing.code, 10);
          if (!inferred || inferred.length === 0) {
            return showToast('Nhóm này chưa có đủ buổi dạy thực tế để tự suy TKB.', 'warning');
          }
          const infMap = new Map(inferred.map((x) => [Number(x.day), x.slot]));
          weekDays.forEach((wd) => {
            const chk = root.querySelector(`input[name="ws_day_${wd.day}"]`);
            const sel = root.querySelector(`select[name="ws_slot_${wd.day}"]`);
            if (!chk || !sel) return;
            const on = infMap.has(wd.day);
            chk.checked = on;
            if (on) {
              const targetSlot = infMap.get(wd.day);
              if (targetSlot && !Array.from(sel.options).some((o) => o.value === targetSlot)) {
                const opt = document.createElement('option');
                opt.value = targetSlot;
                opt.textContent = targetSlot;
                sel.appendChild(opt);
              }
              if (targetSlot) sel.value = targetSlot;
            }
            chk.dispatchEvent(new Event('change'));
          });
          showToast(`Đã điền TKB suy ra: ${global.Store.formatWeeklyScheduleLabel(inferred)}. Bấm "Lưu cài đặt" để áp dụng.`);
        });
        root.querySelectorAll('.ws-day-row').forEach((row) => {
          const chk = row.querySelector('.ws-day-chk');
          const sel = row.querySelector('.ws-day-sel');
          const lbl = row.querySelector('label');
          chk?.addEventListener('change', () => {
            const on = chk.checked;
            sel.disabled = !on;
            sel.classList.toggle('opacity-45', !on);
            row.className = `ws-day-row p-2 rounded-lg border ${on ? 'border-indigo-300 bg-white' : 'border-slate-200/80 bg-white/60'} flex items-center justify-between gap-2`;
            if (lbl) lbl.className = `inline-flex items-center gap-2 text-xs font-bold ${on ? 'text-indigo-900' : 'text-slate-500'} cursor-pointer shrink-0`;
          });
        });
        const priceInp = root.querySelector('input[name="pricePerSession"]');
        const updateGroupPeriodsTotal = () => {
          let activePeriods = 0;
          let totSess = 0;
          let totAmt = 0;
          periods.forEach((per) => {
            const isOff = root.querySelector(`input[name="gp_disabled_${per.id}"]`)?.value === '1';
            if (isOff) return;
            activePeriods++;
            const s = Math.max(0, Number(root.querySelector(`input[name="gp_sess_${per.id}"]`)?.value) || 0);
            const u = Math.max(0, Number(root.querySelector(`input[name="gp_unit_${per.id}"]`)?.value) || Number(priceInp?.value) || 0);
            const m = Math.max(0, Number(root.querySelector(`input[name="gp_mat_${per.id}"]`)?.value) || 0);
            const o = Math.max(0, Number(root.querySelector(`input[name="gp_oth_${per.id}"]`)?.value) || 0);
            totSess += s;
            totAmt += (s * u + m + o);
          });
          const totRow = root.querySelector('#gp-total-row');
          if (totRow) {
            totRow.innerHTML = `<span>Tổng chung (${activePeriods} đợt áp dụng): <b>${totSess} buổi</b></span><span class="text-emerald-700">${global.Store.formatMoney(totAmt)} / HS</span>`;
          }
        };
        periods.forEach((per) => {
          const card = root.querySelector(`.gp-card[data-gp-pid="${CSS.escape(per.id)}"]`);
          const disInp = root.querySelector(`input[name="gp_disabled_${per.id}"]`);
          const nameInp = root.querySelector(`input[name="gp_name_${per.id}"]`);
          const fieldsBox = card?.querySelector('.gp-fields');
          const toggleBtn = root.querySelector(`[data-gp-toggle="${CSS.escape(per.id)}"]`);
          const sessInp = root.querySelector(`input[name="gp_sess_${per.id}"]`);
          const unitInp = root.querySelector(`input[name="gp_unit_${per.id}"]`);
          const matInp = root.querySelector(`input[name="gp_mat_${per.id}"]`);
          const othInp = root.querySelector(`input[name="gp_oth_${per.id}"]`);
          const totEl = root.querySelector(`#gp_tot_${per.id}`);
          const recalc = () => {
            const isOff = disInp?.value === '1';
            if (isOff) {
              if (totEl) {
                totEl.textContent = 'Đã bỏ khỏi nhóm này';
                totEl.className = 'font-bold text-slate-400 tabular-nums';
              }
            } else {
              const s = Math.max(0, Number(sessInp?.value) || 0);
              const u = Math.max(0, Number(unitInp?.value) || Number(priceInp?.value) || 0);
              const m = Math.max(0, Number(matInp?.value) || 0);
              const o = Math.max(0, Number(othInp?.value) || 0);
              if (totEl) {
                totEl.textContent = `Tổng: ${global.Store.formatMoney(s * u + m + o)} / HS`;
                totEl.className = 'font-bold text-emerald-700 tabular-nums';
              }
            }
            updateGroupPeriodsTotal();
          };
          toggleBtn?.addEventListener('click', () => {
            if (!disInp) return;
            const nextOff = disInp.value !== '1';
            disInp.value = nextOff ? '1' : '0';
            if (fieldsBox) fieldsBox.classList.toggle('hidden', nextOff);
            if (card) card.className = `gp-card p-2.5 rounded-xl border space-y-1.5 text-xs transition ${nextOff ? 'bg-slate-100/70 border-slate-200 opacity-70' : 'bg-white border-slate-200'}`;
            if (nameInp) nameInp.classList.toggle('line-through', nextOff);
            if (nameInp) nameInp.classList.toggle('text-slate-400', nextOff);
            toggleBtn.textContent = nextOff ? '↺ Bật lại' : '✕ Bỏ đợt này';
            toggleBtn.className = `px-2 py-1 rounded-lg text-[11px] font-bold transition ${nextOff ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200' : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'}`;
            recalc();
          });
          sessInp?.addEventListener('input', recalc);
          unitInp?.addEventListener('input', recalc);
          matInp?.addEventListener('input', recalc);
          othInp?.addEventListener('input', recalc);
        });
        updateGroupPeriodsTotal();
        root.querySelector('#g-cancel')?.addEventListener('click', close);
        root.querySelector('#g-save')?.addEventListener('click', () => {
          const fd = new FormData(root.querySelector('#grp-form'));
          const weeklySchedule = [];
          weekDays.forEach((wd) => {
            if (fd.get(`ws_day_${wd.day}`) === 'on') {
              const sl = fd.get(`ws_slot_${wd.day}`) || allSlotOpts[0] || '17:00 - 19:00';
              weeklySchedule.push({ day: wd.day, slot: sl });
            }
          });
          const uniqSlots = [...new Set(weeklySchedule.map((x) => x.slot).filter(Boolean))];
          const p = {
            code: String(fd.get('code') || '').trim(),
            grade: Number(fd.get('grade')) || g.grade || 10,
            name: String(fd.get('name') || '').trim(),
            color: String(fd.get('color') || g.color || '#2563eb'),
            pricePerSession: Number(fd.get('pricePerSession')) || 0,
            deductAbsent: fd.get('deductAbsent') === 'on',
            weeklySchedule,
            weeklyScheduleManual: true,
            scheduleLabel: global.Store.formatWeeklyScheduleLabel(weeklySchedule),
            defaultSlots: uniqSlots.length ? uniqSlots : [slots[0] || '17:00 - 19:00'],
            defaultSlot: uniqSlots.length ? uniqSlots[0] : (slots[0] || '17:00 - 19:00'),
            zaloGroupUrl: String(fd.get('zaloGroupUrl') || '').trim(),
            periodSlots: g.periodSlots || {}
          };
          const overrides = {};
          periods.forEach((per) => {
            overrides[per.id] = {
              disabled: fd.get('gp_disabled_' + per.id) === '1',
              customName: String(fd.get('gp_name_' + per.id) || '').trim(),
              plannedSessions: Number(fd.get('gp_sess_' + per.id)) || 0,
              pricePerSession: Number(fd.get('gp_unit_' + per.id)) || 0,
              materialFeePerStudent: Number(fd.get('gp_mat_' + per.id)) || 0,
              otherFeePerStudent: Number(fd.get('gp_oth_' + per.id)) || 0,
              otherFeeNote: String(fd.get('gp_othnote_' + per.id) || '').trim()
            };
          });
          if (!p.code) return showToast('Nhập mã nhóm.', 'error');
          confirmModal({
            title: existing ? `Lưu cài đặt nhóm ${existing.code}?` : `Tạo nhóm lớp mới "${p.code.trim()}"?`,
            message: existing
              ? `Cập nhật thông tin lịch học, đơn giá (${global.Store.formatMoney(p.pricePerSession)}/buổi), khung giờ và mức dự thu từng đợt cho nhóm ${existing.code}.`
              : `Tạo nhóm "${p.name || p.code.trim()}" (Khối ${p.grade}) với đơn giá ${global.Store.formatMoney(p.pricePerSession)}/buổi.`,
            confirmText: existing ? 'Lưu cài đặt' : 'Tạo nhóm',
            onConfirm: () => {
              if (existing) {
                const updated = global.Store.updateGroup(existing.code, p);
                if (!updated) return showToast('Mã nhóm mới bị trùng hoặc không hợp lệ!', 'error');
                global.Store.setGroupPeriodOverrides(updated.code, overrides);
                showToast(`Đã lưu cài đặt nhóm "${updated.name}" (${updated.code})!`);
                if (typeof onSaved === 'function') onSaved(updated.code);
              } else {
                const c = global.Store.addGroup(p);
                if (!c) return showToast('Mã nhóm đã tồn tại!', 'error');
                global.Store.setGroupPeriodOverrides(c.code, overrides);
                showToast(`Đã tạo nhóm ${c.code}!`);
                if (typeof onSaved === 'function') onSaved(c.code);
              }
              close();
            }
          });
        });
      }
    });
  }

  function openTransferModal(studentId) {
    const st = global.Store.data.students.find((s) => s.id === studentId);
    if (!st) return;
    openModal({
      title: `Chuyển nhóm — ${st.fullName}`,
      size: 'sm',
      bodyHtml: `
        <div class="ios-inset-list">
          ${global.Store.data.groups.filter((g) => g.code !== st.groupCode).map((g) => `
            <button type="button" data-target-grp="${esc(g.code)}" class="tr-btn ios-list-row">
              <div class="flex items-center gap-3 min-w-0">
                <span class="ios27-group-badge !w-9 !h-9 !rounded-[11px] !text-[11.5px] tabular-nums" style="--grp-color:${g.color}">${esc(g.code)}</span>
                <div class="min-w-0">
                  <div class="font-bold text-[15px] text-slate-900 truncate">${esc(g.name)}</div>
                  <div class="text-[11.5px] text-slate-500 truncate">${esc(g.scheduleLabel || 'Chưa có TKB')}</div>
                </div>
              </div>
              <span class="ios-chevron">›</span>
            </button>
          `).join('')}
        </div>
      `,
      onMount: (root, close) => {
        root.querySelectorAll('.tr-btn').forEach((btn) => btn.addEventListener('click', () => {
          const targetGrp = btn.dataset.targetGrp;
          confirmModal({
            title: 'Xác nhận chuyển nhóm?',
            message: `Chuyển học sinh "${st.fullName}" từ nhóm ${st.groupCode} sang nhóm ${targetGrp}?`,
            confirmText: 'Chuyển nhóm',
            onConfirm: () => {
              global.Store.transferGroup(st.id, targetGrp);
              close();
              showToast(`Đã chuyển ${st.fullName} sang nhóm ${targetGrp}.`);
            }
          });
        }));
      }
    });
  }

  function openStudentModal(studentId) {
    const existing = global.Store.data.students.find((s) => s.id === studentId);
    if (!existing) return;
    openModal({
      title: `Cập nhật hồ sơ — ${existing.fullName}`,
      size: 'lg',
      bodyHtml: `
        <form id="st-edit-form" class="space-y-4">
          <div>
            <div class="ios27-section-label"><span>Thông tin học sinh</span></div>
            <div class="ios-inset-list p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div><label class="block text-xs font-bold text-slate-600 mb-1">Họ tên học sinh *</label><input name="fullName" required value="${esc(existing.fullName)}" class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-sm font-semibold" /></div>
              <div><label class="block text-xs font-bold text-slate-600 mb-1">Mã HS</label><input name="studentCode" value="${esc(existing.studentCode || '')}" class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-sm font-mono font-bold text-slate-700" /></div>
              <div><label class="block text-xs font-bold mb-1 theme-accent-text">Ngày nhập học</label><input name="startDateIso" type="date" value="${esc(vnToIso(existing.startDate) || isoToday(0))}" class="w-full h-10 px-3.5 rounded-full border border-teal-200 bg-teal-50/40 text-sm font-bold tabular-nums" /></div>
              <div><label class="block text-xs font-bold text-slate-600 mb-1">Ngày sinh <span class="font-normal text-slate-400">(dd/mm/yyyy)</span></label><input name="birthday" value="${esc(existing.birthday || existing.dob || '')}" placeholder="VD: 15/08/2009" class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-sm" /></div>
              <div><label class="block text-xs font-bold text-slate-600 mb-1">Số Zalo Học sinh</label><input name="studentPhone" value="${esc(existing.studentPhone || '')}" placeholder="09xx..." class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-sm" /></div>
              <div><label class="block text-xs font-bold text-slate-600 mb-1">Lớp</label><input name="schoolClass" value="${esc(existing.schoolClass)}" class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-sm" /></div>
              <div><label class="block text-xs font-bold text-slate-600 mb-1">Trường</label><input name="school" value="${esc(existing.school)}" class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-sm" /></div>
              <div><label class="block text-xs font-bold text-slate-600 mb-1">Địa chỉ</label><input name="address" value="${esc(existing.address || '')}" class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-sm" /></div>
            </div>
          </div>

          <div>
            <div class="ios27-section-label"><span>Gia đình &amp; Người bảo hộ (Zalo)</span></div>
            <div class="ios-inset-list p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div><label class="block text-xs font-semibold text-slate-600 mb-1">Họ tên Bố</label><input name="fatherName" value="${esc(existing.fatherName || '')}" class="w-full h-9 px-3.5 rounded-full border border-slate-200 bg-white text-xs" /></div>
              <div><label class="block text-xs font-semibold text-slate-600 mb-1">Nghề nghiệp Bố</label><input name="fatherJob" value="${esc(existing.fatherJob || '')}" placeholder="VD: Công nhân, Làm ruộng..." class="w-full h-9 px-3.5 rounded-full border border-slate-200 bg-white text-xs" /></div>
              <div><label class="block text-xs font-semibold text-slate-600 mb-1">Số Zalo Bố</label><input name="fatherPhone" value="${esc(existing.fatherPhone || existing.phone1 || '')}" placeholder="09xx..." class="w-full h-9 px-3.5 rounded-full border border-slate-200 bg-white text-xs" /></div>
              <div><label class="block text-xs font-semibold text-slate-600 mb-1">Họ tên Mẹ</label><input name="motherName" value="${esc(existing.motherName || '')}" class="w-full h-9 px-3.5 rounded-full border border-slate-200 bg-white text-xs" /></div>
              <div><label class="block text-xs font-semibold text-slate-600 mb-1">Nghề nghiệp Mẹ</label><input name="motherJob" value="${esc(existing.motherJob || '')}" placeholder="VD: Công nhân, Làm ruộng..." class="w-full h-9 px-3.5 rounded-full border border-slate-200 bg-white text-xs" /></div>
              <div><label class="block text-xs font-semibold text-slate-600 mb-1">Số Zalo Mẹ</label><input name="motherPhone" value="${esc(existing.motherPhone || existing.phone2 || '')}" placeholder="09xx..." class="w-full h-9 px-3.5 rounded-full border border-slate-200 bg-white text-xs" /></div>
              <div><label class="block text-xs font-semibold text-slate-600 mb-1">Họ tên Người bảo hộ</label><input name="guardianName" value="${esc(existing.guardianName || '')}" class="w-full h-9 px-3.5 rounded-full border border-slate-200 bg-white text-xs" /></div>
              <div><label class="block text-xs font-semibold text-slate-600 mb-1">Số Zalo Người bảo hộ</label><input name="guardianPhone" value="${esc(existing.guardianPhone || '')}" placeholder="09xx..." class="w-full h-9 px-3.5 rounded-full border border-slate-200 bg-white text-xs" /></div>
              <div><label class="block text-xs font-semibold text-slate-600 mb-1">Nhãn ưu tiên / Theo dõi</label>
                <select name="priorityTag" class="w-full h-9 px-3.5 rounded-full border border-slate-200 bg-white text-xs font-bold">
                  <option value="" ${!existing.priorityTag ? 'selected' : ''}>Không gắn nhãn</option>
                  <option value="need_help" ${existing.priorityTag === 'need_help' ? 'selected' : ''}>⭐ Cần kèm sát</option>
                  <option value="no_hw" ${existing.priorityTag === 'no_hw' ? 'selected' : ''}>⚠ Hay thiếu BTVN</option>
                  <option value="top" ${existing.priorityTag === 'top' ? 'selected' : ''}>🏆 Nòng cốt</option>
                  <option value="long_leave" ${existing.priorityTag === 'long_leave' ? 'selected' : ''}>💬 Xin phép dài hạn</option>
                </select>
              </div>
              <div><label class="block text-xs font-semibold text-slate-600 mb-1">Ghi chú học tập</label><input name="note" value="${esc(existing.note || '')}" class="w-full h-9 px-3.5 rounded-full border border-slate-200 bg-white text-xs" /></div>
              <div class="sm:col-span-2"><label class="block text-xs font-semibold text-slate-600 mb-1">Thông tin cá nhân thêm</label><textarea name="extraInfo" rows="2" class="w-full px-3.5 py-2 rounded-2xl border border-slate-200 bg-white text-xs">${esc(existing.extraInfo || '')}</textarea></div>
            </div>
          </div>
        </form>
      `,
      footerHtml: `
        ${global.Store.isAdmin() ? '<button type="button" id="st-del" class="mr-auto px-3.5 py-2 rounded-full bg-rose-50 text-rose-700 text-xs font-bold">Xóa HS</button>' : ''}
        <button type="button" id="st-cancel" class="btn-secondary !rounded-full">Đóng</button>
        <button type="button" id="st-save" class="btn-primary !rounded-full">Lưu hồ sơ</button>
      `,
      onMount: (root, close) => {
        root.querySelector('#st-cancel')?.addEventListener('click', close);
        root.querySelector('#st-del')?.addEventListener('click', () => {
          confirmModal({
            title: `Xóa hẳn học sinh "${existing.fullName}"?`,
            message: 'Học sinh và toàn bộ dữ liệu học phí của em trong năm học này sẽ bị xóa vĩnh viễn. Nếu chỉ nghỉ học, hãy dùng chức năng "Cho nghỉ học".',
            confirmText: 'Xóa vĩnh viễn',
            danger: true,
            onConfirm: () => {
              global.Store.deleteStudent(existing.id);
              close();
              showToast('Đã xóa học sinh.', 'info');
            }
          });
        });
        root.querySelector('#st-save')?.addEventListener('click', () => {
          const fd = new FormData(root.querySelector('#st-edit-form'));
          const p = Object.fromEntries(fd.entries());
          if (p.startDateIso) p.startDate = isoToVN(p.startDateIso);
          delete p.startDateIso;
          if (!p.fullName.trim()) return showToast('Vui lòng nhập họ tên.', 'error');
          confirmModal({
            title: 'Lưu thay đổi hồ sơ?',
            message: `Cập nhật thông tin cá nhân, ngày nhập học (${p.startDate || existing.startDate || '—'}) & liên hệ Zalo của "${p.fullName.trim()}".`,
            confirmText: 'Lưu hồ sơ',
            onConfirm: () => {
              global.Store.updateStudent(existing.id, p);
              close();
              showToast('Đã cập nhật hồ sơ học sinh.');
            }
          });
        });
      }
    });
  }

  // ===== NHẬP ĐIỂM NHANH CẢ LỚP (1 MÀN HÌNH + COPY BẢNG ĐIỂM GỬI NHÓM ZALO) =====
  function openBatchScoreModal(groupCode) {
    const grp = global.Store.getGroup(groupCode);
    if (!grp) return;
    const students = (global.Store.data.students || [])
      .filter((s) => s.groupCode === groupCode && s.status === 'active')
      .sort((a, b) => {
        const na = a.fullName.trim().split(/\s+/).pop() || a.fullName;
        const nb = b.fullName.trim().split(/\s+/).pop() || b.fullName;
        return na.localeCompare(nb, 'vi') || a.fullName.localeCompare(b.fullName, 'vi');
      });
    const scoreMap = new Map();
    (global.Store.data.scores || []).filter((r) => r.groupCode === groupCode).forEach((r) => {
      scoreMap.set(String(r.studentName || '').trim().toLowerCase(), r);
    });
    const showL2 = grp.grade === 10 || Array.from(scoreMap.values()).some((r) => r.score2 !== null && r.score2 !== undefined && r.score2 !== '');

    openModal({
      title: `Nhập điểm cả lớp — ${grp.name} (${students.length} HS)`,
      size: 'lg',
      bodyHtml: `
        <div class="space-y-3 text-xs">
          <div class="p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-2">
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div id="bs-summary" class="font-bold text-indigo-950">Đang tính...</div>
              <input id="bs-title" placeholder="Tên bài KT (VD: KT Chương 2)..." class="w-full sm:w-52 h-9 px-2.5 rounded-lg border border-indigo-200 bg-white text-xs" />
            </div>
            <div class="grid grid-cols-2 sm:grid-flow-col sm:auto-cols-fr gap-1.5">
              <button type="button" id="bs-png" class="h-9 px-2 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-800 hover:bg-emerald-100 font-bold inline-flex items-center justify-center w-full truncate">Ảnh PNG</button>
              <button type="button" id="bs-pdf" class="h-9 px-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white font-bold inline-flex items-center justify-center w-full truncate">PDF / In A4</button>
              <button type="button" id="bs-copy-zalo" class="h-9 px-2 rounded-lg bg-white border border-indigo-300 theme-accent-text hover:bg-indigo-100 font-bold inline-flex items-center justify-center w-full truncate">Copy bảng điểm</button>
              ${grp.zaloGroupUrl ? `<button type="button" id="bs-copy-open-zalo" class="h-9 px-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold inline-flex items-center justify-center w-full truncate">Copy &amp; Mở Zalo</button>` : ''}
            </div>
          </div>

          <p class="text-[11px] text-slate-500">Mẹo: Gõ điểm rồi nhấn phím <b>Enter</b> để tự nhảy xuống học sinh tiếp theo cực nhanh.</p>

          <div class="overflow-x-auto border border-slate-200 rounded-xl">
            <table class="w-full text-left text-xs">
              <thead class="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500">
                <tr>
                  <th class="py-2 px-2.5 w-8">#</th>
                  <th class="py-2 px-2">Họ tên HS</th>
                  <th class="py-2 px-2 w-24 text-center">Điểm L1</th>
                  ${showL2 ? '<th class="py-2 px-2 w-24 text-center">Điểm L2</th>' : ''}
                  <th class="py-2 px-2">Ghi chú</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100" id="bs-tbody">
                ${students.map((st, i) => {
                  const rec = scoreMap.get(st.fullName.trim().toLowerCase()) || {};
                  return `
                    <tr class="hover:bg-slate-50/70" data-bs-name="${esc(st.fullName)}" data-bs-class="${esc(st.schoolClass || '')}">
                      <td class="py-1.5 px-2.5 text-slate-400 font-semibold">${i + 1}</td>
                      <td class="py-1.5 px-2 font-bold text-slate-800">${esc(st.fullName)}</td>
                      <td class="py-1.5 px-2">
                        <input type="number" step="0.1" min="0" max="10" data-bs-col="s1" value="${rec.score1 ?? ''}" placeholder="—"
                          class="bs-inp w-full px-2 py-1 rounded-lg border border-slate-300 text-center font-bold text-slate-800 focus:border-indigo-500 outline-none" />
                      </td>
                      ${showL2 ? `
                        <td class="py-1.5 px-2">
                          <input type="number" step="0.1" min="0" max="10" data-bs-col="s2" value="${rec.score2 ?? ''}" placeholder="—"
                            class="bs-inp w-full px-2 py-1 rounded-lg border border-slate-300 text-center font-bold text-slate-800 focus:border-indigo-500 outline-none" />
                        </td>
                      ` : ''}
                      <td class="py-1.5 px-2">
                        <input type="text" data-bs-col="note" value="${esc(rec.note || '')}" placeholder="Nhận xét..."
                          class="w-full px-2 py-1 rounded-lg border border-slate-200 text-xs focus:border-indigo-500 outline-none" />
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `,
      footerHtml: `
        <button type="button" id="bs-cancel" class="btn-secondary">Đóng</button>
        <button type="button" id="bs-save" class="btn-primary">Lưu bảng điểm cả lớp</button>
      `,
      onMount: (root, close) => {
        const collectEntries = () => {
          const rows = Array.from(root.querySelectorAll('#bs-tbody tr'));
          return rows.map((tr) => ({
            studentName: tr.dataset.bsName,
            schoolClass: tr.dataset.bsClass,
            score1: tr.querySelector('[data-bs-col="s1"]')?.value ?? '',
            score2: tr.querySelector('[data-bs-col="s2"]')?.value ?? '',
            note: tr.querySelector('[data-bs-col="note"]')?.value ?? ''
          }));
        };

        const updateSummary = () => {
          const entries = collectEntries();
          const s1Vals = entries.map((e) => e.score1).filter((v) => v !== '').map(Number).filter((n) => !Number.isNaN(n));
          const avg1 = s1Vals.length ? (s1Vals.reduce((a, b) => a + b, 0) / s1Vals.length).toFixed(2) : '—';
          const max1 = s1Vals.length ? Math.max(...s1Vals) : '—';
          const sumEl = root.querySelector('#bs-summary');
          if (sumEl) {
            sumEl.innerHTML = `Đã nhập L1: <b class="theme-accent-text">${s1Vals.length}/${entries.length} HS</b> · Điểm TB: <b class="text-emerald-700">${avg1}</b> · Cao nhất: <b class="text-amber-700">${max1}</b>`;
          }
        };

        const buildZaloScoreMsg = () => {
          const title = (root.querySelector('#bs-title')?.value || '').trim();
          const entries = collectEntries();
          const scored = entries
            .map((e) => ({
              name: e.studentName,
              s1: e.score1 !== '' && !Number.isNaN(Number(e.score1)) ? Number(e.score1) : null,
              s2: e.score2 !== '' && !Number.isNaN(Number(e.score2)) ? Number(e.score2) : null
            }))
            .filter((x) => x.s1 !== null || x.s2 !== null);

          if (scored.length === 0) return '';
          const s1List = scored.filter((x) => x.s1 !== null).sort((a, b) => b.s1 - a.s1);
          const avg1 = s1List.length ? (s1List.reduce((a, x) => a + x.s1, 0) / s1List.length).toFixed(2) : '—';
          const top3 = s1List.slice(0, 3);

          const lines = [
            `BẢNG ĐIỂM KIỂM TRA — ${grp.name.toUpperCase()}${title ? ` (${title})` : ''}`,
            `- Số HS có điểm: ${scored.length}/${entries.length} · Điểm trung bình: ${avg1}`
          ];
          if (top3.length > 0) {
            lines.push(`- Tuyên dương điểm cao: ${top3.map((x) => `${x.name} (${x.s1})`).join(', ')}`);
          }
          lines.push('', 'Chi tiết điểm:');
          scored.forEach((x, idx) => {
            const p = [];
            if (x.s1 !== null) p.push(`L1: ${x.s1}`);
            if (x.s2 !== null) p.push(`L2: ${x.s2}`);
            lines.push(`${idx + 1}. ${x.name}: ${p.join(' · ')}`);
          });
          return lines.join('\n');
        };

        // Nhấn Enter tự nhảy xuống ô cùng cột ở dòng kế tiếp
        root.querySelectorAll('.bs-inp').forEach((inp) => {
          inp.addEventListener('input', updateSummary);
          inp.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              const col = inp.dataset.bsCol;
              const nextTr = inp.closest('tr')?.nextElementSibling;
              const nextInp = nextTr?.querySelector(`[data-bs-col="${col}"]`);
              if (nextInp) { nextInp.focus(); nextInp.select(); }
            }
          });
        });

        root.querySelector('#bs-png')?.addEventListener('click', () => {
          const title = (root.querySelector('#bs-title')?.value || '').trim();
          const entries = collectEntries().map((e) => ({
            name: e.studentName,
            s1: e.score1 !== '' && !Number.isNaN(Number(e.score1)) ? Number(e.score1) : null,
            s2: e.score2 !== '' && !Number.isNaN(Number(e.score2)) ? Number(e.score2) : null,
            note: e.note || ''
          })).filter((x) => x.s1 !== null || x.s2 !== null);
          if (entries.length === 0) return showToast('Chưa có điểm nào để xuất ảnh!', 'error');
          const s1List = entries.filter((x) => x.s1 !== null).sort((a, b) => b.s1 - a.s1);
          const avg1 = s1List.length ? (s1List.reduce((a, x) => a + x.s1, 0) / s1List.length).toFixed(2) : '—';
          const max1 = s1List.length ? s1List[0].s1 : '—';
          const top3 = s1List.slice(0, 3);
          openPngExportPreviewModal({
            title: `Ảnh Bảng điểm — ${grp.name}${title ? ` (${title})` : ''}`,
            filename: `BangDiem_${removeDiacritics(grp.code)}_${isoToday(0)}.png`,
            zaloGroupUrl: grp.zaloGroupUrl || '',
            draw: (canvas, th) => {
              const W = 840;
              const rows = Math.ceil(entries.length / 2);
              const ctxTmp = canvas.getContext('2d');
              ctxTmp.font = '700 14px "Be Vietnam Pro", system-ui, sans-serif';
              const topText = top3.length ? `★ Tuyên dương điểm cao: ${top3.map((x) => `${x.name} (${x.s1})`).join('  ·  ')}` : '';
              const topLines = topText ? wrapCanvasText(ctxTmp, topText, W - 108, 2) : [];
              const topH = topLines.length ? (22 + topLines.length * 22) : 0;
              const H = Math.max(460, 224 + (topH ? topH + 14 : 0) + 42 + rows * 36 + 60);
              const ctx = initHiDpiCanvas(canvas, W, H);
              drawPosterHeader(ctx, W, th, {
                badge: 'KẾT QUẢ KIỂM TRA',
                title: `BẢNG ĐIỂM — ${grp.name.toUpperCase()}`,
                subtitle: `${title ? title + '  ·  ' : ''}Năm học ${global.Store.data.termName}  ·  Ngày ${isoToVN(isoToday(0))}`,
                height: 132
              });

              let y = 150;
              drawRoundedBox(ctx, 36, y, W - 72, 48, 12, th.softBg, th.softBd, 1.5, true);
              ctx.fillStyle = th.accentDark;
              ctx.font = '700 16px "Be Vietnam Pro", system-ui, sans-serif';
              ctx.fillText(`Số HS có điểm: ${entries.length}/${students.length}   ·   Điểm trung bình: ${avg1}   ·   Cao nhất: ${max1}`, 54, y + 30);
              y += 62;

              if (topLines.length) {
                drawRoundedBox(ctx, 36, y, W - 72, topH, 12, '#fffbeb', '#fde68a', 1.5);
                ctx.fillStyle = '#92400e';
                ctx.font = '700 14px "Be Vietnam Pro", system-ui, sans-serif';
                topLines.forEach((ln, idx) => ctx.fillText(ln, 52, y + 24 + idx * 22));
                y += topH + 14;
              }

              const half = Math.ceil(entries.length / 2);
              const colW = (W - 72 - 16) / 2;
              [0, 1].forEach((c) => {
                const cx = 36 + c * (colW + 16);
                drawRoundedBox(ctx, cx, y, colW, 36, 10, th.tableHead, th.tableHead, 0);
                ctx.fillStyle = '#ffffff';
                ctx.font = '700 13px "Be Vietnam Pro", system-ui, sans-serif';
                ctx.fillText('#    Họ tên học sinh', cx + 12, y + 23);
                ctx.fillText(showL2 ? 'L1 / L2' : 'Điểm', cx + colW - 70, y + 23);
              });
              y += 40;

              entries.forEach((x, idx) => {
                const c = idx < half ? 0 : 1;
                const r = idx < half ? idx : idx - half;
                const cx = 36 + c * (colW + 16);
                const ry = y + r * 36;
                drawRoundedBox(ctx, cx, ry, colW, 34, 8, r % 2 === 0 ? '#ffffff' : '#f8fafc', '#e2e8f0', 1);

                ctx.fillStyle = '#64748b';
                ctx.font = '700 13px "Be Vietnam Pro", system-ui, sans-serif';
                ctx.fillText(String(idx + 1), cx + 12, ry + 22);
                ctx.fillStyle = '#0f172a';
                ctx.font = '700 14px "Be Vietnam Pro", system-ui, sans-serif';
                ctx.fillText(x.name.slice(0, 25), cx + 40, ry + 22);

                const scStr = showL2 ? `${x.s1 ?? '—'} / ${x.s2 ?? '—'}` : `${x.s1 ?? '—'}`;
                const hi = (x.s1 !== null && x.s1 >= 8) ? '#047857' : ((x.s1 !== null && x.s1 < 5) ? '#be123c' : th.accent);
                ctx.fillStyle = hi;
                ctx.font = '700 14px "Be Vietnam Pro", system-ui, sans-serif';
                ctx.fillText(scStr, cx + colW - 70, ry + 22);
              });

              drawPosterFooter(ctx, W, H, th, `${getBrandName()} — Kính gửi Quý phụ huynh & các em học sinh!`);
            }
          });
        });
        root.querySelector('#bs-pdf')?.addEventListener('click', () => {
          const title = (root.querySelector('#bs-title')?.value || '').trim();
          const entries = collectEntries();
          const s1Vals = entries.map((e) => e.score1).filter((v) => v !== '').map(Number).filter((n) => !Number.isNaN(n));
          const avg1 = s1Vals.length ? (s1Vals.reduce((a, b) => a + b, 0) / s1Vals.length).toFixed(2) : '—';
          const html = `
            <div class="doc-head">
              <h1>BẢNG ĐIỂM KIỂM TRA — ${esc(grp.name.toUpperCase())}${title ? ` (${esc(title)})` : ''}</h1>
              <p>${esc(getBrandName())} · Năm học ${esc(global.Store.data.termName)} · Điểm TB: <b>${avg1}</b> · Ngày in: ${esc(isoToVN(isoToday(0)))}</p>
            </div>
            <table>
              <thead>
                <tr>
                  <th style="width:40px">STT</th>
                  <th style="text-align:left">Họ tên học sinh</th>
                  <th style="width:90px">Điểm L1</th>
                  ${showL2 ? '<th style="width:90px">Điểm L2</th>' : ''}
                  <th style="text-align:left">Nhận xét / Ghi chú</th>
                </tr>
              </thead>
              <tbody>
                ${entries.map((e, i) => `
                  <tr>
                    <td style="text-align:center">${i + 1}</td>
                    <td><b>${esc(e.studentName)}</b></td>
                    <td style="text-align:center;font-weight:700">${esc(e.score1 !== '' ? e.score1 : '—')}</td>
                    ${showL2 ? `<td style="text-align:center;font-weight:700">${esc(e.score2 !== '' ? e.score2 : '—')}</td>` : ''}
                    <td>${esc(e.note || '')}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          `;
          openA4PrintWindow(`Bảng điểm ${grp.name}`, html, false);
        });
        root.querySelector('#bs-copy-zalo')?.addEventListener('click', () => {
          const msg = buildZaloScoreMsg();
          if (!msg) return showToast('Chưa có điểm nào để xuất tin nhắn!', 'error');
          copyText(msg).then(() => showToast('Đã copy bảng điểm! Dán gửi vào nhóm Zalo lớp.'));
        });
        root.querySelector('#bs-copy-open-zalo')?.addEventListener('click', () => {
          const msg = buildZaloScoreMsg();
          if (!msg) return showToast('Chưa có điểm nào để xuất tin nhắn!', 'error');
          copyText(msg).then(() => {
            showToast(`Đã copy bảng điểm & mở nhóm Zalo ${grp.name}!`);
            window.open(grp.zaloGroupUrl, '_blank', 'noopener');
          });
        });

        root.querySelector('#bs-cancel')?.addEventListener('click', close);
        root.querySelector('#bs-save')?.addEventListener('click', () => {
          const entries = collectEntries();
          confirmModal({
            title: `Lưu bảng điểm nhóm ${grp.name}?`,
            message: `Cập nhật điểm kiểm tra cho ${entries.length} học sinh của nhóm ${grp.code} và đồng bộ lên Cloud.`,
            confirmText: 'Lưu bảng điểm',
            onConfirm: () => {
              const cnt = global.Store.batchUpsertScores(groupCode, entries);
              close();
              showToast(`Đã lưu bảng điểm (${cnt} học sinh)!`);
            }
          });
        });

        updateSummary();
      }
    });
  }

  function openScoreModal(scoreId, defaultGrade, defaultGroup) {
    const existing = scoreId ? global.Store.data.scores.find((s) => s.id === scoreId) : null;
    const rec = existing || { grade: defaultGrade || 10, studentName: '', groupCode: defaultGroup || '10.1', schoolClass: '', score1: '', score2: '' };
    const groupStudents = global.Store.data.students
      .filter((s) => s.groupCode === rec.groupCode && s.status === 'active')
      .slice()
      .sort((a, b) => {
        const na = a.fullName.trim().split(/\s+/).pop() || a.fullName;
        const nb = b.fullName.trim().split(/\s+/).pop() || b.fullName;
        return na.localeCompare(nb, 'vi') || a.fullName.localeCompare(b.fullName, 'vi');
      });

    openModal({
      title: existing ? `Sửa điểm — ${existing.studentName}` : `Nhập điểm nhóm ${rec.groupCode}`,
      size: 'sm',
      bodyHtml: `
        <form id="sc-form" class="space-y-3">
          <div class="ios-inset-list p-3.5 space-y-2.5">
            ${!existing && groupStudents.length > 0 ? `
              <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Chọn nhanh HS nhóm ${esc(rec.groupCode)}</label>
                <select id="sc-pick-student" class="w-full h-10 px-3.5 rounded-full border border-teal-200 bg-teal-50/40 text-xs font-bold text-slate-800">
                  <option value="">-- Chọn học sinh từ danh sách --</option>
                  ${groupStudents.map((s) => `<option value="${esc(s.fullName)}" data-cls="${esc(s.schoolClass || '')}">${esc(s.fullName)}${s.schoolClass ? ` (${esc(s.schoolClass)})` : ''}</option>`).join('')}
                </select>
              </div>
            ` : ''}
            <div class="grid grid-cols-3 gap-2">
              <div class="col-span-2">
                <label class="block text-xs font-bold text-slate-600 mb-1">Họ tên *</label>
                <input id="sc-name-inp" name="studentName" required value="${esc(rec.studentName)}" placeholder="Hoặc gõ tên HS..." class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-sm font-semibold" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Lớp</label>
                <input id="sc-cls-inp" name="schoolClass" value="${esc(rec.schoolClass || '')}" placeholder="12A1" class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-sm" />
              </div>
            </div>
            <div class="grid grid-cols-2 gap-2.5">
              <div><label class="block text-xs font-bold text-slate-600 mb-1">Điểm lần 1</label><input name="score1" type="number" step="0.05" min="0" max="10" value="${rec.score1 ?? ''}" class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-sm font-bold tabular-nums" /></div>
              <div><label class="block text-xs font-bold text-slate-600 mb-1">Điểm lần 2</label><input name="score2" type="number" step="0.05" min="0" max="10" value="${rec.score2 ?? ''}" class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-sm font-bold tabular-nums" /></div>
            </div>
          </div>
        </form>
      `,
      footerHtml: `
        ${existing ? '<button type="button" id="sc-del" class="mr-auto px-3.5 py-2 rounded-full bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-bold">Xóa điểm</button>' : ''}
        <button type="button" id="sc-cancel" class="btn-secondary !rounded-full">Đóng</button>
        <button type="button" id="sc-save" class="btn-primary !rounded-full">Lưu điểm</button>
      `,
      onMount: (root, close) => {
        root.querySelector('#sc-pick-student')?.addEventListener('change', (e) => {
          const opt = e.target.selectedOptions && e.target.selectedOptions[0];
          if (!opt || !opt.value) return;
          const nameInp = root.querySelector('#sc-name-inp');
          const clsInp = root.querySelector('#sc-cls-inp');
          if (nameInp) nameInp.value = opt.value;
          if (clsInp && opt.dataset.cls) clsInp.value = opt.dataset.cls;
        });
        root.querySelector('#sc-cancel')?.addEventListener('click', close);
        root.querySelector('#sc-del')?.addEventListener('click', () => {
          confirmModal({
            title: `Xóa điểm của "${existing.studentName}"?`,
            message: `Dòng điểm này trong nhóm ${existing.groupCode} sẽ bị xóa khỏi bảng điểm.`,
            confirmText: 'Xóa điểm',
            danger: true,
            onConfirm: () => {
              global.Store.deleteScore(existing.id);
              close();
              showToast('Đã xóa dòng điểm.', 'info');
            }
          });
        });
        root.querySelector('#sc-save')?.addEventListener('click', () => {
          const fd = new FormData(root.querySelector('#sc-form'));
          const name = String(fd.get('studentName') || '').trim();
          const cls = String(fd.get('schoolClass') || '').trim();
          if (!name) return showToast('Vui lòng nhập họ tên.', 'error');
          const s1 = fd.get('score1') === '' ? null : Number(fd.get('score1'));
          const s2 = fd.get('score2') === '' ? null : Number(fd.get('score2'));
          confirmModal({
            title: existing ? `Lưu sửa điểm — ${name}?` : `Thêm điểm mới — ${name}?`,
            message: `Nhóm ${rec.groupCode} · Lần 1: ${s1 ?? '—'} · Lần 2: ${s2 ?? '—'}.`,
            confirmText: 'Lưu điểm',
            onConfirm: () => {
              global.Store.upsertScore({
                id: existing ? existing.id : undefined,
                grade: rec.grade,
                groupCode: rec.groupCode,
                schoolClass: cls,
                studentName: name,
                score1: s1,
                score2: s2
              });
              close();
              showToast('Đã lưu điểm.');
            }
          });
        });
      }
    });
  }

  // ===== POPUP NHẬP / XUẤT EXCEL NHANH NGAY TRONG NHÓM =====
  function openExcelModal(groupCode) {
    openModal({
      title: `Nhập / Xuất Excel — Nhóm ${groupCode}`,
      size: 'sm',
      bodyHtml: `
        <div class="space-y-2.5">
          <div class="text-xs font-bold text-slate-500 uppercase">Đầu vào (Nhập học sinh)</div>
          <div class="grid grid-cols-1 gap-2">
            <button type="button" id="ex-tpl" class="w-full p-2.5 rounded-xl border border-slate-200 hover:border-blue-400 bg-slate-50/70 text-left flex items-center justify-between text-xs font-bold text-slate-800">
              <span>1. Tải file Excel mẫu (.xlsx)</span>
              <span class="text-blue-600">Tải về ↓</span>
            </button>
            <label class="w-full p-2.5 rounded-xl border border-emerald-200 hover:border-emerald-400 bg-emerald-50/60 text-left flex items-center justify-between text-xs font-bold text-emerald-900 cursor-pointer">
              <span>2. Chọn file Excel để nhập vào nhóm ${esc(groupCode)}</span>
              <span class="text-emerald-700">Chọn file ↑</span>
              <input type="file" id="ex-imp" accept=".xlsx,.xls" class="hidden" />
            </label>
          </div>
          <p class="text-[11px] text-slate-400">Nếu cột <b>Mã HS</b> để trống sẽ tự sinh mã mới; nếu khớp Mã HS đã có sẽ tự cập nhật mà không trùng lặp.</p>

          <div class="pt-2 border-t border-slate-100 text-xs font-bold text-slate-500 uppercase">Đầu ra (Xuất Excel đẹp — chuẩn in A4)</div>
          <div class="grid grid-cols-1 gap-2">
            <button type="button" id="ex-out-parent" class="w-full p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold text-left flex items-center justify-between">
              <span>Xuất Excel gửi PH / HS nhóm ${esc(groupCode)} (gọn, đẹp)</span>
              <span class="shrink-0">Tải về ↓</span>
            </button>
            <button type="button" id="ex-out-info" class="w-full p-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-bold text-left flex items-center justify-between">
              <span>Xuất Excel gọn để bổ sung thông tin HS (${esc(groupCode)})</span>
              <span class="shrink-0">Tải về ↓</span>
            </button>
            <button type="button" id="ex-out-grp" class="w-full p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold">
              Xuất Excel đầy đủ (kèm học phí) nhóm ${esc(groupCode)}
            </button>
            <button type="button" id="ex-out-all" class="w-full p-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-bold">
              Xuất Excel toàn bộ (mỗi nhóm 1 sheet riêng)
            </button>
          </div>
        </div>
      `,
      onMount: (root, close) => {
        root.querySelector('#ex-tpl')?.addEventListener('click', () => global.ExcelIO.downloadTemplate());
        root.querySelector('#ex-imp')?.addEventListener('change', (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          confirmModal({
            title: `Nhập học sinh từ Excel vào nhóm ${groupCode}?`,
            message: `File: "${file.name}". Học sinh trùng Mã HS sẽ được cập nhật, học sinh mới sẽ tự sinh Mã HS.`,
            confirmText: 'Nhập dữ liệu',
            onConfirm: () => {
              global.ExcelIO.importStudentsFromFile(file, groupCode);
              close();
            }
          });
        });
        root.querySelector('#ex-out-parent')?.addEventListener('click', () => {
          global.ExcelIO.exportGroupParentExcel(groupCode);
          close();
        });
        root.querySelector('#ex-out-info')?.addEventListener('click', () => {
          global.ExcelIO.exportStudentInfoSheet(groupCode);
          close();
        });
        root.querySelector('#ex-out-grp')?.addEventListener('click', () => {
          global.ExcelIO.exportWorkbook(groupCode);
          close();
        });
        root.querySelector('#ex-out-all')?.addEventListener('click', () => {
          global.ExcelIO.exportWorkbook();
          close();
        });
      }
    });
  }

  // ===== POPUP CHO HỌC SINH NGHỈ HỌC (CHỌN NGÀY NGHỈ -> TỰ TÍNH TIỀN CHỐT SỔ) =====
  function openDropStudentModal(studentId) {
    const st = global.Store.data.students.find((s) => s.id === studentId);
    if (!st) return;

    openModal({
      title: `Cho nghỉ học & Chốt học phí — ${st.fullName}`,
      size: 'md',
      bodyHtml: `
        <form id="drop-form" class="space-y-3.5">
          <div class="ios-inset-list p-3.5 space-y-2.5">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Ngày nhập học</label>
                <input id="drop-start-date" name="startDateIso" type="date" value="${esc(vnToIso(st.startDate) || isoToday(0))}"
                  class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-sm font-bold tabular-nums" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Ngày nghỉ học *</label>
                <input id="drop-date" name="dropDateIso" type="date" value="${esc(isoToday(0))}" required
                  class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-sm font-bold tabular-nums" />
              </div>
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-600 mb-1">Lý do nghỉ (tùy chọn)</label>
              <input name="reason" placeholder="VD: Bận lịch, chuyển trường..."
                class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-sm" />
            </div>
          </div>

          <div id="drop-settlement" style="--card-tint: #0d9488;" class="glass-tint-card p-3.5 space-y-2 text-xs tabular-nums"></div>

          <div style="--card-tint: #d97706;" class="glass-tint-card p-3.5 space-y-2.5">
            <div class="text-xs font-bold text-amber-950">Hoàn trả học phí (tự động trừ vào doanh thu)</div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label class="block text-[11px] font-bold text-slate-600 mb-1">Số tiền trả lại phụ huynh (đ)</label>
                <input id="drop-refund-amt" name="refundAmount" type="number" min="0" step="10000" value="${Number(st.refundAmount) || 0}" placeholder="0 nếu không hoàn"
                  class="w-full h-10 px-3.5 rounded-full border border-amber-200 bg-white text-base sm:text-sm font-bold text-rose-700 tabular-nums" />
              </div>
              <div>
                <label class="block text-[11px] font-bold text-slate-600 mb-1">Hình thức hoàn trả</label>
                <select name="refundMethod" class="w-full h-10 px-3.5 rounded-full border border-amber-200 bg-white text-base sm:text-sm font-bold text-slate-800">
                  <option value="Chuyển khoản" ${(st.refundMethod || 'Chuyển khoản') === 'Chuyển khoản' ? 'selected' : ''}>Chuyển khoản</option>
                  <option value="Tiền mặt" ${st.refundMethod === 'Tiền mặt' ? 'selected' : ''}>Tiền mặt</option>
                </select>
              </div>
            </div>
          </div>

          <p class="text-[11px] text-slate-500">Học sinh sẽ được chuyển gọn xuống mục <b>Học sinh đã nghỉ</b> (giữ nguyên số tiền đã nộp để khớp sao kê, tự động trừ phần hoàn trả khỏi doanh thu).</p>
        </form>
      `,
      footerHtml: `
        <button type="button" id="drop-cancel" class="btn-secondary !rounded-full">Hủy</button>
        <button type="button" id="drop-ok" class="px-4 h-9 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs">Xác nhận cho nghỉ</button>
      `,
      onMount: (root, close) => {
        let userEditedRefund = false;
        const refundInp = root.querySelector('#drop-refund-amt');
        refundInp?.addEventListener('input', () => { userEditedRefund = true; });

        const updateSettlement = () => {
          const sIso = root.querySelector('#drop-start-date')?.value || vnToIso(st.startDate) || isoToday(0);
          const dIso = root.querySelector('#drop-date').value || isoToday(0);
          const startVN = isoToVN(sIso);
          const dropVN = isoToVN(dIso);
          const tempSt = { ...st, status: 'dropped', startDate: startVN, dropDate: dropVN, refundAmount: 0, _settlementPreview: true };
          const sum = global.Store.getStudentTuitionSummary(tempSt);
          const box = root.querySelector('#drop-settlement');
          const overpaid = sum.remaining < 0 ? Math.round(-sum.remaining) : 0;
          if (!userEditedRefund && refundInp && !(Number(st.refundAmount) > 0)) {
            refundInp.value = overpaid;
          }
          const statusLine = sum.remaining > 0
            ? `<div class="text-rose-600 font-bold text-sm">Còn thiếu cần thu thêm: ${global.Store.formatMoney(sum.remaining)}</div>`
            : sum.remaining < 0
              ? `<div class="theme-accent-text font-bold text-sm">Đóng dư (gợi ý hoàn lại): ${global.Store.formatMoney(overpaid)}</div>`
              : `<div class="text-emerald-700 font-bold text-sm">✓ Học phí đã vừa đủ (0 đ)</div>`;

          box.innerHTML = `
            <div class="font-bold text-slate-800 uppercase tracking-wide text-[11px]">Tính tiền chốt sổ tính đến ngày ${esc(dropVN)}</div>
            <div class="grid grid-cols-2 gap-2 pt-1">
              <div>Ngày nhập học: <b>${esc(sum.startDate || '—')}</b></div>
              <div>Đã học tới ngày nghỉ: <b class="theme-accent-text">${sum.attendedSessions} buổi</b></div>
              <div>HP phải đóng: <b>${global.Store.formatMoney(sum.expectedTotal)}</b></div>
              <div>HP đã nộp: <b class="text-emerald-700">${global.Store.formatMoney(sum.tuitionPaid)}</b>${sum.extraPaid > 0 ? ` <span class="text-slate-500 text-[11px]">(+ ${global.Store.formatMoney(sum.extraPaid)} photo/khác)</span>` : ''}</div>
            </div>
            <div class="pt-2 border-t border-slate-200">${statusLine}</div>
          `;
        };
        root.querySelector('#drop-start-date')?.addEventListener('change', updateSettlement);
        root.querySelector('#drop-date')?.addEventListener('change', updateSettlement);
        updateSettlement();

        root.querySelector('#drop-cancel')?.addEventListener('click', close);
        root.querySelector('#drop-ok')?.addEventListener('click', () => {
          const fd = new FormData(root.querySelector('#drop-form'));
          const startVN = isoToVN(fd.get('startDateIso') || vnToIso(st.startDate) || isoToday(0));
          const dropVN = isoToVN(fd.get('dropDateIso') || isoToday(0));
          const reason = String(fd.get('reason') || '').trim();
          const refundAmount = Math.max(0, Math.round(Number(fd.get('refundAmount')) || 0));
          const refundMethod = String(fd.get('refundMethod') || 'Chuyển khoản').trim();
          confirmModal({
            title: `Chốt nghỉ học cho "${st.fullName}"?`,
            message: `Ngày nhập học: ${startVN}\nNgày nghỉ: ${dropVN}${reason ? `\nLý do: ${reason}` : ''}${refundAmount > 0 ? `\nHoàn lại phụ huynh: ${global.Store.formatMoney(refundAmount)} (${refundMethod}) — trừ khỏi doanh thu` : ''}.`,
            confirmText: 'Xác nhận nghỉ học',
            danger: true,
            onConfirm: () => {
              if (startVN && startVN !== st.startDate) {
                global.Store.updateStudent(st.id, { startDate: startVN });
              }
              global.Store.markDropped(st.id, reason, dropVN, {
                refundAmount,
                refundDate: dropVN,
                refundMethod,
                refundNote: reason
              });
              close();
              showToast(`Đã cho "${st.fullName}" nghỉ từ ${dropVN}${refundAmount > 0 ? ` (hoàn ${global.Store.formatMoney(refundAmount)})` : ''}.`, 'info');
            }
          });
        });
      }
    });
  }

  // ===== POPUP GHI / SỬA SỐ TIỀN HOÀN TRẢ CHO HS ĐÃ NGHỈ =====
  function openRefundModal(studentId) {
    const st = (global.Store.data.students || []).find((s) => s.id === studentId);
    if (!st) return;
    const grossPaid = global.Store.getStudentGrossPaid ? global.Store.getStudentGrossPaid(st) : global.Store.getStudentTotalPaid(st);
    const curRef = global.Store.getStudentRefundAmount ? global.Store.getStudentRefundAmount(st) : 0;
    openModal({
      title: `Hoàn trả học phí — ${st.fullName}`,
      size: 'sm',
      bodyHtml: `
        <form id="rf-form" class="space-y-3">
          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
            <div>Học sinh: <b>${esc(st.fullName)}</b> (${esc(st.studentCode)} · Nhóm ${esc(st.groupCode)})</div>
            <div>Tổng tiền đã nộp ban đầu: <b class="text-emerald-700">${global.Store.formatMoney(grossPaid)}</b></div>
            ${st.dropDate ? `<div>Ngày nghỉ học: <b>${esc(st.dropDate)}</b></div>` : ''}
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Số tiền trả lại phụ huynh (đ)</label>
            <input name="refundAmount" type="number" min="0" step="10000" value="${curRef}" autofocus
              class="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-base sm:text-sm font-bold text-rose-700 tabular-nums" />
          </div>
          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Ngày trả lại</label>
              <input name="refundDateIso" type="date" value="${esc(vnToIso(st.refundDate || st.dropDate) || isoToday(0))}"
                class="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-base sm:text-xs font-bold" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Hình thức</label>
              <select name="refundMethod" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-base sm:text-xs font-bold bg-white">
                <option value="Chuyển khoản" ${(st.refundMethod || 'Chuyển khoản') === 'Chuyển khoản' ? 'selected' : ''}>Chuyển khoản</option>
                <option value="Tiền mặt" ${st.refundMethod === 'Tiền mặt' ? 'selected' : ''}>Tiền mặt</option>
              </select>
            </div>
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Ghi chú hoàn tiền</label>
            <input name="refundNote" value="${esc(st.refundNote || '')}" placeholder="VD: Hoàn lại số buổi chưa học..."
              class="w-full px-3 py-2 rounded-xl border border-slate-300 text-base sm:text-sm" />
          </div>
          <p class="text-[11px] text-slate-500">Số tiền hoàn lại sẽ được <b>tự động trừ khỏi tổng doanh thu</b> và lưu vào Nhật ký thu chi (nhập <b>0</b> để xóa khoản hoàn).</p>
        </form>
      `,
      footerHtml: `
        <button type="button" id="rf-cancel" class="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold">Hủy</button>
        <button type="button" id="rf-save" class="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold">Lưu hoàn tiền</button>
      `,
      onMount: (root, close) => {
        root.querySelector('#rf-cancel')?.addEventListener('click', close);
        root.querySelector('#rf-save')?.addEventListener('click', () => {
          const fd = new FormData(root.querySelector('#rf-form'));
          const refundAmount = Math.max(0, Math.round(Number(fd.get('refundAmount')) || 0));
          const refundDate = isoToVN(fd.get('refundDateIso') || isoToday(0));
          const refundMethod = String(fd.get('refundMethod') || 'Chuyển khoản').trim();
          const refundNote = String(fd.get('refundNote') || '').trim();
          global.Store.setStudentRefund(st.id, { refundAmount, refundDate, refundMethod, refundNote });
          close();
          showToast(refundAmount > 0
            ? `Đã lưu hoàn trả ${global.Store.formatMoney(refundAmount)} cho "${st.fullName}" (đã trừ vào doanh thu).`
            : `Đã xóa khoản hoàn trả của "${st.fullName}".`);
        });
      }
    });
  }

  // ===== POPUP TẠO NĂM HỌC MỚI =====
  function openNewTermModal() {
    openModal({
      title: 'Tạo năm học mới',
      size: 'sm',
      bodyHtml: `
        <form id="nt-form" class="space-y-3.5">
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Tên năm học mới *</label>
            <input name="termName" required autofocus placeholder="VD: 2027–2028..." class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold" />
          </div>
          <label class="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs cursor-pointer">
            <input type="checkbox" name="copyActive" checked class="mt-0.5" />
            <span><b>Sao chép học sinh đang học</b> từ Năm học "${esc(global.Store.data.termName)}" sang năm học mới (tự giữ nguyên thông tin, đặt lại học phí & buổi dạy về 0).</span>
          </label>
          <p class="text-[11px] text-slate-500">Toàn bộ dữ liệu <b>Năm học ${esc(global.Store.data.termName)}</b> sẽ được lưu giữ nguyên vẹn để xem lại bất cứ lúc nào.</p>
        </form>
      `,
      footerHtml: `<button type="button" id="nt-cancel" class="btn-secondary">Hủy</button><button type="button" id="nt-ok" class="btn-primary">Tạo năm học mới</button>`,
      onMount: (root, close) => {
        root.querySelector('#nt-cancel')?.addEventListener('click', close);
        root.querySelector('#nt-ok')?.addEventListener('click', () => {
          const fd = new FormData(root.querySelector('#nt-form'));
          const name = String(fd.get('termName') || '').trim();
          const copyActive = fd.get('copyActive') === 'on';
          if (!name) return showToast('Vui lòng nhập tên năm học mới.', 'error');
          confirmModal({
            title: `Tạo năm học mới "${name}"?`,
            message: `Năm học "${global.Store.data.termName}" sẽ được lưu trữ nguyên vẹn.${copyActive ? '\nCác học sinh đang học sẽ được sao chép sang năm học mới với học phí & buổi dạy bắt đầu lại từ 0.' : ''}`,
            confirmText: 'Tạo năm học mới',
            onConfirm: () => {
              if (global.Store.createNewTerm(name, copyActive)) {
                close();
                showToast(`Đã tạo Năm học ${name}!`);
              } else {
                showToast('Tên năm học bị trùng hoặc không hợp lệ.', 'warning');
              }
            }
          });
        });
      }
    });
  }

  // ===== POPUP IN NHANH DANH SÁCH NHÓM (KHỔ A4) =====
  function openPrintGroupListModal(groupCode) {
    const grp = global.Store.getGroup(groupCode);
    if (!grp) return;
    const studentsBase = global.Store.data.students.filter((s) => s.groupCode === groupCode && s.status === 'active');
    const isMissingInfo = (s) => {
      const hasParent = !!(s.fatherPhone || s.motherPhone || s.phone1 || s.phone2);
      const hasStuPhone = !!s.studentPhone;
      const hasAddr = !!String(s.address || '').trim();
      const hasClass = !!String(s.schoolClass || '').trim();
      return !hasParent || !hasStuPhone || !hasAddr || !hasClass;
    };
    const missingCount = studentsBase.filter(isMissingInfo).length;

    openModal({
      title: `In nhanh danh sách — ${grp.name} (${studentsBase.length} HS)`,
      size: 'md',
      bodyHtml: `
        <form id="pr-form" class="space-y-3.5">
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Tiêu đề bảng in</label>
            <input id="pr-title" name="docTitle" value="DANH SÁCH HỌC SINH ${esc(grp.name.toUpperCase())} — NĂM HỌC ${esc(global.Store.data.termName)}"
              class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold" />
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1.5">Mẫu bảng in A4</label>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label class="p-2.5 rounded-xl border border-slate-200 flex items-start gap-2 cursor-pointer hover:bg-slate-50">
                <input type="radio" name="preset" value="sign" checked class="mt-0.5 accent-indigo-600" />
                <div class="text-xs"><div class="font-bold">Phát tài liệu / Ký nhận</div><div class="text-[11px] text-slate-400">A4 dọc · Ký nhận + Ghi chú</div></div>
              </label>
              <label class="p-2.5 rounded-xl border border-slate-200 flex items-start gap-2 cursor-pointer hover:bg-slate-50">
                <input type="radio" name="preset" value="cash" class="mt-0.5 accent-indigo-600" />
                <div class="text-xs"><div class="font-bold">Thu tiền mặt</div><div class="text-[11px] text-slate-400">A4 dọc · Số tiền + Ngày + Ký</div></div>
              </label>
              <label class="p-2.5 rounded-xl border border-slate-200 flex items-start gap-2 cursor-pointer hover:bg-slate-50">
                <input type="radio" name="preset" value="attendance" class="mt-0.5 accent-indigo-600" />
                <div class="text-xs"><div class="font-bold">Điểm danh giấy</div><div class="text-[11px] text-slate-400">A4 dọc · 5 cột buổi trống</div></div>
              </label>
              <label class="p-2.5 rounded-xl border border-indigo-200 bg-indigo-50/40 flex items-start gap-2 cursor-pointer hover:bg-indigo-50">
                <input type="radio" name="preset" value="info" class="mt-0.5 accent-indigo-600" />
                <div class="text-xs"><div class="font-bold text-indigo-900">Thu thập / Bổ sung thông tin HS</div><div class="text-[11px] theme-accent-text/80">A4 ngang · SĐT HS/Bố/Mẹ, Lớp, Trường, Địa chỉ</div></div>
              </label>
            </div>
          </div>

          <!-- Tùy chọn riêng cho mẫu Thu thập / Bổ sung thông tin HS -->
          <div id="pr-info-opts" class="hidden p-3 rounded-xl bg-indigo-50/60 border border-indigo-200 space-y-2.5 text-xs">
            <div class="font-bold text-indigo-950">Tùy chọn bảng lấy thông tin học sinh:</div>
            <div class="space-y-1.5">
              <label class="flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
                <input type="radio" name="infoFillMode" value="prefill" checked class="accent-indigo-600" />
                <span>Điền sẵn thông tin đã có — <b>chỉ để trống chỗ thiếu</b> (HS đối chiếu &amp; điền bổ sung)</span>
              </label>
              <label class="flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
                <input type="radio" name="infoFillMode" value="blank" class="accent-indigo-600" />
                <span>Để trống toàn bộ cột thông tin (chỉ in STT + Họ tên để HS khai mới)</span>
              </label>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-indigo-200/70">
              <label class="inline-flex items-center gap-1.5 cursor-pointer font-bold text-indigo-900">
                <input type="checkbox" name="onlyMissing" class="accent-indigo-600" />
                <span>Chỉ in HS còn thiếu thông tin (${missingCount}/${studentsBase.length} HS)</span>
              </label>
              <label class="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <span>Thêm dòng trống cuối bảng:</span>
                <input type="number" name="blankRows" min="0" max="15" value="3" class="w-14 px-2 py-1 rounded-lg border border-indigo-200 bg-white text-center font-bold" />
              </label>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-4 text-xs pt-1">
            <label class="inline-flex items-center gap-1.5 cursor-pointer font-medium text-slate-700">
              <input type="checkbox" name="showCode" checked /> In Mã HS
            </label>
            <label id="pr-phone-wrap" class="inline-flex items-center gap-1.5 cursor-pointer font-medium text-slate-700">
              <input type="checkbox" name="showPhone" checked /> In SĐT liên hệ
            </label>
            <label class="inline-flex items-center gap-1.5 cursor-pointer font-medium text-slate-700">
              <input type="checkbox" name="sortAlpha" checked /> Sắp xếp tên A → Z
            </label>
          </div>

          <div id="pr-summary" class="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
            Sẵn sàng in <b>${studentsBase.length} học sinh đang học</b> của nhóm <b>${esc(grp.code)}</b> trên khổ giấy A4 dọc.
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" id="pr-cancel" class="btn-secondary">Đóng</button>
        <button type="button" id="pr-go" class="btn-primary inline-flex items-center gap-1.5">In khổ A4</button>
      `,
      onMount: (root, close) => {
        const defaultTitle = `DANH SÁCH HỌC SINH ${grp.name.toUpperCase()} — NĂM HỌC ${global.Store.data.termName}`;
        const infoTitle = `PHIẾU BỔ SUNG THÔNG TIN HỌC SINH — ${grp.name.toUpperCase()} (${global.Store.data.termName})`;
        const updateUi = () => {
          const fd = new FormData(root.querySelector('#pr-form'));
          const preset = fd.get('preset') || 'sign';
          const isInfo = preset === 'info';
          root.querySelector('#pr-info-opts')?.classList.toggle('hidden', !isInfo);
          root.querySelector('#pr-phone-wrap')?.classList.toggle('hidden', isInfo);
          const titleInp = root.querySelector('#pr-title');
          if (titleInp) {
            if (isInfo && titleInp.value.trim() === defaultTitle) titleInp.value = infoTitle;
            else if (!isInfo && titleInp.value.trim() === infoTitle) titleInp.value = defaultTitle;
          }
          const onlyMissing = isInfo && fd.get('onlyMissing') === 'on';
          const cnt = onlyMissing ? missingCount : studentsBase.length;
          const blankRows = isInfo ? Math.max(0, Math.min(15, Number(fd.get('blankRows')) || 0)) : 0;
          const sumEl = root.querySelector('#pr-summary');
          if (sumEl) {
            sumEl.innerHTML = isInfo
              ? `Sẵn sàng in <b>${cnt} học sinh</b>${blankRows > 0 ? ` (+ ${blankRows} dòng trống)` : ''} của nhóm <b>${esc(grp.code)}</b> trên khổ giấy <b>A4 ngang</b> để HS điền/bổ sung thông tin.`
              : `Sẵn sàng in <b>${studentsBase.length} học sinh đang học</b> của nhóm <b>${esc(grp.code)}</b> trên khổ giấy A4 dọc.`;
          }
        };
        root.querySelector('#pr-form')?.addEventListener('change', updateUi);
        root.querySelector('#pr-form')?.addEventListener('input', updateUi);
        updateUi();

        root.querySelector('#pr-cancel')?.addEventListener('click', close);
        root.querySelector('#pr-go')?.addEventListener('click', () => {
          const fd = new FormData(root.querySelector('#pr-form'));
          const docTitle = String(fd.get('docTitle') || `DANH SÁCH ${grp.name}`).trim();
          const preset = fd.get('preset') || 'sign';
          const isInfo = preset === 'info';
          const infoFillMode = fd.get('infoFillMode') || 'prefill';
          const onlyMissing = isInfo && fd.get('onlyMissing') === 'on';
          const blankRows = isInfo ? Math.max(0, Math.min(15, Number(fd.get('blankRows')) || 0)) : 0;
          const showCode = fd.get('showCode') === 'on';
          const showPhone = fd.get('showPhone') === 'on';
          const sortAlpha = fd.get('sortAlpha') === 'on';

          let list = onlyMissing ? studentsBase.filter(isMissingInfo) : studentsBase.slice();
          if (sortAlpha) {
            list.sort((a, b) => {
              const na = a.fullName.trim().split(/\s+/).pop() || a.fullName;
              const nb = b.fullName.trim().split(/\s+/).pop() || b.fullName;
              return na.localeCompare(nb, 'vi') || a.fullName.localeCompare(b.fullName, 'vi');
            });
          }

          let tableHeadHtml = '';
          let rowsHtml = '';
          let pageOrientation = 'portrait';

          if (isInfo) {
            pageOrientation = 'landscape';
            const prefill = infoFillMode === 'prefill';
            tableHeadHtml = `
              <tr>
                <th style="width:34px">STT</th>
                ${showCode ? '<th style="width:66px">Mã HS</th>' : ''}
                <th style="width:155px">Họ và tên</th>
                <th style="width:62px">Lớp</th>
                <th style="width:110px">Trường</th>
                <th style="width:105px">SĐT / Zalo HS</th>
                <th style="width:105px">SĐT / Zalo Bố</th>
                <th style="width:105px">SĐT / Zalo Mẹ</th>
                <th>Địa chỉ</th>
              </tr>
            `;
            const stuRows = list.map((s, i) => `
              <tr>
                <td class="tc">${i + 1}</td>
                ${showCode ? `<td class="tc mono">${esc(s.studentCode || '')}</td>` : ''}
                <td class="bold">${esc(s.fullName)}</td>
                <td class="tc">${prefill ? esc(s.schoolClass || '') : ''}</td>
                <td>${prefill ? esc(s.school || '') : ''}</td>
                <td class="tc">${prefill ? esc(s.studentPhone || '') : ''}</td>
                <td class="tc">${prefill ? esc(s.fatherPhone || s.phone1 || '') : ''}</td>
                <td class="tc">${prefill ? esc(s.motherPhone || s.phone2 || '') : ''}</td>
                <td>${prefill ? esc(s.address || '') : ''}</td>
              </tr>
            `).join('');
            const extraBlankHtml = Array.from({ length: blankRows }, (_, idx) => `
              <tr>
                <td class="tc">${list.length + idx + 1}</td>
                ${showCode ? '<td></td>' : ''}
                <td></td><td></td><td></td><td></td><td></td><td></td><td></td>
              </tr>
            `).join('');
            rowsHtml = stuRows + extraBlankHtml;
          } else {
            let extraHeaders = '';
            let extraCells = '';
            if (preset === 'cash') {
              extraHeaders = '<th style="width:110px">Số tiền</th><th style="width:85px">Ngày nộp</th><th style="width:95px">Ký nhận</th>';
              extraCells = '<td></td><td></td><td></td>';
            } else if (preset === 'attendance') {
              extraHeaders = '<th style="width:44px">B1</th><th style="width:44px">B2</th><th style="width:44px">B3</th><th style="width:44px">B4</th><th style="width:44px">B5</th><th style="width:90px">Ghi chú</th>';
              extraCells = '<td></td><td></td><td></td><td></td><td></td><td></td>';
            } else {
              extraHeaders = '<th style="width:115px">Ký nhận</th><th style="width:130px">Ghi chú</th>';
              extraCells = '<td></td><td></td>';
            }
            tableHeadHtml = `
              <tr>
                <th style="width:36px">STT</th>
                ${showCode ? '<th style="width:72px">Mã HS</th>' : ''}
                <th>Họ và tên</th>
                <th style="width:65px">Lớp</th>
                ${showPhone ? '<th style="width:98px">SĐT liên hệ</th>' : ''}
                ${extraHeaders}
              </tr>
            `;
            rowsHtml = list.map((s, i) => {
              const phone = s.fatherPhone || s.motherPhone || s.studentPhone || s.phone1 || s.phone2 || '';
              return `
                <tr>
                  <td class="tc">${i + 1}</td>
                  ${showCode ? `<td class="tc mono">${esc(s.studentCode || '')}</td>` : ''}
                  <td class="bold">${esc(s.fullName)}</td>
                  <td class="tc">${esc(s.schoolClass || '')}</td>
                  ${showPhone ? `<td class="tc">${esc(phone)}</td>` : ''}
                  ${extraCells}
                </tr>
              `;
            }).join('');
          }

          const todayVN = isoToVN(isoToday(0));
          const html = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<title>${esc(docTitle)}</title>
<style>
  @page { size: A4 ${pageOrientation}; margin: ${isInfo ? '10mm' : '12mm'}; }
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", Arial, sans-serif; color: #111; margin: 0; font-size: ${isInfo ? '11.5px' : '12px'}; }
  .head { text-align: center; margin-bottom: 10px; }
  .head h1 { font-size: 16px; margin: 0 0 4px; text-transform: uppercase; letter-spacing: 0.3px; }
  .meta { font-size: 11px; color: #444; }
  .note-sub { font-size: 11px; color: #333; font-style: italic; margin-top: 3px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { border: 1px solid #333; padding: ${isInfo ? '6px 6px' : '6px 7px'}; vertical-align: middle; }
  th { background: #f1f5f9; font-size: 11px; text-transform: uppercase; }
  td { height: ${isInfo ? '32px' : '26px'}; }
  .tc { text-align: center; }
  .bold { font-weight: 600; }
  .mono { font-family: Consolas, monospace; font-size: 11px; }
  .foot { margin-top: 14px; display: flex; justify-content: space-between; font-size: 11px; color: #333; }
  @media print {
    .no-print { display: none !important; }
  }
  .toolbar { background: #0f172a; color: #fff; padding: 10px 16px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; }
  .toolbar button { background: #4f46e5; color: #fff; border: 0; padding: 7px 14px; border-radius: 8px; font-weight: 700; cursor: pointer; font-size: 12px; }
</style>
</head>
<body>
  <div class="toolbar no-print">
    <span>Xem trước bản in A4 ${isInfo ? 'ngang' : 'dọc'} — ${esc(grp.name)} (${list.length} học sinh)</span>
    <button onclick="window.print()">In ngay (Ctrl + P)</button>
  </div>
  <div class="head">
    <h1>${esc(docTitle)}</h1>
    <div class="meta">Lịch học: ${esc(grp.scheduleLabel || '—')} · Sĩ số: ${list.length} học sinh · Ngày in: ${esc(todayVN)}</div>
    ${isInfo ? `<div class="note-sub">Các em kiểm tra thông tin đã in (nếu thiếu hoặc chưa chính xác, vui lòng ghi bổ sung / sửa rõ ràng vào ô tương ứng).</div>` : ''}
  </div>
  <table>
    <thead>${tableHeadHtml}</thead>
    <tbody>
      ${rowsHtml || '<tr><td colspan="10" class="tc">Không có học sinh nào</td></tr>'}
    </tbody>
  </table>
  <div class="foot">
    <div>Tổng số: <b>${list.length}</b> học sinh${isInfo && blankRows > 0 ? ` (+ ${blankRows} dòng bổ sung)` : ''}</div>
    <div>Người lập danh sách: ________________________</div>
  </div>
</body>
</html>`;

          const win = window.open('', '_blank', isInfo ? 'width=1100,height=720' : 'width=900,height=700');
          if (!win) {
            showToast('Trình duyệt đang chặn cửa sổ in. Hãy cho phép bật popup để in A4.', 'warning');
            return;
          }
          win.document.open();
          win.document.write(html);
          win.document.close();
          win.focus();
          setTimeout(() => { try { win.print(); } catch {} }, 250);
          close();
        });
      }
    });
  }

  // ===== POPUP XUẤT THỐNG KÊ CÁC BUỔI TỪNG ĐỢT GỬI PHHS (TIN NHẮN TRANG TRỌNG + ẢNH PNG) =====
  function openPeriodStatsModal(groupCode) {
    const grp = global.Store.getGroup(groupCode);
    if (!grp) return;
    const buckets = global.Store.getGroupPeriodSessionBuckets(groupCode);
    let selectedId = 'all';
    let viewTab = 'text'; // 'text' | 'image'

    const getChosenBuckets = () => (selectedId === 'all' ? buckets : buckets.filter((b) => b.id === selectedId));

    function buildGroupPeriodText() {
      const chosen = getChosenBuckets();
      const totalPlanned = chosen.reduce((a, b) => a + b.plannedSessions, 0);
      const totalTaught = chosen.reduce((a, b) => a + b.taughtSessions, 0);
      const totalLeft = Math.max(0, totalPlanned - totalTaught);
      const scopeTitle = selectedId === 'all' ? 'CÁC ĐỢT HỌC' : (chosen[0] ? chosen[0].name.toUpperCase() : '');

      const lines = [
        `THÔNG BÁO THỐNG KÊ CÁC BUỔI HỌC — ${grp.name.toUpperCase()} (${scopeTitle})`,
        `Kính gửi Quý phụ huynh,`,
        ``,
        `Thầy xin trân trọng gửi bảng thống kê chi tiết các buổi học của ${grp.name} (Năm học ${global.Store.data.termName}, lịch học: ${grp.scheduleLabel || '—'}) tính đến ngày ${isoToVN(isoToday(0))}:`
      ];

      chosen.forEach((bk, idx) => {
        const statusStr = bk.plannedSessions > 0
          ? (bk.remainingSessions === 0 ? 'Đã hoàn thành' : `Còn ${bk.remainingSessions} buổi`)
          : '';
        lines.push(
          ``,
          `${idx + 1}. ${bk.name}: Đã dạy ${bk.taughtSessions}/${bk.plannedSessions || '?'} buổi${statusStr ? ` (${statusStr})` : ''}`
        );
        if (bk.sessions.length === 0) {
          lines.push(`   (Chưa có buổi học nào trong đợt này)`);
        } else {
          bk.sessions.forEach((s) => {
            const slot = shiftLabel(s.timeSlot || s.shift);
            const makeupTag = s.isMakeup ? ` [Dạy bù${s.makeupNote ? ': ' + s.makeupNote : ''}]` : '';
            const topic = s.lessonTopic ? ` — ${s.lessonTopic}` : '';
            lines.push(`   • Buổi ${s.sessionNumber}: ${s.dateStr} (${slot})${makeupTag}${topic}`);
          });
        }
      });

      if (chosen.length > 1) {
        lines.push(
          ``,
          `TỔNG CHUNG (${chosen.length} đợt): Đã dạy ${totalTaught}/${totalPlanned || '?'} buổi · Còn lại ${totalLeft} buổi.`
        );
      }

      lines.push(
        ``,
        `Kính mong Quý phụ huynh nắm thông tin để thuận tiện theo dõi lịch học và đối chiếu chuyên cần cho các em.`,
        `Trân trọng cảm ơn Quý phụ huynh!`
      );
      return lines.join('\n');
    }

    function buildHonorRollText() {
      const chosen = getChosenBuckets();
      const chosenSessions = chosen.flatMap((bk) => bk.sessions || []);
      const scopeTitle = selectedId === 'all' ? 'CÁC ĐỢT HỌC' : (chosen[0] ? chosen[0].name.toUpperCase() : '');
      if (chosenSessions.length === 0) {
        return `Chưa có buổi dạy nào trong ${scopeTitle} để tổng kết Bảng vàng chuyên cần.`;
      }
      const activeStudents = (global.Store.data.students || [])
        .filter((s) => s.groupCode === groupCode && s.status === 'active')
        .slice()
        .sort((a, b) => a.fullName.localeCompare(b.fullName, 'vi'));
      const perfect = [];
      activeStudents.forEach((st) => {
        let attended = 0;
        let hasIssue = false;
        chosenSessions.forEach((s) => {
          const val = (s.attendance || {})[st.id];
          const fl = (s.flags || {})[st.id] || {};
          if (!val) return;
          if (val === 'present') {
            attended++;
            if (fl.late || fl.noHw) hasIssue = true;
          } else if (val === 'absent' || (val === 'excused' && !fl.makeupGroup)) {
            hasIssue = true;
          }
        });
        if (attended > 0 && !hasIssue) {
          perfect.push({ st, attended });
        }
      });
      if (perfect.length === 0) {
        return `Trong ${scopeTitle}, hiện chưa có học sinh nào đạt chuyên cần 100% (không vắng, không đi muộn, không thiếu BTVN).`;
      }
      const lines = [
        `🏆 BẢNG VÀNG CHUYÊN CẦN 100% — ${grp.name.toUpperCase()} (${scopeTitle})`,
        `Kính gửi Quý phụ huynh và các em học sinh,`,
        ``,
        `Thầy xin biểu dương ${perfect.length} em học sinh đã đi học đầy đủ 100%, đúng giờ và hoàn thành tốt bài tập về nhà trong ${scopeTitle}:`,
        ...perfect.map((x, i) => `${i + 1}. ${x.st.fullName} (${x.attended}/${chosenSessions.length} buổi)`),
        ``,
        `Thầy chúc mừng tinh thần học tập nghiêm túc của các em! Kính mong Quý phụ huynh tiếp tục đồng hành, động viên để cả lớp giữ vững phong độ nhé!`
      ];
      return lines.join('\n');
    }

    function drawStatsCanvas(canvas, thOverride) {
      const th = thOverride || getPngTheme();
      const chosen = getChosenBuckets();
      const totalPlanned = chosen.reduce((a, b) => a + b.plannedSessions, 0);
      const totalTaught = chosen.reduce((a, b) => a + b.taughtSessions, 0);
      const totalLeft = Math.max(0, totalPlanned - totalTaught);

      let estH = 228;
      chosen.forEach((bk) => {
        const rows = Math.max(1, Math.ceil(bk.sessions.length / 2));
        estH += 72 + rows * 32 + 24;
      });
      estH += 64;
      const W = 840;
      const H = Math.max(460, estH);
      const ctx = initHiDpiCanvas(canvas, W, H);
      drawPosterHeader(ctx, W, th, {
        badge: 'THỐNG KÊ TIẾN ĐỘ HỌC TẬP',
        title: `CÁC BUỔI HỌC — ${grp.name.toUpperCase()}`,
        subtitle: `Năm học ${global.Store.data.termName}  ·  Lịch: ${grp.scheduleLabel || '—'}  ·  Cập nhật: ${isoToVN(isoToday(0))}`,
        height: 132
      });

      let y = 152;
      drawRoundedBox(ctx, 36, y, W - 72, 50, 14, th.softBg, th.softBd, 1.5, true);
      ctx.fillStyle = th.accentDark;
      ctx.font = '700 16px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText(`TỔNG QUAN:   Đã dạy ${totalTaught}/${totalPlanned || '?'} buổi   ·   Còn lại: ${totalLeft} buổi`, 54, y + 31);
      y += 68;

      chosen.forEach((bk) => {
        const rows = Math.max(1, Math.ceil(bk.sessions.length / 2));
        const boxH = 58 + rows * 32 + 12;
        drawRoundedBox(ctx, 36, y, W - 72, boxH, 14, '#f8fafc', '#e2e8f0', 1.5, true);

        ctx.fillStyle = '#0f172a';
        ctx.font = '700 17px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.fillText(bk.name, 54, y + 32);
        ctx.fillStyle = bk.remainingSessions === 0 && bk.plannedSessions > 0 ? '#047857' : th.accent;
        ctx.font = '700 15px "Be Vietnam Pro", system-ui, sans-serif';
        const rightLbl = `Đã dạy ${bk.taughtSessions}/${bk.plannedSessions || '?'} buổi${bk.plannedSessions > 0 ? (bk.remainingSessions === 0 ? ' (Hoàn thành)' : ` · Còn ${bk.remainingSessions} buổi`) : ''}`;
        const tw = ctx.measureText(rightLbl).width;
        ctx.fillText(rightLbl, W - 54 - tw, y + 32);

        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(54, y + 46);
        ctx.lineTo(W - 54, y + 46);
        ctx.stroke();

        if (bk.sessions.length === 0) {
          ctx.fillStyle = '#94a3b8';
          ctx.font = '500 15px "Be Vietnam Pro", system-ui, sans-serif';
          ctx.fillText('Chưa có buổi học nào trong đợt này.', 54, y + 76);
        } else {
          const half = Math.ceil(bk.sessions.length / 2);
          bk.sessions.forEach((s, idx) => {
            const col = idx < half ? 0 : 1;
            const row = idx < half ? idx : idx - half;
            const cx = col === 0 ? 54 : (W / 2 + 14);
            const cy = y + 74 + row * 32;
            const slot = shiftLabel(s.timeSlot || s.shift);
            const lblTxt = `Buổi ${s.sessionNumber}${s.isMakeup ? ' (Bù)' : ''}:`;
            ctx.fillStyle = '#1e293b';
            ctx.font = '700 14px "Be Vietnam Pro", system-ui, sans-serif';
            ctx.fillText(lblTxt, cx, cy);
            const lblW = ctx.measureText(lblTxt).width;
            ctx.fillStyle = '#334155';
            ctx.font = '500 14px "Be Vietnam Pro", system-ui, sans-serif';
            const lineTxt = `${s.dateStr} (${slot})${s.lessonTopic ? ' · ' + s.lessonTopic.slice(0, 14) : ''}`;
            ctx.fillText(lineTxt, cx + lblW + 8, cy);
          });
        }
        y += boxH + 18;
      });

      drawPosterFooter(ctx, W, H, th, 'Trân trọng cảm ơn Quý phụ huynh đã đồng hành cùng lớp học!');
    }

    openModal({
      title: `Thống kê đợt — ${grp.name}`,
      size: 'lg',
      bodyHtml: `
        <div class="space-y-3">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div class="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1.5 w-full sm:w-auto" id="ps-period-pills">
              <button type="button" data-ps-pid="all" class="h-9 px-2.5 rounded-lg text-xs font-bold theme-accent-btn truncate">Tất cả đợt</button>
              ${buckets.map((bk) => `
                <button type="button" data-ps-pid="${esc(bk.id)}" class="h-9 px-2.5 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 truncate">${esc(bk.name)} (${bk.taughtSessions}/${bk.plannedSessions || '?'})</button>
              `).join('')}
            </div>
            <div class="grid grid-cols-3 p-0.5 rounded-lg bg-slate-100 text-xs font-bold w-full sm:w-auto">
              <button type="button" id="ps-tab-text" class="px-2.5 py-1.5 rounded-md bg-white text-slate-900 shadow-xs text-center truncate">Tin nhắn Zalo</button>
              <button type="button" id="ps-tab-img" class="px-2.5 py-1.5 rounded-md text-slate-500 text-center truncate">Ảnh bảng PNG</button>
              <button type="button" id="ps-tab-honor" class="px-2.5 py-1.5 rounded-md text-slate-500 text-center truncate">🏆 Bảng vàng</button>
            </div>
          </div>

          <div id="ps-text-wrap" class="space-y-2">
            <textarea id="ps-textarea" rows="14" class="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs leading-relaxed font-medium text-slate-800"></textarea>
            <p class="text-[11px] text-slate-500">Bạn có thể sửa nhanh nội dung ở trên rồi bấm <b>Copy tin nhắn</b> để dán thẳng vào nhóm Zalo PHHS.</p>
          </div>

          <div id="ps-img-wrap" class="hidden space-y-2 text-center">
            ${renderPngThemeBar()}
            <div class="max-h-[460px] overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50 p-2">
              <canvas id="ps-canvas" class="hidden"></canvas>
              <img id="ps-preview-img" alt="Thống kê buổi học" class="w-full max-w-2xl mx-auto rounded-xl shadow-sm" />
            </div>
            <p class="text-[11px] text-slate-500">Ảnh <b>Retina 2x</b>. Bấm <b>Copy ảnh PNG</b>, <b>Gửi Zalo</b>${isMobileDevice() ? ' hoặc <b>nhấn giữ vào ảnh</b> để Sao chép / Lưu' : ''}.</p>
          </div>
        </div>
      `,
      footerHtml: `
        <button type="button" id="ps-close" class="btn-secondary">Đóng</button>
        <button type="button" id="ps-excel-parent" class="px-3 py-2 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-xs font-bold">Excel PHHS</button>
        <button type="button" id="ps-pdf" class="px-3.5 py-2 rounded-full bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold">PDF / In A4</button>
        <button type="button" id="ps-download-img" class="hidden px-3.5 py-2 rounded-xl bg-slate-700 text-white text-xs font-bold">${isMobileDevice() ? 'Lưu / Chia sẻ' : 'Tải ảnh (.png)'}</button>
        <button type="button" id="ps-copy-img" class="hidden btn-soft">Copy ảnh PNG</button>
        <button type="button" id="ps-copy-text" class="btn-soft">Copy tin nhắn</button>
        <button type="button" id="ps-send-zalo" class="btn-primary">Gửi Zalo</button>
      `,
      onMount: (root, close) => {
        const ta = root.querySelector('#ps-textarea');
        const canvas = root.querySelector('#ps-canvas');
        const previewImg = root.querySelector('#ps-preview-img');
        const textWrap = root.querySelector('#ps-text-wrap');
        const imgWrap = root.querySelector('#ps-img-wrap');
        const btnCopyText = root.querySelector('#ps-copy-text');
        const btnCopyImg = root.querySelector('#ps-copy-img');
        const btnDlImg = root.querySelector('#ps-download-img');

        const refresh = () => {
          ta.value = viewTab === 'honor' ? buildHonorRollText() : buildGroupPeriodText();
          drawStatsCanvas(canvas);
          syncCanvasToImg(canvas, previewImg);
          root.querySelectorAll('[data-ps-pid]').forEach((b) => {
            const on = b.dataset.psPid === selectedId;
            b.className = on
              ? 'h-9 px-2.5 rounded-lg text-xs font-bold theme-accent-btn truncate'
              : 'h-9 px-2.5 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 truncate';
          });
          const isImg = viewTab === 'image';
          textWrap.classList.toggle('hidden', isImg);
          imgWrap.classList.toggle('hidden', !isImg);
          btnCopyText.classList.toggle('hidden', isImg);
          btnCopyImg.classList.toggle('hidden', !isImg);
          btnDlImg.classList.toggle('hidden', !isImg);
          root.querySelector('#ps-tab-text').className = viewTab === 'text' ? 'px-2.5 py-1.5 rounded-md bg-white text-slate-900 shadow-xs text-center truncate' : 'px-2.5 py-1.5 rounded-md text-slate-500 text-center truncate';
          root.querySelector('#ps-tab-img').className = viewTab === 'image' ? 'px-2.5 py-1.5 rounded-md bg-white text-slate-900 shadow-xs text-center truncate' : 'px-2.5 py-1.5 rounded-md text-slate-500 text-center truncate';
          root.querySelector('#ps-tab-honor').className = viewTab === 'honor' ? 'px-2.5 py-1.5 rounded-md bg-white text-amber-700 shadow-xs text-center truncate' : 'px-2.5 py-1.5 rounded-md text-slate-500 text-center truncate';
        };

        root.querySelectorAll('[data-ps-pid]').forEach((b) => {
          b.addEventListener('click', () => { selectedId = b.dataset.psPid; refresh(); });
        });
        root.querySelector('#ps-tab-text')?.addEventListener('click', () => { viewTab = 'text'; refresh(); });
        root.querySelector('#ps-tab-img')?.addEventListener('click', () => { viewTab = 'image'; refresh(); });
        root.querySelector('#ps-tab-honor')?.addEventListener('click', () => { viewTab = 'honor'; refresh(); });
        bindPngThemeBar(root, (th) => { drawStatsCanvas(canvas, th); syncCanvasToImg(canvas, previewImg); });
        root.querySelector('#ps-close')?.addEventListener('click', close);
        root.querySelector('#ps-excel-parent')?.addEventListener('click', () => {
          global.ExcelIO.exportGroupParentExcel(groupCode);
        });
        root.querySelector('#ps-pdf')?.addEventListener('click', () => {
          const chosen = selectedId === 'all' ? buckets : buckets.filter((b) => b.id === selectedId);
          const html = `
            <div class="doc-head">
              <h1>THỐNG KÊ CÁC BUỔI HỌC — ${esc(grp.name.toUpperCase())}</h1>
              <p>${esc(getBrandName())} · Năm học ${esc(global.Store.data.termName)} · Lịch: ${esc(grp.scheduleLabel || '—')} · Cập nhật: ${esc(isoToVN(isoToday(0)))}</p>
            </div>
            <p style="margin:0 0 12px;font-size:13px"><b>Tổng quan:</b> Đã dạy ${totalTaught}/${totalPlanned || '?'} buổi · Còn lại: ${totalLeft} buổi</p>
            ${chosen.map((bk) => `
              <h2 style="font-size:14px;margin:14px 0 6px;color:#1e3a8a">${esc(bk.name)} — Đã dạy ${bk.taughtSessions}/${bk.plannedSessions || '?'} buổi</h2>
              <table>
                <thead><tr><th style="width:70px">Buổi</th><th style="width:110px">Ngày học</th><th style="width:130px">Khung giờ</th><th style="text-align:left">Nội dung bài dạy</th></tr></thead>
                <tbody>
                  ${bk.sessions.length === 0 ? '<tr><td colspan="4" style="text-align:center;color:#94a3b8">Chưa có buổi học nào trong đợt này.</td></tr>' : bk.sessions.map((s) => `
                    <tr>
                      <td style="text-align:center"><b>Buổi ${s.sessionNumber}${s.isMakeup ? ' (Bù)' : ''}</b></td>
                      <td style="text-align:center">${esc(s.dateStr)}</td>
                      <td style="text-align:center">${esc(shiftLabel(s.timeSlot || s.shift))}</td>
                      <td>${esc(s.lessonTopic || '—')}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            `).join('')}
          `;
          openA4PrintWindow(`Thống kê buổi học ${grp.name}`, html, false);
        });

        const psFilename = `ThongKeBuoi_${removeDiacritics(grp.code).replace(/\s+/g, '_')}.png`;
        btnCopyText?.addEventListener('click', () => {
          copyText(ta.value).then(() => showToast('Đã copy tin nhắn thống kê các buổi! Dán gửi ngay vào nhóm Zalo PHHS.'));
        });
        btnDlImg?.addEventListener('click', () => {
          shareOrDownloadCanvasPng(canvas, psFilename, `Thống kê buổi học — ${grp.name}`);
        });
        btnCopyImg?.addEventListener('click', () => {
          copyCanvasPngSmart(canvas, psFilename);
        });
        root.querySelector('#ps-send-zalo')?.addEventListener('click', () => {
          if (viewTab === 'image') {
            sendCanvasPngToZalo(canvas, psFilename, `Thống kê buổi học — ${grp.name}`, {
              zaloGroupUrl: grp.zaloGroupUrl || ''
            });
          } else {
            copyText(ta.value).then(() => {
              const targetUrl = grp.zaloGroupUrl || 'https://chat.zalo.me/';
              showToast(grp.zaloGroupUrl ? `Đã copy tin nhắn & mở nhóm Zalo ${grp.name}!` : 'Đã copy tin nhắn & mở Zalo! Dán gửi vào nhóm lớp.');
              window.open(targetUrl, '_blank', 'noopener');
            });
          }
        });

        refresh();
      }
    });
  }

  // ===== POPUP THU NHANH THEO ĐỢT (TÍCH NHIỀU HS -> TỰ ĐẨY ĐỦ TIỀN ĐỢT) =====
  function openBatchCollectModal(groupCode) {
    const grp = global.Store.getGroup(groupCode);
    if (!grp) return;
    const periods = global.Store.getGroupPeriods(groupCode);
    if (periods.length === 0) return showToast('Nhóm này chưa bật đợt nộp nào (vào Cài đặt nhóm để bật).', 'warning');

    const activeStudents = global.Store.data.students
      .filter((s) => s.groupCode === groupCode && s.status === 'active')
      .slice()
      .sort((a, b) => {
        const na = a.fullName.trim().split(/\s+/).pop() || a.fullName;
        const nb = b.fullName.trim().split(/\s+/).pop() || b.fullName;
        return na.localeCompare(nb, 'vi') || a.fullName.localeCompare(b.fullName, 'vi');
      });

    // Mặc định chọn đợt ĐANG MỞ THU đầu tiên có học sinh chưa nộp (tránh nhảy vào đợt mới chưa tích Mở thu HP)
    const openBatchPeriods = periods.filter((p) => global.Store.getGroupPeriodConfig(groupCode, p).billingOpen !== false);
    const candidateBatchPeriods = openBatchPeriods.length > 0 ? openBatchPeriods : periods;
    let selectedPeriodId = candidateBatchPeriods[0].id;
    for (const p of candidateBatchPeriods) {
      if (p.id === 'p1' && groupCode === '10.3') continue;
      const hasUnpaid = activeStudents.some((s) => {
        const pay = global.Store.getStudentPayment(s, p.id);
        return !pay.exempt && !(pay.amount > 0);
      });
      if (hasUnpaid) { selectedPeriodId = p.id; break; }
    }

    const bankLabels = (global.Store.data.bankAccounts || []).map((b) => b.label);
    const methods = [...new Set(['Tiền mặt', 'Chuyển khoản', ...bankLabels])];
    let selectedIds = new Set();
    let searchText = '';

    openModal({
      title: `Thu nhanh theo đợt — ${grp.name}`,
      size: 'lg',
      bodyHtml: `
        <div class="space-y-3">
          <div class="flex flex-wrap items-center gap-1.5" id="bc-period-pills">
            ${periods.map((p) => `<button type="button" data-bc-pid="${esc(p.id)}" class="px-3 py-1.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700 transition">${esc(global.Store.getGroupPeriodName(groupCode, p))}</button>`).join('')}
          </div>

          <div id="bc-fee-info" style="--card-tint: #0d9488;" class="glass-tint-card p-3 text-xs text-slate-900"></div>

          <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
            <div class="sm:col-span-5">
              <label class="block text-[11px] font-bold text-slate-500 mb-1">Tìm nhanh học sinh</label>
              <input id="bc-search" placeholder="Gõ tên học sinh..." class="w-full h-9 px-3.5 rounded-full border border-slate-200 bg-slate-50/80 focus:bg-white text-xs outline-none" />
            </div>
            <div class="sm:col-span-4">
              <label class="block text-[11px] font-bold text-slate-500 mb-1">Hình thức nộp</label>
              <select id="bc-method" class="w-full h-9 px-3 rounded-full border border-slate-200 bg-white text-xs font-bold">
                ${methods.map((m) => `<option value="${esc(m)}">${esc(m)}</option>`).join('')}
              </select>
            </div>
            <div class="sm:col-span-3 min-w-0">
              <label class="block text-[11px] font-bold text-slate-500 mb-1">Ngày nộp</label>
              <input id="bc-date" type="date" value="${esc(isoToday(0))}" class="w-full max-w-full min-w-0 h-9 px-3 rounded-full border border-slate-200 bg-white text-xs font-bold" />
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span id="bc-count-lbl" class="font-bold text-slate-600"></span>
            <div class="flex items-center gap-2">
              <button type="button" id="bc-sel-all" class="theme-accent-text font-bold hover:underline">Chọn tất cả</button>
              <span class="text-slate-300">|</span>
              <button type="button" id="bc-clear" class="text-slate-500 font-semibold hover:underline">Bỏ chọn</button>
            </div>
          </div>

          <div id="bc-list" class="max-h-[55dvh] overflow-y-auto pr-0.5"></div>
        </div>
      `,
      footerHtml: `
        <div id="bc-footer-sum" class="modal-footer-summary mr-auto text-xs font-bold text-emerald-700 tabular-nums"></div>
        <button type="button" id="bc-cancel" class="btn-secondary !rounded-full">Đóng</button>
        <button type="button" id="bc-save" class="btn-primary !rounded-full">Xác nhận thu tiền</button>
      `,
      onMount: (root, close) => {
        const getPeriod = () => periods.find((p) => p.id === selectedPeriodId) || periods[0];
        const getUnpaidList = () => {
          const p = getPeriod();
          const q = searchText.trim().toLowerCase();
          const qNorm = removeDiacritics(q).toLowerCase();
          const tokens = qNorm.split(/\s+/).filter(Boolean);
          return activeStudents.filter((s) => {
            const pay = global.Store.getStudentPayment(s, p.id);
            if (pay.exempt || pay.amount > 0) return false;
            const sCfg = global.Store.getStudentPeriodConfig(s, p);
            if (sCfg.missedWholePeriod || sCfg.expectedPerStudent <= 0) return false;
            if (q) {
              const hay = `${s.fullName || ''} ${s.studentCode || ''} ${s.schoolClass || ''}`.toLowerCase();
              if (!hay.includes(q)) {
                const hayNorm = removeDiacritics(hay).toLowerCase();
                if (!(qNorm && hayNorm.includes(qNorm)) && !(tokens.length > 0 && tokens.every((tk) => hayNorm.includes(tk)))) return false;
              }
            }
            return true;
          });
        };

        const renderBody = () => {
          const p = getPeriod();
          const cfg = global.Store.getGroupPeriodConfig(groupCode, p);
          const list = getUnpaidList();

          root.querySelectorAll('[data-bc-pid]').forEach((b) => {
            const on = b.dataset.bcPid === selectedPeriodId;
            b.className = on
              ? 'px-3 py-1.5 rounded-full text-xs font-bold theme-accent-btn shadow-xs transition'
              : 'px-3 py-1.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition';
          });

          const parts = [`Học phí (${cfg.plannedSessions}b × ${global.Store.formatMoney(cfg.unitPrice)}): <b>${global.Store.formatMoney(cfg.tuitionPerStudent)}</b>`];
          if (cfg.materialFeePerStudent > 0) parts.push(`Photo: <b>${global.Store.formatMoney(cfg.materialFeePerStudent)}</b>`);
          if (cfg.otherFeePerStudent > 0) parts.push(`${cfg.otherFeeNote || 'Phí khác'}: <b>${global.Store.formatMoney(cfg.otherFeePerStudent)}</b>`);
          const pName = cfg.name || p.name;
          root.querySelector('#bc-fee-info').innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>Mức chuẩn <b>${esc(pName)}</b>: ${parts.join(' · ')} <span class="theme-accent-text">(HS vào sau tự trừ buổi)</span></div>
              <div class="text-sm font-bold text-emerald-700 tabular-nums">= ${global.Store.formatMoney(cfg.expectedPerStudent)} / HS</div>
            </div>
          `;

          root.querySelector('#bc-count-lbl').textContent = `Còn ${list.length} học sinh chưa nộp ${pName} (đang chọn ${selectedIds.size} em):`;
          const listEl = root.querySelector('#bc-list');
          if (list.length === 0) {
            listEl.innerHTML = `<div class="ios-inset-list p-6 text-center text-xs font-bold text-emerald-700">✓ Tất cả học sinh thuộc ${esc(pName)} đã hoàn thành!</div>`;
          } else {
            const avPal = ['#0d9488', '#0284c7', '#6366f1', '#ec4899', '#d97706', '#059669', '#8b5cf6'];
            const getInit = (full) => {
              const pts = String(full || '').trim().split(/\s+/).filter(Boolean);
              if (pts.length === 0) return '?';
              if (pts.length === 1) return pts[0].slice(0, 2).toUpperCase();
              return (pts[pts.length - 2][0] + pts[pts.length - 1][0]).toUpperCase();
            };
            listEl.innerHTML = `<div class="ios-inset-list">` + list.map((s, idx) => {
              const checked = selectedIds.has(s.id);
              const sCfg = global.Store.getStudentPeriodConfig(s, p);
              return `
                <label class="ios-list-row !min-h-[54px] !py-2.5 ${checked ? '!bg-emerald-50/70' : ''}">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <input type="checkbox" data-bc-sid="${esc(s.id)}" ${checked ? 'checked' : ''} class="w-4 h-4 accent-emerald-600 shrink-0" />
                    <span class="gsp-avatar !w-8 !h-8 !text-[11px]" style="--av-c:${avPal[idx % avPal.length]}">${esc(getInit(s.fullName))}</span>
                    <div class="min-w-0">
                      <div class="text-[15px] font-bold text-slate-900 truncate leading-snug">${esc(s.fullName)}</div>
                      <div class="text-[11px] text-slate-500 flex flex-wrap items-center gap-1.5">
                        ${s.schoolClass ? `<span class="font-semibold text-teal-800/80">${esc(s.schoolClass)}</span>` : `<span class="font-mono text-slate-400">${esc(s.studentCode || '')}</span>`}
                        ${sCfg.missedBeforeStart > 0 ? `<span class="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">Vào ${esc(s.startDate)} · ${sCfg.plannedSessions}/${sCfg.groupPlannedSessions}b</span>` : ''}
                      </div>
                    </div>
                  </div>
                  <span class="text-xs font-bold tabular-nums shrink-0 ${checked ? 'text-emerald-700' : 'text-slate-500'}">${global.Store.formatMoney(sCfg.expectedPerStudent)}</span>
                </label>
              `;
            }).join('') + `</div>`;
          }

          const totalSel = Array.from(selectedIds).reduce((acc, sid) => {
            const stObj = activeStudents.find((x) => x.id === sid);
            return acc + (stObj ? global.Store.getStudentPeriodConfig(stObj, p).expectedPerStudent : 0);
          }, 0);
          root.querySelector('#bc-footer-sum').textContent = selectedIds.size > 0
            ? `Đã chọn ${selectedIds.size} HS · Tổng: ${global.Store.formatMoney(totalSel)}`
            : 'Chưa chọn học sinh nào';
          root.querySelector('#bc-save').textContent = selectedIds.size > 0
            ? `Xác nhận thu (${selectedIds.size} HS)`
            : 'Xác nhận thu tiền';
        };

        root.querySelectorAll('[data-bc-pid]').forEach((b) => {
          b.addEventListener('click', () => {
            selectedPeriodId = b.dataset.bcPid;
            selectedIds = new Set();
            renderBody();
          });
        });
        root.querySelector('#bc-search')?.addEventListener('input', (e) => {
          searchText = e.target.value;
          renderBody();
        });
        root.querySelector('#bc-sel-all')?.addEventListener('click', () => {
          getUnpaidList().forEach((s) => selectedIds.add(s.id));
          renderBody();
        });
        root.querySelector('#bc-clear')?.addEventListener('click', () => {
          selectedIds = new Set();
          renderBody();
        });
        root.querySelector('#bc-list')?.addEventListener('change', (e) => {
          const cb = e.target.closest('[data-bc-sid]');
          if (!cb) return;
          if (cb.checked) selectedIds.add(cb.dataset.bcSid);
          else selectedIds.delete(cb.dataset.bcSid);
          renderBody();
        });
        root.querySelector('#bc-cancel')?.addEventListener('click', close);
        root.querySelector('#bc-save')?.addEventListener('click', () => {
          const p = getPeriod();
          const cfg = global.Store.getGroupPeriodConfig(groupCode, p);
          const pName = cfg.name || p.name;
          if (selectedIds.size === 0) return showToast('Vui lòng tích chọn ít nhất 1 học sinh.', 'warning');
          if (cfg.expectedPerStudent <= 0) return showToast(`Đợt "${pName}" đang có mức dự thu = 0 đ. Hãy cài đặt số buổi & đơn giá trước.`, 'error');
          const method = root.querySelector('#bc-method').value || 'Tiền mặt';
          const paidDate = isoToVN(root.querySelector('#bc-date').value || isoToday(0));
          const ids = Array.from(selectedIds);
          const entries = ids.map((sid) => {
            const stObj = activeStudents.find((x) => x.id === sid);
            return stObj ? { sid, sCfg: global.Store.getStudentPeriodConfig(stObj, p) } : null;
          }).filter((x) => x && x.sCfg.expectedPerStudent > 0);
          if (entries.length === 0) return showToast(`Không có học sinh nào cần thu cho "${pName}".`, 'warning');
          const grand = entries.reduce((acc, x) => acc + x.sCfg.expectedPerStudent, 0);

          confirmModal({
            title: `Xác nhận thu ${pName} cho ${entries.length} học sinh?`,
            message: `Tự động đẩy đúng số tiền theo từng học sinh (đã trừ buổi cho HS vào sau).\nHình thức: ${method} · Ngày nộp: ${paidDate}\nTổng cộng: ${global.Store.formatMoney(grand)}`,
            confirmText: `Lưu thu (${entries.length} HS)`,
            onConfirm: () => {
              entries.forEach(({ sid, sCfg }) => {
                global.Store.saveStudentPayment(sid, p.id, {
                  tuitionFee: sCfg.tuitionPerStudent,
                  materialFee: sCfg.materialFeePerStudent,
                  otherFee: sCfg.otherFeePerStudent,
                  otherFeeNote: sCfg.otherFeeNote || '',
                  method,
                  exempt: false,
                  paidDate
                });
              });
              close();
              showToast(`Đã ghi nhận ${entries.length} học sinh nộp đủ ${pName} (${method})!`);
            }
          });
        });

        renderBody();
      }
    });
  }

  // ===== POPUP TÌM NHANH HỌC SINH TOÀN BỘ CÁC NHÓM (CTRL+K) =====
  function openGlobalSearchModal(onJumpGroup) {
    const allStudents = global.Store.data.students || [];

    openModal({
      title: `Tìm nhanh học sinh toàn bộ các nhóm (${allStudents.length} HS)`,
      size: 'lg',
      bodyHtml: `
        <div class="space-y-3">
          <div class="relative">
            <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"></i>
            <input id="gs-input" type="text" autofocus placeholder="Tìm tên, mã HS, lớp hoặc SĐT..."
              class="w-full pl-9 pr-3 py-2.5 rounded-xl border border-indigo-300 bg-white text-base sm:text-sm font-medium focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 outline-none" />
          </div>
          <div id="gs-meta" class="text-[11px] font-semibold text-slate-500"></div>
          <div id="gs-results" class="list-zone p-2 min-h-[260px] max-h-[65dvh] overflow-y-auto space-y-2"></div>
        </div>
      `,
      footerHtml: `<button type="button" id="gs-close" class="btn-secondary">Đóng</button>`,
      onMount: (root, close) => {
        const inp = root.querySelector('#gs-input');
        const resBox = root.querySelector('#gs-results');
        const metaEl = root.querySelector('#gs-meta');

        const highlightMatch = (text, rawQuery) => {
      const s = String(text || '');
      const q = String(rawQuery || '').trim();
      if (!q) return esc(s);
      const qNorm = removeDiacritics(q).toLowerCase();
      if (!qNorm) return esc(s);
      // Ánh xạ từng ký tự đã bỏ dấu về vị trí gốc trong chuỗi tiếng Việt
      const normChars = [];
      const origIdx = [];
      for (let i = 0; i < s.length; i++) {
        const ch = removeDiacritics(s[i]).toLowerCase();
        for (let k = 0; k < ch.length; k++) {
          normChars.push(ch[k]);
          origIdx.push(i);
        }
      }
      const normStr = normChars.join('');
      const ranges = [];
      let from = 0;
      while (from <= normStr.length - qNorm.length) {
        const pos = normStr.indexOf(qNorm, from);
        if (pos === -1) break;
        const startOrig = origIdx[pos];
        const endOrig = origIdx[pos + qNorm.length - 1] + 1;
        ranges.push([startOrig, endOrig]);
        from = pos + qNorm.length;
      }
      if (!ranges.length) return esc(s);
      let out = '';
      let cursor = 0;
      for (const [st, en] of ranges) {
        if (st > cursor) out += esc(s.slice(cursor, st));
        out += `<mark class="search-hl">${esc(s.slice(st, en))}</mark>`;
        cursor = en;
      }
      if (cursor < s.length) out += esc(s.slice(cursor));
      return out;
    };

    const renderResults = () => {
          const rawQ = (inp.value || '').trim();
          const q = rawQ.toLowerCase();
          const qNorm = removeDiacritics(rawQ).toLowerCase();

          const matched = !q
            ? allStudents.slice(0, 12)
            : allStudents.filter((s) => {
                const hay = [s.fullName, s.studentCode, s.groupCode, s.schoolClass, s.school, s.phone1, s.phone2, s.studentPhone, s.fatherPhone, s.motherPhone, s.guardianPhone].join(' ');
                return hay.toLowerCase().includes(q) || removeDiacritics(hay).toLowerCase().includes(qNorm);
              });

          metaEl.textContent = q
            ? `Tìm thấy ${matched.length} học sinh khớp "${rawQ}"${matched.length > 30 ? ' (hiện 30 kết quả đầu)' : ''}`
            : `Gợi ý nhanh (gõ tên hoặc SĐT để lọc trên toàn bộ ${allStudents.length} học sinh):`;

          if (matched.length === 0) {
            resBox.innerHTML = `<div class="p-6 text-center text-xs text-slate-400">Không tìm thấy học sinh nào khớp "${esc(rawQ)}".</div>`;
            return;
          }

          resBox.innerHTML = `<div class="ios-inset-list">` + matched.slice(0, 30).map((s) => {
            const sum = global.Store.getStudentTuitionSummary(s);
            const dropped = s.status === 'dropped';
            const zaloCnt = global.Store.getStudentZaloContacts(s).length;
            return `
              <div class="ios-debt-row ${dropped ? 'opacity-70' : ''} space-y-2 text-xs">
                <div class="flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <div class="font-bold text-[15px] text-slate-900 truncate">${highlightMatch(s.fullName, rawQ)}</div>
                    <div class="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 mt-0.5 tabular-nums">
                      <span class="font-bold text-teal-700">${esc(s.groupCode)}</span>
                      ${s.schoolClass ? `<span>· ${esc(s.schoolClass)}</span>` : ''}
                      ${dropped ? '<span class="text-rose-600 font-bold">· Đã nghỉ</span>' : ''}
                      <span>· ${sum.attendedSessions}b</span>
                      <span>· ${sum.remaining > 0 ? `<b class="text-rose-600">Thiếu ${global.Store.formatMoney(sum.remaining)}</b>` : '<b class="text-emerald-700">Đủ HP</b>'}</span>
                    </div>
                  </div>
                </div>
                <div class="grid ${zaloCnt > 0 ? 'grid-cols-5' : 'grid-cols-4'} gap-1.5">
                  <button type="button" data-gs-pay="${esc(s.id)}" class="h-8 px-1 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-[11px] font-bold inline-flex items-center justify-center w-full whitespace-nowrap">Thu HP</button>
                  <button type="button" data-gs-qr="${esc(s.id)}" class="h-8 px-1 rounded-full bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-800 text-[11px] font-bold inline-flex items-center justify-center w-full whitespace-nowrap">QR</button>
                  ${zaloCnt > 0 ? `<button type="button" data-gs-zalo="${esc(s.id)}" class="h-8 px-1 rounded-full bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 text-[11px] font-bold inline-flex items-center justify-center w-full whitespace-nowrap">Zalo</button>` : ''}
                  <button type="button" data-gs-edit="${esc(s.id)}" class="h-8 px-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center justify-center w-full whitespace-nowrap">Sửa</button>
                  <button type="button" data-gs-jump="${esc(s.groupCode)}" data-gs-name="${esc(s.fullName)}" class="h-8 px-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center justify-center w-full whitespace-nowrap">Nhóm</button>
                </div>
              </div>
            `;
          }).join('') + `</div>`;
        };

        resBox.addEventListener('click', (e) => {
          const jBtn = e.target.closest('[data-gs-jump]');
          if (jBtn) {
            close();
            if (typeof onJumpGroup === 'function') onJumpGroup(jBtn.dataset.gsJump, jBtn.dataset.gsName);
            return;
          }
          const payBtn = e.target.closest('[data-gs-pay]');
          if (payBtn) {
            const st = allStudents.find((x) => x.id === payBtn.dataset.gsPay);
            if (st) openQuickMoneyModal(st.id);
            return;
          }
          const qrBtn = e.target.closest('[data-gs-qr]');
          if (qrBtn) {
            openVietQrModal(qrBtn.dataset.gsQr);
            return;
          }
          const editBtn = e.target.closest('[data-gs-edit]');
          if (editBtn) {
            openStudentModal(editBtn.dataset.gsEdit);
            return;
          }
          const vBtn = e.target.closest('[data-gs-view]');
          if (vBtn) {
            openStudentDetailModal(vBtn.dataset.gsView, 'summary');
            return;
          }
          const zBtn = e.target.closest('[data-gs-zalo]');
          if (zBtn) {
            const st = allStudents.find((x) => x.id === zBtn.dataset.gsZalo);
            if (st) openZaloRecipientPicker(st, `Chào em ${st.fullName} (Nhóm ${st.groupCode}),\n\n`, `Gửi Zalo — ${st.fullName}`);
          }
        });

        inp.addEventListener('focus', () => {
      if (window.innerWidth < 1024) {
        setTimeout(() => {
          if (window.scrollY > 0) window.scrollTo(0, 0);
        }, 80);
      }
    });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        inp.blur();
      }
    });
    // Vuốt lên bất kỳ đâu trên vùng kết quả (kể cả khoảng trống dưới DS ngắn) để tự ẩn bàn phím ngay
    const shell = root.querySelector('.gsp-mobile-shell') || resBox;
    let gspTouchY = 0;
    let gspTouchValid = false;
    shell.addEventListener('touchstart', (e) => {
      gspTouchValid = false;
      if (document.activeElement !== inp) return;
      if (e.target === inp || (e.target && e.target.closest && e.target.closest('.gsp-search-pill'))) return;
      if (e.touches && e.touches.length === 1) {
        gspTouchY = e.touches[0].clientY;
        gspTouchValid = true;
      }
    }, { passive: true });
    shell.addEventListener('touchmove', (e) => {
      if (!gspTouchValid || document.activeElement !== inp) return;
      if (!e.touches || e.touches.length !== 1) return;
      const dy = gspTouchY - e.touches[0].clientY; // vuốt lên: dy > 0
      if (dy >= 10 || Math.abs(dy) >= 18) {
        gspTouchValid = false;
        inp.blur();
      }
    }, { passive: true });
    inp.addEventListener('input', renderResults);
        root.querySelector('#gs-close')?.addEventListener('click', close);
        renderResults();
        setTimeout(() => inp.focus(), 20);
      }
    });
  }

  // Tìm buổi học kế tiếp theo TKB của nhóm (trong 14 ngày tới) để mở sẵn popup Báo nghỉ sớm
  function openEarlyCancelForGroup(groupCode) {
    const grp = global.Store.getGroup(groupCode);
    if (!grp) return;
    let pickIso = isoToday(0);
    let pickSlot = grp.defaultSlot || '';
    for (let off = 0; off <= 14; off++) {
      const sc = global.Store.getScheduledGroupsForOffset(off);
      const found = (sc.items || []).find((it) => it.group.code === groupCode && !it.todaySession && !it.offRecord);
      if (found) {
        pickIso = isoToday(off);
        pickSlot = found.defaultSlot || pickSlot;
        break;
      }
    }
    openCancelSessionModal(groupCode, pickIso, pickSlot);
  }

  // ===== POPUP BÁO NGHỈ CẢ NHÓM (KHÔNG TÍNH BUỔI / KHÔNG TÍNH TIỀN + TIN NHẮN ZALO TRANG TRỌNG) =====
  function openCancelSessionModal(groupCode, presetDateIso = '', presetSlot = '') {
    const grp = global.Store.getGroup(groupCode);
    if (!grp) return;
    const initDateIso = presetDateIso || isoToday(0);
    const defSlot = presetSlot || (global.Store.getDefaultSlotForGroup(groupCode).slot) || '';

    const vnDateToWeekday = (dateVN) => {
      const parts = String(dateVN || '').split('/').map(Number);
      if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return '';
      const dt = new Date(parts[2], parts[1] - 1, parts[0]);
      if (Number.isNaN(dt.getTime())) return '';
      return ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'][dt.getDay()] || '';
    };

    const buildOffNotice = (dateVN, slotStr, reason) => {
      const thu = vnDateToWeekday(dateVN);
      const thuNgay = thu ? `${thu}, ngày ${dateVN}` : `ngày ${dateVN}`;
      return global.Store.renderMessageTemplate('cancel_group', {
        TenNhom: grp.name,
        TenNhomHoa: grp.name.toUpperCase(),
        Thu: thu,
        Ngay: dateVN,
        ThuNgay: thuNgay,
        KhungGio: slotStr || '',
        KhungGioText: slotStr ? ` (${slotStr})` : '',
        LyDo: reason || '',
        LyDoText: reason ? ` do ${reason}` : ''
      });
    };

    openModal({
      title: `Báo nghỉ cả nhóm — ${grp.name}`,
      size: 'md',
      bodyHtml: `
        <form id="off-form" class="space-y-3">
          <div id="off-saved-banner" class="hidden p-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
            <span>✓</span>
            <span id="off-saved-text">Đã ghi nhận nghỉ buổi. Bấm Copy bên dưới để gửi nhóm Zalo!</span>
          </div>
          <div class="ios-inset-list p-3.5 space-y-2.5">
            <div class="grid grid-cols-2 gap-2.5">
              <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Ngày nghỉ</label>
                <input id="off-date" type="date" value="${esc(initDateIso)}" class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-xs font-bold" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Khung giờ buổi nghỉ</label>
                <input id="off-slot" value="${esc(defSlot)}" class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-xs font-bold" />
              </div>
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-600 mb-1">Lý do nghỉ (tùy chọn)</label>
              <input id="off-reason" placeholder="VD: Nghỉ lễ, lịch thi học kỳ, thầy có việc bận..." class="w-full h-10 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-xs" />
            </div>
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-600 mb-1 pl-1">Tin nhắn thông báo gửi nhóm Zalo (tự soạn sẵn):</label>
            <textarea id="off-msg" rows="7" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-white text-xs leading-relaxed"></textarea>
          </div>
          <p class="text-[11px] text-slate-500">Buổi báo nghỉ sẽ <b>không tính vào số buổi đã dạy</b> và <b>không tính tiền học phí</b>.</p>
        </form>
      `,
      footerHtml: `
        <div class="mr-auto flex flex-wrap gap-1.5">
          <button type="button" id="off-copy" class="btn-soft !rounded-full">Copy tin</button>
          ${grp.zaloGroupUrl ? `<button type="button" id="off-copy-zalo" class="px-3.5 h-9 rounded-full bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold">Mở Zalo</button>` : ''}
        </div>
        <button type="button" id="off-cancel" class="btn-secondary !rounded-full">Đóng</button>
        <button type="button" id="off-save" class="px-4 h-9 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs">Xác nhận nghỉ</button>
      `,
      onMount: (root, close) => {
        const refreshMsg = () => {
          const dVN = isoToVN(root.querySelector('#off-date').value || isoToday(0));
          const sl = root.querySelector('#off-slot').value.trim();
          const rs = root.querySelector('#off-reason').value.trim();
          root.querySelector('#off-msg').value = buildOffNotice(dVN, sl, rs);
        };
        root.querySelector('#off-date')?.addEventListener('change', refreshMsg);
        root.querySelector('#off-slot')?.addEventListener('input', refreshMsg);
        root.querySelector('#off-reason')?.addEventListener('input', refreshMsg);
        refreshMsg();

        root.querySelector('#off-copy')?.addEventListener('click', () => {
          copyText(root.querySelector('#off-msg').value).then(() => showToast('Đã copy tin nhắn báo nghỉ! Dán gửi ngay vào nhóm Zalo.'));
        });
        root.querySelector('#off-copy-zalo')?.addEventListener('click', () => {
          copyText(root.querySelector('#off-msg').value).then(() => {
            showToast(`Đã copy tin nhắn & mở nhóm Zalo ${grp.name}!`);
            window.open(grp.zaloGroupUrl, '_blank', 'noopener');
          });
        });
        root.querySelector('#off-cancel')?.addEventListener('click', close);
        root.querySelector('#off-save')?.addEventListener('click', () => {
          const dVN = isoToVN(root.querySelector('#off-date').value || isoToday(0));
          const sl = root.querySelector('#off-slot').value.trim();
          const rs = root.querySelector('#off-reason').value.trim();
          confirmModal({
            title: `Xác nhận cho ${grp.name} nghỉ ngày ${dVN}?`,
            message: `Buổi nghỉ sẽ được ghi nhận trên Thời khóa biểu (không tính buổi và không tính học phí).${rs ? '\nLý do: ' + rs : ''}`,
            confirmText: 'Xác nhận nghỉ',
            danger: true,
            onConfirm: () => {
              global.Store.markGroupSessionOff(groupCode, dVN, sl, rs);
              // Giữ lại popup để thầy copy tin nhắn báo nghỉ gửi nhóm Zalo trước khi đóng
              const banner = root.querySelector('#off-saved-banner');
              const bannerTxt = root.querySelector('#off-saved-text');
              if (banner) banner.classList.remove('hidden');
              if (bannerTxt) bannerTxt.textContent = `Đã ghi nhận ${grp.name} nghỉ ngày ${dVN}. Bấm Copy bên dưới để gửi nhóm Zalo!`;
              const saveBtn = root.querySelector('#off-save');
              if (saveBtn) saveBtn.remove();
              const copyBtn = root.querySelector('#off-copy');
              if (copyBtn) {
                copyBtn.className = 'px-3.5 h-9 rounded-[10px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold';
              }
              ['#off-date', '#off-slot', '#off-reason'].forEach((sel) => {
                const el = root.querySelector(sel);
                if (el) el.disabled = true;
              });
              showToast(`Đã ghi nhận ${grp.name} nghỉ ngày ${dVN}. Bấm Copy để gửi tin báo nghỉ nhé!`, 'success');
            }
          });
        });
      }
    });
  }

  function openCancelledSessionDetailModal(offId) {
    const rec = (global.Store.data.cancelledSessions || []).find((c) => c.id === offId);
    if (!rec) return;
    const grp = global.Store.getGroup(rec.groupCode) || { name: `Nhóm ${rec.groupCode}` };
    const p = String(rec.dateStr || '').split('/').map(Number);
    const dt = (p.length === 3 && p[0] && p[1] && p[2]) ? new Date(p[2], p[1] - 1, p[0]) : null;
    const thu = (dt && !Number.isNaN(dt.getTime())) ? ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'][dt.getDay()] : '';
    const thuNgay = thu ? `${thu}, ngày ${rec.dateStr}` : `ngày ${rec.dateStr}`;
    const noticeText = global.Store.renderMessageTemplate('cancel_group', {
      TenNhom: grp.name,
      TenNhomHoa: grp.name.toUpperCase(),
      Thu: thu,
      Ngay: rec.dateStr,
      ThuNgay: thuNgay,
      KhungGio: rec.timeSlot || '',
      KhungGioText: rec.timeSlot ? ` (${rec.timeSlot})` : '',
      LyDo: rec.reason || '',
      LyDoText: rec.reason ? ` do ${rec.reason}` : ''
    });

    openModal({
      title: `Buổi nghỉ nhóm — ${grp.name} (${rec.dateStr})`,
      size: 'sm',
      bodyHtml: `
        <div class="space-y-3 text-xs">
          <div class="p-3 rounded-xl bg-rose-50 border border-rose-200 space-y-1">
            <div class="font-bold text-rose-800">Trạng thái: Đã báo nghỉ cả nhóm (không tính tiền)</div>
            <div class="text-slate-600">Ngày: <b>${esc(rec.dateStr)}</b>${rec.timeSlot ? ` · Khung giờ: <b>${esc(rec.timeSlot)}</b>` : ''}</div>
            ${rec.reason ? `<div class="text-slate-700">Lý do: <b>${esc(rec.reason)}</b></div>` : ''}
          </div>
          <p class="text-[11px] text-slate-500">Nếu bạn đổi kế hoạch muốn mở dạy lại buổi này, bấm <b>Hủy nghỉ & Mở dạy</b>.</p>
        </div>
      `,
      footerHtml: `
        <div class="mr-auto flex flex-wrap gap-1.5">
          <button type="button" id="offd-copy" class="btn-soft">Copy tin báo nghỉ</button>
          ${grp.zaloGroupUrl ? `<button type="button" id="offd-copy-zalo" class="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold">Mở nhóm Zalo</button>` : ''}
        </div>
        <button type="button" id="offd-undo" class="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">Hủy nghỉ & Mở dạy</button>
        <button type="button" id="offd-close" class="btn-secondary">Đóng</button>
      `,
      onMount: (root, close) => {
        root.querySelector('#offd-close')?.addEventListener('click', close);
        root.querySelector('#offd-copy')?.addEventListener('click', () => {
          copyText(noticeText).then(() => showToast('Đã copy tin nhắn báo nghỉ!'));
        });
        root.querySelector('#offd-copy-zalo')?.addEventListener('click', () => {
          copyText(noticeText).then(() => {
            showToast(`Đã copy tin nhắn & mở nhóm Zalo ${grp.name}!`);
            window.open(grp.zaloGroupUrl, '_blank', 'noopener');
          });
        });
        root.querySelector('#offd-undo')?.addEventListener('click', () => {
          confirmModal({
            title: 'Hủy trạng thái nghỉ nhóm?',
            message: `Xóa trạng thái nghỉ ngày ${rec.dateStr} của ${grp.name} để mở dạy & điểm danh lại.`,
            confirmText: 'Hủy nghỉ',
            onConfirm: () => {
              global.Store.unmarkGroupSessionOff(rec.id);
              close();
              showToast(`Đã hủy nghỉ ngày ${rec.dateStr} cho ${grp.name}!`);
            }
          });
        });
      }
    });
  }

  // ===== POPUP ĐỒNG BỘ CLOUD SUPABASE (MÁY TÍNH <-> IPHONE <-> TRỢ GIẢNG) =====
  function openCloudSyncModal() {
    const cs = global.CloudSync;
    if (!cs) return;
    const cfg = cs.getConfig() || { url: '', anonKey: '', workspaceId: 'toan-viet-2026' };
    const st = cs.state;
    const isHttps = location.protocol === 'https:';
    const defaultWebBase = isHttps ? (location.origin + location.pathname) : (localStorage.getItem('ql_public_web_url_v1') || '');

    const statusBadge = st.status === 'synced'
      ? `<span class="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">● Đã đồng bộ Cloud${st.lastSyncAt ? ' (' + esc(st.lastSyncAt) + ')' : ''}</span>`
      : st.status === 'syncing' || st.status === 'connecting'
        ? `<span class="px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 text-xs font-bold">↻ Đang đồng bộ...</span>`
        : st.status === 'offline'
          ? `<span class="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">○ Ngoại tuyến (đang lưu trên máy)</span>`
          : st.status === 'error'
            ? `<span class="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 text-xs font-bold">! Lỗi kết nối</span>`
            : `<span class="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-bold">Chưa bật đồng bộ Cloud</span>`;

    openModal({
      title: 'Đồng bộ Cloud — Máy tính ↔ Điện thoại iPhone (Supabase)',
      size: 'lg',
      bodyHtml: `
        <div class="space-y-4">
          <div class="ios-inset-list p-3 flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-2">
              ${statusBadge}
              ${st.lastError ? `<span class="text-xs text-rose-600 font-semibold">${esc(st.lastError)}</span>` : ''}
            </div>
            <button type="button" id="cs-copy-sql" class="px-3 py-1.5 rounded-full bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-bold">Copy SQL Supabase</button>
          </div>

          <form id="cs-form" class="ios-inset-list p-3.5 space-y-3">
            <div class="text-xs font-bold text-slate-800 uppercase tracking-wide">1. Thông tin kết nối Supabase</div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div class="sm:col-span-2">
                <label class="block text-xs font-bold text-slate-600 mb-1">Supabase Project URL *</label>
                <input name="url" required value="${esc(cfg.url)}" placeholder="https://xxxxxxxxxxxx.supabase.co" class="w-full h-9 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-xs font-mono" />
              </div>
              <div class="sm:col-span-2">
                <label class="block text-xs font-bold text-slate-600 mb-1">Supabase Publishable / Anon Key *</label>
                <input name="anonKey" required value="${esc(cfg.anonKey)}" placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..." class="w-full h-9 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-xs font-mono" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Mã lớp bí mật (Workspace ID) *</label>
                <input name="workspaceId" required value="${esc(cfg.workspaceId)}" placeholder="VD: toan-viet-2026" class="w-full h-9 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-xs font-bold font-mono" />
              </div>
              <div class="flex items-end gap-2">
                <button type="submit" class="flex-1 h-9 rounded-full theme-accent-btn text-xs font-bold inline-flex items-center justify-center whitespace-nowrap">Lưu &amp; Kết nối</button>
                ${st.configured ? `<button type="button" id="cs-disconnect" class="h-9 px-3.5 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200/80 text-rose-700 text-xs font-bold shrink-0 whitespace-nowrap">Ngắt</button>` : ''}
              </div>
            </div>
          </form>

          ${st.configured ? `
            <div style="--card-tint: #059669;" class="glass-tint-card p-3.5 space-y-2.5">
              <div class="text-xs font-bold text-emerald-900 uppercase tracking-wide">2. Thao tác đồng bộ thủ công</div>
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button type="button" id="cs-sync-now" class="col-span-2 sm:col-span-1 h-9 px-3 rounded-full theme-accent-btn text-xs font-bold inline-flex items-center justify-center w-full whitespace-nowrap">↻ Đồng bộ ngay</button>
                <button type="button" id="cs-push" class="h-9 px-2.5 rounded-full bg-white border border-emerald-200 text-emerald-800 hover:bg-emerald-50 text-xs font-bold inline-flex items-center justify-center w-full whitespace-nowrap">↑ Đẩy lên Cloud</button>
                <button type="button" id="cs-pull" class="h-9 px-2.5 rounded-full bg-white border border-amber-200 text-amber-800 hover:bg-amber-50 text-xs font-bold inline-flex items-center justify-center w-full whitespace-nowrap">↓ Kéo về máy</button>
              </div>
            </div>

            <div class="ios-inset-list p-3.5 space-y-3">
              <div class="text-xs font-bold text-slate-900 uppercase tracking-wide">3. Kết nối nhanh trên iPhone (quét QR)</div>
              <div class="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                <div class="sm:col-span-8 space-y-2">
                  <div>
                    <label class="block text-[11px] font-bold text-slate-700 mb-1">Link web HTTPS của bạn</label>
                    <input id="cs-web-url" value="${esc(defaultWebBase)}" placeholder="https://lop-hoc-them.pages.dev" class="w-full h-9 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-xs font-mono" />
                  </div>
                  <div class="flex flex-wrap gap-2">
                    <button type="button" id="cs-copy-pair" class="w-full sm:w-auto h-9 px-4 rounded-full theme-accent-btn text-xs font-bold inline-flex items-center justify-center whitespace-nowrap">Copy link mở trên iPhone</button>
                  </div>
                  <p class="text-[11px] text-slate-600 leading-relaxed">
                    Dùng <b>Camera iPhone</b> quét mã QR bên cạnh (hoặc gửi link qua Zalo rồi mở bằng <b>Safari trước</b>) → App sẽ <b>tự động kết nối Cloud &amp; tải đủ dữ liệu</b>. Sau đó mới bấm <b>Chia sẻ → Thêm vào MH chính</b>.
                  </p>
                </div>
                <div class="sm:col-span-4 flex flex-col items-center justify-center p-2.5 rounded-2xl bg-slate-50 border border-slate-200 min-h-[170px]">
                  <img id="cs-qr-img" src="" alt="QR kết nối iPhone" class="hidden w-36 h-36 object-contain" />
                  <div id="cs-qr-empty" class="text-[11px] text-center text-slate-400 px-2">Nhập link web HTTPS ở bên trái để hiện mã QR quét bằng iPhone.</div>
                </div>
              </div>
            </div>
          ` : `
            <div style="--card-tint: #d97706;" class="glass-tint-card p-3 text-xs text-amber-950 leading-relaxed">
              <b>Cách cài nhanh trong 3 phút:</b> Tạo 1 project miễn phí tại <b>supabase.com</b> → vào <b>SQL Editor</b> dán đoạn SQL ở nút phía trên rồi bấm <b>Run</b> → vào <b>Project Settings → API</b> lấy <b>Project URL</b> và <b>Anon Key</b> dán vào form trên rồi bấm <b>Lưu &amp; Kết nối</b>.
            </div>
          `}
        </div>
      `,
      footerHtml: `<button type="button" id="cs-close" class="btn-secondary">Đóng</button>`,
      onMount: (root, close) => {
        root.querySelector('#cs-close')?.addEventListener('click', close);
        root.querySelector('#cs-copy-sql')?.addEventListener('click', () => {
          copyText(cs.SETUP_SQL).then(() => showToast('Đã copy đoạn SQL! Dán vào Supabase → SQL Editor → Run.'));
        });

        root.querySelector('#cs-form')?.addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const nextCfg = {
            url: String(fd.get('url') || '').trim(),
            anonKey: String(fd.get('anonKey') || '').trim(),
            workspaceId: String(fd.get('workspaceId') || '').trim()
          };
          if (!nextCfg.url || !nextCfg.anonKey || !nextCfg.workspaceId) {
            return showToast('Vui lòng nhập đủ URL, Anon Key và Mã lớp bí mật.', 'error');
          }
          confirmModal({
            title: 'Kết nối đồng bộ Cloud Supabase?',
            message: `Mã lớp: ${nextCfg.workspaceId}\nDữ liệu sẽ tự động đồng bộ 2 chiều giữa các thiết bị dùng chung mã lớp này.`,
            confirmText: 'Kết nối ngay',
            onConfirm: async () => {
              const ok = await cs.connect(nextCfg, { silent: false });
              if (ok) showToast('Kết nối Cloud Supabase thành công!');
              openCloudSyncModal();
            }
          });
        });

        root.querySelector('#cs-disconnect')?.addEventListener('click', () => {
          confirmModal({
            title: 'Ngắt kết nối đồng bộ Cloud?',
            message: 'Dữ liệu hiện có trên máy vẫn được giữ nguyên, chỉ tạm dừng đồng bộ lên Cloud.',
            confirmText: 'Ngắt kết nối',
            danger: true,
            onConfirm: () => {
              cs.disconnect();
              showToast('Đã ngắt kết nối Cloud.', 'info');
              openCloudSyncModal();
            }
          });
        });

        root.querySelector('#cs-sync-now')?.addEventListener('click', async () => {
          const ok = await cs.syncNow({ silent: false });
          if (ok) openCloudSyncModal();
        });

        root.querySelector('#cs-push')?.addEventListener('click', () => {
          confirmModal({
            title: 'Đẩy toàn bộ dữ liệu máy này lên Cloud?',
            message: 'Dữ liệu trên Cloud sẽ được cập nhật bằng dữ liệu hiện tại của máy này.',
            confirmText: 'Đẩy lên Cloud',
            onConfirm: async () => {
              await cs.pushNow({ toast: true });
              openCloudSyncModal();
            }
          });
        });

        root.querySelector('#cs-pull')?.addEventListener('click', () => {
          confirmModal({
            title: 'Kéo dữ liệu từ Cloud về máy này?',
            message: 'Dữ liệu trên máy này sẽ được thay bằng bản đang lưu trên Cloud.',
            confirmText: 'Kéo từ Cloud',
            danger: true,
            onConfirm: async () => {
              await cs.pullForce();
              openCloudSyncModal();
            }
          });
        });

        const webUrlInp = root.querySelector('#cs-web-url');
        const qrImg = root.querySelector('#cs-qr-img');
        const qrEmpty = root.querySelector('#cs-qr-empty');
        const refreshQr = () => {
          if (!webUrlInp || !qrImg || !qrEmpty) return;
          const base = webUrlInp.value.trim();
          if (base.startsWith('http://') || base.startsWith('https://')) {
            try { localStorage.setItem('ql_public_web_url_v1', base); } catch {}
            const pairUrl = cs.buildPairingUrl(base);
            qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${encodeURIComponent(pairUrl)}`;
            qrImg.classList.remove('hidden');
            qrEmpty.classList.add('hidden');
          } else {
            qrImg.classList.add('hidden');
            qrEmpty.classList.remove('hidden');
          }
        };
        webUrlInp?.addEventListener('input', refreshQr);
        refreshQr();

        root.querySelector('#cs-copy-pair')?.addEventListener('click', () => {
          const base = (webUrlInp?.value || '').trim();
          if (!base.startsWith('http://') && !base.startsWith('https://')) {
            return showToast('Hãy nhập link web HTTPS trước khi copy link cho iPhone.', 'warning');
          }
          const pairUrl = cs.buildPairingUrl(base);
          copyText(pairUrl).then(() => showToast('Đã copy link kết nối nhanh cho iPhone!'));
        });
      }
    });
  }

  // ===== POPUP DANH SÁCH TẤT CẢ HS CÒN THIẾU HỌC PHÍ (TOÀN BỘ 7 NHÓM) =====
  function openAllDebtModal() {
    const groups = global.Store.data.groups || [];
    const allPeriods = global.Store.data.periods || [];
    const canRevenue = global.Store.canViewRevenue();
    let filterGroup = 'all';
    let mode = 'periods'; // 'periods' | 'sessions'
    // Mặc định "Tất cả đợt" đang bật để khớp 100% với số lượng & tổng thiếu trên KPI Trang chủ
    let filterPeriod = 'all';
    let q = '';

    openModal({
      title: 'Danh sách HS còn thiếu học phí — Theo đợt / Theo buổi',
      size: 'lg',
      bodyHtml: `
        <div class="space-y-3">
          <div class="sticky -top-4 sm:-top-5 z-10 bg-white/90 backdrop-blur-md -mx-4 sm:-mx-5 px-4 sm:px-5 pt-2.5 pb-2.5 border-b border-slate-200/80 space-y-2">
            <div class="grid grid-cols-4 sm:grid-cols-8 gap-1.5" id="ad-grp-pills">
              <button type="button" data-ad-grp="all" class="h-7 px-2 rounded-full text-[11px] font-bold theme-accent-btn w-full truncate transition">Tất cả</button>
              ${groups.map((g) => `<button type="button" data-ad-grp="${esc(g.code)}" class="h-7 px-2 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 w-full truncate transition">${esc(g.code)}</button>`).join('')}
            </div>
            <div class="grid grid-cols-2 rounded-full p-1 bg-teal-900/10 text-[11.5px] gap-1">
              <button type="button" data-ad-mode="periods" class="h-7 px-2.5 rounded-full font-bold theme-accent-btn shadow-xs w-full truncate transition">Thiếu theo từng đợt</button>
              <button type="button" data-ad-mode="sessions" class="h-7 px-2.5 rounded-full font-bold text-teal-950/75 w-full truncate transition">Thiếu theo buổi</button>
            </div>
            <div id="ad-period-bar" class="flex flex-wrap items-center gap-1.5">
              <span class="text-[11px] font-bold text-slate-500">Đợt:</span>
              <button type="button" data-ad-period="all" class="px-2.5 py-1 rounded-full text-[11px] font-bold transition">Tất cả</button>
              ${allPeriods.map((p) => `<button type="button" data-ad-period="${esc(p.id)}" class="px-2.5 py-1 rounded-full text-[11px] font-bold transition">${esc(p.name)}</button>`).join('')}
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <input id="ad-search" placeholder="Tìm theo tên, mã HS..." class="flex-1 min-w-[180px] h-9 px-3.5 rounded-full border border-slate-200 bg-slate-50/80 focus:bg-white text-xs outline-none" />
            <div id="ad-summary" class="text-xs font-bold text-rose-700 tabular-nums"></div>
          </div>
          <div id="ad-list"></div>
        </div>
      `,
      footerHtml: `
        <button type="button" id="ad-export-qr" class="px-3 py-2 rounded-full border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold whitespace-nowrap">Phiếu QR</button>
        <button type="button" id="ad-copy-list" class="px-3 py-2 rounded-full border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold whitespace-nowrap">Copy DS</button>
        <button type="button" id="ad-export-xlsx" class="mr-auto px-3.5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold whitespace-nowrap">Xuất Excel</button>
        <button type="button" id="ad-close" class="btn-secondary !rounded-full whitespace-nowrap">Đóng</button>
      `,
      onMount: (root, close) => {
        let currentRows = [];
        let currentScopeTag = '';
        const renderList = () => {
          root.querySelectorAll('[data-ad-grp]').forEach((b) => {
            const on = b.dataset.adGrp === filterGroup;
            b.className = on
              ? 'h-7 px-2 rounded-full text-[11px] font-bold theme-accent-btn w-full truncate transition'
              : 'h-7 px-2 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 w-full truncate transition';
          });
          root.querySelectorAll('[data-ad-mode]').forEach((b) => {
            const on = b.dataset.adMode === mode;
            b.className = on
              ? 'h-7 px-2.5 rounded-full font-bold theme-accent-btn shadow-xs w-full truncate transition'
              : 'h-7 px-2.5 rounded-full font-bold text-teal-950/75 hover:text-teal-950 w-full truncate transition';
          });
          const pBar = root.querySelector('#ad-period-bar');
          if (pBar) pBar.classList.toggle('hidden', mode !== 'periods');
          root.querySelectorAll('[data-ad-period]').forEach((b) => {
            const on = b.dataset.adPeriod === filterPeriod;
            b.className = on
              ? 'px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-600 text-white shadow-xs transition'
              : 'px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition';
          });

          const qLow = q.trim().toLowerCase();
          const rows = (global.Store.data.students || [])
            .filter((s) => s.status === 'active')
            .filter((s) => filterGroup === 'all' || s.groupCode === filterGroup)
            .filter((s) => !qLow || s.fullName.toLowerCase().includes(qLow) || String(s.studentCode || '').toLowerCase().includes(qLow))
            .map((s) => {
              const sum = global.Store.getStudentTuitionSummary(s);
              let rem = 0;
              let periodLabel = '';
              let shownAttended = sum.attendedSessions;
              let shownPaid = sum.paidTotal;
              let shownCredit = 0;
              let unpaidPeriods = [];
              if (mode === 'periods') {
                const pBreak = global.Store.getStudentPeriodBreakdown(s);
                if (filterPeriod === 'all') {
                  rem = Math.max(0, Number(sum.remainingByPeriods) || 0);
                  unpaidPeriods = pBreak.filter((x) => x.billingOpen !== false && !x.missedWholePeriod && !x.exempt && x.remainingInPeriod > 0);
                  periodLabel = unpaidPeriods.map((x) => x.name).join(' + ');
                } else {
                  const pb = pBreak.find((x) => x.id === filterPeriod);
                  if (pb && !pb.missedWholePeriod && !pb.exempt && pb.remainingInPeriod > 0) {
                    rem = pb.remainingInPeriod;
                    unpaidPeriods = [pb];
                    periodLabel = pb.name;
                    const pSess = (global.Store.getStudentPeriodSessionSummary(s) || []).find((x) => x.id === filterPeriod);
                    shownAttended = pSess ? pSess.attended : 0;
                    shownPaid = Number(pb.paidInPeriod) || 0;
                    shownCredit = Number(pb.creditFromPrior) || 0;
                  }
                }
              } else {
                rem = Math.max(0, Number(sum.remaining) || 0);
              }
              return { s, sum, rem, periodLabel, unpaidPeriods, shownAttended, shownPaid, shownCredit };
            })
            .filter((x) => x.rem > 0)
            .sort((a, b) => (b.rem - a.rem) || a.s.fullName.localeCompare(b.s.fullName, 'vi'));

          const totDebt = rows.reduce((acc, x) => acc + x.rem, 0);
          const selPeriodObj = allPeriods.find((p) => p.id === filterPeriod);
          const scopeTag = mode === 'periods' ? (filterPeriod === 'all' ? 'Tất cả đợt' : (selPeriodObj ? selPeriodObj.name : '')) : 'Theo buổi';
          currentRows = rows;
          currentScopeTag = scopeTag;
          ['#ad-export-qr', '#ad-copy-list', '#ad-export-xlsx'].forEach((sel) => {
            const btn = root.querySelector(sel);
            if (btn) {
              btn.disabled = rows.length === 0;
              btn.classList.toggle('opacity-50', rows.length === 0);
            }
          });
          root.querySelector('#ad-summary').textContent = canRevenue
            ? `${rows.length} HS (${scopeTag}) · Tổng thiếu: ${global.Store.formatMoney(totDebt)}`
            : `${rows.length} HS còn thiếu (${scopeTag})`;

          const listEl = root.querySelector('#ad-list');
          if (rows.length === 0) {
            listEl.innerHTML = `<div class="p-8 text-center text-xs font-bold text-emerald-700 bg-emerald-50/50 rounded-xl border border-emerald-200">Không có học sinh nào còn thiếu học phí ở bộ lọc này!</div>`;
            return;
          }
          const avPal = ['#0d9488', '#0284c7', '#6366f1', '#ec4899', '#d97706', '#059669', '#8b5cf6'];
          const getInit = (full) => {
            const parts = String(full || '').trim().split(/\s+/).filter(Boolean);
            if (parts.length === 0) return '?';
            if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
            return (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase();
          };
          listEl.innerHTML = `<div class="ios-inset-list">` + rows.map(({ s, sum, rem, periodLabel, shownAttended, shownPaid, shownCredit }, idx) => {
            const gPeriods = global.Store.getGroupPeriods(s.groupCode);
            const defaultPid = pickDefaultCollectPeriodId(s);
            const targetP = (mode === 'periods' && filterPeriod !== 'all')
              ? (gPeriods.find((p) => p.id === filterPeriod) || allPeriods.find((p) => p.id === filterPeriod))
              : (gPeriods.find((p) => p.id === defaultPid) || allPeriods.find((p) => p.id === defaultPid) || gPeriods[0] || allPeriods[0]);
            const targetPb = targetP ? (global.Store.getStudentPeriodBreakdown(s) || []).find((x) => x.id === targetP.id) : null;
            const targetPayAmt = targetPb ? (Number(targetPb.paidInPeriod) || 0) : (targetP ? (Number(global.Store.getStudentPayment(s, targetP.id).amount) || 0) : 0);
            const targetCreditAmt = targetPb ? (Number(targetPb.creditFromPrior) || 0) : 0;
            const canSettlePeriod = global.Store.isAdmin() && mode === 'periods' && targetP && targetPayAmt > 0;
            return `
              <div class="ios-debt-row space-y-2 text-xs">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <span class="gsp-avatar !w-9 !h-9 !text-xs" style="--av-c:${avPal[idx % avPal.length]}">${esc(getInit(s.fullName))}</span>
                    <div class="min-w-0">
                      <button type="button" data-ad-view="${esc(s.id)}" class="font-bold text-[15px] leading-snug text-slate-900 hover:underline text-left truncate block max-w-full">${esc(s.fullName)}</button>
                      <div class="text-[11px] text-slate-500 truncate mt-0.5 tabular-nums">
                        <span class="font-bold text-teal-700">${esc(s.groupCode)}</span>${periodLabel ? ` · <b class="text-indigo-700">${esc(periodLabel)}</b>` : ''} · ${shownAttended}b
                      </div>
                    </div>
                  </div>
                  <span class="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 text-xs font-bold shrink-0 tabular-nums whitespace-nowrap">Thiếu ${global.Store.formatMoney(rem)}</span>
                </div>
                <div class="flex flex-wrap items-center justify-between gap-2 pl-11">
                  <div class="text-[11px] text-slate-500 min-w-0 tabular-nums">
                    Đã nộp <b class="text-emerald-700">${global.Store.formatMoney(shownPaid)}</b>${shownCredit > 0 ? ` <span class="text-teal-700 font-semibold">(+${global.Store.formatMoney(shownCredit)})</span>` : ''}
                  </div>
                  <div class="flex items-center gap-1.5 shrink-0">
                    ${canSettlePeriod ? `<button type="button" data-ad-settle="${esc(s.id)}" data-ad-pid="${esc(targetP.id)}" data-ad-paid="${targetPayAmt}" data-ad-credit="${targetCreditAmt}" class="h-7 px-2.5 rounded-full bg-violet-600 hover:bg-violet-700 text-white font-bold text-[11px] whitespace-nowrap" title="Chốt đủ đợt bằng đúng số tiền đã nộp">✓ Chốt đủ</button>` : ''}
                    ${targetP ? `<button type="button" data-ad-pay="${esc(s.id)}" data-ad-pid="${esc(targetP.id)}" class="h-7 px-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] whitespace-nowrap">Thu tiền</button>` : ''}
                    <button type="button" data-ad-qr="${esc(s.id)}" data-ad-pid="${esc(targetP ? targetP.id : '')}" class="h-7 px-2.5 rounded-full bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 font-bold text-[11px] whitespace-nowrap">QR</button>
                  </div>
                </div>
              </div>
            `;
          }).join('') + `</div>`;

          listEl.querySelectorAll('[data-ad-view]').forEach((b) => b.addEventListener('click', () => openStudentDetailModal(b.dataset.adView)));
          listEl.querySelectorAll('[data-ad-settle]').forEach((b) => b.addEventListener('click', () => {
            const sid = b.dataset.adSettle;
            const pid = b.dataset.adPid;
            const paidAmt = Number(b.dataset.adPaid) || 0;
            const creditAmt = Number(b.dataset.adCredit) || 0;
            const settleAmt = paidAmt + creditAmt;
            const st = (global.Store.data.students || []).find((x) => x.id === sid);
            const pObj = allPeriods.find((x) => x.id === pid);
            if (!st || !pObj) return;
            const pName = global.Store.getGroupPeriodName(st.groupCode, pObj);
            const detailAmt = creditAmt > 0
              ? `${global.Store.formatMoney(settleAmt)} (gồm ${global.Store.formatMoney(paidAmt)} đã nộp + ${global.Store.formatMoney(creditAmt)} bù thừa đợt trước)`
              : global.Store.formatMoney(settleAmt);
            confirmModal({
              title: `Chốt đủ ${pName} — ${st.fullName}?`,
              message: `Đặt mức cần thu ${pName} đúng bằng ${detailAmt}.\n→ Học sinh sẽ chuyển sang "Đã nộp đủ" và doanh thu giữ nguyên (không cộng thêm).`,
              confirmText: '✓ Chốt đủ đợt',
              onConfirm: () => {
                const nextCpf = { ...((st.customPeriodFees && typeof st.customPeriodFees === 'object') ? st.customPeriodFees : {}), [pid]: settleAmt };
                global.Store.updateStudent(st.id, { customPeriodFees: nextCpf });
                showToast(`Đã chốt đủ ${pName} cho ${st.fullName} (${global.Store.formatMoney(settleAmt)})!`);
                renderList();
              }
            });
          }));
          listEl.querySelectorAll('[data-ad-pay]').forEach((b) => b.addEventListener('click', () => openQuickMoneyModal(b.dataset.adPay, b.dataset.adPid)));
          listEl.querySelectorAll('[data-ad-qr]').forEach((b) => b.addEventListener('click', () => openVietQrModal(b.dataset.adQr, b.dataset.adPid ? { periodId: b.dataset.adPid } : {})));
        };

        root.querySelectorAll('[data-ad-grp]').forEach((b) => b.addEventListener('click', () => { filterGroup = b.dataset.adGrp; renderList(); }));
        root.querySelectorAll('[data-ad-mode]').forEach((b) => b.addEventListener('click', () => { mode = b.dataset.adMode; renderList(); }));
        root.querySelectorAll('[data-ad-period]').forEach((b) => b.addEventListener('click', () => { filterPeriod = b.dataset.adPeriod; renderList(); }));
        root.querySelector('#ad-search')?.addEventListener('input', (e) => { q = e.target.value; renderList(); });
        root.querySelector('#ad-copy-list')?.addEventListener('click', () => {
          if (!currentRows.length) return;
          const grpTitle = filterGroup === 'all' ? 'Tất cả các nhóm' : `Nhóm ${filterGroup}`;
          const tot = currentRows.reduce((a, x) => a + x.rem, 0);
          const lines = [`DANH SÁCH HS CÒN THIẾU HỌC PHÍ — ${grpTitle} (${currentScopeTag})`];
          if (filterGroup === 'all') {
            const byGrp = new Map();
            currentRows.forEach((r) => {
              if (!byGrp.has(r.s.groupCode)) byGrp.set(r.s.groupCode, []);
              byGrp.get(r.s.groupCode).push(r);
            });
            byGrp.forEach((list, gCode) => {
              const gSum = list.reduce((a, x) => a + x.rem, 0);
              lines.push(`\n[Nhóm ${gCode} — ${list.length} HS${canRevenue ? ` · ${global.Store.formatMoney(gSum)}` : ''}]`);
              list.forEach((r, idx) => {
                lines.push(`${idx + 1}. ${r.s.fullName}${r.periodLabel ? ` (${r.periodLabel})` : ''}: thiếu ${global.Store.formatMoney(r.rem)}`);
              });
            });
          } else {
            currentRows.forEach((r, idx) => {
              lines.push(`${idx + 1}. ${r.s.fullName}${r.periodLabel ? ` (${r.periodLabel})` : ''}: thiếu ${global.Store.formatMoney(r.rem)}`);
            });
          }
          if (canRevenue) lines.push(`\nTổng cộng (${currentRows.length} HS): ${global.Store.formatMoney(tot)}`);
          copyText(lines.join('\n')).then(() => showToast(`Đã copy danh sách ${currentRows.length} HS còn thiếu học phí!`));
        });

        root.querySelector('#ad-export-qr')?.addEventListener('click', () => {
          if (!currentRows.length) return;
          const banks = (global.Store.data.bankAccounts || []).filter((b) => b.accountNo);
          if (!banks.length) return showToast('Chưa cài đặt tài khoản ngân hàng (vào Cài đặt để thêm).', 'error');
          const qrItems = currentRows.map((r) => ({
            st: r.s,
            sum: r.sum,
            unpaidPeriods: r.unpaidPeriods || [],
            amt: r.rem
          }));
          const labelGrp = filterGroup === 'all' ? 'Tong hop' : filterGroup;
          openBatchQrExportModal(labelGrp, qrItems, mode, () => openAllDebtModal());
        });

        root.querySelector('#ad-export-xlsx')?.addEventListener('click', async () => {
          if (!currentRows.length) return;
          const todayStr = isoToday(0); // YYYY-MM-DD
          const [yyyy, mm, dd] = todayStr.split('-');
          const dateVN = `${dd}-${mm}-${yyyy}`;
          const grpPart = filterGroup === 'all' ? 'Tat ca nhom' : `Nhom ${filterGroup}`;
          const perPart = removeDiacritics(currentScopeTag || 'Theo dot').replace(/[^a-zA-Z0-9\s-]/g, '').replace(/\s+/g, ' ').trim();
          const filename = `Danh sach HS thieu hoc phi - ${grpPart} - ${perPart} - ${dateVN}.xlsx`;
          const totPaid = currentRows.reduce((a, x) => a + (Number(x.shownPaid) || 0), 0);
          const totRem = currentRows.reduce((a, x) => a + (Number(x.rem) || 0), 0);

          if (global.ExcelJS) {
            try {
              const wb = new global.ExcelJS.Workbook();
              wb.creator = getBrandName();
              const ws = wb.addWorksheet('DS thieu hoc phi', { views: [{ state: 'frozen', ySplit: 3 }] });
              const cols = [
                { header: 'STT', key: 'stt', width: 6 },
                { header: 'Mã HS', key: 'code', width: 10 },
                { header: 'Họ và tên', key: 'name', width: 24 },
                { header: 'Nhóm', key: 'group', width: 9 },
                { header: 'Lớp', key: 'cls', width: 9 },
                { header: 'Đợt còn thiếu', key: 'period', width: 18 },
                { header: 'Đã học (b)', key: 'attended', width: 11 },
                { header: 'Đã nộp (VNĐ)', key: 'paid', width: 15 },
                { header: 'Còn thiếu (VNĐ)', key: 'rem', width: 16 },
                { header: 'SĐT Phụ huynh / HS', key: 'phone', width: 17 },
                { header: 'Ngày vào học', key: 'start', width: 13 }
              ];
              ws.columns = cols.map((c) => ({ key: c.key, width: c.width }));

              ws.mergeCells(1, 1, 1, cols.length);
              const tCell = ws.getCell(1, 1);
              tCell.value = `DANH SÁCH HỌC SINH CÒN THIẾU HỌC PHÍ — ${filterGroup === 'all' ? 'TẤT CẢ NHÓM' : 'NHÓM ' + filterGroup} (${currentScopeTag.toUpperCase()})`;
              tCell.font = { name: 'Arial', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
              tCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E5B70' } };
              tCell.alignment = { vertical: 'middle', horizontal: 'center' };
              ws.getRow(1).height = 28;

              ws.mergeCells(2, 1, 2, cols.length);
              const sCell = ws.getCell(2, 1);
              sCell.value = `Ngày xuất: ${dd}/${mm}/${yyyy}   ·   Số lượng: ${currentRows.length} HS   ·   Tổng còn thiếu: ${global.Store.formatMoney(totRem)}`;
              sCell.font = { name: 'Arial', size: 10, italic: true, bold: true, color: { argb: 'FF9F1239' } };
              sCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF1F2' } };
              sCell.alignment = { vertical: 'middle', horizontal: 'center' };
              ws.getRow(2).height = 20;

              const hRow = ws.getRow(3);
              cols.forEach((c, idx) => {
                const cell = hRow.getCell(idx + 1);
                cell.value = c.header;
                cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF0F172A' } };
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2F2EE' } };
                cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
                cell.border = { top: { style: 'thin', color: { argb: 'FF94A3B8' } }, bottom: { style: 'thin', color: { argb: 'FF94A3B8' } }, left: { style: 'thin', color: { argb: 'FFCBD5E1' } }, right: { style: 'thin', color: { argb: 'FFCBD5E1' } } };
              });
              hRow.height = 24;

              currentRows.forEach((r, i) => {
                const s = r.s;
                const phone = s.motherPhone || s.fatherPhone || s.studentPhone || s.phone1 || '';
                const row = ws.addRow({
                  stt: i + 1,
                  code: s.studentCode || '',
                  name: s.fullName,
                  group: s.groupCode || '',
                  cls: s.schoolClass || '',
                  period: r.periodLabel || (mode === 'sessions' ? 'Theo buổi' : ''),
                  attended: r.shownAttended,
                  paid: Number(r.shownPaid) || 0,
                  rem: Number(r.rem) || 0,
                  phone,
                  start: s.startDate || ''
                });
                row.height = 20;
                row.eachCell({ includeEmpty: true }, (cell, colNum) => {
                  cell.font = { name: 'Arial', size: 10, bold: colNum === 3 || colNum === 9, color: { argb: colNum === 9 ? 'FFBE123C' : (colNum === 8 ? 'FF047857' : 'FF0F172A') } };
                  cell.border = { top: { style: 'thin', color: { argb: 'FFE2E8F0' } }, bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } }, left: { style: 'thin', color: { argb: 'FFE2E8F0' } }, right: { style: 'thin', color: { argb: 'FFE2E8F0' } } };
                  if ([1, 2, 4, 5, 7, 11].includes(colNum)) cell.alignment = { vertical: 'middle', horizontal: 'center' };
                  else if ([8, 9].includes(colNum)) { cell.alignment = { vertical: 'middle', horizontal: 'right' }; cell.numFmt = '#,##0'; }
                  else cell.alignment = { vertical: 'middle', horizontal: 'left' };
                });
              });

              const totRow = ws.addRow({
                stt: '',
                code: '',
                name: `TỔNG CỘNG (${currentRows.length} HỌC SINH)`,
                group: '',
                cls: '',
                period: '',
                attended: '',
                paid: totPaid,
                rem: totRem,
                phone: '',
                start: ''
              });
              totRow.height = 24;
              totRow.eachCell({ includeEmpty: true }, (cell, colNum) => {
                cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: colNum === 9 ? 'FF9F1239' : 'FF0F172A' } };
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF2F2' } };
                cell.border = { top: { style: 'medium', color: { argb: 'FF94A3B8' } }, bottom: { style: 'medium', color: { argb: 'FF94A3B8' } }, left: { style: 'thin', color: { argb: 'FFCBD5E1' } }, right: { style: 'thin', color: { argb: 'FFCBD5E1' } } };
                if ([8, 9].includes(colNum)) { cell.alignment = { vertical: 'middle', horizontal: 'right' }; cell.numFmt = '#,##0'; }
                else cell.alignment = { vertical: 'middle', horizontal: 'left' };
              });

              const buf = await wb.xlsx.writeBuffer();
              const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = filename;
              document.body.appendChild(a);
              a.click();
              a.remove();
              setTimeout(() => URL.revokeObjectURL(url), 4000);
              showToast(`Đã xuất file Excel (${currentRows.length} HS còn thiếu học phí)!`);
              return;
            } catch (err) {
              console.warn('ExcelJS fallback:', err);
            }
          }

          if (global.XLSX) {
            const plainRows = currentRows.map((r, i) => ({
              'STT': i + 1,
              'Mã HS': r.s.studentCode || '',
              'Họ và tên': r.s.fullName,
              'Nhóm': r.s.groupCode || '',
              'Lớp': r.s.schoolClass || '',
              'Đợt còn thiếu': r.periodLabel || (mode === 'sessions' ? 'Theo buổi' : ''),
              'Đã học (b)': r.shownAttended,
              'Đã nộp': Number(r.shownPaid) || 0,
              'Còn thiếu': Number(r.rem) || 0,
              'SĐT Phụ huynh': r.s.motherPhone || r.s.fatherPhone || r.s.studentPhone || r.s.phone1 || '',
              'Ngày vào học': r.s.startDate || ''
            }));
            const wb = global.XLSX.utils.book_new();
            global.XLSX.utils.book_append_sheet(wb, global.XLSX.utils.json_to_sheet(plainRows), 'DS thieu hoc phi');
            global.XLSX.writeFile(wb, filename);
            showToast(`Đã xuất file Excel (${currentRows.length} HS còn thiếu học phí)!`);
          }
        });

        root.querySelector('#ad-close')?.addEventListener('click', close);
        renderList();
      }
    });
  }

  // ===== POPUP THEO DÕI & GHÉP LỊCH HỌC BÙ (TOÀN BỘ 7 NHÓM) =====
  function openMakeupTrackerModal() {
    let filterGrade = 'all';
    let q = '';

    openModal({
      title: 'Theo dõi & Ghép lịch Học bù — Toàn bộ các nhóm',
      size: 'lg',
      bodyHtml: `
        <div class="space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap gap-1.5">
              ${[['all', 'Tất cả khối'], ['12', 'Khối 12'], ['11', 'Khối 11'], ['10', 'Khối 10']].map(([val, lbl]) => `
                <button type="button" data-mk-grade="${val}" class="px-3 py-1.5 rounded-lg text-xs font-bold ${val === 'all' ? 'theme-accent-btn' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}">${lbl}</button>
              `).join('')}
            </div>
            <input id="mk-search" placeholder="Tìm tên học sinh, nhóm..." class="flex-1 max-w-xs px-3 py-1.5 rounded-xl border border-slate-300 text-xs" />
          </div>
          <div id="mk-summary" class="text-xs font-bold text-slate-600"></div>
          <div id="mk-list" class="max-h-[58vh] overflow-y-auto space-y-2.5 pr-1"></div>
        </div>
      `,
      footerHtml: `<button type="button" id="mk-close" class="btn-secondary">Đóng</button>`,
      onMount: (root, close) => {
        const renderList = () => {
          root.querySelectorAll('[data-mk-grade]').forEach((b) => {
            const on = b.dataset.mkGrade === filterGrade;
            b.className = on
              ? 'px-3 py-1.5 rounded-lg text-xs font-bold theme-accent-btn'
              : 'px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200';
          });
          const qLow = q.trim().toLowerCase();
          const allItems = global.Store.getAllUnmadeAbsences()
            .filter((it) => filterGrade === 'all' || String(it.grade) === filterGrade)
            .filter((it) => !qLow || it.student.fullName.toLowerCase().includes(qLow) || it.student.groupCode.toLowerCase().includes(qLow));

          const totalSessionsMissed = allItems.reduce((acc, it) => acc + it.absences.length, 0);
          root.querySelector('#mk-summary').innerHTML = `Có <b class="text-rose-600">${allItems.length} học sinh</b> với tổng cộng <b>${totalSessionsMissed} buổi vắng</b> chưa học bù:`;

          const listEl = root.querySelector('#mk-list');
          if (allItems.length === 0) {
            listEl.innerHTML = `<div class="p-8 text-center text-xs font-bold text-emerald-700 bg-emerald-50/50 rounded-xl border border-emerald-200">Tuyệt vời! Không còn buổi vắng nào chờ học bù ở bộ lọc này.</div>`;
            return;
          }

          listEl.innerHTML = allItems.map((it) => {
            const s = it.student;
            const sameGradePeers = (global.Store.data.groups || []).filter((g) => g.grade === it.grade && g.code !== s.groupCode);
            const peerHint = sameGradePeers.length > 0
              ? sameGradePeers.map((g) => `${g.name} (${g.scheduleLabel || 'theo lịch'})`).join(' · ')
              : 'Sắp xếp buổi phụ đạo / bù riêng';

            return `
              <div class="p-3 rounded-xl border border-slate-200 bg-white space-y-2 text-xs">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex items-center gap-2">
                    <span class="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-800 font-bold text-[11px]">Nhóm ${esc(s.groupCode)}</span>
                    <button type="button" data-mk-view="${esc(s.id)}" class="font-bold text-sm text-slate-900 theme-hover-accent">${esc(s.fullName)}</button>
                    <span class="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-bold text-[10px]">Vắng ${it.absences.length}b</span>
                  </div>
                  <button type="button" data-mk-zalo="${esc(s.id)}" class="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 font-bold text-[11px]">Gửi Zalo hẹn học bù</button>
                </div>
                <div class="text-[11px] text-slate-500 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100">
                  <b class="text-slate-700">Gợi ý ghép nhóm cùng Khối ${it.grade}:</b> ${esc(peerHint)}
                </div>
                <div class="flex flex-wrap gap-1.5">
                  ${it.absences.map((a) => `
                    <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${a.type === 'excused' ? 'border-amber-200 bg-amber-50/70 text-amber-900' : 'border-rose-200 bg-rose-50/70 text-rose-900'}">
                      <span class="font-bold">B${a.sessionNumber} (${esc(a.dateStr)})</span>
                      <span class="text-[10px] opacity-80">${a.type === 'excused' ? 'Có phép' : 'Vắng'}</span>
                      <button type="button" data-mk-done="${esc(a.sessionId)}" data-mk-sid="${esc(s.id)}" data-mk-lbl="Buổi ${a.sessionNumber} (${esc(a.dateStr)})" data-mk-name="${esc(s.fullName)}"
                        class="ml-1 px-2 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold transition">✓ Đã bù</button>
                    </div>
                  `).join('')}
                </div>
              </div>
            `;
          }).join('');

          listEl.querySelectorAll('[data-mk-view]').forEach((b) => b.addEventListener('click', () => openStudentDetailModal(b.dataset.mkView)));
          listEl.querySelectorAll('[data-mk-zalo]').forEach((b) => b.addEventListener('click', () => {
            const found = allItems.find((x) => x.student.id === b.dataset.mkZalo);
            if (!found) return;
            const s = found.student;
            const datesTxt = found.absences.map((a) => `Buổi ${a.sessionNumber} (${a.dateStr})`).join(', ');
            const peers = (global.Store.data.groups || []).filter((g) => g.grade === found.grade && g.code !== s.groupCode);
            const peerLines = peers.length > 0
              ? `\n\nQuý phụ huynh có thể cho em tham gia học bù ghép cùng các nhóm cùng Khối ${found.grade}:\n` + peers.map((g) => `- ${g.name}: ${g.scheduleLabel || 'theo lịch lớp'}`).join('\n')
              : '';
            const msg = global.Store.renderMessageTemplate('makeup', {
              HoTen: s.fullName,
              Nhom: s.groupCode,
              SoBuoiVang: found.absences.length,
              CacBuoiVang: datesTxt,
              GoiYNhomBu: peerLines
            });
            openZaloRecipientPicker(s, msg, `Gửi Zalo hẹn học bù — ${s.fullName}`);
          }));
          listEl.querySelectorAll('[data-mk-done]').forEach((b) => b.addEventListener('click', () => {
            const sid = b.dataset.mkSid;
            const sessId = b.dataset.mkDone;
            const lbl = b.dataset.mkLbl;
            const name = b.dataset.mkName;
            confirmModal({
              title: `Xác nhận đã học bù — ${name}?`,
              message: `Đánh dấu ${lbl} của em ${name} thành "Đã học bù"?`,
              confirmText: '✓ Xác nhận đã bù',
              onConfirm: () => {
                global.Store.markMakeup(sessId, sid, `Đã học bù (${global.Store.formatVNDate(new Date())})`);
                showToast(`Đã ghi nhận ${name} hoàn thành học bù ${lbl}!`);
                renderList();
              }
            });
          }));
        };

        root.querySelectorAll('[data-mk-grade]').forEach((b) => b.addEventListener('click', () => { filterGrade = b.dataset.mkGrade; renderList(); }));
        root.querySelector('#mk-search')?.addEventListener('input', (e) => { q = e.target.value; renderList(); });
        root.querySelector('#mk-close')?.addEventListener('click', close);
        renderList();
      }
    });
  }

  // ===== POPUP CHUYỂN NHÓM SANG ĐỢT MỚI (ĐỘC LẬP TỪNG ĐỢT, KHÔNG ẢNH HƯỞNG NHÓM KHÁC) =====
  function openAdvancePeriodModal(groupCode) {
    if (!global.Store.isAdmin()) return showToast('Chỉ Giáo viên mới được tạo / bật đợt mới.', 'error');
    const grp = global.Store.getGroup(groupCode);
    if (!grp) return;
    const ov = global.Store.getGroupOverflowStatus(groupCode);
    const lastCfg = ov.lastPeriod ? global.Store.getGroupPeriodConfig(groupCode, ov.lastPeriod) : null;
    const existingNext = ov.nextExistingPeriod;

    const defName = existingNext ? existingNext.name : ov.suggestedName;
    const defSessions = existingNext ? (Number(existingNext.plannedSessions) || 24) : (lastCfg && lastCfg.plannedSessions > 0 ? lastCfg.plannedSessions : 24);
    const defUnit = (existingNext && Number(existingNext.pricePerSession) > 0) ? Number(existingNext.pricePerSession) : (Number(grp.pricePerSession) || 50000);
    const defMat = existingNext ? (Number(existingNext.materialFeePerStudent) || 0) : (lastCfg ? (lastCfg.materialFeePerStudent || 0) : 0);
    const defOth = existingNext ? (Number(existingNext.otherFeePerStudent) || 0) : (lastCfg ? (lastCfg.otherFeePerStudent || 0) : 0);
    const defOthNote = existingNext ? (existingNext.otherFeeNote || '') : (lastCfg ? (lastCfg.otherFeeNote || '') : '');

    openModal({
      title: existingNext ? `Bật ${existingNext.name} cho ${grp.name}` : `Chuyển ${grp.name} sang ${defName}`,
      size: 'sm',
      bodyHtml: `
        <form id="adv-p-form" class="space-y-3 text-xs">
          <div class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 space-y-1">
            <div>Nhóm <b>${esc(grp.name)}</b> đã dạy <b>${ov.totalTaught}/${ov.totalPlanned} buổi</b> (vượt <b>+${ov.overflowSessions} buổi</b> sau ${esc(ov.lastPeriodName || 'đợt trước')}).</div>
            <div class="text-[11px] text-amber-800">
              • <b>Đợt cũ được chốt độc lập</b> (chỉ giữ lại phần thiếu của đợt cũ nếu có).<br/>
              • ${existingNext
                ? `Đợt <b>${esc(existingNext.name)}</b> đã có sẵn trên hệ thống — thao tác này chỉ bật riêng cho nhóm <b>${esc(grp.code)}</b>.`
                : `Đợt mới sẽ <b>chỉ bật riêng cho nhóm ${esc(grp.code)}</b> (các nhóm chưa học hết đợt hiện tại sẽ tự động ẩn, không bị ảnh hưởng).`}
            </div>
          </div>

          <div>
            <label class="block font-bold text-slate-700 mb-1">Tên đợt mới (hiển thị trên nhóm ${esc(grp.code)})</label>
            <input name="name" required value="${esc(defName)}" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold" />
          </div>

          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Số buổi dự kiến</label>
              <input name="plannedSessions" type="number" min="1" value="${defSessions}" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold tabular-nums" />
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Tiền / buổi (VNĐ)</label>
              <input name="pricePerSession" type="number" step="1000" min="0" value="${defUnit}" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold theme-accent-text tabular-nums" />
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Photo tài liệu</label>
              <input name="materialFeePerStudent" type="number" step="1000" min="0" value="${defMat}" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold tabular-nums" />
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Phí khác</label>
              <input name="otherFeePerStudent" type="number" step="1000" min="0" value="${defOth}" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-amber-800 tabular-nums" />
            </div>
          </div>

          <div>
            <input name="otherFeeNote" value="${esc(defOthNote)}" placeholder="Tên phí khác (VD: Đề cương, Sách bài tập...)" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-xs" />
          </div>

          <div id="adv-p-preview" class="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold text-xs tabular-nums"></div>
        </form>
      `,
      footerHtml: `<button type="button" id="adv-p-cancel" class="btn-secondary">Đóng</button><button type="button" id="adv-p-save" class="btn-primary">${existingNext ? `Bật ${esc(existingNext.name)}` : 'Tạo & Chuyển đợt'}</button>`,
      onMount: (root, close) => {
        const form = root.querySelector('#adv-p-form');
        const upd = () => {
          const fd = new FormData(form);
          const s = Math.max(0, Number(fd.get('plannedSessions')) || 0);
          const u = Math.max(0, Number(fd.get('pricePerSession')) || 0);
          const m = Math.max(0, Number(fd.get('materialFeePerStudent')) || 0);
          const o = Math.max(0, Number(fd.get('otherFeePerStudent')) || 0);
          const tot = s * u + m + o;
          root.querySelector('#adv-p-preview').textContent = `Dự thu mới: ${s} buổi × ${global.Store.formatMoney(u)}${m + o > 0 ? ` + ${global.Store.formatMoney(m + o)} phí` : ''} = ${global.Store.formatMoney(tot)} / HS`;
        };
        form?.addEventListener('input', upd);
        upd();
        root.querySelector('#adv-p-cancel')?.addEventListener('click', close);
        root.querySelector('#adv-p-save')?.addEventListener('click', () => {
          const fd = new FormData(form);
          const name = String(fd.get('name') || '').trim();
          if (!name) return showToast('Vui lòng nhập tên đợt mới.', 'error');
          const payload = {
            enablePeriodId: existingNext ? existingNext.id : '',
            name,
            plannedSessions: Math.max(1, Number(fd.get('plannedSessions')) || 24),
            pricePerSession: Math.max(0, Number(fd.get('pricePerSession')) || 0),
            materialFeePerStudent: Math.max(0, Number(fd.get('materialFeePerStudent')) || 0),
            otherFeePerStudent: Math.max(0, Number(fd.get('otherFeePerStudent')) || 0),
            otherFeeNote: String(fd.get('otherFeeNote') || '').trim()
          };
          confirmModal({
            title: `Xác nhận chuyển ${grp.name} sang "${name}"?`,
            message: `${ov.overflowSessions} buổi vượt mốc sẽ được tự động chuyển sang ${name}. Các đợt cũ được giữ nguyên độc lập.`,
            confirmText: 'Xác nhận chuyển đợt',
            onConfirm: () => {
              const res = global.Store.advanceGroupToNextPeriod(groupCode, payload);
              if (res) {
                showToast(`Đã chuyển ${grp.name} sang ${res.displayName}!`);
              }
              close();
            }
          });
        });
      }
    });
  }

  // ===== POPUP TÍNH TIỀN RIÊNG HÀNG LOẠT (TÍCH CHỌN NHIỀU HS CỤ THỂ) =====
  function openBatchCustomFeeModal(groupCode) {
    if (!global.Store.isAdmin()) return showToast('Chỉ Giáo viên mới được cài đặt mức tính tiền riêng.', 'error');
    const grp = global.Store.getGroup(groupCode);
    if (!grp) return;
    const groupPrice = Number(grp.pricePerSession) || 50000;
    const activeStudents = global.Store.data.students
      .filter((s) => s.groupCode === groupCode && s.status === 'active')
      .slice()
      .sort((a, b) => {
        const na = a.fullName.trim().split(/\s+/).pop() || a.fullName;
        const nb = b.fullName.trim().split(/\s+/).pop() || b.fullName;
        return na.localeCompare(nb, 'vi') || a.fullName.localeCompare(b.fullName, 'vi');
      });

    const groupTotalSessions = (global.Store.data.sessions || []).filter((b) => b.groupCode === groupCode).length;
    const baseSumMap = new Map();
    activeStudents.forEach((s) => baseSumMap.set(s.id, global.Store.getStudentTuitionSummary(s)));
    // Mức số buổi bình thường của nhóm (lấy tổng buổi nhóm đã dạy)
    const isFewerSessions = (s) => {
      const sum = baseSumMap.get(s.id);
      return groupTotalSessions > 0 && sum && sum.attendedSessions < groupTotalSessions;
    };
    const fewerCount = activeStudents.filter(isFewerSessions).length;
    const customCount = activeStudents.filter((s) => (s.feeMode || 'group') !== 'group').length;

    let selectedIds = new Set();
    let searchText = '';
    let listFilter = 'all'; // 'all' | 'fewer' | 'custom'
    let feeMode = 'custom_rate';
    let customRate = Math.max(0, groupPrice - 10000);
    let fixedFee = 1000000;
    let updateStartDate = false;
    let startDateIso = isoToday(0);

    const feeBadgeText = (s) => {
      const m = s.feeMode || 'group';
      if (m === 'exempt') return '<span class="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 font-bold text-[10px]">Miễn phí</span>';
      if (m === 'fixed') return `<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">Trọn gói ${global.Store.formatMoney(s.fixedFee)}</span>`;
      if (m === 'custom_rate') return `<span class="px-1.5 py-0.5 rounded bg-violet-100 text-violet-800 font-bold text-[10px]">Riêng ${global.Store.formatMoney(s.customRate)}/b</span>`;
      return `<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold text-[10px]">Theo nhóm (${global.Store.formatMoney(groupPrice)}/b)</span>`;
    };

    openModal({
      title: `Tính tiền riêng cho học sinh — ${grp.name}`,
      size: 'lg',
      bodyHtml: `
        <div class="space-y-3.5 text-xs">
          <!-- Cấu hình mức phí riêng muốn áp dụng -->
          <div class="p-3 rounded-xl bg-violet-50/60 border border-violet-200 space-y-2.5">
            <div class="font-bold text-violet-950">1. Chọn mức tính tiền muốn áp dụng cho các học sinh đã tích:</div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              ${[
                ['custom_rate', 'Đơn giá riêng/buổi', 'VD: giảm giá, nhóm riêng'],
                ['fixed', 'Trọn gói cố định', 'Số tiền cố định'],
                ['exempt', 'Miễn học phí', '0 đ'],
                ['group', 'Về đơn giá nhóm', `${global.Store.formatMoney(groupPrice)}/buổi`]
              ].map(([val, title, sub]) => `
                <label class="bcf-mode-lbl p-2 rounded-xl border bg-white flex items-start gap-2 cursor-pointer transition ${val === feeMode ? 'border-violet-500 ring-1 ring-violet-300' : 'border-slate-200 hover:border-slate-300'}">
                  <input type="radio" name="bcf_mode" value="${val}" ${val === feeMode ? 'checked' : ''} class="mt-0.5 accent-violet-600" />
                  <div>
                    <div class="font-bold text-slate-900">${title}</div>
                    <div class="text-[10px] text-slate-400">${sub}</div>
                  </div>
                </label>
              `).join('')}
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-end">
              <div id="bcf-rate-wrap">
                <label class="block text-[11px] font-bold text-slate-700 mb-1">Đơn giá riêng (VNĐ / buổi)</label>
                <input id="bcf-rate" type="number" step="5000" min="0" value="${customRate}" class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold text-violet-800 tabular-nums" />
              </div>
              <div id="bcf-fixed-wrap" class="hidden">
                <label class="block text-[11px] font-bold text-slate-700 mb-1">Số tiền trọn gói (VNĐ)</label>
                <input id="bcf-fixed" type="number" step="50000" min="0" value="${fixedFee}" class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold text-amber-800 tabular-nums" />
              </div>
              <div class="p-2 rounded-xl bg-white border border-slate-200 space-y-1.5">
                <label class="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                  <input type="checkbox" id="bcf-upd-start" class="accent-violet-600" />
                  <span>Cập nhật cùng Ngày bắt đầu học</span>
                </label>
                <input id="bcf-start-date" type="date" value="${esc(startDateIso)}" disabled class="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold opacity-50" />
              </div>
            </div>
          </div>

          <!-- Bộ lọc & danh sách tích chọn HS -->
          <div class="space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-1.5">
                <button type="button" data-bcf-flt="all" class="px-3 py-1 rounded-full text-[11px] font-bold bg-violet-600 text-white">Tất cả (ít buổi lên đầu)</button>
                <button type="button" data-bcf-flt="fewer" class="px-3 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 hover:bg-slate-200">Ít buổi hơn nhóm (${fewerCount})</button>
                <button type="button" data-bcf-flt="custom" class="px-3 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 hover:bg-slate-200">Đang có phí riêng (${customCount})</button>
              </div>
              <div class="flex items-center gap-2 text-xs">
                <button type="button" id="bcf-sel-all" class="text-violet-700 font-bold hover:underline">Chọn tất cả</button>
                <span class="text-slate-300">|</span>
                <button type="button" id="bcf-clear" class="text-slate-500 font-semibold hover:underline">Bỏ chọn</button>
              </div>
            </div>
            <input id="bcf-search" placeholder="Tìm tên hoặc mã HS..." class="w-full h-9 px-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-xs" />

            <div id="bcf-list" class="max-h-64 overflow-y-auto space-y-1.5 pr-1"></div>
          </div>

          <!-- Bảng tổng hợp xem trước cho các HS đã tích -->
          <div id="bcf-preview" style="--card-tint: #0d9488;" class="glass-tint-card p-3 text-slate-800 text-xs space-y-1 tabular-nums"></div>
        </div>
      `,
      footerHtml: `
        <button type="button" id="bcf-cancel" class="btn-secondary !rounded-full">Đóng</button>
        <button type="button" id="bcf-save" class="btn-primary !rounded-full">Áp dụng mức phí riêng</button>
      `,
      onMount: (root, close) => {
        const getFiltered = () => {
          const q = searchText.trim().toLowerCase();
          return activeStudents
            .filter((s) => {
              if (listFilter === 'fewer' && !isFewerSessions(s)) return false;
              if (listFilter === 'custom' && (s.feeMode || 'group') === 'group') return false;
              if (q && !s.fullName.toLowerCase().includes(q) && !String(s.studentCode || '').toLowerCase().includes(q)) return false;
              return true;
            })
            .slice()
            .sort((a, b) => {
              const fa = isFewerSessions(a) ? 0 : 1;
              const fb = isFewerSessions(b) ? 0 : 1;
              if (fa !== fb) return fa - fb;
              if (fa === 0) {
                const sa = baseSumMap.get(a.id)?.attendedSessions || 0;
                const sb = baseSumMap.get(b.id)?.attendedSessions || 0;
                if (sa !== sb) return sa - sb;
              }
              const ca = (a.feeMode || 'group') !== 'group' ? 0 : 1;
              const cb = (b.feeMode || 'group') !== 'group' ? 0 : 1;
              if (ca !== cb) return ca - cb;
              const na = a.fullName.trim().split(/\s+/).pop() || a.fullName;
              const nb = b.fullName.trim().split(/\s+/).pop() || b.fullName;
              return na.localeCompare(nb, 'vi') || a.fullName.localeCompare(b.fullName, 'vi');
            });
        };

        const simulateStudent = (s) => ({
          ...s,
          feeMode,
          customRate: feeMode === 'custom_rate' ? customRate : s.customRate,
          fixedFee: feeMode === 'fixed' ? fixedFee : s.fixedFee,
          startDate: updateStartDate ? isoToVN(startDateIso) : s.startDate
        });

        const renderBody = () => {
          root.querySelector('#bcf-rate-wrap').classList.toggle('hidden', feeMode !== 'custom_rate');
          root.querySelector('#bcf-fixed-wrap').classList.toggle('hidden', feeMode !== 'fixed');
          root.querySelectorAll('.bcf-mode-lbl').forEach((lbl) => {
            const inp = lbl.querySelector('input');
            const on = inp && inp.value === feeMode;
            lbl.className = `bcf-mode-lbl p-2 rounded-xl border bg-white flex items-start gap-2 cursor-pointer transition ${on ? 'border-violet-500 ring-1 ring-violet-300' : 'border-slate-200 hover:border-slate-300'}`;
          });

          root.querySelectorAll('[data-bcf-flt]').forEach((b) => {
            const on = b.dataset.bcfFlt === listFilter;
            b.className = on
              ? 'px-3 py-1 rounded-full text-[11px] font-bold bg-violet-600 text-white'
              : 'px-3 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 hover:bg-slate-200';
          });

          const list = getFiltered();
          const listEl = root.querySelector('#bcf-list');
          if (list.length === 0) {
            listEl.innerHTML = `<div class="p-6 text-center text-slate-400 bg-slate-50 rounded-xl border border-slate-200">Không có học sinh nào phù hợp.</div>`;
          } else {
            listEl.innerHTML = list.map((s, idx) => {
              const checked = selectedIds.has(s.id);
              const curSum = baseSumMap.get(s.id) || global.Store.getStudentTuitionSummary(s);
              const diffSess = Math.max(0, groupTotalSessions - curSum.attendedSessions);
              const newSum = checked ? global.Store.getStudentTuitionSummary(simulateStudent(s)) : null;
              return `
                <label class="p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 cursor-pointer transition ${checked ? 'border-violet-400 bg-violet-50/60' : diffSess > 0 ? 'border-amber-200 bg-amber-50/35 hover:bg-amber-50/60' : 'border-slate-200 bg-white hover:bg-slate-50'}">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <input type="checkbox" data-bcf-sid="${esc(s.id)}" ${checked ? 'checked' : ''} class="w-4 h-4 accent-violet-600" />
                    <div class="min-w-0">
                      <div class="flex flex-wrap items-center gap-1.5">
                        <span class="font-bold text-slate-900">${idx + 1}. ${esc(s.fullName)}</span>
                        ${diffSess > 0 ? `<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">${curSum.attendedSessions}/${groupTotalSessions}b · Ít hơn ${diffSess}b</span>` : ''}
                        ${feeBadgeText(s)}
                      </div>
                      <div class="text-[10px] text-slate-400 mt-0.5">
                        Từ ${esc(s.startDate || '—')} · ${curSum.attendedSessions} buổi · Đã nộp: ${global.Store.formatMoney(curSum.tuitionPaid)}
                      </div>
                    </div>
                  </div>
                  <div class="text-right tabular-nums shrink-0">
                    ${checked && newSum ? `
                      <div class="text-[10px] text-slate-400 line-through">${global.Store.formatMoney(curSum.expectedTotal)}</div>
                      <div class="font-bold text-violet-700">→ ${global.Store.formatMoney(newSum.expectedTotal)}</div>
                    ` : `
                      <div class="font-bold text-slate-700">${global.Store.formatMoney(curSum.expectedTotal)}</div>
                      <div class="text-[10px] ${curSum.remaining > 0 ? 'text-rose-600' : 'text-emerald-600'}">${curSum.remaining > 0 ? 'Thiếu ' + global.Store.formatMoney(curSum.remaining) : 'Đã đủ'}</div>
                    `}
                  </div>
                </label>
              `;
            }).join('');
          }

          const selectedStudents = activeStudents.filter((s) => selectedIds.has(s.id));
          let totSessions = 0, totNewExp = 0, totPaid = 0, totNewRem = 0;
          selectedStudents.forEach((s) => {
            const ns = global.Store.getStudentTuitionSummary(simulateStudent(s));
            totSessions += ns.billableSessions;
            totNewExp += ns.expectedTotal;
            totPaid += ns.tuitionPaid;
            totNewRem += Math.max(0, ns.remaining);
          });
          root.querySelector('#bcf-preview').innerHTML = selectedStudents.length === 0
            ? `<div class="text-slate-500">Tích chọn ít nhất 1 học sinh ở danh sách trên để xem trước học phí tính riêng.</div>`
            : `
              <div class="font-bold text-teal-950">Xem trước cho ${selectedStudents.length} học sinh đã chọn (${totSessions} buổi tính phí):</div>
              <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-700">
                <span>HP phải đóng mới: <b class="text-teal-800">${global.Store.formatMoney(totNewExp)}</b></span>
                <span>HP đã nộp: <b class="text-emerald-700">${global.Store.formatMoney(totPaid)}</b></span>
                <span>Còn thiếu mới: <b class="text-rose-600">${global.Store.formatMoney(totNewRem)}</b></span>
              </div>
            `;
          root.querySelector('#bcf-save').textContent = selectedStudents.length > 0
            ? `Áp dụng cho ${selectedStudents.length} HS`
            : 'Áp dụng mức phí riêng';
        };

        root.querySelectorAll('input[name="bcf_mode"]').forEach((r) => {
          r.addEventListener('change', () => { feeMode = r.value; renderBody(); });
        });
        root.querySelector('#bcf-rate')?.addEventListener('input', (e) => { customRate = Math.max(0, Number(e.target.value) || 0); renderBody(); });
        root.querySelector('#bcf-fixed')?.addEventListener('input', (e) => { fixedFee = Math.max(0, Number(e.target.value) || 0); renderBody(); });
        root.querySelector('#bcf-upd-start')?.addEventListener('change', (e) => {
          updateStartDate = e.target.checked;
          const dInp = root.querySelector('#bcf-start-date');
          if (dInp) {
            dInp.disabled = !updateStartDate;
            dInp.classList.toggle('opacity-50', !updateStartDate);
            dInp.classList.toggle('bg-white', updateStartDate);
          }
          renderBody();
        });
        root.querySelector('#bcf-start-date')?.addEventListener('change', (e) => { startDateIso = e.target.value || isoToday(0); renderBody(); });
        root.querySelector('#bcf-search')?.addEventListener('input', (e) => { searchText = e.target.value; renderBody(); });
        root.querySelectorAll('[data-bcf-flt]').forEach((b) => b.addEventListener('click', () => { listFilter = b.dataset.bcfFlt; renderBody(); }));
        root.querySelector('#bcf-sel-all')?.addEventListener('click', () => { getFiltered().forEach((s) => selectedIds.add(s.id)); renderBody(); });
        root.querySelector('#bcf-clear')?.addEventListener('click', () => { selectedIds = new Set(); renderBody(); });
        root.querySelector('#bcf-list')?.addEventListener('change', (e) => {
          const cb = e.target.closest('[data-bcf-sid]');
          if (!cb) return;
          if (cb.checked) selectedIds.add(cb.dataset.bcfSid);
          else selectedIds.delete(cb.dataset.bcfSid);
          renderBody();
        });
        root.querySelector('#bcf-cancel')?.addEventListener('click', close);
        root.querySelector('#bcf-save')?.addEventListener('click', () => {
          const ids = Array.from(selectedIds);
          if (ids.length === 0) return showToast('Vui lòng tích chọn ít nhất 1 học sinh.', 'warning');
          const modeDesc = feeMode === 'custom_rate'
            ? `Đơn giá riêng ${global.Store.formatMoney(customRate)}/buổi`
            : feeMode === 'fixed'
              ? `Trọn gói cố định ${global.Store.formatMoney(fixedFee)}`
              : feeMode === 'exempt'
                ? 'Miễn học phí (0 đ)'
                : `Đơn giá chung của nhóm (${global.Store.formatMoney(groupPrice)}/buổi)`;
          confirmModal({
            title: `Áp dụng tính tiền riêng cho ${ids.length} học sinh?`,
            message: `Mức áp dụng: ${modeDesc}${updateStartDate ? `\nCập nhật ngày bắt đầu học: ${isoToVN(startDateIso)}` : ''}\nToàn bộ cột HP theo buổi & HP dự thu đợt của các em này sẽ tự cập nhật ngay.`,
            confirmText: `Áp dụng (${ids.length} HS)`,
            onConfirm: () => {
              const cnt = global.Store.batchUpdateStudentFees(ids, {
                feeMode,
                customRate,
                fixedFee,
                updateStartDate,
                startDate: updateStartDate ? isoToVN(startDateIso) : ''
              });
              showToast(`Đã áp dụng "${modeDesc}" cho ${cnt} học sinh!`);
              close();
            }
          });
        });

        renderBody();
      }
    });
  }

  // ===== POPUP CHỈNH SỬA 5 MẪU TIN NHẮN ZALO (GỬI NHÓM & CÁ NHÂN HS — CHÈN BIẾN 1 CHẠM + ĐỔI VĂN PHONG) =====
  function openMessageTemplatesModal(initialKey = 'session_notice') {
    if (!global.Store.isAdmin()) return showToast('Chỉ Giáo viên mới được chỉnh sửa mẫu tin nhắn.', 'error');
    const defaults = global.Store.getDefaultMessageTemplates();
    const draft = {
      session_notice: global.Store.getMessageTemplate('session_notice'),
      cancel_group: global.Store.getMessageTemplate('cancel_group'),
      reschedule_group: global.Store.getMessageTemplate('reschedule_group'),
      schedule_remind: global.Store.getMessageTemplate('schedule_remind'),
      absent: global.Store.getMessageTemplate('absent'),
      tuition_remind: global.Store.getMessageTemplate('tuition_remind'),
      makeup: global.Store.getMessageTemplate('makeup')
    };

    const meta = [
      {
        key: 'session_notice',
        title: 'Điểm danh (nhóm)',
        desc: 'Dùng khi bấm "Xuất tin nhắn lớp" hoặc "Copy nhanh" trong buổi điểm danh để gửi vào nhóm Zalo lớp.',
        vars: [
          ['{Nhom}', 'Mã nhóm'],
          ['{BuoiSo}', 'Số thứ tự buổi'],
          ['{Ngay}', 'Ngày học'],
          ['{KhungGio}', 'Khung giờ'],
          ['{SiSo}', 'Sĩ số có mặt'],
          ['{BaiHoc}', 'Nội dung bài học'],
          ['{TaiLieu}', 'Link tài liệu'],
          ['{DanhSachLuuY}', 'DS vắng / muộn / thiếu BTVN']
        ],
        sample: {
          Nhom: '12.1',
          BuoiSo: '57',
          Ngay: '18/12/2026',
          KhungGio: '19:15 - 21:15',
          SiSo: '23/25',
          BaiHoc: '\n- Nội dung bài học: Tích phân từng phần.',
          TaiLieu: '',
          DanhSachLuuY: '1. Vắng không phép (1 em):\n   - Nguyễn Minh Anh\n2. Đi học muộn (1 em):\n   - Trần Bảo Nam'
        }
      },
      {
        key: 'cancel_group',
        title: 'Báo nghỉ (nhóm)',
        desc: 'Dùng khi bấm "Nghỉ / Báo nghỉ nhóm" để thông báo cả nhóm tạm nghỉ (không tính buổi & học phí).',
        vars: [
          ['{TenNhom}', 'Tên nhóm'],
          ['{TenNhomHoa}', 'Tên nhóm IN HOA'],
          ['{ThuNgay}', 'Thứ và ngày nghỉ'],
          ['{Ngay}', 'Ngày nghỉ'],
          ['{KhungGioText}', 'Khung giờ (tự kèm ngoặc)'],
          ['{LyDoText}', 'Lý do (tự kèm chữ "do ...")']
        ],
        sample: {
          TenNhom: 'Toán 12.2',
          TenNhomHoa: 'TOÁN 12.2',
          Thu: 'Thứ 6',
          Ngay: '18/12/2026',
          ThuNgay: 'Thứ 6, ngày 18/12/2026',
          KhungGio: '19:15 - 21:15',
          KhungGioText: ' (19:15 - 21:15)',
          LyDo: 'lịch thi học kỳ',
          LyDoText: ' do lịch thi học kỳ'
        }
      },
      {
        key: 'reschedule_group',
        title: 'Đổi giờ / Dạy bù (nhóm)',
        desc: 'Dùng khi bấm "Đổi giờ / Dạy bù" để thông báo cả lớp chuyển ca học sang ngày/giờ mới.',
        vars: [
          ['{TenNhom}', 'Tên nhóm'],
          ['{TenNhomHoa}', 'Tên nhóm IN HOA'],
          ['{NgayCu}', 'Ngày cũ'],
          ['{KhungGioCuText}', 'Khung giờ cũ'],
          ['{NgayMoi}', 'Ngày mới'],
          ['{KhungGioMoiText}', 'Khung giờ mới'],
          ['{LyDoText}', 'Lý do đổi giờ']
        ],
        sample: {
          TenNhom: 'Toán 10.3',
          TenNhomHoa: 'TOÁN 10.3',
          NgayCu: '19/12/2026',
          KhungGioCuText: ' (07:00 - 09:00)',
          NgayMoi: '20/12/2026',
          KhungGioMoiText: ' (14:15 - 16:15)',
          LyDoText: ' do trùng lịch thi trường'
        }
      },
      {
        key: 'schedule_remind',
        title: 'Nhắc lịch học (nhóm)',
        desc: 'Dùng khi bấm "🔔 Nhắc lịch" trong nhóm hoặc thẻ Ngày mai để nhắc lớp thời gian học & dặn dò mang tài liệu.',
        vars: [
          ['{TenNhom}', 'Tên nhóm'],
          ['{TenNhomHoa}', 'Tên nhóm IN HOA'],
          ['{Thu}', 'Thứ trong tuần'],
          ['{Ngay}', 'Ngày học'],
          ['{KhungGioText}', 'Khung giờ học'],
          ['{DanDoText}', 'Dặn dò chuẩn bị (nếu có)'],
          ['{TaiLieuText}', 'Link tài liệu (nếu có)']
        ],
        sample: {
          TenNhom: 'Toán 10.3',
          TenNhomHoa: 'TOÁN 10.3',
          Thu: 'Chủ nhật',
          Ngay: '20/12/2026',
          KhungGioText: ' (07:00 - 09:00)',
          DanDoText: '\n- Dặn dò: Mang theo đề cương Chương 3 và máy tính cầm tay.',
          TaiLieuText: ''
        }
      },
      {
        key: 'absent',
        title: 'Vắng / Muộn (cá nhân)',
        desc: 'Dùng khi gửi Zalo riêng cho cá nhân HS / PH trong buổi điểm danh.',
        vars: [
          ['{HoTen}', 'Họ tên HS'],
          ['{Nhom}', 'Mã nhóm'],
          ['{Ngay}', 'Ngày học'],
          ['{KhungGio}', 'Khung giờ'],
          ['{BuoiSo}', 'Số thứ tự buổi'],
          ['{TrangThai}', 'Trạng thái (nghỉ KP / có phép / đi muộn...)'],
          ['{ChiTietBai}', 'Nội dung bài & tài liệu']
        ],
        sample: {
          HoTen: 'Nguyễn Minh Anh',
          Nhom: '12.1',
          Ngay: '18/12/2026',
          KhungGio: '19:15 - 21:15',
          BuoiSo: '57',
          TrangThai: 'nghỉ học không phép',
          ChiTietBai: '\n- Nội dung bài học hôm nay: Tích phân từng phần.'
        }
      },
      {
        key: 'tuition_remind',
        title: 'Nhắc học phí (cá nhân)',
        desc: 'Dùng trong popup VietQR và Nhắc học phí hàng loạt (tự tách rõ số buổi của riêng từng đợt).',
        vars: [
          ['{HoTen}', 'Họ tên HS'],
          ['{Nhom}', 'Mã nhóm'],
          ['{ChiTietHocPhi}', 'Chi tiết từng đợt & số buổi riêng'],
          ['{TenDot}', 'Tên đợt đang nhắc'],
          ['{SoTien}', 'Tổng số tiền cần nộp'],
          ['{ThongTinCK}', 'STK, Nội dung & Link VietQR']
        ],
        sample: {
          HoTen: 'Nguyễn Minh Anh',
          Nhom: '12.1',
          TenDot: 'Đợt 2',
          ChiTietHocPhi: '- Đợt 2 (40 buổi): 2.000.000 đ',
          SoTien: '2.000.000 đ',
          ThongTinCK: '\n\nThông tin chuyển khoản:\n- Số tài khoản: 0123456789 (MB)\n- Nội dung chuyển khoản: 12.1 Nguyen Minh Anh'
        }
      },
      {
        key: 'makeup',
        title: 'Hẹn học bù (cá nhân)',
        desc: 'Dùng trong mục Theo dõi & Ghép lịch Học bù.',
        vars: [
          ['{HoTen}', 'Họ tên HS'],
          ['{Nhom}', 'Mã nhóm'],
          ['{SoBuoiVang}', 'Số buổi vắng chưa bù'],
          ['{CacBuoiVang}', 'Danh sách các buổi vắng'],
          ['{GoiYNhomBu}', 'Gợi ý các nhóm cùng khối']
        ],
        sample: {
          HoTen: 'Nguyễn Minh Anh',
          Nhom: '12.1',
          SoBuoiVang: '2',
          CacBuoiVang: 'Buổi 52 (04/12/2026), Buổi 55 (14/12/2026)',
          GoiYNhomBu: '\n\nGợi ý các nhóm cùng Khối 12 có thể học bù ghép:\n- Toán 12.2: T3 (17:00 - 19:00) · T6 (19:15 - 21:15)'
        }
      }
    ];

    let activeKey = (initialKey === '__snippets__' || meta.some((m) => m.key === initialKey)) ? initialKey : 'session_notice';
    const defaultSnippets = global.Store.getDefaultMessageSnippets();
    const snippetDraft = { ...global.Store.getMessageSnippets() };

    const buildDynamicSample = (mKey) => {
      const m = meta.find((x) => x.key === mKey) || meta[0];
      const base = { ...m.sample };
      if (mKey === 'session_notice') {
        base.BaiHoc = `\n${snippetDraft.lessonPrefix} Tích phân từng phần.`;
        base.DanhSachLuuY = `1. ${snippetDraft.grpAbsentTitle} (1 em):\n   - Nguyễn Minh Anh\n2. ${snippetDraft.grpLateTitle} (1 em):\n   - Trần Bảo Nam`;
      } else if (mKey === 'absent') {
        base.TrangThai = snippetDraft.stAbsent;
        base.ChiTietBai = `\n${snippetDraft.lessonPrefix} Tích phân từng phần.`;
      } else if (mKey === 'tuition_remind') {
        const bkVars = {
          STK: '0123456789',
          NganHang: 'MB',
          ChuTK: ' - PHAM VAN VIET',
          NoiDungCK: '12.1 Nguyen Minh Anh',
          LinkQR: '\n- Mã QR thanh toán: https://img.vietqr.io/...'
        };
        const renderedCk = String(snippetDraft.bankBlock || '').replace(/\{([A-Za-z0-9_]+)\}/g, (mm, kk) => (
          Object.prototype.hasOwnProperty.call(bkVars, kk) ? bkVars[kk] : mm
        ));
        base.ThongTinCK = renderedCk.trim() ? `\n\n${renderedCk.trim()}` : '';
      }
      return base;
    };

    openModal({
      title: 'Chỉnh sửa Mẫu tin nhắn Zalo & Nội dung thẻ {}',
      size: 'lg',
      bodyHtml: `
        <div class="space-y-3 text-xs">
          <div class="ios-inset-list p-2.5 flex flex-wrap items-center justify-between gap-2">
            <span class="font-bold text-slate-700 pl-1">Đổi nhanh văn phong:</span>
            <div class="flex flex-wrap gap-1.5">
              <button type="button" id="mt-preset-student" class="px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition">Gửi HS &amp; Nhóm lớp</button>
              <button type="button" id="mt-preset-parent" class="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold transition">Gửi Phụ huynh</button>
            </div>
          </div>

          <div class="flex flex-wrap gap-1.5" id="mt-tabs">
            ${meta.map((m) => `
              <button type="button" data-mt-key="${m.key}" class="px-3 py-1.5 rounded-full font-bold transition ${m.key === activeKey ? 'theme-accent-btn shadow-xs' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}">${esc(m.title)}</button>
            `).join('')}
            <button type="button" data-mt-key="__snippets__" class="px-3 py-1.5 rounded-full font-bold transition ${activeKey === '__snippets__' ? 'bg-amber-500 text-white shadow-xs' : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'}">⚙ Thẻ {}</button>
          </div>

          <div id="mt-tpl-pane" class="space-y-3">
            <div id="mt-desc" class="text-[11px] text-slate-500"></div>

            <div class="space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <span class="font-bold text-slate-700">Bấm thẻ để chèn biến tự động:</span>
                <button type="button" id="mt-reset-one" class="text-[11px] font-bold text-rose-600 hover:underline shrink-0">↺ Mặc định</button>
              </div>
              <div id="mt-vars" class="flex flex-wrap gap-1.5"></div>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div class="space-y-1">
                <label class="block font-bold text-slate-700">Nội dung mẫu:</label>
                <textarea id="mt-editor" rows="9" class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-white text-xs leading-relaxed font-medium focus:border-teal-500 outline-none"></textarea>
              </div>
              <div class="space-y-1">
                <label class="block font-bold text-emerald-800">Xem trước:</label>
                <div id="mt-preview" style="--card-tint: #059669;" class="glass-tint-card p-3.5 text-xs text-slate-800 whitespace-pre-line leading-relaxed min-h-[190px] max-h-[240px] overflow-y-auto"></div>
              </div>
            </div>
          </div>

          <div id="mt-snippets-pane" class="hidden space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="text-[11px] text-slate-500">Chỉnh sửa câu chữ hiển thị bên trong các thẻ khối tự động <b>{DanhSachLuuY}</b>, <b>{TrangThai}</b>, <b>{BaiHoc}</b>, <b>{TaiLieu}</b> và <b>{ThongTinCK}</b>.</p>
              <button type="button" id="mt-reset-snippets" class="text-[11px] font-bold text-rose-600 hover:underline shrink-0">↺ Khôi phục mặc định thẻ {}</button>
            </div>

            <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div class="font-bold text-slate-800">1. Thẻ <span class="font-mono theme-accent-text">{DanhSachLuuY}</span> (Điểm danh gửi nhóm)</div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div><label class="block text-[11px] font-bold text-slate-600 mb-0.5">Tiêu đề Vắng không phép</label><input data-sn="grpAbsentTitle" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs" /></div>
                <div><label class="block text-[11px] font-bold text-slate-600 mb-0.5">Tiêu đề Nghỉ có phép</label><input data-sn="grpExcusedTitle" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs" /></div>
                <div><label class="block text-[11px] font-bold text-slate-600 mb-0.5">Tiêu đề Đi muộn</label><input data-sn="grpLateTitle" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs" /></div>
                <div><label class="block text-[11px] font-bold text-slate-600 mb-0.5">Tiêu đề Thiếu BTVN</label><input data-sn="grpNoHwTitle" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs" /></div>
              </div>
              <div>
                <label class="block text-[11px] font-bold text-slate-600 mb-0.5">Câu hiển thị khi đủ sĩ số (không ai vắng / muộn)</label>
                <input data-sn="grpAllGood" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs" />
              </div>
            </div>

            <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div class="font-bold text-slate-800">2. Thẻ <span class="font-mono theme-accent-text">{TrangThai}</span>, <span class="font-mono theme-accent-text">{BaiHoc}</span> &amp; <span class="font-mono theme-accent-text">{TaiLieu}</span></div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div><label class="block text-[11px] font-bold text-slate-600 mb-0.5">Trạng thái: Vắng không phép</label><input data-sn="stAbsent" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs" /></div>
                <div><label class="block text-[11px] font-bold text-slate-600 mb-0.5">Trạng thái: Xin nghỉ có phép</label><input data-sn="stExcused" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs" /></div>
                <div><label class="block text-[11px] font-bold text-slate-600 mb-0.5">Trạng thái: Đi muộn</label><input data-sn="stLate" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs" /></div>
                <div><label class="block text-[11px] font-bold text-slate-600 mb-0.5">Trạng thái: Thiếu BTVN</label><input data-sn="stNoHw" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs" /></div>
                <div><label class="block text-[11px] font-bold text-slate-600 mb-0.5">Nhãn đầu dòng bài học</label><input data-sn="lessonPrefix" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs" /></div>
                <div><label class="block text-[11px] font-bold text-slate-600 mb-0.5">Nhãn đầu dòng tài liệu</label><input data-sn="materialPrefix" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs" /></div>
              </div>
            </div>

            <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div class="font-bold text-slate-800">3. Thẻ <span class="font-mono theme-accent-text">{ThongTinCK}</span> (Khối chuyển khoản VietQR)</div>
              <div class="text-[11px] text-slate-500">Hỗ trợ các thẻ con: <code class="font-mono theme-accent-text">{STK}</code>, <code class="font-mono theme-accent-text">{NganHang}</code>, <code class="font-mono theme-accent-text">{ChuTK}</code>, <code class="font-mono theme-accent-text">{NoiDungCK}</code>, <code class="font-mono theme-accent-text">{LinkQR}</code></div>
              <textarea data-sn="bankBlock" rows="4" class="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs leading-relaxed font-medium"></textarea>
            </div>
          </div>
        </div>
      `,
      footerHtml: `
        <button type="button" id="mt-cancel" class="btn-secondary">Đóng</button>
        <button type="button" id="mt-save" class="btn-primary">Lưu tất cả mẫu tin</button>
      `,
      onMount: (root, close) => {
        const editor = root.querySelector('#mt-editor');
        const preview = root.querySelector('#mt-preview');
        const descEl = root.querySelector('#mt-desc');
        const varsBox = root.querySelector('#mt-vars');
        const tplPane = root.querySelector('#mt-tpl-pane');
        const snPane = root.querySelector('#mt-snippets-pane');

        const getMeta = () => meta.find((m) => m.key === activeKey) || meta[0];

        const syncSnippetInputs = () => {
          root.querySelectorAll('[data-sn]').forEach((el) => {
            el.value = snippetDraft[el.dataset.sn] ?? defaultSnippets[el.dataset.sn] ?? '';
          });
        };
        const readSnippetInputs = () => {
          root.querySelectorAll('[data-sn]').forEach((el) => {
            snippetDraft[el.dataset.sn] = el.value;
          });
        };

        const updatePreview = () => {
          if (activeKey === '__snippets__') return;
          const txt = editor.value || '';
          draft[activeKey] = txt;
          const sample = buildDynamicSample(activeKey);
          preview.textContent = txt.replace(/\{([A-Za-z0-9_]+)\}/g, (match, name) => (
            Object.prototype.hasOwnProperty.call(sample, name) ? String(sample[name]) : match
          ));
        };

        const renderTab = () => {
          root.querySelectorAll('[data-mt-key]').forEach((b) => {
            const k = b.dataset.mtKey;
            const on = k === activeKey;
            if (k === '__snippets__') {
              b.className = on
                ? 'px-3 py-1.5 rounded-xl font-bold transition bg-amber-500 text-white'
                : 'px-3 py-1.5 rounded-xl font-bold transition bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100';
            } else {
              b.className = on
                ? 'px-3 py-1.5 rounded-xl font-bold transition theme-accent-btn'
                : 'px-3 py-1.5 rounded-xl font-bold transition bg-slate-100 text-slate-700 hover:bg-slate-200';
            }
          });
          if (activeKey === '__snippets__') {
            tplPane.classList.add('hidden');
            snPane.classList.remove('hidden');
            syncSnippetInputs();
            return;
          }
          snPane.classList.add('hidden');
          tplPane.classList.remove('hidden');
          const m = getMeta();
          descEl.textContent = m.desc;
          varsBox.innerHTML = m.vars.map(([tok, lbl]) => `
            <button type="button" data-mt-tok="${esc(tok)}" class="px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-[11px] font-bold transition" title="${esc(lbl)}">
              <span class="font-mono">${esc(tok)}</span> <span class="font-normal theme-accent-text/80">(${esc(lbl)})</span>
            </button>
          `).join('');
          varsBox.querySelectorAll('[data-mt-tok]').forEach((b) => {
            b.addEventListener('click', () => {
              const tok = b.dataset.mtTok;
              const start = editor.selectionStart ?? editor.value.length;
              const end = editor.selectionEnd ?? editor.value.length;
              editor.value = editor.value.slice(0, start) + tok + editor.value.slice(end);
              editor.focus();
              editor.selectionStart = editor.selectionEnd = start + tok.length;
              updatePreview();
            });
          });
          editor.value = draft[activeKey] || defaults[activeKey] || '';
          updatePreview();
        };

        const applyPreset = (style, label) => {
          confirmModal({
            title: `Áp dụng bộ mẫu "${label}"?`,
            message: `Toàn bộ 5 mẫu tin nhắn đang soạn sẽ chuyển sang văn phong "${label}". Bạn vẫn có thể sửa thêm rồi bấm "Lưu tất cả mẫu tin".`,
            confirmText: 'Áp dụng',
            onConfirm: () => {
              const preset = global.Store.getMessageTemplatePreset(style);
              Object.keys(preset).forEach((k) => { draft[k] = preset[k]; });
              renderTab();
              showToast(`Đã áp dụng bộ mẫu "${label}". Hãy bấm Lưu để áp dụng chính thức.`, 'info');
            }
          });
        };

        root.querySelector('#mt-preset-student')?.addEventListener('click', () => applyPreset('student', 'Gửi HS & Nhóm lớp'));
        root.querySelector('#mt-preset-parent')?.addEventListener('click', () => applyPreset('parent', 'Gửi Phụ huynh'));

        root.querySelectorAll('[data-mt-key]').forEach((b) => {
          b.addEventListener('click', () => {
            if (activeKey === '__snippets__') readSnippetInputs();
            else draft[activeKey] = editor.value;
            activeKey = b.dataset.mtKey;
            renderTab();
          });
        });
        editor.addEventListener('input', updatePreview);
        root.querySelectorAll('[data-sn]').forEach((el) => {
          el.addEventListener('input', () => { snippetDraft[el.dataset.sn] = el.value; });
        });

        root.querySelector('#mt-reset-one')?.addEventListener('click', () => {
          const m = getMeta();
          confirmModal({
            title: `Khôi phục mẫu mặc định "${m.title}"?`,
            message: 'Nội dung mẫu này sẽ quay về văn phong chuẩn ban đầu.',
            confirmText: 'Khôi phục',
            onConfirm: () => {
              draft[activeKey] = defaults[activeKey];
              editor.value = draft[activeKey];
              updatePreview();
              showToast(`Đã khôi phục mẫu mặc định "${m.title}".`, 'info');
            }
          });
        });

        root.querySelector('#mt-reset-snippets')?.addEventListener('click', () => {
          confirmModal({
            title: 'Khôi phục mặc định nội dung các thẻ {}?',
            message: 'Toàn bộ tiêu đề Vắng/Muộn, câu đủ sĩ số, nhãn bài học và khối chuyển khoản sẽ quay về mặc định.',
            confirmText: 'Khôi phục',
            onConfirm: () => {
              Object.keys(defaultSnippets).forEach((k) => { snippetDraft[k] = defaultSnippets[k]; });
              syncSnippetInputs();
              showToast('Đã khôi phục mặc định nội dung thẻ {}.', 'info');
            }
          });
        });

        root.querySelector('#mt-cancel')?.addEventListener('click', close);
        root.querySelector('#mt-save')?.addEventListener('click', () => {
          if (activeKey === '__snippets__') readSnippetInputs();
          else draft[activeKey] = editor.value;
          confirmModal({
            title: 'Lưu tất cả mẫu tin nhắn Zalo & thẻ {}?',
            message: 'Các mẫu tin nhắn và nội dung thẻ {} mới sẽ được áp dụng ngay cho toàn bộ chức năng gửi Zalo và đồng bộ lên Cloud.',
            confirmText: 'Lưu mẫu tin',
            onConfirm: () => {
              global.Store.saveMessageTemplates(draft);
              global.Store.saveMessageSnippets(snippetDraft);
              showToast('Đã lưu mẫu tin nhắn & nội dung thẻ {}!');
              close();
            }
          });
        });

        renderTab();
      }
    });
  }

  // ===== POPUP BÁO ĐỔI GIỜ / LỊCH DẠY BÙ NHÓM (GỬI ZALO 1 CHẠM) =====
  function openRescheduleGroupModal(groupCode, presetDateIso = '', presetSlot = '') {
    const grp = global.Store.getGroup(groupCode);
    if (!grp) return;
    const slots = global.Store.data.timeSlots || [];
    let oldIso = presetDateIso || isoToday(0);
    let oldSlot = presetSlot || grp.defaultSlot || slots[0] || '';
    if (!presetDateIso) {
      for (let off = 0; off <= 14; off++) {
        const sc = global.Store.getScheduledGroupsForOffset(off);
        const found = (sc.items || []).find((it) => it.group.code === groupCode && !it.todaySession && !it.offRecord);
        if (found) {
          oldIso = isoToday(off);
          oldSlot = found.defaultSlot || oldSlot;
          break;
        }
      }
    }
    const newIsoDefault = isoToday(1);
    const buildMsg = (dOld, slOld, dNew, slNew, reason) => global.Store.renderMessageTemplate('reschedule_group', {
      TenNhom: grp.name,
      TenNhomHoa: grp.name.toUpperCase(),
      NgayCu: dOld,
      KhungGioCuText: slOld ? ` (${slOld})` : '',
      NgayMoi: dNew,
      KhungGioMoiText: slNew ? ` (${slNew})` : '',
      LyDoText: reason ? ` do ${reason}` : ''
    });

    openModal({
      title: `Đổi giờ / Lịch dạy bù — ${grp.name}`,
      size: 'md',
      bodyHtml: `
        <div class="space-y-3 text-xs">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div class="p-2.5 rounded-xl bg-rose-50/60 border border-rose-200 space-y-1.5">
              <div class="font-bold text-rose-800">Lịch cũ (chuyển đi)</div>
              <input id="rs-old-date" type="date" value="${esc(oldIso)}" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold" />
              <select id="rs-old-slot" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold">
                ${[...new Set([oldSlot, ...slots].filter(Boolean))].map((sl) => `<option value="${esc(sl)}" ${sl === oldSlot ? 'selected' : ''}>${esc(sl)}</option>`).join('')}
              </select>
            </div>
            <div class="p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-1.5">
              <div class="font-bold text-emerald-800">Lịch mới (chuyển sang)</div>
              <input id="rs-new-date" type="date" value="${esc(newIsoDefault)}" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold" />
              <select id="rs-new-slot" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold">
                ${[...new Set([oldSlot, ...slots].filter(Boolean))].map((sl) => `<option value="${esc(sl)}" ${sl === oldSlot ? 'selected' : ''}>${esc(sl)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Lý do đổi lịch (tùy chọn)</label>
            <input id="rs-reason" placeholder="VD: trùng lịch thi trường, nghỉ lễ..." class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
          </div>
          <label class="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input type="checkbox" id="rs-mark-old-off" checked class="accent-indigo-600" />
            <span>Tự động đánh dấu buổi cũ trên TKB là <b>Nghỉ / Chuyển ca</b> (không tính tiền buổi cũ)</span>
          </label>
          <div>
            <label class="block font-bold text-slate-600 mb-1">Tin nhắn thông báo gửi nhóm Zalo:</label>
            <textarea id="rs-msg" rows="7" class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50/50 text-xs leading-relaxed"></textarea>
          </div>
        </div>
      `,
      footerHtml: `
        <div class="mr-auto flex flex-wrap gap-1.5">
          <button type="button" id="rs-copy" class="btn-soft">Copy tin</button>
          ${grp.zaloGroupUrl ? `<button type="button" id="rs-copy-zalo" class="px-3 h-9 rounded-[10px] bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold">Copy & Mở nhóm Zalo</button>` : ''}
        </div>
        <button type="button" id="rs-close" class="btn-secondary">Đóng</button>
        <button type="button" id="rs-save" class="btn-primary">Xác nhận đổi lịch</button>
      `,
      onMount: (root, close) => {
        const refresh = () => {
          const dOld = isoToVN(root.querySelector('#rs-old-date').value || oldIso);
          const slOld = root.querySelector('#rs-old-slot').value;
          const dNew = isoToVN(root.querySelector('#rs-new-date').value || newIsoDefault);
          const slNew = root.querySelector('#rs-new-slot').value;
          const reason = root.querySelector('#rs-reason').value.trim();
          root.querySelector('#rs-msg').value = buildMsg(dOld, slOld, dNew, slNew, reason);
        };
        ['#rs-old-date', '#rs-old-slot', '#rs-new-date', '#rs-new-slot', '#rs-reason'].forEach((id) => {
          root.querySelector(id)?.addEventListener('input', refresh);
          root.querySelector(id)?.addEventListener('change', refresh);
        });
        refresh();
        root.querySelector('#rs-copy')?.addEventListener('click', () => {
          copyText(root.querySelector('#rs-msg').value).then(() => showToast('Đã copy tin báo đổi lịch!'));
        });
        root.querySelector('#rs-copy-zalo')?.addEventListener('click', () => {
          copyText(root.querySelector('#rs-msg').value).then(() => {
            showToast(`Đã copy tin & mở nhóm Zalo ${grp.name}!`);
            window.open(grp.zaloGroupUrl, '_blank', 'noopener');
          });
        });
        root.querySelector('#rs-close')?.addEventListener('click', close);
        root.querySelector('#rs-save')?.addEventListener('click', () => {
          const dOld = isoToVN(root.querySelector('#rs-old-date').value || oldIso);
          const slOld = root.querySelector('#rs-old-slot').value;
          const dNew = isoToVN(root.querySelector('#rs-new-date').value || newIsoDefault);
          const slNew = root.querySelector('#rs-new-slot').value;
          const markOff = root.querySelector('#rs-mark-old-off')?.checked;
          if (markOff) {
            global.Store.markGroupSessionOff(groupCode, dOld, slOld, `Chuyển sang ${dNew} (${slNew})`);
          }
          copyText(root.querySelector('#rs-msg').value).catch(() => {});
          close();
          showToast(`Đã ghi nhận đổi lịch ${grp.name} sang ${dNew} & copy sẵn tin nhắn!`);
        });
      }
    });
  }

  // ===== SỔ ĐẦU BÀI — SO SÁNH TIẾN ĐỘ BÀI DẠY CÁC NHÓM CÙNG KHỐI =====
  function openCurriculumProgressModal() {
    const groups = global.Store.data.groups || [];
    const grades = [...new Set(groups.map((g) => g.grade))].sort((a, b) => b - a);
    const sessionsAll = global.Store.data.sessions || [];

    openModal({
      title: 'Sổ đầu bài — So sánh tiến độ các nhóm cùng khối',
      size: 'lg',
      bodyHtml: `
        <div class="space-y-4 text-xs">
          <p class="text-slate-500">Đối chiếu nhanh số buổi đã dạy và 3 bài học gần nhất của từng nhóm cùng khối để giữ đồng đều giáo án.</p>
          ${grades.map((gr) => {
            const list = groups.filter((g) => g.grade === gr);
            return `
              <div class="space-y-2">
                <div class="ios27-section-label"><span>Khối ${gr}</span><span class="font-semibold opacity-75 normal-case tracking-normal">${list.length} nhóm</span></div>
                <div class="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  ${list.map((g) => {
                    const gSess = sessionsAll.filter((s) => s.groupCode === g.code).slice().sort((a, b) => (b.sessionNumber || 0) - (a.sessionNumber || 0));
                    const recent3 = gSess.slice(0, 3);
                    const prog = global.Store.getGroupPeriodProgress(g.code);
                    const activeP = prog.find((p) => p.remainingSessions > 0) || prog[prog.length - 1];
                    return `
                      <div style="--card-tint: ${g.color || '#0d9488'};" class="glass-tint-card p-3 space-y-2">
                        <div class="flex items-center justify-between gap-2">
                          <span class="font-bold text-sm text-slate-900 inline-flex items-center gap-2">
                            <span class="ios27-group-badge !w-8 !h-8 !rounded-[10px] !text-[11px] tabular-nums" style="--grp-color:${g.color}">${esc(g.code)}</span>
                            <span>${esc(g.name)}</span>
                          </span>
                          <span class="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 font-bold text-[11px] tabular-nums">${gSess.length} buổi</span>
                        </div>
                        ${activeP ? `<div class="text-[11px] text-slate-500 tabular-nums">${esc(activeP.name)}: <b class="text-slate-800">${activeP.taughtSessions}/${activeP.plannedSessions} buổi</b></div>` : ''}
                        <div class="space-y-1.5 pt-1.5 border-t border-slate-200/70">
                          ${recent3.length === 0 ? '<div class="text-slate-400 italic">Chưa có buổi dạy nào.</div>' : recent3.map((s) => `
                            <div data-cur-open-sess="${esc(s.id)}" class="p-2.5 rounded-2xl bg-white/85 border border-slate-200/70 hover:border-teal-300 cursor-pointer transition ios27-spring">
                              <div class="flex items-center justify-between gap-1 text-[10.5px] text-slate-500 font-bold tabular-nums">
                                <span>Buổi ${s.sessionNumber} · ${esc(s.dateStr)}</span>
                                <span class="inline-flex items-center gap-1.5 shrink-0">
                                  ${s.materialLink ? `<a href="${esc(s.materialLink)}" target="_blank" rel="noopener" class="text-teal-700 hover:underline">Tài liệu ↗</a>` : ''}
                                  <span class="ios-chevron !text-xs">›</span>
                                </span>
                              </div>
                              <div class="text-[12px] font-semibold ${s.lessonTopic ? 'text-slate-800' : 'text-slate-400 italic'} mt-0.5">${esc(s.lessonTopic || 'Chạm để ghi tên bài...')}</div>
                            </div>
                          `).join('')}
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `,
      footerHtml: `<button type="button" id="cur-close" class="btn-primary !rounded-full">Đóng</button>`,
      onMount: (root, close) => {
        root.querySelector('#cur-close')?.addEventListener('click', close);
        root.querySelectorAll('[data-cur-open-sess]').forEach((el) => {
          el.addEventListener('click', (e) => {
            if (e.target.closest('a')) return;
            const sid = el.dataset.curOpenSess;
            if (!sid) return;
            close();
            openAttendanceModal(sid);
          });
        });
      }
    });
  }

  // ===== DANH SÁCH HỌC SINH HỌC THỬ / CHỜ XẾP LỚP =====
  function openTrialStudentsModal() {
    const groups = global.Store.data.groups || [];
    const renderBody = () => {
      const list = global.Store.data.trialStudents || [];
      return `
        <div class="space-y-3.5 text-xs">
          <form id="tr-add-form" style="--card-tint: #d97706;" class="glass-tint-card p-3 grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
            <div class="sm:col-span-3"><label class="block text-[11px] font-bold text-slate-700 mb-0.5">Họ tên HS *</label><input name="fullName" required placeholder="Nguyễn Văn A" class="w-full h-9 px-3 rounded-full border border-slate-200 bg-white text-xs font-bold" /></div>
            <div class="sm:col-span-2"><label class="block text-[11px] font-bold text-slate-700 mb-0.5">SĐT / Zalo</label><input name="phone" placeholder="09..." class="w-full h-9 px-3 rounded-full border border-slate-200 bg-white text-xs" /></div>
            <div class="sm:col-span-2">
              <label class="block text-[11px] font-bold text-slate-700 mb-0.5">Nhóm dự kiến</label>
              <select name="targetGroup" class="w-full h-9 px-3 rounded-full border border-slate-200 bg-white text-xs font-bold">
                ${groups.map((g) => `<option value="${esc(g.code)}">${esc(g.name)}</option>`).join('')}
              </select>
            </div>
            <div class="sm:col-span-2"><label class="block text-[11px] font-bold text-slate-700 mb-0.5">Ngày học thử</label><input name="trialDateIso" type="date" value="${esc(isoToday(0))}" class="w-full h-9 px-3 rounded-full border border-slate-200 bg-white text-[11px] font-bold" /></div>
            <div class="sm:col-span-3 flex gap-1.5">
              <input name="note" placeholder="Ghi chú..." class="flex-1 min-w-0 h-9 px-3 rounded-full border border-slate-200 bg-white text-xs" />
              <button type="submit" class="h-9 px-3.5 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0">+ Thêm</button>
            </div>
          </form>

          ${list.length === 0 ? '<div class="ios-inset-list p-6 text-sm text-slate-400 text-center">Chưa có học sinh học thử / chờ xếp lớp nào.</div>' : `
            <div class="ios-inset-list">
              ${list.map((t, i) => `
                <div class="ios-debt-row space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <div class="min-w-0">
                      <div class="font-bold text-[15px] text-slate-900 truncate">${i + 1}. ${esc(t.fullName)}</div>
                      <div class="text-[11px] text-slate-500 mt-0.5">Ngày thử: <b class="text-slate-700">${esc(t.trialDate)}</b> · Dự kiến: <b class="text-teal-700">${esc(t.targetGroup || '—')}</b>${t.note ? ` · ${esc(t.note)}` : ''}</div>
                    </div>
                    ${t.phone ? `<span class="px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-700 text-[11px] font-bold shrink-0 tabular-nums">${esc(t.phone)}</span>` : ''}
                  </div>
                  <div class="grid grid-cols-3 gap-1.5 w-full">
                    <select data-tr-grp="${esc(t.id)}" class="h-8 px-2.5 rounded-full border border-slate-200 bg-white text-xs font-bold w-full">
                      ${groups.map((g) => `<option value="${esc(g.code)}" ${g.code === t.targetGroup ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}
                    </select>
                    <button type="button" data-tr-convert="${esc(t.id)}" data-tr-name="${esc(t.fullName)}" class="h-8 px-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center w-full truncate">✓ Chính thức</button>
                    <button type="button" data-tr-del="${esc(t.id)}" class="h-8 px-2.5 rounded-full bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-700 text-xs font-bold inline-flex items-center justify-center w-full">Xóa</button>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      `;
    };

    openModal({
      title: 'Danh sách Học thử & Chờ xếp lớp',
      size: 'lg',
      bodyHtml: `<div id="tr-root">${renderBody()}</div>`,
      onMount: (root) => {
        const rerender = () => {
          root.querySelector('#tr-root').innerHTML = renderBody();
          bind();
        };
        const bind = () => {
          root.querySelector('#tr-add-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const rec = global.Store.addTrialStudent({
              fullName: fd.get('fullName'),
              phone: fd.get('phone'),
              targetGroup: fd.get('targetGroup'),
              trialDate: isoToVN(fd.get('trialDateIso') || isoToday(0)),
              note: fd.get('note')
            });
            if (rec) { showToast(`Đã thêm "${rec.fullName}" vào danh sách học thử!`); rerender(); }
          });
          root.querySelectorAll('[data-tr-convert]').forEach((b) => b.addEventListener('click', () => {
            const id = b.dataset.trConvert;
            const name = b.dataset.trName;
            const grpCode = root.querySelector(`[data-tr-grp="${id}"]`)?.value || (groups[0] && groups[0].code);
            confirmModal({
              title: `Chuyển "${name}" thành HS chính thức?`,
              message: `Học sinh sẽ được thêm chính thức vào nhóm ${grpCode} và xóa khỏi danh sách học thử.`,
              confirmText: 'Chuyển vào nhóm',
              onConfirm: () => {
                const st = global.Store.convertTrialToStudent(id, grpCode);
                if (st) { showToast(`Đã chuyển "${name}" vào nhóm ${grpCode}!`); rerender(); }
              }
            });
          }));
          root.querySelectorAll('[data-tr-del]').forEach((b) => b.addEventListener('click', () => {
            global.Store.deleteTrialStudent(b.dataset.trDel);
            showToast('Đã xóa khỏi danh sách học thử.', 'info');
            rerender();
          }));
        };
        bind();
      }
    });
  }

  // ===== BÁO CÁO TỔNG KẾT THÁNG 1 CHẠM =====
  function openMonthlyReportModal() {
    const now = new Date();
    const months = [];
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        label: `Tháng ${d.getMonth() + 1}/${d.getFullYear()}`
      });
    }
    let selectedMonth = months[0].key;
    const canRev = global.Store.canViewRevenue();

    const buildText = (rep, mLabel) => {
      const lines = [
        `BÁO CÁO TỔNG KẾT ${mLabel.toUpperCase()} — NĂM HỌC ${global.Store.data.termName}`,
        `- Số buổi đã dạy: ${rep.sessionsCount} buổi`,
        `- Tỷ lệ chuyên cần trung bình: ${rep.attendanceRate}%`,
        `- Học sinh nhập học mới: ${rep.newStudentsCount} em · Nghỉ học: ${rep.droppedStudentsCount} em`
      ];
      if (canRev && rep.revenueTotal !== null) {
        const netReal = (Number(rep.revenueTotal) || 0) - (Number(rep.expenseTotal) || 0);
        lines.push(
          `- Thực thu học phí (${rep.paymentCount} giao dịch): ${global.Store.formatMoney(rep.revenueTotal)}`,
          `  · Tiền mặt: ${global.Store.formatMoney(rep.revenueCash)}`,
          `  · Chuyển khoản: ${global.Store.formatMoney(rep.revenueTransfer)}`,
          `- Tổng chi phí lớp học: ${global.Store.formatMoney(rep.expenseTotal)}`,
          `- Thực thu ròng (Thực thu − Chi phí): ${global.Store.formatMoney(netReal)}`
        );
      }
      return lines.join('\n');
    };

    const renderBody = () => {
      const mObj = months.find((m) => m.key === selectedMonth) || months[0];
      const rep = global.Store.getMonthlyReport(selectedMonth);
      return `
        <div class="space-y-3.5 text-xs">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <select id="mr-month" class="w-full sm:w-auto h-9 px-3.5 rounded-full border border-slate-200 bg-white text-xs font-bold text-slate-800">
              ${months.map((m) => `<option value="${esc(m.key)}" ${m.key === selectedMonth ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}
            </select>
            <div class="grid grid-cols-3 gap-1.5 w-full sm:w-auto">
              <button type="button" id="mr-png" class="h-9 px-3 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-xs font-bold inline-flex items-center justify-center w-full truncate">Ảnh PNG</button>
              <button type="button" id="mr-pdf" class="h-9 px-3 rounded-full bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold inline-flex items-center justify-center w-full truncate">PDF / In</button>
              <button type="button" id="mr-copy" class="h-9 px-3 rounded-full theme-accent-btn text-white text-xs font-bold inline-flex items-center justify-center w-full truncate">Copy</button>
            </div>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
            <div style="--card-tint: #6366f1;" class="glass-tint-card p-3"><div class="text-[11px] text-indigo-800 font-semibold">Buổi đã dạy</div><div class="text-xl font-bold text-indigo-950 mt-0.5">${rep.sessionsCount}</div></div>
            <div style="--card-tint: #059669;" class="glass-tint-card p-3"><div class="text-[11px] text-emerald-800 font-semibold">Chuyên cần TB</div><div class="text-xl font-bold text-emerald-700 mt-0.5">${rep.attendanceRate}%</div></div>
            <div style="--card-tint: #0284c7;" class="glass-tint-card p-3"><div class="text-[11px] text-sky-800 font-semibold">HS mới vào</div><div class="text-xl font-bold text-sky-700 mt-0.5">+${rep.newStudentsCount}</div></div>
            <div style="--card-tint: #e11d48;" class="glass-tint-card p-3"><div class="text-[11px] text-rose-700 font-semibold">HS nghỉ học</div><div class="text-xl font-bold text-rose-600 mt-0.5">${rep.droppedStudentsCount}</div></div>
          </div>
          ${canRev && rep.revenueTotal !== null ? `
            <div style="--card-tint: #059669;" class="glass-tint-card p-3.5 space-y-2.5 tabular-nums">
              <div class="font-bold text-emerald-950 text-xs">Tổng hợp tài chính ${esc(mObj.label)} (Thực thu)</div>
              <div class="grid grid-cols-2 gap-2.5">
                <div class="p-2.5 rounded-2xl bg-white/90 border border-emerald-200/80">
                  <div class="text-[11px] text-slate-500">Thực thu (${rep.paymentCount} GD)</div>
                  <div class="text-sm font-bold text-emerald-700 mt-0.5">${global.Store.formatMoney(rep.revenueTotal)}</div>
                </div>
                <div class="p-2.5 rounded-2xl bg-white/90 border border-teal-200/80">
                  <div class="text-[11px] text-slate-500">Thực thu ròng</div>
                  <div class="text-sm font-bold theme-accent-text mt-0.5">${global.Store.formatMoney((Number(rep.revenueTotal) || 0) - (Number(rep.expenseTotal) || 0))}</div>
                </div>
                <div class="text-[11px] text-slate-600">Tiền mặt: <b>${global.Store.formatMoney(rep.revenueCash)}</b> · CK: <b>${global.Store.formatMoney(rep.revenueTransfer)}</b></div>
                <div>Tổng chi phí: <b class="text-rose-600">${global.Store.formatMoney(rep.expenseTotal)}</b></div>
              </div>
            </div>
          ` : ''}
        </div>
      `;
    };

    openModal({
      title: 'Báo cáo tổng kết tháng',
      size: 'md',
      bodyHtml: `<div id="mr-root">${renderBody()}</div>`,
      onMount: (root) => {
        const bind = () => {
          root.querySelector('#mr-month')?.addEventListener('change', (e) => {
            selectedMonth = e.target.value;
            root.querySelector('#mr-root').innerHTML = renderBody();
            bind();
          });
          root.querySelector('#mr-copy')?.addEventListener('click', () => {
            const mObj = months.find((m) => m.key === selectedMonth) || months[0];
            const rep = global.Store.getMonthlyReport(selectedMonth);
            copyText(buildText(rep, mObj.label)).then(() => showToast(`Đã copy báo cáo ${mObj.label}!`));
          });
          root.querySelector('#mr-png')?.addEventListener('click', () => {
            const mObj = months.find((m) => m.key === selectedMonth) || months[0];
            const rep = global.Store.getMonthlyReport(selectedMonth);
            openPngExportPreviewModal({
              title: `Ảnh Báo cáo tổng kết ${mObj.label}`,
              filename: `BaoCaoThang_${selectedMonth}.png`,
              draw: (canvas, th) => {
                const W = 820;
                const H = canRev && rep.revenueTotal !== null ? 545 : 350;
                const ctx = initHiDpiCanvas(canvas, W, H);
                drawPosterHeader(ctx, W, th, {
                  badge: 'TỔNG KẾT HOẠT ĐỘNG THÁNG',
                  title: `BÁO CÁO ${mObj.label.toUpperCase()}`,
                  subtitle: `${getBrandName()}  ·  Năm học ${global.Store.data.termName}  ·  Ngày xuất: ${isoToVN(isoToday(0))}`,
                  height: 130
                });

                const cards = [
                  { label: 'Buổi đã dạy', val: String(rep.sessionsCount), bg: '#f8fafc', fg: '#0f172a', bd: '#cbd5e1' },
                  { label: 'Chuyên cần TB', val: `${rep.attendanceRate}%`, bg: '#ecfdf5', fg: '#047857', bd: '#a7f3d0' },
                  { label: 'HS mới vào', val: `+${rep.newStudentsCount}`, bg: '#eff6ff', fg: '#1d4ed8', bd: '#bfdbfe' },
                  { label: 'HS nghỉ học', val: String(rep.droppedStudentsCount), bg: '#fff1f2', fg: '#be123c', bd: '#fecdd3' }
                ];
                const bw = (W - 72 - 36) / 4;
                cards.forEach((c, i) => {
                  const bx = 36 + i * (bw + 12);
                  drawRoundedBox(ctx, bx, 152, bw, 92, 14, c.bg, c.bd, 1.5, true);
                  ctx.fillStyle = '#64748b';
                  ctx.font = '700 13px "Be Vietnam Pro", system-ui, sans-serif';
                  ctx.fillText(c.label, bx + 16, 180);
                  ctx.fillStyle = c.fg;
                  ctx.font = '700 30px "Be Vietnam Pro", system-ui, sans-serif';
                  ctx.fillText(c.val, bx + 16, 222);
                });

                if (canRev && rep.revenueTotal !== null) {
                  drawRoundedBox(ctx, 36, 264, W - 72, 206, 16, th.softBg, th.softBd, 1.5, true);
                  ctx.fillStyle = th.accentDark;
                  ctx.font = '700 17px "Be Vietnam Pro", system-ui, sans-serif';
                  ctx.fillText(`TỔNG HỢP TÀI CHÍNH ${mObj.label.toUpperCase()}`, 56, 298);

                  const netReal = (Number(rep.revenueTotal) || 0) - (Number(rep.expenseTotal) || 0);
                  const lines = [
                    [`Thực thu học phí (${rep.paymentCount} GD):`, global.Store.formatMoney(rep.revenueTotal), '#047857'],
                    ['   · Tiền mặt / Chuyển khoản:', `${global.Store.formatMoney(rep.revenueCash)}  /  ${global.Store.formatMoney(rep.revenueTransfer)}`, '#475569'],
                    ['Tổng chi phí lớp học:', global.Store.formatMoney(rep.expenseTotal), '#be123c'],
                    ['Thực thu ròng (Thực thu − Chi phí):', global.Store.formatMoney(netReal), th.accentDark]
                  ];
                  lines.forEach(([k, v, col], idx) => {
                    const ly = 334 + idx * 28;
                    ctx.fillStyle = '#334155';
                    ctx.font = '600 15px "Be Vietnam Pro", system-ui, sans-serif';
                    ctx.fillText(k, 56, ly);
                    ctx.fillStyle = col;
                    ctx.font = '700 16px "Be Vietnam Pro", system-ui, sans-serif';
                    ctx.fillText(v, 385, ly);
                  });
                }

                drawPosterFooter(ctx, W, H, th, `Báo cáo tổng kết — ${getBrandName()}`);
              }
            });
          });
          root.querySelector('#mr-pdf')?.addEventListener('click', () => {
            const mObj = months.find((m) => m.key === selectedMonth) || months[0];
            const rep = global.Store.getMonthlyReport(selectedMonth);
            const html = `
              <div class="doc-head">
                <h1>BÁO CÁO TỔNG KẾT ${esc(mObj.label.toUpperCase())}</h1>
                <p>${esc(getBrandName())} · Năm học ${esc(global.Store.data.termName)} · Ngày xuất: ${esc(isoToVN(isoToday(0)))}</p>
              </div>
              <table>
                <thead><tr><th style="text-align:left">Chỉ tiêu</th><th style="text-align:right">Kết quả</th></tr></thead>
                <tbody>
                  <tr><td>Số buổi đã dạy trong tháng</td><td style="text-align:right"><b>${rep.sessionsCount} buổi</b></td></tr>
                  <tr><td>Tỷ lệ chuyên cần trung bình</td><td style="text-align:right"><b>${rep.attendanceRate}%</b></td></tr>
                  <tr><td>Học sinh nhập học mới</td><td style="text-align:right"><b>+${rep.newStudentsCount} em</b></td></tr>
                  <tr><td>Học sinh nghỉ học</td><td style="text-align:right"><b>${rep.droppedStudentsCount} em</b></td></tr>
                  ${canRev && rep.revenueTotal !== null ? `
                    <tr><td><b>Thực thu học phí (${rep.paymentCount} giao dịch)</b></td><td style="text-align:right;color:#047857"><b>${esc(global.Store.formatMoney(rep.revenueTotal))}</b></td></tr>
                    <tr><td>— Trong đó Tiền mặt / Chuyển khoản</td><td style="text-align:right">${esc(global.Store.formatMoney(rep.revenueCash))} / ${esc(global.Store.formatMoney(rep.revenueTransfer))}</td></tr>
                    <tr><td>Tổng chi phí lớp học</td><td style="text-align:right;color:#be123c"><b>${esc(global.Store.formatMoney(rep.expenseTotal))}</b></td></tr>
                    <tr><td><b>Thực thu ròng (Thực thu − Chi phí)</b></td><td style="text-align:right;color:#1e3a8a"><b>${esc(global.Store.formatMoney((Number(rep.revenueTotal) || 0) - (Number(rep.expenseTotal) || 0)))}</b></td></tr>
                  ` : ''}
                </tbody>
              </table>
            `;
            openA4PrintWindow(`Báo cáo ${mObj.label}`, html, false);
          });
        };
        bind();
      }
    });
  }

  // ===== POPUP THÔNG BÁO / NHẮC LỊCH HỌC CỦA NHÓM (BUỔI SẮP TỚI HOẶC LỊCH CỐ ĐỊNH CẢ TUẦN) =====
  function openScheduleReminderModal(groupCode, presetDateIso = '', presetSlot = '') {
    const grp = global.Store.getGroup(groupCode);
    if (!grp) return;
    const slots = global.Store.data.timeSlots || [];
    let targetIso = presetDateIso || isoToday(0);
    let targetSlot = presetSlot || grp.defaultSlot || slots[0] || '';
    if (!presetDateIso) {
      for (let off = 0; off <= 14; off++) {
        const sc = global.Store.getScheduledGroupsForOffset(off);
        const found = (sc.items || []).find((it) => it.group.code === groupCode && !it.offRecord);
        if (found) {
          targetIso = isoToday(off);
          targetSlot = found.defaultSlot || targetSlot;
          break;
        }
      }
    }
    const dayNames = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
    const getDayLabel = (iso) => {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
      if (!m) return 'Hôm nay';
      const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
      return dayNames[dt.getDay()] || '';
    };
    const fullTkb = (global.Store.formatWeeklyScheduleLabel && grp.weeklySchedule && grp.weeklySchedule.length > 0)
      ? global.Store.formatWeeklyScheduleLabel(grp.weeklySchedule)
      : (grp.scheduleLabel || targetSlot || 'theo lịch lớp');

    let mode = 'next'; // 'next' | 'weekly'
    const buildMsg = (dIso, sl, noteTxt, linkTxt) => {
      if (mode === 'weekly') {
        const lines = [
          `THÔNG BÁO LỊCH HỌC CỐ ĐỊNH — ${grp.name.toUpperCase()}`,
          `Thầy gửi lại lịch học hàng tuần của ${grp.name} để các em và phụ huynh tiện theo dõi:`,
          `- Lịch học cố định: ${fullTkb}`
        ];
        if (noteTxt) lines.push(`- Lưu ý / Dặn dò: ${noteTxt}`);
        if (linkTxt) lines.push(`- Tài liệu học tập: ${linkTxt}`);
        lines.push('', 'Các em chú ý sắp xếp thời gian tham gia đầy đủ và đúng giờ nhé!');
        return lines.join('\n');
      }
      return global.Store.renderMessageTemplate('schedule_remind', {
        TenNhom: grp.name,
        TenNhomHoa: grp.name.toUpperCase(),
        Thu: getDayLabel(dIso),
        Ngay: isoToVN(dIso),
        KhungGioText: sl ? ` (${sl})` : '',
        DanDoText: noteTxt ? `\n- Dặn dò: ${noteTxt}` : '',
        TaiLieuText: linkTxt ? `\n- Tài liệu chuẩn bị: ${linkTxt}` : ''
      });
    };

    openModal({
      title: `Thông báo / Nhắc lịch học — ${grp.name}`,
      size: 'md',
      bodyHtml: `
        <div class="space-y-3 text-xs">
          <div class="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold w-full sm:w-auto">
            <button type="button" data-sr-mode="next" class="flex-1 sm:flex-none px-3 py-1.5 rounded-lg theme-accent-btn shadow-xs">Nhắc buổi sắp tới</button>
            <button type="button" data-sr-mode="weekly" class="flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-slate-600">Lịch cố định cả tuần</button>
          </div>

          <div id="sr-next-fields" class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Ngày học</label>
              <input id="sr-date" type="date" value="${esc(targetIso)}" class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold tabular-nums" />
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Khung giờ</label>
              <select id="sr-slot" class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold">
                ${[...new Set([targetSlot, ...slots].filter(Boolean))].map((sl) => `<option value="${esc(sl)}" ${sl === targetSlot ? 'selected' : ''}>${esc(sl)}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Dặn dò chuẩn bị (tùy chọn)</label>
              <input id="sr-note" placeholder="VD: Mang đề cương Chương 3, máy tính..." class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Link tài liệu (tùy chọn)</label>
              <input id="sr-link" placeholder="Link Google Drive / PDF..." class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
            </div>
          </div>

          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="font-bold text-slate-600">Nội dung tin nhắn gửi nhóm Zalo:</label>
              ${global.Store.isAdmin() ? `<button type="button" id="sr-edit-tpl" class="text-[11px] font-bold theme-accent-text hover:underline">⚙ Sửa mẫu tin</button>` : ''}
            </div>
            <textarea id="sr-msg" rows="7" class="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50/50 text-xs leading-relaxed font-medium text-slate-800"></textarea>
          </div>
        </div>
      `,
      footerHtml: `
        <button type="button" id="sr-close" class="btn-secondary">Đóng</button>
        <button type="button" id="sr-png" class="px-3 py-2 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-xs font-bold">Ảnh PNG Lịch học</button>
        <button type="button" id="sr-copy" class="${grp.zaloGroupUrl ? 'btn-soft' : 'btn-primary'}">Copy tin nhắc</button>
        ${grp.zaloGroupUrl ? `<button type="button" id="sr-copy-zalo" class="btn-primary">Copy & Mở nhóm Zalo</button>` : ''}
      `,
      onMount: (root, close) => {
        const refresh = () => {
          const dIso = root.querySelector('#sr-date')?.value || targetIso;
          const sl = root.querySelector('#sr-slot')?.value || targetSlot;
          const noteTxt = (root.querySelector('#sr-note')?.value || '').trim();
          const linkTxt = (root.querySelector('#sr-link')?.value || '').trim();
          root.querySelector('#sr-next-fields')?.classList.toggle('hidden', mode !== 'next');
          root.querySelectorAll('[data-sr-mode]').forEach((b) => {
            const on = b.dataset.srMode === mode;
            b.className = on
              ? 'flex-1 sm:flex-none px-3 py-1.5 rounded-lg theme-accent-btn shadow-xs'
              : 'flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-slate-600';
          });
          root.querySelector('#sr-msg').value = buildMsg(dIso, sl, noteTxt, linkTxt);
        };
        root.querySelectorAll('[data-sr-mode]').forEach((b) => b.addEventListener('click', () => {
          mode = b.dataset.srMode;
          refresh();
        }));
        ['#sr-date', '#sr-slot', '#sr-note', '#sr-link'].forEach((id) => {
          root.querySelector(id)?.addEventListener('input', refresh);
          root.querySelector(id)?.addEventListener('change', refresh);
        });
        refresh();
        root.querySelector('#sr-edit-tpl')?.addEventListener('click', () => {
          close();
          openMessageTemplatesModal('schedule_remind');
        });
        root.querySelector('#sr-close')?.addEventListener('click', close);
        root.querySelector('#sr-png')?.addEventListener('click', () => {
          const dIso = root.querySelector('#sr-date')?.value || targetIso;
          const sl = root.querySelector('#sr-slot')?.value || targetSlot;
          const noteTxt = (root.querySelector('#sr-note')?.value || '').trim();
          const linkTxt = (root.querySelector('#sr-link')?.value || '').trim();
          openPngExportPreviewModal({
            title: `Ảnh Thông báo lịch học — ${grp.name}`,
            filename: `LichHoc_${removeDiacritics(grp.code)}_${dIso}.png`,
            zaloGroupUrl: grp.zaloGroupUrl || '',
            draw: (canvas, th) => {
              const W = 820;
              const ctxTmp = canvas.getContext('2d');
              ctxTmp.font = '700 21px "Be Vietnam Pro", system-ui, sans-serif';
              const mainRaw = mode === 'weekly' ? fullTkb : `${getDayLabel(dIso)}, ngày ${isoToVN(dIso)}  ·  ${sl || ''}`;
              const mainLines = wrapCanvasText(ctxTmp, mainRaw, W - 116, 2);
              ctxTmp.font = '700 14px "Be Vietnam Pro", system-ui, sans-serif';
              const noteLines = noteTxt ? wrapCanvasText(ctxTmp, `Dặn dò: ${noteTxt}`, W - 108, 3) : [];
              const linkLines = linkTxt ? wrapCanvasText(ctxTmp, `Tài liệu: ${linkTxt}`, W - 108, 2) : [];
              const mainBoxH = 66 + mainLines.length * 30;
              const noteH = noteLines.length ? (22 + noteLines.length * 22) : 0;
              const linkH = linkLines.length ? (20 + linkLines.length * 20) : 0;
              const H = 156 + mainBoxH + 16 + (noteH ? noteH + 12 : 0) + (linkH ? linkH + 12 : 0) + 64;
              const ctx = initHiDpiCanvas(canvas, W, H);
              drawPosterHeader(ctx, W, th, {
                badge: mode === 'weekly' ? 'LỊCH HỌC CỐ ĐỊNH HÀNG TUẦN' : 'NHẮC LỊCH HỌC',
                title: grp.name.toUpperCase(),
                subtitle: `${getBrandName()}  ·  Năm học ${global.Store.data.termName}`,
                height: 136
              });

              let y = 156;
              drawRoundedBox(ctx, 36, y, W - 72, mainBoxH, 16, th.softBg, th.softBd, 2, true);
              ctx.fillStyle = th.accent;
              ctx.font = '700 13px "Be Vietnam Pro", system-ui, sans-serif';
              ctx.fillText(mode === 'weekly' ? 'THỜI KHÓA BIỂU CỐ ĐỊNH:' : 'THỜI GIAN BUỔI HỌC SẮP TỚI:', 58, y + 32);

              ctx.fillStyle = '#0f172a';
              ctx.font = '700 22px "Be Vietnam Pro", system-ui, sans-serif';
              mainLines.forEach((ln, idx) => ctx.fillText(ln, 58, y + 66 + idx * 30));
              y += mainBoxH + 16;

              if (noteLines.length) {
                drawRoundedBox(ctx, 36, y, W - 72, noteH, 12, '#fffbeb', '#fde68a', 1.5);
                ctx.fillStyle = '#92400e';
                ctx.font = '700 14px "Be Vietnam Pro", system-ui, sans-serif';
                noteLines.forEach((ln, idx) => ctx.fillText(ln, 54, y + 24 + idx * 22));
                y += noteH + 12;
              }
              if (linkLines.length) {
                drawRoundedBox(ctx, 36, y, W - 72, linkH, 12, '#f8fafc', '#e2e8f0', 1.2);
                ctx.fillStyle = th.accent;
                ctx.font = '600 13px "Be Vietnam Pro", system-ui, sans-serif';
                linkLines.forEach((ln, idx) => ctx.fillText(ln, 54, y + 22 + idx * 20));
                y += linkH + 12;
              }

              drawPosterFooter(ctx, W, H, th, 'Các em chú ý mang đầy đủ vở, tài liệu và đến đúng giờ nhé!');
            }
          });
        });
        root.querySelector('#sr-copy')?.addEventListener('click', () => {
          copyText(root.querySelector('#sr-msg').value).then(() => {
            showToast(`Đã copy tin nhắc lịch học ${grp.name}!`);
            close();
          });
        });
        root.querySelector('#sr-copy-zalo')?.addEventListener('click', () => {
          copyText(root.querySelector('#sr-msg').value).then(() => {
            showToast(`Đã copy tin nhắc lịch & mở nhóm Zalo ${grp.name}!`);
            window.open(grp.zaloGroupUrl, '_blank', 'noopener');
            close();
          });
        });
      }
    });
  }

  // ===== GHI CHÚ NHANH 1 CHẠM CHO HỌC SINH =====
  function openQuickNoteModal(studentId) {
    const st = (global.Store.data.students || []).find((s) => s.id === studentId);
    if (!st) return;
    const presets = ['Đã hẹn đóng tuần sau', 'Yếu hình học', 'Mục tiêu 9+', 'Anh em ruột', 'Cần nhắc làm BTVN'];
    openModal({
      title: `Ghi chú nhanh — ${st.fullName}`,
      size: 'sm',
      bodyHtml: `
        <div class="space-y-3 text-xs">
          <div class="flex flex-wrap gap-1.5">
            ${presets.map((p) => `<button type="button" data-qn-preset="${esc(p)}" class="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold">${esc(p)}</button>`).join('')}
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Nội dung ghi chú (để trống để xóa)</label>
            <input id="qn-inp" value="${esc(st.note || '')}" placeholder="Nhập ghi chú ngắn về học sinh..." class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
        </div>
      `,
      footerHtml: `
        <button type="button" id="qn-cancel" class="btn-secondary">Đóng</button>
        <button type="button" id="qn-save" class="btn-primary">Lưu ghi chú</button>
      `,
      onMount: (root, close) => {
        const inp = root.querySelector('#qn-inp');
        root.querySelectorAll('[data-qn-preset]').forEach((b) => b.addEventListener('click', () => {
          inp.value = b.dataset.qnPreset;
          inp.focus();
        }));
        root.querySelector('#qn-cancel')?.addEventListener('click', close);
        const doSave = () => {
          global.Store.updateStudent(st.id, { note: String(inp.value || '').trim() });
          close();
          showToast('Đã lưu ghi chú học sinh!');
        };
        root.querySelector('#qn-save')?.addEventListener('click', doSave);
        inp?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); doSave(); } });
        setTimeout(() => inp?.focus(), 20);
      }
    });
  }

  // ===== BỘ GIAO DIỆN ẢNH PNG RETINA 2X + 6 BẢNG MÀU CHỌN 1 CHẠM =====
  const PNG_THEME_KEY = 'ql_png_theme_v1';
  const PNG_THEMES = [
    { id: 'royal',   name: 'Xanh Hoàng Gia', dot: '#2563eb', grad1: '#1e3a8a', grad2: '#4f46e5', accent: '#2563eb', accentDark: '#1e3a8a', softBg: '#eef2ff', softBd: '#c7d2fe', subText: '#dbeafe', badgeBg: 'rgba(255,255,255,0.18)', badgeText: '#fef08a', tableHead: '#1e3a8a' },
    { id: 'emerald', name: 'Ngọc Lục Bảo',   dot: '#059669', grad1: '#065f46', grad2: '#0d9488', accent: '#059669', accentDark: '#065f46', softBg: '#ecfdf5', softBd: '#a7f3d0', subText: '#d1fae5', badgeBg: 'rgba(255,255,255,0.18)', badgeText: '#fef08a', tableHead: '#065f46' },
    { id: 'violet',  name: 'Tím Thiên Hà',   dot: '#7c3aed', grad1: '#4c1d95', grad2: '#9333ea', accent: '#7c3aed', accentDark: '#5b21b6', softBg: '#f5f3ff', softBd: '#ddd6fe', subText: '#ede9fe', badgeBg: 'rgba(255,255,255,0.18)', badgeText: '#fde047', tableHead: '#5b21b6' },
    { id: 'sunset',  name: 'Hoàng Hôn Ấm',   dot: '#ea580c', grad1: '#9a3412', grad2: '#ea580c', accent: '#ea580c', accentDark: '#9a3412', softBg: '#fff7ed', softBd: '#fed7aa', subText: '#ffedd5', badgeBg: 'rgba(255,255,255,0.18)', badgeText: '#fef08a', tableHead: '#9a3412' },
    { id: 'crimson', name: 'Đỏ Đô Thanh Lịch', dot: '#be123c', grad1: '#881337', grad2: '#e11d48', accent: '#be123c', accentDark: '#881337', softBg: '#fff1f2', softBd: '#fecdd3', subText: '#ffe4e6', badgeBg: 'rgba(255,255,255,0.18)', badgeText: '#fef08a', tableHead: '#881337' },
    { id: 'slate',   name: 'Than Chì Tối Giản', dot: '#334155', grad1: '#0f172a', grad2: '#334155', accent: '#334155', accentDark: '#0f172a', softBg: '#f1f5f9', softBd: '#cbd5e1', subText: '#cbd5e1', badgeBg: 'rgba(255,255,255,0.16)', badgeText: '#bae6fd', tableHead: '#1e293b' }
  ];

  function getPngTheme() {
    let saved = 'royal';
    try { saved = localStorage.getItem(PNG_THEME_KEY) || 'royal'; } catch {}
    return PNG_THEMES.find((t) => t.id === saved) || PNG_THEMES[0];
  }

  function setPngTheme(id) {
    const found = PNG_THEMES.find((t) => t.id === id);
    if (!found) return getPngTheme();
    try { localStorage.setItem(PNG_THEME_KEY, found.id); } catch {}
    return found;
  }

  function renderPngThemeBar(activeId) {
    const cur = activeId || getPngTheme().id;
    return `
      <div class="png-theme-bar flex flex-wrap items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl bg-slate-100/90 border border-slate-200 text-[11px]">
        <span class="font-bold text-slate-600 mr-1">Màu ảnh:</span>
        ${PNG_THEMES.map((t) => {
          const on = t.id === cur;
          return `<button type="button" data-png-theme="${t.id}" title="${esc(t.name)}"
            class="inline-flex items-center gap-1 px-2 py-1 rounded-lg font-bold transition ${on ? 'bg-white text-slate-900 shadow-xs ring-2 ring-indigo-500' : 'text-slate-600 hover:bg-white/70'}">
            <span class="w-3 h-3 rounded-full inline-block shrink-0 border border-black/15" style="background:${t.dot}"></span>
            <span class="hidden sm:inline">${esc(t.name)}</span>
          </button>`;
        }).join('')}
      </div>
    `;
  }

  function bindPngThemeBar(container, onChange) {
    if (!container) return;
    container.querySelectorAll('[data-png-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const th = setPngTheme(btn.dataset.pngTheme);
        container.querySelectorAll('[data-png-theme]').forEach((b) => {
          const on = b.dataset.pngTheme === th.id;
          b.className = `inline-flex items-center gap-1 px-2 py-1 rounded-lg font-bold transition ${on ? 'bg-white text-slate-900 shadow-xs ring-2 ring-indigo-500' : 'text-slate-600 hover:bg-white/70'}`;
        });
        if (typeof onChange === 'function') onChange(th);
      });
    });
  }

  function initHiDpiCanvas(canvas, logicalW, logicalH) {
    const scale = 2; // Retina 2x siêu nét khi gửi Zalo & xem trên iPhone
    canvas.width = Math.round(logicalW * scale);
    canvas.height = Math.round(logicalH * scale);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, logicalW, logicalH);
    return ctx;
  }

  function traceRoundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r || 0, w / 2, h / 2);
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, w, h, rad);
    } else {
      ctx.moveTo(x + rad, y);
      ctx.lineTo(x + w - rad, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
      ctx.lineTo(x + w, y + h - rad);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
      ctx.lineTo(x + rad, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
      ctx.lineTo(x, y + rad);
      ctx.quadraticCurveTo(x, y, x + rad, y);
      ctx.closePath();
    }
  }

  function drawRoundedBox(ctx, x, y, w, h, r, fill, stroke, lineWidth = 1.5, shadow = false) {
    ctx.save();
    if (shadow) {
      ctx.shadowColor = 'rgba(15, 23, 42, 0.07)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 4;
    }
    traceRoundRect(ctx, x, y, w, h, r);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.restore();
    if (stroke && lineWidth > 0) {
      ctx.save();
      traceRoundRect(ctx, x, y, w, h, r);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawPosterHeader(ctx, W, th, { badge = getBrandName(), title = '', subtitle = '', height = 132 } = {}) {
    ctx.save();
    const grad = ctx.createLinearGradient(0, 0, W, height);
    grad.addColorStop(0, th.grad1);
    grad.addColorStop(1, th.grad2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, height);

    // Họa tiết vòng tròn mờ hiện đại
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.beginPath();
    ctx.arc(W - 55, 28, 92, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(W - 155, height + 10, 64, 0, Math.PI * 2);
    ctx.fill();

    // Huy hiệu thương hiệu TV góc phải
    const bx = W - 78, by = height / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.arc(bx, by, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 21px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TV', bx, by + 1);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    // Nhãn badge trên tiêu đề
    if (badge) {
      ctx.font = '700 11px "Be Vietnam Pro", system-ui, sans-serif';
      const bw = ctx.measureText(badge).width + 20;
      drawRoundedBox(ctx, 36, 20, bw, 22, 11, th.badgeBg, null, 0);
      ctx.fillStyle = th.badgeText;
      ctx.fillText(badge, 46, 35);
    }

    // Tiêu đề chính (tự giảm cỡ nếu quá dài)
    const maxTitleW = W - 165;
    let tSize = 25;
    ctx.font = `700 ${tSize}px "Be Vietnam Pro", system-ui, sans-serif`;
    while (tSize > 18 && ctx.measureText(title).width > maxTitleW) {
      tSize -= 1;
      ctx.font = `700 ${tSize}px "Be Vietnam Pro", system-ui, sans-serif`;
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillText(title, 36, badge ? 76 : 56);

    // Dòng phụ
    if (subtitle) {
      ctx.fillStyle = th.subText;
      ctx.font = '600 15px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText(subtitle, 36, badge ? 106 : 90);
    }
    ctx.restore();
  }

  function drawPosterFooter(ctx, W, H, th, text) {
    ctx.save();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(36, H - 42);
    ctx.lineTo(W - 36, H - 42);
    ctx.stroke();
    ctx.fillStyle = '#64748b';
    ctx.font = '600 13px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(text || `${getBrandName()} — Kính gửi Quý phụ huynh & các em học sinh!`, 36, H - 18);
    ctx.fillStyle = th.accent;
    ctx.font = '700 12px "Be Vietnam Pro", system-ui, sans-serif';
    const tag = getBrandName();
    const tw = ctx.measureText(tag).width;
    ctx.fillText(tag, W - 36 - tw, H - 18);
    ctx.restore();
  }

  function wrapCanvasText(ctx, text, maxWidth, maxLines = 4) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    const out = [];
    let line = '';
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > maxWidth && line) {
        out.push(line);
        line = w;
        if (out.length >= maxLines - 1) {
          const rest = [line, ...words.slice(i + 1)].join(' ');
          let trimmed = rest;
          while (trimmed.length > 3 && ctx.measureText(trimmed + '…').width > maxWidth) {
            trimmed = trimmed.slice(0, -1);
          }
          out.push(trimmed === rest ? trimmed : trimmed + '…');
          return out;
        }
      } else {
        line = test;
      }
    }
    if (line) out.push(line);
    return out;
  }

  // ===== HELPER XỬ LÝ ẢNH PNG ĐỒNG BỘ 100% CHO IPHONE (iOS SAFARI/PWA) & PC =====
  function dataUrlToPngBlobSync(dataUrl) {
    try {
      const parts = String(dataUrl || '').split(',');
      if (parts.length < 2) return null;
      const bin = atob(parts[1]);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return new Blob([arr], { type: 'image/png' });
    } catch {
      return null;
    }
  }

  function syncCanvasToImg(canvas, imgEl) {
    if (!canvas) return;
    try {
      const dataUrl = canvas.toDataURL('image/png');
      canvas._pngDataUrl = dataUrl;
      canvas._pngBlob = dataUrlToPngBlobSync(dataUrl);
      if (imgEl) imgEl.src = dataUrl;
    } catch {}
  }

  function getCanvasPngBlobSync(canvas) {
    if (!canvas) return null;
    if (canvas._pngBlob) return canvas._pngBlob;
    try {
      const dataUrl = canvas.toDataURL('image/png');
      canvas._pngDataUrl = dataUrl;
      canvas._pngBlob = dataUrlToPngBlobSync(dataUrl);
      return canvas._pngBlob;
    } catch {
      return null;
    }
  }

  function downloadCanvasPngDesktop(canvas, filename) {
    const a = document.createElement('a');
    a.download = filename || `ToanThayViet_${isoToday(0)}.png`;
    a.href = canvas._pngDataUrl || canvas.toDataURL('image/png');
    a.click();
  }

  function tryWebShareCanvasPngSync(canvas, filename, title) {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function' || typeof File === 'undefined') {
      return Promise.resolve('unsupported');
    }
    const blob = getCanvasPngBlobSync(canvas);
    if (!blob) return Promise.resolve('unsupported');
    const file = new File([blob], filename || `ToanThayViet_${isoToday(0)}.png`, { type: 'image/png' });
    if (typeof navigator.canShare === 'function' && !navigator.canShare({ files: [file] })) {
      return Promise.resolve('unsupported');
    }
    // Gọi navigator.share ĐỒNG BỘ 100% trong sự kiện chạm (không await trước đó) để iOS PWA luôn mở Share Sheet
    try {
      return navigator.share({ files: [file], title: title || 'Toán Thầy Việt' })
        .then(() => 'shared')
        .catch((err) => (err && err.name === 'AbortError' ? 'cancelled' : 'unsupported'));
    } catch {
      return Promise.resolve('unsupported');
    }
  }

  function copyCanvasPngSmart(canvas, filename, onDone = null) {
    const blob = getCanvasPngBlobSync(canvas);
    if (blob && typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.write === 'function' && typeof ClipboardItem !== 'undefined') {
      // Truyền trực tiếp Blob (đã tạo sẵn đồng bộ) để iOS Safari/PWA & Desktop copy tức thì
      navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).then(() => {
        if (typeof onDone === 'function') onDone();
        showToast(isMobileDevice() ? 'Đã copy ảnh! Mở Zalo và bấm Dán để gửi.' : 'Đã copy ảnh! Mở Zalo và nhấn Ctrl+V để gửi.');
      }).catch(() => {
        if (isMobileDevice()) {
          showToast('iPhone đang chặn nút Copy — hãy bấm "Gửi Zalo / Chia sẻ" hoặc nhấn giữ trực tiếp lên ảnh → Sao chép!', 'info');
        } else {
          downloadCanvasPngDesktop(canvas, filename);
          if (typeof onDone === 'function') onDone();
          showToast('Trình duyệt không hỗ trợ copy ảnh trực tiếp — đã tự động tải ảnh về máy!', 'info');
        }
      });
      return;
    }
    if (isMobileDevice()) {
      tryWebShareCanvasPngSync(canvas, filename, 'Chia sẻ ảnh').then((st) => {
        if (st === 'shared' && typeof onDone === 'function') onDone();
        else if (st === 'unsupported') showToast('Hãy nhấn giữ trực tiếp lên ảnh phía trên rồi chọn Sao chép / Lưu vào Ảnh!', 'info');
      });
    } else {
      downloadCanvasPngDesktop(canvas, filename);
      if (typeof onDone === 'function') onDone();
      showToast('Đã tải ảnh PNG về máy!', 'info');
    }
  }

  function shareOrDownloadCanvasPng(canvas, filename, title, onDone = null) {
    if (isMobileDevice()) {
      tryWebShareCanvasPngSync(canvas, filename, title).then((st) => {
        if (st === 'shared') {
          if (typeof onDone === 'function') onDone();
          return;
        }
        if (st === 'cancelled') return;
        showToast('Hãy nhấn giữ trực tiếp lên ảnh phía trên rồi chọn "Lưu vào Ảnh"!', 'info');
      });
      return;
    }
    downloadCanvasPngDesktop(canvas, filename);
    if (typeof onDone === 'function') onDone();
    showToast('Đã tải ảnh PNG về máy!');
  }

  function sendCanvasPngToZalo(canvas, filename, title, opts = {}) {
    const { zaloGroupUrl = '', student = null, messageText = '', onDone = null } = opts || {};
    if (isMobileDevice()) {
      tryWebShareCanvasPngSync(canvas, filename, title).then((st) => {
        if (st === 'shared') {
          if (typeof onDone === 'function') onDone();
          return;
        }
        if (st === 'cancelled') return;
        if (student) {
          openZaloRecipientPicker(student, messageText, title, onDone, { imageBase64: canvas._pngDataUrl || canvas.toDataURL('image/png') });
        } else {
          showToast('Hãy nhấn giữ trực tiếp lên ảnh → Sao chép, rồi dán vào Zalo!', 'info');
          window.open(zaloGroupUrl || 'https://chat.zalo.me/', '_blank', 'noopener');
        }
      });
      return;
    }
    if (student) {
      openZaloRecipientPicker(student, messageText, title, onDone, { imageBase64: canvas._pngDataUrl || canvas.toDataURL('image/png') });
      return;
    }
    const targetUrl = zaloGroupUrl || 'https://chat.zalo.me/';
    const blob = getCanvasPngBlobSync(canvas);
    if (blob && typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.write === 'function' && typeof ClipboardItem !== 'undefined') {
      navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).then(() => {
        if (typeof onDone === 'function') onDone();
        showToast(zaloGroupUrl ? 'Đã copy ảnh & mở nhóm Zalo! Nhấn Ctrl+V để gửi.' : 'Đã copy ảnh & mở Zalo! Chọn người/nhóm rồi nhấn Ctrl+V để gửi.');
        window.open(targetUrl, '_blank', 'noopener');
      }).catch(() => {
        downloadCanvasPngDesktop(canvas, filename);
        if (typeof onDone === 'function') onDone();
        showToast('Đã tải ảnh & mở Zalo! Kéo ảnh vừa tải vào Zalo để gửi.', 'info');
        window.open(targetUrl, '_blank', 'noopener');
      });
    } else {
      downloadCanvasPngDesktop(canvas, filename);
      if (typeof onDone === 'function') onDone();
      showToast('Đã tải ảnh & mở Zalo! Kéo ảnh vừa tải vào Zalo để gửi.', 'info');
      window.open(targetUrl, '_blank', 'noopener');
    }
  }

  // ===== HELPER CHUNG: XEM TRƯỚC & COPY/TẢI ẢNH PNG + IN/XUẤT PDF A4 =====
  function openPngExportPreviewModal({ title, filename, draw, zaloGroupUrl = '', onCopied = null }) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-backdrop';
    overlay.dataset.topOverlay = 'true';
    overlay.style.zIndex = '86';
    const closeOv = () => overlay.remove();
    const safeFile = filename || `ToanThayViet_${isoToday(0)}.png`;
    const isMob = isMobileDevice();

    overlay.innerHTML = `
      <div class="modal-box modal-lg" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h3>${esc(title || 'Xuất ảnh PNG')}</h3>
          <button type="button" id="png-ex-x" class="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">✕</button>
        </div>
        <div class="modal-body space-y-2.5 text-center">
          ${renderPngThemeBar()}
          <div class="max-h-[460px] overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50 p-2">
            <canvas id="png-ex-canvas" class="hidden"></canvas>
            <img id="png-ex-img" alt="${esc(title || 'Ảnh PNG')}" class="w-full max-w-2xl mx-auto rounded-xl shadow-sm" />
          </div>
          <p class="text-[11px] text-slate-500">Ảnh <b>Retina 2x</b>. Bấm <b>Copy ảnh</b>, <b>Gửi Zalo</b>${isMob ? ' hoặc <b>nhấn giữ trực tiếp vào ảnh</b> để Sao chép / Lưu vào Ảnh' : ''}.</p>
        </div>
        <div class="modal-footer flex-wrap">
          <button type="button" id="png-ex-close" class="btn-secondary">Đóng</button>
          <button type="button" id="png-ex-dl" class="px-4 py-2 rounded-full bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold">${isMob ? 'Lưu / Chia sẻ' : 'Tải ảnh (.png)'}</button>
          <button type="button" id="png-ex-copy" class="btn-soft">Copy ảnh</button>
          <button type="button" id="png-ex-zalo" class="btn-primary">${isMob ? 'Gửi Zalo / Chia sẻ' : (zaloGroupUrl ? 'Copy & Mở nhóm Zalo' : 'Gửi Zalo')}</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    const canvas = overlay.querySelector('#png-ex-canvas');
    const previewImg = overlay.querySelector('#png-ex-img');
    const redraw = (th) => {
      try {
        draw(canvas, th || getPngTheme());
        syncCanvasToImg(canvas, previewImg);
      } catch (e) { console.error(e); }
    };
    redraw();
    bindPngThemeBar(overlay, redraw);

    overlay.querySelector('#png-ex-x')?.addEventListener('click', closeOv);
    overlay.querySelector('#png-ex-close')?.addEventListener('click', closeOv);
    overlay.querySelector('#png-ex-dl')?.addEventListener('click', () => {
      shareOrDownloadCanvasPng(canvas, safeFile, title, onCopied);
    });
    overlay.querySelector('#png-ex-copy')?.addEventListener('click', () => {
      copyCanvasPngSmart(canvas, safeFile, onCopied);
    });
    overlay.querySelector('#png-ex-zalo')?.addEventListener('click', () => {
      sendCanvasPngToZalo(canvas, safeFile, title, { zaloGroupUrl, onDone: onCopied });
    });
  }

  function openA4PrintWindow(title, bodyHtml, landscape = true) {
    const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>${esc(title)}</title>
  <style>
    @page { size: A4 ${landscape ? 'landscape' : 'portrait'}; margin: 12mm; }
    * { box-sizing: border-box; }
    body { font-family: "Be Vietnam Pro", "Segoe UI", Arial, sans-serif; color: #0f172a; margin: 0; padding: 16px; background: #fff; }
    .no-print { display: flex; gap: 8px; justify-content: flex-end; margin-bottom: 14px; padding-bottom: 10px; border-bottom: 1px dashed #cbd5e1; }
    .no-print button { padding: 8px 14px; border-radius: 8px; border: 1px solid #cbd5e1; font-weight: 700; font-size: 13px; cursor: pointer; background: #fff; }
    .no-print button.primary { background: #1e3a8a; color: #fff; border-color: #1e3a8a; }
    .doc-head { margin-bottom: 14px; border-bottom: 2px solid #1e3a8a; padding-bottom: 8px; }
    .doc-head h1 { margin: 0 0 4px; font-size: 18px; color: #1e3a8a; }
    .doc-head p { margin: 0; font-size: 12px; color: #475569; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; }
    th { background: #1e3a8a; color: #fff; font-weight: 700; }
    tr:nth-child(even) td { background: #f8fafc; }
    @media print { .no-print { display: none !important; } body { padding: 0; } }
  </style>
</head>
<body>
  <div class="no-print">
    <button type="button" onclick="window.close()">Đóng</button>
    <button type="button" class="primary" onclick="window.print()">In / Lưu PDF (A4)</button>
  </div>
  ${bodyHtml}
  <script>setTimeout(function(){ window.print(); }, 250);</script>
</body>
</html>`;
    const win = window.open('', '_blank', 'width=1024,height=760');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      return;
    }
    // Dự phòng in trực tiếp qua iframe ẩn khi trình duyệt / iOS PWA chặn popup
    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
    document.body.appendChild(iframe);
    const idoc = iframe.contentWindow.document;
    idoc.open();
    idoc.write(html.replace('setTimeout(function(){ window.print(); }, 250);', ''));
    idoc.close();
    setTimeout(() => {
      try {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      } catch {
        showToast('Trình duyệt đang chặn cửa sổ in PDF. Vui lòng cho phép popup rồi thử lại!', 'warning');
      }
      setTimeout(() => iframe.remove(), 1500);
    }, 250);
  }

  // Tạo nội dung chuyển khoản chuẩn kèm Mã HS & Đợt (VD: HS0018 12.1 Nguyen Van A Dot 2) để tự động gạch nợ chính xác 100%
  function buildQrTransferInfo(st, periodsOrLabel = null) {
    if (!st) return '';
    const code = String(st.studentCode || '').trim().toUpperCase();
    const grp = String(st.groupCode || '').trim();
    const cleanName = removeDiacritics(String(st.fullName || '')).replace(/\s+/g, ' ').trim();

    let periodTag = '';
    if (typeof periodsOrLabel === 'string' && periodsOrLabel.trim()) {
      periodTag = removeDiacritics(periodsOrLabel).replace(/\s+/g, ' ').trim();
    } else if (periodsOrLabel) {
      const arr = Array.isArray(periodsOrLabel) ? periodsOrLabel : [periodsOrLabel];
      const nums = [];
      arr.forEach((p) => {
        const nm = removeDiacritics(String((p && p.name) || '')).trim();
        const m = /\bdot\s*(\d+)/i.exec(nm) || /^p(\d+)$/i.exec(String((p && p.id) || ''));
        if (m) {
          if (!nums.includes(m[1])) nums.push(m[1]);
        } else if (nm && nums.length === 0) {
          nums.push(nm.split(/[\/\-]/)[0].trim().slice(0, 10));
        }
      });
      if (nums.length > 0) {
        const allDigits = nums.every((x) => /^\d+$/.test(x));
        periodTag = allDigits ? `Dot ${nums.join(' ')}` : nums[0];
      }
    }

    const prefix = [code, grp].filter(Boolean).join(' ');
    const suffix = periodTag ? ` ${periodTag}` : '';
    const maxLen = 48;
    const availName = maxLen - prefix.length - (prefix ? 1 : 0) - suffix.length;
    const trimmedName = availName > 4 ? cleanName.slice(0, availName).trim() : '';
    const full = [prefix, trimmedName].filter(Boolean).join(' ') + suffix;
    return full.replace(/\s+/g, ' ').trim().slice(0, maxLen);
  }

  // ===== TỰ ĐỘNG GẠCH NỢ KHI PHỤ HUYNH QUÉT QR (SEPAY REALTIME + DÁN SMS NGÂN HÀNG) =====
  function openAutoQrReconcileModal(initialTab = 'live') {
    if (!global.Store.isAdmin()) return;
    let activeTab = initialTab; // 'live' | 'sms' | 'setup'
    let smsParsed = [];
    let smsInputText = '';
    let ocrBusyText = '';

    const enrichSmsItems = (rawItems) => {
      const pList = global.Store.data.periods || [];
      return (rawItems || []).map((it) => {
        const st = it.student || null;
        const pid = it.periodId || (pList[0] ? pList[0].id : '');
        let alreadySettled = false;
        if (st && pid) {
          const pay = global.Store.getStudentPayment(st, pid);
          const pb = (global.Store.getStudentPeriodBreakdown(st) || []).find((x) => x.id === pid);
          const paidAmt = Number(pay.amount) || 0;
          if (paidAmt > 0 && pb && pb.remainingInPeriod <= 0) alreadySettled = true;
        }
        return {
          ...it,
          student: st,
          periodId: pid,
          checked: Boolean(st && pid && !alreadySettled)
        };
      });
    };

    const ensureTesseractLoaded = () => new Promise((resolve, reject) => {
      if (global.Tesseract && typeof global.Tesseract.recognize === 'function') return resolve(global.Tesseract);
      const existing = document.getElementById('tesseract-cdn-script');
      if (existing) {
        existing.addEventListener('load', () => resolve(global.Tesseract));
        existing.addEventListener('error', () => reject(new Error('Không tải được thư viện đọc ảnh OCR')));
        return;
      }
      const sc = document.createElement('script');
      sc.id = 'tesseract-cdn-script';
      sc.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
      sc.onload = () => (global.Tesseract ? resolve(global.Tesseract) : reject(new Error('OCR chưa sẵn sàng')));
      sc.onerror = () => reject(new Error('Không tải được thư viện đọc ảnh OCR (kiểm tra mạng)'));
      document.head.appendChild(sc);
    });

    const allActiveStudents = () => (global.Store.data.students || [])
      .filter((s) => s.status === 'active')
      .slice()
      .sort((a, b) => a.groupCode.localeCompare(b.groupCode, 'vi') || a.fullName.localeCompare(b.fullName, 'vi'));

    const renderBody = () => {
      const txList = (global.CloudSync && global.CloudSync.getBankTxList) ? global.CloudSync.getBankTxList() : [];
      const pending = txList.filter((t) => t.status === 'pending');
      const applied = txList.filter((t) => t.status === 'applied');
      const autoOn = global.CloudSync ? global.CloudSync.isAutoApplyEnabled() : true;
      const students = allActiveStudents();
      const periods = global.Store.data.periods || [];
      const secret = global.CloudSync ? global.CloudSync.getSepaySecret() : 'TV2026SECRET';
      const wsId = (global.CloudSync && global.CloudSync.state && global.CloudSync.state.workspaceId) || 'lop-toan-thay-viet';
      const webhookUrl = global.CloudSync ? global.CloudSync.buildSepayWebhookUrl() : '';
      const setupSql = global.CloudSync ? global.CloudSync.buildSepaySetupSql(wsId, secret) : '';

      const tabsHtml = `
        <div class="grid grid-cols-3 rounded-full bg-teal-900/10 p-1 text-xs font-bold gap-1 w-full">
          <button type="button" data-aqr-tab="live" class="px-2.5 py-1.5 rounded-full text-center truncate transition ${activeTab === 'live' ? 'theme-accent-btn shadow-xs' : 'text-teal-950/75 hover:text-teal-950'}">
            ⚡ Tự động ${pending.length > 0 ? `(${pending.length})` : ''}
          </button>
          <button type="button" data-aqr-tab="sms" class="px-2.5 py-1.5 rounded-full text-center truncate transition ${activeTab === 'sms' ? 'theme-accent-btn shadow-xs' : 'text-teal-950/75 hover:text-teal-950'}">
            📋 Dán tin nhắn
          </button>
          <button type="button" data-aqr-tab="setup" class="px-2.5 py-1.5 rounded-full text-center truncate transition ${activeTab === 'setup' ? 'theme-accent-btn shadow-xs' : 'text-teal-950/75 hover:text-teal-950'}">
            ⚙ SePay
          </button>
        </div>
      `;

      if (activeTab === 'setup') {
        return `
          <div class="space-y-3.5 text-xs">
            ${tabsHtml}
            <div class="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-1.5">
              <div class="font-bold text-indigo-950">Cách kết nối tự động 100% (MB Bank, TPBank, ACB, Vietcombank, BIDV...)</div>
              <p class="text-slate-700 leading-relaxed">
                Khi phụ huynh quét mã VietQR chuyển khoản (nội dung tự gắn sẵn Mã HS như <b>HS0018 12.1 Nguyen Van A</b>),
                <b>SePay</b> sẽ báo thẳng về <b>Supabase</b> của bạn trong 2–5 giây → App tự gạch nợ <b>Đã nộp</b> và ghi vào Sổ thu tiền!
              </p>
            </div>

            <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div class="font-bold text-slate-800">Bước 1: Chạy đoạn SQL này 1 lần trên Supabase (SQL Editor → Run)</div>
              <div class="flex flex-wrap items-center gap-2">
                <label class="font-bold text-slate-600">Mã bí mật Webhook:</label>
                <input id="aqr-secret" value="${esc(secret)}" class="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-mono font-bold w-40" />
                <button type="button" id="aqr-save-secret" class="px-2.5 py-1 rounded-lg bg-slate-800 text-white font-bold">Cập nhật mã</button>
                <button type="button" id="aqr-copy-sql" class="ml-auto px-3 py-1 rounded-lg theme-accent-btn font-bold">Copy SQL</button>
              </div>
              <textarea readonly rows="6" class="w-full p-2 rounded-lg border border-slate-200 bg-white font-mono text-[11px] text-slate-700">${esc(setupSql)}</textarea>
            </div>

            <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div class="font-bold text-slate-800">Bước 2: Dán thông tin sau vào SePay (my.sepay.vn → Webhooks → Thêm Webhook)</div>
              ${webhookUrl ? `
                <div class="space-y-1.5">
                  <div class="flex items-center gap-2">
                    <span class="font-bold text-slate-600 shrink-0 w-24">URL Webhook:</span>
                    <input readonly value="${esc(webhookUrl)}" class="flex-1 min-w-0 px-2.5 py-1 rounded-lg border border-slate-300 bg-white font-mono text-[11px]" />
                    <button type="button" id="aqr-copy-url" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold shrink-0">Copy URL</button>
                  </div>
                  <div class="flex items-center gap-2">
                    <span class="font-bold text-slate-600 shrink-0 w-24">Kiểu xác thực:</span>
                    <span class="font-bold text-slate-800">API Key</span>
                    <span class="text-slate-400">·</span>
                    <span class="font-bold text-slate-600">API Key:</span>
                    <code class="px-2 py-0.5 rounded bg-white border border-slate-200 font-mono font-bold theme-accent-text">${esc(secret)}</code>
                    <button type="button" id="aqr-copy-key" class="px-2.5 py-1 rounded-lg bg-slate-800 text-white font-bold shrink-0">Copy Key</button>
                  </div>
                </div>
              ` : `
                <div class="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 font-semibold">
                  Bạn cần kết nối <b>Đồng bộ Cloud (Supabase)</b> trước để hệ thống tự sinh Link Webhook.
                </div>
              `}
            </div>

            <div class="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-emerald-950">
              <b>Bước 3:</b> Vào <b>Cài đặt → Tài khoản VietQR</b> điền số tài khoản MB / TPBank / ACB / Vietcombank đã nối SePay làm tài khoản mặc định. Từ đó mọi mã QR gửi phụ huynh sẽ tự động gạch nợ 100%!
            </div>
          </div>
        `;
      }

      if (activeTab === 'sms') {
        const readyCnt = smsParsed.filter((x) => x.checked && x.student && x.periodId).length;
        return `
          <div class="space-y-3 text-xs">
            ${tabsHtml}
            <p class="text-slate-600">Dán tin nhắn biến động số dư hoặc <b>quét ảnh chụp bill</b> (Agribank, MB, VCB...) để tự tách tiền, khớp HS và đúng đợt:</p>
            <textarea id="aqr-sms-input" rows="4" placeholder="VD: +1,200,000 VND ND: HS0071 11.0 Khong Hong Ngan Dot 2&#10;Hoặc bấm Dán SMS / Quét ảnh bên dưới..." class="w-full p-3 rounded-2xl border border-slate-200 bg-white text-xs leading-relaxed">${esc(smsInputText)}</textarea>
            <input type="file" id="aqr-ocr-file" accept="image/*" multiple class="hidden" />
            ${ocrBusyText ? `
              <div class="p-2.5 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-800 font-bold flex items-center gap-2">
                <span class="inline-block w-3.5 h-3.5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin shrink-0"></span>
                <span>${esc(ocrBusyText)}</span>
              </div>
            ` : ''}
            <div class="grid grid-cols-3 gap-1.5">
              <button type="button" id="aqr-paste-sms" class="h-9 px-2.5 rounded-full ios27-spring border theme-accent-soft-btn bg-white text-xs font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap transition">📋 Dán SMS</button>
              <button type="button" id="aqr-ocr-btn" ${ocrBusyText ? 'disabled' : ''} class="h-9 px-2.5 rounded-full ios27-spring border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap transition ${ocrBusyText ? 'opacity-50' : ''}">📷 Quét ảnh</button>
              <button type="button" id="aqr-parse-sms" class="h-9 px-2.5 rounded-full ios27-spring theme-accent-btn text-white text-xs font-bold inline-flex items-center justify-center whitespace-nowrap shadow-xs transition">Phân tích</button>
            </div>
            ${smsParsed.length > 0 ? `
              <button type="button" id="aqr-apply-sms-all" ${readyCnt === 0 ? 'disabled' : ''} class="w-full h-10 px-4 rounded-full ios27-spring bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition ${readyCnt === 0 ? 'opacity-50' : ''}">✓ Xác nhận gạch nợ (${readyCnt} HS)</button>
              <div class="px-3 py-2 rounded-2xl bg-amber-50/90 border border-amber-200 text-[11px] text-amber-900 font-medium">
                Kiểm tra lại <b>Số tiền · Học sinh · Đợt</b> bên dưới trước khi bấm <b>Xác nhận gạch nợ</b>.
              </div>
              <div class="space-y-2.5 max-h-64 overflow-y-auto">
                ${smsParsed.map((item, idx) => {
                  const st = item.student;
                  const pid = item.periodId;
                  const existingPay = (st && pid) ? global.Store.getStudentPayment(st, pid) : null;
                  const existingAmt = existingPay ? (Number(existingPay.amount) || 0) : 0;
                  const pb = (st && pid) ? (global.Store.getStudentPeriodBreakdown(st) || []).find((x) => x.id === pid) : null;
                  const isDupSettled = existingAmt > 0 && pb && pb.remainingInPeriod <= 0;
                  const tint = isDupSettled ? '#e11d48' : (st ? '#059669' : '#d97706');
                  return `
                  <div style="--card-tint: ${tint};" class="glass-tint-card p-3 space-y-2">
                    <div class="flex items-center justify-between gap-2">
                      <label class="inline-flex items-center gap-2 cursor-pointer shrink-0">
                        <input type="checkbox" data-sms-chk="${idx}" ${item.checked ? 'checked' : ''} class="w-4 h-4 accent-emerald-600 rounded" />
                        <span class="font-bold text-sm text-emerald-700 tabular-nums">+${global.Store.formatMoney(item.amount)}</span>
                      </label>
                      <span class="text-[11px] text-slate-600 truncate flex-1">${esc(item.content)}</span>
                      <button type="button" data-sms-del="${idx}" class="w-7 h-7 rounded-full bg-white/90 border border-slate-200 hover:bg-rose-50 hover:text-rose-700 text-slate-400 font-bold inline-flex items-center justify-center shrink-0 transition" title="Bỏ dòng này">×</button>
                    </div>
                    ${isDupSettled ? `<div class="text-[11px] font-bold text-rose-700">⚠ Đợt này đã nộp đủ (${global.Store.formatMoney(existingAmt)}) — đã tự bỏ tick để tránh gạch trùng!</div>` : (existingAmt > 0 ? `<div class="text-[11px] font-semibold text-amber-800">Đã nộp trước ${global.Store.formatMoney(existingAmt)} · Cộng thêm sẽ thành ${global.Store.formatMoney(existingAmt + item.amount)}</div>` : '')}
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      <select data-sms-st="${idx}" class="h-9 px-3 rounded-full border border-slate-200 bg-white text-xs font-bold text-slate-800">
                        <option value="">-- Chọn học sinh --</option>
                        ${students.map((s) => `<option value="${esc(s.id)}" ${st && st.id === s.id ? 'selected' : ''}>[${esc(s.groupCode)}] ${esc(s.fullName)} (${esc(s.studentCode)})</option>`).join('')}
                      </select>
                      <select data-sms-per="${idx}" class="h-9 px-3 rounded-full border border-slate-200 bg-white text-xs font-bold text-slate-800">
                        ${periods.map((p) => `<option value="${esc(p.id)}" ${pid === p.id ? 'selected' : ''}>${esc(st ? global.Store.getGroupPeriodName(st.groupCode, p) : p.name)}</option>`).join('')}
                      </select>
                    </div>
                  </div>
                `;
                }).join('')}
              </div>
            ` : ''}
          </div>
        `;
      }

      return `
        <div class="space-y-3.5 text-xs">
          ${tabsHtml}
          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <label class="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
              <input type="checkbox" id="aqr-auto-toggle" class="accent-indigo-600 w-4 h-4" ${autoOn ? 'checked' : ''} />
              Tự động gạch nợ ngay khi nội dung CK khớp chính xác Mã HS
            </label>
            <div class="flex items-center gap-1.5">
              <button type="button" id="aqr-refresh" class="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 font-bold text-slate-700">↻ Kiểm tra mới</button>
              <button type="button" id="aqr-sim-test" class="px-2.5 py-1.5 rounded-lg theme-accent-btn font-bold">⚡ Test thử 1 GD</button>
            </div>
          </div>

          <div class="space-y-2">
            <div class="font-bold text-slate-800">Giao dịch chờ duyệt (${pending.length})</div>
            ${pending.length === 0 ? `<div class="p-4 rounded-xl border border-dashed border-slate-200 text-center text-slate-500">Không có giao dịch nào đang chờ duyệt.</div>` : `
              <div class="space-y-2 max-h-60 overflow-y-auto">
                ${pending.map((tx) => {
                  const m = global.CloudSync.matchStudentForBankTx(tx.content, tx.amount);
                  return `
                    <div class="p-3 rounded-xl border border-amber-200 bg-amber-50/50 space-y-2" data-tx-card="${esc(tx.id)}">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="text-sm font-bold text-emerald-700 tabular-nums">+${global.Store.formatMoney(tx.amount)}</span>
                        <span class="text-[11px] font-semibold text-slate-500">${esc(tx.gateway || 'Bank')} · ${esc(tx.tx_date || '')}</span>
                      </div>
                      <div class="text-xs font-semibold text-slate-800 bg-white/80 px-2.5 py-1.5 rounded-lg border border-amber-100">${esc(tx.content || '(Không có nội dung CK)')}</div>
                      <div class="flex flex-wrap items-center gap-1.5">
                        <select data-tx-st="${esc(tx.id)}" class="flex-1 min-w-[160px] px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold">
                          <option value="">-- Chọn học sinh --</option>
                          ${students.map((s) => `<option value="${esc(s.id)}" ${m.student && m.student.id === s.id ? 'selected' : ''}>[${esc(s.groupCode)}] ${esc(s.fullName)} (${esc(s.studentCode)})</option>`).join('')}
                        </select>
                        <select data-tx-per="${esc(tx.id)}" class="px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold">
                          ${periods.map((p) => `<option value="${esc(p.id)}" ${m.periodId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
                        </select>
                        <button type="button" data-tx-apply="${esc(tx.id)}" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold">✓ Gạch nợ</button>
                        <button type="button" data-tx-ignore="${esc(tx.id)}" class="px-2.5 py-1.5 rounded-lg bg-slate-200 hover:bg-rose-100 text-slate-700 hover:text-rose-700 font-bold">Bỏ qua</button>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            `}
          </div>

          ${applied.length > 0 ? `
            <div class="space-y-1.5 pt-2 border-t border-slate-200">
              <div class="font-bold text-emerald-800">Đã tự động / xác nhận gạch nợ (${applied.length})</div>
              <div class="max-h-40 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl bg-white">
                ${applied.slice(0, 15).map((tx) => {
                  const st = (global.Store.data.students || []).find((s) => s.id === tx.matched_student_id);
                  return `
                    <div class="px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                      <div class="min-w-0">
                        <b class="text-slate-800">${esc(st ? `${st.fullName} (${st.groupCode})` : tx.content)}</b>
                        <div class="text-slate-400 truncate">${esc(tx.content)}</div>
                      </div>
                      <span class="font-bold text-emerald-700 tabular-nums shrink-0">+${global.Store.formatMoney(tx.amount)}</span>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      `;
    };

    openModal({
      title: 'Tự động gạch nợ VietQR (SePay + Supabase)',
      size: 'lg',
      bodyHtml: `<div id="aqr-root">${renderBody()}</div>`,
      footerHtml: `<button type="button" id="aqr-close" class="btn-secondary">Đóng</button>`,
      onMount: (root, close) => {
        const rerender = () => {
          root.querySelector('#aqr-root').innerHTML = renderBody();
          bind();
        };
        const bind = () => {
          root.querySelectorAll('[data-aqr-tab]').forEach((b) => b.addEventListener('click', () => {
            activeTab = b.dataset.aqrTab;
            rerender();
          }));
          root.querySelector('#aqr-auto-toggle')?.addEventListener('change', (e) => {
            global.CloudSync.setAutoApplyEnabled(e.target.checked);
            showToast(e.target.checked ? 'Đã bật tự động gạch nợ khi khớp Mã HS!' : 'Đã chuyển sang chế độ chờ thầy duyệt thủ công.');
          });
          root.querySelector('#aqr-refresh')?.addEventListener('click', async () => {
            await global.CloudSync.fetchBankTransactions();
            showToast('Đã kiểm tra giao dịch mới từ Cloud!');
            rerender();
          });
          root.querySelector('#aqr-sim-test')?.addEventListener('click', async () => {
            const st = allActiveStudents().find((s) => global.Store.getStudentTuitionSummary(s).remainingByPeriods > 0) || allActiveStudents()[0];
            if (!st) return showToast('Chưa có học sinh để test.', 'warning');
            const info = buildQrTransferInfo(st);
            await global.CloudSync.simulateIncomingBankTx(500000, info, 'MBBank (Test)');
            rerender();
          });
          root.querySelectorAll('[data-tx-apply]').forEach((b) => b.addEventListener('click', async () => {
            const txId = b.dataset.txApply;
            const stId = root.querySelector(`[data-tx-st="${txId}"]`)?.value;
            const perId = root.querySelector(`[data-tx-per="${txId}"]`)?.value;
            if (!stId || !perId) return showToast('Vui lòng chọn học sinh và đợt nộp.', 'error');
            const tx = global.CloudSync.getBankTxList().find((t) => String(t.id) === String(txId));
            if (tx && await global.CloudSync.applyBankTxToStore(tx, stId, perId)) {
              showToast('Đã gạch nợ học phí thành công!');
              rerender();
            }
          }));
          root.querySelectorAll('[data-tx-ignore]').forEach((b) => b.addEventListener('click', async () => {
            await global.CloudSync.updateBankTxStatus(b.dataset.txIgnore, 'ignored');
            showToast('Đã bỏ qua giao dịch.', 'info');
            rerender();
          }));
          root.querySelector('#aqr-sms-input')?.addEventListener('input', (e) => {
            smsInputText = e.target.value || '';
          });
          root.querySelector('#aqr-ocr-btn')?.addEventListener('click', () => {
            root.querySelector('#aqr-ocr-file')?.click();
          });
          root.querySelector('#aqr-ocr-file')?.addEventListener('change', async (e) => {
            const files = Array.from(e.target.files || []);
            if (files.length === 0) return;
            try {
              ocrBusyText = 'Đang tải bộ nhận diện chữ OCR (chỉ tải lần đầu)...';
              rerender();
              const Tesseract = await ensureTesseractLoaded();
              const texts = [];
              for (let i = 0; i < files.length; i++) {
                ocrBusyText = `Đang đọc ảnh ${i + 1}/${files.length}: ${files[i].name}...`;
                rerender();
                const res = await Tesseract.recognize(files[i], 'vie+eng', {
                  logger: (m) => {
                    if (m && m.status === 'recognizing text' && typeof m.progress === 'number') {
                      const pct = Math.round(m.progress * 100);
                      const busyEl = root.querySelector('#aqr-root .animate-spin')?.nextElementSibling;
                      if (busyEl) busyEl.textContent = `Đang đọc ảnh ${i + 1}/${files.length} (${pct}%)...`;
                    }
                  }
                });
                const cleanTxt = String((res && res.data && res.data.text) || '').trim();
                if (cleanTxt) texts.push(cleanTxt);
              }
              ocrBusyText = '';
              if (texts.length > 0) {
                const joined = texts.join('\n---\n');
                smsInputText = smsInputText.trim() ? `${smsInputText.trim()}\n---\n${joined}` : joined;
                smsParsed = enrichSmsItems(global.CloudSync.parseBankSmsLines(smsInputText));
                showToast(smsParsed.length > 0
                  ? `Đã đọc ${files.length} ảnh và nhận diện ${smsParsed.length} giao dịch! Hãy kiểm tra lại trước khi gạch nợ.`
                  : 'Đã đọc chữ từ ảnh nhưng chưa thấy dòng tiền rõ ràng — bạn có thể sửa nhẹ trong ô văn bản rồi bấm Phân tích.', smsParsed.length > 0 ? 'success' : 'warning');
              } else {
                showToast('Không đọc được chữ từ ảnh. Hãy chọn ảnh chụp rõ nét hơn nhé.', 'warning');
              }
              rerender();
            } catch (err) {
              ocrBusyText = '';
              showToast('Lỗi đọc ảnh OCR: ' + ((err && err.message) || 'Kiểm tra kết nối mạng'), 'error');
              rerender();
            }
          });
          root.querySelector('#aqr-paste-sms')?.addEventListener('click', async () => {
            try {
              const clip = await navigator.clipboard.readText();
              if (!clip || !clip.trim()) {
                showToast('Bộ nhớ tạm đang trống — hãy copy tin nhắn ngân hàng trước nhé.', 'warning');
                return;
              }
              smsInputText = clip.trim();
              smsParsed = enrichSmsItems(global.CloudSync.parseBankSmsLines(smsInputText));
              showToast(smsParsed.length > 0 ? `Đã dán & nhận diện ${smsParsed.length} giao dịch!` : 'Đã dán nội dung — bấm sửa nhẹ rồi Phân tích nếu cần.', smsParsed.length > 0 ? 'success' : 'info');
              rerender();
            } catch {
              root.querySelector('#aqr-sms-input')?.focus();
              showToast('Hãy chạm giữ vào ô bên trên rồi chọn Dán nhé.', 'info');
            }
          });
          root.querySelector('#aqr-parse-sms')?.addEventListener('click', () => {
            smsInputText = root.querySelector('#aqr-sms-input')?.value || '';
            smsParsed = enrichSmsItems(global.CloudSync.parseBankSmsLines(smsInputText));
            if (smsParsed.length === 0) showToast('Không tìm thấy dòng tiền vào nào (VD: +1,300,000 VND ...).', 'warning');
            rerender();
          });
          root.querySelectorAll('[data-sms-chk]').forEach((chk) => chk.addEventListener('change', () => {
            const idx = Number(chk.dataset.smsChk);
            if (smsParsed[idx]) smsParsed[idx].checked = chk.checked;
            rerender();
          }));
          root.querySelectorAll('[data-sms-del]').forEach((btn) => btn.addEventListener('click', () => {
            const idx = Number(btn.dataset.smsDel);
            smsParsed.splice(idx, 1);
            rerender();
          }));
          root.querySelectorAll('[data-sms-st]').forEach((sel) => sel.addEventListener('change', () => {
            const idx = Number(sel.dataset.smsSt);
            if (!smsParsed[idx]) return;
            const st = (global.Store.data.students || []).find((s) => s.id === sel.value) || null;
            smsParsed[idx] = enrichSmsItems([{ ...smsParsed[idx], student: st }])[0];
            rerender();
          }));
          root.querySelectorAll('[data-sms-per]').forEach((sel) => sel.addEventListener('change', () => {
            const idx = Number(sel.dataset.smsPer);
            if (!smsParsed[idx]) return;
            smsParsed[idx] = enrichSmsItems([{ ...smsParsed[idx], periodId: sel.value }])[0];
            rerender();
          }));
          root.querySelector('#aqr-apply-sms-all')?.addEventListener('click', () => {
            let appliedCnt = 0;
            smsParsed.forEach((item) => {
              if (!item.checked || !item.student || !item.periodId) return;
              const st = (global.Store.data.students || []).find((s) => s.id === item.student.id);
              if (!st) return;
              const perId = item.periodId;
              const curPay = global.Store.getStudentPayment(st, perId);
              global.Store.saveStudentPayment(st.id, perId, {
                amount: (Number(curPay.amount) || 0) + item.amount,
                method: 'Chuyển khoản (Đối soát SMS)',
                paidDate: isoToVN(isoToday(0)),
                note: curPay.note ? `${curPay.note} | Đối soát SMS` : 'Đối soát SMS'
              });
              appliedCnt++;
            });
            if (appliedCnt > 0) {
              smsParsed = smsParsed.filter((item) => !(item.checked && item.student && item.periodId));
              showToast(`Đã gạch nợ thành công cho ${appliedCnt} học sinh!`);
              rerender();
            } else {
              showToast('Chưa tích chọn học sinh nào để gạch nợ.', 'warning');
            }
          });
          root.querySelector('#aqr-save-secret')?.addEventListener('click', () => {
            const val = root.querySelector('#aqr-secret')?.value || '';
            global.CloudSync.setSepaySecret(val);
            showToast('Đã cập nhật Mã bí mật Webhook!');
            rerender();
          });
          root.querySelector('#aqr-copy-sql')?.addEventListener('click', () => {
            const secretVal = global.CloudSync.getSepaySecret();
            const wsIdVal = (global.CloudSync.state && global.CloudSync.state.workspaceId) || 'lop-toan-thay-viet';
            copyText(global.CloudSync.buildSepaySetupSql(wsIdVal, secretVal)).then(() => showToast('Đã copy đoạn SQL! Dán vào Supabase → SQL Editor → Run.'));
          });
          root.querySelector('#aqr-copy-url')?.addEventListener('click', () => {
            copyText(global.CloudSync.buildSepayWebhookUrl()).then(() => showToast('Đã copy Link Webhook!'));
          });
          root.querySelector('#aqr-copy-key')?.addEventListener('click', () => {
            copyText(global.CloudSync.getSepaySecret()).then(() => showToast('Đã copy API Key!'));
          });
        };
        root.querySelector('#aqr-close')?.addEventListener('click', close);
        bind();
      }
    });
  }

  // ===== THÔNG BÁO MÀN HÌNH KHÓA iPHONE (WEB PUSH + TEST HẸN 5 GIÂY + CẤU HÌNH SUPABASE 24/7) =====
  function openLockScreenPushModal() {
    const cs = global.CloudSync;
    if (!cs) return;
    let activeTab = 'device'; // 'device' | 'server'

    const renderBody = () => {
      const perm = cs.getPushPermissionStatus();
      const cfg = cs.getPushSettings();
      const vapid = cs.getVapidPublicKey();
      const wsId = (cs.state && cs.state.workspaceId) || 'lop-toan-thay-viet';
      const permBadge = perm === 'granted'
        ? '<span class="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-bold">✓ Đã bật quyền thông báo</span>'
        : perm === 'denied'
          ? '<span class="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-700 font-bold">✕ Đang bị chặn (vào Cài đặt iPhone để mở)</span>'
          : perm === 'unsupported'
            ? '<span class="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 font-bold">Cần mở từ icon ngoài Màn hình chính iPhone</span>'
            : '<span class="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold">Chưa bật</span>';

      const todaySched = global.Store.getScheduledGroupsForOffset(0);
      const nextIt = (todaySched.items || []).find((it) => !it.offRecord);
      const sampleBody = nextIt
        ? `Hôm nay ${nextIt.defaultSlot || ''} · ${nextIt.group.name} (${nextIt.activeCount} HS). Chạm để mở điểm danh!`
        : 'Hôm nay chưa có ca dạy cố định · Chạm để mở Toán Thầy Việt.';

      return `
        <div class="space-y-3.5 text-xs">
          <div class="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold gap-1">
            <button type="button" data-lp-tab="device" class="px-3 py-1.5 rounded-lg ${activeTab === 'device' ? 'theme-accent-btn shadow-xs' : 'text-slate-600'}">📱 Bật &amp; Test trên iPhone</button>
            <button type="button" data-lp-tab="server" class="px-3 py-1.5 rounded-lg ${activeTab === 'server' ? 'theme-accent-btn shadow-xs' : 'text-slate-600'}">☁ Chạy tự động 24/7 (Supabase)</button>
          </div>

          ${activeTab === 'device' ? `
            <div class="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="font-bold text-blue-950">Trạng thái trên thiết bị này:</span>
                ${permBadge}
              </div>
              <p class="text-slate-600 leading-relaxed">
                Trên iPhone (iOS 16.4+), bạn phải mở app từ biểu tượng <b>Toán Thầy Việt</b> đã thêm ra <b>Màn hình chính</b> thì thông báo mới hiện lên màn hình khóa.
              </p>
              <div class="flex flex-wrap gap-2 pt-1">
                <button type="button" id="lp-enable" class="btn-primary text-xs">🔔 Bật thông báo màn hình khóa</button>
                <button type="button" id="lp-test-5s" class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">⏱ Test sau 5 giây (khóa máy xem thử)</button>
              </div>
              <div class="text-[11px] text-slate-500">Nội dung test mẫu: <i>"${esc(sampleBody)}"</i></div>
            </div>

            <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div class="font-bold text-slate-800">Chọn loại thông báo muốn nhận:</div>
              <label class="flex items-center justify-between gap-2 cursor-pointer">
                <span><b>Nhắc trước giờ dạy 15 phút</b> (VD: 16:45 nhắc ca 17:00)</span>
                <input type="checkbox" data-lp-opt="beforeClass15m" class="accent-blue-600 w-4 h-4" ${cfg.beforeClass15m ? 'checked' : ''} />
              </label>
              <label class="flex items-center justify-between gap-2 cursor-pointer">
                <span><b>Nhắc lịch dạy ngày mai</b> mỗi tối lúc <input id="lp-evening-time" type="time" value="${esc(cfg.eveningTime || '20:30')}" class="px-2 py-0.5 rounded-lg border border-slate-300 bg-white text-xs font-bold ml-1" /></span>
                <input type="checkbox" data-lp-opt="eveningTomorrow" class="accent-blue-600 w-4 h-4" ${cfg.eveningTomorrow ? 'checked' : ''} />
              </label>
              <label class="flex items-center justify-between gap-2 cursor-pointer">
                <span><b>Báo tiền học phí vào</b> khi có giao dịch SePay mới</span>
                <input type="checkbox" data-lp-opt="sepayPaid" class="accent-blue-600 w-4 h-4" ${cfg.sepayPaid ? 'checked' : ''} />
              </label>
            </div>
          ` : `
            <div class="space-y-3">
              <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div class="font-bold text-slate-800">Bước 1: Điền VAPID Public Key (tạo miễn phí 1 lần trên web hoặc npx web-push)</div>
                <div class="flex flex-wrap gap-2">
                  <input id="lp-vapid" value="${esc(vapid)}" placeholder="Dán VAPID Public Key..." class="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-xs" />
                  <button type="button" id="lp-save-vapid" class="btn-primary text-xs">Lưu &amp; Đăng ký iPhone</button>
                </div>
              </div>

              <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-bold text-slate-800">Bước 2: Chạy SQL tạo bảng lưu thiết bị trên Supabase</span>
                  <button type="button" id="lp-copy-sql" class="px-2.5 py-1 rounded-lg theme-accent-btn font-bold">Copy SQL</button>
                </div>
                <textarea readonly rows="4" class="w-full p-2 rounded-lg border border-slate-200 bg-white font-mono text-[11px]">${esc(cs.buildPushSetupSql(wsId))}</textarea>
              </div>

              <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-bold text-slate-800">Bước 3: Tạo Edge Function "send-class-push" trên Supabase</span>
                  <button type="button" id="lp-copy-fn" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold">Copy Code</button>
                </div>
                <textarea readonly rows="5" class="w-full p-2 rounded-lg border border-slate-200 bg-white font-mono text-[11px]">${esc(cs.buildPushEdgeFunctionCode())}</textarea>
              </div>
            </div>
          `}
        </div>
      `;
    };

    openModal({
      title: 'Thông báo màn hình khóa iPhone',
      size: 'lg',
      bodyHtml: `<div id="lp-root">${renderBody()}</div>`,
      footerHtml: `<button type="button" id="lp-close" class="btn-secondary">Đóng</button>`,
      onMount: (root, close) => {
        const rerender = () => {
          root.querySelector('#lp-root').innerHTML = renderBody();
          bind();
        };
        const bind = () => {
          root.querySelectorAll('[data-lp-tab]').forEach((b) => b.addEventListener('click', () => {
            activeTab = b.dataset.lpTab;
            rerender();
          }));
          root.querySelector('#lp-enable')?.addEventListener('click', async () => {
            const res = await cs.subscribeWebPush();
            showToast(res.message, res.ok ? 'success' : 'warning');
            rerender();
          });
          root.querySelector('#lp-test-5s')?.addEventListener('click', async () => {
            const todaySched = global.Store.getScheduledGroupsForOffset(0);
            const nextIt = (todaySched.items || []).find((it) => !it.offRecord);
            const body = nextIt
              ? `Hôm nay ${nextIt.defaultSlot || ''} · ${nextIt.group.name} (${nextIt.activeCount} HS). Chạm để mở điểm danh!`
              : 'Hôm nay chưa có ca dạy cố định · Chạm để mở Toán Thầy Việt.';
            const res = await cs.sendTestLockScreenNotification(5000, 'Toán Thầy Việt — Nhắc lịch dạy', body);
            if (!res.ok) return showToast(res.message, 'warning');
            showToast('Đã hẹn! Hãy khóa màn hình iPhone ngay — thông báo sẽ hiện sau 5 giây.');
          });
          root.querySelectorAll('[data-lp-opt]').forEach((chk) => chk.addEventListener('change', (e) => {
            cs.savePushSettings({ [chk.dataset.lpOpt]: e.target.checked });
            showToast('Đã lưu tùy chọn thông báo!');
          }));
          root.querySelector('#lp-evening-time')?.addEventListener('change', (e) => {
            cs.savePushSettings({ eveningTime: e.target.value || '20:30' });
            showToast('Đã lưu giờ nhắc buổi tối!');
          });
          root.querySelector('#lp-save-vapid')?.addEventListener('click', async () => {
            const val = root.querySelector('#lp-vapid')?.value || '';
            cs.setVapidPublicKey(val);
            const res = await cs.subscribeWebPush();
            showToast(res.message, res.ok ? 'success' : 'warning');
            rerender();
          });
          root.querySelector('#lp-copy-sql')?.addEventListener('click', () => {
            const wsId = (cs.state && cs.state.workspaceId) || 'lop-toan-thay-viet';
            copyText(cs.buildPushSetupSql(wsId)).then(() => showToast('Đã copy SQL! Dán vào Supabase → SQL Editor → Run.'));
          });
          root.querySelector('#lp-copy-fn')?.addEventListener('click', () => {
            copyText(cs.buildPushEdgeFunctionCode()).then(() => showToast('Đã copy code Edge Function!'));
          });
        };
        root.querySelector('#lp-close')?.addEventListener('click', close);
        bind();
      }
    });
  }

  // ===== MÀN HÌNH CHỌN NHÓM LỚP (TỐI GIẢN: CHỈ TÊN NHÓM + SỐ HS) =====
  function renderGroupDirectory(uiState = {}) {
    const stats = global.Store.getStats();
    const isAdmin = global.Store.isAdmin();
    const canRevenue = global.Store.canViewRevenue();
    const byGroup = stats.byGroup || [];
    const gradeFilter = uiState.groupsGradeFilter || 'all';
    const gradeOf = (code) => {
      const m = String(code || '').match(/^(\d{2})/);
      return m ? m[1] : 'khac';
    };
    const availableGrades = ['10', '11', '12'].filter((g) => byGroup.some((r) => gradeOf(r.group.code) === g));
    const filtered = gradeFilter === 'all' ? byGroup : byGroup.filter((r) => gradeOf(r.group.code) === gradeFilter);

    const renderGroupRow = (row) => {
      const pct = row.periodPlanned > 0 ? Math.min(100, Math.round((row.periodTaught / row.periodPlanned) * 100)) : 0;
      return `
        <button type="button" data-action="select-group" data-group="${esc(row.group.code)}" class="ios-list-row">
          <div class="flex items-center gap-3 min-w-0 flex-1">
            <span class="ios27-group-badge tabular-nums" style="--grp-color:${row.group.color}">${esc(row.group.code)}</span>
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5 min-w-0">
                <span class="font-bold text-[16px] leading-snug text-slate-900 truncate">${esc(row.group.name)}</span>
                <span class="text-xs font-semibold text-slate-500 shrink-0 tabular-nums">· ${row.activeCount} HS</span>
              </div>
              <div class="text-xs text-slate-500 mt-0.5 truncate tabular-nums">
                ${esc(row.periodName || 'Tổng')}: <b class="text-slate-700">${row.periodTaught}${row.periodPlanned > 0 ? '/' + row.periodPlanned : ''}b</b>${row.periodPlanned > 0 ? ` (${pct}%)` : ''}
              </div>
              ${row.periodPlanned > 0 ? `
                <div class="mt-1.5 h-[3px] w-full max-w-[140px] rounded-full overflow-hidden" style="background:rgba(148,163,184,0.24);">
                  <div class="h-full rounded-full" style="width:${pct}%;background:${row.group.color};"></div>
                </div>
              ` : ''}
            </div>
          </div>
          <div class="flex items-center gap-2 shrink-0 tabular-nums">
            <div class="text-right">
              ${row.unpaidCount > 0
                ? `<div class="text-[12.5px] font-bold text-rose-600">Thiếu ${row.unpaidCount} HS</div>${canRevenue ? `<div class="text-[10.5px] font-medium text-slate-500">${global.Store.formatMoney(row.remainingDebt)}</div>` : ''}`
                : `<span class="text-xs font-bold text-emerald-700">✓ Đủ HP</span>`}
            </div>
            <span class="ios-chevron">›</span>
          </div>
        </button>
      `;
    };

    const sectionsHtml = (() => {
      if (filtered.length === 0) {
        return `<div class="ios-inset-list p-6 text-center text-sm text-slate-400">Chưa có nhóm lớp nào trong mục này.</div>`;
      }
      if (gradeFilter !== 'all') {
        return `<div class="ios-inset-list">${filtered.map(renderGroupRow).join('')}</div>`;
      }
      const order = ['10', '11', '12', 'khac'];
      return order.map((gKey) => {
        const list = filtered.filter((r) => gradeOf(r.group.code) === gKey);
        if (list.length === 0) return '';
        const stuSum = list.reduce((acc, r) => acc + (r.activeCount || 0), 0);
        const label = gKey === 'khac' ? 'Nhóm khác' : `Khối ${gKey}`;
        return `
          <div>
            <div class="ios27-section-label">
              <span>${label}</span>
              <span class="font-semibold opacity-75 normal-case tracking-normal tabular-nums">${list.length} nhóm · ${stuSum} HS</span>
            </div>
            <div class="ios-inset-list">${list.map(renderGroupRow).join('')}</div>
          </div>
        `;
      }).join('');
    })();

    return `
      <div class="space-y-3">
        <!-- BANNER NHÓM LỚP CỐ ĐỊNH + BỘ LỌC KHỐI VIÊN THUỐC iOS 27 -->
        <div class="grp-fixed-head">
          <div class="card-pro overflow-hidden">
            <div class="px-3.5 py-2.5 theme-hero-head text-white flex items-center justify-between gap-2.5">
              <div class="flex items-center gap-2.5 min-w-0">
                <span class="w-9 h-9 rounded-xl bg-white/18 border border-white/25 text-white inline-flex items-center justify-center shrink-0">
                  <i data-lucide="users" class="w-4 h-4"></i>
                </span>
                <div class="min-w-0">
                  <h1 class="text-[17px] sm:text-[19px] font-bold text-white tracking-[-0.01em] leading-tight truncate">Nhóm lớp</h1>
                  <p class="text-[11px] text-white/85 font-medium leading-tight mt-0.5 truncate tabular-nums">${byGroup.length} nhóm · ${stats.activeStudents} HS đang học</p>
                </div>
              </div>
              ${isAdmin ? `
                <button data-action="add-group" class="hero-action-btn h-8 px-3 rounded-full bg-white/18 hover:bg-white/28 border border-white/30 text-white text-xs font-bold inline-flex items-center justify-center gap-1 shrink-0 whitespace-nowrap transition">
                  <i data-lucide="plus" class="w-3.5 h-3.5 shrink-0"></i> <span>Thêm nhóm</span>
                </button>
              ` : ''}
            </div>
            ${availableGrades.length > 1 ? `
              <div class="p-1.5 bg-white/90">
                <div class="grid gap-1 p-1 rounded-full bg-teal-900/10" style="grid-template-columns: repeat(${availableGrades.length + 1}, minmax(0, 1fr));">
                  <button type="button" data-action="groups-grade-filter" data-grade="all" class="py-1.5 px-2 rounded-full text-xs font-bold transition whitespace-nowrap ${gradeFilter === 'all' ? 'theme-accent-btn shadow-sm' : 'text-teal-950/75 hover:text-teal-950'}">Tất cả</button>
                  ${availableGrades.map((g) => `
                    <button type="button" data-action="groups-grade-filter" data-grade="${g}" class="py-1.5 px-2 rounded-full text-xs font-bold transition whitespace-nowrap ${gradeFilter === g ? 'theme-accent-btn shadow-sm' : 'text-teal-950/75 hover:text-teal-950'}">Khối ${g}</button>
                  `).join('')}
                </div>
              </div>
            ` : ''}
          </div>
        </div>

        <div class="grp-scroll-body ${availableGrades.length <= 1 ? 'no-filter' : ''} space-y-3.5 tabular-nums">
          ${sectionsHtml}
        </div>
      </div>
    `;
  }

  // ===== NHẬT KÝ THAO TÁC GẦN ĐÂY (ĐỒNG BỘ PC <-> IPHONE <-> TRỢ GIẢNG) =====
  function openActivityLogsModal() {
    let filterCat = 'all';
    const renderList = () => {
      const logs = (global.Store.data.activityLogs || []).filter((l) => filterCat === 'all' || l.category === filterCat);
      if (logs.length === 0) {
        return '<p class="text-sm text-slate-400 py-8 text-center">Chưa có nhật ký thao tác nào trong mục này.</p>';
      }
      const badge = (cat) => {
        if (cat === 'attendance') return '<span class="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold shrink-0">Điểm danh</span>';
        if (cat === 'payment') return '<span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold shrink-0">Học phí</span>';
        return '<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold shrink-0">Khác</span>';
      };
      return `<div class="ios-inset-list">` + logs.map((l) => `
        <div class="ios-debt-row space-y-1 text-xs">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-1.5 min-w-0">
              ${badge(l.category)}
              <span class="font-bold text-slate-900 truncate">${esc(l.title)}</span>
            </div>
            <span class="text-[11px] font-semibold text-slate-400 shrink-0 tabular-nums">${esc(l.timeStr)} · ${esc(l.dateStr)}</span>
          </div>
          <div class="flex items-center justify-between gap-2 text-[11px] text-slate-500">
            <span class="truncate">${esc(l.detail || '—')}</span>
            <span class="font-semibold text-slate-400 shrink-0">${esc(l.actor)} · ${esc(l.device)}</span>
          </div>
        </div>
      `).join('') + `</div>`;
    };

    openModal({
      title: 'Nhật ký thao tác (50 mục)',
      size: 'lg',
      bodyHtml: `
        <div class="space-y-3">
          <div class="grid grid-cols-3 gap-1 p-1 rounded-full bg-teal-900/10 text-xs font-bold">
            <button type="button" data-log-cat="all" class="h-8 rounded-full theme-accent-btn shadow-xs transition">Tất cả</button>
            <button type="button" data-log-cat="attendance" class="h-8 rounded-full text-teal-950/75 transition">Điểm danh</button>
            <button type="button" data-log-cat="payment" class="h-8 rounded-full text-teal-950/75 transition">Học phí</button>
          </div>
          <div id="act-logs-list" class="max-h-[58vh] overflow-y-auto pr-0.5">${renderList()}</div>
        </div>
      `,
      footerHtml: `<button type="button" id="act-logs-close" class="btn-secondary !rounded-full w-full sm:w-auto">Đóng</button>`,
      onMount: (root, close) => {
        root.querySelector('#act-logs-close')?.addEventListener('click', close);
        root.querySelectorAll('[data-log-cat]').forEach((b) => {
          b.addEventListener('click', () => {
            filterCat = b.dataset.logCat;
            root.querySelectorAll('[data-log-cat]').forEach((x) => {
              const on = x.dataset.logCat === filterCat;
              x.className = on ? 'h-8 rounded-full theme-accent-btn shadow-xs transition' : 'h-8 rounded-full text-teal-950/75 transition';
            });
            root.querySelector('#act-logs-list').innerHTML = renderList();
          });
        });
      }
    });
  }

  global.Views = {
    isoToday,
    isoToVN,
    vnToIso,
    renderGroupDirectory,
    openActivityLogsModal,
    renderGroupWorkspace,
    renderHome,
    renderOverview,
    renderSettings,
    openQuickNoteModal,
    openAllDebtModal,
    openMakeupTrackerModal,
    openAdvancePeriodModal,
    openBatchCustomFeeModal,
    openMessageTemplatesModal,
    openRescheduleGroupModal,
    openScheduleReminderModal,
    openCurriculumProgressModal,
    openTrialStudentsModal,
    openMonthlyReportModal,
    openExcelModal,
    openPrintGroupListModal,
    openPeriodStatsModal,
    openBatchCollectModal,
    openGlobalSearchModal,
    openCancelSessionModal,
    openEarlyCancelForGroup,
    openCancelledSessionDetailModal,
    openCloudSyncModal,
    openAutoQrReconcileModal,
    openLockScreenPushModal,
    openDropStudentModal,
    openRefundModal,
    openNewTermModal,
    openNewSessionModal,
    quickAttendToday,
    openManageTimeSlotsModal,
    openStudentDetailModal,
    openAddStudentModal,
    openRejoinStudentModal,
    openDuplicateWarningModal,
    openAttendanceModal,
    openAbsenceHistoryModal,
    openBatchRemindModal,
    openReportCardModal,
    openPaymentLogModal,
    openWeeklyScheduleModal,
    renderWeeklySchedulePage,
    bindWeeklySchedulePage,
    renderGlobalSearchPage,
    bindGlobalSearchPage,
    openEditAllWeeklySchedulesModal,
    openStudentFeeConfigModal,
    openQuickMoneyModal,
    openReceiptModal,
    openManagePeriodsModal,
    openVietQrModal,
    openGroupModal,
    openTransferModal,
    openStudentModal,
    openScoreModal,
    openBatchScoreModal
  };
})(window);

