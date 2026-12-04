import React, { useEffect, useState } from 'react';
import {
  Laptop,
  ShieldAlert,
  OctagonX,
  Wallet,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { TextSkeleton } from './ui/Skeleton';
import type { ApiUsageLog, BudgetConfig, DeviceStatus, SpendSummary } from '../types/prime';

interface Props {
  device: DeviceStatus | null;
  onDeviceUpdated: () => void;
}

export function ControlView({ device, onDeviceUpdated }: Props) {
  const [loading, setLoading] = useState(true);
  const [spend, setSpend] = useState<SpendSummary | null>(null);
  const [config, setConfig] = useState<BudgetConfig | null>(null);
  const [logs, setLogs] = useState<ApiUsageLog[]>([]);

  const [capInput, setCapInput] = useState('32');
  const [fxInput, setFxInput] = useState('1460');
  const [savingBudget, setSavingBudget] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadBudgetData = async () => {
    setLoading(true);
    const monthStart = new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCHours(0, 0, 0, 0);

    const [spendRes, cfgRes, logsRes] = await Promise.all([
      supabase.rpc('get_current_month_spend'),
      supabase.from('budget_config').select('*').eq('id', 1).maybeSingle(),
      supabase
        .from('api_usage_logs')
        .select('*')
        .gte('created_at', monthStart.toISOString())
        .order('created_at', { ascending: false })
        .limit(30),
    ]);

    const s = (spendRes.data?.[0] ?? {
      month_usd: 0,
      month_ngn: 0,
      cap_usd: 32,
      percent_used: 0,
    }) as SpendSummary;
    setSpend(s);

    if (cfgRes.data) {
      const cfg = cfgRes.data as BudgetConfig;
      setConfig(cfg);
      setCapInput(String(cfg.monthly_cap_usd));
      setFxInput(String(cfg.fx_rate_ngn_per_usd));
    }

    setLogs((logsRes.data ?? []) as ApiUsageLog[]);
    setLoading(false);
  };

  useEffect(() => {
    loadBudgetData();
  }, []);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  };

  const toggleRemoteMode = async (mode: 'live_control' | 'queue_only') => {
    await supabase
      .from('device_status')
      .update({ remote_mode: mode })
      .eq('device_id', 'fexzy-elitebook');
    onDeviceUpdated();
    flashNotice(`Laptop mode set to ${mode === 'live_control' ? 'Live Control' : 'Queue & Plan'}.`);
  };

  const toggleSafeMode = async () => {
    if (!device) return;
    const next = !device.safe_mode;
    await supabase
      .from('device_status')
      .update({ safe_mode: next })
      .eq('device_id', 'fexzy-elitebook');
    onDeviceUpdated();
    flashNotice(next ? 'Safe Mode ENABLED.' : 'Safe Mode disabled.');
  };

  const triggerKillSwitch = async () => {
    await Promise.all([
      supabase
        .from('device_status')
        .update({
          safe_mode: true,
          remote_mode: 'queue_only',
          metadata: {
            ...(device?.metadata ?? {}),
            kill_switch_triggered_at: new Date().toISOString(),
          },
        })
        .eq('device_id', 'fexzy-elitebook'),
      supabase
        .from('task_queue')
        .update({ status: 'cancelled' })
        .in('status', ['queued', 'running']),
    ]);
    onDeviceUpdated();
    flashNotice('KILL SWITCH ACTIVATED: Active tasks cancelled and laptop locked into Safe Mode.');
  };

  const saveBudgetConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBudget(true);
    const cap = Math.max(1, Math.min(200, Number(capInput) || 28));
    const fx = Math.max(100, Number(fxInput) || 1460);

    await supabase
      .from('budget_config')
      .update({ monthly_cap_usd: cap, fx_rate_ngn_per_usd: fx })
      .eq('id', 1);

    setSavingBudget(false);
    await loadBudgetData();
    flashNotice('Monthly spend cap updated.');
  };

  const pct = Math.min(100, Number(spend?.percent_used ?? 0));
  const capNgn = (Number(config?.monthly_cap_usd ?? 28) * Number(config?.fx_rate_ngn_per_usd ?? 1460));

  return (
    <div className="space-y-4">
      {notice && (
        <div className="rounded-xl bg-[#1d1d1f] text-white px-3.5 py-2 text-xs font-medium shadow-sm">
          {notice}
        </div>
      )}

      {/* Laptop Node & Safety Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white/80 backdrop-blur-xl border border-black/[0.06] p-4 space-y-3 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Laptop className="h-4 w-4 text-neutral-500" />
              <h3 className="text-xs font-semibold text-[#1d1d1f]">
                {device?.device_name ?? 'HP EliteBook x360'}
              </h3>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                device?.is_online
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-neutral-100 text-neutral-500'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  device?.is_online ? 'bg-emerald-500' : 'bg-neutral-400'
                }`}
              />
              {device?.is_online ? 'Online' : 'Offline'}
            </span>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] font-medium text-neutral-500">Remote Execution Mode</p>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => toggleRemoteMode('live_control')}
                className={`rounded-xl border px-3 py-2 text-xs font-medium transition-all ${
                  device?.remote_mode === 'live_control'
                    ? 'border-[#1d1d1f] bg-[#1d1d1f] text-white'
                    : 'border-black/10 bg-white text-neutral-700 hover:bg-neutral-50'
                }`}
              >
                Live Control
              </button>
              <button
                onClick={() => toggleRemoteMode('queue_only')}
                className={`rounded-xl border px-3 py-2 text-xs font-medium transition-all ${
                  device?.remote_mode !== 'live_control'
                    ? 'border-[#1d1d1f] bg-[#1d1d1f] text-white'
                    : 'border-black/10 bg-white text-neutral-700 hover:bg-neutral-50'
                }`}
              >
                Queue & Plan
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-black/[0.05] text-[11px]">
            <span className="text-neutral-500">
              Stable Tag: <strong className="font-semibold text-[#1d1d1f]">{device?.current_git_tag ?? 'v0.1.0'}</strong>
            </span>
            <button
              onClick={toggleSafeMode}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                device?.safe_mode
                  ? 'border-amber-300 bg-amber-50 text-amber-800'
                  : 'border-black/10 bg-white text-neutral-600'
              }`}
            >
              Safe Mode: {device?.safe_mode ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        {/* Emergency Kill Switch & Protected Core Card */}
        <div className="rounded-2xl bg-white/80 backdrop-blur-xl border border-black/[0.06] p-4 flex flex-col justify-between space-y-3 shadow-sm">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <h3 className="text-xs font-semibold text-[#1d1d1f]">
                Protected Core & Kill Switch
              </h3>
            </div>
            <p className="text-[11px] text-neutral-500 leading-relaxed">
              Auth, RLS single-user lock, budget caps, and rollback logic are locked from Prime self-edits. Triggering Kill Switch halts queued tasks and forces Safe Mode immediately.
            </p>
          </div>

          <button
            onClick={triggerKillSwitch}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-red-700 transition-colors shadow-sm"
          >
            <OctagonX className="h-4 w-4" />
            <span>Stop Prime (Emergency Kill Switch)</span>
          </button>
        </div>
      </div>

      {/* Live Monthly Budget Meter (USD + NGN) */}
      <div className="rounded-2xl bg-white/80 backdrop-blur-xl border border-black/[0.06] p-4 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-neutral-500" />
            <h3 className="text-xs font-semibold text-[#1d1d1f]">
              Monthly AI Spend Meter ($0 Hosting · Anthropic Only)
            </h3>
          </div>
          <span className="text-xs font-semibold text-[#1d1d1f]">
            {loading ? (
              <TextSkeleton width="w-28" />
            ) : (
              `₦${Number(spend?.month_ngn ?? 0).toLocaleString()} / ₦${Math.round(capNgn).toLocaleString()}`
            )}
          </span>
        </div>

        <div className="space-y-1.5">
          <div className="h-2 w-full rounded-full bg-black/[0.06] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                pct >= 90 ? 'bg-red-500' : pct >= 70 ? 'bg-amber-500' : 'bg-[#1d1d1f]'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-neutral-500">
            <span>
              {loading ? (
                <TextSkeleton width="w-24" />
              ) : (
                `$${Number(spend?.month_usd ?? 0).toFixed(4)} spent of $${Number(spend?.cap_usd ?? 28).toFixed(2)} cap`
              )}
            </span>
            <span>{loading ? <TextSkeleton width="w-10" /> : `${pct}%`}</span>
          </div>
        </div>

        <form onSubmit={saveBudgetConfig} className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-black/[0.05]">
          <div>
            <label className="block text-[10px] font-medium text-neutral-500 mb-1">
              Monthly Hard Cap (USD)
            </label>
            <input
              type="number"
              step="1"
              min="1"
              max="200"
              value={capInput}
              onChange={(e) => setCapInput(e.target.value)}
              className="w-full rounded-lg border border-black/10 bg-white px-2.5 py-1.5 text-xs text-[#1d1d1f]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-medium text-neutral-500 mb-1">
              FX Rate (₦ per $1)
            </label>
            <input
              type="number"
              step="10"
              min="100"
              value={fxInput}
              onChange={(e) => setFxInput(e.target.value)}
              className="w-full rounded-lg border border-black/10 bg-white px-2.5 py-1.5 text-xs text-[#1d1d1f]"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={savingBudget}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1d1d1f] px-3 py-1.5 text-xs font-medium text-white hover:bg-black/85 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{savingBudget ? 'Saving...' : 'Update Cap'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Recent API Usage Table */}
      <div className="rounded-2xl bg-white/80 backdrop-blur-xl border border-black/[0.06] overflow-hidden shadow-sm">
        <div className="px-4 py-3 border-b border-black/[0.05] flex items-center justify-between">
          <span className="text-xs font-semibold text-[#1d1d1f]">Recent AI Usage Logs</span>
          <span className="text-[10px] text-neutral-400">This month</span>
        </div>
        {loading ? (
          <div className="p-4">
            <TextSkeleton width="w-48" />
          </div>
        ) : logs.length === 0 ? (
          <div className="p-5 text-center text-xs text-neutral-400 flex items-center justify-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>No API spend logged yet this month.</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-neutral-50/80 text-neutral-500 border-b border-black/[0.05]">
                <tr>
                  <th className="px-4 py-2 font-medium">Model</th>
                  <th className="px-4 py-2 font-medium">Task</th>
                  <th className="px-4 py-2 font-medium">Tokens (In/Out)</th>
                  <th className="px-4 py-2 font-medium text-right">Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.04]">
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-2 font-medium text-[#1d1d1f]">{log.model}</td>
                    <td className="px-4 py-2 text-neutral-500">{log.task_category}</td>
                    <td className="px-4 py-2 text-neutral-500">
                      {log.tokens_in.toLocaleString()} / {log.tokens_out.toLocaleString()}
                    </td>
                    <td className="px-4 py-2 text-right font-medium text-[#1d1d1f]">
                      ${Number(log.cost_usd).toFixed(4)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}