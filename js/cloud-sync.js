// Đồng bộ dữ liệu Realtime 2 chiều (Máy tính <-> iPhone <-> Trợ giảng) qua Supabase
(function (global) {
  const CFG_KEY = 'ql_cloud_sync_cfg_v1';
  const DEVICE_KEY = 'ql_device_id_v1';
  const TABLE_NAME = 'app_workspaces';

  const SETUP_SQL = `-- Chạy 1 lần trong Supabase -> SQL Editor -> Run
create table if not exists public.app_workspaces (
  workspace_id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by text default ''
);
grant usage on schema public to anon, authenticated;
grant select, insert, update on table public.app_workspaces to anon, authenticated;
alter table public.app_workspaces enable row level security;
drop policy if exists "Allow workspace sync read" on public.app_workspaces;
create policy "Allow workspace sync read" on public.app_workspaces for select using (true);
drop policy if exists "Allow workspace sync insert" on public.app_workspaces;
create policy "Allow workspace sync insert" on public.app_workspaces for insert with check (true);
drop policy if exists "Allow workspace sync update" on public.app_workspaces;
create policy "Allow workspace sync update" on public.app_workspaces for update using (true) with check (true);
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'app_workspaces'
  ) then
    alter publication supabase_realtime add table public.app_workspaces;
  end if;
end $$;`;

  function getDeviceId() {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = 'dev_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now().toString(36).slice(-4);
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  }

  function loadConfig() {
    try {
      const raw = localStorage.getItem(CFG_KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (!obj || !obj.url || !obj.anonKey || !obj.workspaceId) return null;
      return obj;
    } catch {
      return null;
    }
  }

  function saveConfig(cfg) {
    if (!cfg) {
      localStorage.removeItem(CFG_KEY);
      return;
    }
    localStorage.setItem(CFG_KEY, JSON.stringify({
      url: String(cfg.url || '').trim().replace(/\/+$/, ''),
      anonKey: String(cfg.anonKey || '').trim(),
      workspaceId: String(cfg.workspaceId || '').trim()
    }));
  }

  // Mã hóa & giải mã cấu hình để tạo link / QR kết nối nhanh cho iPhone
  function encodePairingHash(cfg) {
    const json = JSON.stringify({ u: cfg.url, k: cfg.anonKey, w: cfg.workspaceId });
    return btoa(unescape(encodeURIComponent(json)));
  }

  function tryImportConfigFromUrlHash() {
    try {
      const hash = window.location.hash || '';
      const m = /#sync=([A-Za-z0-9+/=_-]+)/.exec(hash);
      if (!m) return false;
      const json = decodeURIComponent(escape(atob(m[1])));
      const parsed = JSON.parse(json);
      if (parsed && parsed.u && parsed.k && parsed.w) {
        saveConfig({ url: parsed.u, anonKey: parsed.k, workspaceId: parsed.w });
        // Xóa hash khỏi thanh địa chỉ cho gọn và bảo mật
        history.replaceState(null, '', window.location.pathname + window.location.search);
        return true;
      }
    } catch (e) {
      console.warn('Pairing hash parse error:', e);
    }
    return false;
  }

  const CloudSync = {
    SETUP_SQL,
    deviceId: getDeviceId(),
    client: null,
    channel: null,
    pushTimer: null,
    isApplyingRemote: false,
    listeners: new Set(),
    state: {
      configured: false,
      status: 'off', // 'off' | 'connecting' | 'synced' | 'syncing' | 'offline' | 'error'
      lastSyncAt: '',
      lastError: '',
      workspaceId: ''
    },

    subscribe(fn) {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    },

    emit() {
      this.listeners.forEach((fn) => { try { fn(this.state); } catch {} });
    },

    setState(patch) {
      this.state = { ...this.state, ...patch };
      this.emit();
    },

    getConfig() {
      return loadConfig();
    },

    buildPairingUrl(baseUrl) {
      const cfg = loadConfig();
      if (!cfg) return '';
      const cleanBase = String(baseUrl || (window.location.origin + window.location.pathname)).split('#')[0];
      return `${cleanBase}#sync=${encodePairingHash(cfg)}`;
    },

    async init() {
      const importedFromLink = tryImportConfigFromUrlHash();
      const cfg = loadConfig();
      if (!cfg) {
        this.setState({ configured: false, status: 'off', workspaceId: '', lastError: '' });
        return false;
      }
      const ok = await this.connect(cfg, { silent: !importedFromLink });
      if (importedFromLink && ok && global.UI) {
        global.UI.showToast('Đã tự động kết nối & đồng bộ dữ liệu Cloud trên thiết bị này!');
      }
      return ok;
    },

    disconnect() {
      if (this.pushTimer) { clearTimeout(this.pushTimer); this.pushTimer = null; }
      if (this.channel && this.client) {
        try { this.client.removeChannel(this.channel); } catch {}
      }
      this.channel = null;
      this.client = null;
      saveConfig(null);
      this.setState({ configured: false, status: 'off', workspaceId: '', lastError: '', lastSyncAt: '' });
    },

    async connect(cfg, opts = {}) {
      const cleanCfg = {
        url: String(cfg.url || '').trim().replace(/\/+$/, ''),
        anonKey: String(cfg.anonKey || '').trim(),
        workspaceId: String(cfg.workspaceId || '').trim()
      };
      if (!cleanCfg.url || !cleanCfg.anonKey || !cleanCfg.workspaceId) {
        return false;
      }
      if (!global.supabase || typeof global.supabase.createClient !== 'function') {
        this.setState({ configured: true, status: 'offline', workspaceId: cleanCfg.workspaceId, lastError: 'Chưa tải được thư viện Supabase (kiểm tra kết nối mạng).' });
        return false;
      }

      saveConfig(cleanCfg);
      if (this.channel && this.client) {
        try { this.client.removeChannel(this.channel); } catch {}
      }

      this.setState({ configured: true, status: 'connecting', workspaceId: cleanCfg.workspaceId, lastError: '' });

      try {
        this.client = global.supabase.createClient(cleanCfg.url, cleanCfg.anonKey, {
          auth: { persistSession: false }
        });

        const synced = await this.syncNow({ silent: !!opts.silent });
        this.startRealtime(cleanCfg.workspaceId);
        return synced;
      } catch (err) {
        this.setState({
          configured: true,
          status: navigator.onLine ? 'error' : 'offline',
          lastError: (err && err.message) || 'Không kết nối được tới Supabase.'
        });
        return false;
      }
    },

    startRealtime(workspaceId) {
      if (!this.client) return;
      if (this.channel) {
        try { this.client.removeChannel(this.channel); } catch {}
      }
      this.channel = this.client
        .channel('ws_' + workspaceId)
        .on('postgres_changes', {
          event: '*',
          schema: 'public',
          table: TABLE_NAME,
          filter: `workspace_id=eq.${workspaceId}`
        }, (payload) => {
          const row = payload && payload.new;
          if (!row || !row.data) return;
          if (row.updated_by && row.updated_by === this.deviceId) return;
          this.applyRemoteData(row.data, row.updated_at);
        })
        .subscribe();
    },

    applyRemoteData(remoteData, remoteUpdatedAt) {
      if (!remoteData || !Array.isArray(remoteData.students) || !Array.isArray(remoteData.groups)) return false;
      const localTs = global.Store && global.Store.data && global.Store.data.updatedAt
        ? new Date(global.Store.data.updatedAt).getTime()
        : 0;
      const remoteTs = new Date(remoteUpdatedAt || remoteData.updatedAt || Date.now()).getTime();
      if (remoteTs && localTs && remoteTs <= localTs) return false;

      this.isApplyingRemote = true;
      try {
        if (global.Store && typeof global.Store.applyRemoteSnapshot === 'function') {
          global.Store.applyRemoteSnapshot(remoteData);
        }
        this.setState({ status: 'synced', lastSyncAt: new Date().toLocaleTimeString('vi-VN'), lastError: '' });
      } finally {
        this.isApplyingRemote = false;
      }
      return true;
    },

    // Đồng bộ thông minh: so sánh updatedAt giữa máy và Cloud, bản mới hơn sẽ thắng
    async syncNow(opts = {}) {
      const cfg = loadConfig();
      if (!cfg || !this.client) return false;
      if (!navigator.onLine) {
        this.setState({ status: 'offline', lastError: 'Đang ngoại tuyến (dữ liệu vẫn lưu trên máy).' });
        return false;
      }

      this.setState({ status: 'syncing', lastError: '' });
      try {
        const { data: row, error } = await this.client
          .from(TABLE_NAME)
          .select('workspace_id, data, updated_at, updated_by')
          .eq('workspace_id', cfg.workspaceId)
          .maybeSingle();

        if (error) throw error;

        if (!row || !row.data || !Array.isArray(row.data.students)) {
          // Chưa có dữ liệu trên Cloud -> đẩy bản trên máy lên
          await this.pushNow({ force: true });
          return true;
        }

        const localTs = global.Store && global.Store.data && global.Store.data.updatedAt
          ? new Date(global.Store.data.updatedAt).getTime()
          : 0;
        const remoteTs = new Date(row.updated_at || row.data.updatedAt || 0).getTime();

        if (remoteTs > localTs) {
          this.isApplyingRemote = true;
          try {
            global.Store.applyRemoteSnapshot(row.data);
          } finally {
            this.isApplyingRemote = false;
          }
          this.setState({ status: 'synced', lastSyncAt: new Date().toLocaleTimeString('vi-VN'), lastError: '' });
          if (!opts.silent && global.UI) global.UI.showToast('Đã tải bản dữ liệu mới nhất từ Cloud!');
        } else if (localTs > remoteTs) {
          await this.pushNow({ force: true });
        } else {
          this.setState({ status: 'synced', lastSyncAt: new Date().toLocaleTimeString('vi-VN'), lastError: '' });
        }
        return true;
      } catch (err) {
        const msg = (err && err.message) || 'Lỗi đồng bộ Cloud.';
        this.setState({ status: navigator.onLine ? 'error' : 'offline', lastError: msg });
        if (!opts.silent && global.UI) global.UI.showToast('Lỗi Cloud: ' + msg, 'error');
        return false;
      }
    },

    schedulePush() {
      if (this.isApplyingRemote) return;
      const cfg = loadConfig();
      if (!cfg || !this.client) return;
      if (this.pushTimer) clearTimeout(this.pushTimer);
      this.pushTimer = setTimeout(() => {
        this.pushTimer = null;
        this.pushNow();
      }, 650);
    },

    async pushNow(opts = {}) {
      const cfg = loadConfig();
      if (!cfg || !this.client || !global.Store || !global.Store.data) return false;
      if (!navigator.onLine) {
        this.setState({ status: 'offline', lastError: 'Đang ngoại tuyến — sẽ tự đồng bộ khi có mạng lại.' });
        return false;
      }
      this.setState({ status: 'syncing', lastError: '' });
      try {
        const payloadData = JSON.parse(JSON.stringify(global.Store.data));
        // Đính kèm mã PIN để đồng bộ giữa Máy tính & iPhone
        payloadData._syncedPins = global.Store.getPins();
        const nowIso = payloadData.updatedAt || new Date().toISOString();
        const { error } = await this.client
          .from(TABLE_NAME)
          .upsert({
            workspace_id: cfg.workspaceId,
            data: payloadData,
            updated_at: nowIso,
            updated_by: this.deviceId
          }, { onConflict: 'workspace_id' });

        if (error) throw error;
        this.setState({ status: 'synced', lastSyncAt: new Date().toLocaleTimeString('vi-VN'), lastError: '' });
        if (opts.toast && global.UI) global.UI.showToast('Đã đẩy toàn bộ dữ liệu máy này lên Cloud!');
        return true;
      } catch (err) {
        const msg = (err && err.message) || 'Không đẩy được dữ liệu lên Cloud.';
        this.setState({ status: navigator.onLine ? 'error' : 'offline', lastError: msg });
        if (opts.toast && global.UI) global.UI.showToast('Lỗi đẩy Cloud: ' + msg, 'error');
        return false;
      }
    },

    async pullForce() {
      const cfg = loadConfig();
      if (!cfg || !this.client) return false;
      this.setState({ status: 'syncing', lastError: '' });
      try {
        const { data: row, error } = await this.client
          .from(TABLE_NAME)
          .select('data, updated_at')
          .eq('workspace_id', cfg.workspaceId)
          .maybeSingle();
        if (error) throw error;
        if (!row || !row.data || !Array.isArray(row.data.students)) {
          this.setState({ status: 'synced', lastError: '' });
          if (global.UI) global.UI.showToast('Trên Cloud chưa có dữ liệu cho mã lớp này.', 'warning');
          return false;
        }
        this.isApplyingRemote = true;
        try {
          global.Store.applyRemoteSnapshot(row.data);
        } finally {
          this.isApplyingRemote = false;
        }
        this.setState({ status: 'synced', lastSyncAt: new Date().toLocaleTimeString('vi-VN'), lastError: '' });
        if (global.UI) global.UI.showToast('Đã kéo dữ liệu mới nhất từ Cloud về máy!');
        return true;
      } catch (err) {
        const msg = (err && err.message) || 'Lỗi kéo dữ liệu từ Cloud.';
        this.setState({ status: 'error', lastError: msg });
        if (global.UI) global.UI.showToast('Lỗi Cloud: ' + msg, 'error');
        return false;
      }
    }
  };

  window.addEventListener('online', () => {
    if (CloudSync.state.configured) CloudSync.syncNow({ silent: true });
  });
  window.addEventListener('offline', () => {
    if (CloudSync.state.configured) CloudSync.setState({ status: 'offline', lastError: 'Đang ngoại tuyến.' });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && CloudSync.state.configured && navigator.onLine) {
      CloudSync.syncNow({ silent: true });
    }
  });

  global.CloudSync = CloudSync;
})(window);
