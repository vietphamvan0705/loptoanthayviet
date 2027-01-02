// Hệ thống Popup vừa khung, Toast, VietQR và Zalo 1 chạm
(function (global) {
  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function removeDiacritics(str) {
    return String(str || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd').replace(/Đ/g, 'D')
      .replace(/[^a-zA-Z0-9\s.]/g, '').trim();
  }

  function buildVietQrUrl(bank, amount, addInfo) {
    if (!bank || !bank.bankId || !bank.accountNo) return '';
    const info = encodeURIComponent(removeDiacritics(addInfo).slice(0, 50));
    const accName = encodeURIComponent(removeDiacritics(bank.accountName || ''));
    return `https://img.vietqr.io/image/${encodeURIComponent(bank.bankId)}-${encodeURIComponent(bank.accountNo)}-compact2.png?amount=${Math.max(0, Number(amount) || 0)}&addInfo=${info}&accountName=${accName}`;
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      return true;
    }
  }

  function isMobileDevice() {
    const ua = navigator.userAgent || '';
    if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return true;
    return navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1;
  }

  function normalizeZaloPhone(raw) {
    if (!raw) return '';
    let d = String(raw).replace(/\D/g, '');
    if (d.startsWith('84') && d.length === 11) d = '0' + d.slice(2);
    else if (d.length === 9) d = '0' + d;
    return d;
  }

  // Cầu nối gửi Zalo PC (chỉ hoạt động trên máy tính Windows khi bật ZaloBridge.exe)
  const zaloBridge = {
    url: 'http://127.0.0.1:18456',
    status: { checked: false, connected: false, zaloRunning: false, safeMode: true, busy: false },
    async ping() {
      if (isMobileDevice()) {
        this.status = { checked: true, connected: false, zaloRunning: false, safeMode: true, busy: false };
        return this.status;
      }
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 900);
      try {
        const res = await fetch(this.url + '/ping', { method: 'GET', signal: ctrl.signal });
        clearTimeout(t);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        this.status = {
          checked: true,
          connected: !!data.ok,
          zaloRunning: !!data.zaloRunning,
          safeMode: data.safeMode !== false,
          busy: !!data.busy,
          version: data.version || '1.0.0'
        };
      } catch {
        clearTimeout(t);
        this.status = { checked: true, connected: false, zaloRunning: false, safeMode: true, busy: false };
      }
      return this.status;
    },
    async send(items, autoSend = false) {
      if (isMobileDevice()) return { ok: false, message: 'Cầu nối Zalo PC chỉ dùng trên máy tính Windows.' };
      try {
        const res = await fetch(this.url + '/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items, autoSend: !!autoSend })
        });
        const data = await res.json();
        return data;
      } catch {
        return { ok: false, message: 'Chưa kết nối được ZaloBridge.exe. Hãy mở ZaloBridge.exe trên máy tính trước.' };
      }
    }
  };

  function openZaloWithMessage(phone, message) {
    const exactPhone = normalizeZaloPhone(phone);
    copyText(message).then(() => {
      if (!exactPhone) {
        showToast('Đã copy tin nhắn mẫu!', 'info');
        return;
      }
      if (isMobileDevice()) {
        showToast(`Đã copy tin nhắn & mở Zalo (${exactPhone})!`, 'info');
        window.open(`https://zalo.me/${encodeURIComponent(exactPhone)}`, '_blank', 'noopener');
      } else {
        showToast(`Đã copy tin nhắn & mở thẳng Zalo PC (${exactPhone})!`, 'info');
        window.location.href = `zalo://conversation?phone=${encodeURIComponent(exactPhone)}`;
      }
    });
  }

  // Hộp chọn người nhận Zalo — tự phân tách chế độ Điện thoại (1 chạm) và Máy tính (hỗ trợ ZaloBridge Ctrl+F)
  function openZaloRecipientPicker(student, defaultMessage, titleText, onSent, extraOpts = {}) {
    const contacts = global.Store ? global.Store.getStudentZaloContacts(student) : [];
    const mobile = isMobileDevice();
    const imageBase64 = extraOpts && extraOpts.imageBase64 ? extraOpts.imageBase64 : '';
    const subRoot = document.createElement('div');
    subRoot.id = 'zalo-picker-overlay';
    subRoot.className = 'modal-backdrop';
    subRoot.dataset.topOverlay = 'true';
    subRoot.style.zIndex = '78';

    const closePicker = () => subRoot.remove();

    subRoot.innerHTML = `
      <div class="modal-box modal-sm" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h3>${esc(titleText || ('Gửi Zalo — ' + (student ? student.fullName : '')))}</h3>
          <button type="button" id="zp-close" class="p-1.5 rounded-lg text-slate-500 hover:bg-white">✕</button>
        </div>
        <div class="modal-body space-y-3">
          ${!mobile ? `<div id="zp-bridge-banner" class="hidden p-2 rounded-xl text-[11px] font-bold"></div>` : ''}
          ${imageBase64 ? `
            <div class="p-2 rounded-xl bg-indigo-50 border border-indigo-200 text-[11px] text-indigo-800 font-semibold flex items-center gap-2">
              <span>Đã đính kèm ảnh PNG phiếu báo — sẽ tự dán kèm khi gửi qua Zalo PC.</span>
            </div>
          ` : ''}
          <div>
            <div class="flex items-center justify-between gap-2 mb-1">
              <label class="block text-xs font-bold text-slate-600">Nội dung tin nhắn (có thể sửa nhanh):</label>
              ${global.Store && global.Store.isAdmin() && global.Views && global.Views.openMessageTemplatesModal ? `<button type="button" id="zp-edit-tpl" class="text-[11px] font-bold theme-accent-text hover:underline">⚙ Sửa mẫu tin</button>` : ''}
            </div>
            <textarea id="zp-msg" rows="4" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs leading-relaxed">${esc(defaultMessage || '')}</textarea>
          </div>
          <div>
            <div class="text-xs font-bold text-slate-600 mb-1.5">Chọn người nhận Zalo:</div>
            ${contacts.length === 0 ? `
              <div class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                Học sinh này chưa có số Zalo (HS / Bố / Mẹ / Người bảo hộ). Bạn có thể bấm <b>Chỉ copy tin</b> bên dưới hoặc vào <b>Sửa</b> để thêm số Zalo.
              </div>
            ` : `
              <div class="space-y-1.5">
                ${contacts.map((c) => {
                  const exact = normalizeZaloPhone(c.phone);
                  return `
                  <div class="p-2.5 rounded-xl border border-blue-200 bg-blue-50/50 space-y-2">
                    <div class="flex items-center justify-between gap-2">
                      <div class="min-w-0">
                        <div class="text-xs font-bold text-slate-900 truncate">${esc(c.roleLabel)}${c.name && c.name !== c.roleLabel ? ' · ' + esc(c.name) : ''}</div>
                        <div class="text-[11px] font-mono text-slate-600">${esc(exact || c.phone)}</div>
                      </div>
                      <div class="flex items-center gap-1.5 shrink-0">
                        ${!mobile ? `
                          <a href="https://zalo.me/${encodeURIComponent(exact || c.phone)}" target="_blank" rel="noopener" title="Mở qua link web zalo.me (dự phòng)"
                            class="px-2 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-blue-400 text-slate-600 text-[11px] font-bold">
                            zalo.me
                          </a>
                        ` : ''}
                        <button type="button" data-zp-phone="${esc(exact || c.phone)}" data-zp-role="${esc(c.roleLabel)}"
                          class="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold">
                          ${mobile ? 'Mở Zalo →' : 'Mở thẳng zalo://'}
                        </button>
                      </div>
                    </div>
                    ${!mobile ? `
                      <button type="button" data-zp-pc="${esc(exact || c.phone)}" data-zp-role="${esc(c.roleLabel)}" data-zp-name="${esc((student ? student.fullName : '') + ' - ' + c.roleLabel)}"
                        class="zp-pc-btn hidden w-full py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition">
                        ⚡ Mở thẳng zalo:// & tự dán tin${imageBase64 ? '/ảnh' : ''} vào Zalo PC
                      </button>
                    ` : ''}
                  </div>
                `;
                }).join('')}
              </div>
            `}
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" id="zp-copy" class="mr-auto px-3 py-2 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 text-xs font-bold">Chỉ copy tin</button>
          <button type="button" id="zp-done" class="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold">Đóng</button>
        </div>
      </div>
    `;

    document.body.appendChild(subRoot);
    subRoot.querySelector('#zp-close')?.addEventListener('click', closePicker);
    subRoot.querySelector('#zp-edit-tpl')?.addEventListener('click', () => {
      closePicker();
      if (global.Views && global.Views.openMessageTemplatesModal) global.Views.openMessageTemplatesModal();
    });
    subRoot.querySelector('#zp-done')?.addEventListener('click', closePicker);
    subRoot.querySelector('#zp-copy')?.addEventListener('click', () => {
      const msg = subRoot.querySelector('#zp-msg').value;
      copyText(msg).then(() => showToast('Đã copy tin nhắn!'));
    });
    subRoot.querySelectorAll('[data-zp-copy-phone]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ph = btn.dataset.zpCopyPhone;
        copyText(ph).then(() => showToast(`Đã copy SĐT chính xác "${ph}" — bấm Ctrl+F trong Zalo PC để tìm!`, 'info'));
      });
    });
    subRoot.querySelectorAll('[data-zp-phone]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const msg = subRoot.querySelector('#zp-msg').value;
        openZaloWithMessage(btn.dataset.zpPhone, msg);
        if (typeof onSent === 'function') onSent(btn.dataset.zpRole, btn.dataset.zpPhone);
      });
    });

    if (!mobile) {
      zaloBridge.ping().then((st) => {
        const banner = subRoot.querySelector('#zp-bridge-banner');
        if (!banner) return;
        banner.classList.remove('hidden');
        if (st.connected) {
          banner.className = 'p-2 rounded-xl text-[11px] font-bold bg-emerald-50 border border-emerald-200 text-emerald-800';
          banner.textContent = st.zaloRunning
            ? '● Đã kết nối ZaloBridge — Mở thẳng zalo://conversation?phone= & tự dán vào Zalo PC.'
            : '● Đã kết nối ZaloBridge — Hãy mở sẵn phần mềm Zalo PC trên máy.';
          subRoot.querySelectorAll('.zp-pc-btn').forEach((b) => {
            b.classList.remove('hidden');
            b.addEventListener('click', async () => {
              const msg = subRoot.querySelector('#zp-msg').value;
              const res = await zaloBridge.send([{
                name: b.dataset.zpName,
                phone: b.dataset.zpPc,
                message: msg,
                imageBase64: imageBase64 || ''
              }], false);
              if (res && res.ok) {
                showToast(`Đang mở thẳng zalo:// (${b.dataset.zpPc}) & dán vào Zalo PC...`, 'info');
                if (typeof onSent === 'function') onSent(b.dataset.zpRole, b.dataset.zpPc);
              } else {
                showToast((res && res.message) || 'Không gửi được qua ZaloBridge.', 'error');
              }
            });
          });
        } else {
          banner.className = 'p-2 rounded-xl text-[11px] font-medium bg-slate-50 border border-slate-200 text-slate-500';
          banner.textContent = 'Bấm "Mở thẳng zalo://" để mở đúng hội thoại trong Zalo PC (tin đã tự copy). Hoặc bật ZaloBridge.exe để tự dán tin/ảnh hàng loạt.';
        }
      });
    }
  }

  function showToast(message, type = 'success') {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const dotColors = {
      success: 'bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.6)]',
      error: 'bg-rose-500 shadow-[0_0_6px_rgba(244,63,94,0.6)]',
      info: 'bg-teal-500 shadow-[0_0_6px_rgba(20,184,166,0.6)]',
      warning: 'bg-amber-500 shadow-[0_0_6px_rgba(245,158,11,0.6)]'
    };
    const el = document.createElement('div');
    el.className = `ios27-island-toast toast-${type || 'info'}`;
    el.innerHTML = `<span class="w-2.5 h-2.5 rounded-full shrink-0 ${dotColors[type] || dotColors.info}"></span><span class="truncate">${esc(message)}</span>`;
    root.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(-10px) scale(0.95)';
      setTimeout(() => el.remove(), 220);
    }, 2700);
  }

  function attachSheetDragDismiss(box, head, backdrop, onClose) {
    if (!box || !head || typeof onClose !== 'function') return;
    let dragStartY = 0;
    let dragStartT = 0;
    let dragDy = 0;
    let dragging = false;
    head.addEventListener('touchstart', (e) => {
      if (!e.touches || e.touches.length !== 1 || window.innerWidth > 640) return;
      if (e.target.closest('button, a, input, select')) return;
      dragStartY = e.touches[0].clientY;
      dragStartT = Date.now();
      dragDy = 0;
      dragging = true;
      box.style.transition = 'none';
      if (backdrop) backdrop.style.transition = 'none';
    }, { passive: true });
    head.addEventListener('touchmove', (e) => {
      if (!dragging || !e.touches || e.touches.length !== 1) return;
      const dy = e.touches[0].clientY - dragStartY;
      if (dy > 0) {
        dragDy = dy;
        box.style.transform = `translate3d(0, ${Math.min(dy, 360)}px, 0)`;
        if (backdrop) {
          const ratio = Math.max(0, 1 - dy / 340);
          backdrop.style.opacity = String(0.25 + ratio * 0.75);
        }
      }
    }, { passive: true });
    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      const dt = Math.max(16, Date.now() - dragStartT);
      const velocity = dragDy / dt;
      box.style.transition = 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)';
      if (backdrop) backdrop.style.transition = 'opacity 0.2s ease';
      if (dragDy > 80 || (dragDy > 32 && velocity > 0.45)) {
        box.style.transform = 'translate3d(0, 105%, 0)';
        if (backdrop) backdrop.style.opacity = '0';
        setTimeout(onClose, 180);
      } else {
        box.style.transform = '';
        if (backdrop) backdrop.style.opacity = '';
      }
    };
    head.addEventListener('touchend', endDrag, { passive: true });
    head.addEventListener('touchcancel', endDrag, { passive: true });
  }

  function openModal({ title, bodyHtml, footerHtml = '', headerActionsHtml = '', size = 'md', onMount, onClose }) {
    const root = document.getElementById('modal-root');
    if (!root) return;
    const sizeClass = size === 'lg' ? 'modal-lg' : size === 'sm' ? 'modal-sm' : '';
    root.innerHTML = `
      <div class="modal-backdrop" id="active-modal-backdrop">
        <div class="modal-box ${sizeClass}" role="dialog" aria-modal="true">
          <div class="modal-header">
            <h3 class="min-w-0 truncate">${esc(title)}</h3>
            <div class="flex items-center gap-1.5 shrink-0">
              ${headerActionsHtml}
              <button type="button" id="modal-close-btn" class="w-8 h-8 rounded-full inline-flex items-center justify-center bg-black/10 hover:bg-black/18 transition" aria-label="Đóng">
                <i data-lucide="x" class="w-4 h-4"></i>
              </button>
            </div>
          </div>
          <div class="modal-body">${bodyHtml}</div>
          ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
        </div>
      </div>
    `;
    if (global.lucide) global.lucide.createIcons();

    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKey);
      closeModal();
      if (typeof onClose === 'function') onClose();
    };
    document.getElementById('modal-close-btn')?.addEventListener('click', close);

    // Vuốt xuống ở phần đầu sheet trên điện thoại để đóng popup chuẩn iOS 27
    const box = root.querySelector('.modal-box');
    const head = root.querySelector('.modal-header');
    if (box && head) {
      attachSheetDragDismiss(box, head, root.querySelector('.modal-backdrop'), close);
    }

    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (document.querySelector('[data-top-overlay="true"]')) return;
        close();
        document.removeEventListener('keydown', onKey);
      }
    };
    document.addEventListener('keydown', onKey);
    if (typeof onMount === 'function') onMount(root, close);
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    if (root) root.innerHTML = '';
  }

  function confirmModal({ title, message, confirmText = 'Xác nhận', cancelText = 'Hủy', danger = false, onConfirm, onCancel }) {
    return new Promise((resolve) => {
      const subRoot = document.createElement('div');
      subRoot.className = 'modal-backdrop ios27-alert-backdrop';
      subRoot.dataset.topOverlay = 'true';
      subRoot.style.zIndex = '85';

      let settled = false;
      const done = (val) => {
        if (settled) return;
        settled = true;
        resolve(val);
      };

      const closeConfirm = (runCancel) => {
        document.removeEventListener('keydown', onKey);
        subRoot.remove();
        if (runCancel && typeof onCancel === 'function') onCancel();
        done(false);
      };
      const onKey = (e) => {
        if (e.key === 'Escape') closeConfirm(true);
      };

      subRoot.innerHTML = `
        <div class="ios27-alert-box p-5 space-y-4" role="dialog" aria-modal="true">
          <div class="text-center space-y-1.5">
            ${danger ? `<div class="w-10 h-10 mx-auto rounded-full bg-rose-100 text-rose-600 inline-flex items-center justify-center text-base font-bold">!</div>` : ''}
            <h3 class="text-[16px] font-bold text-slate-900 leading-snug">${esc(title || 'Xác nhận thao tác')}</h3>
            <p class="text-xs sm:text-[13px] text-slate-600 leading-relaxed whitespace-pre-line">${esc(message || 'Bạn có chắc chắn muốn thực hiện thao tác này?')}</p>
          </div>
          <div class="grid grid-cols-2 gap-2 pt-1">
            <button type="button" id="cm-cancel" class="h-10 px-3 rounded-full ios27-spring bg-slate-100/90 hover:bg-slate-200/80 text-slate-700 text-xs font-bold transition">${esc(cancelText)}</button>
            <button type="button" id="cm-ok" class="h-10 px-3 rounded-full ios27-spring text-white text-xs font-bold shadow-xs transition ${danger ? 'bg-rose-600 hover:bg-rose-700' : 'theme-accent-btn'}">${esc(confirmText)}</button>
          </div>
        </div>
      `;

      document.body.appendChild(subRoot);
      document.addEventListener('keydown', onKey);
      subRoot.querySelector('#cm-cancel')?.addEventListener('click', () => closeConfirm(true));
      subRoot.querySelector('#cm-ok')?.addEventListener('click', () => {
        document.removeEventListener('keydown', onKey);
        subRoot.remove();
        if (typeof onConfirm === 'function') onConfirm();
        done(true);
      });
      setTimeout(() => subRoot.querySelector('#cm-ok')?.focus(), 10);
    });
  }

  function promptModal({ title, message = '', label = 'Nội dung', placeholder = '', defaultValue = '', confirmText = 'Xác nhận', cancelText = 'Hủy', required = false, onConfirm }) {
    const subRoot = document.createElement('div');
    subRoot.className = 'modal-backdrop ios27-alert-backdrop';
    subRoot.dataset.topOverlay = 'true';
    subRoot.style.zIndex = '85';

    const closePrompt = () => {
      document.removeEventListener('keydown', onKey);
      subRoot.remove();
    };
    const onKey = (e) => {
      if (e.key === 'Escape') closePrompt();
    };

    subRoot.innerHTML = `
      <div class="ios27-alert-box p-5" role="dialog" aria-modal="true">
        <form id="pm-form" class="space-y-3.5">
          <div class="text-center space-y-1">
            <h3 class="text-[16px] font-bold text-slate-900 leading-snug">${esc(title || 'Nhập thông tin')}</h3>
            ${message ? `<p class="text-xs text-slate-500 leading-relaxed">${esc(message)}</p>` : ''}
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-600 mb-1.5 pl-1">${esc(label)}</label>
            <input id="pm-input" type="text" value="${esc(defaultValue)}" placeholder="${esc(placeholder)}" ${required ? 'required' : ''}
              class="w-full h-10 px-4 rounded-full border border-slate-200 bg-white/95 text-base sm:text-sm focus:border-teal-500 outline-none transition" />
          </div>
          <div class="grid grid-cols-2 gap-2 pt-1">
            <button type="button" id="pm-cancel" class="h-10 px-3 rounded-full bg-slate-100/90 hover:bg-slate-200/80 text-slate-700 text-xs font-bold transition">${esc(cancelText)}</button>
            <button type="submit" class="h-10 px-3 rounded-full theme-accent-btn text-white text-xs font-bold shadow-xs transition">${esc(confirmText)}</button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(subRoot);
    document.addEventListener('keydown', onKey);
    subRoot.querySelector('#pm-cancel')?.addEventListener('click', closePrompt);
    subRoot.querySelector('#pm-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = subRoot.querySelector('#pm-input').value;
      if (required && !val.trim()) {
        showToast('Vui lòng nhập đầy đủ thông tin.', 'error');
        return;
      }
      closePrompt();
      if (typeof onConfirm === 'function') onConfirm(val);
    });
    setTimeout(() => {
      const inp = subRoot.querySelector('#pm-input');
      if (inp) { inp.focus(); inp.select(); }
    }, 10);
  }

  function phoneButtons(phone) {
    const exact = normalizeZaloPhone(phone);
    if (!exact) return '<span class="text-slate-400 text-xs">—</span>';
    return `
      <div class="inline-flex items-center gap-1 flex-wrap justify-end">
        <span class="text-xs font-semibold text-slate-700 tabular-nums">${esc(exact)}</span>
        <button type="button" title="Sao chép SĐT" data-copy-phone="${esc(exact)}" onclick="event.stopPropagation();const num=this.dataset.copyPhone||'';const ok=()=>{window.UI&&window.UI.showToast('Đã sao chép SĐT '+num);};if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(num).then(ok).catch(()=>{});}else{const t=document.createElement('textarea');t.value=num;document.body.appendChild(t);t.select();try{document.execCommand('copy');ok();}catch{}t.remove();}" class="w-6 h-6 rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 inline-flex items-center justify-center transition">
          <i data-lucide="copy" class="w-3 h-3"></i>
        </button>
        <a href="tel:${esc(exact)}" title="Gọi điện" class="w-6 h-6 rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100 inline-flex items-center justify-center transition">
          <i data-lucide="phone" class="w-3 h-3"></i>
        </a>
        <a href="https://zalo.me/${encodeURIComponent(exact)}" target="_blank" rel="noopener" title="Mở Zalo chính xác theo SĐT" class="h-6 px-2 rounded-full bg-blue-50 text-blue-700 hover:bg-blue-100 text-[11px] font-bold inline-flex items-center transition">
          Zalo
        </a>
      </div>
    `;
  }

  const LEGACY_SLOTS = {
    S: '07:00 - 09:00',
    C: '14:15 - 16:15',
    T: '17:00 - 19:00',
    'Đ': '19:15 - 21:15'
  };

  function shiftLabel(shift) {
    return LEGACY_SLOTS[shift] || shift || '';
  }

  function shiftBadge(shift) {
    const label = shiftLabel(shift);
    return `<span class="badge bg-slate-100 text-slate-700 font-semibold">${esc(label)}</span>`;
  }

  // ===== POPUP CHỌN GIAO DIỆN RIÊNG CHO TẤT CẢ <select> (KHÔNG DÙNG CON LĂN MẶC ĐỊNH CỦA MÁY) =====
  function getSelectPickerTitle(sel) {
    if (!sel) return 'Chọn tùy chọn';
    const direct = sel.getAttribute('data-picker-title') || sel.getAttribute('aria-label') || sel.getAttribute('title');
    if (direct && direct.trim()) return direct.trim();
    if (sel.id) {
      const lbl = document.querySelector(`label[for="${CSS.escape(sel.id)}"]`);
      if (lbl && lbl.textContent.trim()) return lbl.textContent.trim();
    }
    const prev = sel.previousElementSibling;
    if (prev && prev.tagName === 'LABEL' && prev.textContent.trim()) return prev.textContent.trim();
    const parentLbl = sel.closest('div')?.querySelector('label');
    if (parentLbl && parentLbl.textContent.trim()) return parentLbl.textContent.trim();
    return 'Chọn tùy chọn';
  }

  function openSelectPicker(sel) {
    if (!sel || sel.disabled) return;
    if (document.getElementById('custom-select-overlay')) return;

    const groups = [];
    let currentUnGrouped = null;
    let totalOpts = 0;

    Array.from(sel.children).forEach((child) => {
      if (child.tagName === 'OPTGROUP') {
        const opts = Array.from(child.children)
          .filter((o) => o.tagName === 'OPTION')
          .map((o) => ({ value: o.value, label: o.textContent.trim(), disabled: o.disabled, selected: o.value === sel.value }));
        if (opts.length) {
          groups.push({ label: child.label || '', opts });
          totalOpts += opts.length;
        }
        currentUnGrouped = null;
      } else if (child.tagName === 'OPTION') {
        if (!currentUnGrouped) {
          currentUnGrouped = { label: '', opts: [] };
          groups.push(currentUnGrouped);
        }
        currentUnGrouped.opts.push({
          value: child.value,
          label: child.textContent.trim(),
          disabled: child.disabled,
          selected: child.value === sel.value
        });
        totalOpts++;
      }
    });

    if (totalOpts === 0) return;
    const title = getSelectPickerTitle(sel);
    const showSearch = totalOpts >= 8;

    const overlay = document.createElement('div');
    overlay.id = 'custom-select-overlay';
    overlay.setAttribute('data-top-overlay', 'true');
    overlay.className = 'custom-select-backdrop';

    overlay.innerHTML = `
      <div class="custom-select-sheet" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h3 class="truncate">${esc(title)}</h3>
          <button type="button" id="csp-close" class="w-8 h-8 inline-flex items-center justify-center shrink-0" aria-label="Đóng">✕</button>
        </div>
        ${showSearch ? `
          <div class="custom-select-search">
            <input id="csp-search" type="text" placeholder="Gõ để tìm nhanh..." autocomplete="off" />
          </div>
        ` : ''}
        <div class="custom-select-list" id="csp-list"></div>
      </div>
    `;

    document.body.appendChild(overlay);
    attachSheetDragDismiss(overlay.querySelector('.custom-select-sheet'), overlay.querySelector('.modal-header'), overlay, () => {
      document.removeEventListener('keydown', onKey);
      overlay.remove();
    });
    const listEl = overlay.querySelector('#csp-list');
    const searchEl = overlay.querySelector('#csp-search');
    const close = () => {
      document.removeEventListener('keydown', onKey);
      overlay.remove();
    };
    const onKey = (e) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);

    const renderList = (query = '') => {
      const q = String(query || '').trim().toLowerCase();
      const qNorm = removeDiacritics(q).toLowerCase();
      const tokens = qNorm.split(/\s+/).filter(Boolean);
      const chunks = [];
      groups.forEach((g) => {
        const matched = g.opts.filter((o) => {
          if (!q) return true;
          const lbl = o.label.toLowerCase();
          if (lbl.includes(q)) return true;
          const lblNorm = removeDiacritics(lbl).toLowerCase();
          if (qNorm && lblNorm.includes(qNorm)) return true;
          return tokens.length > 0 && tokens.every((tk) => lblNorm.includes(tk));
        });
        if (!matched.length) return;
        if (g.label) {
          chunks.push(`<div class="custom-select-group">${esc(g.label)}</div>`);
        }
        matched.forEach((o) => {
          chunks.push(`
            <button type="button" class="custom-select-item ${o.selected ? 'is-selected' : ''}" ${o.disabled ? 'disabled' : ''} data-csp-val="${esc(o.value)}">
              <span class="custom-select-label">${esc(o.label)}</span>
              ${o.selected ? '<span class="custom-select-check" aria-hidden="true">✓</span>' : ''}
            </button>
          `);
        });
      });
      listEl.innerHTML = chunks.length
        ? chunks.join('')
        : '<div class="custom-select-empty">Không có mục nào phù hợp.</div>';
      listEl.scrollTop = 0;
    };

    renderList('');
    // Cuộn tới mục đang chọn để dễ nhìn ngay khi mở
    const activeItem = listEl.querySelector('.custom-select-item.is-selected');
    if (activeItem) {
      requestAnimationFrame(() => activeItem.scrollIntoView({ block: 'center' }));
    }

    listEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-csp-val]');
      if (!btn || btn.disabled) return;
      const newVal = btn.dataset.cspVal;
      const changed = sel.value !== newVal;
      sel.value = newVal;
      close();
      if (changed) {
        sel.dispatchEvent(new Event('input', { bubbles: true }));
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });

    searchEl?.addEventListener('input', () => renderList(searchEl.value));
    overlay.querySelector('#csp-close')?.addEventListener('click', close);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });
  }

  // Tự động áp dụng popup chọn riêng cho mọi <select> trên toàn app
  if (!window.__customSelectBound) {
    window.__customSelectBound = true;
    const interceptSelect = (e) => {
      const sel = e.target && e.target.closest ? e.target.closest('select') : null;
      if (!sel || sel.disabled || sel.multiple || sel.hasAttribute('data-native-select')) return;
      if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      e.stopPropagation();
      try { sel.blur(); } catch {}
      openSelectPicker(sel);
    };
    document.addEventListener('mousedown', interceptSelect, true);
    document.addEventListener('click', interceptSelect, true);
    document.addEventListener('keydown', interceptSelect, true);
  }

  global.UI = {
    esc,
    removeDiacritics,
    buildVietQrUrl,
    copyText,
    isMobileDevice,
    normalizeZaloPhone,
    zaloBridge,
    openZaloWithMessage,
    openZaloRecipientPicker,
    openSelectPicker,
    showToast,
    openModal,
    closeModal,
    confirmModal,
    promptModal,
    phoneButtons,
    shiftLabel,
    shiftBadge
  };
})(window);
