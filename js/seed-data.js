// Dữ liệu nạp sẵn từ bảng tính HÈ 26 và Điểm
(function (global) {
  function normPhone(raw) {
    if (!raw) return '';
    const digits = String(raw).replace(/\D/g, '');
    if (!digits) return '';
    if (digits.length === 9) return '0' + digits;
    return digits;
  }

  function parseSessions(groupCode, codes) {
    return codes.map((raw, idx) => {
      const m = /^([A-Za-zĐđ])(\d{1,2}\/\d{1,2}\/\d{4})$/.exec(raw.trim());
      const shift = m ? m[1].toUpperCase() : 'C';
      const dateStr = m ? m[2] : raw;
      return {
        id: `${groupCode}-B${idx + 1}`,
        groupCode,
        sessionNumber: idx + 1,
        shift,
        dateStr,
        rawCode: raw,
        attendance: {} // { [studentId]: 'present' | 'absent' | 'excused' }
      };
    });
  }

  const GROUPS = [
    { code: '12.1', grade: 12, name: 'Nhóm 12.1', scheduleLabel: 'Thứ 2, 5', fee1Default: 1200000, fee2Default: 2000000, perSessionDeduction: 50000, color: '#2563eb' },
    { code: '12.2', grade: 12, name: 'Nhóm 12.2', scheduleLabel: 'Thứ 3, 6', fee1Default: 1200000, fee2Default: 2000000, perSessionDeduction: 50000, color: '#4f46e5' },
    { code: '12.3', grade: 12, name: 'Nhóm 12.3', scheduleLabel: 'Thứ 4, 7', fee1Default: 1200000, fee2Default: 2000000, perSessionDeduction: 50000, color: '#7c3aed' },
    { code: '11.0', grade: 11, name: 'Toán 11 (11.0)', scheduleLabel: 'Thứ 7, CN', fee1Default: 1050000, fee2Default: 1600000, perSessionDeduction: 50000, color: '#0891b2' },
    { code: '10.1', grade: 10, name: 'Nhóm 10.1', scheduleLabel: 'Thứ 2, 6', fee1Default: 1050000, fee2Default: 1600000, perSessionDeduction: 50000, color: '#059669' },
    { code: '10.2', grade: 10, name: 'Nhóm 10.2', scheduleLabel: 'Thứ 4, CN', fee1Default: 1050000, fee2Default: 1600000, perSessionDeduction: 50000, color: '#d97706' },
    { code: '10.3', grade: 10, name: 'Nhóm 10.3', scheduleLabel: 'Thứ 7, CN', fee1Default: 0, fee2Default: 1350000, perSessionDeduction: 50000, color: '#db2777' }
  ];

  // Lịch dạy từ sheet HÈ 26 (cột B, C, D, F, G, H, I)
  const RAW_SCHEDULES = {
    '12.1': [
      'S15/6/2026','C19/6/2026','S21/6/2026','S22/6/2026','S25/6/2026','C26/6/2026','S29/6/2026','S02/7/2026','S06/7/2026','S09/7/2026',
      'T10/7/2026','S13/7/2026','S16/7/2026','T17/7/2026','S20/7/2026','S23/7/2026','T24/7/2026','S27/7/2026','S30/7/2026','T31/7/2026',
      'S06/8/2026','T07/8/2026','S10/8/2026','S13/8/2026','S16/8/2026','S17/8/2026','Đ20/8/2026','T21/8/2026','T24/8/2026','T27/8/2026',
      'T03/9/2026','Đ07/9/2026','T10/9/2026','T17/9/2026','Đ21/9/2026','T24/9/2026','Đ28/9/2026','T01/10/2026','Đ05/10/2026','T08/10/2026',
      'Đ12/10/2026','T15/10/2026','Đ19/10/2026','T23/10/2026','T29/10/2026','Đ02/11/2026','Đ09/11/2026','T12/11/2026','Đ16/11/2026','Đ23/11/2026',
      'T26/11/2026','Đ30/11/2026','T03/12/2026','Đ07/12/2026','T10/12/2026','Đ14/12/2026'
    ],
    '12.2': [
      'C16/6/2026','S19/6/2026','C21/6/2026','S23/6/2026','C24/6/2026','S26/6/2026','C01/7/2026','T02/7/2026','C03/7/2026','S07/7/2026',
      'T09/7/2026','S10/7/2026','S14/7/2026','T16/7/2026','S17/7/2026','S21/7/2026','T23/7/2026','T26/7/2026','S28/7/2026','T30/7/2026',
      'S31/7/2026','S04/8/2026','T06/8/2026','S07/8/2026','S11/8/2026','T13/8/2026','T20/8/2026','Đ21/8/2026','Đ25/8/2026','T07/9/2026',
      'Đ11/9/2026','T15/9/2026','Đ18/9/2026','T22/9/2026','Đ25/9/2026','Đ02/10/2026','T06/10/2026','Đ09/10/2026','T13/10/2026','Đ16/10/2026',
      'T20/10/2026','Đ23/10/2026','T27/10/2026','Đ30/10/2026','T03/11/2026','Đ06/11/2026','T10/11/2026','Đ13/11/2026','T17/11/2026','T24/11/2026',
      'Đ27/11/2026','T01/12/2026','T08/12/2026','Đ11/12/2026','T15/12/2026'
    ],
    '12.3': [
      'C17/6/2026','C20/6/2026','C22/6/2026','C23/6/2026','S27/6/2026','T30/6/2026','S01/7/2026','C02/7/2026','S04/7/2026','S08/7/2026',
      'C09/7/2026','C11/7/2026','T13/7/2026','S15/7/2026','S18/7/2026','T20/7/2026','S22/7/2026','S25/7/2026','T27/7/2026','S29/7/2026',
      'S01/8/2026','T03/8/2026','S05/8/2026','S08/8/2026','T10/8/2026','S12/8/2026','Đ26/8/2026','T29/8/2026','T12/9/2026','Đ16/9/2026',
      'T19/9/2026','Đ23/9/2026','T26/9/2026','T03/10/2026','Đ07/10/2026','T10/10/2026','Đ11/10/2026','Đ14/10/2026','T17/10/2026','Đ21/10/2026',
      'T24/10/2026','Đ28/10/2026','T31/10/2026','T07/11/2026','T11/11/2026','T14/11/2026','Đ18/11/2026','T21/11/2026','Đ25/11/2026','T28/11/2026',
      'Đ02/12/2026','T05/12/2026','Đ09/12/2026','T12/12/2026','Đ16/12/2026'
    ],
    '10.1': [
      'T27/6/2026','T29/6/2026','T03/7/2026','C08/7/2026','T11/7/2026','S12/7/2026','C16/7/2026','T18/7/2026','C22/7/2026','C23/7/2026',
      'T25/7/2026','C29/7/2026','C30/7/2026','C05/8/2026','T06/8/2026','T08/8/2026','C12/8/2026','C13/8/2026','T15/8/2026','C19/8/2026',
      'C20/8/2026','C26/8/2026','T07/9/2026','T11/9/2026','T14/9/2026','T18/9/2026','T21/9/2026','T25/9/2026','T28/9/2026','T02/10/2026',
      'T05/10/2026','T09/10/2026','T12/10/2026','T16/10/2026','T19/10/2026','T23/10/2026','T30/10/2026','T02/11/2026','T06/11/2026','T09/11/2026',
      'T13/11/2026','T16/11/2026','T23/11/2026','T27/11/2026','T30/11/2026','T04/12/2026','T07/12/2026','T11/12/2026','T14/12/2026'
    ],
    '10.2': [
      'T27/6/2026','T01/7/2026','T07/7/2026','T08/7/2026','T12/7/2026','T14/7/2026','C19/7/2026','T21/7/2026','T22/7/2026','C26/7/2026',
      'T28/7/2026','T29/7/2026','T04/8/2026','T05/8/2026','T11/8/2026','T12/8/2026','C16/8/2026','T18/8/2026','T25/8/2026','T26/8/2026',
      'T06/9/2026','T09/9/2026','T13/9/2026','T17/9/2026','T23/9/2026','T27/9/2026','T04/10/2026','T07/10/2026','T11/10/2026','T14/10/2026',
      'T18/10/2026','T21/10/2026','T25/10/2026','T28/10/2026','T01/11/2026','T04/11/2026','T08/11/2026','T18/11/2026','T22/11/2026','T25/11/2026',
      'T29/11/2026','T02/12/2026','T06/12/2026','T09/12/2026','C13/12/2026','T16/12/2026'
    ],
    '10.3': [
      'S19/9/2026','S20/9/2026','S26/9/2026','S27/9/2026','S04/10/2026','S10/10/2026','S11/10/2026','S17/10/2026','S18/10/2026','S25/10/2026',
      'S31/10/2026','S01/11/2026','S07/11/2026','S08/11/2026','S14/11/2026','S21/11/2026','S22/11/2026','S28/11/2026','S29/11/2026','S05/12/2026',
      'S06/12/2026','S12/12/2026','S13/12/2026'
    ],
    '11.0': [
      'C30/6/2026','C06/7/2026','C10/7/2026','C12/7/2026','C13/7/2026','C14/7/2026','C17/7/2026','C20/7/2026','C21/7/2026','C28/7/2026',
      'C31/7/2026','C03/8/2026','C04/8/2026','C07/8/2026','C10/8/2026','C11/8/2026','C17/8/2026','C24/8/2026','C06/9/2026','S12/9/2026',
      'C13/9/2026','S19/9/2026','C27/9/2026','C04/10/2026','S10/10/2026','C11/10/2026','S17/10/2026','C18/10/2026','S31/10/2026','C01/11/2026',
      'S07/11/2026','C08/11/2026','S14/11/2026','S21/11/2026','S28/11/2026','C29/11/2026','S05/12/2026','C06/12/2026','S12/12/2026','C13/12/2026'
    ]
  };

  let _sid = 1;
  function mkStudent(o) {
    const id = 'HS' + String(_sid++).padStart(4, '0');
    const grade = o.grade || Number(String(o.groupCode || '12').split('.')[0]) || 12;
    const status = o.status || ((o.note && /nghỉ/i.test(o.note)) || (o.codeNote && /nghỉ/i.test(o.codeNote)) ? 'dropped' : 'active');
    let lateSessions = o.lateSessions || 0;
    const combinedNote = [o.codeNote, o.note, o.fee1Note].filter(Boolean).join(' | ');
    const lateMatch = /sau\s+(\d+)\s+buổi/i.exec(combinedNote);
    if (!lateSessions && lateMatch) lateSessions = Number(lateMatch[1]);

    return {
      id,
      studentCode: o.studentCode || '',
      fullName: o.fullName,
      grade,
      groupCode: o.groupCode || (grade + '.1'),
      schoolClass: o.schoolClass || '',
      school: o.school || (grade === 12 ? 'THPT Sáng Sơn' : ''),
      phone1: normPhone(o.phone1),
      phone2: normPhone(o.phone2),
      address: o.address || '',
      status, // 'active' | 'dropped'
      joinedNote: o.joinedNote || '',
      transferNote: o.transferNote || '',
      lateSessions,
      fee1Amount: o.fee1Amount || 0,
      fee1Exempt: !!o.fee1Exempt,
      fee1Method: o.fee1Method || (o.fee1Amount > 0 ? 'Chuyển khoản' : ''),
      fee1Note: o.fee1Note || '',
      fee2Amount: o.fee2Amount || 0,
      fee2Method: o.fee2Method || '',
      fee2Note: o.fee2Note || '',
      note: o.note || ''
    };
  }

  const STUDENTS = [
    // ===== KHỐI 12 - NHÓM 12.1 =====
    mkStudent({ fullName: 'Hà Thị Minh Châu', groupCode: '12.1', school: 'THPT Sáng Sơn', phone1: '912615444', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Nguyễn Phương Linh', groupCode: '12.1', school: 'THPT Sáng Sơn', phone1: '987995755', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Lê Xuân Lộc', groupCode: '12.1', school: 'THPT Sáng Sơn', phone1: '983148056', fee1Amount: 1200000, fee2Amount: 2000000, fee2Method: 'Tiền mặt' }),
    mkStudent({ fullName: 'Nguyễn Văn Mạnh', groupCode: '12.1', school: 'THPT Sáng Sơn', phone1: '972739124', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Nguyễn Hồng Minh', groupCode: '12.1', school: 'THPT Sáng Sơn', phone1: '983664049', fee1Amount: 0, fee1Exempt: true, fee1Method: 'Miễn học phí', fee1Note: 'Miễn học phí' }),
    mkStudent({ fullName: 'Đỗ Huy Nam', groupCode: '12.1', school: 'THPT Sáng Sơn', phone1: '974527112', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Hà Quỳnh Nga', groupCode: '12.1', school: 'THPT Sáng Sơn', phone1: '984875702', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Nguyễn Duy Ngọc', groupCode: '12.1', school: 'THPT Sáng Sơn', phone1: '347309968', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Trần Song Phi', groupCode: '12.1', school: 'THPT Sáng Sơn', phone1: '326678202', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Nguyễn Đình Bảo Phúc', groupCode: '12.1', school: 'THPT Sáng Sơn', phone1: '836461323', fee1Amount: 1200000, fee1Method: 'Tiền mặt' }),
    mkStudent({ fullName: 'Nguyễn Hữu Tâm', groupCode: '12.1', school: 'THPT Sáng Sơn', phone1: '335590810', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Vũ Ngọc Thuỷ Tiên', groupCode: '12.1', school: 'Khác', phone1: '357983958', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Nguyễn Duy Trường', groupCode: '12.1', school: 'THPT Sáng Sơn', phone1: '986298921', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Nguyễn Quốc Việt', groupCode: '12.1', school: 'THPT Sáng Sơn', phone1: '984777646', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Khổng Thảo Vy', groupCode: '12.1', school: 'THPT Sáng Sơn', phone1: '944994284', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Dương Thanh Hà', groupCode: '12.1', school: '', transferNote: 'Chuyển từ 12.1', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Hà Vĩnh Nguyên', groupCode: '12.1', school: '', joinedNote: 'Học sau 8 buổi', lateSessions: 8, fee1Amount: 800000 }),
    mkStudent({ fullName: 'Nguyễn Hải Anh', groupCode: '12.1', school: '', joinedNote: 'Học từ 01/9' }),
    mkStudent({ fullName: 'Khổng Long Hoàng', groupCode: '12.1', school: '', joinedNote: 'Học từ 01/9' }),
    mkStudent({ fullName: 'Trần Trung Hiếu', groupCode: '12.1', school: '', joinedNote: 'Học từ 01/9' }),
    mkStudent({ fullName: 'Dương Đức Đạt', groupCode: '12.1', school: '', joinedNote: 'Học từ 01/9' }),
    mkStudent({ fullName: 'Phan Cẩm Ly', groupCode: '12.1', school: 'THPT Sáng Sơn', phone1: '366927985', fee1Amount: 1100000 }),
    mkStudent({ fullName: 'Nguyễn Phương Nhi', groupCode: '12.1', school: '', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Nguyễn Hương Giang', groupCode: '12.1', school: 'THPT Sáng Sơn', phone1: '386621126', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Mã Xuân Bắc', groupCode: '12.1', school: 'THPT Sáng Sơn', phone1: '866560172', transferNote: 'Chuyển từ 12.1', fee1Amount: 1200000 }),

    // ===== KHỐI 12 - NHÓM 12.2 =====
    mkStudent({ fullName: 'Nguyễn Gia Bảo', groupCode: '12.2', school: 'THPT Sáng Sơn', phone1: '366550588', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Nguyễn Chí Cường', groupCode: '12.2', school: 'THPT Sáng Sơn', phone1: '976370225', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Nguyễn Công Hoàng', groupCode: '12.2', school: 'THPT Sáng Sơn', phone1: '376300301', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Nguyễn Việt Hoàng', groupCode: '12.2', school: 'THPT Sáng Sơn', phone1: '964733078', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Hà Ngọc Linh', groupCode: '12.2', school: 'THPT Sáng Sơn', phone1: '986566300', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Trần Xuân Mạnh', groupCode: '12.2', school: 'THPT Sáng Sơn', phone1: '972406701', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Lê Quang Minh', groupCode: '12.2', school: 'THPT Sáng Sơn', phone1: '0326316887', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Trần Đỗ Hiếu Ngân', groupCode: '12.2', school: 'THPT Sáng Sơn', phone1: '983289955', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Mai Chấn Phong', groupCode: '12.2', school: 'THPT Sáng Sơn', phone1: '981007500', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Nguyễn Văn Quang', groupCode: '12.2', school: 'THPT Sáng Sơn', phone1: '346448768', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Lê Hoàng Anh', groupCode: '12.2', school: '', fee1Amount: 1200000, fee1Method: 'Tiền mặt' }),
    mkStudent({ fullName: 'Nguyễn Nhất Minh', groupCode: '12.2', school: '', fee1Amount: 1500000, fee2Amount: 1700000, fee2Method: 'Tiền mặt' }),
    mkStudent({ fullName: 'Nguyễn Tuấn Anh', groupCode: '12.2', school: '', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Nguyễn Thái Sơn', groupCode: '12.2', school: '', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Nguyễn Hồng Sơn', groupCode: '12.2', school: 'THPT Sáng Sơn', phone1: '973713393', transferNote: 'Chuyển từ 12.1', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Vũ Tiến Mạnh', groupCode: '12.2', school: '', schoolClass: '12A7', joinedNote: 'Học sau 10 buổi', lateSessions: 10 }),
    mkStudent({ fullName: 'Nguyễn Anh Dũng', groupCode: '12.2', school: '', schoolClass: '12A7', joinedNote: 'Học sau 10 buổi', lateSessions: 10 }),
    mkStudent({ fullName: 'Nguyễn Đặng Nhật Huy', groupCode: '12.2', school: '', schoolClass: '12A6', joinedNote: 'Học sau 10 buổi', lateSessions: 10 }),
    mkStudent({ fullName: 'Hà Thị Minh Thư', groupCode: '12.2', school: '', joinedNote: 'Học từ 13/10/2026' }),
    mkStudent({ fullName: 'Nguyễn Minh Đức', groupCode: '12.2', grade: 12, school: '', fee1Amount: 700000, status: 'dropped', note: 'Nghỉ từ 17/7/2026' }),
    mkStudent({ fullName: 'Nguyễn Hoàng Nam', groupCode: '12.2', school: 'THPT Sáng Sơn', phone1: '986444085', fee1Amount: 1200000, status: 'dropped', note: 'Nghỉ từ 31/8/2026' }),
    mkStudent({ fullName: 'Vũ Ngọc Tài', groupCode: '12.2', school: 'THPT Sáng Sơn', phone1: '396093656', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Trịnh Thanh Tâm', groupCode: '12.2', school: 'THPT Sáng Sơn', phone1: '979150200', fee1Amount: 1200000 }),

    // ===== KHỐI 12 - NHÓM 12.3 =====
    mkStudent({ fullName: 'Lê Hoài Anh', groupCode: '12.3', school: 'THPT Sáng Sơn', phone1: '984202398', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Nguyễn Hà Lan Anh', groupCode: '12.3', school: 'THPT Sáng Sơn', phone1: '338925590', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Lê Gia Bảo', groupCode: '12.3', school: 'THPT Sáng Sơn', phone1: '975288116', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Nguyễn Tùng Dương', groupCode: '12.3', school: 'THPT Sáng Sơn', phone1: '983334976', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Trần Ngọc Hân', groupCode: '12.3', school: 'THPT Sáng Sơn', phone1: '969973053', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Hà Minh Hiếu', groupCode: '12.3', school: 'THPT Sáng Sơn', phone1: '984763028', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Nguyễn Minh Hiếu', groupCode: '12.3', school: 'THPT Sáng Sơn', phone1: '977853802', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Đỗ Khánh Ly', groupCode: '12.3', school: 'THPT Sáng Sơn', phone1: '348163191', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Nguyễn Bá Mạnh', groupCode: '12.3', school: 'THPT Sáng Sơn', phone1: '967301568', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Lê Thị Ninh', groupCode: '12.3', school: 'THPT Sáng Sơn', phone1: '972084988', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Lê Nguyễn Quốc Phi', groupCode: '12.3', school: 'THPT Sáng Sơn', phone1: '988613275', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Hà Lệ Quyên', groupCode: '12.3', school: 'Khác', phone1: '983709894', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Hà Minh Thu', groupCode: '12.3', school: 'THPT Sáng Sơn', phone1: '326905868', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Đào Anh Thư', groupCode: '12.3', school: 'THPT Sáng Sơn', phone1: '974842889', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Nguyễn Hữu Trọng', groupCode: '12.3', school: 'THPT Sáng Sơn', phone1: '373405305', fee1Amount: 1200000, fee2Amount: 2000000, fee2Method: 'Tiền mặt' }),
    mkStudent({ fullName: 'Hà Hải Yến', groupCode: '12.3', school: 'THPT Sáng Sơn', phone1: '397518127', fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Dương Quỳnh Mai', groupCode: '12.3', school: '', joinedNote: 'Học sau 11 buổi', lateSessions: 11, fee1Amount: 1200000 }),
    mkStudent({ fullName: 'Nguyễn Khánh Linh', groupCode: '12.3', school: '', joinedNote: 'Học sau 15 buổi', lateSessions: 15, fee2Amount: 2000000, fee2Method: 'Tiền mặt' }),
    mkStudent({ fullName: 'Nguyễn Đặng Tiến Đạt', groupCode: '12.3', school: '', joinedNote: 'Học từ 12/9' }),
    mkStudent({ fullName: 'Nguyễn Minh Khang', groupCode: '12.3', school: '', joinedNote: 'Học từ 8/9', fee2Amount: 1700000, fee2Method: 'Tiền mặt' }),
    mkStudent({ fullName: 'Hồ Quốc Việt', groupCode: '12.3', school: '', joinedNote: 'Học từ 03/10' }),

    // ===== KHỐI 10 - NHÓM 10.2 =====
    mkStudent({ fullName: 'Đào Ngọc Ánh', groupCode: '10.2', schoolClass: '10A1', fee1Amount: 1050000 }),
    mkStudent({ studentCode: '2620015', fullName: 'Vũ Thục Hà', groupCode: '10.2', schoolClass: '10A1', fee1Amount: 1050000 }),
    mkStudent({ fullName: 'Nguyễn Chí Kiên', groupCode: '10.2', schoolClass: '10A1', fee1Amount: 800000, joinedNote: 'Học sau 5 buổi', lateSessions: 5 }),
    mkStudent({ studentCode: '2620299', fullName: 'Đỗ Quốc Việt', groupCode: '10.2', schoolClass: '10A1', fee1Amount: 1050000 }),
    mkStudent({ fullName: 'Hà Huy Trọng', groupCode: '10.2', schoolClass: '10A1', fee1Amount: 800000, joinedNote: 'Học sau 5 buổi', lateSessions: 5 }),
    mkStudent({ fullName: 'Bùi Thu Trang', groupCode: '10.2', schoolClass: '10A1', fee1Amount: 450000, joinedNote: 'Học sau 12 buổi', lateSessions: 12 }),
    mkStudent({ fullName: 'Bùi Đỗ Tuyết Mai', groupCode: '10.2', schoolClass: '10A1', fee1Amount: 300000, joinedNote: 'Học sau 16 buổi', lateSessions: 16 }),
    mkStudent({ studentCode: '2620119', fullName: 'Đỗ Hoàng Hải', groupCode: '10.2', schoolClass: '10A10', fee1Amount: 1050000 }),
    mkStudent({ studentCode: '2620160', fullName: 'Vũ Doãn Khánh', groupCode: '10.2', schoolClass: '10A2', fee1Amount: 1050000 }),
    mkStudent({ fullName: 'Nguyễn Đức Thịnh', groupCode: '10.2', schoolClass: '10A2', fee1Amount: 800000, joinedNote: 'Học sau 5 buổi', lateSessions: 5 }),
    mkStudent({ fullName: 'Đặng Phương Nam', groupCode: '10.2', schoolClass: '10A2', fee1Amount: 850000, joinedNote: 'Học sau 5 buổi', lateSessions: 5 }),
    mkStudent({ fullName: 'Hà Vân Anh', groupCode: '10.2', schoolClass: '10A2', fee1Amount: 450000, joinedNote: 'Học sau 12 buổi', lateSessions: 12 }),
    mkStudent({ fullName: 'Hà Yến Vy', groupCode: '10.2', schoolClass: '10A2', transferNote: 'Chuyển từ 10.1', fee1Amount: 1050000 }),
    mkStudent({ fullName: 'Nguyễn Quang Thanh', groupCode: '10.2', schoolClass: '10A3', fee1Amount: 1050000 }),
    mkStudent({ fullName: 'Nguyễn Ngọc Duy', groupCode: '10.2', schoolClass: '10A3', fee1Amount: 800000, joinedNote: 'Học sau 5 buổi', lateSessions: 5, fee2Amount: 1600000, fee2Method: 'Tiền mặt' }),
    mkStudent({ studentCode: '2620173', fullName: 'Hà Phương Linh', groupCode: '10.2', schoolClass: '10A5', fee1Amount: 1050000 }),
    mkStudent({ studentCode: '2620174', fullName: 'Hà Vũ Khánh Linh', groupCode: '10.2', schoolClass: '10A5', fee1Amount: 1050000 }),
    mkStudent({ fullName: 'Nguyễn Ngọc Huyền', groupCode: '10.2', schoolClass: '10A5', fee1Amount: 800000, joinedNote: 'Học sau 6 buổi', lateSessions: 6 }),
    mkStudent({ fullName: 'Hà Phương Trang', groupCode: '10.2', schoolClass: '10A5', fee1Amount: 750000, joinedNote: 'Học sau 6 buổi', lateSessions: 6 }),
    mkStudent({ fullName: 'Dương Thuý Lan', groupCode: '10.2', schoolClass: '10A5', fee1Amount: 800000, joinedNote: 'Học sau 6 buổi', lateSessions: 6 }),
    mkStudent({ fullName: 'Lê Gia Linh', groupCode: '10.2', schoolClass: '10A5', fee1Amount: 700000, joinedNote: 'Học sau 7 buổi', lateSessions: 7 }),
    mkStudent({ fullName: 'Nguyễn Thị Ánh', groupCode: '10.2', schoolClass: '10A5', fee1Amount: 650000, joinedNote: 'Học sau 8 buổi', lateSessions: 8 }),
    mkStudent({ studentCode: '2620082', fullName: 'Hà Bảo Châu', groupCode: '10.2', schoolClass: '10A7', fee1Amount: 1050000 }),
    mkStudent({ fullName: 'Nguyễn Trung Kiên', groupCode: '10.2', schoolClass: '10A7', fee1Amount: 800000, joinedNote: 'Học sau 5 buổi', lateSessions: 5 }),
    mkStudent({ fullName: 'Nguyễn Thành Lộc', groupCode: '10.2', schoolClass: '10A7', fee1Amount: 1000000, fee1Method: 'Tiền mặt', fee2Amount: 1600000, fee2Method: 'Tiền mặt' }),
    mkStudent({ fullName: 'Nguyễn Phương Phương', groupCode: '10.2', schoolClass: '10A7', fee1Amount: 1050000 }),
    mkStudent({ fullName: 'Nguyễn Phương Vy', groupCode: '10.2', schoolClass: '10A7', fee1Amount: 1050000 }),
    mkStudent({ fullName: 'Lê Anh Quang', groupCode: '10.2', schoolClass: '10A7', fee1Amount: 650000, joinedNote: 'Học sau 8 buổi', lateSessions: 8, fee2Amount: 1600000, fee2Method: 'CK TK Việt' }),
    mkStudent({ fullName: 'Nguyễn Bảo Châu', groupCode: '10.2', schoolClass: '10A8', fee1Amount: 1050000 }),
    mkStudent({ fullName: 'Lê Vũ Phi Hùng', groupCode: '10.2', schoolClass: '10A8', fee1Amount: 750000, joinedNote: 'Học sau 6 buổi', lateSessions: 6, fee2Amount: 1600000, fee2Method: 'Tiền mặt' }),
    mkStudent({ studentCode: '2470104', fullName: 'Hà Thùy Linh', groupCode: '10.2', schoolClass: 'NGT', fee1Amount: 1050000 }),

    // ===== KHỐI 10 - NHÓM 10.1 =====
    mkStudent({ fullName: 'Trịnh Minh Nhật', groupCode: '10.1', schoolClass: '10A10', transferNote: 'Chuyển từ 10.2', fee1Amount: 800000 }),
    mkStudent({ fullName: 'Hà Minh Tùng', groupCode: '10.1', schoolClass: '10A10', fee1Amount: 650000, joinedNote: 'Học sau 8 buổi', lateSessions: 8 }),
    mkStudent({ fullName: 'Đặng Đức Huy', groupCode: '10.1', schoolClass: '10A2', transferNote: 'Chuyển từ 10.2', fee1Amount: 1050000 }),
    mkStudent({ studentCode: '2620329', fullName: 'Phùng Vũ Minh Ánh', groupCode: '10.1', schoolClass: '10A3', fee1Amount: 1050000 }),
    mkStudent({ studentCode: '2620077', fullName: 'Nguyễn Quốc Bảo', groupCode: '10.1', schoolClass: '10A3', fee1Amount: 1000000, fee1Method: 'Tiền mặt', fee2Amount: 1600000, fee2Method: 'Tiền mặt' }),
    mkStudent({ fullName: 'Nguyễn Bích Hồng', groupCode: '10.1', schoolClass: '10A3', fee1Amount: 800000, joinedNote: 'Học sau 5 buổi', lateSessions: 5 }),
    mkStudent({ studentCode: '2620067', fullName: 'Nguyễn Ngọc Anh', groupCode: '10.1', schoolClass: '10A4', fee1Amount: 1050000 }),
    mkStudent({ studentCode: '2620183', fullName: 'Triệu Bảo Linh', groupCode: '10.1', schoolClass: '10A4', fee1Amount: 1050000 }),
    mkStudent({ studentCode: '2620125', fullName: 'Nguyễn Thị Thanh Hân', groupCode: '10.1', schoolClass: '10A5', fee1Amount: 1050000 }),
    mkStudent({ studentCode: '2620037', fullName: 'Nguyễn Như Ngọc', groupCode: '10.1', schoolClass: '10A5', fee1Amount: 1050000 }),
    mkStudent({ fullName: 'Dương Thị Thanh Hường', groupCode: '10.1', schoolClass: '10A5', fee1Amount: 900000 }),
    mkStudent({ fullName: 'Lê Văn Đô', groupCode: '10.1', schoolClass: '10A6', fee1Amount: 750000, joinedNote: 'Học sau 6 buổi', lateSessions: 6 }),
    mkStudent({ studentCode: '2620060', fullName: 'Hà Nhật Lan Anh', groupCode: '10.1', schoolClass: '10A7', fee1Amount: 1050000 }),
    mkStudent({ fullName: 'Lê Ngọc Hà', groupCode: '10.1', schoolClass: '10A7', fee1Amount: 1050000 }),
    mkStudent({ fullName: 'Nguyễn Tuyết Nhi', groupCode: '10.1', schoolClass: '10A7', fee1Amount: 950000, fee1Method: 'Tiền mặt' }),
    mkStudent({ studentCode: '2620288', fullName: 'Khổng Văn Trường', groupCode: '10.1', schoolClass: '10A7', fee1Amount: 1050000 }),
    mkStudent({ fullName: 'Vũ Đức Nghị', groupCode: '10.1', schoolClass: '10A7', fee1Amount: 800000, joinedNote: 'Học sau 5 buổi', lateSessions: 5 }),
    mkStudent({ fullName: 'Nguyễn Thùy Dương', groupCode: '10.1', schoolClass: '10A7', fee1Amount: 750000, joinedNote: 'Học sau 6 buổi', lateSessions: 6 }),
    mkStudent({ fullName: 'Phan Thị Trà My', groupCode: '10.1', schoolClass: '10A7', fee1Amount: 800000, joinedNote: 'Học sau 8 buổi', lateSessions: 8 }),
    mkStudent({ studentCode: '2620058', fullName: 'Nguyễn An An', groupCode: '10.1', schoolClass: '10A8', fee1Amount: 1050000 }),
    mkStudent({ studentCode: '2620314', fullName: 'Nguyễn Văn An', groupCode: '10.1', schoolClass: '10A8', fee1Amount: 1050000 }),
    mkStudent({ fullName: 'Nguyễn Minh Hiếu', groupCode: '10.1', schoolClass: '10A9', fee1Amount: 1050000 }),
    mkStudent({ studentCode: '2620387', fullName: 'Dương Tuấn Hưng', groupCode: '10.1', schoolClass: '10A9', fee1Amount: 1050000 }),
    mkStudent({ studentCode: '2620275', fullName: 'Đỗ Minh Toàn', groupCode: '10.1', schoolClass: '10A9', fee1Amount: 1050000 }),
    mkStudent({ fullName: 'Hà Thị Yến Vy', groupCode: '10.1', schoolClass: '10A9', fee1Amount: 800000, joinedNote: 'Học sau 5 buổi', lateSessions: 5 }),
    mkStudent({ studentCode: '2640307', fullName: 'Nguyễn An Huy', groupCode: '10.1', schoolClass: 'SL', fee1Amount: 1050000 }),
    mkStudent({ fullName: 'Hà Bích Diệp', groupCode: '10.1', schoolClass: '10A1', joinedNote: 'Học từ 23/11/2026' }),
    mkStudent({ fullName: 'Vũ Lê Minh Nhật', groupCode: '10.1', schoolClass: '10A8', joinedNote: 'Học từ 23/11/2026' }),
    mkStudent({ fullName: 'Lê Việt Hà', groupCode: '10.1', schoolClass: '10A1', transferNote: 'Chuyển từ 10.1', fee1Amount: 1050000 }),
    mkStudent({ fullName: 'Vũ Mai Chi', groupCode: '10.1', schoolClass: '10A4', fee1Amount: 1050000 }),

    // ===== KHỐI 10 - NHÓM 10.3 =====
    mkStudent({ fullName: 'Nguyễn Tuấn Anh', groupCode: '10.3', schoolClass: '10A10', address: 'Yên Phú - Sông Lô', phone1: '855580589', phone2: '0394687972' }),
    mkStudent({ fullName: 'Hoàng Minh Đăng', groupCode: '10.3', schoolClass: '10A10', address: 'Phú Lâm - Lập Thạch', phone1: '369562092', phone2: '0329933922' }),
    mkStudent({ fullName: 'Hà Đức Hiếu', groupCode: '10.3', schoolClass: '10A10', address: 'Dân Chủ - Hải Lựu', phone1: '984544147', phone2: '0971517725' }),
    mkStudent({ fullName: 'Hà Thị Hoa', groupCode: '10.3', schoolClass: '10A10', address: 'Đồng Quế - Tam Sơn', phone1: '965366900', phone2: '0972115793' }),
    mkStudent({ fullName: 'Nguyễn Hải Quân', groupCode: '10.3', schoolClass: '10A10', address: 'Yên Mĩ - Sông Lô', phone1: '336827734', phone2: '0985031540' }),
    mkStudent({ fullName: 'Nguyễn Thị Thu Trang', groupCode: '10.3', schoolClass: '10A10', address: 'Phương Ngạc - Hải Lựu', phone1: '964122337', phone2: '0966949900' }),
    mkStudent({ fullName: 'Nguyễn Duy Thịnh', groupCode: '10.3', schoolClass: '10A10' }),
    mkStudent({ fullName: 'Lê Đức Anh', groupCode: '10.3', schoolClass: '10A2', address: 'Đại Minh - Phương Khoan', phone1: '978215381', phone2: '0944687833' }),
    mkStudent({ fullName: 'Lê Bảo Nguyên', groupCode: '10.3', schoolClass: '10A2', address: 'Nhạo Sơn - Tam Sơn', phone1: '978426978', phone2: '0965725827' }),
    mkStudent({ fullName: 'Nguyễn Việt Cường', groupCode: '10.3', schoolClass: '10A3', fee2Amount: 1360000, fee2Method: 'Tiền mặt' }),
    mkStudent({ fullName: 'Nguyễn Ngọc Ánh', groupCode: '10.3', schoolClass: '10A4', address: 'Phương Khoan - Hải Lựu', phone1: '333086055', phone2: '0369552981', note: 'Vắng' }),
    mkStudent({ fullName: 'Nguyễn Ánh Dương', groupCode: '10.3', schoolClass: '10A4', address: 'Yên Xá - Sông Lô', phone1: '989587077', phone2: '0968885899' }),
    mkStudent({ fullName: 'Nguyễn Nhật Minh', groupCode: '10.3', schoolClass: '10A4', address: 'Bình Sơn - Tam Sơn', phone1: '357074690', phone2: '0865206865' }),
    mkStudent({ fullName: 'Hà Trần Thúy Lan', groupCode: '10.3', schoolClass: '10A5', address: 'Bình Sơn - Tam Sơn', phone1: '982205664', phone2: '0984734935', fee2Amount: 1350000, fee2Method: 'Tiền mặt' }),
    mkStudent({ fullName: 'Đào Ánh Minh', groupCode: '10.3', schoolClass: '10A5', address: 'Bình Lạc - Tam Sơn', phone1: '961887192', phone2: '0978784309' }),
    mkStudent({ fullName: 'Vũ Khánh Ngọc', groupCode: '10.3', schoolClass: '10A5', address: 'Trung Kiên - Hải Lựu', phone2: '0988144869' }),
    mkStudent({ fullName: 'Nguyễn Thị Thanh Thảo', groupCode: '10.3', schoolClass: '10A5', address: 'Yên Xá - Sông Lô', phone1: '868630867', phone2: '0364633191' }),
    mkStudent({ fullName: 'Nguyễn Viết Hiếu', groupCode: '10.3', schoolClass: '10A6', address: 'Yên Phú - Đồng Lô', phone1: '377466833', phone2: '0974775587', note: 'Vắng' }),
    mkStudent({ fullName: 'Hoàng Hải Hưng', groupCode: '10.3', schoolClass: '10A6', address: 'Lạc Kiều - Tam Sơn', phone1: '334688358', phone2: '0978418084' }),
    mkStudent({ fullName: 'Đỗ Thanh Trúc', groupCode: '10.3', schoolClass: '10A6', note: 'Vắng' }),
    mkStudent({ fullName: 'Cao Thị Thùy Dương', groupCode: '10.3', schoolClass: '10A7', address: 'Lạc Kiều - Tam Sơn', phone1: '987024160', phone2: '0988452320' }),
    mkStudent({ fullName: 'Lê Trà My', groupCode: '10.3', schoolClass: '10A7', address: 'Chiến Thắng - Hải Lựu', phone1: '345117092', phone2: '0365562669' }),
    mkStudent({ fullName: 'Vũ Phương Thảo', groupCode: '10.3', schoolClass: '10A7', address: 'Bình Sơn - Tam Sơn', phone1: '347757866', phone2: '0963187962' }),
    mkStudent({ fullName: 'Nguyễn Thị Yến', groupCode: '10.3', schoolClass: '10A7', address: 'Trung Sơn - Tam Sơn', phone1: '867181011', phone2: '0989094169' }),
    mkStudent({ fullName: 'Nguyễn Hà Anh', groupCode: '10.3', schoolClass: '10A7', joinedNote: 'Học từ 11/9/2026' }),
    mkStudent({ fullName: 'Đặng Khánh Linh', groupCode: '10.3', schoolClass: '10A8', address: 'Yên Lương - Sông Lô', phone1: '373363473', phone2: '0988027881' }),
    mkStudent({ fullName: 'Đặng Quỳnh Anh', groupCode: '10.3', schoolClass: '10A8', address: 'Cầu Gạo - Tam Sơn', phone1: '553290559', phone2: '0988673188' }),
    mkStudent({ fullName: 'Nguyễn Phương Anh', groupCode: '10.3', schoolClass: '10A8', address: 'Bình Sơn - Tam Sơn', phone1: '977068172', phone2: '0984737358' }),
    mkStudent({ fullName: 'Nguyễn Ngọc Bích', groupCode: '10.3', schoolClass: '10A8', address: 'Bình Sơn - Tam Sơn', phone1: '981211265', phone2: '0989169825' }),
    mkStudent({ fullName: 'Vũ Minh Phương', groupCode: '10.3', schoolClass: '10A8', joinedNote: 'Sau 2 buổi', lateSessions: 2 }),
    mkStudent({ fullName: 'Vũ Quốc Huy', groupCode: '10.3', schoolClass: '10A8' }),
    mkStudent({ fullName: 'Nguyễn Văn Khoa', groupCode: '10.3', schoolClass: '10A9', address: 'Yên Phú - Sông Lô', phone1: '367876585', phone2: '0345269913' }),
    mkStudent({ fullName: 'Vũ Thị Ánh Nguyệt', groupCode: '10.3', schoolClass: '10A9', address: 'Vân Trục - Lập Thạch', phone1: '962588616', phone2: '0368496816' }),

    // ===== KHỐI 10 - DANH SÁCH NGHỈ / BỔ SUNG (rows 134-153) =====
    mkStudent({ studentCode: '2620100', fullName: 'Nguyễn Anh Dương', groupCode: '10.2', status: 'dropped', note: 'Nghỉ chữa bệnh 17/7' }),
    mkStudent({ studentCode: '2620483', fullName: 'Nguyễn Đức Tùng', groupCode: '10.2', fee1Amount: 1050000, status: 'dropped', note: 'Nghỉ từ 17/7/2026' }),
    mkStudent({ studentCode: '2040237', fullName: 'Nguyễn Thị Kim Ngân', groupCode: '10.1', status: 'dropped', note: 'Nghỉ từ 22/7/2026' }),
    mkStudent({ fullName: 'Nguyễn Thị Huyền Trang', groupCode: '10.1', joinedNote: 'Học sau 6 buổi', lateSessions: 6, status: 'dropped', note: 'Nghỉ từ 22/7/2026' }),
    mkStudent({ studentCode: '2620339', fullName: 'Hoàng Bảo Châu', groupCode: '10.1', fee1Amount: 550000, fee1Note: '1.050.000 - 500.000', status: 'dropped', note: 'Nghỉ từ 25/7/2026' }),
    mkStudent({ studentCode: '2620133', fullName: 'Hà Minh Hiếu', groupCode: '10.2', fee1Amount: 1050000, status: 'dropped', note: 'Nghỉ từ 09/9/2026' }),
    mkStudent({ fullName: 'Vũ Ngọc Xuân', groupCode: '10.1', fee1Amount: 650000, status: 'dropped', note: 'Nghỉ từ 09/9/2026 (10 lần)' }),
    mkStudent({ fullName: 'Nguyễn Thành Long', groupCode: '10.2', fee1Amount: 800000, status: 'dropped', note: 'Nghỉ từ 09/9/2026' }),
    mkStudent({ fullName: 'Nguyễn Tuấn Anh', groupCode: '10.2', fee1Amount: 1050000, status: 'dropped', note: 'Đã nghỉ' }),
    mkStudent({ fullName: 'Triệu Phương Mai', groupCode: '10.1', fee1Amount: 800000, fee1Method: 'CK TK Thảo gà', status: 'dropped', note: 'Vắng / Nghỉ' }),
    mkStudent({ fullName: 'Phùng Yến Nhi', groupCode: '10.1', fee1Amount: 1050000, status: 'dropped', note: 'Vắng / Nghỉ' }),
    mkStudent({ fullName: 'Lê Minh Hằng', groupCode: '10.3', schoolClass: '10A5', address: 'Đại Thắng - Sông Lô', phone1: '797416201', phone2: '0377488905', status: 'dropped', note: 'Nghỉ từ 11/10/2026' }),
    mkStudent({ fullName: 'Nguyễn Thanh Bình', groupCode: '10.1', fee1Amount: 650000, joinedNote: 'Học sau 8 buổi', lateSessions: 8, fee2Amount: 750000, status: 'dropped', note: 'Nghỉ từ 19/10/2026' }),
    mkStudent({ fullName: 'Hà Ngọc Bình Minh', groupCode: '10.3', schoolClass: '10A2', status: 'dropped', note: 'Nghỉ từ 24/10/2026' }),
    mkStudent({ fullName: 'Hà Vy', groupCode: '10.2', fee1Amount: 1050000, fee2Amount: 600000, status: 'dropped', note: 'Nghỉ từ 24/10/2026' }),
    mkStudent({ studentCode: '2620227', fullName: 'Bùi Minh Nhật', groupCode: '10.1', schoolClass: '10A10', fee1Amount: 1050000, status: 'dropped', note: 'Chuyển / Nghỉ' }),
    mkStudent({ fullName: 'Trần Thị Thu Minh', groupCode: '10.1', schoolClass: '10A4', fee1Amount: 800000, joinedNote: 'Học sau 5 buổi', lateSessions: 5, status: 'dropped', note: 'Nghỉ' }),

    // ===== KHỐI 11 - TOÁN 11 (11.0) =====
    mkStudent({ fullName: 'Nguyễn Khánh Hưng', groupCode: '11.0', schoolClass: '11A1', school: 'THPT Sáng Sơn', fee1Amount: 1050000, phone1: '382896032', phone2: '384013562' }),
    mkStudent({ fullName: 'Khổng Hồng Ngân', groupCode: '11.0', schoolClass: '11A1', school: 'THPT Sáng Sơn', fee1Amount: 1050000, fee1Method: 'Tiền mặt', phone1: '971074955', phone2: '332958633' }),
    mkStudent({ fullName: 'Lê Nguyễn Bảo Ngọc', groupCode: '11.0', schoolClass: '11A1', school: 'THPT Sáng Sơn', fee1Amount: 1050000, phone1: '912501964', phone2: '977470755' }),
    mkStudent({ fullName: 'Nguyễn Hà Thanh', groupCode: '11.0', schoolClass: '11A1', school: 'THPT Sáng Sơn', fee1Amount: 1050000, phone2: '973239601' }),
    mkStudent({ fullName: 'Trần Minh Đức', groupCode: '11.0', schoolClass: '11A2', school: 'THPT Sáng Sơn', fee1Amount: 1050000, phone1: '981047836', phone2: '975542889' }),
    mkStudent({ fullName: 'Nguyễn Thu Huế', groupCode: '11.0', schoolClass: '11A2', school: 'THPT Sáng Sơn', fee1Amount: 1050000, phone1: '325627960', phone2: '986015588' }),
    mkStudent({ fullName: 'Phan Minh Hằng', groupCode: '11.0', schoolClass: '11A4', school: 'THPT Sáng Sơn', fee1Amount: 1050000, phone1: '982716066', phone2: '973833766' }),
    mkStudent({ fullName: 'Nguyễn Ngọc Linh', groupCode: '11.0', schoolClass: '11A4', school: 'THPT Sáng Sơn', fee1Amount: 1050000, phone1: '345485936', phone2: '354542575' }),
    mkStudent({ fullName: 'Nguyễn Khánh Ly', groupCode: '11.0', schoolClass: '11A5', school: 'THPT Sáng Sơn', fee1Amount: 1050000, phone1: '372276126', phone2: '985283011' }),
    mkStudent({ fullName: 'Nguyễn Thị Tường Vy', groupCode: '11.0', schoolClass: '11A6', school: 'THPT Sáng Sơn', fee1Amount: 1050000, phone1: '899391056', phone2: '399425507' }),
    mkStudent({ fullName: 'Vũ Quốc Trọng', groupCode: '11.0', schoolClass: '11A6', school: 'THPT Sáng Sơn', fee1Amount: 1050000, phone1: '972140310', phone2: '982358988' }),
    mkStudent({ fullName: 'Nguyễn Thạch Đan', groupCode: '11.0', schoolClass: '11A8', school: 'THPT Sáng Sơn', fee1Amount: 1050000, phone1: '332143357', phone2: '336303862' }),
    mkStudent({ fullName: 'Lê Hà Phương Anh', groupCode: '11.0', schoolClass: 'NGT', school: 'Khác', fee1Amount: 1050000, phone1: '355994027', phone2: '983541356' }),
    mkStudent({ fullName: 'Nguyễn Phương Thảo', groupCode: '11.0', schoolClass: 'NGT', school: 'Khác', fee1Amount: 1050000, phone1: '965784982', phone2: '377109510' }),
    mkStudent({ fullName: 'Nguyễn Lê Nguyệt Ánh', groupCode: '11.0', schoolClass: '11A2', joinedNote: 'Học từ 14/11/2026' }),
    mkStudent({ fullName: 'Đào Nguyễn Anh Tuấn', groupCode: '11.0', schoolClass: '11A2', joinedNote: 'Học từ 14/11/2026' }),
    mkStudent({ fullName: 'Tiến', groupCode: '11.0', schoolClass: '11A4', joinedNote: 'Học từ 13/12/2026' }),
    mkStudent({ fullName: 'Nguyễn Yến Nhi', groupCode: '11.0', schoolClass: '10A3', school: 'THPT Sáng Sơn', fee1Amount: 1050000, phone1: '973605510', phone2: '379213002', status: 'dropped', note: 'Nghỉ từ 31/8/2026' }),
    mkStudent({ fullName: 'Vũ Nguyễn Ngọc Phượng', groupCode: '11.0', schoolClass: '10A8', school: 'THPT Sáng Sơn', fee1Amount: 1050000, phone1: '969045781', phone2: '961130868', status: 'dropped', note: 'Nghỉ từ 31/8/2026' }),
    mkStudent({ fullName: 'Bùi Thị Xuân Minh', groupCode: '11.0', schoolClass: '11A4', school: 'THPT Sáng Sơn', fee1Amount: 1050000, phone1: '328966701', phone2: '352015939' }),
    mkStudent({ fullName: 'Hoàng Nhật Linh', groupCode: '11.0', schoolClass: '11A4', school: 'THPT Sáng Sơn', fee1Amount: 1050000, phone1: '367534974', phone2: '979237277' }),
    mkStudent({ fullName: 'Nguyễn Thị Diệu Linh', groupCode: '11.0', schoolClass: '11A3', school: 'THPT Sáng Sơn', fee1Amount: 950000, phone1: '396096116', phone2: '329603221' }),
    mkStudent({ fullName: 'Nguyễn Minh Huyền', groupCode: '11.0', schoolClass: '10A6', school: 'Khác', fee1Amount: 1050000, fee1Method: 'Tài khoản HKD', phone1: '788072600', phone2: '977853802' }),
    mkStudent({ fullName: 'Lê Phúc Vương Hoàng', groupCode: '11.0', schoolClass: '11A2', joinedNote: 'Học từ 06/9/2026' }),
    mkStudent({ fullName: 'Nguyễn Thảo My', groupCode: '11.0', schoolClass: '11A8', joinedNote: 'Học từ 06/9/2026' }),
    mkStudent({ fullName: 'Nguyên Hải Dương', groupCode: '11.0', schoolClass: '11A8', school: 'THPT Sáng Sơn', fee1Amount: 1050000 })
  ];

  // Tạo sessions từ lịch dạy
  const SESSIONS = [
    ...parseSessions('12.1', RAW_SCHEDULES['12.1']),
    ...parseSessions('12.2', RAW_SCHEDULES['12.2']),
    ...parseSessions('12.3', RAW_SCHEDULES['12.3']),
    ...parseSessions('11.0', RAW_SCHEDULES['11.0']),
    ...parseSessions('10.1', RAW_SCHEDULES['10.1']),
    ...parseSessions('10.2', RAW_SCHEDULES['10.2']),
    ...parseSessions('10.3', RAW_SCHEDULES['10.3'])
  ];

  // Điểm danh mẫu buổi 12/09/2026 nhóm 11.0 từ cột AT/AU của sheet HÈ 26
  const s11Sep12 = SESSIONS.find((s) => s.groupCode === '11.0' && s.dateStr === '12/9/2026');
  if (s11Sep12) {
    const presentNames = [
      'Nguyễn Khánh Hưng','Khổng Hồng Ngân','Nguyễn Hà Thanh','Trần Minh Đức','Nguyễn Thu Huế',
      'Phan Minh Hằng','Nguyễn Ngọc Linh','Nguyễn Khánh Ly','Nguyễn Thị Tường Vy','Nguyễn Thạch Đan',
      'Lê Hà Phương Anh','Nguyễn Phương Thảo'
    ];
    STUDENTS.filter((st) => st.groupCode === '11.0').forEach((st) => {
      if (presentNames.includes(st.fullName)) s11Sep12.attendance[st.id] = 'present';
      if (st.fullName === 'Lê Nguyễn Bảo Ngọc') s11Sep12.attendance[st.id] = 'absent';
    });
  }

  // ===== BẢNG ĐIỂM KHỐI 12 (Sheet Điểm cột B-D) =====
  const SCORES_12 = [
    // 12.1
    ['Khổng Long Hoàng','12.1',8],['Nguyễn Văn Mạnh','12.1',7.75],['Nguyễn Phương Nhi','12.1',7.75],
    ['Hà Quỳnh Nga','12.1',7.5],['Trần Song Phi','12.1',7.5],['Đỗ Huy Nam','12.1',7.25],
    ['Nguyễn Hương Giang','12.1',7.25],['Nguyễn Đình Bảo Phúc','12.1',7],['Nguyễn Hồng Minh','12.1',6.75],
    ['Nguyễn Quốc Việt','12.1',6.5],['Nguyễn Hải Anh','12.1',6.5],['Nguyễn Phương Linh','12.1',6.25],
    ['Nguyễn Hữu Tâm','12.1',6.25],['Hà Vĩnh Nguyên','12.1',6.25],['Dương Đức Đạt','12.1',6.25],
    ['Phan Cẩm Ly','12.1',6.25],['Dương Thanh Hà','12.1',6],['Trần Trung Hiếu','12.1',6],
    ['Nguyễn Duy Trường','12.1',5.75],['Lê Xuân Lộc','12.1',5.25],['Hà Thị Minh Châu','12.1',5.1],
    ['Khổng Thảo Vy','12.1',4.5],['Vũ Ngọc Thuỷ Tiên','12.1',null],['Nguyễn Duy Ngọc','12.1',null],
    // 12.2
    ['Nguyễn Anh Dũng','12.2',7.5],['Nguyễn Hồng Sơn','12.2',7.25],['Hà Ngọc Linh','12.2',7],
    ['Trịnh Thanh Tâm','12.2',7],['Nguyễn Chí Cường','12.2',6.75],['Nguyễn Văn Quang','12.2',6.75],
    ['Lê Hoàng Anh','12.2',6.75],['Vũ Tiến Mạnh','12.2',6.5],['Trần Xuân Mạnh','12.2',6.25],
    ['Nguyễn Gia Bảo','12.2',6],['Mai Chấn Phong','12.2',5.75],['Mã Xuân Bắc','12.2',5.75],
    ['Nguyễn Thị Thu Hà','12.2',5.6],['Nguyễn Việt Hoàng','12.2',5.35],['Lê Quang Minh','12.2',5.25],
    ['Nguyễn Đặng Nhật Huy','12.2',5.25],['Nguyễn Tuấn Anh','12.2',4.6],['Nguyễn Công Hoàng','12.2',4.25],
    ['Nguyễn Thái Sơn','12.2',4.25],['Trần Đỗ Hiếu Ngân','12.2',4.1],['Nguyễn Nhất Minh','12.2',4],
    // 12.3
    ['Trần Ngọc Hân','12.3',7.5],['Nguyễn Đặng Tiến Đạt','12.3',7.5],['Nguyễn Minh Khang','12.3',7.5],
    ['Lê Hoài Anh','12.3',7.25],['Dương Tiến Đạt','12.3',6.5],['Lê Gia Bảo','12.3',6],
    ['Dương Quỳnh Mai','12.3',6],['Đỗ Khánh Ly','12.3',5.75],['Hà Minh Thu','12.3',5.5],
    ['Nguyễn Hữu Trọng','12.3',5.5],['Nguyễn Hà Lan Anh','12.3',5.35],['Hà Hải Yến','12.3',5],
    ['Nguyễn Bá Mạnh','12.3',4.85],['Đào Anh Thư','12.3',4.75],['Nguyễn Minh Hiếu','12.3',4.7],
    ['Nguyễn Khánh Linh','12.3',4.5],['Hà Minh Hiếu','12.3',4.1],['Lê Nguyễn Quốc Phi','12.3',4],
    ['Lê Thị Ninh','12.3',3.75],['Nguyễn Tùng Dương','12.3',2.85],['Hà Lệ Quyên','12.3',null],
    ['Hồ Quốc Việt','12.3',null]
  ].map(([studentName, groupCode, score1], i) => ({
    id: 'D12-' + (i + 1),
    grade: 12,
    studentName,
    groupCode,
    schoolClass: '',
    score1,
    score2: null,
    note: ''
  }));

  // ===== BẢNG ĐIỂM KHỐI 10 THEO NHÓM (Sheet Điểm cột H-L) =====
  const SCORES_10 = [
    // 10.2
    ['Đào Ngọc Ánh','10.2','',null,null],['Hà Bảo Châu','10.2','10A7',5.6,7.1],['Nguyễn Bảo Châu','10.2','',null,null],
    ['Vũ Mai Chi','10.2','',null,null],['Vũ Thục Hà','10.2','',null,null],['Đỗ Hoàng Hải','10.2','10A10',9.25,5.9],
    ['Dương Thị Thanh Hường','10.2','10A5',10.0,9.4],['Nguyễn Chí Kiên','10.2','',null,null],['Nguyễn Trung Kiên','10.2','10A7',7.0,8.4],
    ['Vũ Doãn Khánh','10.2','',null,null],['Hà Phương Linh','10.2','10A5',7.75,9.1],['Hà Vũ Khánh Linh','10.2','10A5',7.75,5.4],
    ['Nguyễn Thành Lộc','10.2','10A7',9.25,8.7],['Nguyễn Phương Phương','10.2','10A7',7.25,8.6],['Nguyễn Quang Thanh','10.2','',null,null],
    ['Đỗ Quốc Việt','10.2','',null,null],['Hà Vy','10.2','10A7',7.0,7.3],['Nguyễn Phương Vy','10.2','10A5',5.75,8.4],
    ['Hà Huy Trọng','10.2','',null,null],['Nguyễn Đức Thịnh','10.2','',null,null],['Nguyễn Ngọc Duy','10.2','',null,null],
    ['Đặng Phương Nam','10.2','',null,null],['Lê Vũ Phi Hùng','10.2','',null,null],['Nguyễn Ngọc Huyền','10.2','10A5',10.0,9.7],
    ['Hà Phương Trang','10.2','10A5',7.75,8.2],['Dương Thuý Lan','10.2','10A5',9.25,9.4],['Lê Gia Linh','10.2','10A5',7.75,8.6],
    ['Nguyễn Thị Ánh','10.2','10A5',7.25,8.7],['Lê Anh Quang','10.2','10A7',6.5,6.2],['Hà Vân Anh','10.2','',null,null],
    ['Bùi Thu Trang','10.2','',null,null],['Bùi Đỗ Tuyết Mai','10.2','',null,null],['Lê Việt Hà','10.2','',null,null],['Hà Yến Vy','10.2','',null,null],
    // 10.1
    ['Nguyễn An An','10.1','',null,null],['Nguyễn Văn An','10.1','',null,null],['Hà Nhật Lan Anh','10.1','10A7',3.95,7.6],
    ['Nguyễn Ngọc Anh','10.1','',null,null],['Phùng Vũ Minh Ánh','10.1','',null,null],['Nguyễn Quốc Bảo','10.1','',null,null],
    ['Lê Ngọc Hà','10.1','10A7',5.75,8.0],['Nguyễn Thị Thanh Hân','10.1','10A5',7.5,8.9],['Nguyễn Minh Hiếu','10.1','10A9',5.5,4.65],
    ['Nguyễn An Huy','10.1','',null,null],['Dương Tuấn Hưng','10.1','10A9',5.25,3.45],['Hà Thùy Linh','10.1','',null,null],
    ['Triệu Bảo Linh','10.1','',null,null],['Nguyễn Như Ngọc','10.1','10A5',8.5,8.2],['Bùi Minh Nhật','10.1','10A10',6.25,null],
    ['Nguyễn Tuyết Nhi','10.1','10A7',3.35,5.8],['Đỗ Minh Toàn','10.1','10A9',7.5,4.55],['Khổng Văn Trường','10.1','10A7',8.0,5.7],
    ['Nguyễn Bích Hồng','10.1','10A5',8.5,10.0],['Trần Thị Thu Minh','10.1','',null,null],['Vũ Đức Nghị','10.1','10A7',5.0,3.5],
    ['Hà Thị Yến Vy','10.1','10A9',3.0,3.0],['Lê Văn Đô','10.1','',null,null],['Nguyễn Thuỳ Dương','10.1','',null,null],
    ['Phan Thị Trà My','10.1','10A7',4.5,4.7],['Trịnh Minh Nhật','10.1','10A10',5.75,4.35],['Hà Minh Tùng','10.1','10A10',7.5,6.2],
    ['Nguyễn Thanh Bình','10.1','10A10',6.25,null],['Đặng Đức Huy','10.1','',null,null],
    // 10.3
    ['Đặng Quỳnh Anh','10.3','',null,null],['Lê Đức Anh','10.3','',null,null],['Nguyễn Phương Anh','10.3','',null,null],
    ['Nguyễn Tuấn Anh','10.3','10A10',9.0,5.1],['Nguyễn Ngọc Ánh','10.3','',null,null],['Nguyễn Ngọc Bích','10.3','',null,null],
    ['Cao Thị Thùy Dương','10.3','10A7',6.95,7.9],['Nguyễn Ánh Dương','10.3','',null,null],['Hoàng Minh Đăng','10.3','10A10',5.75,4.1],
    ['Hà Đức Hiếu','10.3','10A10',5.95,4.55],['Nguyễn Viết Hiếu','10.3','',null,null],['Hà Thị Hoa','10.3','10A10',6.6,3.65],
    ['Hoàng Hải Hưng','10.3','',null,null],['Nguyễn Văn Khoa','10.3','10A9',5.1,4.0],['Hà Trần Thúy Lan','10.3','10A5',5.5,8.9],
    ['Đặng Khánh Linh','10.3','',null,null],['Đào Ánh Minh','10.3','10A5',8.75,9.7],['Nguyễn Nhật Minh','10.3','',null,null],
    ['Lê Trà My','10.3','10A7',6.5,6.95],['Vũ Khánh Ngọc','10.3','10A5',8.25,7.8],['Lê Bảo Nguyên','10.3','',null,null],
    ['Vũ Thị Ánh Nguyệt','10.3','10A9',5.1,6.0],['Nguyễn Hải Quân','10.3','10A10',8.25,4.35],['Nguyễn Thị Thanh Thảo','10.3','10A5',7.75,9.1],
    ['Vũ Phương Thảo','10.3','10A7',7.5,4.35],['Nguyễn Thị Thu Trang','10.3','10A10',5.75,5.15],['Nguyễn Thị Yến','10.3','10A7',6.0,4.85],
    ['Vũ Minh Phương','10.3','',null,null],['Vũ Quốc Huy','10.3','',null,null],['Hà Ngọc Bình Minh','10.3','',null,null],
    ['Đỗ Thanh Trúc','10.3','',null,null],['Nguyễn Duy Thịnh','10.3','10A10',7.0,5.85],['Nguyễn Việt Cường','10.3','',null,null],
    ['Nguyễn Hà Anh','10.3','10A7',4.5,3.7]
  ].map(([studentName, groupCode, schoolClass, score1, score2], i) => ({
    id: 'D10-' + (i + 1),
    grade: 10,
    studentName,
    groupCode,
    schoolClass,
    score1,
    score2,
    note: ''
  }));

  // ===== BẢNG ĐIỂM LỚP TRÊN TRƯỜNG (Sheet Điểm cột M-R: 10A5, 10A7, 10A9, 10A10) =====
  // Ghép điểm Đợt 1 (cột M,N) và Đợt 2 (cột P,Q,R) theo tên + lớp
  function buildSchoolScores(schoolClass, exam1Rows, exam2Rows) {
    const map = new Map();
    exam1Rows.forEach(([name, score]) => {
      const key = name.trim().toLowerCase();
      if (!map.has(key)) map.set(key, { studentName: name, schoolClass, exam1: score, exam2: null, note: '' });
      else map.get(key).exam1 = score;
    });
    exam2Rows.forEach(([name, score, note]) => {
      const key = name.trim().toLowerCase();
      if (!map.has(key)) map.set(key, { studentName: name, schoolClass, exam1: null, exam2: score, note: note || '' });
      else {
        const rec = map.get(key);
        if (rec.exam2 === null) rec.exam2 = score;
        if (note) rec.note = rec.note ? rec.note + '; ' + note : note;
      }
    });
    return Array.from(map.values()).map((r, idx) => ({ id: `SC-${schoolClass}-${idx + 1}`, ...r }));
  }

  const SCHOOL_SCORES = [
    ...buildSchoolScores('10A5', [
      ['Nguyễn Ngọc Huyền',10],['Dương Thị Thanh Hường',10],['Hoàng Thùy Trinh',9.5],['Hoàng Thanh Mai',9.25],
      ['Dương Thuý Lan',9.25],['Lê Hương Quỳnh',9],['Đào Ánh Minh',8.75],['Hà Thị Thúy Nga',8.75],
      ['Nguyễn Hoàng Long',8.75],['Lê Như Quỳnh',8.75],['Khổng Minh Hảo',8.5],['Nguyễn Bích Hồng',8.5],
      ['Nguyễn Như Ngọc',8.5],['Vũ Khánh Ngọc',8.25],['Nguyễn Ngọc Giang',8.25],['Hà Đức Văn',8.25],
      ['Đỗ Hạ Vy',8],['Nguyễn Tiến Đạt',7.75],['Hà Vũ Khánh Linh',7.75],['Lê Gia Linh',7.75],
      ['Lê Kiều Linh',7.75],['Hoàng Thị Ngọc Anh',7.75],['Lâm Yến Nhi',7.75],['Nguyễn Thị Thanh Thảo',7.75],
      ['Hà Phương Trang',7.75],['Hà Phương Linh',7.75],['Lê Minh Phương',7.5],['Nguyễn Thị Thanh Hân',7.5],
      ['Đỗ Thuỳ Linh',7.25],['Nguyễn Trung Hiếu',7.25],['Nguyễn Thị Ánh',7.25],['Lê Ngọc Lan',7],
      ['Khổng Thanh Thư',7],['Lê Minh Hằng',6.85],['Nguyễn Gia Hân',6.5],['Hà Thúy Nga',6.5],
      ['Nguyễn Thị Yến Nhi',6.25],['Dương Kiều Trang',6.25],['Phùng Yến Nhi',6],['Nguyễn Thị Huyền Trang',6],
      ['Nguyễn Phương Vy',5.75],['Trần Thùy Dương',5.75],['Hà Trần Thúy Lan',5.5],['Hà Nhật Minh Vi',4.5],['Vũ Chiêu Khang',0]
    ], [
      ['Nguyễn Bích Hồng',10],['Nguyễn Ngọc Huyền',9.7],['Vũ Chiêu Khang',9.7],['Lê Ngọc Lan',9.7],
      ['Đào Ánh Minh',9.7],['Lê Hương Quỳnh',9.7],['Lê Như Quỳnh',9.5],['Khổng Minh Hảo',9.4],
      ['Dương Thị Thanh Hường',9.4],['Lê Kiều Linh',9.4],['Hoàng Thanh Mai',9.4],['Dương Thuý Lan',9.4],
      ['Nguyễn Hoàng Long',9.2],['Đỗ Hạ Vy',9.2],['Hoàng Thị Ngọc Anh',9.2],['Hà Phương Linh',9.1],
      ['Nguyễn Thị Thanh Thảo',9.1],['Nguyễn Ngọc Giang',9],['Nguyễn Thị Thanh Hân',8.9],['Hà Trần Thúy Lan',8.9],
      ['Lâm Yến Nhi',8.9],['Nguyễn Phương Vy',8.75],['Nguyễn Thị Ánh',8.7],['Nguyễn Gia Hân',8.7],
      ['Nguyễn Thị Yến Nhi',8.7],['Lê Gia Linh',8.6],['Lê Minh Hằng',8.45],['Hà Thị Thúy Nga',8.2],
      ['Nguyễn Như Ngọc',8.2],['Hà Phương Trang',8.2],['Dương Kiều Trang',8.15],['Hà Đức Văn',8.15],
      ['Đỗ Thuỳ Linh',8.1],['Nguyễn Trung Hiếu',7.9],['Vũ Khánh Ngọc',7.8],['Nguyễn Thị Huyền Trang',7.7],
      ['Khổng Thanh Thư',7.6],['Hà Nhật Minh Vi',7.6],['Hà Thúy Nga',7.5],['Hoàng Thùy Trinh',7.5],
      ['Nguyễn Tiến Đạt',7.3],['Lê Minh Phương',7],['Trần Thùy Dương',5.9],['Phùng Yến Nhi',5.9],['Hà Vũ Khánh Linh',5.4]
    ]),
    ...buildSchoolScores('10A7', [
      ['Nguyễn Thành Lộc',9.25],['Khổng Thị Trà My',9],['Nguyễn Đỗ Khánh Huyền',8],['Dương Thị Huyền Ngọc',8],
      ['Khổng Văn Trường',8],['Vũ Anh Đức',7.5],['Vũ Phương Thảo',7.5],['Nguyễn Phương Phương',7.25],
      ['Hoàng Xuân Chí',7.25],['Nguyễn Thị Anh Chúc',7.1],['Nguyễn Công Đạt',7],['Trần Hải Yến',7],
      ['Hà Vy',7],['Nguyễn Thị Khánh Huyền',7],['Nguyễn Trung Kiên',7],['Cao Thị Thùy Dương',6.95],
      ['Nguyễn Phương Vy',6.75],['Lê Vũ Khánh Huyền',6.75],['Nguyễn Trà My',6.75],['Lê Trà My',6.5],
      ['Trần Thị Ánh Ngọc',6.5],['Lê Anh Quang',6.5],['Lê Hồng Ngọc',6.25],['Trần Uyên Linh',6.25],
      ['Lê Việt Thắng',6.2],['Phạm Quỳnh Như',6.1],['Nguyễn Trường Giang',6],['Nguyễn Thị Yến',6],
      ['Lê Ngọc Hà',5.75],['Hà Bảo Châu',5.6],['Phùng Thu Hiền',5.25],['Nguyễn Hân Nhi',5.25],
      ['Cao Bảo Duy',5],['Vũ Đức Nghị',5],['Nguyễn Thùy Dương',4.7],['Vũ Quỳnh Anh',4.6],
      ['Phan Thị Trà My',4.5],['Nguyễn Hà Anh',4.5],['Nguyễn Ngọc Bình Minh',4.5],['Nguyễn Quốc Đạt',4.45],
      ['Nguyễn Ngọc Diệu Linh',4.25],['Nguyễn Thị Giang',4],['Hà Nhật Lan Anh',3.95],['Nguyễn Khánh Ly',3.6],
      ['Nguyễn Thị Hà',3.6],['Nguyễn Tuyết Nhi',3.35],['Nguyễn Trương Hoài Nam',2.6]
    ], [
      ['Nguyễn Thành Lộc',8.7],['Nguyễn Phương Phương',8.6],['Lê Vũ Khánh Huyền',8.4],['Nguyễn Thị Khánh Huyền',8.4],
      ['Nguyễn Trung Kiên',8.4],['Nguyễn Phương Vy',8.4],['Lê Ngọc Hà',8],['Hoàng Xuân Chí',7.9],
      ['Cao Thị Thùy Dương',7.9],['Hà Nhật Lan Anh',7.6],['Trần Hải Yến',7.6],['Hà Vy',7.3],
      ['Hà Bảo Châu',7.1],['Lê Việt Thắng',7.1],['Lê Trà My',6.95],['Dương Thị Huyền Ngọc',6.9],
      ['Vũ Anh Đức',6.5],['Cao Bảo Duy',6.3],['Khổng Thị Trà My',6.3],['Phạm Quỳnh Như',6.25],
      ['Lê Anh Quang',6.2],['Nguyễn Trà My',5.9],['Vũ Quỳnh Anh',5.85],['Nguyễn Tuyết Nhi',5.8],
      ['Khổng Văn Trường',5.7],['Lê Hồng Ngọc',5.65],['Nguyễn Hân Nhi',5.65],['Trần Thị Ánh Ngọc',5.4],
      ['Nguyễn Khánh Ly',5.1],['Nguyễn Thị Yến',4.85],['Phan Thị Trà My',4.7],['Nguyễn Thùy Dương',4.65],
      ['Nguyễn Đỗ Khánh Huyền',4.6],['Nguyễn Thị Hà',4.4],['Trần Uyên Linh',4.4],['Vũ Phương Thảo',4.35],
      ['Nguyễn Ngọc Diệu Linh',4.3],['Nguyễn Thị Anh Chúc',4.15],['Nguyễn Ngọc Bình Minh',4.1],['Nguyễn Công Đạt',3.8],
      ['Nguyễn Thị Giang',3.75],['Nguyễn Hà Anh',3.7],['Nguyễn Trường Giang',3.7],['Nguyễn Quốc Đạt',3.6],
      ['Phùng Thu Hiền',3.5],['Vũ Đức Nghị',3.5],['Nguyễn Trương Hoài Nam',null]
    ]),
    ...buildSchoolScores('10A9', [
      ['Cao Khánh Huyền',8.25],['Tạ Thị Hồng Vân',8],['Nguyễn Thị Ngọc Thoa',8],['Lê Thị Thanh Hiền',7.6],
      ['Hoàng Văn Hùng',7.5],['Đỗ Minh Toàn',7.5],['Nguyễn Kim Ngân',6.75],['Vũ Thị Hồng Duyên',6.75],
      ['Hà Kiều Oanh',6.25],['Hà Trọng Tuyên',6.25],['Phan Tiến Dũng',6.1],['Nguyễn Dương Hà Trang',6.1],
      ['Dương Văn Đồng',6],['Lê Thị Khánh Linh',6],['Nguyễn Hà Phương',6],['Nguyễn Thanh Thảo',6],
      ['Nguyễn Xuân Bắc',6],['Trần Thị Hồng Ngọc',5.75],['Dương Thị Trà My',5.75],['Vũ Hoàng Huy',5.6],
      ['Nguyễn Minh Hiếu',5.5],['Nguyễn Hà Vy',5.5],['Đặng Hồng Thái',5.35],['Nguyễn Như Quỳnh',5.35],
      ['Hoàng Bảo Châu',5.25],['Dương Tuấn Hưng',5.25],['Đặng Thùy Linh',5.25],['Nguyễn Văn Khoa',5.1],
      ['Vũ Thị Ánh Nguyệt',5.1],['Nguyễn Minh Nhật',5],['Nguyễn Tiến Cường',5],['Nguyễn Gia Hưng',4.85],
      ['Vũ Ngọc Khôi',4.75],['Trần Quốc Toàn',4.6],['Lê Thu Hà',4.5],['Nguyễn Ngọc Khánh Ly',4.5],
      ['Vũ Hương Giang',4.5],['Nguyễn Thị Tú Uyên',4],['Nguyễn Anh Kiệt',3.95],['Vũ Anh Thư',3.6],
      ['Nguyễn Thị Phương Nhi',3.35],['Phạm Hoài Anh',3.25],['Hà Thị Yến Vy',3],['Hà Thị Thu Hường',2.85],
      ['Nguyễn Minh Châu',null],['Hoàng Đình Kiên',null]
    ], [
      ['Lê Thu Hà',7],['Vũ Hương Giang',6.4],['Tạ Thị Hồng Vân',6.4],['Trần Quốc Toàn',6.2],
      ['Nguyễn Kim Ngân',6],['Vũ Thị Ánh Nguyệt',6],['Nguyễn Ngọc Khánh Ly',5.8],['Nguyễn Như Quỳnh',5.2],
      ['Nguyễn Dương Hà Trang',5],['Hà Trọng Tuyên',4.8],['Nguyễn Minh Hiếu',4.65],['Nguyễn Thanh Thảo',4.6],
      ['Đỗ Minh Toàn',4.55],['Dương Văn Đồng',4.4],['Nguyễn Minh Châu',4.3],['Vũ Hoàng Huy',4.3],
      ['Hà Thị Thu Hường',4.3],['Hoàng Văn Hùng',4.2],['Nguyễn Minh Nhật',4.2],['Nguyễn Tiến Cường',4.05],
      ['Nguyễn Văn Khoa',4],['Hoàng Đình Kiên',3.95],['Vũ Ngọc Khôi',3.9],['Nguyễn Gia Hưng',3.8],
      ['Vũ Anh Thư',3.75,'Sai SBD'],['Nguyễn Thị Ngọc Thoa',3.65],['Nguyễn Thị Tú Uyên',3.65],
      ['Nguyễn Hà Vy',3.65,'Sai SBD'],['Hà Kiều Oanh',3.5],['Dương Tuấn Hưng',3.45],['Dương Thị Trà My',3.45],
      ['Lê Thị Khánh Linh',3.4],['Cao Khánh Huyền',3.2],['Nguyễn Thị Phương Nhi',3.2,'Sai SBD'],
      ['Phạm Hoài Anh',3.05],['Hà Thị Yến Vy',3],['Đặng Hồng Thái',2.9],['Lê Thị Thanh Hiền',2.85],
      ['Nguyễn Anh Kiệt',2.75,'Sai SBD'],['Trần Thị Hồng Ngọc',2.7],['Vũ Thị Hồng Duyên',2.5],
      ['Hoàng Bảo Châu',2.15,'Sai SBD'],['Đặng Thùy Linh',2],['Nguyễn Xuân Bắc',null,'Không có mã đề'],
      ['Phan Tiến Dũng',null,'Không có mã đề'],['Nguyễn Hà Phương',null,'Không có mã đề']
    ]),
    ...buildSchoolScores('10A10', [
      ['Hoàng Linh Đan',9.25],['Đỗ Hoàng Hải',9.25],['Nguyễn Tuấn Anh',9],['Nguyễn Đức Tùng',9],
      ['Nguyễn Hải Quân',8.25],['Dương Ngọc Lan',7.75],['Nguyễn Văn Duy',7.5],['Nguyễn Đăng Học',7.5],
      ['Hà Minh Tùng',7.5],['Nguyễn Đăng Khoa',7.5],['Nguyễn Mạnh Đức',7],['Nguyễn Thị Kiều Trang',7],
      ['Nguyễn Thị Hải Yến',7],['Nguyễn Duy Thịnh',7],['Nguyễn Trần Tiến Bình',6.75],['Vũ Tuấn Minh',6.75],
      ['Lê Hào Quang',6.75],['Hà Thị Hoa',6.6],['Nguyễn Duy Mạnh',6.5],['Khổng A Na',6.5],
      ['Liêu Dương Công Hậu',6.25],['Bùi Minh Nhật',6.25],['Nguyễn Thanh Bình',6.25],['Hà Đức Hiếu',5.95],
      ['Khổng Thị Thu Hằng',5.75],['Hà Mạnh Huy',5.75],['Trịnh Minh Nhật',5.75],['Nguyễn Hải Dương',5.75],
      ['Hoàng Minh Đăng',5.75],['Nguyễn Đăng Trường',5.75],['Nguyễn Thị Thu Trang',5.75],
      ['Nguyễn Hoàng Anh',5.5],['Đào Thị Thanh Bình',5.5],['Nguyễn Tiến Dương',5.5],['Nguyễn Hà Thanh',5.25],
      ['Hà Ngọc Hiếu',5.25],['La Văn Mạnh',5],['Hà Quang Vinh',5],['Nguyễn Thị Quyên',4.25],
      ['Hà Thị Mến Thương',3.75],['Nguyễn Thùy Dung',3.5],['Trần Hồng Anh',null],['Nguyễn Thế Long',null]
    ], [
      ['Hoàng Linh Đan',8.1],['Hà Minh Tùng',6.2],['Đỗ Hoàng Hải',5.9],['Nguyễn Thị Kiều Trang',5.9],
      ['Nguyễn Duy Thịnh',5.85],['Nguyễn Thị Thu Trang',5.15],['Nguyễn Tuấn Anh',5.1],['Nguyễn Thị Hải Yến',5.05],
      ['Dương Ngọc Lan',5],['Nguyễn Trần Tiến Bình',4.9],['Trần Hồng Anh',4.55],['Hà Đức Hiếu',4.55],
      ['Nguyễn Thùy Dung',4.5],['La Văn Mạnh',4.35],['Trịnh Minh Nhật',4.35],['Nguyễn Hải Quân',4.35],
      ['Hà Mạnh Huy',4.3],['Nguyễn Đăng Khoa',4.25],['Lê Hào Quang',4.2],['Nguyễn Thanh Bình',4.1],
      ['Hoàng Minh Đăng',4.1],['Hà Ngọc Hiếu',4.1],['Khổng A Na',3.95],['Nguyễn Mạnh Đức',3.8],
      ['Liêu Dương Công Hậu',3.8],['Nguyễn Hà Thanh',3.7],['Hà Thị Hoa',3.65],['Nguyễn Đức Tùng',3.45,'Sai SBD'],
      ['Bùi Minh Nhật',3.3],['Hà Thị Mến Thương',3.3],['Nguyễn Hải Dương',3.25],['Nguyễn Đăng Trường',3.2],
      ['Nguyễn Đăng Học',3.05],['Nguyễn Tiến Dương',2.9],['Vũ Tuấn Minh',2.9],['Nguyễn Thị Quyên',2.35,'Sai SBD'],
      ['Khổng Thị Thu Hằng',2.3],['Nguyễn Văn Duy',2.2],['Nguyễn Hoàng Anh',2.1,'Sai SBD'],
      ['Hà Quang Vinh',1.7],['Đào Thị Thanh Bình',null],['Nguyễn Duy Mạnh',null,'Không có mã đề']
    ])
  ];

  const DRIVE_LINKS = [
    { id: 'drv-1', label: 'Thư mục Google Drive 1 (HÈ 26)', url: 'https://drive.google.com/drive/folders/1bQJ6DxvO8nEShuwCDyqbEYG18z_DsdyP?usp=sharing' },
    { id: 'drv-2', label: 'Thư mục Google Drive 2 (HÈ 26)', url: 'https://drive.google.com/drive/folders/1-ZUrOKCTx111C3v23RyY2W9r1yS29Rag?usp=sharing' },
    { id: 'drv-3', label: 'Thư mục Google Drive 3 (HÈ 26)', url: 'https://drive.google.com/drive/folders/1fcDK17kcGcPKVezUQS416s3kXEPW8yBD?usp=sharing' }
  ];

  global.SEED_DATA = {
    version: '1.0.0',
    termName: '2026–2027',
    groups: GROUPS,
    students: STUDENTS,
    sessions: SESSIONS,
    scores: [...SCORES_12, ...SCORES_10],
    schoolScores: SCHOOL_SCORES,
    driveLinks: DRIVE_LINKS
  };
})(window);
