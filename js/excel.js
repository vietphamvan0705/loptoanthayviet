// Xuất & Nhập Excel (.xlsx) hỗ trợ nhiều đợt thu động và ẩn doanh thu với Trợ giảng
(function (global) {
  function safeSheetName(raw) {
    return String(raw || 'Sheet').replace(/[\\\/\?\*\[\]\:]/g, '_').slice(0, 31);
  }

  function formatDateVN(d) {
    return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
  }

  // Xây dựng sheet ExcelJS căn chỉnh đẹp chuẩn in A4 ngang
  function buildStyledSheet(wb, name, title, subtitle, columns, rows, opts = {}) {
    const ws = wb.addWorksheet(safeSheetName(name), {
      views: [{ state: 'frozen', ySplit: 4 }],
      pageSetup: {
        paperSize: 9, // A4
        orientation: 'landscape',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
        margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 }
      }
    });

    const colCount = Math.max(1, columns.length);
    const thinBorder = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
    };

    ws.mergeCells(1, 1, 1, colCount);
    const r1 = ws.getRow(1);
    r1.height = 30;
    const c1 = ws.getCell(1, 1);
    c1.value = title;
    c1.font = { name: 'Arial', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
    c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
    c1.alignment = { vertical: 'middle', horizontal: 'center' };

    ws.mergeCells(2, 1, 2, colCount);
    const r2 = ws.getRow(2);
    r2.height = 20;
    const c2 = ws.getCell(2, 1);
    c2.value = subtitle;
    c2.font = { name: 'Arial', size: 10, italic: true, color: { argb: 'FF334155' } };
    c2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF6FF' } };
    c2.alignment = { vertical: 'middle', horizontal: 'center' };

    ws.getRow(3).height = 6;

    const headerRow = ws.getRow(4);
    headerRow.height = 26;
    columns.forEach((col, i) => {
      const cell = headerRow.getCell(i + 1);
      cell.value = col.header;
      cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF312E81' } };
      cell.alignment = { vertical: 'middle', horizontal: col.align || 'center', wrapText: true };
      cell.border = thinBorder;
    });

    rows.forEach((rowObj, rIdx) => {
      const row = ws.getRow(5 + rIdx);
      row.height = 21;
      const isTotal = !!rowObj._isTotal;
      const isAlt = !isTotal && (rIdx % 2 === 1);
      columns.forEach((col, cIdx) => {
        const cell = row.getCell(cIdx + 1);
        const val = rowObj[col.key];
        cell.value = val === undefined || val === null ? '' : val;
        cell.font = {
          name: 'Arial',
          size: 10,
          bold: isTotal || !!col.bold,
          color: {
            argb: isTotal
              ? 'FF1E3A8A'
              : (col.highlightNeg && Number(val) > 0)
                ? 'FFBE123C'
                : (col.highlightPos && Number(val) > 0)
                  ? 'FF047857'
                  : 'FF0F172A'
          }
        };
        if (isTotal) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E7FF' } };
        } else if (isAlt) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
        }
        if (col.numFmt && typeof val === 'number') {
          cell.numFmt = col.numFmt;
        }
        cell.alignment = { vertical: 'middle', horizontal: col.align || (typeof val === 'number' ? 'right' : 'left'), wrapText: !!col.wrap };
        cell.border = thinBorder;
      });
    });

    columns.forEach((col, cIdx) => {
      let maxLen = String(col.header || '').length;
      rows.forEach((r) => {
        const raw = r[col.key];
        const s = typeof raw === 'number' ? raw.toLocaleString('vi-VN') : String(raw || '');
        if (s.length > maxLen) maxLen = s.length;
      });
      const minW = col.minWidth || 8;
      const maxW = col.maxWidth || 34;
      ws.getColumn(cIdx + 1).width = Math.min(maxW, Math.max(minW, maxLen + 3));
    });

    if (opts.autoFilter !== false && rows.length > 0) {
      ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + rows.length, column: colCount } };
    }
    return ws;
  }

  async function downloadExcelJsWorkbook(wb, filename) {
    const buffer = await wb.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function exportWorkbook(groupCodeFilter) {
    const data = global.Store.data;
    const canRevenue = global.Store.canViewRevenue();
    const d = new Date();
    const todayVN = formatDateVN(d);
    const tag = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const scopeTag = groupCodeFilter ? `Nhom ${groupCodeFilter} - ` : '';
    const safeTerm = String(data.termName || '2026-2027').replace(/[^\w\-]+/g, '-');
    const filename = `Quan ly lop hoc them - ${scopeTag}${safeTerm} - ${tag}.xlsx`;

    if (global.ExcelJS) {
      try {
        const wb = new global.ExcelJS.Workbook();
        wb.creator = (global.Store && global.Store.getReceiptBrandName ? global.Store.getReceiptBrandName() : 'TOÁN THẦY VIỆT');
        wb.created = d;

        const targetGroups = groupCodeFilter
          ? (data.groups || []).filter((g) => g.code === groupCodeFilter)
          : (data.groups || []);

        if (!groupCodeFilter) {
          const stats = global.Store.getStats();
          const ovCols = [
            { header: 'STT', key: 'stt', align: 'center', minWidth: 6 },
            { header: 'Nhóm lớp', key: 'name', bold: true, minWidth: 16 },
            { header: 'Lịch cố định', key: 'tkb', minWidth: 24 },
            { header: 'Đang học', key: 'active', align: 'center', minWidth: 10 },
            { header: 'Đã nghỉ', key: 'dropped', align: 'center', minWidth: 9 },
            { header: 'Buổi đã dạy', key: 'taught', align: 'center', minWidth: 12 },
            { header: 'Đơn giá/buổi', key: 'price', align: 'right', numFmt: '#,##0', minWidth: 14 },
            { header: 'HS thiếu HP', key: 'unpaid', align: 'center', highlightNeg: true, minWidth: 12 }
          ];
          if (canRevenue) {
            ovCols.push(
              { header: 'Thực thu (VNĐ)', key: 'collected', align: 'right', numFmt: '#,##0', highlightPos: true, minWidth: 16 },
              { header: 'Còn thiếu (VNĐ)', key: 'debt', align: 'right', numFmt: '#,##0', highlightNeg: true, minWidth: 16 }
            );
          }
          const ovRows = (stats.byGroup || []).map((row, idx) => {
            const gSessions = (data.sessions || []).filter((s) => s.groupCode === row.group.code).length;
            const gDropped = (data.students || []).filter((s) => s.groupCode === row.group.code && s.status === 'dropped').length;
            const gCollected = canRevenue
              ? (data.students || []).filter((s) => s.groupCode === row.group.code).reduce((a, s) => a + global.Store.getStudentTotalPaid(s), 0)
              : 0;
            return {
              stt: idx + 1,
              name: row.group.name,
              tkb: row.group.scheduleLabel || '',
              active: row.activeCount,
              dropped: gDropped,
              taught: gSessions,
              price: Number(row.group.pricePerSession) || 0,
              unpaid: row.unpaidCount,
              collected: gCollected,
              debt: Number(row.remainingDebt) || 0
            };
          });
          ovRows.push({
            _isTotal: true,
            stt: '',
            name: 'TỔNG CỘNG',
            tkb: `${targetGroups.length} nhóm lớp`,
            active: stats.activeStudents,
            dropped: stats.droppedStudents,
            taught: stats.totalSessions,
            price: '',
            unpaid: stats.unpaidStudentsCount,
            collected: canRevenue ? stats.grandTotal : '',
            debt: canRevenue ? stats.totalRemainingDebt : ''
          });
          buildStyledSheet(
            wb,
            'Tong_Hop',
            `BÁO CÁO TỔNG HỢP LỚP HỌC THÊM — NĂM HỌC ${data.termName}`,
            `Ngày xuất: ${todayVN}  ·  Tổng ${stats.activeStudents} học sinh đang học trên ${targetGroups.length} nhóm lớp`,
            ovCols,
            ovRows
          );
        }

        // Mỗi nhóm 1 sheet riêng, căn chỉnh đẹp chuẩn A4
        targetGroups.forEach((grp) => {
          const grpPeriods = global.Store.getGroupPeriods(grp.code);
          const grpStudents = (data.students || [])
            .filter((s) => s.groupCode === grp.code)
            .sort((a, b) => {
              if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
              const na = a.fullName.trim().split(/\s+/).pop() || a.fullName;
              const nb = b.fullName.trim().split(/\s+/).pop() || b.fullName;
              return na.localeCompare(nb, 'vi') || a.fullName.localeCompare(b.fullName, 'vi');
            });

          const cols = [
            { header: 'STT', key: 'stt', align: 'center', minWidth: 6 },
            { header: 'Mã HS', key: 'code', align: 'center', minWidth: 10 },
            { header: 'Họ tên học sinh', key: 'name', bold: true, minWidth: 22 },
            { header: 'Trạng thái', key: 'status', align: 'center', minWidth: 11 },
            { header: 'Ngày nhập học', key: 'startDate', align: 'center', minWidth: 13 },
            { header: 'Đã học', key: 'attended', align: 'center', minWidth: 9 },
            { header: 'Vắng', key: 'absent', align: 'center', minWidth: 8 },
            { header: 'Ưu đãi HP', key: 'discount', minWidth: 14 },
            { header: 'HP theo buổi', key: 'expSess', align: 'right', numFmt: '#,##0', minWidth: 14 },
            { header: 'HP dự thu đợt', key: 'expPer', align: 'right', numFmt: '#,##0', minWidth: 14 },
            { header: 'Tổng đã nộp', key: 'paid', align: 'right', numFmt: '#,##0', highlightPos: true, minWidth: 14 },
            { header: 'Còn thiếu', key: 'remain', align: 'right', numFmt: '#,##0', highlightNeg: true, minWidth: 14 }
          ];
          grpPeriods.forEach((p) => {
            const pName = global.Store.getGroupPeriodName(grp.code, p);
            cols.push({ header: pName, key: 'p_' + p.id, align: 'right', numFmt: '#,##0', minWidth: 13 });
          });
          cols.push(
            { header: 'Zalo HS / PH', key: 'phone', minWidth: 14 },
            { header: 'Ghi chú', key: 'note', minWidth: 18, wrap: true }
          );

          let sumExpSess = 0, sumExpPer = 0, sumPaid = 0, sumRemain = 0;
          const rows = grpStudents.map((s, idx) => {
            const sum = global.Store.getStudentTuitionSummary(s);
            sumExpSess += Number(sum.expectedTotal) || 0;
            sumExpPer += Number(sum.expectedByPeriods) || 0;
            sumPaid += Number(sum.paidTotal) || 0;
            const remByPer = s.status === 'active' ? Math.max(0, Number(sum.remainingByPeriods) || 0) : 0;
            if (remByPer > 0) sumRemain += remByPer;
            const r = {
              stt: idx + 1,
              code: s.studentCode || '',
              name: s.fullName,
              status: s.status === 'active' ? 'Đang học' : 'Đã nghỉ',
              startDate: sum.startDate || '',
              attended: sum.attendedSessions,
              absent: sum.absentCount + sum.excusedCount,
              discount: sum.discountSaved > 0 ? `${sum.discountPercent > 0 ? `-${sum.discountPercent}% ` : ''}${sum.discountAmount > 0 ? `-${sum.discountAmount}đ ` : ''}${sum.discountReason ? `(${sum.discountReason})` : ''}`.trim() : '',
              expSess: sum.expectedTotal,
              expPer: sum.expectedByPeriods,
              paid: sum.paidTotal,
              remain: remByPer,
              phone: s.studentPhone || s.fatherPhone || s.motherPhone || s.phone1 || '',
              note: [s.joinedNote, s.transferNote, s.note].filter(Boolean).join(' | ')
            };
            grpPeriods.forEach((p) => {
              const pay = global.Store.getStudentPayment(s, p.id);
              r['p_' + p.id] = pay.exempt ? 'Miễn phí' : (Number(pay.amount) || 0);
            });
            return r;
          });
          if (canRevenue && rows.length > 0) {
            const totRow = {
              _isTotal: true,
              stt: '',
              code: '',
              name: `TỔNG NHÓM ${grp.code} (${grpStudents.filter((s) => s.status === 'active').length} đang học)`,
              status: '',
              startDate: '',
              attended: '',
              absent: '',
              discount: '',
              expSess: sumExpSess,
              expPer: sumExpPer,
              paid: sumPaid,
              remain: sumRemain,
              phone: '',
              note: ''
            };
            grpPeriods.forEach((p) => {
              totRow['p_' + p.id] = grpStudents.reduce((a, s) => a + (Number(global.Store.getStudentPayment(s, p.id).amount) || 0), 0);
            });
            rows.push(totRow);
          }

          const gSessionsCnt = (data.sessions || []).filter((s) => s.groupCode === grp.code).length;
          buildStyledSheet(
            wb,
            `Nhom_${grp.code}`,
            `DANH SÁCH & THEO DÕI HỌC PHÍ — ${grp.name.toUpperCase()}`,
            `Năm học ${data.termName}  ·  Lịch học: ${grp.scheduleLabel || '—'}  ·  Đã dạy: ${gSessionsCnt} buổi  ·  Đơn giá: ${global.Store.formatMoney(grp.pricePerSession)}/buổi  ·  Ngày xuất: ${todayVN}`,
            cols,
            rows
          );
        });

        // Sheet Lịch dạy & Điểm danh
        const targetSessions = groupCodeFilter
          ? (data.sessions || []).filter((s) => s.groupCode === groupCodeFilter)
          : (data.sessions || []);
        const sessCols = [
          { header: 'Nhóm', key: 'grp', align: 'center', minWidth: 9 },
          { header: 'Buổi', key: 'num', align: 'center', minWidth: 8 },
          { header: 'Ngày học', key: 'date', align: 'center', minWidth: 13 },
          { header: 'Khung giờ', key: 'slot', align: 'center', minWidth: 15 },
          { header: 'Có mặt', key: 'present', align: 'center', minWidth: 9 },
          { header: 'Vắng KP', key: 'absent', align: 'center', highlightNeg: true, minWidth: 9 },
          { header: 'Có phép', key: 'excused', align: 'center', minWidth: 9 },
          { header: 'Nội dung bài dạy', key: 'topic', minWidth: 28, wrap: true },
          { header: 'Dạy bù', key: 'makeup', align: 'center', minWidth: 12 }
        ];
        const sessRows = targetSessions.map((sess) => {
          const vals = Object.values(sess.attendance || {});
          return {
            grp: sess.groupCode,
            num: sess.sessionNumber,
            date: sess.dateStr,
            slot: global.UI.shiftLabel(sess.timeSlot || sess.shift),
            present: vals.filter((v) => v === 'present').length,
            absent: vals.filter((v) => v === 'absent').length,
            excused: vals.filter((v) => v === 'excused').length,
            topic: sess.lessonTopic || '',
            makeup: sess.isMakeup ? (sess.makeupNote || 'Dạy bù') : ''
          };
        });
        buildStyledSheet(
          wb,
          'Lich_Day_Diem_Danh',
          `NHẬT KÝ BUỔI DẠY & ĐIỂM DANH${groupCodeFilter ? ` — NHÓM ${groupCodeFilter}` : ''}`,
          `Năm học ${data.termName}  ·  Tổng ${sessRows.length} buổi  ·  Ngày xuất: ${todayVN}`,
          sessCols,
          sessRows
        );

        // Sheet Bảng điểm
        const targetScores = groupCodeFilter
          ? (data.scores || []).filter((s) => s.groupCode === groupCodeFilter)
          : (data.scores || []);
        if (targetScores.length > 0) {
          const scCols = [
            { header: 'STT', key: 'stt', align: 'center', minWidth: 6 },
            { header: 'Nhóm', key: 'grp', align: 'center', minWidth: 9 },
            { header: 'Họ tên học sinh', key: 'name', bold: true, minWidth: 22 },
            { header: 'Điểm L1', key: 's1', align: 'center', minWidth: 10 },
            { header: 'Điểm L2', key: 's2', align: 'center', minWidth: 10 },
            { header: 'Ghi chú', key: 'note', minWidth: 22, wrap: true }
          ];
          const scRows = targetScores.map((sc, i) => ({
            stt: i + 1,
            grp: sc.groupCode,
            name: sc.studentName,
            s1: sc.score1 ?? '',
            s2: sc.score2 ?? '',
            note: sc.note || ''
          }));
          buildStyledSheet(
            wb,
            'Bang_Diem',
            `BẢNG ĐIỂM KIỂM TRA${groupCodeFilter ? ` — NHÓM ${groupCodeFilter}` : ''}`,
            `Năm học ${data.termName}  ·  Ngày xuất: ${todayVN}`,
            scCols,
            scRows
          );
        }

        // Sheet Chi phí lớp học (chỉ Giáo viên khi xuất toàn bộ)
        const expenses = data.expenses || [];
        if (canRevenue && !groupCodeFilter && expenses.length > 0) {
          const expCols = [
            { header: 'STT', key: 'stt', align: 'center', minWidth: 6 },
            { header: 'Ngày', key: 'date', align: 'center', minWidth: 13 },
            { header: 'Loại chi', key: 'cat', minWidth: 18 },
            { header: 'Nội dung chi', key: 'title', bold: true, minWidth: 26 },
            { header: 'Số tiền (VNĐ)', key: 'amt', align: 'right', numFmt: '#,##0', highlightNeg: true, minWidth: 16 }
          ];
          const expRows = expenses.map((e, i) => ({
            stt: i + 1,
            date: e.dateStr || '',
            cat: e.category || '',
            title: e.title || '',
            amt: Number(e.amount) || 0
          }));
          expRows.push({
            _isTotal: true,
            stt: '',
            date: '',
            cat: '',
            title: 'TỔNG CHI PHÍ',
            amt: expenses.reduce((a, e) => a + (Number(e.amount) || 0), 0)
          });
          buildStyledSheet(
            wb,
            'Chi_Phi_Lop_Hoc',
            `SỔ CHI PHÍ LỚP HỌC — NĂM HỌC ${data.termName}`,
            `Ngày xuất: ${todayVN}`,
            expCols,
            expRows
          );
        }

        await downloadExcelJsWorkbook(wb, filename);
        global.UI.showToast(
          groupCodeFilter
            ? `Đã xuất file Excel đẹp riêng nhóm ${groupCodeFilter}!`
            : `Đã xuất file Excel đẹp (${targetGroups.length} sheet riêng từng nhóm)!`
        );
        return;
      } catch (err) {
        console.error('ExcelJS export error, fallback to SheetJS:', err);
      }
    }

    // Fallback SheetJS nếu chưa nạp được ExcelJS
    if (!global.XLSX) {
      global.UI.showToast('Chưa tải được thư viện Excel (cần có mạng).', 'error');
      return;
    }
    const XLSX = global.XLSX;
    const wb = XLSX.utils.book_new();
    const targetGroups = groupCodeFilter
      ? (data.groups || []).filter((g) => g.code === groupCodeFilter)
      : (data.groups || []);
    targetGroups.forEach((grp) => {
      const grpPeriods = global.Store.getGroupPeriods(grp.code);
      const grpStudents = (data.students || []).filter((s) => s.groupCode === grp.code);
      const rows = grpStudents.map((s, idx) => {
        const sum = global.Store.getStudentTuitionSummary(s);
        const r = {
          'STT': idx + 1,
          'Mã HS': s.studentCode || '',
          'Họ tên': s.fullName,
          'Ngày nhập học': sum.startDate || '',
          'Đã học': sum.attendedSessions,
          'Vắng': sum.absentCount + sum.excusedCount,
          'HP theo buổi': sum.expectedTotal,
          'HP dự thu đợt': sum.expectedByPeriods,
          'Đã nộp': sum.paidTotal,
          'Còn thiếu': s.status === 'active' ? Math.max(0, Number(sum.remainingByPeriods) || 0) : 0
        };
        grpPeriods.forEach((p) => {
          r[global.Store.getGroupPeriodName(grp.code, p)] = global.Store.getStudentPayment(s, p.id).amount || 0;
        });
        return r;
      });
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), safeSheetName(`Nhom_${grp.code}`));
    });
    XLSX.writeFile(wb, filename);
    global.UI.showToast(groupCodeFilter ? `Đã xuất file Excel nhóm ${groupCodeFilter}!` : 'Đã xuất file Excel từng nhóm!');
  }

  // Xuất riêng 1 sheet sạch đẹp để gửi PH/HS của 1 nhóm (không lộ SĐT người khác / tổng thu lớp)
  async function exportGroupParentExcel(groupCode) {
    const grp = global.Store.getGroup(groupCode);
    if (!grp) return;
    const data = global.Store.data;
    const d = new Date();
    const todayVN = formatDateVN(d);
    const tag = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;

    const grpPeriods = global.Store.getGroupPeriods(grp.code);
    const grpStudents = (data.students || [])
      .filter((s) => s.groupCode === grp.code && s.status === 'active')
      .sort((a, b) => {
        const na = a.fullName.trim().split(/\s+/).pop() || a.fullName;
        const nb = b.fullName.trim().split(/\s+/).pop() || b.fullName;
        return na.localeCompare(nb, 'vi') || a.fullName.localeCompare(b.fullName, 'vi');
      });

    const cols = [
      { header: 'STT', key: 'stt', align: 'center', minWidth: 6 },
      { header: 'Họ tên học sinh', key: 'name', bold: true, minWidth: 24 },
      { header: 'Ngày nhập học', key: 'startDate', align: 'center', minWidth: 13 },
      { header: 'Số buổi đã học', key: 'attended', align: 'center', minWidth: 14 },
      { header: 'Số buổi vắng', key: 'absent', align: 'center', minWidth: 12 }
    ];
    grpPeriods.forEach((p) => {
      cols.push({ header: global.Store.getGroupPeriodName(grp.code, p), key: 'p_' + p.id, align: 'center', minWidth: 15 });
    });

    const rows = grpStudents.map((s, idx) => {
      const sum = global.Store.getStudentTuitionSummary(s);
      const pBreak = global.Store.getStudentPeriodBreakdown(s) || [];
      const bdMap = new Map(pBreak.map((b) => [b.id, b]));
      const r = {
        stt: idx + 1,
        name: s.fullName,
        startDate: sum.startDate || '',
        attended: sum.attendedSessions,
        absent: sum.absentCount + sum.excusedCount
      };
      grpPeriods.forEach((p) => {
        const pay = global.Store.getStudentPayment(s, p.id);
        const bd = bdMap.get(p.id);
        const paidAmt = Number(pay.amount) || 0;
        const creditAmt = bd ? (Number(bd.creditFromPrior) || 0) : 0;
        if (pay.exempt || (bd && bd.exempt)) {
          r['p_' + p.id] = 'Miễn HP';
        } else if (bd && bd.missedWholePeriod && paidAmt === 0) {
          r['p_' + p.id] = '—';
        } else if (bd && bd.billingOpen === false && paidAmt === 0) {
          r['p_' + p.id] = 'Chưa thu';
        } else if (bd && bd.remainingInPeriod <= 0 && (paidAmt > 0 || creditAmt > 0 || bd.expectedPerStudent > 0)) {
          r['p_' + p.id] = 'Đã nộp đủ';
        } else if (paidAmt > 0 || creditAmt > 0) {
          r['p_' + p.id] = 'Đóng 1 phần';
        } else {
          r['p_' + p.id] = 'Chưa nộp';
        }
      });
      return r;
    });

    const filename = `Bang theo doi Nhom ${grp.code.replace(/[^\w.\-]+/g, '-')} - ${tag}.xlsx`;
    if (global.ExcelJS) {
      try {
        const wb = new global.ExcelJS.Workbook();
        wb.creator = (global.Store && global.Store.getReceiptBrandName ? global.Store.getReceiptBrandName() : 'TOÁN THẦY VIỆT');
        const gSessionsCnt = (data.sessions || []).filter((s) => s.groupCode === grp.code).length;
        buildStyledSheet(
          wb,
          `Nhom_${grp.code}`,
          `BẢNG THEO DÕI CHUYÊN CẦN & HỌC PHÍ — ${grp.name.toUpperCase()}`,
          `Năm học ${data.termName}  ·  Lịch học: ${grp.scheduleLabel || '—'}  ·  Đã dạy: ${gSessionsCnt} buổi  ·  Cập nhật: ${todayVN}`,
          cols,
          rows
        );
        await downloadExcelJsWorkbook(wb, filename);
        global.UI.showToast(`Đã xuất file Excel gửi PH/HS nhóm ${grp.code}!`);
        return;
      } catch (err) {
        console.error('ExcelJS parent export error, fallback to SheetJS:', err);
      }
    }

    // Fallback SheetJS an toàn (chỉ chứa đúng cột gửi PH/HS, tuyệt đối không lộ SĐT/doanh thu)
    if (!global.XLSX) {
      global.UI.showToast('Chưa tải được thư viện Excel.', 'error');
      return;
    }
    const XLSX = global.XLSX;
    const wb = XLSX.utils.book_new();
    const safeRows = rows.map((r) => {
      const obj = {};
      cols.forEach((c) => { obj[c.header] = r[c.key]; });
      return obj;
    });
    const ws = XLSX.utils.json_to_sheet(safeRows);
    ws['!cols'] = cols.map((c) => ({ wch: c.minWidth + 2 }));
    XLSX.utils.book_append_sheet(wb, ws, safeSheetName(`Nhom_${grp.code}`));
    XLSX.writeFile(wb, filename);
    global.UI.showToast(`Đã xuất file Excel gửi PH/HS nhóm ${grp.code}!`);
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
        'Nghề nghiệp Bố': 'Công nhân',
        'Zalo Bố': '0987654321',
        'Họ tên Mẹ': 'Trần Thị C',
        'Nghề nghiệp Mẹ': 'Làm ruộng',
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
      'Nghề nghiệp Bố': s.fatherJob || '',
      'Zalo Bố': s.fatherPhone || s.phone1 || '',
      'Họ tên Mẹ': s.motherName || '',
      'Nghề nghiệp Mẹ': s.motherJob || '',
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
            fatherJob: String(r['Nghề nghiệp Bố'] || r['Nghề nghiệp của cha'] || '').trim(),
            fatherPhone: String(r['Zalo Bố'] || r['SĐT Bố'] || r['SĐT 1'] || r['SĐT'] || '').trim(),
            motherName: String(r['Họ tên Mẹ'] || '').trim(),
            motherJob: String(r['Nghề nghiệp Mẹ'] || r['Nghề nghiệp của mẹ'] || '').trim(),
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

  global.ExcelIO = { exportWorkbook, exportGroupParentExcel, downloadTemplate, exportStudentInfoSheet, importStudentsFromFile };
})(window);
