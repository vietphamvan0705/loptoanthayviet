// Xuất & Nhập Excel (.xlsx) hỗ trợ nhiều đợt thu động và ẩn doanh thu với Trợ giảng
(function (global) {
  function exportWorkbook(groupCodeFilter) {
    if (!global.XLSX) {
      global.UI.showToast('Chưa tải được thư viện Excel (cần có mạng để tải SheetJS).', 'error');
      return;
    }
    const XLSX = global.XLSX;
    const wb = XLSX.utils.book_new();
    const canRevenue = global.Store.canViewRevenue();
    const data = global.Store.data;
    const periods = groupCodeFilter
      ? global.Store.getGroupPeriods(groupCodeFilter)
      : (data.periods || []);
    const targetStudents = groupCodeFilter
      ? data.students.filter((s) => s.groupCode === groupCodeFilter)
      : data.students;
    const targetSessions = groupCodeFilter
      ? data.sessions.filter((s) => s.groupCode === groupCodeFilter)
      : data.sessions;
    const targetScores = groupCodeFilter
      ? data.scores.filter((s) => s.groupCode === groupCodeFilter)
      : data.scores;

    // 1. Sheet Học sinh & Học phí (đủ ngày vào học, số buổi, phải đóng, còn thiếu & các đợt thu)
    const studentRows = targetStudents.map((s, idx) => {
      const sum = global.Store.getStudentTuitionSummary(s);
      const row = {
        'STT': idx + 1,
        'Mã HS': s.studentCode || '',
        'Họ tên': s.fullName,
        'Khối': s.grade,
        'Nhóm': s.groupCode,
        'Lớp trường': s.schoolClass || '',
        'Trường': s.school || '',
        'Địa chỉ': s.address || '',
        'Zalo HS': s.studentPhone || '',
        'Họ tên Bố': s.fatherName || '',
        'Zalo Bố': s.fatherPhone || s.phone1 || '',
        'Họ tên Mẹ': s.motherName || '',
        'Zalo Mẹ': s.motherPhone || s.phone2 || '',
        'Người bảo hộ': s.guardianName || '',
        'Zalo Người bảo hộ': s.guardianPhone || '',
        'Trạng thái': s.status === 'active' ? 'Đang học' : 'Đã nghỉ',
        'Ngày nhập học': sum.startDate || '',
        'Ngày sinh': s.birthday || s.dob || '',
        'Số buổi đã học': sum.attendedSessions,
        'Số buổi vắng': sum.absentCount + sum.excusedCount,
        'Cách tính tiền': sum.feeMode === 'group' ? 'Theo nhóm' : sum.feeMode === 'custom_rate' ? 'Đơn giá riêng' : sum.feeMode === 'fixed' ? 'Trọn gói' : 'Miễn phí',
        'Ưu đãi HP': sum.discountSaved > 0 ? `${sum.discountPercent > 0 ? `-${sum.discountPercent}% ` : ''}${sum.discountAmount > 0 ? `-${sum.discountAmount}đ ` : ''}${sum.discountReason ? `(${sum.discountReason})` : ''}`.trim() : '',
        'HP theo buổi (VNĐ)': sum.expectedTotal,
        'HP dự thu đợt (VNĐ)': sum.expectedByPeriods,
        'Đã nộp Học phí (VNĐ)': sum.tuitionPaid,
        'Photo & Phí khác (VNĐ)': sum.extraPaid,
        'Tổng đã nộp (VNĐ)': sum.paidTotal,
        'Thiếu theo buổi (VNĐ)': sum.remaining,
        'Thiếu theo đợt (VNĐ)': sum.remainingByPeriods
      };
      periods.forEach((p) => {
        const pay = global.Store.getStudentPayment(s, p.id);
        const colName = groupCodeFilter ? global.Store.getGroupPeriodName(groupCodeFilter, p) : p.name;
        const enabled = global.Store.isGroupPeriodEnabled(s.groupCode, p);
        row[colName + ' (Tổng)'] = !enabled ? '—' : (pay.exempt ? 'Miễn phí' : (pay.amount || 0));
        if (enabled && (pay.materialFee > 0 || pay.otherFee > 0)) {
          row[colName + ' (Chi tiết)'] = `HP: ${pay.tuitionFee || 0}, Photo: ${pay.materialFee || 0}, Khác: ${pay.otherFee || 0}`;
        }
        row['HT ' + colName] = enabled ? (pay.method || '') : '';
      });
      row['Ghi chú'] = [s.joinedNote, s.transferNote, s.note].filter(Boolean).join(' | ');
      return row;
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(studentRows), 'Hoc_Sinh_Hoc_Phi');

    // 2. Sheet Lịch dạy & Điểm danh
    const sessionRows = targetSessions.map((sess) => {
      const vals = Object.values(sess.attendance || {});
      return {
        'Nhóm': sess.groupCode,
        'Buổi số': sess.sessionNumber,
        'Mã buổi': sess.rawCode,
        'Khung giờ': global.UI.shiftLabel(sess.timeSlot || sess.shift),
        'Ngày': sess.dateStr,
        'Dạy bù': sess.isMakeup ? (sess.makeupNote || 'Có') : '',
        'Có mặt': vals.filter((v) => v === 'present').length,
        'Vắng KP': vals.filter((v) => v === 'absent').length,
        'Có phép': vals.filter((v) => v === 'excused').length,
        'Học bù': vals.filter((v) => v === 'makeup').length
      };
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sessionRows), 'Lich_Day_Diem_Danh');

    // 3. Sheet Bảng điểm
    const scoreRows = targetScores.map((sc, i) => ({
      'STT': i + 1,
      'Khối': sc.grade,
      'Nhóm': sc.groupCode,
      'Họ tên': sc.studentName,
      'Lớp trường': sc.schoolClass || '',
      'Điểm lần 1': sc.score1 ?? '',
      'Điểm lần 2': sc.score2 ?? '',
      'Ghi chú': sc.note || ''
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(scoreRows), 'Bang_Diem');

    // 4. Sheet Tổng hợp doanh thu (CHỈ XUẤT KHI LÀ GIÁO VIÊN)
    if (canRevenue) {
      const stats = global.Store.getStats();
      const summaryRows = stats.byGrade.map((g) => ({
        'Khối': 'Khối ' + g.grade,
        'Tổng HS': g.totalStudents,
        'Đang học': g.active,
        'Đã nghỉ': g.dropped,
        'Tổng thu (VNĐ)': g.total
      }));
      summaryRows.push({
        'Khối': 'TỔNG CỘNG',
        'Tổng HS': stats.totalStudents,
        'Đang học': stats.activeStudents,
        'Đã nghỉ': stats.droppedStudents,
        'Tổng thu (VNĐ)': stats.grandTotal
      });
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Tong_Hop_Doanh_Thu');

      const expenses = global.Store.data.expenses || [];
      if (expenses.length > 0) {
        const expRows = expenses.map((e, i) => ({
          'STT': i + 1,
          'Ngày': e.dateStr || '',
          'Loại chi': e.category || '',
          'Nội dung': e.title || '',
          'Số tiền (VNĐ)': Number(e.amount) || 0,
          'Ghi chú': e.note || ''
        }));
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(expRows), 'Chi_Phi_Lop_Hoc');
      }
    }

    const d = new Date();
    const tag = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const scopeTag = groupCodeFilter ? `Nhom_${groupCodeFilter}_` : '';
    const safeTerm = String(data.termName || '2026-2027').replace(/[^\w\-]+/g, '-');
    XLSX.writeFile(wb, `QuanLyLopHocThem_${scopeTag}${safeTerm}_${tag}.xlsx`);
    global.UI.showToast(groupCodeFilter ? `Đã xuất file Excel nhóm ${groupCodeFilter}!` : 'Đã xuất file Excel toàn bộ!');
  }

  function downloadTemplate() {
    if (!global.XLSX) {
      global.UI.showToast('Chưa tải được thư viện Excel.', 'error');
      return;
    }
    const XLSX = global.XLSX;
    const wb = XLSX.utils.book_new();
    const sample = [
      {
        'Mã HS': '',
        'Họ tên': 'Nguyễn Văn A',
        'Nhóm': '10.1',
        'Lớp trường': '10A5',
        'Trường': 'THPT Sáng Sơn',
        'Địa chỉ': 'Tam Sơn - Sông Lô',
        'Zalo HS': '0912345678',
        'Họ tên Bố': 'Nguyễn Văn B',
        'Zalo Bố': '0987654321',
        'Họ tên Mẹ': 'Trần Thị C',
        'Zalo Mẹ': '0977123456',
        'Người bảo hộ': '',
        'Zalo Người bảo hộ': '',
        'Ngày bắt đầu học': '15/6/2026',
        'Ghi chú': ''
      }
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sample), 'Mau_Nhap_Hoc_Sinh');
    XLSX.writeFile(wb, 'File_Mau_Nhap_Hoc_Sinh.xlsx');
    global.UI.showToast('Đã tải file Excel mẫu!');
  }

  function exportStudentInfoSheet(groupCodeFilter) {
    if (!global.XLSX) {
      global.UI.showToast('Chưa tải được thư viện Excel.', 'error');
      return;
    }
    const XLSX = global.XLSX;
    const wb = XLSX.utils.book_new();
    const list = (global.Store.data.students || [])
      .filter((s) => s.status === 'active' && (!groupCodeFilter || s.groupCode === groupCodeFilter))
      .slice()
      .sort((a, b) => {
        const na = a.fullName.trim().split(/\s+/).pop() || a.fullName;
        const nb = b.fullName.trim().split(/\s+/).pop() || b.fullName;
        return a.groupCode.localeCompare(b.groupCode, 'vi') || na.localeCompare(nb, 'vi') || a.fullName.localeCompare(b.fullName, 'vi');
      });
    const rows = list.map((s) => ({
      'Mã HS': s.studentCode || '',
      'Họ tên': s.fullName || '',
      'Nhóm': s.groupCode || '',
      'Ngày nhập học': s.startDate || '',
      'Ngày sinh': s.birthday || s.dob || '',
      'Lớp trường': s.schoolClass || '',
      'Trường': s.school || '',
      'Địa chỉ': s.address || '',
      'Zalo HS': s.studentPhone || '',
      'Họ tên Bố': s.fatherName || '',
      'Zalo Bố': s.fatherPhone || s.phone1 || '',
      'Họ tên Mẹ': s.motherName || '',
      'Zalo Mẹ': s.motherPhone || s.phone2 || '',
      'Người bảo hộ': s.guardianName || '',
      'Zalo Người bảo hộ': s.guardianPhone || '',
      'Ghi chú': s.note || ''
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Bo_Sung_Thong_Tin_HS');
    const d = new Date();
    const tag = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const scope = groupCodeFilter ? `Nhom_${groupCodeFilter}_` : 'TatCa_';
    XLSX.writeFile(wb, `BoSungThongTinHS_${scope}${tag}.xlsx`);
    global.UI.showToast(groupCodeFilter ? `Đã xuất file bổ sung thông tin HS nhóm ${groupCodeFilter}!` : 'Đã xuất file bổ sung thông tin toàn bộ HS!');
  }

  function importStudentsFromFile(file, defaultGroupCode) {
    if (!global.XLSX) {
      global.UI.showToast('Chưa tải được thư viện Excel.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const wb = global.XLSX.read(new Uint8Array(e.target.result), { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = global.XLSX.utils.sheet_to_json(ws, { defval: '' });
        let added = 0;
        let updated = 0;
        rows.forEach((r) => {
          const fullName = String(r['Họ tên'] || r['Ho ten'] || r['Tên'] || '').trim();
          const studentCode = String(r['Mã HS'] || r['Ma HS'] || '').trim();
          if (!fullName && !studentCode) return;
          const groupCode = String(r['Nhóm'] || r['Nhom'] || defaultGroupCode || global.Store.data.groups[0]?.code || '10.1').trim();
          const patch = {
            studentCode,
            fullName,
            groupCode,
            schoolClass: String(r['Lớp trường'] || r['Lớp'] || '').trim(),
            school: String(r['Trường'] || '').trim(),
            address: String(r['Địa chỉ'] || '').trim(),
            studentPhone: String(r['Zalo HS'] || r['SĐT HS'] || '').trim(),
            fatherName: String(r['Họ tên Bố'] || '').trim(),
            fatherPhone: String(r['Zalo Bố'] || r['SĐT Bố'] || r['SĐT 1'] || r['SĐT'] || '').trim(),
            motherName: String(r['Họ tên Mẹ'] || '').trim(),
            motherPhone: String(r['Zalo Mẹ'] || r['SĐT Mẹ'] || r['SĐT 2'] || '').trim(),
            guardianName: String(r['Người bảo hộ'] || '').trim(),
            guardianPhone: String(r['Zalo Người bảo hộ'] || '').trim(),
            startDate: String(r['Ngày nhập học'] || r['Ngày bắt đầu học'] || '').trim() || undefined,
            birthday: String(r['Ngày sinh'] || r['Sinh nhật'] || '').trim() || undefined,
            note: String(r['Ghi chú'] || '').trim()
          };
          // Ưu tiên khớp chính xác theo Mã HS trước để tránh nhầm học sinh trùng tên
          let existing = null;
          if (studentCode) {
            existing = global.Store.data.students.find(
              (s) => String(s.studentCode || '').trim().toUpperCase() === studentCode.toUpperCase()
            );
          }
          if (!existing && fullName) {
            existing = global.Store.data.students.find(
              (s) => s.fullName.trim().toLowerCase() === fullName.toLowerCase() && s.groupCode === groupCode
            );
          }
          if (existing) {
            const cleanPatch = {};
            Object.keys(patch).forEach((k) => { if (patch[k]) cleanPatch[k] = patch[k]; });
            global.Store.updateStudent(existing.id, cleanPatch);
            updated++;
          } else if (fullName) {
            global.Store.addStudent(patch);
            added++;
          }
        });
        global.UI.showToast(`Nhập Excel xong: thêm mới ${added} HS, cập nhật ${updated} HS.`);
      } catch (err) {
        console.error(err);
        global.UI.showToast('Không đọc được file Excel. Hãy kiểm tra lại định dạng .xlsx.', 'error');
      }
    };
    reader.readAsArrayBuffer(file);
  }

  global.ExcelIO = { exportWorkbook, downloadTemplate, exportStudentInfoSheet, importStudentsFromFile };
})(window);
