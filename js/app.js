// Bộ điều khiển chính — Quản lý theo từng Nhóm, Ca Đêm (Đ), Điểm danh + Báo vắng Zalo, VietQR & Nhiều đợt thu
(function (global) {
  const { esc, showToast, openZaloWithMessage, openZaloRecipientPicker, confirmModal, promptModal } = global.UI;

  const APP_VERSION = 'v413';
  const VALID_THEMES = ['auto', 'apple', 'moc89', 'minimal', 'flat', 'hybrid', 'bank', 'burgundy', 'royal', 'graphite', 'twilight'];
  const systemDarkMq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const resolveEffectiveTheme = (t) => (t === 'auto' ? (systemDarkMq && systemDarkMq.matches ? 'twilight' : 'apple') : t);
  const savedTheme = localStorage.getItem('ql_theme_v4') || 'moc89';
  const uiState = {
    mode: 'home', // 'home' | 'overview' | 'groups' | 'group' | 'schedule' | 'search' | 'settings'
    activeGroup: '12.1',
    scheduleWeekOffset: 0,
    homeWeekOffset: 0,
    homeDayOffset: 0,
    homeMonthOffset: 0,
    homeMonthPickerOpen: false,
    homeMonthSelectedIso: '',
    homeMonthShowCodes: false,
    homeSubMode: 'day',
    showHomeOffSessions: localStorage.getItem('ql_home_show_off_v1') === '1',
    overviewSubMode: 'stats',
    groupsGradeFilter: 'all',
    globalSearchQuery: '',
    compactStudents: localStorage.getItem('ql_compact_stu_v2') !== '0',
    groupSubMode: 'students', // 'students' | 'scores' | 'school-scores'
    groupPayFilter: 'all',
    groupSort: localStorage.getItem('ql_group_sort_v2') || 'name',
    groupSearch: '',
    showDropped: false,
    openMenuId: null,
    quickShift: 'T',
    quickDateIso: global.Views.isoToday(0),
    schoolScoreFilter: { search: '', schoolClass: 'all', issueOnly: false },
    theme: VALID_THEMES.includes(savedTheme) ? savedTheme : 'moc89',
    loginRole: 'admin'
  };

  function applyTheme(theme) {
    uiState.theme = VALID_THEMES.includes(theme) ? theme : 'moc89';
    localStorage.setItem('ql_theme_v4', uiState.theme);
    const eff = resolveEffectiveTheme(uiState.theme);
    if (eff === 'hybrid') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', eff);
    try {
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) {
        const colors = {
          apple: '#ffffff',
          moc89: '#f2f6f6',
          flat: '#f7f8fa',
          hybrid: '#f4f7fb',
          bank: '#ffffff',
          minimal: '#f1f6f5',
          burgundy: '#ffffff',
          royal: '#ffffff',
          graphite: '#ffffff',
          twilight: '#000000'
        };
        meta.setAttribute('content', colors[eff] || '#ffffff');
      }
    } catch {}
  }

  if (systemDarkMq && systemDarkMq.addEventListener) {
    systemDarkMq.addEventListener('change', () => {
      if (uiState.theme === 'auto') {
        applyTheme('auto');
        if (global.Store && global.Store.user) render();
      }
    });
  }

  function renderLogin() {
    const role = uiState.loginRole;
    return `
      <div class="app-shell-root flex items-center justify-center p-5 login-bg relative">
        <button type="button" data-action="cycle-theme" class="fixed top-4 right-4 z-20 h-9 px-3 rounded-full ios27-spring bg-white/80 backdrop-blur-xl border border-white/60 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 shadow-sm" title="Đổi giao diện">
          <i data-lucide="palette" class="w-3.5 h-3.5"></i><span>Giao diện</span>
        </button>
        <div class="w-full max-w-[380px] login-card rounded-[32px] overflow-hidden backdrop-blur-2xl bg-white/84 border border-white/75 shadow-[0_24px_60px_rgba(15,23,42,0.14)]">
          <div class="p-7 space-y-6">
          <div class="text-center space-y-3">
            <img src="./icon-192.png?v=20261229a" alt="Toán Thầy Việt" class="w-16 h-16 mx-auto rounded-[20px] shadow-md border border-white/80 object-cover" />
            <div>
              <h1 class="text-xl font-bold text-slate-900 tracking-[-0.01em]">Toán Thầy Việt</h1>
              <p class="text-xs text-slate-500 mt-0.5 font-medium">Năm học ${esc(global.Store.data.termName)} · Nhập mã PIN</p>
            </div>
          </div>

          <form id="login-form" class="space-y-4">
            <div class="grid grid-cols-2 gap-1 p-1 rounded-full bg-teal-900/10">
              <button type="button" data-action="choose-role" data-role="admin"
                class="py-2 px-3 rounded-full text-xs font-bold transition ${role === 'admin' ? 'theme-accent-btn shadow-sm' : 'text-teal-950/75 hover:text-teal-950'}">
                Giáo viên
              </button>
              <button type="button" data-action="choose-role" data-role="assistant"
                class="py-2 px-3 rounded-full text-xs font-bold transition ${role === 'assistant' ? 'theme-accent-btn shadow-sm' : 'text-teal-950/75 hover:text-teal-950'}">
                Trợ giảng
              </button>
            </div>

            <div>
              <input id="login-pin" type="password" inputmode="numeric" required placeholder="••••" aria-label="Mã PIN"
                class="login-pin-input w-full h-12 px-5 rounded-full border border-slate-200/90 bg-white/90 text-center text-xl font-bold tracking-[0.45em] outline-none focus:border-teal-500 shadow-inner transition" />
            </div>

            <button type="submit" class="w-full h-11 rounded-full theme-accent-btn text-white text-sm font-bold shadow-md active:scale-[0.98] transition">
              Tiếp tục
            </button>

            <div class="text-center text-[11px] text-slate-400">
              Mặc định · Giáo viên: <span class="font-semibold text-slate-600">1234</span> · Trợ giảng: <span class="font-semibold text-slate-600">0000</span>
            </div>
          </form>
          </div>
        </div>
      </div>
    `;
  }

  function renderShell() {
    const isAdmin = global.Store.isAdmin();
    const groups = global.Store.data.groups;
    const grades = [...new Set(groups.map((g) => g.grade))].sort((a, b) => b - a);
    const themeLabel = uiState.theme === 'auto' ? (resolveEffectiveTheme('auto') === 'twilight' ? 'Tự động (Tối)' : 'Tự động (Sáng)')
      : uiState.theme === 'apple' ? 'Trắng sáng Apple'
      : uiState.theme === 'moc89' ? 'Đại Lâm Mộc 89'
      : uiState.theme === 'flat' ? 'Phẳng tối giản'
      : uiState.theme === 'bank' ? 'Ngân hàng số'
      : uiState.theme === 'minimal' ? 'Ngọc Lục Bảo · Glass'
      : uiState.theme === 'burgundy' ? 'Đỏ đô Sang trọng'
      : uiState.theme === 'royal' ? 'Tím Hoàng Gia'
      : uiState.theme === 'graphite' ? 'Xám Than Chì'
      : uiState.theme === 'twilight' ? 'Nền tối OLED' : 'Sáng cao cấp';
    const themeIcon = uiState.theme === 'auto' ? 'sun-moon'
      : uiState.theme === 'apple' ? 'sun'
      : uiState.theme === 'moc89' ? 'trees'
      : uiState.theme === 'flat' ? 'layout-grid'
      : uiState.theme === 'bank' ? 'landmark'
      : uiState.theme === 'minimal' ? 'sparkles'
      : uiState.theme === 'burgundy' ? 'gem'
      : uiState.theme === 'royal' ? 'crown'
      : uiState.theme === 'graphite' ? 'layers'
      : uiState.theme === 'twilight' ? 'moon' : 'sun';
    const csState = (global.CloudSync && global.CloudSync.state) || { status: 'off' };
    const cloudDot = csState.status === 'synced' ? 'bg-emerald-500'
      : (csState.status === 'syncing' || csState.status === 'connecting') ? 'bg-blue-500 animate-pulse'
      : csState.status === 'offline' ? 'bg-amber-500'
      : csState.status === 'error' ? 'bg-rose-500' : 'bg-slate-300';
    const cloudLabel = csState.status === 'synced' ? 'Cloud: Đã đồng bộ'
      : (csState.status === 'syncing' || csState.status === 'connecting') ? 'Đang đồng bộ...'
      : csState.status === 'offline' ? 'Cloud: Ngoại tuyến'
      : csState.status === 'error' ? 'Cloud: Lỗi kết nối' : 'Đồng bộ iPhone';
    const todayPendingCount = (() => {
      try {
        const sc = global.Store.getScheduledGroupsForOffset(0);
        return (sc && Array.isArray(sc.items)) ? sc.items.filter((it) => !it.todaySession && !it.offRecord).length : 0;
      } catch { return 0; }
    })();

    return `
      <div class="app-shell-root flex flex-col lg:flex-row">
        <!-- SIDEBAR DESKTOP XANH NAVY SANG TRỌNG -->
        <aside class="hidden lg:flex lg:flex-col lg:w-64 app-sidebar sticky top-0 h-dvh shrink-0">
          <button type="button" data-action="open-home" class="w-full px-4 h-16 flex items-center gap-3 sidebar-brand text-left transition cursor-pointer" title="Bấm để về Trang chủ">
            <img src="./icon-192.png?v=20261229a" decoding="sync" alt="Toán Thầy Việt" class="w-9 h-9 rounded-[11px] bg-[#14535c] shadow-md border border-white/15 object-cover shrink-0" />
            <div class="min-w-0">
              <div class="font-bold text-sm sidebar-brand-title tracking-tight truncate">Toán Thầy Việt</div>
              <div class="text-[11px] font-semibold sidebar-brand-sub">Năm học ${esc(global.Store.data.termName)}</div>
            </div>
          </button>

          <div class="flex-1 overflow-y-auto px-3 py-4 space-y-5">
            <div class="space-y-1">
              <button data-action="open-global-search" class="nav-item sidebar-search !rounded-full mb-2">
                <span class="inline-flex items-center gap-2"><i data-lucide="search" class="w-3.5 h-3.5"></i> Tất cả HS</span>
                <span class="text-[10px] font-mono sidebar-kbd px-1.5 py-0.5 rounded-full">Ctrl K</span>
              </button>
              <button data-action="open-home" class="nav-item !rounded-full ${(uiState.mode === 'home' || uiState.mode === 'schedule') ? 'active' : ''}">
                <span class="inline-flex items-center gap-2.5"><i data-lucide="home" class="w-4 h-4"></i> Trang chủ</span>
                ${todayPendingCount > 0 ? `<span class="nav-count !rounded-full !bg-rose-500 !text-white">${todayPendingCount}</span>` : ''}
              </button>
              <button data-action="open-overview" class="nav-item !rounded-full ${uiState.mode === 'overview' ? 'active' : ''}">
                <span class="inline-flex items-center gap-2.5"><i data-lucide="layout-grid" class="w-4 h-4"></i> Tổng hợp &amp; Báo cáo</span>
              </button>
              <button data-action="open-settings" class="nav-item !rounded-full ${uiState.mode === 'settings' ? 'active' : ''}">
                <span class="inline-flex items-center gap-2.5"><i data-lucide="settings" class="w-4 h-4"></i> Cài đặt hệ thống</span>
              </button>
            </div>

            ${grades.map((gr) => {
              const list = groups.filter((g) => g.grade === gr);
              return `
                <div>
                  <div class="px-2.5 mb-1.5 flex items-center justify-between">
                    <span class="text-[10px] font-bold uppercase tracking-wider sidebar-section-label">Khối ${gr}</span>
                  </div>
                  <div class="space-y-0.5">
                    ${list.map((g) => {
                      const cnt = global.Store.data.students.filter((s) => s.groupCode === g.code && s.status === 'active').length;
                      const isAct = uiState.mode === 'group' && uiState.activeGroup === g.code;
                      return `
                        <button data-action="select-group" data-group="${esc(g.code)}" class="nav-item !rounded-full ${isAct ? 'active' : ''}">
                          <span class="inline-flex items-center gap-2.5 min-w-0">
                            <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${g.color}"></span>
                            <span class="truncate">${esc(g.name)}</span>
                          </span>
                          <span class="tabular-nums text-[11px] px-2 py-0.5 rounded-full nav-count">${cnt}</span>
                        </button>
                      `;
                    }).join('')}
                  </div>
                </div>
              `;
            }).join('')}

            ${isAdmin ? `
              <button data-action="add-group" class="w-full py-2 px-3 rounded-full sidebar-add-btn text-xs font-semibold transition flex items-center justify-center gap-1.5">
                <i data-lucide="plus" class="w-3.5 h-3.5"></i> Tạo nhóm lớp mới
              </button>
            ` : ''}
          </div>

          <div class="p-3 border-t sidebar-divider space-y-1.5">
            <button data-action="hard-refresh" class="nav-item !rounded-full !py-2" title="Tải lại dữ liệu &amp; giao diện mới nhất (F5)">
              <span class="inline-flex items-center gap-2 text-xs"><i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i> Làm mới (F5)</span>
            </button>
            <button data-action="open-cloud-sync" class="nav-item !rounded-full !py-2">
              <span class="inline-flex items-center gap-2 text-xs">
                <span class="w-2 h-2 rounded-full ${cloudDot}"></span>
                <span>${cloudLabel}</span>
              </span>
              <i data-lucide="cloud" class="w-3.5 h-3.5 opacity-70"></i>
            </button>
            <button data-action="cycle-theme" class="nav-item !rounded-full !py-2">
              <span class="inline-flex items-center gap-2 text-xs"><i data-lucide="${themeIcon}" class="w-3.5 h-3.5"></i> ${themeLabel}</span>
            </button>
            <div class="px-3 py-2 rounded-2xl sidebar-user-card flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="text-xs font-bold text-white truncate">${isAdmin ? 'Giáo viên' : 'Trợ giảng'}</div>
                <div class="text-[10px] text-slate-400">${isAdmin ? 'Toàn quyền' : 'Ẩn doanh thu'}</div>
              </div>
              <button data-action="logout" class="w-8 h-8 rounded-full text-slate-300 hover:text-rose-400 hover:bg-rose-500/15 inline-flex items-center justify-center transition" title="Đăng xuất">
                <i data-lucide="log-out" class="w-4 h-4"></i>
              </button>
            </div>
          </div>
        </aside>

        <!-- HEADER KÍNH MỜ GỌN CHO iPHONE / TABLET (TỐI ƯU iOS) -->
        <header class="lg:hidden sticky top-0 z-30 ios-header safe-top">
          <div class="px-3.5 py-2.5 flex items-center justify-between gap-2">
            <button type="button" data-action="header-brand-tap" class="flex items-center gap-2 min-w-0 text-left active:opacity-75 transition" title="Chạm để lên đầu trang hoặc về Trang chủ">
              <img src="./icon-192.png?v=20261229a" decoding="sync" alt="Toán Thầy Việt" class="w-8 h-8 rounded-[9px] bg-[#14535c] shadow-xs border border-black/5 object-cover shrink-0" />
              <div class="min-w-0">
                <div class="font-bold text-[14px] text-slate-900 tracking-tight leading-tight truncate">Toán Thầy Việt</div>
                <div class="text-[10px] font-semibold text-slate-500 leading-tight">${esc(global.Store.data.termName)}</div>
              </div>
            </button>
            <div class="flex items-center gap-1 shrink-0">
              <button data-action="hard-refresh" class="w-8 h-8 rounded-full bg-slate-100/90 text-slate-600 flex items-center justify-center active:scale-95 transition" title="Làm mới dữ liệu &amp; giao diện (F5)">
                <i data-lucide="refresh-cw" class="w-4 h-4"></i>
              </button>
              <button data-action="open-cloud-sync" class="w-8 h-8 rounded-full bg-slate-100/90 text-slate-600 flex items-center justify-center relative active:scale-95 transition" title="${cloudLabel}">
                <i data-lucide="cloud" class="w-4 h-4"></i>
                <span data-cloud-dot class="w-2 h-2 rounded-full ${cloudDot} absolute top-1 right-1 ring-2 ring-white"></span>
              </button>
              <button data-action="cycle-theme" class="w-8 h-8 rounded-full bg-slate-100/90 text-slate-600 flex items-center justify-center active:scale-95 transition" title="Đổi giao diện">
                <i data-lucide="${themeIcon}" class="w-4 h-4"></i>
              </button>
              <button data-action="logout" class="w-8 h-8 rounded-full bg-slate-100/90 text-slate-500 hover:text-rose-600 flex items-center justify-center active:scale-95 transition" title="Đăng xuất">
                <i data-lucide="log-out" class="w-4 h-4"></i>
              </button>
            </div>
          </div>
        </header>

        <!-- NỘI DUNG CHÍNH -->
        <main data-rendered-mode="${esc(uiState.mode)}" class="flex-1 min-w-0 px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 pb-32 lg:pb-12 max-w-[1480px] w-full mx-auto">
          ${uiState.mode === 'home' ? global.Views.renderHome(uiState)
            : uiState.mode === 'overview' ? global.Views.renderOverview(uiState)
            : uiState.mode === 'schedule' ? global.Views.renderWeeklySchedulePage(uiState.scheduleWeekOffset)
            : uiState.mode === 'search' ? global.Views.renderGlobalSearchPage(uiState.globalSearchQuery)
            : uiState.mode === 'groups' ? global.Views.renderGroupDirectory(uiState)
            : uiState.mode === 'settings' ? global.Views.renderSettings(APP_VERSION)
            : global.Views.renderGroupWorkspace(uiState)}
        </main>

        <!-- NÚT ĐIỂM DANH 1 CHẠM TRÊN ĐIỆN THOẠI (CHỈ HIỆN Ở TAB HS ĐỂ KHÔNG CHE NÚT Ở CÁC TAB KHÁC) -->
        <div id="mobile-att-fab" class="${(uiState.mode === 'group' && (uiState.groupSubMode || 'students') === 'students') ? '' : 'hidden '}lg:hidden fixed right-4 z-30" style="bottom: calc(env(safe-area-inset-bottom, 0px) + 4.85rem);">
          <button data-action="quick-attend-today" data-group="${esc(uiState.activeGroup)}"
            class="h-11 px-4 rounded-full theme-accent-btn active:scale-95 text-white shadow-lg text-xs font-bold inline-flex items-center gap-2 transition">
            <i data-lucide="calendar-check-2" class="w-4 h-4"></i>
            <span id="mobile-att-fab-lbl">Điểm danh ${esc(uiState.activeGroup)}</span>
          </button>
        </div>

        <!-- NÚT LÊN ĐẦU TRANG KÍNH MỜ iOS 27 (TỰ HIỆN KHI CUỘN SÂU) -->
        <button type="button" id="btn-scroll-top" data-action="scroll-top" aria-label="Lên đầu trang"
          class="hidden fixed left-4 lg:left-auto lg:right-6 z-30 w-10 h-10 rounded-full ios27-glass-fab ios27-spring items-center justify-center transition"
          style="bottom: calc(env(safe-area-inset-bottom, 0px) + 5.1rem);">
          <i data-lucide="arrow-up" class="w-4 h-4"></i>
        </button>

        <!-- THANH ĐIỀU HƯỚNG ĐÁY CHUẨN iOS (BOTTOM TAB BAR) -->
        <nav class="lg:hidden ios-tab-bar" aria-label="Điều hướng chính">
          <button type="button" data-action="open-home" class="ios-tab-btn ${(uiState.mode === 'home' || uiState.mode === 'schedule') ? 'active' : ''}">
            <span class="ios-tab-icon-wrap relative"><i data-lucide="home" class="w-[18px] h-[18px]"></i>${todayPendingCount > 0 ? `<span class="ios-tab-badge absolute -top-1.5 -right-1.5 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-500 text-white text-[9.5px] font-bold leading-[15px] text-center ring-[1.5px] ring-white/90 shadow-xs">${todayPendingCount}</span>` : ''}</span>
            <span>Trang chủ</span>
          </button>
          <button type="button" data-action="open-overview" class="ios-tab-btn ${uiState.mode === 'overview' ? 'active' : ''}">
            <span class="ios-tab-icon-wrap"><i data-lucide="layout-grid" class="w-[18px] h-[18px]"></i></span>
            <span>Tổng hợp</span>
          </button>
          <button type="button" data-action="open-groups-picker" class="ios-tab-btn ${(uiState.mode === 'groups' || uiState.mode === 'group') ? 'active' : ''}">
            <span class="ios-tab-icon-wrap"><i data-lucide="users" class="w-[18px] h-[18px]"></i></span>
            <span>Nhóm lớp</span>
          </button>
          <button type="button" data-action="open-global-search" class="ios-tab-btn ${uiState.mode === 'search' ? 'active' : ''}">
            <span class="ios-tab-icon-wrap"><i data-lucide="search" class="w-[18px] h-[18px]"></i></span>
            <span>Tất cả HS</span>
          </button>
          <button type="button" data-action="open-settings" class="ios-tab-btn ${uiState.mode === 'settings' ? 'active' : ''}">
            <span class="ios-tab-icon-wrap"><i data-lucide="settings" class="w-[18px] h-[18px]"></i></span>
            <span>Cài đặt</span>
          </button>
        </nav>
      </div>
    `;
  }

  // Cập nhật cục bộ nội dung bên trong <main> cho cả 5 tab chính & tab con (giữ nguyên header, banner cố định & thanh tab kính mờ đáy => 0 chớp nháy)
  function patchMainView(animCls, resetScroll = false) {
    const mainEl = document.querySelector('main');
    if (!mainEl) { render(); return; }
    let html = '';
    if (uiState.mode === 'home') html = global.Views.renderHome(uiState);
    else if (uiState.mode === 'overview') html = global.Views.renderOverview(uiState);
    else if (uiState.mode === 'schedule') html = global.Views.renderWeeklySchedulePage(uiState.scheduleWeekOffset);
    else if (uiState.mode === 'search') html = global.Views.renderGlobalSearchPage(uiState.globalSearchQuery);
    else if (uiState.mode === 'groups') html = global.Views.renderGroupDirectory(uiState);
    else if (uiState.mode === 'settings') html = global.Views.renderSettings(APP_VERSION);
    else if (uiState.mode === 'group') html = global.Views.renderGroupWorkspace(uiState);
    else { render(); return; }

    const prevMode = mainEl.dataset.renderedMode || '';
    const m = uiState.mode;
    if (resetScroll) {
      window.scrollTo(0, 0);
      document.querySelector('.ios-tab-bar')?.classList.remove('is-compact');
      const topBtn = document.getElementById('btn-scroll-top');
      if (topBtn) { topBtn.classList.add('hidden'); topBtn.classList.remove('inline-flex'); }
    }

    // Giữ nguyên tầng kính cố định .grp-fixed-head ngay cả khi đổi giữa Trang chủ ↔ Tổng hợp ↔ Nhóm lớp ↔ Chi tiết nhóm ↔ Cài đặt (không hủy GPU backdrop-filter => 0 chớp trên iPhone)
    const liveHead = mainEl.querySelector('.grp-fixed-head');
    const liveBody = mainEl.querySelector('.grp-scroll-body');
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    const nextHead = tmp.querySelector('.grp-fixed-head');
    const nextBody = tmp.querySelector('.grp-scroll-body');
    if (liveHead && liveBody && nextHead && nextBody) {
      if (prevMode === m) {
        const curBtns = liveHead.querySelectorAll('button');
        const nextBtns = nextHead.querySelectorAll('button');
        if (curBtns.length === nextBtns.length) {
          curBtns.forEach((b, i) => {
            b.className = nextBtns[i].className;
            b.innerHTML = nextBtns[i].innerHTML;
          });
        } else {
          liveHead.innerHTML = nextHead.innerHTML;
        }
      } else {
        liveHead.className = nextHead.className;
        liveHead.innerHTML = nextHead.innerHTML;
      }
      liveBody.className = nextBody.className;
      liveBody.innerHTML = nextBody.innerHTML;
    } else {
      mainEl.innerHTML = html;
    }
    mainEl.dataset.renderedMode = m;

    // Đồng bộ nút active trên thanh tab đáy & sidebar PC
    document.querySelectorAll('.ios-tab-btn').forEach((b) => {
      const a = b.dataset.action;
      const on = (a === 'open-home' && (m === 'home' || m === 'schedule'))
        || (a === 'open-overview' && m === 'overview')
        || (a === 'open-groups-picker' && (m === 'groups' || m === 'group'))
        || (a === 'open-global-search' && m === 'search')
        || (a === 'open-settings' && m === 'settings');
      b.classList.toggle('active', on);
    });
    document.querySelectorAll('aside .nav-item').forEach((b) => {
      const a = b.dataset.action;
      const on = (a === 'open-home' && (m === 'home' || m === 'schedule'))
        || (a === 'open-overview' && m === 'overview')
        || (a === 'open-settings' && m === 'settings')
        || (a === 'select-group' && m === 'group' && b.dataset.group === uiState.activeGroup);
      b.classList.toggle('active', on);
    });

    // Đồng bộ nút Điểm danh nổi trên mobile
    const fab = document.getElementById('mobile-att-fab');
    if (fab) {
      const showFab = m === 'group' && (uiState.groupSubMode || 'students') === 'students';
      fab.classList.toggle('hidden', !showFab);
      const fabBtn = fab.querySelector('button[data-action="quick-attend-today"]');
      const fabLbl = fab.querySelector('#mobile-att-fab-lbl');
      if (fabBtn) fabBtn.dataset.group = uiState.activeGroup || '';
      if (fabLbl) fabLbl.textContent = `Điểm danh ${uiState.activeGroup || ''}`;
    }

    if (global.lucide) global.lucide.createIcons();
    bindForms();
    if (animCls) {
      const body = mainEl.querySelector('.grp-scroll-body, .gsp-scroll-body, .wkp-scroll-body');
      if (body) {
        body.classList.remove('ios27-cal-next', 'ios27-cal-prev', 'ios27-cal-fade');
        void body.offsetWidth;
        body.classList.add(animCls);
      }
    }
  }

  // Cập nhật cục bộ vùng nội dung Trang chủ (không vẽ lại header/banner/tab đáy => hết hoàn toàn chớp nháy)
  function patchHomeBody(animTargetSelector, animCls) {
    if (uiState.mode !== 'home') { render(); return; }
    const liveBody = document.querySelector('main .grp-scroll-body');
    if (!liveBody) { render(); return; }
    const tmp = document.createElement('div');
    tmp.innerHTML = global.Views.renderHome(uiState);
    const nextBody = tmp.querySelector('.grp-scroll-body');
    if (!nextBody) { render(); return; }
    liveBody.innerHTML = nextBody.innerHTML;
    if (global.lucide) global.lucide.createIcons();
    if (animCls) {
      const targets = animTargetSelector ? liveBody.querySelectorAll(animTargetSelector) : [liveBody];
      targets.forEach((el) => {
        el.classList.remove('ios27-cal-next', 'ios27-cal-prev', 'ios27-cal-fade');
        void el.offsetWidth;
        el.classList.add(animCls);
      });
    }
  }

  function render() {
    const app = document.getElementById('app');
    if (!app) return;
    const activeId = document.activeElement?.id;
    const selStart = document.activeElement?.selectionStart;
    const y = window.scrollY;

    app.innerHTML = global.Store.user ? renderShell() : renderLogin();
    if (global.lucide) global.lucide.createIcons();
    bindForms();
    // Khôi phục trạng thái mở/đóng đã lưu cho các mục thu gọn (<details data-details-key="...">)
    try {
      const savedMap = JSON.parse(localStorage.getItem('ql_details_open_v2') || '{}') || {};
      app.querySelectorAll('details[data-details-key]').forEach((el) => {
        const k = el.getAttribute('data-details-key');
        const hasSaved = Object.prototype.hasOwnProperty.call(savedMap, k);
        if (hasSaved && el.open !== !!savedMap[k]) {
          el.dataset.restoring = '1';
          el.open = !!savedMap[k];
        }
        el.addEventListener('toggle', () => {
          if (el.dataset.restoring === '1') {
            delete el.dataset.restoring;
            return;
          }
          try {
            const cur = JSON.parse(localStorage.getItem('ql_details_open_v2') || '{}') || {};
            cur[k] = el.open;
            localStorage.setItem('ql_details_open_v2', JSON.stringify(cur));
          } catch {}
        });
      });
    } catch {}

    if (activeId) {
      const el = document.getElementById(activeId);
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) {
        el.focus();
        if (typeof selStart === 'number') try { el.setSelectionRange(selStart, selStart); } catch {}
      }
    }
    window.scrollTo(0, y);
  }

  function bindForms() {
    if (uiState.mode === 'schedule') {
      global.Views.bindWeeklySchedulePage(document.querySelector('main'), uiState.scheduleWeekOffset, (nextOff) => {
        uiState.scheduleWeekOffset = nextOff;
        render();
        window.scrollTo(0, 0);
      });
    } else if (uiState.mode === 'search') {
      global.Views.bindGlobalSearchPage(document.querySelector('main'), uiState, (groupCode, studentName) => {
        uiState.mode = 'group';
        uiState.activeGroup = groupCode;
        uiState.groupSubMode = 'students';
        uiState.groupSearch = studentName || '';
        uiState.groupPayFilter = 'all';
        render();
        window.scrollTo(0, 0);
      });
    }

    document.getElementById('login-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const pin = document.getElementById('login-pin')?.value || '';
      const res = global.Store.loginLocal(uiState.loginRole, pin);
      if (!res.ok) showToast(res.message, 'error');
      else showToast(`Xin chào ${global.Store.user.name}!`);
    });

    document.getElementById('quick-session-date')?.addEventListener('change', (e) => {
      uiState.quickDateIso = e.target.value;
    });

    document.getElementById('group-rate-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const pricePerSession = Number(fd.get('pricePerSession')) || 0;
      const deductAbsent = fd.get('deductAbsent') === 'on';
      confirmModal({
        title: `Cập nhật đơn giá nhóm ${uiState.activeGroup}?`,
        message: `Đơn giá mới: ${global.Store.formatMoney(pricePerSession)}/buổi${deductAbsent ? ' (có trừ buổi nghỉ)' : ' (không trừ buổi nghỉ)'}.`,
        confirmText: 'Lưu thay đổi',
        onConfirm: () => {
          global.Store.updateGroup(uiState.activeGroup, { pricePerSession, deductAbsent });
          showToast(`Đã cập nhật đơn giá nhóm ${uiState.activeGroup}: ${global.Store.formatMoney(pricePerSession)}/buổi!`);
        }
      });
    });

    document.getElementById('quick-add-student-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const fullName = String(fd.get('fullName') || '').trim();
      if (!fullName) return showToast('Vui lòng nhập họ tên học sinh.', 'error');
      const startIso = String(fd.get('startDateIso') || '').trim() || global.Views.isoToday(0);
      const startDate = global.Views.isoToVN(startIso);
      const schoolClass = String(fd.get('schoolClass') || '').trim();
      const phone1 = String(fd.get('phone1') || '').trim();
      const payload = {
        fullName,
        groupCode: uiState.activeGroup,
        schoolClass,
        phone1,
        startDate
      };

      const matches = global.Store.findPossibleDuplicateStudents(payload);
      if (matches.length > 0) {
        global.Views.openDuplicateWarningModal({
          matches,
          groupCode: uiState.activeGroup,
          pendingStudent: payload,
          defaultDateIso: startIso,
          onForceAdd: () => {
            global.Store.addStudent(payload);
            showToast(`Đã thêm "${fullName}" vào nhóm ${uiState.activeGroup} (từ ${startDate})!`);
          }
        });
        return;
      }

      confirmModal({
        title: 'Xác nhận thêm học sinh mới?',
        message: `Thêm "${fullName}" vào nhóm ${uiState.activeGroup} (học từ ngày ${startDate}).`,
        confirmText: 'Thêm học sinh',
        onConfirm: () => {
          global.Store.addStudent(payload);
          showToast(`Đã thêm "${fullName}" vào nhóm ${uiState.activeGroup} (từ ${startDate})!`);
        }
      });
    });

    document.getElementById('grp-search')?.addEventListener('input', (e) => {
      uiState.groupSearch = e.target.value;
      render();
    });
    document.getElementById('grp-search-clear')?.addEventListener('click', () => {
      uiState.groupSearch = '';
      render();
      document.getElementById('grp-search')?.focus();
    });

    document.getElementById('grp-quick-switch')?.addEventListener('change', (e) => {
      if (!e.target.value) return;
      uiState.mode = 'group';
      uiState.activeGroup = e.target.value;
      uiState.groupSubMode = 'students';
      uiState.groupSearch = '';
      uiState.groupPayFilter = 'all';
      uiState.showDropped = false;
      window.scrollTo(0, 0);
      render();
    });

    document.getElementById('grp-filter-select')?.addEventListener('change', (e) => {
      uiState.groupPayFilter = e.target.value;
      render();
    });

    document.getElementById('grp-sort-select')?.addEventListener('change', (e) => {
      uiState.groupSort = e.target.value;
      localStorage.setItem('ql_group_sort_v2', uiState.groupSort);
      render();
    });

    document.getElementById('inp-import-excel')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      confirmModal({
        title: 'Xác nhận nhập danh sách từ Excel?',
        message: `Hệ thống sẽ đọc file "${file.name}", cập nhật học sinh trùng Mã HS và thêm mới các học sinh chưa có.`,
        confirmText: 'Nhập dữ liệu',
        onConfirm: () => global.ExcelIO.importStudentsFromFile(file)
      });
    });

    document.getElementById('inp-restore-json')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const content = ev.target.result;
        confirmModal({
          title: 'Khôi phục dữ liệu từ file sao lưu?',
          message: `Toàn bộ dữ liệu hiện tại sẽ được thay thế bằng nội dung từ file "${file.name}".`,
          confirmText: 'Khôi phục ngay',
          danger: true,
          onConfirm: () => {
            try {
              global.Store.importBackupJson(content);
              showToast('Đã khôi phục dữ liệu từ file sao lưu!');
            } catch (err) {
              showToast(err.message || 'File sao lưu lỗi.', 'error');
            }
          }
        });
      };
      reader.readAsText(file, 'utf-8');
    });

    document.getElementById('ov-term-select')?.addEventListener('change', (e) => {
      const nextTerm = e.target.value;
      const prevTerm = global.Store.data.termName;
      if (nextTerm === prevTerm) return;
      confirmModal({
        title: `Chuyển sang năm học "${nextTerm}"?`,
        message: `Dữ liệu năm học "${prevTerm}" sẽ được lưu tự động trước khi chuyển sang năm học "${nextTerm}".`,
        confirmText: 'Chuyển năm học',
        onConfirm: () => {
          if (global.Store.switchTerm(nextTerm)) {
            if (global.Store.data.groups[0]) uiState.activeGroup = global.Store.data.groups[0].code;
            showToast(`Đã chuyển sang năm học "${nextTerm}"!`);
          }
        },
        onCancel: () => {
          e.target.value = prevTerm;
        }
      });
    });

    document.getElementById('ssc-search')?.addEventListener('input', (e) => {
      uiState.schoolScoreFilter.search = e.target.value;
      render();
    });
    document.getElementById('ssc-class')?.addEventListener('change', (e) => {
      uiState.schoolScoreFilter.schoolClass = e.target.value;
      render();
    });
    document.getElementById('ssc-issue')?.addEventListener('change', (e) => {
      uiState.schoolScoreFilter.issueOnly = e.target.checked;
      render();
    });

    document.getElementById('banks-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const updated = (global.Store.data.bankAccounts || []).map((b, i) => ({
        id: b.id,
        label: String(fd.get('label_' + i) || b.label).trim(),
        bankId: fd.get('bankId_' + i) || b.bankId,
        accountNo: String(fd.get('accountNo_' + i) || '').trim(),
        accountName: String(fd.get('accountName_' + i) || '').trim().toUpperCase()
      }));
      confirmModal({
        title: 'Lưu danh sách tài khoản VietQR?',
        message: 'Thông tin ngân hàng và số tài khoản nhận học phí sẽ được cập nhật cho toàn bộ mã QR.',
        confirmText: 'Lưu tài khoản',
        onConfirm: () => {
          global.Store.saveBankAccounts(updated);
          showToast('Đã lưu danh sách tài khoản VietQR!');
        }
      });
    });

    document.getElementById('pins-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const adminPin = fd.get('adminPin');
      const assistantPin = fd.get('assistantPin');
      confirmModal({
        title: 'Xác nhận đổi mã PIN đăng nhập?',
        message: 'Bạn hãy ghi nhớ mã PIN mới của Giáo viên và Trợ giảng trước khi lưu.',
        confirmText: 'Lưu mã PIN',
        onConfirm: () => {
          global.Store.updatePins(adminPin, assistantPin);
          showToast('Đã lưu mã PIN mới.');
        }
      });
    });
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) {
      if (uiState.openMenuId) { uiState.openMenuId = null; render(); }
      return;
    }
    const act = btn.dataset.action;
    if (act !== 'toggle-row-menu' && uiState.openMenuId) {
      uiState.openMenuId = null;
    }

    if (act === 'toggle-row-menu') {
      uiState.openMenuId = uiState.openMenuId === btn.dataset.id ? null : btn.dataset.id;
      render();
      return;
    } else if (act === 'open-report-card') {
      global.Views.openReportCardModal(btn.dataset.id);
      return;
    } else if (act === 'choose-role') { uiState.loginRole = btn.dataset.role; render(); }
    else if (act === 'cycle-theme') {
      const themes = [
        { id: 'auto', name: 'Tự động theo iPhone / máy', desc: 'Sáng dùng Trắng sáng Apple · Tối tự chuyển OLED Dark', swatch: ['#ffffff', '#007aff', '#000000'] },
        { id: 'apple', name: 'Trắng sáng Apple · iOS 27', desc: 'Nền trắng tinh khiết chuẩn Apple, kính mờ trong trẻo, nhấn xanh iOS', swatch: ['#ffffff', '#f5f5f7', '#007aff'] },
        { id: 'moc89', name: 'Đại Lâm Mộc (1989) · Glass', desc: 'Thủy sinh Mộc Liquid Glass iOS 27: lam biển chuyển xanh rừng', swatch: ['#1a5c78', '#26897c', '#37ab82'] },
        { id: 'minimal', name: 'Ngọc Lục Bảo · Glass', desc: 'Kính mờ Liquid Glass iOS 27 theo chủ đề Đại Lâm Mộc', swatch: ['#0d5c56', '#218c7d', '#c7efe6'] },
        { id: 'flat', name: 'Phẳng tối giản', desc: 'Không bóng đổ, nền sáng sạch, viền mảnh, nhấn xanh ngọc dịu', swatch: ['#f7f8fa', '#ffffff', '#0f766e'] },
        { id: 'hybrid', name: 'Sáng cao cấp', desc: 'Xanh navy dịu sáng dần sang xanh trời', swatch: ['#244f7d', '#3a70a8', '#558ec7'] },
        { id: 'bank', name: 'Ngân hàng số', desc: 'Nền xám xanh, đầu trắng gạch nhấn xanh', swatch: ['#e6edf5', '#ffffff', '#1d4ed8'] },
        { id: 'burgundy', name: 'Đỏ đô Sang trọng', desc: 'Đỏ rượu dịu sáng dần sang hồng mận', swatch: ['#8b263d', '#b53f5c', '#cf5672'] },
        { id: 'royal', name: 'Tím Hoàng Gia', desc: 'Tím lam dịu sáng dần, tươi nhẹ hiện đại', swatch: ['#4845a8', '#6865cf', '#8784e6'] },
        { id: 'graphite', name: 'Xám Than Chì', desc: 'Xám lam dịu trung tính, xem lâu êm mắt', swatch: ['#3b4b61', '#5b6f8a', '#778ca8'] },
        { id: 'twilight', name: 'Nền tối OLED', desc: 'Đen sâu tương phản cao cho ban đêm', swatch: ['#030712', '#1d4ed8', '#3b82f6'] }
      ];
      global.UI.openModal({
        title: 'Chọn giao diện hiển thị',
        size: 'sm',
        bodyHtml: `
          <div class="ios-inset-list">
            ${themes.map((t) => {
              const active = uiState.theme === t.id;
              return `
                <button type="button" data-pick-theme="${t.id}" class="ios-list-row ${active ? '!bg-teal-50/70' : ''}">
                  <div class="flex items-center gap-3 min-w-0">
                    <span class="w-9 h-9 rounded-full shrink-0 border border-black/10 shadow-xs" style="background: linear-gradient(135deg, ${t.swatch[0]} 0%, ${t.swatch[1]} 55%, ${t.swatch[2]} 100%);"></span>
                    <div class="min-w-0">
                      <div class="text-[15px] font-bold text-slate-900 truncate leading-snug">${esc(t.name)}</div>
                      <div class="text-[11px] text-slate-500 truncate mt-0.5">${esc(t.desc)}</div>
                    </div>
                  </div>
                  <span class="w-6 h-6 rounded-full inline-flex items-center justify-center text-xs font-bold shrink-0 ${active ? 'bg-teal-600 text-white shadow-xs' : 'border border-slate-300 text-transparent'}">✓</span>
                </button>
              `;
            }).join('')}
          </div>
        `,
        footerHtml: `<button type="button" id="tp-close" class="btn-secondary !rounded-full">Đóng</button>`,
        onMount: (root, close) => {
          root.querySelector('#tp-close')?.addEventListener('click', close);
          root.querySelectorAll('[data-pick-theme]').forEach((b) => {
            b.addEventListener('click', () => {
              const next = b.dataset.pickTheme;
              applyTheme(next);
              close();
              render();
            });
          });
        }
      });
    } else if (act === 'logout') { global.Store.logout(); showToast('Đã đăng xuất.', 'info'); }
    else if (act === 'select-group') {
      uiState.mode = 'group';
      uiState.activeGroup = btn.dataset.group;
      uiState.groupSubMode = 'students';
      uiState.groupSearch = '';
      uiState.groupPayFilter = 'all';
      uiState.showDropped = false;
      patchMainView('ios27-cal-next', true);
    } else if (act === 'header-brand-tap') {
      if (window.scrollY > 24) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (uiState.mode !== 'home') {
        uiState.mode = 'home';
        uiState.homeWeekOffset = 0;
        uiState.homeDayOffset = 0;
        patchMainView('ios27-cal-fade', true);
      }
    } else if (act === 'open-home') {
      if (uiState.mode === 'home' && window.scrollY > 24) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const fromSched = uiState.mode === 'schedule';
      uiState.mode = 'home';
      uiState.homeWeekOffset = 0;
      uiState.homeDayOffset = 0;
      patchMainView(fromSched ? 'ios27-cal-prev' : 'ios27-cal-fade', true);
    } else if (act === 'home-sub') {
      const subs = ['day', 'week', 'alerts'];
      const prevI = subs.indexOf(uiState.homeSubMode || 'day');
      const nextSub = btn.dataset.sub || 'day';
      const nextI = subs.indexOf(nextSub);
      uiState.homeSubMode = nextSub;
      const dirCls = nextI > prevI ? 'ios27-cal-next' : (nextI < prevI ? 'ios27-cal-prev' : 'ios27-cal-fade');
      patchMainView(dirCls, true);
    } else if (act === 'toggle-home-off') {
      uiState.showHomeOffSessions = !uiState.showHomeOffSessions;
      localStorage.setItem('ql_home_show_off_v1', uiState.showHomeOffSessions ? '1' : '0');
      patchHomeBody('[data-home-day-list]', 'ios27-cal-fade');
    } else if (act === 'overview-sub') {
      const subs = global.Store.canViewRevenue() ? ['stats', 'revenue', 'tools'] : ['stats', 'tools'];
      const prevI = subs.indexOf(uiState.overviewSubMode || 'stats');
      const nextSub = btn.dataset.sub || 'stats';
      const nextI = subs.indexOf(nextSub);
      uiState.overviewSubMode = nextSub;
      const dirCls = nextI > prevI ? 'ios27-cal-next' : (nextI < prevI ? 'ios27-cal-prev' : 'ios27-cal-fade');
      patchMainView(dirCls, true);
    } else if (act === 'shift-home-month') {
      const step = Number(btn.dataset.step) || 0;
      const prevOff = Number(uiState.homeMonthOffset) || 0;
      uiState.homeMonthPickerOpen = false;
      if (step === 0) {
        uiState.homeMonthOffset = 0;
        uiState.homeMonthSelectedIso = global.Views.isoToday(0);
      } else {
        uiState.homeMonthOffset = prevOff + step;
        uiState.homeMonthSelectedIso = '';
      }
      const dirCls = uiState.homeMonthOffset > prevOff ? 'ios27-cal-next' : (uiState.homeMonthOffset < prevOff ? 'ios27-cal-prev' : 'ios27-cal-fade');
      patchHomeBody('[data-home-month-grid], [data-home-month-list]', dirCls);
    } else if (act === 'toggle-home-month-picker') {
      uiState.homeMonthPickerOpen = !uiState.homeMonthPickerOpen;
      patchHomeBody(null, '');
    } else if (act === 'jump-home-month') {
      const prevOff = Number(uiState.homeMonthOffset) || 0;
      const targetOff = Number(btn.dataset.offset);
      if (Number.isFinite(targetOff)) {
        uiState.homeMonthOffset = targetOff;
        uiState.homeMonthSelectedIso = targetOff === 0 ? global.Views.isoToday(0) : '';
      }
      uiState.homeMonthPickerOpen = false;
      const dirCls = uiState.homeMonthOffset > prevOff ? 'ios27-cal-next' : (uiState.homeMonthOffset < prevOff ? 'ios27-cal-prev' : 'ios27-cal-fade');
      patchHomeBody('[data-home-month-grid], [data-home-month-list]', dirCls);
    } else if (act === 'select-home-month-day') {
      uiState.homeMonthSelectedIso = btn.dataset.iso || '';
      patchHomeBody('[data-home-month-list]', 'ios27-cal-fade');
    } else if (act === 'toggle-home-month-codes') {
      uiState.homeMonthShowCodes = !uiState.homeMonthShowCodes;
      patchHomeBody('[data-home-month-grid]', 'ios27-cal-fade');
    } else if (act === 'select-home-day') {
      const prevOff = Number(uiState.homeDayOffset) || 0;
      const nextOff = Number(btn.dataset.offset) || 0;
      uiState.homeDayOffset = nextOff;
      if (uiState.homeDayOffset === 0) uiState.homeWeekOffset = 0;
      const dirCls = nextOff > prevOff ? 'ios27-cal-next' : (nextOff < prevOff ? 'ios27-cal-prev' : '');
      patchHomeBody('[data-home-day-list]', dirCls);
    } else if (act === 'filter-home-upcoming-grade') {
      uiState.homeUpcomingGrade = btn.dataset.grade || 'all';
      patchHomeBody('[data-home-month-grid], [data-home-month-list]', 'ios27-cal-fade');
    } else if (act === 'shift-home-week') {
      const step = Number(btn.dataset.step) || 0;
      const prevW = Number(uiState.homeWeekOffset) || 0;
      if (step === 0) {
        uiState.homeWeekOffset = 0;
        uiState.homeDayOffset = 0;
      } else {
        uiState.homeWeekOffset = prevW + step;
        if (uiState.homeWeekOffset === 0) {
          uiState.homeDayOffset = 0;
        } else {
          const dow = new Date().getDay();
          uiState.homeDayOffset = (dow === 0 ? -6 : 1 - dow) + uiState.homeWeekOffset * 7;
        }
      }
      const dirCls = uiState.homeWeekOffset > prevW ? 'ios27-cal-next' : (uiState.homeWeekOffset < prevW ? 'ios27-cal-prev' : 'ios27-cal-fade');
      patchHomeBody(null, dirCls);
    } else if (act === 'open-new-session-date') {
      global.Views.openNewSessionModal(btn.dataset.group, btn.dataset.date || '', btn.dataset.slot || '');
    } else if (act === 'open-overview') {
      if (uiState.mode === 'overview' && window.scrollY > 24) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      uiState.mode = 'overview';
      patchMainView('ios27-cal-fade', true);
    } else if (act === 'toggle-all-ov-sections') {
      const targetOpen = btn.dataset.open === '1';
      try {
        const cur = JSON.parse(localStorage.getItem('ql_details_open_v2') || '{}') || {};
        ['ov-kpi', 'ov-quick-tools', 'ov-alerts-bdays', 'ov-groups', 'ov-rev-periods'].forEach((k) => { cur[k] = targetOpen; });
        localStorage.setItem('ql_details_open_v2', JSON.stringify(cur));
      } catch {}
      render();
    } else if (act === 'open-groups-picker') {
      if (uiState.mode === 'groups' && window.scrollY > 24) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const fromGrp = uiState.mode === 'group';
      uiState.mode = 'groups';
      patchMainView(fromGrp ? 'ios27-cal-prev' : 'ios27-cal-fade', true);
    } else if (act === 'groups-grade-filter') {
      const grades = ['all', '10', '11', '12'];
      const prevI = grades.indexOf(String(uiState.groupsGradeFilter || 'all'));
      const nextG = btn.dataset.grade || 'all';
      const nextI = grades.indexOf(String(nextG));
      uiState.groupsGradeFilter = nextG;
      const dirCls = nextI > prevI ? 'ios27-cal-next' : (nextI < prevI ? 'ios27-cal-prev' : 'ios27-cal-fade');
      patchMainView(dirCls, false);
    } else if (act === 'open-settings') {
      if (uiState.mode === 'settings' && window.scrollY > 24) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      uiState.mode = 'settings';
      patchMainView('ios27-cal-fade', true);
    } else if (act === 'set-receipt-brand') {
      const brand = btn.dataset.brand || 'TOÁN THẦY VIỆT';
      if (global.Store.setReceiptBrandName && global.Store.setReceiptBrandName(brand)) {
        showToast(`Đã đổi tên trên phiếu thành: ${brand}`, 'success');
        render();
      }
    } else if (act === 'toggle-compact-students') {
      uiState.compactStudents = !uiState.compactStudents;
      try { localStorage.setItem('ql_compact_stu_v2', uiState.compactStudents ? '1' : '0'); } catch {}
      render();
    } else if (act === 'group-more-tools') {
      const gc = btn.dataset.group || uiState.activeGroup;
      const isAdmin = global.Store.isAdmin();
      const periods = global.Store.getGroupPeriods(gc) || [];
      const hideCompleted = !!uiState.hideCompletedPeriods;
      global.UI.openModal({
        title: `Công cụ khác · Nhóm ${gc}`,
        size: 'sm',
        bodyHtml: `
          <div class="grid grid-cols-2 gap-2 text-xs">
            <button type="button" data-gt-act="stats" class="btn-secondary !h-10 px-2 w-full justify-center">Thống kê đợt</button>
            <button type="button" data-gt-act="print" class="btn-secondary !h-10 px-2 w-full justify-center">In danh sách</button>
            <button type="button" data-gt-act="excel" class="btn-secondary !h-10 px-2 w-full justify-center border-emerald-200 text-emerald-700">Excel nhóm</button>
            <button type="button" data-gt-act="toggle-completed" class="btn-secondary !h-10 px-2 w-full justify-center">${hideCompleted ? 'Hiện đợt đã xong' : 'Ẩn đợt đã xong'}</button>
            ${isAdmin ? `
              <button type="button" data-gt-act="custom-fee" class="btn-secondary !h-10 px-2 w-full justify-center border-violet-200 text-violet-700">Tính tiền riêng</button>
              <button type="button" data-gt-act="periods" class="btn-secondary !h-10 px-2 w-full justify-center theme-accent-soft-btn">Đợt nộp (${periods.length})</button>
            ` : ''}
          </div>
        `,
        footerHtml: `<button type="button" id="gt-close" class="btn-secondary">Đóng</button>`,
        onMount: (root, close) => {
          root.querySelector('#gt-close')?.addEventListener('click', close);
          root.querySelectorAll('[data-gt-act]').forEach((b) => {
            b.addEventListener('click', () => {
              const k = b.dataset.gtAct;
              close();
              if (k === 'stats') global.Views.openPeriodStatsModal(gc);
              else if (k === 'print') global.Views.openPrintGroupListModal(gc);
              else if (k === 'excel') global.Views.openExcelModal(gc);
              else if (k === 'custom-fee') global.Views.openBatchCustomFeeModal(gc);
              else if (k === 'periods') global.Views.openManagePeriodsModal();
              else if (k === 'toggle-completed') {
                uiState.hideCompletedPeriods = !uiState.hideCompletedPeriods;
                render();
              }
            });
          });
        }
      });
    } else if (act === 'stu-more-actions') {
      const st = (global.Store.data.students || []).find((s) => s.id === btn.dataset.id);
      if (!st) return;
      const phone = st.fatherPhone || st.motherPhone || st.studentPhone || st.phone1 || st.phone2 || '';
      const periods = global.Store.getGroupPeriods(st.groupCode) || [];
      const lastPeriod = periods[periods.length - 1] || (global.Store.data.periods || [])[0];
      const zaloCnt = global.Store.getStudentZaloContacts(st).length;
      global.UI.openModal({
        title: `${st.fullName} · Nhóm ${st.groupCode}`,
        size: 'sm',
        bodyHtml: `
          <div class="grid grid-cols-2 gap-2 text-xs">
            <button type="button" data-sm-act="view" class="btn-secondary !h-10 px-2 w-full justify-center">Xem chi tiết</button>
            <button type="button" data-sm-act="pay" class="btn-secondary !h-10 px-2 w-full justify-center border-emerald-300 text-emerald-700">Thu học phí</button>
            <button type="button" data-sm-act="fee" class="btn-secondary !h-10 px-2 w-full justify-center">Tính tiền riêng</button>
            <button type="button" data-sm-act="report" class="btn-secondary !h-10 px-2 w-full justify-center">Phiếu báo HP</button>
            ${phone ? `<a href="tel:${esc(phone)}" class="btn-secondary !h-10 px-2 w-full justify-center border-emerald-200 text-emerald-700">Gọi điện</a>` : ''}
            ${zaloCnt > 0 ? `<button type="button" data-sm-act="zalo" class="btn-secondary !h-10 px-2 w-full justify-center border-sky-200 text-sky-700">Gửi Zalo (${zaloCnt})</button>` : ''}
            <button type="button" data-sm-act="transfer" class="btn-secondary !h-10 px-2 w-full justify-center">Chuyển nhóm</button>
            <button type="button" data-sm-act="edit" class="btn-secondary !h-10 px-2 w-full justify-center">Sửa thông tin</button>
            <button type="button" data-sm-act="drop" class="col-span-2 btn-secondary !h-10 px-2 w-full justify-center border-rose-200 bg-rose-50 text-rose-700">Báo nghỉ học</button>
          </div>
        `,
        footerHtml: `<button type="button" id="sm-close" class="btn-secondary">Đóng</button>`,
        onMount: (root, close) => {
          root.querySelector('#sm-close')?.addEventListener('click', close);
          root.querySelectorAll('[data-sm-act]').forEach((b) => {
            b.addEventListener('click', () => {
              const k = b.dataset.smAct;
              close();
              if (k === 'view') global.Views.openStudentDetailModal(st.id, 'summary');
              else if (k === 'pay') global.Views.openQuickMoneyModal(st.id);
              else if (k === 'fee') global.Views.openStudentFeeConfigModal(st.id);
              else if (k === 'report') global.Views.openReportCardModal(st.id);
              else if (k === 'zalo') openZaloRecipientPicker(st, '', `Nhắn tin Zalo — ${st.fullName}`);
              else if (k === 'transfer') global.Views.openTransferModal(st.id);
              else if (k === 'edit') global.Views.openStudentModal(st.id);
              else if (k === 'drop') global.Views.openDropStudentModal(st.id);
            });
          });
        }
      });
    } else if (act === 'scroll-top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (act === 'hard-refresh') {
      (async () => {
        try {
          if (global.CloudSync && global.CloudSync.state && global.CloudSync.state.enabled && global.CloudSync.pullFromCloud) {
            await global.CloudSync.pullFromCloud(true).catch(() => {});
          }
          if ('serviceWorker' in navigator) {
            const regs = await navigator.serviceWorker.getRegistrations().catch(() => []);
            await Promise.all(regs.map((r) => r.update().catch(() => {})));
          }
          if ('caches' in window) {
            const keys = await caches.keys().catch(() => []);
            await Promise.all(keys.map((k) => caches.delete(k).catch(() => {})));
          }
        } catch {}
        window.location.reload();
      })();
    } else if (act === 'open-activity-logs') {
      global.Views.openActivityLogsModal();
    } else if (act === 'care-absent-student') {
      const st = global.Store.data.students.find((s) => s.id === btn.dataset.id);
      if (!st) return;
      const cnt = btn.dataset.count || 'nhiều';
      const msg = `Kính chào Quý phụ huynh em ${st.fullName},\n\nThầy nhận thấy thời gian gần đây em đã nghỉ ${cnt} buổi học Toán (Nhóm ${st.groupCode}). Thầy nhắn tin hỏi thăm tình hình sức khỏe/lịch học của em xem có gặp khó khăn gì không ạ?\n\nNếu cần thầy sắp xếp học bù hoặc hỗ trợ lại phần kiến thức đã lỡ, Quý phụ huynh cứ nhắn lại cho thầy nhé.\nTrân trọng cảm ơn Quý phụ huynh!`;
      openZaloRecipientPicker(st, msg, `Hỏi thăm PH — ${st.fullName}`);
    } else if (act === 'group-sub') {
      const grp = global.Store.getGroup(uiState.activeGroup);
      const subs = (grp && grp.grade === 10) ? ['students', 'info', 'sessions', 'scores', 'school-scores'] : ['students', 'info', 'sessions', 'scores'];
      const prevI = subs.indexOf(uiState.groupSubMode || 'students');
      const nextSub = btn.dataset.sub || 'students';
      const nextI = subs.indexOf(nextSub);
      uiState.groupSubMode = nextSub;
      const dirCls = nextI > prevI ? 'ios27-cal-next' : (nextI < prevI ? 'ios27-cal-prev' : 'ios27-cal-fade');
      patchMainView(dirCls, true);
    } else if (act === 'group-pay-filter') {
      uiState.groupPayFilter = btn.dataset.val;
      patchMainView('ios27-cal-fade', false);
    } else if (act === 'toggle-dropped') {
      uiState.showDropped = !uiState.showDropped;
      render();
    } else if (act === 'pick-shift') {
      uiState.quickShift = btn.dataset.shift;
      render();
    } else if (act === 'set-quick-date') {
      uiState.quickDateIso = global.Views.isoToday(Number(btn.dataset.offset) || 0);
      render();
    } else if (act === 'start-session-attendance') {
      const dateVN = global.Views.isoToVN(uiState.quickDateIso || global.Views.isoToday(0));
      confirmModal({
        title: `Tạo buổi dạy mới nhóm ${uiState.activeGroup}?`,
        message: `Ngày dạy: ${dateVN} · Ca/Khung giờ: ${global.UI.shiftLabel(uiState.quickShift)}.`,
        confirmText: 'Tạo & điểm danh',
        onConfirm: () => {
          const sess = global.Store.addSession(uiState.activeGroup, uiState.quickShift, dateVN);
          showToast(`Đã tạo Buổi ${sess.sessionNumber} (${sess.rawCode}) — tích học sinh vắng bên dưới!`);
          global.Views.openAttendanceModal(sess.id);
        }
      });
    } else if (act === 'open-new-session') {
      global.Views.openNewSessionModal(uiState.activeGroup);
    } else if (act === 'open-add-student') {
      global.Views.openAddStudentModal(uiState.activeGroup);
    } else if (act === 'manage-slots') {
      global.Views.openManageTimeSlotsModal();
    } else if (act === 'open-excel-modal') {
      global.Views.openExcelModal(btn.dataset.group);
    } else if (act === 'print-group-list') {
      global.Views.openPrintGroupListModal(btn.dataset.group);
    } else if (act === 'open-period-stats') {
      global.Views.openPeriodStatsModal(btn.dataset.group);
    } else if (act === 'open-batch-collect') {
      global.Views.openBatchCollectModal(btn.dataset.group);
    } else if (act === 'open-global-search') {
      if (uiState.mode === 'search' && window.scrollY > 24) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      uiState.mode = 'search';
      patchMainView('ios27-cal-fade', true);
    } else if (act === 'quick-attend-today') {
      global.Views.quickAttendToday(btn.dataset.group, btn.dataset.slot || '');
    } else if (act === 'cancel-session-today') {
      global.Views.openCancelSessionModal(btn.dataset.group, global.Views.isoToday(0), btn.dataset.slot || '');
    } else if (act === 'cancel-session-date') {
      global.Views.openCancelSessionModal(btn.dataset.group, btn.dataset.date || global.Views.isoToday(0), btn.dataset.slot || '');
    } else if (act === 'cancel-next-group-session') {
      global.Views.openEarlyCancelForGroup(btn.dataset.group);
    } else if (act === 'reschedule-group-session') {
      global.Views.openRescheduleGroupModal(btn.dataset.group, btn.dataset.date || '', btn.dataset.slot || '');
    } else if (act === 'remind-schedule') {
      global.Views.openScheduleReminderModal(btn.dataset.group, btn.dataset.date || '', btn.dataset.slot || '');
    } else if (act === 'open-curriculum') {
      global.Views.openCurriculumProgressModal();
    } else if (act === 'open-trial-students') {
      global.Views.openTrialStudentsModal();
    } else if (act === 'open-monthly-report') {
      global.Views.openMonthlyReportModal();
    } else if (act === 'quick-note') {
      global.Views.openQuickNoteModal(btn.dataset.id);
    } else if (act === 'toggle-hide-completed-periods') {
      uiState.hideCompletedPeriods = !uiState.hideCompletedPeriods;
      render();
    } else if (act === 'toggle-rev-chart-mode') {
      uiState.revChartMode = btn.dataset.mode === 'collected' ? 'collected' : 'earned';
      render();
    } else if (act === 'wish-birthday') {
      const st = (global.Store.data.students || []).find((s) => s.id === btn.dataset.id);
      if (st) {
        const msg = `Chúc mừng sinh nhật em ${st.fullName}! 🎂\nChúc em thêm tuổi mới luôn mạnh khỏe, vui vẻ, học tập tiến bộ và đạt kết quả thật cao trong môn Toán nhé!`;
        openZaloRecipientPicker(st, msg, `Chúc mừng sinh nhật — ${st.fullName}`);
      }
    } else if (act === 'view-cancelled-session') {
      global.Views.openCancelledSessionDetailModal(btn.dataset.offId);
    } else if (act === 'open-cloud-sync') {
      global.Views.openCloudSyncModal();
    } else if (act === 'open-auto-qr') {
      global.Views.openAutoQrReconcileModal();
    } else if (act === 'open-sms-reconcile') {
      global.Views.openAutoQrReconcileModal('sms');
    } else if (act === 'open-lock-push') {
      global.Views.openLockScreenPushModal();
    } else if (act === 'batch-remind') {
      global.Views.openBatchRemindModal(btn.dataset.group);
    } else if (act === 'open-payment-logs') {
      global.Views.openPaymentLogModal();
    } else if (act === 'open-weekly-schedule') {
      uiState.mode = 'schedule';
      patchMainView('ios27-cal-next', true);
    } else if (act === 'edit-all-weekly-schedules') {
      global.Views.openEditAllWeeklySchedulesModal();
    } else if (act === 'open-all-debt-modal') {
      global.Views.openAllDebtModal();
    } else if (act === 'open-makeup-tracker') {
      global.Views.openMakeupTrackerModal();
    } else if (act === 'advance-group-period') {
      global.Views.openAdvancePeriodModal(btn.dataset.group);
    } else if (act === 'open-batch-custom-fee') {
      global.Views.openBatchCustomFeeModal(btn.dataset.group);
    } else if (act === 'open-message-templates') {
      global.Views.openMessageTemplatesModal();
    } else if (act === 'add-period') {
      const nextNum = (global.Store.data.periods || []).length + 1;
      promptModal({
        title: 'Thêm đợt nộp tiền mới',
        label: 'Tên đợt nộp (VD: Đợt 3, Đợt 4, Tháng 11...)',
        defaultValue: `Đợt ${nextNum}`,
        required: true,
        confirmText: 'Thêm đợt',
        onConfirm: (name) => {
          const clean = name.trim();
          if (!clean) return;
          confirmModal({
            title: `Xác nhận thêm đợt "${clean}"?`,
            message: 'Một cột nộp tiền mới sẽ được thêm vào tất cả các nhóm.',
            confirmText: 'Thêm ngay',
            onConfirm: () => {
              global.Store.addPaymentPeriod(clean);
              showToast(`Đã thêm cột nộp tiền "${clean}"!`);
            }
          });
        }
      });
    } else if (act === 'manage-periods') {
      global.Views.openManagePeriodsModal();
    } else if (act === 'add-group') {
      global.Views.openGroupModal(null, (newCode) => {
        if (newCode) { uiState.mode = 'group'; uiState.activeGroup = newCode; render(); }
      });
    } else if (act === 'edit-group') {
      global.Views.openGroupModal(btn.dataset.group, (newCode) => {
        if (newCode) { uiState.activeGroup = newCode; render(); }
      });
    } else if (act === 'quick-money') {
      global.Views.openQuickMoneyModal(btn.dataset.id, btn.dataset.period);
    } else if (act === 'open-qr') {
      global.Views.openVietQrModal(btn.dataset.id);
    } else if (act === 'view-absences') {
      global.Views.openAbsenceHistoryModal(btn.dataset.id);
    } else if (act === 'config-student-fee') {
      global.Views.openStudentFeeConfigModal(btn.dataset.id);
    } else if (act === 'quick-drop') {
      global.Views.openDropStudentModal(btn.dataset.id);
    } else if (act === 'refund-student') {
      global.Views.openRefundModal(btn.dataset.id);
    } else if (act === 'restore-student') {
      const st = global.Store.data.students.find((s) => s.id === btn.dataset.id);
      if (!st) return;
      global.Views.openRejoinStudentModal(st.id, st.groupCode);
    } else if (act === 'quick-transfer') {
      global.Views.openTransferModal(btn.dataset.id);
    } else if (act === 'view-student') {
      global.Views.openStudentDetailModal(btn.dataset.id, 'summary');
    } else if (act === 'zalo-student') {
      const st = global.Store.data.students.find((s) => s.id === btn.dataset.id);
      if (st) openZaloRecipientPicker(st, `Kính chào Quý phụ huynh em ${st.fullName} (Nhóm ${st.groupCode}),\n\nTrân trọng cảm ơn Quý phụ huynh!`, `Gửi Zalo — ${st.fullName}`);
    } else if (act === 'edit-student') {
      global.Views.openStudentModal(btn.dataset.id);
    } else if (act === 'open-attendance') {
      global.Views.openAttendanceModal(btn.dataset.id);
    } else if (act === 'batch-add-score') {
      global.Views.openBatchScoreModal(btn.dataset.group);
    } else if (act === 'add-score') {
      global.Views.openScoreModal(null, Number(btn.dataset.grade), btn.dataset.group);
    } else if (act === 'edit-score') {
      global.Views.openScoreModal(btn.dataset.id);
    } else if (act === 'zalo-score') {
      const msg = `Kính chào Quý phụ huynh em ${btn.dataset.name} (Nhóm ${btn.dataset.group}),\n\nThầy xin trân trọng thông báo kết quả bài kiểm tra của em:\n- Điểm lần 1: ${btn.dataset.s1 || '—'}${btn.dataset.s2 ? '\n- Điểm lần 2: ' + btn.dataset.s2 : ''}\n\nKính mong Quý phụ huynh nắm thông tin và đồng hành, động viên em trong học tập.\nTrân trọng cảm ơn Quý phụ huynh!`;
      const st = global.Store.data.students.find((s) => s.fullName.trim().toLowerCase() === String(btn.dataset.name || '').trim().toLowerCase());
      if (st) openZaloRecipientPicker(st, msg, `Báo điểm Zalo — ${st.fullName}`);
      else openZaloWithMessage(btn.dataset.phone, msg);
    } else if (act === 'export-excel') {
      global.ExcelIO.exportWorkbook();
    } else if (act === 'download-template') {
      global.ExcelIO.downloadTemplate();
    } else if (act === 'backup-json') {
      global.Store.exportBackupJson();
      showToast('Đã tải file sao lưu (.json)!');
    } else if (act === 'rename-term') {
      const cur = global.Store.data.termName || '2026–2027';
      promptModal({
        title: 'Đổi tên năm học hiện tại',
        label: 'Tên năm học (VD: 2026–2027, 2027–2028...)',
        defaultValue: cur,
        required: true,
        confirmText: 'Lưu tên mới',
        onConfirm: (val) => {
          const clean = val.trim();
          if (!clean || clean === cur) return;
          confirmModal({
            title: `Đổi tên năm học thành "${clean}"?`,
            message: 'Tên mới sẽ được cập nhật đồng bộ trên toàn ứng dụng, phiếu báo, bảng thống kê và bản in A4.',
            confirmText: 'Xác nhận đổi',
            onConfirm: () => {
              if (global.Store.renameCurrentTerm(clean)) {
                showToast(`Đã đổi thành Năm học ${clean}!`);
              } else {
                showToast('Tên năm học bị trùng với năm học đã lưu trữ.', 'warning');
              }
            }
          });
        }
      });
    } else if (act === 'create-new-term') {
      global.Views.openNewTermModal();
    } else if (act === 'reset-seed') {
      confirmModal({
        title: 'Khôi phục dữ liệu gốc ban đầu?',
        message: 'Toàn bộ thay đổi hiện tại sẽ được đưa về đúng dữ liệu ban đầu nạp từ bảng tính.',
        confirmText: 'Khôi phục gốc',
        danger: true,
        onConfirm: () => {
          global.Store.resetToSeed();
          showToast('Đã khôi phục dữ liệu gốc.', 'info');
        }
      });
    }
  });

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && String(e.key || '').toLowerCase() === 'k') {
      if (!global.Store.user) return;
      e.preventDefault();
      global.Views.openGlobalSearchModal((groupCode, studentName) => {
        uiState.mode = 'group';
        uiState.activeGroup = groupCode;
        uiState.groupSubMode = 'students';
        uiState.groupSearch = studentName || '';
        uiState.groupPayFilter = 'all';
        render();
      });
    }
  });

  // Đã gộp toàn bộ xử lý cuộn vào 1 vòng lặp rAF duy nhất phía dưới để đạt 60–120fps trên iOS Safari

  function showPwaUpdateBanner() {
    if (document.getElementById('pwa-update-banner')) return;
    const bar = document.createElement('div');
    bar.id = 'pwa-update-banner';
    bar.style.bottom = 'calc(env(safe-area-inset-bottom, 0px) + 5.25rem)';
    bar.className = 'fixed left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[92vw] sm:max-w-[500px] z-[120] min-h-[56px] flex items-center justify-between gap-3 px-3.5 py-3 rounded-[24px] bg-white/94 backdrop-blur-2xl text-teal-950 shadow-[0_16px_40px_rgba(15,58,70,0.22)] border border-teal-200/90 text-[13.5px]';
    bar.innerHTML = `
      <div class="flex items-center gap-3 min-w-0 flex-1">
        <button type="button" id="pwa-reload-now" class="h-9 px-4 rounded-full ios27-spring theme-accent-btn text-xs font-bold whitespace-nowrap shrink-0 shadow-xs">Cập nhật ngay</button>
        <span class="inline-flex items-center gap-2 font-bold min-w-0">
          <span class="w-2 h-2 rounded-full bg-teal-500 shrink-0"></span>
          <span class="truncate">Có bản cập nhật mới</span>
        </span>
      </div>
      <button type="button" id="pwa-dismiss" class="w-8 h-8 rounded-full bg-slate-100/80 hover:bg-slate-200/80 text-slate-500 hover:text-slate-800 text-sm font-bold inline-flex items-center justify-center shrink-0 transition" aria-label="Đóng">✕</button>
    `;
    document.body.appendChild(bar);
    bar.querySelector('#pwa-reload-now')?.addEventListener('click', () => window.location.reload());
    bar.querySelector('#pwa-dismiss')?.addEventListener('click', () => bar.remove());
  }

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    let hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      reg.addEventListener('updatefound', () => {
        const sw = reg.installing;
        if (!sw) return;
        sw.addEventListener('statechange', () => {
          if (sw.state === 'installed' && hadController) {
            showPwaUpdateBanner();
          }
        });
      });
      // Tự kiểm tra bản cập nhật mỗi khi mở lại app trên iPhone/PC
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          reg.update().catch(() => {});
        }
      });
    }).catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController) showPwaUpdateBanner();
      hadController = true;
    });
  }

  function applyPushDeepLink(rawUrl) {
    try {
      const u = new URL(rawUrl || window.location.href, window.location.origin);
      const grp = u.searchParams.get('group');
      const wantAttend = u.searchParams.get('attend') === '1';
      if (!grp) return;
      const exists = (global.Store.data.groups || []).some((g) => g.code === grp);
      if (!exists) return;
      uiState.mode = 'group';
      uiState.activeGroup = grp;
      uiState.groupSubMode = 'students';
      uiState.groupSearch = '';
      uiState.groupPayFilter = 'all';
      render();
      if (wantAttend && global.Store.isAuthenticated()) {
        setTimeout(() => {
          global.Views.quickAttendGroupToday(grp, '');
        }, 250);
      }
      if (window.history && window.history.replaceState) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    } catch {}
  }

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', (ev) => {
      if (ev.data && ev.data.type === 'OPEN_PUSH_TARGET') {
        applyPushDeepLink(ev.data.url);
      }
    });
  }

  // Nhận diện PWA màn hình chính iOS & chống hở chân trang khi đóng bàn phím / chuyển tab
  try {
    const isStandalone = (window.navigator && window.navigator.standalone === true)
      || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    if (isStandalone) document.documentElement.classList.add('is-standalone');
  } catch {}

  let vpResetTimer = null;
  function settleIosViewport(force) {
    if (window.innerWidth >= 1024) return;
    clearTimeout(vpResetTimer);
    vpResetTimer = setTimeout(() => {
      const tag = (document.activeElement && document.activeElement.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const vv = window.visualViewport;
      const drifted = window.scrollX !== 0 || (vv && (vv.offsetLeft > 0 || vv.offsetTop > 0));
      if (force === true || drifted) {
        window.scrollTo(0, Math.max(0, window.scrollY));
      }
    }, 100);
  }
  let kbdTimer = null;
  const isFormField = (el) => {
    const tag = (el && el.tagName || '').toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  };
  document.addEventListener('focusin', (e) => {
    if (window.innerWidth >= 1024) return;
    if (isFormField(e.target) && e.target.type !== 'checkbox' && e.target.type !== 'radio' && e.target.type !== 'file') {
      clearTimeout(kbdTimer);
      document.documentElement.classList.add('kbd-open');
    }
  });
  document.addEventListener('focusout', () => {
    clearTimeout(kbdTimer);
    kbdTimer = setTimeout(() => {
      if (!isFormField(document.activeElement)) {
        document.documentElement.classList.remove('kbd-open');
      }
    }, 80);
    settleIosViewport(true);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') settleIosViewport(true);
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', () => settleIosViewport(true));
  }

  // Vuốt trái/phải trên mobile để chuyển mượt giữa các tab con trước, hết biên mới sang tab chính tiếp theo
  (function initSwipeTabs() {
    const TAB_ORDER = ['home', 'overview', 'groups', 'search', 'settings'];
    const HOME_SUBS = ['day', 'week', 'alerts'];
    let sx = 0, sy = 0, st = 0, tracking = false;
    const isScrollableX = (node) => {
      let el = node;
      while (el && el !== document.body && el !== document.documentElement) {
        if (el.nodeType === 1) {
          const tag = el.tagName.toUpperCase();
          if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
          if (el.scrollWidth > el.clientWidth + 6) {
            const ox = window.getComputedStyle(el).overflowX;
            if (ox === 'auto' || ox === 'scroll') return true;
          }
        }
        el = el.parentElement;
      }
      return false;
    };
    const animateMain = (cls) => {
      requestAnimationFrame(() => {
        const target = document.querySelector('.grp-scroll-body') || document.querySelector('.gsp-scroll-body') || document.querySelector('.wkp-scroll-body');
        if (!target) return;
        target.classList.remove('tab-swipe-left', 'tab-swipe-right');
        void target.offsetWidth;
        target.classList.add(cls);
      });
    };
    const getGroupSubs = () => {
      const grp = global.Store.getGroup(uiState.activeGroup);
      return grp && grp.grade === 10
        ? ['students', 'info', 'sessions', 'scores', 'school-scores']
        : ['students', 'info', 'sessions', 'scores'];
    };
    document.addEventListener('touchstart', (e) => {
      tracking = false;
      if (window.innerWidth >= 1024) return;
      if (!global.Store || !global.Store.user) return;
      if (document.querySelector('.modal-backdrop')) return;
      if (!TAB_ORDER.includes(uiState.mode) && uiState.mode !== 'group' && uiState.mode !== 'schedule') return;
      if (!e.touches || e.touches.length !== 1) return;
      const t = e.touches[0];
      if (t.clientX < 28 || t.clientX > window.innerWidth - 28) return;
      if (isScrollableX(e.target)) return;
      sx = t.clientX;
      sy = t.clientY;
      st = Date.now();
      tracking = true;
    }, { passive: true });
    document.addEventListener('touchend', (e) => {
      if (!tracking) return;
      tracking = false;
      if (!e.changedTouches || e.changedTouches.length !== 1) return;
      if (Date.now() - st > 650) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - sx;
      const dy = t.clientY - sy;
      if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
      const dir = dx < 0 ? 1 : -1; // vuốt sang trái -> tiến sang phải (+1); vuốt sang phải -> lùi sang trái (-1)
      const animCls = dx < 0 ? 'tab-swipe-left' : 'tab-swipe-right';

      // 0. Từ Lịch dạy tuần vuốt phải -> quay lại Trang chủ (0 chớp nháy)
      if (uiState.mode === 'schedule') {
        if (dir === -1) {
          uiState.mode = 'home';
          patchMainView('ios27-cal-prev', true);
        }
        return;
      }

      // 1. Ưu tiên chuyển tab con trong Trang chủ (Theo ngày -> Lịch tháng -> Lưu ý)
      if (uiState.mode === 'home') {
        const curSub = HOME_SUBS.includes(uiState.homeSubMode) ? uiState.homeSubMode : 'day';
        const subIdx = HOME_SUBS.indexOf(curSub);
        const nextSubIdx = subIdx + dir;
        if (nextSubIdx >= 0 && nextSubIdx < HOME_SUBS.length) {
          uiState.homeSubMode = HOME_SUBS[nextSubIdx];
          patchMainView(dir > 0 ? 'ios27-cal-next' : 'ios27-cal-prev', true);
          return;
        }
      }

      // 2. Ưu tiên chuyển tab con trong Tổng hợp (Số liệu -> Doanh thu -> Công cụ)
      if (uiState.mode === 'overview') {
        const ovSubs = global.Store.canViewRevenue() ? ['stats', 'revenue', 'tools'] : ['stats', 'tools'];
        const curSub = ovSubs.includes(uiState.overviewSubMode) ? uiState.overviewSubMode : 'stats';
        const subIdx = ovSubs.indexOf(curSub);
        const nextSubIdx = subIdx + dir;
        if (nextSubIdx >= 0 && nextSubIdx < ovSubs.length) {
          uiState.overviewSubMode = ovSubs[nextSubIdx];
          patchMainView(dir > 0 ? 'ios27-cal-next' : 'ios27-cal-prev', true);
          return;
        }
      }

      // 3. Ưu tiên chuyển tab con trong Nhóm lớp (HS -> Thông tin -> Buổi -> Điểm [-> Trường]); vuốt phải ở tab HS -> về Danh sách Nhóm lớp
      if (uiState.mode === 'group') {
        const subs = getGroupSubs();
        const curSub = subs.includes(uiState.groupSubMode) ? uiState.groupSubMode : 'students';
        const subIdx = subs.indexOf(curSub);
        const nextSubIdx = subIdx + dir;
        if (nextSubIdx >= 0 && nextSubIdx < subs.length) {
          uiState.groupSubMode = subs[nextSubIdx];
          patchMainView(dir > 0 ? 'ios27-cal-next' : 'ios27-cal-prev', true);
          return;
        }
        if (subIdx === 0 && dir === -1) {
          uiState.mode = 'groups';
          patchMainView('ios27-cal-prev', true);
          return;
        }
      }

      // 3. Hết tab con ở biên thì mới chuyển sang tab chính kế tiếp (dùng patchMainView => 0 chớp nháy)
      const curMain = uiState.mode === 'group' ? 'groups' : uiState.mode;
      const idx = TAB_ORDER.indexOf(curMain);
      if (idx === -1) return;
      const nextIdx = idx + dir;
      if (nextIdx < 0 || nextIdx >= TAB_ORDER.length) return;
      const nextMode = TAB_ORDER[nextIdx];
      uiState.mode = nextMode;
      if (nextMode === 'home') {
        uiState.homeWeekOffset = 0;
        uiState.homeDayOffset = 0;
      }
      patchMainView(dir > 0 ? 'ios27-cal-next' : 'ios27-cal-prev', true);
    }, { passive: true });
    document.addEventListener('touchcancel', () => { tracking = false; }, { passive: true });
  })();

  // (Đã bỏ kéo để làm mới & vuốt ngang dòng HS để cuộn và chạm hoàn toàn mượt, gọn trên iOS)

  // 1 vòng lặp cuộn rAF duy nhất: chỉ cập nhật trực tiếp từng phần tử (không đụng <html> nên 0 reflow toàn trang)
  (function initScrollGlassState() {
    let ticking = false;
    let lastY = 0;
    let accumDelta = 0;

    const applyFrame = () => {
      ticking = false;
      const y = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0);

      // 1. Nút cuộn lên đầu trang (hoạt động trên mọi tab khi cuộn sâu > 420px)
      const b = document.getElementById('btn-scroll-top');
      if (b) {
        const showTop = y > 420;
        if (b.classList.contains('hidden') === showTop) {
          b.classList.toggle('hidden', !showTop);
          b.classList.toggle('inline-flex', showTop);
        }
      }

      // 2. Kính nổi khối phần đầu cố định
      const fh = document.querySelector('.grp-fixed-head, .gsp-fixed-head, .wkp-fixed-banner');
      if (fh) {
        const scrolled = y > 10;
        if (fh.classList.contains('is-elevated') !== scrolled) {
          fh.classList.toggle('is-elevated', scrolled);
        }
      }

      // 3. Thu gọn nhẹ khung chân trang khi vuốt lên
      const dy = y - lastY;
      lastY = y;
      const bar = document.querySelector('.ios-tab-bar');
      if (!bar) return;
      if (y <= 32) {
        accumDelta = 0;
        if (bar.classList.contains('is-compact')) bar.classList.remove('is-compact');
        return;
      }
      if ((dy > 0 && accumDelta < 0) || (dy < 0 && accumDelta > 0)) accumDelta = 0;
      accumDelta += dy;
      if (accumDelta > 18 && y > 56) {
        accumDelta = 0;
        if (!bar.classList.contains('is-compact')) bar.classList.add('is-compact');
      } else if (accumDelta < -14) {
        accumDelta = 0;
        if (bar.classList.contains('is-compact')) bar.classList.remove('is-compact');
      }
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(applyFrame);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    applyFrame();
  })();

  applyTheme(uiState.theme);
  // Chỉ cập nhật chấm màu trên icon đám mây Cloud (không vẽ lại cả trang gây nháy)
  const updateCloudBadgeOnly = () => {
    try {
      const cs = (global.CloudSync && global.CloudSync.state) || { status: 'off' };
      const dotCls = cs.status === 'synced' ? 'bg-emerald-500'
        : cs.status === 'syncing' || cs.status === 'connecting' ? 'bg-sky-500'
        : cs.status === 'offline' ? 'bg-amber-500'
        : cs.status === 'error' ? 'bg-rose-500' : 'bg-slate-400';
      const lbl = cs.status === 'synced' ? `Cloud: Đã đồng bộ${cs.lastSyncAt ? ' · ' + cs.lastSyncAt : ''}`
        : cs.status === 'syncing' || cs.status === 'connecting' ? 'Cloud: Đang đồng bộ...'
        : cs.status === 'offline' ? 'Cloud: Ngoại tuyến'
        : cs.status === 'error' ? 'Cloud: Lỗi kết nối' : 'Đồng bộ iPhone';
      document.querySelectorAll('[data-action="open-cloud-sync"]').forEach((b) => { b.title = lbl; });
      document.querySelectorAll('[data-cloud-dot]').forEach((d) => {
        d.classList.remove('bg-emerald-500', 'bg-sky-500', 'bg-amber-500', 'bg-rose-500', 'bg-slate-400');
        d.classList.add(dotCls);
      });
    } catch {}
  };

  // Cập nhật dữ liệu thông minh: nếu đã có khung app trên màn hình thì chỉ cập nhật <main> (không xóa/vẽ lại header chứa icon Toán Thầy Việt)
  function renderOnDataChange() {
    if (global.Store.user && document.querySelector('.app-shell-root') && document.querySelector('main')) {
      patchMainView('', false);
      // Cập nhật lại badge số ca chưa dạy trên tab Trang chủ
      try {
        const sc = global.Store.getScheduledGroupsForOffset(0);
        const cnt = (sc && Array.isArray(sc.items)) ? sc.items.filter((it) => !it.todaySession && !it.offRecord).length : 0;
        const homeBtn = document.querySelector('.ios-tab-btn[data-action="open-home"] .ios-tab-icon-wrap');
        if (homeBtn) {
          let b = homeBtn.querySelector('.bg-rose-500');
          if (cnt > 0) {
            if (!b) {
              b = document.createElement('span');
              b.className = 'absolute -top-1.5 -right-1.5 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold inline-flex items-center justify-center leading-none tabular-nums shadow-xs ring-2 ring-white';
              homeBtn.appendChild(b);
            }
            b.textContent = String(cnt);
          } else if (b) {
            b.remove();
          }
        }
      } catch {}
      return;
    }
    render();
  }

  global.Store.init();
  global.Store.subscribe(renderOnDataChange);
  if (global.CloudSync) {
    global.CloudSync.subscribe(updateCloudBadgeOnly);
    global.CloudSync.init();
  }
  applyPushDeepLink(window.location.href);
  render();
})(window);
