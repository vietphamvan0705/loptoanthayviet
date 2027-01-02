// Quản lý dữ liệu, phân quyền (ẩn doanh thu), tính buổi học từ ngày vào học & tính học phí theo buổi (nhóm / cá nhân)
(function (global) {
  const STORAGE_KEY = 'ql_lop_hoc_them_data_v1';
  const AUTH_KEY = 'ql_lop_hoc_them_auth_v1';
  const PINS_KEY = 'ql_lop_hoc_them_pins_v1';

  const DEFAULT_PINS = { admin: '1234', assistant: '0000' };
  const DEFAULT_PERIODS = [
    { id: 'p1', name: 'Đợt 1 / Hè', plannedSessions: 24, pricePerSession: 0, materialFeePerStudent: 0, otherFeePerStudent: 0, otherFeeNote: '', extraFeePerStudent: 0, expectedPerStudent: 0, expectedRevenue: 0 },
    { id: 'p2', name: 'Đợt 2', plannedSessions: 32, pricePerSession: 0, materialFeePerStudent: 0, otherFeePerStudent: 0, otherFeeNote: '', extraFeePerStudent: 0, expectedPerStudent: 0, expectedRevenue: 0 }
  ];
  const DEFAULT_BANKS = [
    { id: 'bank-1', label: 'TK Việt (Chính)', bankId: 'MB', accountNo: '', accountName: '' },
    { id: 'bank-2', label: 'TK Thảo gà', bankId: 'VCB', accountNo: '', accountName: '' },
    { id: 'bank-3', label: 'Tài khoản HKD', bankId: 'BIDV', accountNo: '', accountName: '' }
  ];
  const DEFAULT_TIME_SLOTS = [
    '07:00 - 09:00',
    '09:15 - 11:15',
    '14:15 - 16:15',
    '17:00 - 19:00',
    '19:15 - 21:15'
  ];
  const LEGACY_SHIFT_MAP = {
    S: '07:00 - 09:00',
    C: '14:15 - 16:15',
    T: '17:00 - 19:00',
    'Đ': '19:15 - 21:15'
  };
  const OLD_H_SLOT_TO_STD = {
    '7h30 - 9h30': '07:00 - 09:00',
    '07h30 - 09h30': '07:00 - 09:00',
    '14h00 - 16h00': '14:15 - 16:15',
    '17h30 - 19h30': '17:00 - 19:00',
    '19h45 - 21h45': '19:15 - 21:15'
  };
  const OLD_DEFAULT_TUITION_TPL = 'Kính chào Quý phụ huynh em {HoTen} (Nhóm {Nhom}),\n\nThầy xin trân trọng gửi thông báo học phí của em ({SoBuoi} buổi học từ ngày {NgayVaoHoc}): {SoTien}.{ChiTietDot}{ThongTinCK}\n\nTrân trọng cảm ơn Quý phụ huynh!';
  const OLD_DEFAULT_ABSENT_TPL = 'Kính chào Quý phụ huynh em {HoTen},\n\nThầy xin trân trọng thông báo: trong buổi học Toán Nhóm {Nhom} ngày {Ngay} (khung giờ {KhungGio}), em {HoTen} đã {TrangThai}.{ChiTietBai}\n\nKính mong Quý phụ huynh nắm thông tin và nhắc nhở em bổ sung bài vở đầy đủ.\nTrân trọng cảm ơn Quý phụ huynh!';
  const OLD_DEFAULT_CANCEL_TPLS = [
    'THÔNG BÁO LỊCH NGHỈ HỌC — {TenNhomHoa}\nKính gửi Quý phụ huynh và các em học sinh,\n\nThầy xin trân trọng thông báo: buổi học Toán {TenNhom} ngày {Ngay}{KhungGioText} sẽ tạm nghỉ{LyDoText}.\nLịch học bù (nếu có) thầy sẽ thông báo cụ thể sau.\n\nKính mong Quý phụ huynh và các em nắm thông tin.\nTrân trọng cảm ơn Quý phụ huynh!',
    'THÔNG BÁO LỊCH NGHỈ HỌC — {TenNhomHoa}\nKính gửi Quý phụ huynh và các em học sinh,\n\nThầy xin trân trọng thông báo: buổi học {TenNhom} ngày {Ngay}{KhungGioText} sẽ tạm nghỉ{LyDoText}.\nBuổi nghỉ này không tính vào số buổi học và học phí của các em. Lịch học bù (nếu có) thầy sẽ thông báo cụ thể sau.\n\nKính mong Quý phụ huynh và các em nắm thông tin.\nTrân trọng cảm ơn Quý phụ huynh!',
    'THÔNG BÁO LỊCH NGHỈ HỌC — {TenNhomHoa}\nKính gửi Quý phụ huynh và các em học sinh,\n\nThầy xin thông báo: buổi học {TenNhom} vào {ThuNgay}{KhungGioText} sẽ tạm nghỉ{LyDoText}.\n\nKính mong Quý phụ huynh và các em nắm thông tin. Trân trọng cảm ơn!',
    'THÔNG BÁO NGHỈ HỌC — {TenNhomHoa}\nKính chào Quý Phụ huynh,\n\nThầy xin thông báo các con nghỉ học buổi {ThuNgay}{KhungGioText}{LyDoText}.\nNhờ Quý Phụ huynh thông báo lại giúp các con và nhắc các con hoàn thành bài tập ở nhà.\n\nTrân trọng cảm ơn Quý Phụ huynh!',
    'THÔNG BÁO NGHỈ HỌC — {TenNhomHoa}\n\nKính chào Quý Phụ huynh,\n\nThầy xin thông báo các con nghỉ học buổi {ThuNgay}{KhungGioText}{LyDoText}.\nNhờ Quý Phụ huynh thông báo lại giúp các con và nhắc các con hoàn thành bài tập ở nhà.\n\nTrân trọng cảm ơn Quý Phụ huynh!',
    'THÔNG BÁO NGHỈ HỌC — {TenNhomHoa}\n\nKính chào Quý Phụ huynh,\n\nThầy xin thông báo các con nghỉ học buổi {ThuNgay}{KhungGioText}{LyDoText}.\nNhờ Quý Phụ huynh thông báo cho các con và nhắc các con hoàn thành bài tập ở nhà.\n\nTrân trọng cảm ơn Quý Phụ huynh!'
  ];
  const DEFAULT_MESSAGE_TEMPLATES = {
    session_notice: 'THÔNG BÁO TÌNH HÌNH ĐIỂM DANH — NHÓM {Nhom}\nKính gửi Quý phụ huynh,\n\nThầy xin trân trọng thông báo tình hình học tập buổi {BuoiSo} (ngày {Ngay}, khung giờ {KhungGio}) của Nhóm {Nhom}:\n- Sĩ số có mặt: {SiSo} học sinh.{BaiHoc}{TaiLieu}\n\n{DanhSachLuuY}',
    cancel_group: 'THÔNG BÁO NGHỈ HỌC — {TenNhomHoa}\n\nKính chào Quý Phụ huynh,\n\nThầy xin thông báo các con nghỉ học buổi {ThuNgay}{KhungGioText}{LyDoText}.\n\nTrân trọng cảm ơn Quý Phụ huynh!',
    reschedule_group: 'THÔNG BÁO ĐỔI LỊCH / DẠY BÙ — {TenNhomHoa}\nKính gửi Quý phụ huynh và các em học sinh,\n\nThầy xin thông báo điều chỉnh lịch học nhóm {TenNhom}{LyDoText}:\n- Lịch cũ: {NgayCu}{KhungGioCuText}\n- Lịch mới: {NgayMoi}{KhungGioMoiText}\n\nKính mong Quý phụ huynh và các em sắp xếp thời gian tham gia đầy đủ. Trân trọng cảm ơn!',
    schedule_remind: '✅ NHẮC LỊCH HỌC — {TenNhomHoa}\nKính gửi Quý phụ huynh và các em học sinh,\n\nThầy xin thông báo buổi tới lớp {TenNhom} VẪN HỌC BÌNH THƯỜNG theo lịch:\n- Thời gian: {Thu}, ngày {Ngay}{KhungGioText}{DanDoText}{TaiLieuText}\n\nKính mong Quý phụ huynh nhắc các em chuẩn bị bài vở và đi học đúng giờ. Trân trọng cảm ơn!',
    absent: 'Kính chào Quý phụ huynh em {HoTen},\n\nThầy xin trân trọng thông báo: trong buổi học Toán Nhóm {Nhom} ngày {Ngay} (khung giờ {KhungGio}), em đã {TrangThai}.{ChiTietBai}\n\nKính mong Quý phụ huynh nắm thông tin và nhắc nhở em bổ sung bài vở đầy đủ.\nTrân trọng cảm ơn Quý phụ huynh!',
    tuition_remind: 'Kính chào Quý phụ huynh em {HoTen} (Nhóm {Nhom}),\n\nThầy xin trân trọng gửi thông báo học phí của em:\n{ChiTietHocPhi}\n- Tổng số tiền cần nộp: {SoTien}{ThongTinCK}\n\nTrân trọng cảm ơn Quý phụ huynh!',
    makeup: 'Kính chào Quý phụ huynh em {HoTen} (Nhóm {Nhom}),\n\nThầy xin trân trọng thông báo em còn {SoBuoiVang} buổi vắng chưa học bù: {CacBuoiVang}.{GoiYNhomBu}\n\nMong Quý phụ huynh sắp xếp thời gian và phản hồi lại để thầy bố trí lịch học bù giúp em theo kịp tiến độ bài học.\n\nTrân trọng cảm ơn Quý phụ huynh!'
  };
  const STUDENT_MESSAGE_TEMPLATES = {
    session_notice: 'THÔNG BÁO ĐIỂM DANH — NHÓM {Nhom}\nChào các em Nhóm {Nhom},\n\nThầy cập nhật tình hình buổi {BuoiSo} (ngày {Ngay}, khung giờ {KhungGio}):\n- Sĩ số có mặt: {SiSo} bạn.{BaiHoc}{TaiLieu}\n\n{DanhSachLuuY}',
    cancel_group: 'THÔNG BÁO LỊCH NGHỈ — {TenNhomHoa}\nChào các em {TenNhom},\n\nBuổi học vào {ThuNgay}{KhungGioText} lớp mình tạm nghỉ{LyDoText} nhé!',
    reschedule_group: 'THÔNG BÁO ĐỔI LỊCH / DẠY BÙ — {TenNhomHoa}\nChào các em {TenNhom},\n\nThầy báo lịch học điều chỉnh của nhóm mình{LyDoText}:\n- Lịch cũ: {NgayCu}{KhungGioCuText}\n- Lịch mới: {NgayMoi}{KhungGioMoiText}\n\nCác em chú ý sắp xếp đi học đúng giờ nhé!',
    schedule_remind: '✅ NHẮC LỊCH HỌC — {TenNhomHoa}\nChào các em {TenNhom},\n\nBuổi tới lớp mình VẪN HỌC BÌNH THƯỜNG theo lịch:\n- Thời gian: {Thu}, ngày {Ngay}{KhungGioText}{DanDoText}{TaiLieuText}\n\nCác em chuẩn bị bài vở, tài liệu đầy đủ và đi học đúng giờ nhé!',
    absent: 'Chào em {HoTen},\n\nBuổi học Toán Nhóm {Nhom} ngày {Ngay} ({KhungGio}) hôm nay em {TrangThai}.{ChiTietBai}\n\nEm nhớ chép bài và làm bài tập đầy đủ, cần học bù thì báo thầy sắp lịch nhé!',
    tuition_remind: 'Chào em {HoTen} (Nhóm {Nhom}),\n\nThầy gửi thông tin học phí của em:\n{ChiTietHocPhi}\n- Tổng số tiền cần nộp: {SoTien}{ThongTinCK}\n\nEm gửi lại cho bố/mẹ hoặc chuyển khoản giúp thầy nhé. Cảm ơn em!',
    makeup: 'Chào em {HoTen} (Nhóm {Nhom}),\n\nHiện em còn {SoBuoiVang} buổi vắng chưa học bù: {CacBuoiVang}.{GoiYNhomBu}\n\nEm xem lịch rồi nhắn lại cho thầy buổi nào đi học bù được để kịp bài nhé!'
  };
  const DEFAULT_MESSAGE_SNIPPETS = {
    grpAbsentTitle: 'Vắng không phép',
    grpExcusedTitle: 'Xin nghỉ có phép',
    grpLateTitle: 'Đi học muộn',
    grpNoHwTitle: 'Thiếu bài tập về nhà',
    grpAllGood: 'Cả nhóm đã tham gia học đầy đủ và có ý thức học tập nghiêm túc.',
    stAbsent: 'nghỉ học không phép',
    stExcused: 'xin nghỉ có phép',
    stLate: 'đi học muộn',
    stNoHw: 'chưa hoàn thành bài tập về nhà',
    lessonPrefix: '- Nội dung bài học:',
    materialPrefix: '- Tài liệu / Đề bài:',
    bankBlock: 'Thông tin chuyển khoản:\n- Số tài khoản: {STK} ({NganHang}{ChuTK})\n- Nội dung chuyển khoản: {NoiDungCK}{LinkQR}'
  };

  function deepClone(obj) { return JSON.parse(JSON.stringify(obj)); }
  function loadJSON(key, fallback) {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; }
    catch { return fallback; }
  }
  function saveJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { console.error(e); }
  }

  function parseVNDate(str) {
    const m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(String(str || '').trim());
    if (!m) return null;
    let y = Number(m[3]);
    if (y < 100) y += 2000;
    return new Date(y, Number(m[2]) - 1, Number(m[1]));
  }

  function formatVNDate(dt) {
    if (!dt) return '';
    return `${dt.getDate()}/${dt.getMonth() + 1}/${dt.getFullYear()}`;
  }

  function extractDateFromText(text, defaultYear = 2026) {
    if (!text) return '';
    const full = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(text);
    if (full) return `${Number(full[1])}/${Number(full[2])}/${full[3]}`;
    const short = /(\d{1,2})\/(\d{1,2})/.exec(text);
    if (short) return `${Number(short[1])}/${Number(short[2])}/${defaultYear}`;
    return '';
  }

  function slotStartMinutes(slotStr) {
    const parts = String(slotStr || '').split(/\s*[-–]\s*/);
    const toMin = (s) => {
      const m = /^(\d{1,2})\s*[hH:]\s*(\d{0,2})$/.exec(String(s || '').trim());
      if (!m) return 9999;
      return Number(m[1]) * 60 + Number(m[2] || 0);
    };
    return [toMin(parts[0]), toMin(parts[1])];
  }

  function sortTimeSlotsList(arr) {
    return arr.slice().sort((a, b) => {
      const [sa, ea] = slotStartMinutes(a);
      const [sb, eb] = slotStartMinutes(b);
      return (sa - sb) || (ea - eb) || String(a).localeCompare(String(b));
    });
  }

  function parseDowsFromScheduleLabel(label) {
    const s = String(label || '').toLowerCase();
    const res = [];
    if (!s) return res;
    [2, 3, 4, 5, 6, 7].forEach((vnNum) => {
      if (new RegExp(`(?:^|[^0-9])${vnNum}(?:$|[^0-9])`).test(s)) {
        res.push(vnNum - 1); // 1=T2 .. 6=T7
      }
    });
    if (/\bcn\b|chủ nhật|chu nhat/.test(s)) res.push(0); // 0=CN
    return res;
  }

  function formatWeeklyScheduleLabel(weeklySchedule) {
    if (!Array.isArray(weeklySchedule) || weeklySchedule.length === 0) return '';
    const order = [1, 2, 3, 4, 5, 6, 0];
    const dayName = (d) => (d === 0 ? 'CN' : `T${d + 1}`);
    const sorted = weeklySchedule
      .slice()
      .sort((a, b) => order.indexOf(Number(a.day)) - order.indexOf(Number(b.day)));
    const uniqueSlots = [...new Set(sorted.map((x) => x.slot).filter(Boolean))];
    if (uniqueSlots.length <= 1) {
      const daysTxt = sorted.map((x) => (x.day === 0 ? 'Chủ nhật' : `Thứ ${x.day + 1}`)).join(', ');
      return daysTxt;
    }
    return sorted.map((x) => `${dayName(Number(x.day))} (${x.slot})`).join(' · ');
  }

  function inferWeeklyScheduleFromSessions(group, groupSessions, windowSize = 10) {
    const regular = (groupSessions || [])
      .filter((b) => !b.isMakeup)
      .map((b) => ({ b, dt: parseVNDate(b.dateStr) }))
      .filter((x) => x.dt)
      .sort((a, b) => a.dt - b.dt);
    if (regular.length === 0) return [];
    const recent = regular.slice(-windowSize);
    const minCount = recent.length >= 4 ? 2 : 1;

    const byDow = new Map();
    recent.forEach(({ b, dt }, idx) => {
      const dow = dt.getDay();
      const slot = String(b.timeSlot || LEGACY_SHIFT_MAP[b.shift] || group.defaultSlot || '').trim();
      if (!byDow.has(dow)) byDow.set(dow, []);
      byDow.get(dow).push({ slot, idx });
    });

    const order = [1, 2, 3, 4, 5, 6, 0];
    const result = [];
    order.forEach((dow) => {
      const entries = byDow.get(dow);
      if (!entries || entries.length < minCount) return;
      const counts = new Map();
      const lastIdx = new Map();
      entries.forEach(({ slot, idx }) => {
        if (!slot) return;
        counts.set(slot, (counts.get(slot) || 0) + 1);
        lastIdx.set(slot, idx);
      });
      let bestSlot = group.defaultSlot || '17h30 - 19h30';
      let bestCount = -1;
      let bestLast = -1;
      counts.forEach((cnt, sl) => {
        const li = lastIdx.get(sl) || 0;
        if (cnt > bestCount || (cnt === bestCount && li > bestLast)) {
          bestCount = cnt;
          bestLast = li;
          bestSlot = sl;
        }
      });
      result.push({ day: dow, slot: bestSlot });
    });
    return result;
  }

  function ensureSchema(data) {
    if (!Array.isArray(data.periods) || data.periods.length === 0) {
      data.periods = deepClone(DEFAULT_PERIODS);
    } else {
      data.periods.forEach((p, idx) => {
        if (p.plannedSessions === undefined) p.plannedSessions = idx === 0 ? 24 : 32;
        if (p.pricePerSession === undefined) p.pricePerSession = 0;
        if (p.materialFeePerStudent === undefined) p.materialFeePerStudent = Number(p.extraFeePerStudent) || 0;
        if (p.otherFeePerStudent === undefined) p.otherFeePerStudent = 0;
        if (p.otherFeeNote === undefined) p.otherFeeNote = '';
        p.extraFeePerStudent = (Number(p.materialFeePerStudent) || 0) + (Number(p.otherFeePerStudent) || 0);
        if (p.expectedPerStudent === undefined) p.expectedPerStudent = 0;
        if (p.expectedRevenue === undefined) p.expectedRevenue = 0;
        if (!p.groupOverrides || typeof p.groupOverrides !== 'object') p.groupOverrides = {};
      });
    }
    if (!Array.isArray(data.bankAccounts) || data.bankAccounts.length === 0) {
      data.bankAccounts = deepClone(DEFAULT_BANKS);
    }
    if (!Array.isArray(data.timeSlots) || data.timeSlots.length === 0) {
      data.timeSlots = deepClone(DEFAULT_TIME_SLOTS);
    }
    // Chuẩn hóa 1 lần các khung giờ kiểu chữ 'h' cũ (VD: 19h45 - 21h45) sang chuẩn HH:MM - HH:MM
    const normalizeLegacySlot = (sl) => {
      const s = String(sl || '').trim();
      if (!s) return s;
      if (OLD_H_SLOT_TO_STD[s]) return OLD_H_SLOT_TO_STD[s];
      if (LEGACY_SHIFT_MAP[s]) return LEGACY_SHIFT_MAP[s];
      const m = /^(\d{1,2})\s*[hH]\s*(\d{0,2})\s*[-–]\s*(\d{1,2})\s*[hH]\s*(\d{0,2})$/.exec(s);
      if (m) {
        const p2 = (n) => String(Number(n || 0)).padStart(2, '0');
        return `${p2(m[1])}:${p2(m[2])} - ${p2(m[3])}:${p2(m[4])}`;
      }
      return s;
    };
    if (!data.timeSlotsNormalizedV1) {
      data.timeSlots = [...new Set(data.timeSlots.map(normalizeLegacySlot).filter(Boolean))];
      (data.sessions || []).forEach((b) => {
        if (b.timeSlot) b.timeSlot = normalizeLegacySlot(b.timeSlot);
        if (b.shift) b.shift = normalizeLegacySlot(b.shift);
      });
      (data.groups || []).forEach((g) => {
        if (g.defaultSlot) g.defaultSlot = normalizeLegacySlot(g.defaultSlot);
        if (Array.isArray(g.defaultSlots)) {
          g.defaultSlots = [...new Set(g.defaultSlots.map(normalizeLegacySlot).filter(Boolean))];
        }
        if (Array.isArray(g.weeklySchedule)) {
          g.weeklySchedule.forEach((ws) => { ws.slot = normalizeLegacySlot(ws.slot); });
          const fmt = formatWeeklyScheduleLabel(g.weeklySchedule);
          if (fmt) g.scheduleLabel = fmt;
        }
      });
      data.timeSlotsNormalizedV1 = true;
    }
    data.timeSlots = sortTimeSlotsList(data.timeSlots);
    if (!Array.isArray(data.paymentLogs)) {
      data.paymentLogs = [];
    }
    if (!Array.isArray(data.cancelledSessions)) {
      data.cancelledSessions = [];
    }
    if (!Array.isArray(data.trialStudents)) {
      data.trialStudents = [];
    }
    if (!Array.isArray(data.expenses)) {
      data.expenses = [];
    }
    if (!data.termArchives || typeof data.termArchives !== 'object') {
      data.termArchives = {};
    }
    if (!data.messageTemplates || typeof data.messageTemplates !== 'object') {
      data.messageTemplates = deepClone(DEFAULT_MESSAGE_TEMPLATES);
    } else {
      if (data.messageTemplates.tuition_remind === OLD_DEFAULT_TUITION_TPL) {
        data.messageTemplates.tuition_remind = DEFAULT_MESSAGE_TEMPLATES.tuition_remind;
      }
      if (data.messageTemplates.absent === OLD_DEFAULT_ABSENT_TPL) {
        data.messageTemplates.absent = DEFAULT_MESSAGE_TEMPLATES.absent;
      }
      if (OLD_DEFAULT_CANCEL_TPLS.includes(data.messageTemplates.cancel_group)) {
        data.messageTemplates.cancel_group = DEFAULT_MESSAGE_TEMPLATES.cancel_group;
      }
      Object.keys(DEFAULT_MESSAGE_TEMPLATES).forEach((k) => {
        if (!data.messageTemplates[k]) data.messageTemplates[k] = DEFAULT_MESSAGE_TEMPLATES[k];
      });
    }
    if (!data.messageSnippets || typeof data.messageSnippets !== 'object') {
      data.messageSnippets = deepClone(DEFAULT_MESSAGE_SNIPPETS);
    } else {
      Object.keys(DEFAULT_MESSAGE_SNIPPETS).forEach((k) => {
        if (!data.messageSnippets[k]) data.messageSnippets[k] = DEFAULT_MESSAGE_SNIPPETS[k];
      });
    }
    if (!data.termNormalizedV1) {
      if (!data.termName || data.termName === 'HÈ 26') {
        data.termName = '2026–2027';
      }
      data.termNormalizedV1 = true;
    }
    // Chuyển mã ca cũ (S/C/T/Đ) sang khung giờ tương ứng nếu chưa có timeSlot
    (data.sessions || []).forEach((b) => {
      if (!b.timeSlot) {
        b.timeSlot = LEGACY_SHIFT_MAP[b.shift] || b.shift || data.timeSlots[0];
      }
    });

    // Chuẩn bị danh sách buổi theo nhóm đã sắp xếp theo ngày (dùng để suy luận TKB & ngày bắt đầu học)
    const sessionsByGroup = {};
    (data.sessions || []).forEach((b) => {
      if (!sessionsByGroup[b.groupCode]) sessionsByGroup[b.groupCode] = [];
      sessionsByGroup[b.groupCode].push(b);
    });
    Object.keys(sessionsByGroup).forEach((gc) => {
      sessionsByGroup[gc].sort((a, b) => {
        const da = parseVNDate(a.dateStr);
        const db = parseVNDate(b.dateStr);
        if (da && db) return da - db;
        return (a.sessionNumber || 0) - (b.sessionNumber || 0);
      });
    });

    // Nhóm lớp: đảm bảo có pricePerSession, deductAbsent, defaultSlot, periodSlots & weeklySchedule
    const needInferMigration = !data.weeklyScheduleInferredV1;
    data.groups.forEach((g) => {
      if (g.pricePerSession === undefined || g.pricePerSession === null) {
        g.pricePerSession = Number(g.perSessionDeduction) || 50000;
      }
      if (g.deductAbsent === undefined) {
        g.deductAbsent = true;
      }
      if (!Array.isArray(g.defaultSlots) || g.defaultSlots.length === 0) {
        g.defaultSlots = [g.defaultSlot || data.timeSlots[2] || data.timeSlots[0] || '17h30 - 19h30'];
      }
      if (!g.defaultSlot) {
        g.defaultSlot = g.defaultSlots[0];
      }
      if (!g.periodSlots || typeof g.periodSlots !== 'object') {
        g.periodSlots = {};
      }
      if (!Array.isArray(g.weeklySchedule) || (needInferMigration && !g.weeklyScheduleManual)) {
        const inferred = inferWeeklyScheduleFromSessions(g, sessionsByGroup[g.code] || [], 10);
        if (inferred.length > 0) {
          g.weeklySchedule = inferred;
          g.scheduleLabel = formatWeeklyScheduleLabel(inferred);
          const uniqSlots = [...new Set(inferred.map((x) => x.slot).filter(Boolean))];
          if (uniqSlots.length > 0) {
            g.defaultSlots = uniqSlots;
            g.defaultSlot = uniqSlots[0];
          }
        } else if (!Array.isArray(g.weeklySchedule)) {
          const dows = parseDowsFromScheduleLabel(g.scheduleLabel);
          g.weeklySchedule = dows.map((d) => ({ day: d, slot: g.defaultSlot }));
        }
      }
    });
    if (needInferMigration) {
      data.weeklyScheduleInferredV1 = true;
    }

    // Cấp mã HS mới đồng bộ HS0001..HSxxxx cho toàn bộ học sinh (không lẫn mã cũ)
    if (!data.codesNormalizedV2) {
      let seq = 1;
      const groupOrder = (data.groups || []).map((g) => g.code);
      const sorted = data.students.slice().sort((a, b) => {
        const ga = groupOrder.indexOf(a.groupCode);
        const gb = groupOrder.indexOf(b.groupCode);
        return (ga === -1 ? 999 : ga) - (gb === -1 ? 999 : gb);
      });
      sorted.forEach((s) => {
        s.studentCode = 'HS' + String(seq++).padStart(4, '0');
      });
      data.codesNormalizedV2 = true;
    }

    // Đảm bảo học sinh nào chưa có mã HSxxxx cũng được cấp mã nối tiếp
    const usedCodes = new Set();
    let maxHsNum = 0;
    data.students.forEach((s) => {
      const c = String(s.studentCode || '').trim();
      if (c) {
        usedCodes.add(c.toUpperCase());
        const m = /^HS(\d+)$/i.exec(c);
        if (m) maxHsNum = Math.max(maxHsNum, Number(m[1]));
      }
    });
    const nextCode = () => {
      let code;
      do {
        maxHsNum++;
        code = 'HS' + String(maxHsNum).padStart(4, '0');
      } while (usedCodes.has(code));
      usedCodes.add(code);
      return code;
    };

    data.students.forEach((s) => {
      if (!String(s.studentCode || '').trim()) {
        s.studentCode = nextCode();
      }
      if (!s.payments || typeof s.payments !== 'object') {
        s.payments = {
          p1: { amount: Number(s.fee1Amount) || 0, method: s.fee1Method || '', exempt: !!s.fee1Exempt, note: s.fee1Note || '' },
          p2: { amount: Number(s.fee2Amount) || 0, method: s.fee2Method || '', exempt: false, note: s.fee2Note || '' }
        };
      }
      // Suy luận ngày bắt đầu học từ dữ liệu gốc HÈ 26 nếu chưa có
      if (!s.startDate) {
        const gSess = sessionsByGroup[s.groupCode] || [];
        const fromJoin = extractDateFromText(s.joinedNote, 2026);
        if (fromJoin) {
          s.startDate = fromJoin;
        } else if (Number(s.lateSessions) > 0 && gSess[Number(s.lateSessions)]) {
          s.startDate = gSess[Number(s.lateSessions)].dateStr;
        } else if (gSess.length > 0) {
          s.startDate = gSess[0].dateStr;
        } else {
          s.startDate = formatVNDate(new Date());
        }
      }
      // Suy luận ngày nghỉ nếu đã nghỉ
      if (s.status === 'dropped' && !s.dropDate) {
        s.dropDate = extractDateFromText(s.note, 2026) || '';
      }
      // Đảm bảo có đủ 4 liên hệ Zalo (HS, Bố, Mẹ, Người bảo hộ) kế thừa từ phone1/phone2 cũ
      if (s.fatherPhone === undefined) s.fatherPhone = s.phone1 || '';
      if (s.motherPhone === undefined) s.motherPhone = s.phone2 || '';
      if (s.studentPhone === undefined) s.studentPhone = '';
      if (s.guardianName === undefined) s.guardianName = '';
      if (s.guardianPhone === undefined) s.guardianPhone = '';
      if (s.fatherName === undefined) s.fatherName = '';
      if (s.fatherJob === undefined) s.fatherJob = '';
      if (s.motherName === undefined) s.motherName = '';
      if (s.motherJob === undefined) s.motherJob = '';
      // Chế độ tính tiền học: 'group' | 'custom_rate' | 'fixed' | 'exempt'
      if (!s.feeMode) {
        s.feeMode = s.fee1Exempt ? 'exempt' : 'group';
      }
      if (s.customRate === undefined) s.customRate = 0;
      if (s.fixedFee === undefined) s.fixedFee = 0;
      if (!s.customPeriodFees || typeof s.customPeriodFees !== 'object') s.customPeriodFees = {};
    });

    return data;
  }

  const Store = {
    data: null,
    user: null,
    listeners: new Set(),

    parseVNDate,
    formatVNDate,

    init() {
      const saved = loadJSON(STORAGE_KEY, null);
      if (saved && Array.isArray(saved.students) && saved.students.length > 0) {
        this.data = ensureSchema(saved);
        saveJSON(STORAGE_KEY, this.data);
      } else {
        this.data = ensureSchema(deepClone(global.SEED_DATA));
        saveJSON(STORAGE_KEY, this.data);
      }
      this.user = loadJSON(AUTH_KEY, null);
    },

    subscribe(fn) {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    },

    notify() { this.listeners.forEach((fn) => fn()); },

    save() {
      this.data.updatedAt = new Date().toISOString();
      saveJSON(STORAGE_KEY, this.data);
      this.notify();
      if (global.CloudSync) global.CloudSync.schedulePush();
    },

    applyRemoteSnapshot(remoteData) {
      if (!remoteData || !Array.isArray(remoteData.students) || !Array.isArray(remoteData.groups)) return false;
      if (remoteData._syncedPins && remoteData._syncedPins.admin && remoteData._syncedPins.assistant) {
        saveJSON(PINS_KEY, {
          admin: String(remoteData._syncedPins.admin).trim(),
          assistant: String(remoteData._syncedPins.assistant).trim()
        });
      }
      const clean = deepClone(remoteData);
      delete clean._syncedPins;
      this.data = ensureSchema(clean);
      saveJSON(STORAGE_KEY, this.data);
      this.notify();
      return true;
    },

    resetToSeed() {
      this.data = ensureSchema(deepClone(global.SEED_DATA));
      this.save();
    },

    getDefaultMessageTemplates() {
      return deepClone(DEFAULT_MESSAGE_TEMPLATES);
    },

    getMessageTemplatePreset(style = 'parent') {
      return deepClone(style === 'student' ? STUDENT_MESSAGE_TEMPLATES : DEFAULT_MESSAGE_TEMPLATES);
    },

    getMessageTemplate(key) {
      return (this.data && this.data.messageTemplates && this.data.messageTemplates[key]) || DEFAULT_MESSAGE_TEMPLATES[key] || '';
    },

    saveMessageTemplates(map) {
      if (!this.isAdmin() || !map || typeof map !== 'object') return false;
      if (!this.data.messageTemplates || typeof this.data.messageTemplates !== 'object') {
        this.data.messageTemplates = deepClone(DEFAULT_MESSAGE_TEMPLATES);
      }
      Object.keys(DEFAULT_MESSAGE_TEMPLATES).forEach((k) => {
        if (map[k] !== undefined) {
          const clean = String(map[k] || '').trim();
          this.data.messageTemplates[k] = clean || DEFAULT_MESSAGE_TEMPLATES[k];
        }
      });
      this.save();
      return true;
    },

    renderMessageTemplate(key, vars = {}) {
      const tpl = this.getMessageTemplate(key);
      return tpl.replace(/\{([A-Za-z0-9_]+)\}/g, (match, name) => {
        if (Object.prototype.hasOwnProperty.call(vars, name)) {
          return vars[name] !== undefined && vars[name] !== null ? String(vars[name]) : '';
        }
        return match;
      }).replace(/\bToán\s+Toán\b/gi, 'Toán');
    },

    getDefaultMessageSnippets() {
      return deepClone(DEFAULT_MESSAGE_SNIPPETS);
    },

    getMessageSnippets() {
      const saved = (this.data && this.data.messageSnippets && typeof this.data.messageSnippets === 'object')
        ? this.data.messageSnippets
        : {};
      return { ...DEFAULT_MESSAGE_SNIPPETS, ...saved };
    },

    saveMessageSnippets(map) {
      if (!this.isAdmin() || !map || typeof map !== 'object') return false;
      if (!this.data.messageSnippets || typeof this.data.messageSnippets !== 'object') {
        this.data.messageSnippets = deepClone(DEFAULT_MESSAGE_SNIPPETS);
      }
      Object.keys(DEFAULT_MESSAGE_SNIPPETS).forEach((k) => {
        if (map[k] !== undefined) {
          const clean = String(map[k] || '').trim();
          this.data.messageSnippets[k] = clean || DEFAULT_MESSAGE_SNIPPETS[k];
        }
      });
      this.save();
      return true;
    },

    renderBankBlock(bank, info, qrUrl) {
      if (!bank) return '';
      const sn = this.getMessageSnippets();
      const vars = {
        STK: bank.accountNo || '',
        NganHang: bank.bankId || '',
        ChuTK: bank.accountName ? ` - ${bank.accountName}` : '',
        NoiDungCK: info || '',
        LinkQR: qrUrl ? `\n- Mã QR thanh toán: ${qrUrl}` : ''
      };
      const rendered = String(sn.bankBlock || DEFAULT_MESSAGE_SNIPPETS.bankBlock).replace(/\{([A-Za-z0-9_]+)\}/g, (m, k) => (
        Object.prototype.hasOwnProperty.call(vars, k) ? vars[k] : m
      ));
      return rendered.trim() ? `\n\n${rendered.trim()}` : '';
    },

    // ===== TÊN ĐƠN VỊ TRÊN PHIẾU / MẪU / BIÊN LAI =====
    getReceiptBrandName() {
      const v = this.data && this.data.receiptBrandName;
      return v === 'HKD DICH VU GIAO DUC THAO VIET' ? 'HKD DICH VU GIAO DUC THAO VIET' : 'TOÁN THẦY VIỆT';
    },
    setReceiptBrandName(name) {
      if (!this.isAdmin()) return false;
      this.data.receiptBrandName = name === 'HKD DICH VU GIAO DUC THAO VIET' ? 'HKD DICH VU GIAO DUC THAO VIET' : 'TOÁN THẦY VIỆT';
      this.save();
      return true;
    },

    // ===== PHÂN QUYỀN =====
    getPins() { return loadJSON(PINS_KEY, DEFAULT_PINS); },
    updatePins(adminPin, assistantPin) {
      if (!this.isAdmin()) return false;
      saveJSON(PINS_KEY, {
        admin: String(adminPin || '1234').trim(),
        assistant: String(assistantPin || '0000').trim()
      });
      if (global.CloudSync) global.CloudSync.schedulePush();
      return true;
    },
    loginLocal(role, pin) {
      const pins = this.getPins();
      const expected = role === 'admin' ? pins.admin : pins.assistant;
      if (String(pin).trim() !== String(expected)) return { ok: false, message: 'Mã PIN không đúng.' };
      this.user = {
        role,
        name: role === 'admin' ? 'Giáo viên (Quản trị)' : 'Trợ giảng / Thu học phí'
      };
      saveJSON(AUTH_KEY, this.user);
      this.notify();
      return { ok: true };
    },
    logout() {
      this.user = null;
      localStorage.removeItem(AUTH_KEY);
      this.notify();
    },
    isAdmin() { return !!(this.user && this.user.role === 'admin'); },
    canViewRevenue() { return this.isAdmin(); },

    // ===== QUẢN LÝ NHÓM LỚP =====
    getGroup(code) { return this.data.groups.find((g) => g.code === code); },

    addGroup(grp) {
      if (!this.isAdmin()) return null;
      const code = String(grp.code || '').trim();
      if (!code || this.getGroup(code)) return null;
      const price = Number(grp.pricePerSession) || 50000;
      const newGrp = {
        code,
        grade: Number(grp.grade) || Number(code.split('.')[0]) || 10,
        name: String(grp.name || ('Nhóm ' + code)).trim(),
        scheduleLabel: String(grp.scheduleLabel || '').trim(),
        pricePerSession: price,
        extraFee: Math.max(0, Number(grp.extraFee) || 0),
        extraFeeNote: String(grp.extraFeeNote || '').trim(),
        deductAbsent: grp.deductAbsent !== false,
        fee1Default: Number(grp.fee1Default) || 1050000,
        fee2Default: Number(grp.fee2Default) || 1600000,
        perSessionDeduction: price,
        defaultSlot: (Array.isArray(grp.defaultSlots) && grp.defaultSlots[0]) || grp.defaultSlot || (this.data.timeSlots && this.data.timeSlots[2]) || '17h30 - 19h30',
        defaultSlots: Array.isArray(grp.defaultSlots) && grp.defaultSlots.length ? grp.defaultSlots : [grp.defaultSlot || (this.data.timeSlots && this.data.timeSlots[2]) || '17h30 - 19h30'],
        weeklySchedule: Array.isArray(grp.weeklySchedule) ? grp.weeklySchedule : [],
        periodSlots: grp.periodSlots || {},
        zaloGroupUrl: String(grp.zaloGroupUrl || '').trim(),
        color: grp.color || '#2563eb'
      };
      this.data.groups.push(newGrp);
      this.save();
      return newGrp;
    },

    updateGroup(oldCode, patch) {
      if (!this.isAdmin()) return null;
      const idx = this.data.groups.findIndex((g) => g.code === oldCode);
      if (idx === -1) return null;
      const cur = this.data.groups[idx];
      const newCode = patch.code !== undefined ? String(patch.code).trim() : cur.code;
      if (!newCode) return null;
      if (newCode !== oldCode && this.data.groups.some((g) => g.code === newCode)) {
        return null;
      }
      const nextPrice = patch.pricePerSession !== undefined ? (Number(patch.pricePerSession) || 0) : cur.pricePerSession;
      const nextExtraFee = patch.extraFee !== undefined ? Math.max(0, Number(patch.extraFee) || 0) : (Number(cur.extraFee) || 0);
      const nextExtraFeeNote = patch.extraFeeNote !== undefined ? String(patch.extraFeeNote || '').trim() : (cur.extraFeeNote || '');
      const nextName = patch.name !== undefined ? (String(patch.name).trim() || ('Nhóm ' + newCode)) : cur.name;
      const next = {
        ...cur,
        ...patch,
        code: newCode,
        name: nextName,
        grade: patch.grade !== undefined ? (Number(patch.grade) || cur.grade) : cur.grade,
        pricePerSession: nextPrice,
        perSessionDeduction: nextPrice,
        extraFee: nextExtraFee,
        extraFeeNote: nextExtraFeeNote,
        fee1Default: patch.fee1Default !== undefined ? (Number(patch.fee1Default) || 0) : cur.fee1Default,
        fee2Default: patch.fee2Default !== undefined ? (Number(patch.fee2Default) || 0) : cur.fee2Default,
        zaloGroupUrl: patch.zaloGroupUrl !== undefined ? String(patch.zaloGroupUrl || '').trim() : (cur.zaloGroupUrl || '')
      };
      this.data.groups[idx] = next;

      // Nếu đổi Mã nhóm -> tự động đồng bộ lại toàn bộ HS, buổi học, điểm, lịch sử & cài đặt đợt
      if (newCode !== oldCode) {
        (this.data.students || []).forEach((s) => {
          if (s.groupCode === oldCode) { s.groupCode = newCode; s.grade = next.grade; }
        });
        (this.data.sessions || []).forEach((b) => {
          if (b.groupCode === oldCode) b.groupCode = newCode;
        });
        (this.data.scores || []).forEach((sc) => {
          if (sc.groupCode === oldCode) { sc.groupCode = newCode; sc.grade = next.grade; }
        });
        (this.data.paymentLogs || []).forEach((l) => {
          if (l.groupCode === oldCode) l.groupCode = newCode;
        });
        (this.data.cancelledSessions || []).forEach((c) => {
          if (c.groupCode === oldCode) c.groupCode = newCode;
        });
        (this.data.trialStudents || []).forEach((t) => {
          if (t.targetGroup === oldCode) t.targetGroup = newCode;
        });
        (this.data.periods || []).forEach((per) => {
          if (per.groupOverrides && per.groupOverrides[oldCode]) {
            per.groupOverrides[newCode] = per.groupOverrides[oldCode];
            delete per.groupOverrides[oldCode];
          }
        });
      }

      this.save();
      return next;
    },

    // Kiểm tra 1 ngày buổi học có nằm trong khoảng thời gian HS đã tạm nghỉ trước khi nhập học lại hay không
    isDateInPauseRanges(student, dt) {
      if (!dt || !student || !Array.isArray(student.pauseRanges) || student.pauseRanges.length === 0) return false;
      return student.pauseRanges.some((rg) => {
        if (!rg) return false;
        const fDt = parseVNDate(rg.from);
        const tDt = parseVNDate(rg.to);
        if (!fDt || !tDt) return false;
        return dt >= fDt && dt < tDt;
      });
    },

    // ===== TÍNH SỐ BUỔI HỌC & TIỀN HỌC CỦA TỪNG HỌC SINH =====
    getStudentTuitionSummary(student) {
      const grp = this.getGroup(student.groupCode);
      const groupPrice = grp ? (Number(grp.pricePerSession) || 0) : 50000;
      const deductAbsent = grp ? grp.deductAbsent !== false : true;

      const startDt = parseVNDate(student.startDate);
      const dropDt = student.status === 'dropped' ? parseVNDate(student.dropDate) : null;

      const groupSessions = (this.data.sessions || []).filter((b) => b.groupCode === student.groupCode);
      let inRangeSessions = 0;
      let absentCount = 0;
      let excusedCount = 0;

      groupSessions.forEach((b) => {
        const bDt = parseVNDate(b.dateStr);
        if (bDt && startDt && bDt < startDt) return;
        if (bDt && dropDt && bDt > dropDt) return;
        if (bDt && this.isDateInPauseRanges(student, bDt)) return;
        inRangeSessions++;
        const stAtt = b.attendance && b.attendance[student.id];
        if (stAtt === 'absent') absentCount++;
        else if (stAtt === 'excused') excusedCount++;
      });

      const attendedSessions = Math.max(0, inRangeSessions - absentCount - excusedCount);
      const billableSessions = deductAbsent ? attendedSessions : Math.max(0, inRangeSessions - excusedCount);

      const feeMode = student.feeMode || 'group';
      const isDroppedFinal = student.status === 'dropped' && !student._settlementPreview;
      let unitPrice = groupPrice;
      let expectedTotal = 0;

      if (feeMode === 'exempt') {
        unitPrice = 0;
        expectedTotal = 0;
      } else if (feeMode === 'fixed') {
        unitPrice = 0;
        const anyPaid = (this.data.periods || []).some((p) => (Number(this.getStudentPayment(student, p.id).amount) || 0) > 0);
        expectedTotal = (isDroppedFinal && !anyPaid) ? 0 : (Number(student.fixedFee) || 0);
      } else if (feeMode === 'custom_rate') {
        unitPrice = Number(student.customRate) || 0;
        if (isDroppedFinal) {
          const buckets = this.getGroupPeriodSessionBuckets(student.groupCode);
          let sumPaidBuckets = 0;
          buckets.forEach((bk) => {
            const pPay = this.getStudentPayment(student, bk.id);
            if (pPay.exempt || (Number(pPay.amount) || 0) <= 0) return;
            let bkInRange = 0, bkAbs = 0, bkExc = 0;
            (bk.sessions || []).forEach((b) => {
              const bDt = parseVNDate(b.dateStr);
              if (bDt && startDt && bDt < startDt) return;
              if (bDt && dropDt && bDt > dropDt) return;
              bkInRange++;
              const stAtt = b.attendance && b.attendance[student.id];
              if (stAtt === 'absent') bkAbs++;
              else if (stAtt === 'excused') bkExc++;
            });
            const bkBillable = deductAbsent ? Math.max(0, bkInRange - bkAbs - bkExc) : Math.max(0, bkInRange - bkExc);
            sumPaidBuckets += bkBillable * unitPrice;
          });
          expectedTotal = sumPaidBuckets;
        } else {
          expectedTotal = billableSessions * unitPrice;
        }
      } else {
        unitPrice = groupPrice;
        // Tính HP theo buổi theo đúng đơn giá riêng của từng đợt (VD: Đợt 1 giá 50k, Đợt 2 giá 100k)
        const buckets = this.getGroupPeriodSessionBuckets(student.groupCode);
        if (buckets.length > 0) {
          let sumByPeriodRates = 0;
          buckets.forEach((bk) => {
            const pPay = this.getStudentPayment(student, bk.id);
            if (pPay.exempt) return;
            if (isDroppedFinal && (Number(pPay.amount) || 0) <= 0) return;
            const rate = bk.unitPrice > 0 ? bk.unitPrice : groupPrice;
            let bkInRange = 0;
            let bkAbs = 0;
            let bkExc = 0;
            (bk.sessions || []).forEach((b) => {
              const bDt = parseVNDate(b.dateStr);
              if (bDt && startDt && bDt < startDt) return;
              if (bDt && dropDt && bDt > dropDt) return;
              bkInRange++;
              const stAtt = b.attendance && b.attendance[student.id];
              if (stAtt === 'absent') bkAbs++;
              else if (stAtt === 'excused') bkExc++;
            });
            const bkBillable = deductAbsent
              ? Math.max(0, bkInRange - bkAbs - bkExc)
              : Math.max(0, bkInRange - bkExc);
            sumByPeriodRates += bkBillable * rate;
          });
          expectedTotal = sumByPeriodRates;
        } else {
          expectedTotal = isDroppedFinal ? 0 : (billableSessions * groupPrice);
        }
      }

      const discountPercent = feeMode === 'exempt' ? 0 : Math.min(100, Math.max(0, Number(student.discountPercent) || 0));
      const discountAmount = feeMode === 'exempt' ? 0 : Math.max(0, Number(student.discountAmount) || 0);
      const discountReason = String(student.discountReason || '').trim();
      const applyDiscount = (raw) => {
        if (raw <= 0 || feeMode === 'exempt') return 0;
        const pctCut = discountPercent > 0 ? Math.round((raw * discountPercent) / 100) : 0;
        return Math.max(0, raw - pctCut - discountAmount);
      };
      const rawExpectedTotal = expectedTotal;
      expectedTotal = applyDiscount(rawExpectedTotal);
      const discountSaved = Math.max(0, rawExpectedTotal - expectedTotal);

      const br = this.getStudentPaidBreakdown(student);
      const paidTotal = br.totalPaid;
      const refundAmount = this.getStudentRefundAmount(student);
      const tuitionPaid = Math.max(0, br.tuitionPaid - refundAmount);
      const extraPaid = br.materialPaid + br.otherPaid;
      // Cột 1 (HP theo buổi): thuần so sánh học phí thực học với riêng khoản học phí đã nộp (đã trừ hoàn trả nếu có)
      const remaining = expectedTotal - tuitionPaid;

      // Cột 2 (HP dự thu đợt): tự động trừ các buổi đã dạy trước Ngày bắt đầu học của từng HS
      // Các đợt đang bật đếm buổi nhưng chưa mở thu (billingOpen === false) sẽ không tính vào thiếu học phí
      let expectedByPeriods = 0;
      let extraExpectedByPeriods = 0;
      let pausedPaidTotal = 0;
      if (feeMode === 'exempt') {
        expectedByPeriods = 0;
      } else if (feeMode === 'fixed') {
        expectedByPeriods = applyDiscount(Number(student.fixedFee) || 0);
      } else {
        this.getStudentPeriodBreakdown(student).forEach((pb) => {
          if (pb.billingOpen === false) {
            pausedPaidTotal += Number(pb.paidInPeriod) || 0;
            return;
          }
          expectedByPeriods += pb.expectedPerStudent;
          extraExpectedByPeriods += pb.extraFeePerStudent;
        });
        if (discountAmount > 0) {
          expectedByPeriods = Math.max(0, expectedByPeriods - discountAmount);
        }
      }
      const comparedPaidForPeriods = Math.max(0, (extraExpectedByPeriods > 0 ? paidTotal : tuitionPaid) - pausedPaidTotal);
      const remainingByPeriods = expectedByPeriods - comparedPaidForPeriods;

      return {
        startDate: student.startDate || '',
        dropDate: student.dropDate || '',
        inRangeSessions,
        attendedSessions,
        absentCount,
        excusedCount,
        billableSessions,
        feeMode,
        unitPrice,
        discountPercent,
        discountAmount,
        discountReason,
        discountSaved,
        expectedTotal,
        expectedByPeriods,
        extraExpectedByPeriods,
        tuitionPaid,
        materialPaid: br.materialPaid,
        otherPaid: br.otherPaid,
        extraPaid,
        paidTotal,
        remaining,
        remainingByPeriods
      };
    },

    // ===== QUẢN LÝ ĐỢT THU HỌC PHÍ (HỌC PHÍ + PHOTO + PHÍ KHÁC THEO TỪNG ĐỢT) =====
    addPaymentPeriod(name, plannedSessions = 24, pricePerSession = 50000, materialFeePerStudent = 0, otherFeePerStudent = 0, otherFeeNote = '') {
      if (!this.isAdmin()) return null;
      const clean = String(name || '').trim();
      if (!clean) return null;
      const id = 'p' + (this.data.periods.length + 1) + '_' + Date.now().toString(36).slice(-2);
      const sess = Math.max(0, Number(plannedSessions) || 0);
      const unit = Math.max(0, Number(pricePerSession) || 0);
      const mat = Math.max(0, Number(materialFeePerStudent) || 0);
      const oth = Math.max(0, Number(otherFeePerStudent) || 0);
      const extra = mat + oth;
      const period = {
        id,
        name: clean,
        plannedSessions: sess,
        pricePerSession: unit,
        materialFeePerStudent: mat,
        otherFeePerStudent: oth,
        otherFeeNote: String(otherFeeNote || '').trim(),
        extraFeePerStudent: extra,
        expectedPerStudent: unit > 0 ? (sess * unit + extra) : 0,
        expectedRevenue: 0,
        customConfigured: true,
        groupOverrides: {}
      };
      this.data.periods.push(period);
      this.save();
      return period;
    },

    updatePaymentPeriod(periodId, patch, opts = {}) {
      if (!this.isAdmin()) return false;
      const p = (this.data.periods || []).find((x) => x.id === periodId);
      if (!p) return false;
      if (patch.name !== undefined && String(patch.name).trim()) p.name = String(patch.name).trim();
      if (patch.plannedSessions !== undefined) p.plannedSessions = Math.max(0, Number(patch.plannedSessions) || 0);
      if (patch.pricePerSession !== undefined) p.pricePerSession = Math.max(0, Number(patch.pricePerSession) || 0);
      if (patch.materialFeePerStudent !== undefined) p.materialFeePerStudent = Math.max(0, Number(patch.materialFeePerStudent) || 0);
      if (patch.otherFeePerStudent !== undefined) p.otherFeePerStudent = Math.max(0, Number(patch.otherFeePerStudent) || 0);
      if (patch.otherFeeNote !== undefined) p.otherFeeNote = String(patch.otherFeeNote || '').trim();
      p.extraFeePerStudent = (Number(p.materialFeePerStudent) || 0) + (Number(p.otherFeePerStudent) || 0);
      if (patch.expectedRevenue !== undefined) p.expectedRevenue = Math.max(0, Number(patch.expectedRevenue) || 0);
      p.expectedPerStudent = p.pricePerSession > 0
        ? (p.plannedSessions * p.pricePerSession + p.extraFeePerStudent)
        : 0;
      p.customConfigured = true;
      // Luôn giữ nguyên cài đặt riêng (số buổi, tên đợt, bật/tắt) đã thiết lập cho từng nhóm
      if (!p.groupOverrides || typeof p.groupOverrides !== 'object') {
        p.groupOverrides = {};
      }
      this.save();
      return true;
    },

    saveAllTimeSlots(renamePairs) {
      // renamePairs: [{ oldLabel, newLabel }] — ánh xạ 1 lần (atomic Map) để không bao giờ bị ghi đè chéo khi đổi nhiều khung giờ cùng lúc
      const cleanList = [];
      const seen = new Set();
      const renameMap = new Map();
      renamePairs.forEach(({ oldLabel, newLabel }) => {
        const clean = String(newLabel || '').trim();
        if (!clean || seen.has(clean.toLowerCase())) return;
        seen.add(clean.toLowerCase());
        cleanList.push({ oldLabel, newLabel: clean });
        if (oldLabel && oldLabel !== clean) {
          renameMap.set(oldLabel, clean);
        }
      });
      if (cleanList.length === 0) return false;

      if (renameMap.size > 0) {
        const mapSlot = (sl) => (renameMap.has(sl) ? renameMap.get(sl) : sl);
        (this.data.groups || []).forEach((g) => {
          if (g.defaultSlot) g.defaultSlot = mapSlot(g.defaultSlot);
          if (Array.isArray(g.defaultSlots)) {
            g.defaultSlots = [...new Set(g.defaultSlots.map(mapSlot))];
          }
          if (g.periodSlots) {
            Object.keys(g.periodSlots).forEach((k) => {
              g.periodSlots[k] = mapSlot(g.periodSlots[k]);
            });
          }
          if (Array.isArray(g.weeklySchedule)) {
            g.weeklySchedule.forEach((ws) => {
              ws.slot = mapSlot(ws.slot);
            });
            const formatted = formatWeeklyScheduleLabel(g.weeklySchedule);
            if (formatted) g.scheduleLabel = formatted;
          }
        });
        (this.data.sessions || []).forEach((b) => {
          const mapped = renameMap.has(b.timeSlot)
            ? renameMap.get(b.timeSlot)
            : (renameMap.has(b.shift) ? renameMap.get(b.shift) : null);
          if (mapped) {
            b.timeSlot = mapped;
            b.shift = mapped;
            b.rawCode = `${mapped} · ${b.dateStr}`;
          }
        });
      }

      this.data.timeSlots = sortTimeSlotsList(cleanList.map((x) => x.newLabel));
      this.save();
      return true;
    },

    renamePaymentPeriod(periodId, newName) {
      return this.updatePaymentPeriod(periodId, { name: newName });
    },

    // Lấy cấu hình số buổi dự kiến, đơn giá/buổi, photo & phí khác cho 1 nhóm cụ thể trong 1 đợt
    isGroupPeriodEnabled(groupCode, period) {
      if (!period) return false;
      const ov = period.groupOverrides && period.groupOverrides[groupCode];
      return !(ov && ov.disabled === true);
    },

    getGroupPeriods(groupCode) {
      return (this.data.periods || []).filter((p) => this.isGroupPeriodEnabled(groupCode, p));
    },

    getGroupPeriodName(groupCode, period) {
      if (!period) return '';
      const ov = period.groupOverrides && period.groupOverrides[groupCode];
      const custom = ov && ov.customName ? String(ov.customName).trim() : '';
      return custom || period.name || '';
    },

    getGroupPeriodConfig(groupCode, period) {
      const grp = this.getGroup(groupCode);
      const ov = (period && period.groupOverrides && period.groupOverrides[groupCode]) || null;
      const disabled = !!(ov && ov.disabled === true);
      const billingOpen = !(ov && ov.billingOpen === false);
      const customName = (ov && ov.customName) ? String(ov.customName).trim() : '';
      const resolvedName = customName || (period && period.name) || '';
      const groupUnit = grp ? (Number(grp.pricePerSession) || 50000) : 50000;

      let defPlanned = Number(period.plannedSessions) || 0;
      let defUnit = Number(period.pricePerSession) || 0;
      let defMat = period.materialFeePerStudent !== undefined ? (Number(period.materialFeePerStudent) || 0) : (Number(period.extraFeePerStudent) || 0);
      let defOth = Number(period.otherFeePerStudent) || 0;
      let defOthNote = String(period.otherFeeNote || '').trim();

      if (!period.customConfigured && defUnit === 0 && (Number(period.expectedPerStudent) || 0) === 0) {
        if (period.id === 'p1') {
          if (groupCode === '10.3') { defPlanned = 0; }
          else if (grp && grp.fee1Default > 0) {
            defPlanned = groupUnit > 0 ? Math.round(grp.fee1Default / groupUnit) : defPlanned;
          }
        } else if (period.id === 'p2') {
          if (grp && grp.fee2Default > 0) {
            defPlanned = groupUnit > 0 ? Math.round(grp.fee2Default / groupUnit) : defPlanned;
          }
        }
      }

      const plannedSessions = (ov && ov.plannedSessions !== undefined && ov.plannedSessions !== '')
        ? Math.max(0, Number(ov.plannedSessions) || 0)
        : defPlanned;
      const ovUnit = (ov && ov.pricePerSession !== undefined && ov.pricePerSession !== '')
        ? Math.max(0, Number(ov.pricePerSession) || 0)
        : 0;
      const unitPrice = ovUnit > 0 ? ovUnit : (defUnit > 0 ? defUnit : groupUnit);
      const materialFeePerStudent = (ov && ov.materialFeePerStudent !== undefined && ov.materialFeePerStudent !== '')
        ? Math.max(0, Number(ov.materialFeePerStudent) || 0)
        : (ov && ov.extraFeePerStudent !== undefined && ov.otherFeePerStudent === undefined ? Math.max(0, Number(ov.extraFeePerStudent) || 0) : defMat);
      const otherFeePerStudent = (ov && ov.otherFeePerStudent !== undefined && ov.otherFeePerStudent !== '')
        ? Math.max(0, Number(ov.otherFeePerStudent) || 0)
        : defOth;
      const otherFeeNote = (ov && ov.otherFeeNote !== undefined)
        ? String(ov.otherFeeNote || '').trim()
        : defOthNote;

      const extraFeePerStudent = disabled ? 0 : (materialFeePerStudent + otherFeePerStudent);
      const effPlanned = disabled ? 0 : plannedSessions;
      const tuitionPerStudent = disabled ? 0 : (plannedSessions * unitPrice);
      const expectedPerStudent = disabled ? 0 : (tuitionPerStudent + extraFeePerStudent);

      return {
        name: resolvedName,
        customName,
        disabled,
        billingOpen,
        plannedSessions: effPlanned,
        rawPlannedSessions: plannedSessions,
        unitPrice,
        tuitionPerStudent,
        materialFeePerStudent: disabled ? 0 : materialFeePerStudent,
        rawMaterialFeePerStudent: materialFeePerStudent,
        otherFeePerStudent: disabled ? 0 : otherFeePerStudent,
        rawOtherFeePerStudent: otherFeePerStudent,
        otherFeeNote,
        extraFeePerStudent,
        expectedPerStudent
      };
    },

    setGroupPeriodOverrides(groupCode, overridesByPeriodId) {
      if (!this.isAdmin()) return false;
      (this.data.periods || []).forEach((p) => {
        if (!p.groupOverrides || typeof p.groupOverrides !== 'object') p.groupOverrides = {};
        const item = overridesByPeriodId[p.id];
        if (item) {
          const disabled = !!item.disabled;
          const sess = Math.max(0, Number(item.plannedSessions) || 0);
          const unit = Math.max(0, Number(item.pricePerSession) || 0);
          const mat = Math.max(0, Number(item.materialFeePerStudent) || 0);
          const oth = Math.max(0, Number(item.otherFeePerStudent) || 0);
          const extra = mat + oth;
          const rawCustomName = item.customName !== undefined ? String(item.customName || '').trim() : (p.groupOverrides[groupCode] && p.groupOverrides[groupCode].customName) || '';
          const customName = rawCustomName && rawCustomName !== p.name ? rawCustomName : '';
          p.groupOverrides[groupCode] = {
            disabled,
            billingOpen: item.billingOpen !== false,
            customName,
            plannedSessions: sess,
            pricePerSession: unit,
            materialFeePerStudent: mat,
            otherFeePerStudent: oth,
            otherFeeNote: String(item.otherFeeNote || '').trim(),
            extraFeePerStudent: disabled ? 0 : extra,
            expectedPerStudent: disabled ? 0 : (unit > 0 ? (sess * unit + extra) : 0)
          };
        }
      });
      this.save();
      return true;
    },

    // Phân bổ các buổi dạy thực tế của 1 nhóm vào từng đợt (chỉ tính các đợt đang bật của nhóm)
    getGroupPeriodSessionBuckets(groupCode) {
      const periods = this.getGroupPeriods(groupCode);
      const allSess = (this.data.sessions || [])
        .filter((b) => b.groupCode === groupCode)
        .slice()
        .sort((a, b) => {
          const da = parseVNDate(a.dateStr);
          const db = parseVNDate(b.dateStr);
          if (da && db && da.getTime() !== db.getTime()) return da - db;
          return (a.sessionNumber || 0) - (b.sessionNumber || 0);
        });

      let cursor = 0;
      const buckets = periods.map((p, idx) => {
        const cfg = this.getGroupPeriodConfig(groupCode, p);
        const planned = cfg.plannedSessions;
        let slice = [];
        if (idx === periods.length - 1) {
          slice = allSess.slice(cursor);
          cursor = allSess.length;
        } else if (planned > 0) {
          slice = allSess.slice(cursor, cursor + planned);
          cursor += slice.length;
        }
        return {
          period: p,
          id: p.id,
          name: cfg.name,
          billingOpen: cfg.billingOpen,
          plannedSessions: planned,
          unitPrice: cfg.unitPrice,
          extraFeePerStudent: cfg.extraFeePerStudent,
          expectedPerStudent: cfg.expectedPerStudent,
          taughtSessions: slice.length,
          remainingSessions: Math.max(0, planned - slice.length),
          sessions: slice
        };
      });
      return buckets;
    },

    // Tính dự thu từng đợt cho RIÊNG 1 học sinh (tự trừ các buổi đã qua trước Ngày bắt đầu học & áp đơn giá riêng)
    getStudentPeriodBreakdown(student) {
      if (!student) return [];
      const buckets = this.getGroupPeriodSessionBuckets(student.groupCode);
      const startDt = parseVNDate(student.startDate);
      const feeMode = student.feeMode || 'group';

      const rows = buckets.map((bk, idx) => {
        const cfg = this.getGroupPeriodConfig(student.groupCode, bk.period);
        const pay = this.getStudentPayment(student, bk.id);
        const groupPlanned = cfg.plannedSessions;
        const unitPrice = feeMode === 'custom_rate' ? (Number(student.customRate) || 0) : cfg.unitPrice;

        if (feeMode === 'exempt' || pay.exempt || (student.status === 'dropped' && !student._settlementPreview && (Number(pay.amount) || 0) <= 0)) {
          return {
            id: bk.id,
            name: cfg.name,
            billingOpen: cfg.billingOpen,
            groupPlannedSessions: groupPlanned,
            plannedSessions: 0,
            missedBeforeStart: 0,
            missedWholePeriod: true,
            exempt: feeMode === 'exempt' || pay.exempt,
            unitPrice: 0,
            tuitionPerStudent: 0,
            materialFeePerStudent: 0,
            otherFeePerStudent: 0,
            otherFeeNote: cfg.otherFeeNote,
            extraFeePerStudent: 0,
            expectedPerStudent: 0,
            paidInPeriod: Number(pay.amount) || 0,
            remainingInPeriod: 0
          };
        }

        // Mức thu riêng theo từng đợt (nếu GV đặt riêng cho đợt này)
        const cpfMap = student.customPeriodFees && typeof student.customPeriodFees === 'object' ? student.customPeriodFees : null;
        if (cpfMap && cpfMap[bk.id] !== undefined && cpfMap[bk.id] !== '' && cpfMap[bk.id] !== null) {
          const customAmt = Math.max(0, Number(cpfMap[bk.id]) || 0);
          const paidInP = Number(pay.amount) || 0;
          return {
            id: bk.id,
            name: cfg.name,
            billingOpen: cfg.billingOpen,
            groupPlannedSessions: groupPlanned,
            plannedSessions: customAmt > 0 ? groupPlanned : 0,
            missedBeforeStart: 0,
            missedWholePeriod: false,
            exempt: customAmt === 0,
            customPeriodFee: true,
            unitPrice: 0,
            tuitionPerStudent: customAmt,
            materialFeePerStudent: 0,
            otherFeePerStudent: 0,
            otherFeeNote: '',
            extraFeePerStudent: 0,
            expectedPerStudent: customAmt,
            paidInPeriod: paidInP,
            remainingInPeriod: Math.max(0, customAmt - paidInP)
          };
        }

        if (feeMode === 'fixed') {
          const isFirstActive = idx === buckets.findIndex((b) => (this.getGroupPeriodConfig(student.groupCode, b.period).plannedSessions || 0) > 0);
          const fixedAmt = isFirstActive ? Math.max(0, Number(student.fixedFee) || 0) : 0;
          const paidInP = Number(pay.amount) || 0;
          return {
            id: bk.id,
            name: cfg.name,
            billingOpen: cfg.billingOpen,
            groupPlannedSessions: groupPlanned,
            plannedSessions: isFirstActive ? groupPlanned : 0,
            missedBeforeStart: 0,
            missedWholePeriod: !isFirstActive && fixedAmt === 0,
            exempt: false,
            unitPrice: 0,
            tuitionPerStudent: fixedAmt,
            materialFeePerStudent: 0,
            otherFeePerStudent: 0,
            otherFeeNote: '',
            extraFeePerStudent: 0,
            expectedPerStudent: fixedAmt,
            paidInPeriod: paidInP,
            remainingInPeriod: Math.max(0, fixedAmt - paidInP)
          };
        }

        let missedBeforeStart = 0;
        if (startDt && bk.sessions.length > 0) {
          bk.sessions.forEach((b) => {
            const bDt = parseVNDate(b.dateStr);
            if (bDt && bDt < startDt) missedBeforeStart++;
          });
        }

        // Kiểm tra xem HS có vào học SAU KHI toàn bộ đợt này đã kết thúc hay không
        let nextBucketStartedByStart = false;
        if (startDt && idx < buckets.length - 1) {
          for (let j = idx + 1; j < buckets.length; j++) {
            const firstNext = buckets[j].sessions[0];
            const firstNextDt = firstNext ? parseVNDate(firstNext.dateStr) : null;
            if (firstNextDt && firstNextDt <= startDt) {
              nextBucketStartedByStart = true;
              break;
            }
          }
        }

        let missedWholePeriod = false;
        let billablePlanned = groupPlanned;
        if (groupPlanned <= 0) {
          missedWholePeriod = true;
          billablePlanned = 0;
        } else if (startDt && bk.sessions.length > 0 && missedBeforeStart === bk.sessions.length && (bk.taughtSessions >= groupPlanned || nextBucketStartedByStart)) {
          missedWholePeriod = true;
          billablePlanned = 0;
        } else if (missedBeforeStart > 0) {
          billablePlanned = Math.max(0, groupPlanned - missedBeforeStart);
          if (billablePlanned === 0) missedWholePeriod = true;
        }

        const rawTuitionPerStudent = billablePlanned * unitPrice;
        const discPct = feeMode === 'exempt' ? 0 : Math.min(100, Math.max(0, Number(student.discountPercent) || 0));
        const tuitionPerStudent = discPct > 0 ? Math.max(0, rawTuitionPerStudent - Math.round((rawTuitionPerStudent * discPct) / 100)) : rawTuitionPerStudent;
        const materialFeePerStudent = missedWholePeriod ? 0 : cfg.materialFeePerStudent;
        const otherFeePerStudent = missedWholePeriod ? 0 : cfg.otherFeePerStudent;
        const extraFeePerStudent = materialFeePerStudent + otherFeePerStudent;
        const expectedPerStudent = tuitionPerStudent + extraFeePerStudent;

        const paidInPeriod = Number(pay.amount) || 0;
        const remainingInPeriod = Math.max(0, expectedPerStudent - paidInPeriod);

        return {
          id: bk.id,
          name: cfg.name,
          billingOpen: cfg.billingOpen,
          groupPlannedSessions: groupPlanned,
          plannedSessions: billablePlanned,
          missedBeforeStart,
          missedWholePeriod,
          exempt: false,
          unitPrice,
          tuitionPerStudent,
          materialFeePerStudent,
          otherFeePerStudent,
          otherFeeNote: cfg.otherFeeNote,
          extraFeePerStudent,
          expectedPerStudent,
          paidInPeriod,
          remainingInPeriod
        };
      });

      // Tự động kết chuyển số tiền nộp thừa của đợt trước sang bù cho đợt sau (VD: Đợt 1 nộp thừa 300k → tự trừ vào Đợt 2)
      let carryCredit = 0;
      rows.forEach((row) => {
        row.creditFromPrior = 0;
        if (row.exempt) return;
        if (row.billingOpen === false) {
          row.remainingInPeriod = 0;
          return;
        }
        const paid = Math.max(0, Number(row.paidInPeriod) || 0);
        const exp = Math.max(0, Number(row.expectedPerStudent) || 0);
        if (row.missedWholePeriod && exp === 0) {
          if (paid > 0) carryCredit += paid;
          return;
        }
        const rawDiff = exp - paid;
        if (rawDiff > 0 && carryCredit > 0) {
          const applied = Math.min(rawDiff, carryCredit);
          row.creditFromPrior = applied;
          row.remainingInPeriod = rawDiff - applied;
          carryCredit -= applied;
        } else if (rawDiff < 0) {
          carryCredit += (-rawDiff);
          row.remainingInPeriod = 0;
        }
      });
      return rows;
    },

    getStudentPeriodConfig(student, periodOrId) {
      const pid = typeof periodOrId === 'string' ? periodOrId : (periodOrId && periodOrId.id);
      const list = this.getStudentPeriodBreakdown(student);
      const found = list.find((x) => x.id === pid);
      if (found) return found;
      const period = typeof periodOrId === 'object' ? periodOrId : (this.data.periods || []).find((p) => p.id === pid);
      return period ? this.getGroupPeriodConfig(student.groupCode, period) : {
        name: '', groupPlannedSessions: 0, plannedSessions: 0, missedBeforeStart: 0, missedWholePeriod: true,
        unitPrice: 0, tuitionPerStudent: 0, materialFeePerStudent: 0, otherFeePerStudent: 0, otherFeeNote: '', extraFeePerStudent: 0, expectedPerStudent: 0
      };
    },

    // Thống kê chi tiết số buổi & ngày vắng của riêng 1 học sinh theo từng đợt
    getStudentPeriodSessionSummary(student) {
      const buckets = this.getGroupPeriodSessionBuckets(student.groupCode);
      const startDt = parseVNDate(student.startDate);
      const dropDt = student.status === 'dropped' ? parseVNDate(student.dropDate) : null;

      return buckets.map((bk) => {
        let inRange = 0;
        let attended = 0;
        const absentDates = [];
        const excusedDates = [];
        const makeupDates = [];

        bk.sessions.forEach((b) => {
          const bDt = parseVNDate(b.dateStr);
          if (bDt && startDt && bDt < startDt) return;
          if (bDt && dropDt && bDt > dropDt) return;
          if (bDt && this.isDateInPauseRanges(student, bDt)) return;
          inRange++;
          const stAtt = b.attendance && b.attendance[student.id];
          if (stAtt === 'absent') {
            absentDates.push(b.dateStr);
          } else if (stAtt === 'excused') {
            excusedDates.push(b.dateStr);
          } else {
            attended++;
            if (stAtt === 'makeup') makeupDates.push(b.dateStr);
          }
        });

        return {
          id: bk.id,
          name: bk.name,
          plannedSessions: bk.plannedSessions,
          taughtSessions: bk.taughtSessions,
          inRange,
          attended,
          absentDates,
          excusedDates,
          makeupDates
        };
      });
    },

    // Tính tiến độ buổi dạy (đã dạy / còn phải dạy) và tiền dự thu / thực thu cho từng đợt của 1 nhóm
    getGroupPeriodProgress(groupCode) {
      const periods = this.getGroupPeriods(groupCode);
      const totalSessionsTaught = (this.data.sessions || []).filter((b) => b.groupCode === groupCode).length;
      const groupStudents = (this.data.students || []).filter((s) => s.groupCode === groupCode);
      const activeCount = groupStudents.filter((s) => s.status === 'active').length;

      let remainingTaught = totalSessionsTaught;
      return periods.map((p) => {
        const cfg = this.getGroupPeriodConfig(groupCode, p);
        const planned = cfg.plannedSessions;
        const taught = planned > 0 ? Math.min(remainingTaught, planned) : 0;
        remainingTaught = Math.max(0, remainingTaught - taught);
        const left = Math.max(0, planned - taught);

        const actualCollected = this.canViewRevenue()
          ? groupStudents.reduce((sum, s) => sum + (Number(this.getStudentPayment(s, p.id).amount) || 0), 0)
          : null;

        const expectedGroupRev = this.canViewRevenue()
          ? groupStudents.reduce((sum, s) => {
              const paid = Number(this.getStudentPayment(s, p.id).amount) || 0;
              if (cfg.billingOpen === false) return sum + paid;
              if (s.status === 'active') {
                const sc = this.getStudentPeriodConfig(s, p);
                const netExp = Math.max(0, (sc.expectedPerStudent || 0) - (sc.creditFromPrior || 0));
                return sum + Math.max(netExp, paid);
              }
              return sum + paid;
            }, 0)
          : null;

        return {
          id: p.id,
          name: cfg.name,
          billingOpen: cfg.billingOpen,
          plannedSessions: planned,
          expectedPerStudent: cfg.expectedPerStudent,
          taughtSessions: taught,
          remainingSessions: left,
          actualCollected,
          expectedGroupRev
        };
      });
    },

    deletePaymentPeriod(periodId) {
      if (!this.isAdmin()) return false;
      if ((this.data.periods || []).length <= 1) return false;
      this.data.periods = this.data.periods.filter((x) => x.id !== periodId);
      this.data.students.forEach((s) => {
        if (s.payments && s.payments[periodId]) delete s.payments[periodId];
      });
      this.save();
      return true;
    },

    getStudentPayment(student, periodId) {
      const p = student.payments && student.payments[periodId];
      if (p) {
        const hasBreakdown = p.tuitionFee !== undefined || p.materialFee !== undefined || p.otherFee !== undefined;
        const tuitionFee = hasBreakdown ? (Number(p.tuitionFee) || 0) : (Number(p.amount) || 0);
        const materialFee = Number(p.materialFee) || 0;
        const otherFee = Number(p.otherFee) || 0;
        const total = p.exempt ? 0 : (hasBreakdown ? (tuitionFee + materialFee + otherFee) : (Number(p.amount) || 0));
        return {
          ...p,
          tuitionFee: p.exempt ? 0 : tuitionFee,
          materialFee: p.exempt ? 0 : materialFee,
          otherFee: p.exempt ? 0 : otherFee,
          otherFeeNote: p.otherFeeNote || '',
          amount: total
        };
      }
      if (periodId === 'p1') {
        const amt = Number(student.fee1Amount) || 0;
        return { amount: amt, tuitionFee: amt, materialFee: 0, otherFee: 0, otherFeeNote: '', method: student.fee1Method || '', exempt: !!student.fee1Exempt, paidDate: '', note: student.fee1Note || '' };
      }
      if (periodId === 'p2') {
        const amt = Number(student.fee2Amount) || 0;
        return { amount: amt, tuitionFee: amt, materialFee: 0, otherFee: 0, otherFeeNote: '', method: student.fee2Method || '', exempt: false, paidDate: '', note: student.fee2Note || '' };
      }
      return { amount: 0, tuitionFee: 0, materialFee: 0, otherFee: 0, otherFeeNote: '', method: '', exempt: false, paidDate: '', note: '' };
    },

    saveStudentPayment(studentId, periodId, payObj) {
      const st = this.data.students.find((s) => s.id === studentId);
      if (!st) return null;
      if (!st.payments) st.payments = {};
      const prevPay = deepClone(this.getStudentPayment(st, periodId));
      const prevAmt = Number(prevPay.amount) || 0;
      const exempt = !!payObj.exempt;
      const hasBreakdown = payObj.tuitionFee !== undefined || payObj.materialFee !== undefined || payObj.otherFee !== undefined;
      const tuitionFee = exempt ? 0 : (hasBreakdown ? (Number(payObj.tuitionFee) || 0) : (Number(payObj.amount) || 0));
      const materialFee = exempt ? 0 : (Number(payObj.materialFee) || 0);
      const otherFee = exempt ? 0 : (Number(payObj.otherFee) || 0);
      const totalAmount = exempt ? 0 : (tuitionFee + materialFee + otherFee);
      const clean = {
        amount: totalAmount,
        tuitionFee,
        materialFee,
        otherFee,
        otherFeeNote: String(payObj.otherFeeNote || '').trim(),
        method: payObj.method || '',
        exempt,
        paidDate: payObj.paidDate || '',
        note: payObj.note || ''
      };
      st.payments[periodId] = clean;
      if (!Array.isArray(this.data.paymentLogs)) this.data.paymentLogs = [];
      if (clean.amount <= 0) {
        // Khi xóa/đặt về 0 đ hoặc miễn HP đợt này -> gỡ luôn log thu tiền cũ của đợt đó để Sổ Thu–Chi & Thực thu tháng không bị cộng ảo
        if (prevAmt > 0) {
          this.data.paymentLogs = this.data.paymentLogs.filter((l) => !(l && l.type !== 'refund' && l.studentId === st.id && l.periodId === periodId));
          const periodObj = (this.data.periods || []).find((p) => p.id === periodId);
          this.logActivity('payment', `Xóa khoản thu (về 0 đ) — ${st.fullName}`, `${st.groupCode} · ${periodObj ? this.getGroupPeriodName(st.groupCode, periodObj) : periodId}`, false);
        }
      } else if (clean.amount !== prevAmt) {
        const periodObj = (this.data.periods || []).find((p) => p.id === periodId);
        const pLabel = periodObj ? this.getGroupPeriodName(st.groupCode, periodObj) : periodId;
        const existingPeriodLogs = this.data.paymentLogs.filter((l) => l && l.type !== 'refund' && l.studentId === st.id && l.periodId === periodId);
        const existingSum = existingPeriodLogs.reduce((a, l) => a + (Number(l.amount) || 0), 0);
        const isInstallmentTopUp = prevAmt > 0 && clean.amount > prevAmt && existingSum === prevAmt
          && clean.paidDate && prevPay.paidDate && clean.paidDate !== prevPay.paidDate;
        if (isInstallmentTopUp) {
          const delta = clean.amount - prevAmt;
          this.data.paymentLogs.unshift({
            id: 'LOG-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 5),
            timeIso: new Date().toISOString(),
            dateStr: clean.paidDate || formatVNDate(new Date()),
            collectorRole: this.user ? this.user.role : 'admin',
            collectorName: this.user ? this.user.name : 'Giáo viên',
            studentId: st.id,
            studentName: st.fullName,
            groupCode: st.groupCode,
            periodId,
            periodName: pLabel,
            amount: delta,
            method: clean.method || 'Tiền mặt',
            prevPayment: prevPay
          });
          this.logActivity('payment', `Thu thêm ${this.formatMoney(delta)} — ${st.fullName}`, `${st.groupCode} · ${pLabel} (tổng ${this.formatMoney(clean.amount)})`, false);
        } else {
          if (existingPeriodLogs.length > 0) {
            this.data.paymentLogs = this.data.paymentLogs.filter((l) => !(l && l.type !== 'refund' && l.studentId === st.id && l.periodId === periodId));
          }
          this.data.paymentLogs.unshift({
            id: 'LOG-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 5),
            timeIso: new Date().toISOString(),
            dateStr: clean.paidDate || formatVNDate(new Date()),
            collectorRole: this.user ? this.user.role : 'admin',
            collectorName: this.user ? this.user.name : 'Giáo viên',
            studentId: st.id,
            studentName: st.fullName,
            groupCode: st.groupCode,
            periodId,
            periodName: pLabel,
            amount: clean.amount,
            method: clean.method || 'Tiền mặt',
            prevPayment: prevPay
          });
          this.logActivity('payment', `Thu ${this.formatMoney(clean.amount)} — ${st.fullName}`, `${st.groupCode} · ${pLabel} (${clean.method || 'Tiền mặt'})`, false);
        }
      }
      if (periodId === 'p1') {
        st.fee1Amount = clean.amount;
        st.fee1Exempt = clean.exempt;
        st.fee1Method = clean.method;
        st.fee1Note = clean.note;
      } else if (periodId === 'p2') {
        st.fee2Amount = clean.amount;
        st.fee2Method = clean.method;
        st.fee2Note = clean.note;
      }
      this.save();
      return st;
    },

    undoPaymentLog(logId) {
      if (!this.isAdmin() || !logId) return false;
      const logs = this.data.paymentLogs || [];
      const idx = logs.findIndex((l) => l.id === logId);
      if (idx === -1) return false;
      const log = logs[idx];
      const st = (this.data.students || []).find((s) => s.id === log.studentId);
      if (st) {
        if (!st.payments) st.payments = {};
        let pid = log.periodId || '';
        if (!pid) {
          const matched = (this.data.periods || []).find(
            (p) => p.name === log.periodName || this.getGroupPeriodName(st.groupCode, p) === log.periodName
          );
          if (matched) pid = matched.id;
        }
        if (pid) {
          const restored = log.prevPayment
            ? deepClone(log.prevPayment)
            : { amount: 0, tuitionFee: 0, materialFee: 0, otherFee: 0, otherFeeNote: '', method: '', exempt: false, paidDate: '', note: '' };
          st.payments[pid] = restored;
          if (pid === 'p1') {
            st.fee1Amount = Number(restored.amount) || 0;
            st.fee1Exempt = !!restored.exempt;
            st.fee1Method = restored.method || '';
            st.fee1Note = restored.note || '';
          } else if (pid === 'p2') {
            st.fee2Amount = Number(restored.amount) || 0;
            st.fee2Method = restored.method || '';
            st.fee2Note = restored.note || '';
          }
        }
      }
      this.data.paymentLogs.splice(idx, 1);
      this.save();
      return true;
    },

    // Tính thu nhập thực dạy của 1 buổi học — khớp 100% công thức học phí từng HS:
    // ngày nhập học, ngày nghỉ học, vắng/có phép, đơn giá từng đợt, miễn HP (cả HS hoặc riêng đợt),
    // đơn giá riêng (customRate), trọn gói (fixedFee), ưu đãi giảm % & giảm tiền cố định (discountAmount).
    calcSessionEarnedIncome(session) {
      if (!this.canViewRevenue()) return null;
      if (!session) return { earned: 0, billableStudents: 0 };
      const grp = this.getGroup(session.groupCode);
      const groupPrice = grp ? (Number(grp.pricePerSession) || 0) : 50000;
      const deductAbsent = grp ? grp.deductAbsent !== false : true;
      const sDt = parseVNDate(session.dateStr);
      const attMap = session.attendance || {};

      // Xác định đợt chứa buổi học này để lấy đúng đơn giá đợt & kiểm tra miễn HP riêng đợt
      const buckets = this.getGroupPeriodSessionBuckets(session.groupCode);
      const bucket = buckets.find((bk) => (bk.sessions || []).some((b) => b.id === session.id)) || null;
      const periodRate = (bucket && bucket.unitPrice > 0) ? bucket.unitPrice : groupPrice;
      const groupSessions = (this.data.sessions || []).filter((b) => b.groupCode === session.groupCode);

      let earned = 0;
      let billableStudents = 0;

      (this.data.students || []).forEach((st) => {
        if (st.groupCode !== session.groupCode) return;
        const startDt = parseVNDate(st.startDate);
        const dropDt = st.status === 'dropped' ? parseVNDate(st.dropDate) : null;
        // 1. Chỉ tính HS đã nhập học và chưa nghỉ ở ngày dạy buổi đó
        if (sDt && startDt && sDt < startDt) return;
        if (sDt && dropDt && sDt > dropDt) return;
        if (sDt && this.isDateInPauseRanges(st, sDt)) return;

        // 2. Bỏ qua HS miễn học phí (cấu hình HS hoặc miễn riêng đợt chứa buổi này)
        //    và HS đã nghỉ học mà đợt chứa buổi học đó chưa nhập tiền -> coi như không thu, không tính doanh thu
        const feeMode = st.feeMode || 'group';
        if (feeMode === 'exempt') return;
        if (feeMode === 'fixed' && (Number(st.fixedFee) || 0) <= 0) return;
        if (bucket) {
          const bPay = this.getStudentPayment(st, bucket.id);
          if (bPay.exempt) return;
          if (st.status === 'dropped' && (Number(bPay.amount) || 0) <= 0) return;
        } else if (buckets.length > 0) {
          if (buckets.every((bk) => this.getStudentPayment(st, bk.id).exempt)) return;
          if (st.status === 'dropped' && buckets.every((bk) => (Number(this.getStudentPayment(st, bk.id).amount) || 0) <= 0)) return;
        } else if (st.status === 'dropped') {
          const anyPaid = (this.data.periods || []).some((p) => (Number(this.getStudentPayment(st, p.id).amount) || 0) > 0);
          if (!anyPaid) return;
        }

        // 3. Điểm danh buổi: Nghỉ có phép (excused) luôn không tính tiền; Vắng KP (absent) trừ nếu nhóm bật deductAbsent
        const att = attMap[st.id] || 'present';
        if (att === 'excused') return;
        if (deductAbsent && att === 'absent') return;

        // 4. Tính số buổi phải đóng của HS (chỉ tính khi cần phân bổ trọn gói hoặc giảm tiền cố định)
        const discPct = Math.min(100, Math.max(0, Number(st.discountPercent) || 0));
        const discAmt = Math.max(0, Number(st.discountAmount) || 0);
        let stBillableTotal = 0;
        if (feeMode === 'fixed' || discAmt > 0) {
          groupSessions.forEach((b) => {
            const bDt = parseVNDate(b.dateStr);
            if (bDt && startDt && bDt < startDt) return;
            if (bDt && dropDt && bDt > dropDt) return;
            const bAtt = (b.attendance && b.attendance[st.id]) || 'present';
            if (bAtt === 'excused') return;
            if (deductAbsent && bAtt === 'absent') return;
            stBillableTotal += 1;
          });
        }

        // 5. Đơn giá buổi theo đúng chế độ học phí của HS
        let rawUnit = periodRate;
        if (feeMode === 'custom_rate') {
          rawUnit = Math.max(0, Number(st.customRate) || 0);
        } else if (feeMode === 'fixed') {
          rawUnit = (Number(st.fixedFee) || 0) / Math.max(1, stBillableTotal);
        }

        // 6. Áp dụng ưu đãi giảm % và phân bổ giảm tiền cố định (discountAmount)
        const afterPct = discPct > 0 ? (rawUnit * (100 - discPct) / 100) : rawUnit;
        const perSessDiscAmt = discAmt > 0 ? (discAmt / Math.max(1, stBillableTotal)) : 0;
        const netUnit = Math.max(0, Math.round(afterPct - perSessDiscAmt));

        earned += netUnit;
        billableStudents += 1;
      });
      return { earned, billableStudents };
    },

    getMonthlyRevenueSeries(numMonths = 6) {
      if (!this.canViewRevenue()) return null;
      const now = new Date();
      const buckets = [];
      const map = new Map();
      for (let i = numMonths - 1; i >= 0; i--) {
        const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
        const item = {
          key,
          label: `T${dt.getMonth() + 1}/${String(dt.getFullYear()).slice(-2)}`,
          fullLabel: `Tháng ${dt.getMonth() + 1}/${dt.getFullYear()}`,
          total: 0,
          cash: 0,
          transfer: 0,
          count: 0,
          earnedTotal: 0,
          sessionsCount: 0
        };
        buckets.push(item);
        map.set(key, item);
      }
      (this.data.paymentLogs || []).forEach((l) => {
        let mk = '';
        const iso = l.timeIso || l.timestamp;
        if (iso) {
          const d = new Date(iso);
          if (!Number.isNaN(d.getTime())) mk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        }
        if (!mk) {
          const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(l.dateStr || ''));
          if (m) mk = `${m[3]}-${String(Number(m[2])).padStart(2, '0')}`;
        }
        const b = map.get(mk);
        if (!b) return;
        const amt = Number(l.amount) || 0;
        b.total += amt;
        b.count += 1;
        if (/tiền mặt|tm/i.test(l.method || '')) b.cash += amt;
        else b.transfer += amt;
      });
      (this.data.sessions || []).forEach((s) => {
        const dt = parseVNDate(s.dateStr);
        if (!dt) return;
        const mk = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
        const b = map.get(mk);
        if (!b) return;
        const res = this.calcSessionEarnedIncome(s);
        b.sessionsCount += 1;
        b.earnedTotal += res ? res.earned : 0;
      });
      return buckets;
    },

    getStudentPaidBreakdown(student) {
      return (this.data.periods || []).reduce((acc, p) => {
        const pay = this.getStudentPayment(student, p.id);
        acc.tuitionPaid += Number(pay.tuitionFee) || 0;
        acc.materialPaid += Number(pay.materialFee) || 0;
        acc.otherPaid += Number(pay.otherFee) || 0;
        acc.totalPaid += Number(pay.amount) || 0;
        return acc;
      }, { tuitionPaid: 0, materialPaid: 0, otherPaid: 0, totalPaid: 0 });
    },

    getStudentRefundAmount(student) {
      return Math.max(0, Number(student && student.refundAmount) || 0);
    },

    getStudentTotalPaid(student) {
      const gross = this.getStudentPaidBreakdown(student).totalPaid;
      return Math.max(0, gross - this.getStudentRefundAmount(student));
    },

    getStudentGrossPaid(student) {
      return this.getStudentPaidBreakdown(student).totalPaid;
    },

    saveBankAccounts(accounts) {
      if (!this.isAdmin()) return false;
      this.data.bankAccounts = accounts;
      this.save();
      return true;
    },

    getDefaultSlotForGroup(groupCode) {
      const grp = this.getGroup(groupCode);
      const fallback = (this.data.timeSlots && this.data.timeSlots[0]) || '17h30 - 19h30';
      if (!grp) return { slot: fallback, defaultSlots: [fallback], periodName: '' };
      const progress = this.getGroupPeriodProgress(groupCode);
      const activePeriod = progress.find((p) => p.plannedSessions > 0 && p.remainingSessions > 0) || progress[progress.length - 1];
      const periodSlot = activePeriod && grp.periodSlots && grp.periodSlots[activePeriod.id];
      const groupDefaults = (Array.isArray(grp.defaultSlots) && grp.defaultSlots.length)
        ? grp.defaultSlots
        : [grp.defaultSlot || fallback];
      const preferredSlots = periodSlot ? [periodSlot, ...groupDefaults.filter((s) => s !== periodSlot)] : groupDefaults;
      return {
        slot: preferredSlots[0] || fallback,
        defaultSlots: preferredSlots,
        periodName: activePeriod ? activePeriod.name : ''
      };
    },

    // ===== QUẢN LÝ KHUNG GIỜ DẠY =====
    addTimeSlot(label) {
      const clean = String(label || '').trim();
      if (!clean) return false;
      if (!Array.isArray(this.data.timeSlots)) this.data.timeSlots = deepClone(DEFAULT_TIME_SLOTS);
      if (this.data.timeSlots.includes(clean)) return false;
      this.data.timeSlots.push(clean);
      this.data.timeSlots = sortTimeSlotsList(this.data.timeSlots);
      this.save();
      return true;
    },

    deleteTimeSlot(label) {
      if (!Array.isArray(this.data.timeSlots) || this.data.timeSlots.length <= 1) return false;
      this.data.timeSlots = this.data.timeSlots.filter((x) => x !== label);
      this.save();
      return true;
    },

    renameTimeSlot(oldLabel, newLabel) {
      const clean = String(newLabel || '').trim();
      if (!clean || oldLabel === clean) return false;
      if (!Array.isArray(this.data.timeSlots)) return false;
      if (this.data.timeSlots.includes(clean)) return false;
      const idx = this.data.timeSlots.indexOf(oldLabel);
      if (idx === -1) return false;
      this.data.timeSlots[idx] = clean;
      this.data.timeSlots = sortTimeSlotsList(this.data.timeSlots);
      // Cập nhật đồng bộ cho các nhóm và buổi học đang dùng khung giờ cũ
      (this.data.groups || []).forEach((g) => {
        if (g.defaultSlot === oldLabel) g.defaultSlot = clean;
        if (Array.isArray(g.defaultSlots)) {
          g.defaultSlots = g.defaultSlots.map((sl) => (sl === oldLabel ? clean : sl));
        }
        if (g.periodSlots) {
          Object.keys(g.periodSlots).forEach((k) => {
            if (g.periodSlots[k] === oldLabel) g.periodSlots[k] = clean;
          });
        }
      });
      (this.data.sessions || []).forEach((b) => {
        if (b.timeSlot === oldLabel || b.shift === oldLabel) {
          b.timeSlot = clean;
          b.shift = clean;
          b.rawCode = `${clean} · ${b.dateStr}`;
        }
      });
      this.save();
      return true;
    },

    // ===== ĐỔI TÊN / CHUYỂN NĂM HỌC (LƯU TRỮ NHIỀU NĂM HỌC) =====
    getTermList() {
      const archived = Object.keys(this.data.termArchives || {});
      const cur = this.data.termName || '2026–2027';
      return [...new Set([...archived, cur])];
    },

    renameCurrentTerm(newName) {
      if (!this.isAdmin()) return false;
      const clean = String(newName || '').trim();
      if (!clean) return false;
      const cur = this.data.termName || '2026–2027';
      if (clean === cur) return true;
      if (this.data.termArchives && this.data.termArchives[clean]) return false;
      this.data.termName = clean;
      this.save();
      return true;
    },

    createNewTerm(newTermName, copyActiveStudents = true) {
      if (!this.isAdmin()) return false;
      const name = String(newTermName || '').trim();
      if (!name || name === this.data.termName) return false;
      const curName = this.data.termName || '2026–2027';
      // Lưu nguyên khóa hiện tại vào kho lưu trữ
      const snapshot = deepClone({
        groups: this.data.groups,
        students: this.data.students,
        sessions: this.data.sessions,
        cancelledSessions: this.data.cancelledSessions || [],
        scores: this.data.scores,
        schoolScores: this.data.schoolScores,
        periods: this.data.periods,
        paymentLogs: this.data.paymentLogs,
        expenses: this.data.expenses || [],
        trialStudents: this.data.trialStudents || []
      });
      this.data.termArchives[curName] = snapshot;

      const today = formatVNDate(new Date());
      this.data.termName = name;
      this.data.sessions = [];
      this.data.cancelledSessions = [];
      this.data.scores = [];
      this.data.schoolScores = [];
      this.data.paymentLogs = [];
      this.data.expenses = [];
      this.data.trialStudents = [];
      this.data.periods = [
        {
          id: 'p1', name: 'Đợt 1', plannedSessions: 24,
          pricePerSession: 0, materialFeePerStudent: 0, otherFeePerStudent: 0, otherFeeNote: '',
          extraFeePerStudent: 0, expectedPerStudent: 0, expectedRevenue: 0, groupOverrides: {}
        },
        {
          id: 'p2', name: 'Đợt 2', plannedSessions: 24,
          pricePerSession: 0, materialFeePerStudent: 0, otherFeePerStudent: 0, otherFeeNote: '',
          extraFeePerStudent: 0, expectedPerStudent: 0, expectedRevenue: 0, groupOverrides: {}
        }
      ];
      if (copyActiveStudents) {
        this.data.students = this.data.students
          .filter((s) => s.status === 'active')
          .map((s) => ({
            ...s,
            startDate: today,
            dropDate: '',
            lateSessions: 0,
            fee1Amount: 0, fee1Exempt: false, fee1Method: '', fee1Note: '',
            fee2Amount: 0, fee2Method: '', fee2Note: '',
            payments: {
              p1: { amount: 0, method: '', exempt: false, paidDate: '', note: '' },
              p2: { amount: 0, method: '', exempt: false, paidDate: '', note: '' }
            },
            customPeriodFees: {},
            discountPercent: 0,
            discountAmount: 0,
            discountReason: '',
            lastRemindedAt: ''
          }));
      } else {
        this.data.students = [];
      }
      this.save();
      return true;
    },

    switchTerm(targetTerm) {
      const curName = this.data.termName || '2026–2027';
      if (!targetTerm || targetTerm === curName) return false;
      if (!this.data.termArchives || !this.data.termArchives[targetTerm]) return false;

      // Lưu khóa hiện tại trước khi chuyển
      this.data.termArchives[curName] = deepClone({
        groups: this.data.groups,
        students: this.data.students,
        sessions: this.data.sessions,
        cancelledSessions: this.data.cancelledSessions || [],
        scores: this.data.scores,
        schoolScores: this.data.schoolScores,
        periods: this.data.periods,
        paymentLogs: this.data.paymentLogs,
        expenses: this.data.expenses || [],
        trialStudents: this.data.trialStudents || []
      });

      const target = deepClone(this.data.termArchives[targetTerm]);
      delete this.data.termArchives[targetTerm];
      this.data.termName = targetTerm;
      this.data.groups = target.groups || [];
      this.data.students = target.students || [];
      this.data.sessions = target.sessions || [];
      this.data.cancelledSessions = target.cancelledSessions || [];
      this.data.scores = target.scores || [];
      this.data.schoolScores = target.schoolScores || [];
      this.data.periods = target.periods || deepClone(DEFAULT_PERIODS);
      this.data.paymentLogs = target.paymentLogs || [];
      this.data.expenses = target.expenses || [];
      this.data.trialStudents = target.trialStudents || [];
      ensureSchema(this.data);
      this.save();
      return true;
    },

    // ===== SAO LƯU & KHÔI PHỤC JSON =====
    exportBackupJson() {
      const blob = new Blob([JSON.stringify(this.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const d = new Date();
      const tag = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
      a.href = url;
      const safeTerm = String(this.data.termName || '2026-2027').replace(/[^\w\-]+/g, '-');
      a.download = `SaoLuu_LopHocThem_${safeTerm}_${tag}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      try { localStorage.setItem('ql_last_backup_at_v1', new Date().toISOString()); } catch {}
      this.notify();
    },

    importBackupJson(rawText) {
      const parsed = JSON.parse(rawText);
      if (!parsed || !Array.isArray(parsed.students) || !Array.isArray(parsed.groups)) {
        throw new Error('File sao lưu không hợp lệ.');
      }
      this.data = ensureSchema(parsed);
      this.save();
      return true;
    },

    formatWeeklyScheduleLabel,

    inferGroupWeeklySchedule(groupCode, windowSize = 10) {
      const g = this.getGroup(groupCode);
      if (!g) return [];
      const gSess = (this.data.sessions || []).filter((b) => b.groupCode === groupCode);
      return inferWeeklyScheduleFromSessions(g, gSess, windowSize);
    },

    reInferAllWeeklySchedules(windowSize = 10) {
      if (!this.isAdmin()) return 0;
      let updated = 0;
      (this.data.groups || []).forEach((g) => {
        const gSess = (this.data.sessions || []).filter((b) => b.groupCode === g.code);
        const inferred = inferWeeklyScheduleFromSessions(g, gSess, windowSize);
        if (inferred.length > 0) {
          g.weeklySchedule = inferred;
          g.weeklyScheduleManual = false;
          g.scheduleLabel = formatWeeklyScheduleLabel(inferred);
          const uniqSlots = [...new Set(inferred.map((x) => x.slot).filter(Boolean))];
          if (uniqSlots.length > 0) {
            g.defaultSlots = uniqSlots;
            g.defaultSlot = uniqSlots[0];
          }
          updated++;
        }
      });
      this.data.weeklyScheduleInferredV1 = true;
      this.save();
      return updated;
    },

    updateAllWeeklySchedules(scheduleMap) {
      if (!this.isAdmin() || !scheduleMap) return 0;
      let updated = 0;
      (this.data.groups || []).forEach((g) => {
        if (!Object.prototype.hasOwnProperty.call(scheduleMap, g.code)) return;
        const arr = Array.isArray(scheduleMap[g.code]) ? scheduleMap[g.code] : [];
        g.weeklySchedule = arr.map((x) => ({ day: Number(x.day), slot: String(x.slot || '').trim() })).filter((x) => x.slot);
        g.weeklyScheduleManual = true;
        g.scheduleLabel = formatWeeklyScheduleLabel(g.weeklySchedule);
        const uniqSlots = [...new Set(g.weeklySchedule.map((x) => x.slot).filter(Boolean))];
        if (uniqSlots.length > 0) {
          g.defaultSlots = uniqSlots;
          g.defaultSlot = uniqSlots[0];
        }
        updated++;
      });
      this.data.weeklyScheduleInferredV1 = true;
      this.save();
      return updated;
    },

    getGroupSlotsForDow(groupCode, dow) {
      const g = this.getGroup(groupCode);
      if (!g) return [];
      if (Array.isArray(g.weeklySchedule) && g.weeklySchedule.length > 0) {
        return g.weeklySchedule
          .filter((ws) => Number(ws.day) === Number(dow))
          .map((ws) => ws.slot || g.defaultSlot || '17:00 - 19:00');
      }
      const dows = parseDowsFromScheduleLabel(g.scheduleLabel);
      if (dows.includes(Number(dow))) {
        const def = this.getDefaultSlotForGroup(g.code);
        return [def.slot || g.defaultSlot || '17:00 - 19:00'];
      }
      return [];
    },

    // ===== LỊCH DẠY THEO NGÀY (HÔM NAY = 0, NGÀY MAI = 1) =====
    getScheduledGroupsForOffset(offsetDays = 0) {
      const target = new Date();
      target.setDate(target.getDate() + (Number(offsetDays) || 0));
      const dow = target.getDay(); // 0=CN, 1=T2, 2=T3, 3=T4, 4=T5, 5=T6, 6=T7
      const vnDayNum = dow === 0 ? 8 : dow + 1; // 2..7, 8=CN
      const dayLabel = dow === 0 ? 'Chủ nhật' : `Thứ ${vnDayNum}`;
      const dateVN = formatVNDate(target);
      const normVN = (s) => {
        const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(s || '').trim());
        return m ? `${Number(m[1])}/${Number(m[2])}/${m[3]}` : String(s || '').trim();
      };
      const targetNorm = normVN(dateVN);

      const items = [];
      (this.data.groups || []).forEach((g) => {
        const slotsForDay = this.getGroupSlotsForDow(g.code, dow);
        if (slotsForDay.length === 0) return;
        const activeCount = (this.data.students || []).filter((s) => s.groupCode === g.code && s.status === 'active').length;
        slotsForDay.forEach((slotTxt) => {
          const daySess = (this.data.sessions || []).find((b) => b.groupCode === g.code && normVN(b.dateStr) === targetNorm) || null;
          const offRecord = (this.data.cancelledSessions || []).find((c) => c.groupCode === g.code && normVN(c.dateStr) === targetNorm) || null;
          items.push({
            group: g,
            activeCount,
            todaySession: daySess,
            offRecord,
            defaultSlot: slotTxt
          });
        });
      });

      return { dayLabel, todayVN: dateVN, dateVN, items };
    },

    getTodayScheduledGroups() {
      return this.getScheduledGroupsForOffset(0);
    },

    getGroupOverflowStatus(groupCode) {
      const allPeriods = this.data.periods || [];
      const enabledPeriods = this.getGroupPeriods(groupCode);
      const totalTaught = (this.data.sessions || []).filter((b) => b.groupCode === groupCode).length;
      const totalPlanned = enabledPeriods.reduce((sum, p) => sum + (this.getGroupPeriodConfig(groupCode, p).plannedSessions || 0), 0);
      const overflowSessions = totalPlanned > 0 ? Math.max(0, totalTaught - totalPlanned) : 0;
      const lastPeriod = enabledPeriods[enabledPeriods.length - 1] || null;
      const lastIdx = lastPeriod ? allPeriods.findIndex((p) => p.id === lastPeriod.id) : -1;
      let nextExistingPeriod = null;
      if (lastIdx !== -1) {
        for (let i = lastIdx + 1; i < allPeriods.length; i++) {
          if (!this.isGroupPeriodEnabled(groupCode, allPeriods[i])) {
            nextExistingPeriod = allPeriods[i];
            break;
          }
        }
      }
      const lastPeriodName = lastPeriod ? this.getGroupPeriodName(groupCode, lastPeriod) : '';
      const suggestedName = nextExistingPeriod
        ? nextExistingPeriod.name
        : `Đợt ${allPeriods.length + 1}`;
      return {
        hasOverflow: overflowSessions > 0,
        overflowSessions,
        totalTaught,
        totalPlanned,
        lastPeriod,
        lastPeriodName,
        nextExistingPeriod,
        suggestedName
      };
    },

    advanceGroupToNextPeriod(groupCode, opts = {}) {
      if (!this.isAdmin()) return null;
      const grp = this.getGroup(groupCode);
      if (!grp) return null;
      const sess = Math.max(1, Number(opts.plannedSessions) || 24);
      const unit = Math.max(0, Number(opts.pricePerSession) || Number(grp.pricePerSession) || 50000);
      const mat = Math.max(0, Number(opts.materialFeePerStudent) || 0);
      const oth = Math.max(0, Number(opts.otherFeePerStudent) || 0);
      const othNote = String(opts.otherFeeNote || '').trim();
      const extra = mat + oth;
      const name = String(opts.name || '').trim() || `Đợt ${(this.data.periods || []).length + 1}`;

      if (opts.enablePeriodId) {
        const target = (this.data.periods || []).find((p) => p.id === opts.enablePeriodId);
        if (target) {
          if (!target.groupOverrides || typeof target.groupOverrides !== 'object') target.groupOverrides = {};
          target.groupOverrides[groupCode] = {
            disabled: false,
            customName: name !== target.name ? name : '',
            plannedSessions: sess,
            pricePerSession: unit,
            materialFeePerStudent: mat,
            otherFeePerStudent: oth,
            otherFeeNote: othNote,
            extraFeePerStudent: extra,
            expectedPerStudent: unit > 0 ? (sess * unit + extra) : 0
          };
          this.save();
          return { period: target, created: false, displayName: name };
        }
      }

      const id = 'p_' + Date.now();
      const overrides = {};
      (this.data.groups || []).forEach((g) => {
        if (g.code === groupCode) {
          overrides[g.code] = {
            disabled: false,
            customName: '',
            plannedSessions: sess,
            pricePerSession: unit,
            materialFeePerStudent: mat,
            otherFeePerStudent: oth,
            otherFeeNote: othNote,
            extraFeePerStudent: extra,
            expectedPerStudent: unit > 0 ? (sess * unit + extra) : 0
          };
        } else {
          overrides[g.code] = { disabled: true };
        }
      });
      const newPeriod = {
        id,
        name,
        plannedSessions: sess,
        pricePerSession: unit,
        materialFeePerStudent: mat,
        otherFeePerStudent: oth,
        otherFeeNote: othNote,
        extraFeePerStudent: extra,
        expectedPerStudent: unit > 0 ? (sess * unit + extra) : 0,
        expectedRevenue: 0,
        customConfigured: true,
        groupOverrides: overrides
      };
      this.data.periods.push(newPeriod);
      this.save();
      return { period: newPeriod, created: true, displayName: name };
    },

    // ===== CẢNH BÁO THÔNG MINH =====
    getSmartAlerts() {
      const endingGroups = [];
      const overflowGroups = [];
      (this.data.groups || []).forEach((g) => {
        const ov = this.getGroupOverflowStatus(g.code);
        if (ov.hasOverflow) {
          overflowGroups.push({
            groupCode: g.code,
            groupName: g.name,
            lastPeriodName: ov.lastPeriodName,
            overflowSessions: ov.overflowSessions,
            totalTaught: ov.totalTaught,
            totalPlanned: ov.totalPlanned,
            suggestedName: ov.suggestedName,
            hasExistingNext: !!ov.nextExistingPeriod
          });
        }
        const prog = this.getGroupPeriodProgress(g.code);
        prog.forEach((pp) => {
          if (pp.plannedSessions > 0 && pp.remainingSessions > 0 && pp.remainingSessions <= 2) {
            endingGroups.push({ groupCode: g.code, groupName: g.name, periodName: pp.name, remaining: pp.remainingSessions, taught: pp.taughtSessions, planned: pp.plannedSessions });
          }
        });
      });

      const highAbsenceStudents = [];
      (this.data.students || []).filter((s) => s.status === 'active').forEach((s) => {
        const unmade = this.getStudentAbsences(s.id).filter((a) => a.type !== 'makeup');
        if (unmade.length >= 2) {
          highAbsenceStudents.push({ student: s, count: unmade.length });
        }
      });

      let backupReminder = { needed: false, days: null, never: false };
      const cloudSynced = !!(global.CloudSync && global.CloudSync.state && global.CloudSync.state.configured && global.CloudSync.state.status === 'synced');
      if (!cloudSynced) {
        try {
          const lastIso = localStorage.getItem('ql_last_backup_at_v1');
          if (!lastIso) {
            backupReminder = { needed: true, days: null, never: true };
          } else {
            const diffDays = Math.floor((Date.now() - new Date(lastIso).getTime()) / (1000 * 60 * 60 * 24));
            if (diffDays >= 5) backupReminder = { needed: true, days: diffDays, never: false };
          }
        } catch {}
      }

      return { endingGroups, overflowGroups, highAbsenceStudents, backupReminder };
    },

    // ===== CRUD HỌC SINH =====
    generateNextStudentCode() {
      const used = new Set();
      let maxNum = 0;
      const scan = (arr) => (arr || []).forEach((s) => {
        const c = String(s.studentCode || '').trim().toUpperCase();
        if (c) {
          used.add(c);
          const m = /^HS(\d+)$/.exec(c);
          if (m) maxNum = Math.max(maxNum, Number(m[1]));
        }
      });
      scan(this.data.students);
      Object.values(this.data.termArchives || {}).forEach((arch) => scan(arch.students));
      let code;
      do {
        maxNum++;
        code = 'HS' + String(maxNum).padStart(4, '0');
      } while (used.has(code));
      return code;
    },

    // ===== PHÁT HIỆN HỌC SINH CÓ KHẢ NĂNG TRÙNG (ĐANG HỌC HOẶC ĐÃ NGHỈ) =====
    findPossibleDuplicateStudents(input = {}) {
      const toneMap = [
        ['oà', 'òa'], ['oá', 'óa'], ['oả', 'ỏa'], ['oã', 'õa'], ['oạ', 'ọa'],
        ['oè', 'òe'], ['oé', 'óe'], ['oẻ', 'ỏe'], ['oẽ', 'õe'], ['oẹ', 'ọe'],
        ['uỳ', 'ùy'], ['uý', 'úy'], ['uỷ', 'ủy'], ['uỹ', 'ũy'], ['uỵ', 'ụy']
      ];
      const normVN = (s) => {
        let x = String(s || '').normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ');
        toneMap.forEach(([a, b]) => { x = x.split(a).join(b); });
        return x;
      };
      const stripVN = (s) => normVN(s)
        .replace(/đ/g, 'd')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      const normPhone = (p) => {
        let d = String(p || '').replace(/\D/g, '');
        if (d.length === 9 && /^[35789]/.test(d)) d = '0' + d;
        else if (d.length === 11 && d.startsWith('84')) d = '0' + d.slice(2);
        return d;
      };

      const inNameVN = normVN(input.fullName);
      const inNamePlain = stripVN(input.fullName);
      const inWords = inNamePlain ? inNamePlain.split(' ') : [];
      const inPhones = new Set(
        [input.phone1, input.phone2, input.fatherPhone, input.motherPhone, input.studentPhone, input.guardianPhone]
          .map(normPhone)
          .filter((p) => p.length >= 9)
      );
      const targetGrp = input.groupCode ? this.getGroup(input.groupCode) : null;
      const targetGrade = targetGrp ? Number(targetGrp.grade) : (input.grade ? Number(input.grade) : null);

      if (!inNamePlain && inPhones.size === 0) return [];

      const results = [];
      (this.data.students || []).forEach((st) => {
        if (input.excludeId && st.id === input.excludeId) return;
        const stNameVN = normVN(st.fullName);
        const stNamePlain = stripVN(st.fullName);
        const stWords = stNamePlain ? stNamePlain.split(' ') : [];
        const stPhones = [st.phone1, st.phone2, st.fatherPhone, st.motherPhone, st.studentPhone, st.guardianPhone]
          .map(normPhone)
          .filter((p) => p.length >= 9);

        const reasons = [];
        let level = 0; // 3 = phone match, 2 = exact name, 1 = similar name

        // 1. Trùng SĐT
        const hitPhones = stPhones.filter((p) => inPhones.has(p));
        if (hitPhones.length > 0) {
          level = Math.max(level, 3);
          reasons.push(`Trùng SĐT ${hitPhones[0]}`);
        }

        // 2. Trùng chính xác họ tên (có dấu hoặc không dấu)
        const sameGrade = Boolean(targetGrade && Number(st.grade) === targetGrade);
        const sameGroup = Boolean(input.groupCode && st.groupCode === input.groupCode);
        if (inNamePlain && inNamePlain.length >= 2) {
          if (stNameVN === inNameVN) {
            level = Math.max(level, 2);
            reasons.push('Trùng họ tên');
          } else if (stNamePlain === inNamePlain) {
            level = Math.max(level, 2);
            reasons.push('Trùng họ tên (khác dấu)');
          } else if (sameGrade || !targetGrade) {
            // 3. Gần trùng tên trong cùng khối: cùng họ + tên (khác đệm) hoặc tên rút gọn
            const sameFirstLast = inWords.length >= 2 && stWords.length >= 2
              && inWords[0] === stWords[0]
              && inWords[inWords.length - 1] === stWords[stWords.length - 1];
            const suffixMatch = (inWords.length >= 2 && stNamePlain.endsWith(' ' + inNamePlain))
              || (stWords.length >= 2 && inNamePlain.endsWith(' ' + stNamePlain));
            const singleWordLast = inWords.length === 1 && inNamePlain.length >= 3
              && stWords.length >= 2 && stWords[stWords.length - 1] === inNamePlain && sameGrade;
            if (sameFirstLast || suffixMatch || singleWordLast) {
              level = Math.max(level, 1);
              reasons.push('Gần trùng tên cùng khối');
            }
          }
        }

        if (level > 0) {
          results.push({
            student: st,
            level,
            reasons,
            sameGrade,
            sameGroup,
            isDropped: st.status === 'dropped'
          });
        }
      });

      results.sort((a, b) => {
        if (b.level !== a.level) return b.level - a.level;
        if (a.isDropped !== b.isDropped) return a.isDropped ? -1 : 1; // ưu tiên HS đã nghỉ lên đầu để gợi ý học lại
        if (a.sameGroup !== b.sameGroup) return a.sameGroup ? -1 : 1;
        if (a.sameGrade !== b.sameGrade) return a.sameGrade ? -1 : 1;
        return String(a.student.fullName || '').localeCompare(String(b.student.fullName || ''), 'vi');
      });

      return results.slice(0, 6);
    },

    addStudent(student) {
      const code = String(student.studentCode || '').trim() || this.generateNextStudentCode();
      const id = 'HS' + String(this.data.students.length + 1).padStart(4, '0') + '-' + Date.now().toString(36).slice(-3);
      const group = this.getGroup(student.groupCode);
      const newRec = {
        id,
        studentCode: code,
        fullName: student.fullName.trim(),
        grade: group ? group.grade : (Number(student.grade) || 10),
        groupCode: student.groupCode,
        schoolClass: student.schoolClass || '',
        school: student.school || '',
        phone1: this.normalizePhone(student.fatherPhone || student.phone1),
        phone2: this.normalizePhone(student.motherPhone || student.phone2),
        studentPhone: this.normalizePhone(student.studentPhone),
        fatherName: student.fatherName || '',
        fatherJob: student.fatherJob || '',
        fatherPhone: this.normalizePhone(student.fatherPhone || student.phone1),
        motherName: student.motherName || '',
        motherJob: student.motherJob || '',
        motherPhone: this.normalizePhone(student.motherPhone || student.phone2),
        guardianName: student.guardianName || '',
        guardianPhone: this.normalizePhone(student.guardianPhone),
        address: student.address || '',
        birthDate: student.birthDate || '',
        gender: student.gender || '',
        academicGoal: student.academicGoal || '',
        extraInfo: student.extraInfo || '',
        status: student.status || 'active',
        startDate: student.startDate || formatVNDate(new Date()),
        dropDate: '',
        feeMode: student.feeMode || 'group',
        customRate: Number(student.customRate) || 0,
        fixedFee: Number(student.fixedFee) || 0,
        customPeriodFees: (student.customPeriodFees && typeof student.customPeriodFees === 'object') ? { ...student.customPeriodFees } : {},
        joinedNote: student.joinedNote || '',
        transferNote: student.transferNote || '',
        lateSessions: Number(student.lateSessions) || 0,
        fee1Amount: 0, fee1Exempt: false, fee1Method: '', fee1Note: '',
        fee2Amount: 0, fee2Method: '', fee2Note: '',
        payments: {
          p1: { amount: 0, method: '', exempt: false, note: '' },
          p2: { amount: 0, method: '', exempt: false, note: '' }
        },
        note: student.note || ''
      };
      this.data.students.unshift(newRec);
      this.save();
      return newRec;
    },

    updateStudent(id, patch) {
      const idx = this.data.students.findIndex((s) => s.id === id);
      if (idx === -1) return null;
      const cur = this.data.students[idx];
      const next = { ...cur, ...patch };
      if (patch.groupCode && patch.groupCode !== cur.groupCode) {
        const grp = this.getGroup(patch.groupCode);
        if (grp) next.grade = grp.grade;
        if (!patch.transferNote) next.transferNote = `Chuyển từ ${cur.groupCode} → ${patch.groupCode}`;
      }
      if (patch.phone1 !== undefined) next.phone1 = this.normalizePhone(patch.phone1);
      if (patch.phone2 !== undefined) next.phone2 = this.normalizePhone(patch.phone2);
      if (patch.studentPhone !== undefined) next.studentPhone = this.normalizePhone(patch.studentPhone);
      if (patch.fatherPhone !== undefined) {
        next.fatherPhone = this.normalizePhone(patch.fatherPhone);
        next.phone1 = next.fatherPhone;
      }
      if (patch.motherPhone !== undefined) {
        next.motherPhone = this.normalizePhone(patch.motherPhone);
        next.phone2 = next.motherPhone;
      }
      if (patch.guardianPhone !== undefined) next.guardianPhone = this.normalizePhone(patch.guardianPhone);
      if (patch.customRate !== undefined) next.customRate = Number(patch.customRate) || 0;
      if (patch.fixedFee !== undefined) next.fixedFee = Number(patch.fixedFee) || 0;
      if (patch.customPeriodFees !== undefined) {
        const cleaned = {};
        if (patch.customPeriodFees && typeof patch.customPeriodFees === 'object') {
          Object.entries(patch.customPeriodFees).forEach(([pid, val]) => {
            if (val !== '' && val !== null && val !== undefined && !isNaN(Number(val))) {
              cleaned[pid] = Math.max(0, Number(val));
            }
          });
        }
        next.customPeriodFees = cleaned;
      }
      this.data.students[idx] = next;
      this.save();
      return next;
    },

    batchUpdateStudentFees(studentIds, patch) {
      if (!this.isAdmin() || !Array.isArray(studentIds) || studentIds.length === 0) return 0;
      const idSet = new Set(studentIds);
      let count = 0;
      this.data.students.forEach((s) => {
        if (!idSet.has(s.id)) return;
        s.feeMode = patch.feeMode || 'group';
        if (s.feeMode === 'custom_rate') {
          s.customRate = Math.max(0, Number(patch.customRate) || 0);
        } else if (s.feeMode === 'fixed') {
          s.fixedFee = Math.max(0, Number(patch.fixedFee) || 0);
        }
        if (patch.updateStartDate && patch.startDate) {
          s.startDate = String(patch.startDate).trim();
        }
        count++;
      });
      if (count > 0) this.save();
      return count;
    },

    deleteStudent(id) {
      if (!this.isAdmin()) return false;
      const target = (this.data.students || []).find((s) => s.id === id);
      this.data.students = this.data.students.filter((s) => s.id !== id);
      if (target) {
        const keyName = String(target.fullName || '').trim().toLowerCase();
        this.data.scores = (this.data.scores || []).filter(
          (sc) => !(sc.groupCode === target.groupCode && String(sc.studentName || '').trim().toLowerCase() === keyName)
        );
      }
      this.save();
      return true;
    },

    markDropped(id, reason, customDropDate, refundOpts = {}) {
      const st = this.data.students.find((s) => s.id === id);
      if (!st) return null;
      const dropDate = String(customDropDate || '').trim() || formatVNDate(new Date());
      const refundAmount = Math.max(0, Math.round(Number(refundOpts.refundAmount) || 0));
      const refundDate = refundAmount > 0 ? (String(refundOpts.refundDate || '').trim() || dropDate) : '';
      const refundMethod = refundAmount > 0 ? (String(refundOpts.refundMethod || '').trim() || 'Chuyển khoản') : '';
      const refundNote = refundAmount > 0 ? String(refundOpts.refundNote || '').trim() : '';

      const baseNote = reason ? `Nghỉ từ ${dropDate} (${reason})` : `Nghỉ từ ${dropDate}`;
      const fullNote = refundAmount > 0
        ? `${baseNote} · Hoàn lại ${this.formatMoney(refundAmount)} (${refundDate})`
        : baseNote;

      const updated = this.updateStudent(id, {
        status: 'dropped',
        dropDate,
        refundAmount: refundAmount > 0 ? refundAmount : (Number(st.refundAmount) || 0),
        refundDate: refundAmount > 0 ? refundDate : (st.refundDate || ''),
        refundMethod: refundAmount > 0 ? refundMethod : (st.refundMethod || ''),
        refundNote: refundAmount > 0 ? refundNote : (st.refundNote || ''),
        note: st.note ? `${st.note} · ${fullNote}` : fullNote
      });

      if (refundAmount > 0) {
        this._upsertRefundLog(updated || st, refundAmount, refundDate, refundMethod, refundNote || reason || 'Hoàn học phí nghỉ học');
      }
      return updated;
    },

    setStudentRefund(id, opts = {}) {
      const st = this.data.students.find((s) => s.id === id);
      if (!st) return null;
      const refundAmount = Math.max(0, Math.round(Number(opts.refundAmount) || 0));
      const refundDate = refundAmount > 0 ? (String(opts.refundDate || '').trim() || st.dropDate || formatVNDate(new Date())) : '';
      const refundMethod = refundAmount > 0 ? (String(opts.refundMethod || '').trim() || 'Chuyển khoản') : '';
      const refundNote = refundAmount > 0 ? String(opts.refundNote || '').trim() : '';

      const updated = this.updateStudent(id, {
        refundAmount,
        refundDate,
        refundMethod,
        refundNote
      });
      this._upsertRefundLog(updated || st, refundAmount, refundDate, refundMethod, refundNote || 'Hoàn học phí nghỉ học');
      return updated;
    },

    _upsertRefundLog(st, refundAmount, refundDate, refundMethod, noteText) {
      if (!Array.isArray(this.data.paymentLogs)) this.data.paymentLogs = [];
      // Xóa log hoàn tiền cũ của HS này (nếu đang cập nhật lại số tiền hoàn)
      this.data.paymentLogs = this.data.paymentLogs.filter((l) => !(l && l.type === 'refund' && l.studentId === st.id));
      if (refundAmount > 0) {
        this.data.paymentLogs.unshift({
          id: `REF-${st.studentCode || st.id}-${Date.now().toString(36)}`,
          type: 'refund',
          studentId: st.id,
          studentCode: st.studentCode || '',
          studentName: st.fullName || '',
          groupCode: st.groupCode || '',
          periodId: 'refund',
          periodName: 'Hoàn học phí nghỉ học',
          amount: -refundAmount,
          method: refundMethod || 'Chuyển khoản',
          dateStr: refundDate || formatVNDate(new Date()),
          paidDate: refundDate || formatVNDate(new Date()),
          note: noteText || 'Hoàn học phí nghỉ học',
          timeIso: new Date().toISOString()
        });
      }
      this.save();
    },

    restoreActive(id, opts = {}) {
      const st = this.data.students.find((s) => s.id === id);
      if (!st) return null;
      const rejoinDate = String(opts.rejoinDate || '').trim() || formatVNDate(new Date());
      const targetGroupCode = String(opts.targetGroupCode || '').trim() || st.groupCode;
      const grp = this.getGroup(targetGroupCode);

      const pauseRanges = Array.isArray(st.pauseRanges) ? [...st.pauseRanges] : [];
      if (st.dropDate) {
        pauseRanges.push({ from: st.dropDate, to: rejoinDate });
      }
      const rejoinHistory = Array.isArray(st.rejoinHistory) ? [...st.rejoinHistory] : [];
      rejoinHistory.push({
        dropDate: st.dropDate || '',
        rejoinDate,
        fromGroup: st.groupCode,
        toGroup: targetGroupCode
      });

      const groupMoved = targetGroupCode !== st.groupCode;
      const rejoinNote = groupMoved
        ? `Học lại từ ${rejoinDate} (${st.groupCode} → ${targetGroupCode})`
        : `Học lại từ ${rejoinDate}`;

      const patch = {
        status: 'active',
        dropDate: '',
        rejoinDate,
        pauseRanges,
        rejoinHistory,
        groupCode: targetGroupCode,
        grade: grp ? grp.grade : st.grade,
        note: st.note ? `${st.note} · ${rejoinNote}` : rejoinNote
      };
      if (groupMoved) {
        patch.transferNote = `Học lại: ${st.groupCode} → ${targetGroupCode} (${rejoinDate})`;
      }

      // Bổ sung nhẹ thông tin mới nếu hồ sơ cũ đang trống (không ghi đè thông tin cũ đã có)
      const extra = opts.patch || {};
      ['schoolClass', 'school', 'address', 'phone1', 'phone2', 'fatherName', 'fatherJob', 'fatherPhone', 'motherName', 'motherJob', 'motherPhone', 'studentPhone', 'guardianName', 'guardianPhone'].forEach((k) => {
        const val = String(extra[k] || '').trim();
        if (val && !String(st[k] || '').trim()) {
          patch[k] = val;
        }
      });

      return this.updateStudent(id, patch);
    },

    transferGroup(id, newGroupCode) {
      const st = this.data.students.find((s) => s.id === id);
      if (!st || st.groupCode === newGroupCode) return null;
      const grp = this.getGroup(newGroupCode);
      return this.updateStudent(id, {
        groupCode: newGroupCode,
        grade: grp ? grp.grade : st.grade,
        transferNote: `Chuyển từ ${st.groupCode} → ${newGroupCode}`
      });
    },

    // ===== NGHỈ CẢ NHÓM (KHÔNG TÍNH BUỔI / KHÔNG TÍNH TIỀN) =====
    getGroupSessionOff(groupCode, dateStr) {
      return (this.data.cancelledSessions || []).find((c) => c.groupCode === groupCode && c.dateStr === String(dateStr || '').trim()) || null;
    },

    markGroupSessionOff(groupCode, dateStr, timeSlot, reason = '') {
      if (!Array.isArray(this.data.cancelledSessions)) this.data.cancelledSessions = [];
      const cleanDate = String(dateStr || '').trim();
      const existing = this.data.cancelledSessions.find((c) => c.groupCode === groupCode && c.dateStr === cleanDate);
      if (existing) {
        existing.timeSlot = String(timeSlot || existing.timeSlot || '').trim();
        existing.reason = String(reason || '').trim();
        this.save();
        return existing;
      }
      const rec = {
        id: `OFF-${groupCode}-${Date.now().toString(36)}`,
        groupCode,
        dateStr: cleanDate,
        timeSlot: String(timeSlot || '').trim(),
        reason: String(reason || '').trim(),
        createdAt: new Date().toISOString()
      };
      this.data.cancelledSessions.unshift(rec);
      this.save();
      return rec;
    },

    unmarkGroupSessionOff(offId) {
      if (!Array.isArray(this.data.cancelledSessions)) return false;
      const before = this.data.cancelledSessions.length;
      this.data.cancelledSessions = this.data.cancelledSessions.filter((c) => c.id !== offId);
      if (this.data.cancelledSessions.length === before) return false;
      this.save();
      return true;
    },

    // ===== BUỔI HỌC, ĐIỂM DANH & CHUYÊN CẦN =====
    addSession(groupCode, timeSlot, dateStr, opts = {}) {
      const groupSessions = this.data.sessions.filter((s) => s.groupCode === groupCode);
      const nextNo = groupSessions.length + 1;
      const cleanDate = dateStr.trim();
      const slot = String(timeSlot || (this.data.timeSlots && this.data.timeSlots[0]) || '17h30 - 19h30').trim();
      const rawCode = `${slot} · ${cleanDate}`;
      const activeStudents = this.data.students.filter((s) => s.groupCode === groupCode && s.status === 'active');
      const attendance = {};
      activeStudents.forEach((st) => { attendance[st.id] = 'present'; });

      // Nếu ngày này trước đó đang báo nghỉ nhóm -> tự bỏ trạng thái nghỉ nhóm khi mở dạy lại
      if (Array.isArray(this.data.cancelledSessions)) {
        this.data.cancelledSessions = this.data.cancelledSessions.filter((c) => !(c.groupCode === groupCode && c.dateStr === cleanDate));
      }

      const newSession = {
        id: `${groupCode}-B${nextNo}-${Date.now().toString(36).slice(-3)}`,
        groupCode,
        sessionNumber: nextNo,
        shift: slot,
        timeSlot: slot,
        dateStr: cleanDate,
        rawCode,
        isMakeup: !!(opts && opts.isMakeup),
        makeupNote: String((opts && opts.makeupNote) || '').trim(),
        attendance,
        zaloNotified: {}
      };
      this.data.sessions.push(newSession);
      this.save();
      return newSession;
    },

    updateAttendance(sessionId, attendanceMap, zaloNotifiedMap, flagsMap) {
      const sess = this.data.sessions.find((s) => s.id === sessionId);
      if (!sess) return null;
      sess.attendance = { ...attendanceMap };
      if (zaloNotifiedMap) sess.zaloNotified = { ...zaloNotifiedMap };
      if (flagsMap) sess.flags = { ...flagsMap };
      const vals = Object.values(sess.attendance || {});
      const p = vals.filter((v) => v === 'present').length;
      const a = vals.filter((v) => v === 'absent').length;
      this.logActivity('attendance', `Điểm danh ${sess.groupCode} · Buổi ${sess.sessionNumber}`, `Có mặt ${p}/${vals.length}${a > 0 ? ` · Vắng ${a}` : ''} (${sess.dateStr})`, false);
      this.save();
      return sess;
    },

    markSessionGroupNotified(sessionId) {
      const sess = (this.data.sessions || []).find((s) => s.id === sessionId);
      if (!sess) return false;
      sess.groupNotified = true;
      sess.groupNotifiedAt = formatVNDate(new Date());
      this.save();
      return true;
    },

    // ===== SINH NHẬT SẮP TỚI TRONG N NGÀY =====
    getUpcomingBirthdays(daysAhead = 7) {
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const res = [];
      (this.data.students || []).forEach((s) => {
        if (s.status !== 'active') return;
        const raw = String(s.birthday || s.dob || '').trim();
        if (!raw) return;
        const m = /^(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?$/.exec(raw);
        if (!m) return;
        const d = Number(m[1]);
        const mo = Number(m[2]);
        if (d < 1 || d > 31 || mo < 1 || mo > 12) return;
        let nextBday = new Date(today.getFullYear(), mo - 1, d);
        if (nextBday < today) nextBday = new Date(today.getFullYear() + 1, mo - 1, d);
        const diffDays = Math.round((nextBday - today) / 86400000);
        if (diffDays >= 0 && diffDays <= daysAhead) {
          res.push({ student: s, diffDays, dateLabel: `${d}/${mo}` });
        }
      });
      res.sort((a, b) => a.diffDays - b.diffDays || a.student.fullName.localeCompare(b.student.fullName, 'vi'));
      return res;
    },

    // ===== DANH SÁCH HỌC SINH HỌC THỬ / CHỜ XẾP LỚP =====
    addTrialStudent(item) {
      const fullName = String(item.fullName || '').trim();
      if (!fullName) return null;
      if (!Array.isArray(this.data.trialStudents)) this.data.trialStudents = [];
      const rec = {
        id: 'TR-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 5),
        fullName,
        phone: String(item.phone || '').trim(),
        grade: Number(item.grade) || 10,
        targetGroup: String(item.targetGroup || '').trim(),
        trialDate: String(item.trialDate || formatVNDate(new Date())).trim(),
        note: String(item.note || '').trim(),
        createdAt: new Date().toISOString()
      };
      this.data.trialStudents.unshift(rec);
      this.save();
      return rec;
    },

    deleteTrialStudent(id) {
      if (!Array.isArray(this.data.trialStudents)) return false;
      const before = this.data.trialStudents.length;
      this.data.trialStudents = this.data.trialStudents.filter((t) => t.id !== id);
      if (this.data.trialStudents.length === before) return false;
      this.save();
      return true;
    },

    convertTrialToStudent(trialId, groupCode) {
      const tr = (this.data.trialStudents || []).find((t) => t.id === trialId);
      if (!tr || !groupCode) return null;
      const st = this.addStudent({
        fullName: tr.fullName,
        groupCode,
        studentPhone: tr.phone,
        phone1: tr.phone,
        startDate: tr.trialDate || formatVNDate(new Date()),
        note: tr.note || 'Chuyển từ học thử'
      });
      if (st) {
        this.data.trialStudents = this.data.trialStudents.filter((t) => t.id !== trialId);
        this.save();
      }
      return st;
    },

    // ===== SỔ CHI PHÍ & BÁO CÁO TỔNG KẾT THÁNG (CHỈ GIÁO VIÊN THẤY TIỀN) =====
    addExpense(item) {
      if (!this.isAdmin()) return null;
      const amount = Math.max(0, Number(item.amount) || 0);
      const title = String(item.title || '').trim();
      if (!title || amount <= 0) return null;
      if (!Array.isArray(this.data.expenses)) this.data.expenses = [];
      const rec = {
        id: 'EXP-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 5),
        dateStr: String(item.dateStr || formatVNDate(new Date())).trim(),
        category: String(item.category || 'Khác').trim(),
        title,
        amount,
        note: String(item.note || '').trim(),
        timeIso: new Date().toISOString()
      };
      this.data.expenses.unshift(rec);
      this.save();
      return rec;
    },

    deleteExpense(id) {
      if (!this.isAdmin() || !Array.isArray(this.data.expenses)) return false;
      const before = this.data.expenses.length;
      this.data.expenses = this.data.expenses.filter((e) => e.id !== id);
      if (this.data.expenses.length === before) return false;
      this.save();
      return true;
    },

    getMonthlyReport(monthKey) {
      const now = new Date();
      const mk = monthKey || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const matchMonth = (dateStr, isoStr) => {
        if (dateStr) {
          const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(dateStr));
          if (m) return `${m[3]}-${String(Number(m[2])).padStart(2, '0')}` === mk;
        }
        if (isoStr) {
          const d = new Date(isoStr);
          if (!Number.isNaN(d.getTime())) return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` === mk;
        }
        return false;
      };

      const monthSessions = (this.data.sessions || []).filter((s) => matchMonth(s.dateStr));
      let totalChecks = 0, totalPresent = 0;
      monthSessions.forEach((s) => {
        Object.values(s.attendance || {}).forEach((v) => {
          totalChecks++;
          if (v === 'present') totalPresent++;
        });
      });
      const attendanceRate = totalChecks > 0 ? Math.round((totalPresent / totalChecks) * 100) : 100;
      const newStudents = (this.data.students || []).filter((s) => matchMonth(s.startDate));
      const droppedStudents = (this.data.students || []).filter((s) => s.status === 'dropped' && matchMonth(s.dropDate));

      const canRev = this.canViewRevenue();
      let earnedTotal = null, earnedNetProfit = null, revenueTotal = null, revenueCash = null, revenueTransfer = null, expenseTotal = null, netProfit = null, paymentCount = 0;
      if (canRev) {
        earnedTotal = monthSessions.reduce((acc, s) => {
          const res = this.calcSessionEarnedIncome(s);
          return acc + (res ? res.earned : 0);
        }, 0);
        const logs = (this.data.paymentLogs || []).filter((l) => matchMonth(l.dateStr, l.timeIso || l.timestamp));
        paymentCount = logs.length;
        revenueTotal = logs.reduce((a, l) => a + (Number(l.amount) || 0), 0);
        revenueCash = logs.filter((l) => /tiền mặt|tm/i.test(l.method || '')).reduce((a, l) => a + (Number(l.amount) || 0), 0);
        revenueTransfer = revenueTotal - revenueCash;
        const exps = (this.data.expenses || []).filter((e) => matchMonth(e.dateStr, e.timeIso));
        expenseTotal = exps.reduce((a, e) => a + (Number(e.amount) || 0), 0);
        netProfit = revenueTotal - expenseTotal;
        earnedNetProfit = earnedTotal - expenseTotal;
      }
      return {
        monthKey: mk,
        sessionsCount: monthSessions.length,
        attendanceRate,
        newStudentsCount: newStudents.length,
        droppedStudentsCount: droppedStudents.length,
        paymentCount,
        earnedTotal,
        earnedNetProfit,
        revenueTotal,
        revenueCash,
        revenueTransfer,
        expenseTotal,
        netProfit
      };
    },

    updateSessionInfo(sessionId, timeSlot, dateStr, lessonTopic, materialLink, nextLessonNote) {
      const sess = this.data.sessions.find((s) => s.id === sessionId);
      if (!sess) return null;
      const slot = String(timeSlot || sess.timeSlot || sess.shift).trim();
      const dStr = String(dateStr || sess.dateStr).trim();
      sess.timeSlot = slot;
      sess.shift = slot;
      sess.dateStr = dStr;
      sess.rawCode = `${slot} · ${dStr}`;
      if (lessonTopic !== undefined) sess.lessonTopic = String(lessonTopic || '').trim();
      if (materialLink !== undefined) sess.materialLink = String(materialLink || '').trim();
      if (nextLessonNote !== undefined) sess.nextLessonNote = String(nextLessonNote || '').trim();
      this.save();
      return sess;
    },

    deleteSession(sessionId) {
      if (!this.isAdmin()) return false;
      this.data.sessions = this.data.sessions.filter((s) => s.id !== sessionId);
      this.save();
      return true;
    },

    getStudentAbsences(studentId) {
      const list = [];
      this.data.sessions.forEach((b) => {
        const st = b.attendance && b.attendance[studentId];
        if (st === 'absent' || st === 'excused' || st === 'makeup') {
          list.push({
            sessionId: b.id,
            groupCode: b.groupCode,
            sessionNumber: b.sessionNumber,
            shift: b.timeSlot || b.shift,
            dateStr: b.dateStr,
            rawCode: b.rawCode,
            type: st,
            makeupNote: (b.makeupNotes && b.makeupNotes[studentId]) || ''
          });
        }
      });
      return list;
    },

    markMakeup(sessionId, studentId, note) {
      const sess = this.data.sessions.find((b) => b.id === sessionId);
      if (!sess) return false;
      if (!sess.attendance) sess.attendance = {};
      if (!sess.makeupNotes) sess.makeupNotes = {};
      sess.attendance[studentId] = 'makeup';
      sess.makeupNotes[studentId] = String(note || 'Đã học bù').trim();
      this.save();
      return true;
    },

    getAllUnmadeAbsences() {
      const active = (this.data.students || []).filter((s) => s.status === 'active');
      const items = [];
      active.forEach((s) => {
        const unmade = this.getStudentAbsences(s.id).filter((a) => a.type !== 'makeup');
        if (unmade.length > 0) {
          const grp = this.getGroup(s.groupCode);
          items.push({
            student: s,
            group: grp,
            grade: grp ? grp.grade : (Number(s.grade) || 10),
            absences: unmade
          });
        }
      });
      return items.sort((a, b) => (b.grade - a.grade) || (b.absences.length - a.absences.length) || a.student.fullName.localeCompare(b.student.fullName, 'vi'));
    },

    logActivity(category, title, detail = '', shouldSave = true) {
      try {
        if (!Array.isArray(this.data.activityLogs)) this.data.activityLogs = [];
        const now = new Date();
        const pad2 = (n) => String(n).padStart(2, '0');
        const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
        const device = /iPhone|iPad|iPod/i.test(ua) ? 'iPhone' : /Android/i.test(ua) ? 'Android' : 'PC';
        this.data.activityLogs.unshift({
          id: 'ACT-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 4),
          category: category || 'other',
          title: String(title || '').trim(),
          detail: String(detail || '').trim(),
          timeStr: `${pad2(now.getHours())}:${pad2(now.getMinutes())}`,
          dateStr: formatVNDate(now),
          actor: (this.user && this.user.name) ? this.user.name : 'Giáo viên',
          device
        });
        if (this.data.activityLogs.length > 50) {
          this.data.activityLogs = this.data.activityLogs.slice(0, 50);
        }
        if (shouldSave) this.save();
      } catch {}
    },

    markStudentReminded(studentId) {
      return this.updateStudent(studentId, { lastRemindedAt: formatVNDate(new Date()) });
    },

    clearGroupRemindedToday(groupCode) {
      const todayVN = formatVNDate(new Date());
      let changed = 0;
      (this.data.students || []).forEach((s) => {
        if (s.groupCode === groupCode && s.lastRemindedAt === todayVN) {
          s.lastRemindedAt = '';
          changed++;
        }
      });
      if (changed > 0) this.save();
      return changed;
    },

    // ===== BẢNG ĐIỂM =====
    upsertScore(record) {
      if (record.id) {
        const idx = this.data.scores.findIndex((x) => x.id === record.id);
        if (idx !== -1) {
          this.data.scores[idx] = { ...this.data.scores[idx], ...record };
          this.save();
          return this.data.scores[idx];
        }
      }
      const newRec = {
        id: 'SC-' + Date.now().toString(36),
        grade: Number(record.grade) || 12,
        studentName: record.studentName.trim(),
        groupCode: record.groupCode,
        schoolClass: record.schoolClass || '',
        score1: record.score1 === '' || record.score1 === null ? null : Number(record.score1),
        score2: record.score2 === '' || record.score2 === null ? null : Number(record.score2),
        note: record.note || ''
      };
      this.data.scores.unshift(newRec);
      this.save();
      return newRec;
    },

    deleteScore(scoreId) {
      if (!scoreId) return false;
      const before = (this.data.scores || []).length;
      this.data.scores = (this.data.scores || []).filter((x) => x.id !== scoreId);
      if (this.data.scores.length === before) return false;
      this.save();
      return true;
    },

    batchUpsertScores(groupCode, entries = []) {
      const grp = this.getGroup(groupCode);
      const grade = grp ? Number(grp.grade) || 10 : (Number(String(groupCode).split('.')[0]) || 10);
      if (!Array.isArray(this.data.scores)) this.data.scores = [];
      let touched = 0;
      const nowTag = Date.now().toString(36);
      entries.forEach((e, idx) => {
        const name = String(e.studentName || '').trim();
        if (!name) return;
        const s1 = e.score1 === '' || e.score1 === null || e.score1 === undefined ? null : Number(e.score1);
        const s2 = e.score2 === '' || e.score2 === null || e.score2 === undefined ? null : Number(e.score2);
        const note = String(e.note || '').trim();
        const key = name.toLowerCase();
        const existing = this.data.scores.find(
          (x) => x.groupCode === groupCode && String(x.studentName || '').trim().toLowerCase() === key
        );
        if (existing) {
          existing.score1 = Number.isNaN(s1) ? null : s1;
          existing.score2 = Number.isNaN(s2) ? null : s2;
          existing.note = note;
          if (e.schoolClass) existing.schoolClass = e.schoolClass;
          touched++;
        } else if (s1 !== null || s2 !== null || note) {
          this.data.scores.push({
            id: `SC-${nowTag}-${idx}`,
            grade,
            studentName: name,
            groupCode,
            schoolClass: e.schoolClass || '',
            score1: Number.isNaN(s1) ? null : s1,
            score2: Number.isNaN(s2) ? null : s2,
            note
          });
          touched++;
        }
      });
      if (touched > 0) this.save();
      return touched;
    },

    // ===== HELPERS =====
    getStudentZaloContacts(student) {
      if (!student) return [];
      const list = [];
      const fPhone = student.fatherPhone || student.phone1;
      const mPhone = student.motherPhone || student.phone2;
      // Ưu tiên SĐT Học sinh lên đầu (phù hợp thói quen nhắn trực tiếp cho HS), vẫn giữ Bố/Mẹ ngay bên dưới
      if (student.studentPhone) list.push({ key: 'student', roleLabel: 'Học sinh', name: student.fullName, phone: student.studentPhone });
      if (fPhone) list.push({ key: 'father', roleLabel: 'Bố', name: student.fatherName || 'Bố', phone: fPhone });
      if (mPhone) list.push({ key: 'mother', roleLabel: 'Mẹ', name: student.motherName || 'Mẹ', phone: mPhone });
      if (student.guardianPhone) list.push({ key: 'guardian', roleLabel: 'Người bảo hộ', name: student.guardianName || 'Người bảo hộ', phone: student.guardianPhone });
      return list;
    },

    normalizePhone(raw) {
      if (!raw) return '';
      const d = String(raw).replace(/\D/g, '');
      if (d.length === 9) return '0' + d;
      return d;
    },

    formatMoney(amount) {
      return (Number(amount) || 0).toLocaleString('vi-VN') + ' đ';
    },

    calcExpectedFee(groupCode, lateSessions, periodId) {
      const grp = this.getGroup(groupCode);
      if (!grp) return 0;
      const period = (this.data.periods || []).find((p) => p.id === periodId);
      if (period) {
        const cfg = this.getGroupPeriodConfig(groupCode, period);
        if (periodId === 'p1') {
          const deduct = (Number(lateSessions) || 0) * (grp.pricePerSession || 50000);
          return Math.max(0, cfg.expectedPerStudent - deduct);
        }
        return cfg.expectedPerStudent;
      }
      if (periodId === 'p1') {
        const deduct = (Number(lateSessions) || 0) * (grp.pricePerSession || 50000);
        return Math.max(0, (grp.fee1Default || 0) - deduct);
      }
      return grp.fee2Default || grp.fee1Default || 0;
    },

    getStats() {
      const students = this.data.students;
      const active = students.filter((s) => s.status === 'active');
      const dropped = students.filter((s) => s.status === 'dropped');
      const periods = this.data.periods || DEFAULT_PERIODS;

      const revenueByPeriod = {};
      periods.forEach((p) => {
        revenueByPeriod[p.id] = this.canViewRevenue()
          ? students.reduce((sum, s) => sum + (Number(this.getStudentPayment(s, p.id).amount) || 0), 0)
          : null;
      });
      const totalRefunded = this.canViewRevenue()
        ? students.reduce((sum, s) => sum + this.getStudentRefundAmount(s), 0)
        : null;
      const grandTotal = this.canViewRevenue()
        ? Math.max(0, Object.values(revenueByPeriod).reduce((a, b) => a + (b || 0), 0) - (totalRefunded || 0))
        : null;

      const unpaidFee1Active = active.filter((s) => {
        if (s.groupCode === '10.3') return false;
        const p1 = this.getStudentPayment(s, 'p1');
        return !p1.exempt && !(p1.amount > 0);
      }).length;

      const unpaidFee2Active = active.filter((s) => !(this.getStudentPayment(s, 'p2').amount > 0)).length;

      let unpaidActiveCount = 0;
      let totalRemainingDebt = 0;
      const groupDebtMap = new Map();
      active.forEach((s) => {
        const sum = this.getStudentTuitionSummary(s);
        // Tính thiếu học phí theo các đợt đang bật (đợt chưa bật sẽ không bị tính thiếu)
        const rem = Math.max(0, Number(sum.remainingByPeriods) || 0);
        if (rem > 0) {
          unpaidActiveCount++;
          totalRemainingDebt += rem;
          const prev = groupDebtMap.get(s.groupCode) || { unpaidCount: 0, remainingDebt: 0 };
          prev.unpaidCount++;
          prev.remainingDebt += rem;
          groupDebtMap.set(s.groupCode, prev);
        }
      });

      const byGroup = (this.data.groups || []).map((g) => {
        const activeCount = active.filter((s) => s.groupCode === g.code).length;
        const totalSessions = (this.data.sessions || []).filter((b) => b.groupCode === g.code).length;
        const prog = this.getGroupPeriodProgress(g.code);
        const curPeriod = prog.find((pp) => pp.remainingSessions > 0) || prog[prog.length - 1] || null;
        const debt = groupDebtMap.get(g.code) || { unpaidCount: 0, remainingDebt: 0 };
        const pct = curPeriod && curPeriod.plannedSessions > 0
          ? Math.min(100, Math.round((curPeriod.taughtSessions / curPeriod.plannedSessions) * 100))
          : 0;
        return {
          group: g,
          activeCount,
          totalSessions,
          periodName: curPeriod ? curPeriod.name : '',
          periodBillingOpen: curPeriod ? (curPeriod.billingOpen !== false) : true,
          periodTaught: curPeriod ? curPeriod.taughtSessions : totalSessions,
          periodPlanned: curPeriod ? curPeriod.plannedSessions : 0,
          periodRemaining: curPeriod ? curPeriod.remainingSessions : 0,
          periodPct: pct,
          unpaidCount: debt.unpaidCount,
          remainingDebt: this.canViewRevenue() ? debt.remainingDebt : null
        };
      });

      const byGrade = [12, 11, 10].map((grade) => {
        const list = students.filter((s) => s.grade === grade);
        const activeList = list.filter((s) => s.status === 'active');
        const total = this.canViewRevenue()
          ? list.reduce((sum, s) => sum + this.getStudentTotalPaid(s), 0)
          : null;
        return { grade, totalStudents: list.length, active: activeList.length, dropped: list.length - activeList.length, total };
      });

      const nowDt = new Date();
      const curM = nowDt.getMonth();
      const curY = nowDt.getFullYear();
      const monthLabel = `${curM + 1}/${curY}`;
      let monthCollected = null;
      let monthEarned = null;
      let monthSessionsCount = 0;
      let totalExpectedRevenue = null;
      (this.data.sessions || []).forEach((s) => {
        const dt = parseVNDate(s.dateStr);
        if (dt && dt.getMonth() === curM && dt.getFullYear() === curY) {
          monthSessionsCount += 1;
        }
      });
      if (this.canViewRevenue()) {
        monthEarned = (this.data.sessions || []).reduce((acc, s) => {
          const dt = parseVNDate(s.dateStr);
          if (dt && dt.getMonth() === curM && dt.getFullYear() === curY) {
            const res = this.calcSessionEarnedIncome(s);
            return acc + (res ? res.earned : 0);
          }
          return acc;
        }, 0);
        const logs = this.data.paymentLogs || [];
        let fromLogs = 0;
        logs.forEach((lg) => {
          const dt = lg.dateStr ? parseVNDate(lg.dateStr) : (lg.paidDate ? parseVNDate(lg.paidDate) : (lg.timeIso ? new Date(lg.timeIso) : (lg.createdAt ? new Date(lg.createdAt) : null)));
          if (dt && dt.getMonth() === curM && dt.getFullYear() === curY) {
            fromLogs += (Number(lg.amount) || 0);
          }
        });
        if (fromLogs > 0) {
          monthCollected = fromLogs;
        } else {
          let fromPay = 0;
          students.forEach((s) => {
            periods.forEach((p) => {
              const pay = this.getStudentPayment(s, p.id);
              const dt = pay && pay.paidDate ? parseVNDate(pay.paidDate) : null;
              if (dt && dt.getMonth() === curM && dt.getFullYear() === curY) {
                fromPay += Math.max(0, Number(pay.amount) || 0);
              }
            });
          });
          monthCollected = fromPay;
        }

        totalExpectedRevenue = periods.reduce((tot, p) => {
          const autoExp = (this.data.groups || []).reduce((sum, g) => {
            const pp = this.getGroupPeriodProgress(g.code).find((x) => x.id === p.id);
            return sum + (pp ? (pp.expectedGroupRev || 0) : 0);
          }, 0);
          return tot + autoExp;
        }, 0);
      }

      const unmadeAbsenceStudentsCount = this.getAllUnmadeAbsences().length;

      return {
        totalStudents: students.length,
        activeStudents: active.length,
        droppedStudents: dropped.length,
        totalSessions: this.data.sessions.length,
        unpaidFee1Active,
        unpaidFee2Active,
        unpaidActiveCount,
        totalRemainingDebt: this.canViewRevenue() ? totalRemainingDebt : null,
        revenueByPeriod,
        grandTotal,
        monthCollected,
        monthEarned,
        monthSessionsCount,
        monthLabel,
        totalExpectedRevenue,
        unmadeAbsenceStudentsCount,
        byGroup,
        byGrade
      };
    }
  };

  global.Store = Store;
})(window);

