// Đồng bộ dữ liệu Realtime 2 chiều (Máy tính <-> iPhone <-> Trợ giảng) qua Supabase
(function (global) {
  const CFG_KEY = 'ql_cloud_sync_cfg_v1';
  const DEVICE_KEY = 'ql_device_id_v1';
  const TABLE_NAME = 'app_workspaces';
  const BANK_TX_TABLE = 'bank_transactions';
  const SEPAY_SECRET_KEY = 'ql_sepay_secret_v1';
  const SEPAY_AUTO_KEY = 'ql_sepay_auto_v1';
  const LOCAL_TX_KEY = 'ql_local_bank_tx_v1';
  const PUSH_TABLE = 'push_subscriptions';
  const PUSH_CFG_KEY = 'ql_push_cfg_v1';
  const VAPID_PUB_KEY = 'ql_vapid_pub_v1';

  function getPushSettings() {
    const def = { beforeClass15m: true, eveningTomorrow: true, sepayPaid: true, eveningTime: '20:30' };
    try {
      const raw = localStorage.getItem(PUSH_CFG_KEY);
      return raw ? { ...def, ...JSON.parse(raw) } : def;
    } catch { return def; }
  }

  function savePushSettings(patch) {
    const next = { ...getPushSettings(), ...(patch || {}) };
    try { localStorage.setItem(PUSH_CFG_KEY, JSON.stringify(next)); } catch {}
    return next;
  }

  function getVapidPublicKey() {
    try { return localStorage.getItem(VAPID_PUB_KEY) || ''; } catch { return ''; }
  }

  function setVapidPublicKey(val) {
    const clean = String(val || '').trim();
    try {
      if (clean) localStorage.setItem(VAPID_PUB_KEY, clean);
      else localStorage.removeItem(VAPID_PUB_KEY);
    } catch {}
    return clean;
  }

  function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
    return outputArray;
  }

  function buildPushSetupSql(workspaceId) {
    const ws = String(workspaceId || 'lop-toan-thay-viet').replace(/'/g, "''");
    return `-- Chạy 1 lần trong Supabase -> SQL Editor -> Run (tạo bảng thiết bị + chống gửi trùng + cấp quyền service_role)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  workspace_id text not null default '${ws}',
  device_id text not null,
  endpoint text not null unique,
  subscription jsonb not null,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on table public.push_subscriptions to anon, authenticated, service_role;
grant select on table public.app_workspaces to service_role;
alter table public.push_subscriptions enable row level security;

drop policy if exists "Allow push_sub all" on public.push_subscriptions;
create policy "Allow push_sub all" on public.push_subscriptions for all using (true) with check (true);

create table if not exists public.push_sent_log (
  dedup_key text primary key,
  created_at timestamptz not null default now()
);
grant select, insert, delete on table public.push_sent_log to service_role;`;
  }

  function buildPushEdgeFunctionCode() {
    return `// Supabase Edge Function: send-class-push (Hỗ trợ cả gửi tay Test & tự động 24/7 qua pg_cron)
// Đặt Secrets: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT="mailto:admin@loptoanthayviet.vn"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

function getVNNow(offsetDays = 0) {
  const now = new Date(Date.now() + 7 * 3600 * 1000 + offsetDays * 86400 * 1000);
  const dow = now.getUTCDay();
  const vnDay = dow === 0 ? "Chủ nhật" : \`Thứ \${dow + 1}\`;
  const d = now.getUTCDate();
  const m = now.getUTCMonth() + 1;
  const y = now.getUTCFullYear();
  return {
    dow,
    vnDay,
    dateVN: \`\${d}/\${m}/\${y}\`,
    dateVNPad: \`\${String(d).padStart(2, "0")}/\${String(m).padStart(2, "0")}/\${y}\`,
    nowMin: now.getUTCHours() * 60 + now.getUTCMinutes(),
  };
}

function parseStartMin(slotStr: string): number | null {
  const m = String(slotStr || "").match(/(\\d{1,2})\\s*[:hH]\\s*(\\d{2})?/);
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2] || 0);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

function parseDowsFromLabel(label: string): number[] {
  const txt = String(label || "").toLowerCase();
  const out: number[] = [];
  if (txt.includes("chủ nhật") || /\\bcn\\b/.test(txt)) out.push(0);
  for (let d = 2; d <= 7; d++) {
    if (new RegExp(\`(thứ|t)\\\\s*\${d}\\\\b\`).test(txt)) out.push(d - 1);
  }
  return out;
}

function getScheduledForDay(data: any, dayInfo: ReturnType<typeof getVNNow>) {
  const groups = Array.isArray(data?.groups) ? data.groups : [];
  const students = Array.isArray(data?.students) ? data.students : [];
  const cancelled = Array.isArray(data?.cancelledSessions) ? data.cancelledSessions : [];
  const items: { code: string; name: string; slot: string; activeCount: number }[] = [];

  for (const g of groups) {
    const isOff = cancelled.some(
      (c: any) => c.groupCode === g.code && (c.dateStr === dayInfo.dateVN || c.dateStr === dayInfo.dateVNPad)
    );
    if (isOff) continue;

    let slots: string[] = [];
    if (Array.isArray(g.weeklySchedule) && g.weeklySchedule.length > 0) {
      slots = g.weeklySchedule
        .filter((ws: any) => Number(ws.day) === dayInfo.dow)
        .map((ws: any) => String(ws.slot || g.defaultSlot || "17:00 - 19:00").trim());
    } else if (parseDowsFromLabel(g.scheduleLabel).includes(dayInfo.dow)) {
      slots = [String(g.defaultSlot || "17:00 - 19:00").trim()];
    }
    if (slots.length === 0) continue;

    const activeCount = students.filter((s: any) => s.groupCode === g.code && s.status === "active").length;
    for (const slot of slots) {
      items.push({ code: g.code, name: g.name || g.code, slot, activeCount });
    }
  }
  return items;
}

Deno.serve(async (req) => {
  try {
    const bodyJson = await req.json().catch(() => ({}));
    const subject = (Deno.env.get("VAPID_SUBJECT") || "mailto:admin@example.com").trim();
    const pubKey = (Deno.env.get("VAPID_PUBLIC_KEY") || "").trim();
    const privKey = (Deno.env.get("VAPID_PRIVATE_KEY") || "").trim();
    webpush.setVapidDetails(subject, pubKey, privKey);

    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    // Chế độ 1: Gửi trực tiếp (Test hoặc Webhook gọi)
    if (bodyJson?.title && bodyJson?.body && bodyJson?.mode !== "cron") {
      const wsId = bodyJson.workspace_id || "toan-viet-2026";
      const { data: subs, error: dbErr } = await sb
        .from("push_subscriptions")
        .select("endpoint, subscription")
        .eq("workspace_id", wsId);
      if (dbErr) {
        return new Response(JSON.stringify({ ok: false, step: "db", dbErr }), {
          status: 500, headers: { "Content-Type": "application/json" },
        });
      }
      let sent = 0;
      const errors: unknown[] = [];
      for (const row of subs || []) {
        try {
          await webpush.sendNotification(
            row.subscription,
            JSON.stringify({ title: bodyJson.title, body: bodyJson.body, url: bodyJson.url || "./", tag: bodyJson.tag })
          );
          sent++;
        } catch (e: any) {
          errors.push({ statusCode: e?.statusCode, message: e?.message || String(e), body: e?.body });
          if (e?.statusCode === 410 || e?.statusCode === 404) {
            await sb.from("push_subscriptions").delete().eq("endpoint", row.endpoint);
          }
        }
      }
      return new Response(JSON.stringify({ ok: true, total: (subs || []).length, sent, errors }), {
        headers: { "Content-Type": "application/json" },
      });
    }

    // Chế độ 1B: Webhook báo tiền SePay từ bảng bank_transactions (Database Webhook INSERT)
    if (bodyJson?.record && Number(bodyJson.record.amount) > 0) {
      const rec = bodyJson.record;
      const wsId = rec.workspace_id || "toan-viet-2026";
      const amt = Number(rec.amount || 0);
      const amtTxt = amt.toLocaleString("vi-VN") + " đ";
      let who = "";
      if (rec.matched_student_id) {
        const { data: wsRow } = await sb.from("app_workspaces").select("data").eq("workspace_id", wsId).maybeSingle();
        const st = (wsRow?.data?.students || []).find((s: any) => s.id === rec.matched_student_id);
        if (st) who = \` — \${st.fullName} (\${st.groupCode})\`;
      }
      const { data: subs } = await sb
        .from("push_subscriptions")
        .select("endpoint, subscription, settings")
        .eq("workspace_id", wsId);
      let sent = 0;
      for (const row of subs || []) {
        if (row?.settings?.sepayPaid === false) continue;
        try {
          await webpush.sendNotification(
            row.subscription,
            JSON.stringify({
              title: \`💰 +\${amtTxt}\${who}\`,
              body: rec.content ? \`Nội dung CK: \${String(rec.content).slice(0, 90)}\` : "Giao dịch học phí mới qua VietQR.",
              tag: \`sepay-\${rec.id || Date.now()}\`,
              url: "./",
            })
          );
          sent++;
        } catch (e: any) {
          if (e?.statusCode === 410 || e?.statusCode === 404) {
            await sb.from("push_subscriptions").delete().eq("endpoint", row.endpoint);
          }
        }
      }
      return new Response(JSON.stringify({ ok: true, mode: "sepay_tx", sent }), {
        headers: { "Content-Type": "application/json" },
      });
    }

    // Chế độ 2: Chạy tự động 24/7 theo lịch (pg_cron mỗi 5 phút)
    const { data: subs, error: subErr } = await sb
      .from("push_subscriptions")
      .select("workspace_id, device_id, endpoint, subscription, settings");
    if (subErr) {
      return new Response(JSON.stringify({ ok: false, step: "subs", subErr }), {
        status: 500, headers: { "Content-Type": "application/json" },
      });
    }

    const today = getVNNow(0);
    const tomorrow = getVNNow(1);
    const wsCache = new Map<string, any>();
    let sent = 0;
    const errors: unknown[] = [];

    const trySendOnce = async (row: any, dedupKey: string, payload: Record<string, any>) => {
      const { error: insErr } = await sb.from("push_sent_log").insert({ dedup_key: dedupKey });
      if (insErr) return; // Đã gửi trước đó hoặc lỗi trùng khóa -> bỏ qua
      try {
        await webpush.sendNotification(row.subscription, JSON.stringify(payload));
        sent++;
      } catch (e: any) {
        errors.push({ statusCode: e?.statusCode, message: e?.message || String(e) });
        if (e?.statusCode === 410 || e?.statusCode === 404) {
          await sb.from("push_subscriptions").delete().eq("endpoint", row.endpoint);
        }
      }
    };

    for (const row of subs || []) {
      const wsId = row.workspace_id || "toan-viet-2026";
      if (!wsCache.has(wsId)) {
        const { data: wsRow } = await sb.from("app_workspaces").select("data").eq("workspace_id", wsId).maybeSingle();
        wsCache.set(wsId, wsRow?.data || null);
      }
      const wsData = wsCache.get(wsId);
      if (!wsData) continue;

      const cfg = row.settings || {};
      const devKey = row.device_id || row.endpoint.slice(-16);

      // 1) Nhắc trước giờ dạy ~15 phút (cửa sổ 10..20 phút trước giờ bắt đầu)
      if (cfg.beforeClass15m !== false) {
        const todayItems = getScheduledForDay(wsData, today);
        for (const it of todayItems) {
          const startMin = parseStartMin(it.slot);
          if (startMin === null) continue;
          const diff = startMin - today.nowMin;
          if (diff >= 10 && diff <= 20) {
            const key = \`\${wsId}:\${devKey}:\${today.dateVN}:\${it.code}:\${it.slot}:15m\`;
            await trySendOnce(row, key, {
              title: \`⏰ Sắp đến giờ dạy (\${it.slot})\`,
              body: \`Nhóm \${it.name} (\${it.activeCount} HS) bắt đầu sau \${diff} phút. Chạm để mở điểm danh!\`,
              tag: \`class-15m-\${it.code}-\${today.dateVN}\`,
              url: \`./?group=\${encodeURIComponent(it.code)}&attend=1\`,
            });
          }
        }
      }

      // 2) Nhắc lịch dạy ngày mai vào buổi tối
      if (cfg.eveningTomorrow !== false) {
        const targetMin = parseStartMin(cfg.eveningTime || "20:30") ?? (20 * 60 + 30);
        if (today.nowMin >= targetMin && today.nowMin <= targetMin + 15) {
          const tmrItems = getScheduledForDay(wsData, tomorrow);
          if (tmrItems.length > 0) {
            const key = \`\${wsId}:\${devKey}:\${tomorrow.dateVN}:evening\`;
            const summary = tmrItems.map((x) => \`\${x.slot} · \${x.name} (\${x.activeCount} HS)\`).join(" | ");
            await trySendOnce(row, key, {
              title: \`📅 Lịch dạy ngày mai (\${tomorrow.vnDay}, \${tomorrow.dateVN})\`,
              body: summary,
              tag: \`evening-\${tomorrow.dateVN}\`,
              url: "./",
            });
          }
        }
      }

      // 3) Tổng kết cuối tuần vào tối Chủ nhật 21:00
      if (today.dow === 0 && today.nowMin >= 21 * 60 && today.nowMin <= 21 * 60 + 15) {
        const weekKey = \`\${wsId}:\${devKey}:\${today.dateVN}:weekly_summary\`;
        const weekDateSet = new Set<string>();
        for (let off = 0; off >= -6; off--) {
          const dInfo = getVNNow(off);
          weekDateSet.add(dInfo.dateVN);
          weekDateSet.add(dInfo.dateVNPad);
        }
        const weekSessions = (wsData.sessions || []).filter((s: any) => weekDateSet.has(String(s.dateStr || "")));
        let absCnt = 0;
        for (const s of weekSessions) {
          absCnt += Object.values(s.attendance || {}).filter((v) => v === "absent").length;
        }
        const weekRev = (wsData.paymentLogs || [])
          .filter((p: any) => weekDateSet.has(String(p.dateStr || "")))
          .reduce((sum: number, p: any) => sum + (Number(p.amount) || 0), 0);
        await trySendOnce(row, weekKey, {
          title: \`📊 Tổng kết tuần (\${today.dateVN})\`,
          body: \`Đã dạy \${weekSessions.length} buổi · Vắng KP: \${absCnt} lượt · Học phí thu tuần: \${weekRev.toLocaleString("vi-VN")} đ\`,
          tag: \`weekly-\${today.dateVN}\`,
          url: "./",
        });
      }
    }

    return new Response(JSON.stringify({ ok: true, mode: "cron", vnNow: today, sent, errors }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ ok: false, fatal: err?.message || String(err) }), {
      status: 500, headers: { "Content-Type": "application/json" },
    });
  }
});`;
  }

  function getSepaySecret() {
    let s = '';
    try { s = localStorage.getItem(SEPAY_SECRET_KEY) || ''; } catch {}
    if (!s) {
      s = 'TV' + Math.random().toString(36).slice(2, 10).toUpperCase();
      try { localStorage.setItem(SEPAY_SECRET_KEY, s); } catch {}
    }
    return s;
  }

  function setSepaySecret(val) {
    const clean = String(val || '').trim().replace(/\s+/g, '');
    if (!clean) return getSepaySecret();
    try { localStorage.setItem(SEPAY_SECRET_KEY, clean); } catch {}
    return clean;
  }

  function isAutoApplyEnabled() {
    try {
      const v = localStorage.getItem(SEPAY_AUTO_KEY);
      return v === null ? true : v === '1';
    } catch { return true; }
  }

  function setAutoApplyEnabled(flag) {
    try { localStorage.setItem(SEPAY_AUTO_KEY, flag ? '1' : '0'); } catch {}
  }

  function loadLocalTxList() {
    try {
      const raw = localStorage.getItem(LOCAL_TX_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch { return []; }
  }

  function saveLocalTxList(list) {
    try { localStorage.setItem(LOCAL_TX_KEY, JSON.stringify((list || []).slice(0, 120))); } catch {}
  }

  function stripVN(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase();
  }

  function buildSepaySetupSql(workspaceId, secret) {
    const ws = String(workspaceId || 'lop-toan-thay-viet').replace(/'/g, "''");
    const sec = String(secret || getSepaySecret()).replace(/'/g, "''");
    return `-- Chạy 1 lần trong Supabase -> SQL Editor -> Run (để nhận Webhook SePay tự động gạch nợ)
create table if not exists public.bank_transactions (
  id uuid primary key default gen_random_uuid(),
  workspace_id text not null default '${ws}',
  sepay_id text unique,
  gateway text default '',
  account_number text default '',
  amount numeric not null default 0,
  content text default '',
  tx_date text default '',
  status text not null default 'pending',
  matched_student_id text default '',
  matched_period_id text default '',
  created_at timestamptz not null default now()
);

grant usage on schema public to anon, authenticated;
grant select, insert, update on table public.bank_transactions to anon, authenticated;
alter table public.bank_transactions enable row level security;

drop policy if exists "Allow bank_tx read" on public.bank_transactions;
create policy "Allow bank_tx read" on public.bank_transactions for select using (true);
drop policy if exists "Allow bank_tx insert" on public.bank_transactions;
create policy "Allow bank_tx insert" on public.bank_transactions for insert with check (true);
drop policy if exists "Allow bank_tx update" on public.bank_transactions;
create policy "Allow bank_tx update" on public.bank_transactions for update using (true) with check (true);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'bank_transactions'
  ) then
    alter publication supabase_realtime add table public.bank_transactions;
  end if;
end $$;

create or replace function public.sepay_webhook(
  id bigint default null,
  gateway text default '',
  "transactionDate" text default '',
  "accountNumber" text default '',
  content text default '',
  "transferType" text default 'in',
  "transferAmount" numeric default 0,
  "referenceCode" text default '',
  description text default '',
  code text default null,
  accumulated numeric default null,
  "subAccount" text default null
) returns jsonb
language plpgsql
security definer
as $$
declare
  hdr_auth text;
  expected_auth text := 'Apikey ${sec}';
  sid text;
begin
  hdr_auth := coalesce(current_setting('request.headers', true)::json->>'authorization', '');
  if hdr_auth <> expected_auth then
    return jsonb_build_object('success', false, 'error', 'Invalid API Key');
  end if;

  if lower(coalesce("transferType", 'in')) <> 'in' or coalesce("transferAmount", 0) <= 0 then
    return jsonb_build_object('success', true, 'skipped', 'not_incoming');
  end if;

  sid := coalesce(id::text, "referenceCode", md5(coalesce("transactionDate",'') || coalesce(content,'') || coalesce("transferAmount"::text,'')));
  insert into public.bank_transactions (workspace_id, sepay_id, gateway, account_number, amount, content, tx_date, status)
  values ('${ws}', sid, coalesce(gateway, ''), coalesce("accountNumber", ''), coalesce("transferAmount", 0), coalesce(content, description, ''), coalesce("transactionDate", ''), 'pending')
  on conflict (sepay_id) do nothing;

  return jsonb_build_object('success', true);
end;
$$;
grant execute on function public.sepay_webhook to anon, authenticated;`;
  }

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
    bankChannel: null,
    bankTransactions: loadLocalTxList(),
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

      if (this.bankChannel) {
        try { this.client.removeChannel(this.bankChannel); } catch {}
      }
      this.bankChannel = this.client
        .channel('bank_tx_' + workspaceId)
        .on('postgres_changes', {
          event: 'INSERT',
          schema: 'public',
          table: BANK_TX_TABLE,
          filter: `workspace_id=eq.${workspaceId}`
        }, (payload) => {
          const row = payload && payload.new;
          if (row) this.handleIncomingBankTx(row);
        })
        .subscribe();

      this.fetchBankTransactions({ silent: true });
    },

    // ===== TỰ ĐỘNG ĐỐI SOÁT & GẠCH NỢ QR (SEPAY REALTIME + SMS) =====
    getSepaySecret,
    setSepaySecret,
    isAutoApplyEnabled,
    setAutoApplyEnabled,
    buildSepaySetupSql,

    // ===== THÔNG BÁO MÀN HÌNH KHÓA iPHONE (WEB PUSH + TEST NHANH) =====
    getPushSettings,
    savePushSettings(patch) {
      const next = savePushSettings(patch);
      try {
        const cfg = loadConfig();
        if (cfg && this.client && this.deviceId) {
          this.client
            .from(PUSH_TABLE)
            .update({ settings: next, updated_at: new Date().toISOString() })
            .eq('workspace_id', cfg.workspaceId)
            .eq('device_id', this.deviceId)
            .then(() => {}, () => {});
        }
      } catch {}
      return next;
    },
    getVapidPublicKey,
    setVapidPublicKey,
    buildPushSetupSql,
    buildPushEdgeFunctionCode,

    getPushPermissionStatus() {
      if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
      return Notification.permission; // 'default' | 'granted' | 'denied'
    },

    async subscribeWebPush() {
      if (typeof window === 'undefined' || !('Notification' in window)) {
        return { ok: false, message: 'Trên iPhone, bạn cần bấm Chia sẻ → "Thêm vào MH chính" rồi mở app từ biểu tượng mới bật được thông báo.' };
      }
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        return { ok: false, message: 'Bạn chưa cấp quyền Thông báo. Vào Cài đặt iPhone → Thông báo → Toán Thầy Việt để bật.' };
      }
      const vapidPub = getVapidPublicKey();
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        return { ok: true, localOnly: true, message: 'Đã cấp quyền thông báo trên máy!' };
      }
      if (!vapidPub) {
        return { ok: true, localOnly: true, message: 'Đã cấp quyền thông báo! (Có thể test hẹn 5 giây ngay; muốn tự động 24/7 khi tắt app thì điền VAPID Public Key từ Supabase).' };
      }
      try {
        const reg = await navigator.serviceWorker.ready;
        let sub = await reg.pushManager.getSubscription();
        if (!sub) {
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(vapidPub)
          });
        }
        const cfg = loadConfig();
        if (cfg && this.client && sub) {
          const subJson = sub.toJSON ? sub.toJSON() : JSON.parse(JSON.stringify(sub));
          await this.client.from(PUSH_TABLE).upsert({
            workspace_id: cfg.workspaceId,
            device_id: this.deviceId,
            endpoint: subJson.endpoint,
            subscription: subJson,
            settings: getPushSettings(),
            updated_at: new Date().toISOString()
          }, { onConflict: 'endpoint' });
        }
        return { ok: true, localOnly: false, message: 'Đã bật & đồng bộ thiết bị nhận thông báo màn hình khóa 24/7!' };
      } catch (err) {
        return { ok: true, localOnly: true, message: 'Đã bật thông báo trên máy (Push server chưa cấu hình: ' + ((err && err.message) || '') + ').' };
      }
    },

    async sendTestLockScreenNotification(delayMs = 5000, title = 'Toán Thầy Việt — Lịch dạy sắp tới', body = '17:00 - 19:00 · Nhóm 10.1 (30 HS). Chạm để mở điểm danh ngay!') {
      if (typeof window === 'undefined' || !('Notification' in window)) {
        return { ok: false, message: 'Trình duyệt này chưa hỗ trợ Notification API.' };
      }
      if (Notification.permission !== 'granted') {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') return { ok: false, message: 'Chưa được cấp quyền Thông báo.' };
      }
      const fire = async () => {
        try {
          if ('serviceWorker' in navigator) {
            const reg = await navigator.serviceWorker.ready;
            if (reg && reg.showNotification) {
              await reg.showNotification(title, {
                body,
                icon: './icon-192.png',
                badge: './icon-192.png',
                tag: 'toan-thay-viet-test',
                renotify: true,
                data: { url: './' }
              });
              return;
            }
          }
          new Notification(title, { body, icon: './icon-192.png' });
        } catch (e) { console.warn(e); }
      };
      if (delayMs > 0) setTimeout(fire, delayMs);
      else await fire();
      return { ok: true };
    },

    buildSepayWebhookUrl() {
      const cfg = loadConfig();
      if (!cfg || !cfg.url || !cfg.anonKey) return '';
      return `${cfg.url}/rest/v1/rpc/sepay_webhook?apikey=${encodeURIComponent(cfg.anonKey)}`;
    },

    getBankTxList() {
      return this.bankTransactions || [];
    },

    getPendingBankTxCount() {
      return (this.bankTransactions || []).filter((t) => t.status === 'pending').length;
    },

    matchStudentForBankTx(content, amount) {
      const students = (global.Store && global.Store.data && global.Store.data.students) || [];
      const active = students.filter((s) => s.status === 'active');
      const raw = String(content || '');
      const norm = stripVN(raw);

      let matched = null;
      let confidence = 'none';

      // 1. Khớp chính xác theo Mã HS (VD: HS0018)
      const codeMatches = raw.match(/\bHS\d{3,6}\b/gi) || [];
      for (const cm of codeMatches) {
        const found = active.find((s) => String(s.studentCode || '').trim().toUpperCase() === cm.toUpperCase());
        if (found) {
          matched = found;
          confidence = 'exact';
          break;
        }
      }

      // 2. Fallback khớp theo Họ tên (+ ưu tiên khớp luôn mã nhóm nếu có trong nội dung)
      if (!matched) {
        const candidates = active.filter((s) => {
          const fn = stripVN(s.fullName).replace(/\s+/g, ' ').trim();
          return fn.length >= 4 && norm.includes(fn);
        });
        if (candidates.length === 1) {
          matched = candidates[0];
          confidence = 'name';
        } else if (candidates.length > 1) {
          const withGrp = candidates.filter((s) => norm.includes(String(s.groupCode || '').toLowerCase()));
          if (withGrp.length === 1) {
            matched = withGrp[0];
            confidence = 'name';
          }
        }
      }

      let periodId = '';
      if (matched && global.Store && typeof global.Store.getStudentPeriodBreakdown === 'function') {
        const bds = global.Store.getStudentPeriodBreakdown(matched);
        // Ưu tiên nhận diện rõ tên/số đợt trong nội dung CK (VD: "Dot 2", "D2", "Đợt 2")
        const dotM = /\b(?:dot|d)\s*([1-9])\b/i.exec(norm);
        if (dotM) {
          const targetNum = dotM[1];
          const byNum = bds.find((b) => {
            const bn = stripVN(b.name || '');
            return new RegExp(`\\bdot\\s*${targetNum}\\b`, 'i').test(bn) || String(b.id) === `p${targetNum}`;
          }) || bds[Number(targetNum) - 1];
          if (byNum) periodId = byNum.id;
        }
        if (!periodId) {
          const unpaid = bds.find((b) => !b.missedWholePeriod && !b.exempt && b.remainingInPeriod > 0);
          if (unpaid) periodId = unpaid.id;
          else if (bds.length > 0) periodId = bds[bds.length - 1].id;
        }
      }
      return { student: matched, periodId, confidence };
    },

    formatTxDateVN(txDate) {
      const s = String(txDate || '').trim();
      const isoM = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
      if (isoM) return `${Number(isoM[3])}/${Number(isoM[2])}/${isoM[1]}`;
      const vnM = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);
      if (vnM) return `${Number(vnM[1])}/${Number(vnM[2])}/${vnM[3]}`;
      const d = new Date();
      return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
    },

    async applyBankTxToStore(tx, studentId, periodId) {
      if (!global.Store || !global.Store.isAdmin()) return false;
      const st = (global.Store.data.students || []).find((s) => s.id === studentId);
      if (!st || !periodId) return false;
      const amt = Math.max(0, Number(tx.amount) || 0);
      if (amt <= 0) return false;

      const curPay = global.Store.getStudentPayment(st, periodId);
      const nextTotal = (Number(curPay.amount) || 0) + amt;
      const paidDate = this.formatTxDateVN(tx.tx_date);
      const method = tx.gateway ? `CK ${tx.gateway} (QR tự động)` : 'Chuyển khoản (QR tự động)';
      const note = `Tự động đối soát QR: ${String(tx.content || '').slice(0, 60)}`;
      global.Store.saveStudentPayment(st.id, periodId, {
        amount: nextTotal,
        method,
        paidDate,
        note: curPay.note ? `${curPay.note} | ${note}` : note
      });

      await this.updateBankTxStatus(tx.id, 'applied', st.id, periodId);
      return true;
    },

    async updateBankTxStatus(txId, status, matchedStudentId = '', matchedPeriodId = '') {
      const list = this.bankTransactions || [];
      const idx = list.findIndex((t) => String(t.id) === String(txId));
      if (idx >= 0) {
        list[idx] = {
          ...list[idx],
          status,
          matched_student_id: matchedStudentId || list[idx].matched_student_id || '',
          matched_period_id: matchedPeriodId || list[idx].matched_period_id || ''
        };
        saveLocalTxList(list);
      }
      if (this.client && !String(txId).startsWith('local_')) {
        try {
          await this.client
            .from(BANK_TX_TABLE)
            .update({ status, matched_student_id: matchedStudentId, matched_period_id: matchedPeriodId })
            .eq('id', txId);
        } catch {}
      }
      this.emit();
    },

    async handleIncomingBankTx(row) {
      if (!row) return;
      const list = this.bankTransactions || [];
      const exists = list.some((t) => String(t.id) === String(row.id) || (row.sepay_id && t.sepay_id === row.sepay_id));
      if (!exists) {
        list.unshift(row);
        this.bankTransactions = list.slice(0, 120);
        saveLocalTxList(this.bankTransactions);
      }
      if (row.status === 'pending' && global.Store && global.Store.isAdmin() && isAutoApplyEnabled()) {
        const m = this.matchStudentForBankTx(row.content, row.amount);
        if (m.student && m.periodId && m.confidence === 'exact') {
          const ok = await this.applyBankTxToStore(row, m.student.id, m.periodId);
          if (ok && global.UI) {
            global.UI.showToast(`⚡ Tự động gạch nợ +${global.Store.formatMoney(row.amount)} — ${m.student.fullName} (${m.student.groupCode})!`);
          }
          return;
        }
      }
      if (row.status === 'pending' && global.Store && global.Store.isAdmin() && global.UI) {
        global.UI.showToast(`Có tiền vào +${global.Store.formatMoney(row.amount)} đang chờ đối soát QR!`, 'info');
      }
      this.emit();
    },

    async fetchBankTransactions(opts = {}) {
      const cfg = loadConfig();
      if (!cfg || !this.client) return this.bankTransactions;
      try {
        const { data, error } = await this.client
          .from(BANK_TX_TABLE)
          .select('*')
          .eq('workspace_id', cfg.workspaceId)
          .order('created_at', { ascending: false })
          .limit(80);
        if (error) {
          // Bảng chưa được tạo trên Supabase -> bỏ qua nhẹ nhàng không báo lỗi
          return this.bankTransactions;
        }
        const remoteList = Array.isArray(data) ? data : [];
        const localOnly = (this.bankTransactions || []).filter((t) => String(t.id).startsWith('local_'));
        this.bankTransactions = [...remoteList, ...localOnly].slice(0, 120);
        saveLocalTxList(this.bankTransactions);

        // Tự động gạch nợ các giao dịch pending khớp chính xác Mã HS nếu đang bật Auto
        if (global.Store && global.Store.isAdmin() && isAutoApplyEnabled()) {
          for (const tx of remoteList) {
            if (tx.status !== 'pending') continue;
            const m = this.matchStudentForBankTx(tx.content, tx.amount);
            if (m.student && m.periodId && m.confidence === 'exact') {
              await this.applyBankTxToStore(tx, m.student.id, m.periodId);
            }
          }
        }
        this.emit();
        return this.bankTransactions;
      } catch {
        return this.bankTransactions;
      }
    },

    async simulateIncomingBankTx(amount, content, gateway = 'MBBank (Test)') {
      const now = new Date();
      const tx = {
        id: 'local_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        sepay_id: 'sim_' + Date.now(),
        gateway,
        account_number: 'TEST',
        amount: Math.max(0, Number(amount) || 0),
        content: String(content || '').trim(),
        tx_date: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${now.toTimeString().slice(0, 8)}`,
        status: 'pending',
        matched_student_id: '',
        matched_period_id: '',
        created_at: now.toISOString()
      };
      await this.handleIncomingBankTx(tx);
      return tx;
    },

    parseBankSmsLines(rawText) {
      const blocks = String(rawText || '').split(/\r?\n\s*---+\s*\r?\n/);
      const results = [];
      const amtRegex = /\+\s*([0-9][0-9.,]{3,14})|([0-9]{1,3}(?:[.,][0-9]{3})+)\s*(?:vnd|vnđ|đ|d\b)/i;

      blocks.forEach((blockText) => {
        const lines = blockText.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length >= 2);
        const amtLines = [];
        lines.forEach((line, idx) => {
          // Bỏ qua dòng Số dư (SD / So du) để tránh nhận nhầm số dư tài khoản thành tiền nộp
          if (/^\s*(?:sd|so\s*du|số\s*dư)\b/i.test(line) && !/\+/.test(line)) return;
          const amtM = amtRegex.exec(line);
          if (!amtM) return;
          const numStr = (amtM[1] || amtM[2] || '').replace(/[.,]/g, '');
          const amount = Number(numStr) || 0;
          if (amount < 10000) return;
          amtLines.push({ idx, line, amount });
        });

        amtLines.forEach((entry, k) => {
          const nextIdx = k + 1 < amtLines.length ? amtLines[k + 1].idx : lines.length;
          // Thử khớp trên chính dòng có số tiền trước
          let content = entry.line;
          let m = this.matchStudentForBankTx(content, entry.amount);
          // Nếu dòng tiền không chứa tên/mã HS (VD: ảnh bill CK có tiền ở trên, nội dung CK ở dưới), gom các dòng kế tiếp trong cùng giao dịch
          if (!m.student) {
            const sliceEnd = amtLines.length === 1 ? lines.length : Math.min(nextIdx, entry.idx + 8);
            const combined = lines.slice(entry.idx, sliceEnd).join(' | ');
            const m2 = this.matchStudentForBankTx(combined, entry.amount);
            if (m2.student || m2.periodId) {
              content = combined;
              m = m2;
            }
          }
          results.push({
            idx: results.length,
            amount: entry.amount,
            content,
            student: m.student,
            periodId: m.periodId,
            confidence: m.confidence
          });
        });
      });
      return results;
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
