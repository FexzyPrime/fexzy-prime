import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  GitBranch,
  ListTodo,
  Plus,
  Clock,
  ShieldAlert,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { TextSkeleton } from './ui/Skeleton';
import type { ApprovalItem, ChangelogEntry, TaskQueueItem } from '../types/prime';

type SubTab = 'approvals' | 'queue' | 'changelog';

export function ApprovalsView({ onApprovalResolved }: { onApprovalResolved: () => void }) {
  const [subTab, setSubTab] = useState<SubTab>('approvals');
  const [loading, setLoading] = useState(true);

  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [tasks, setTasks] = useState<TaskQueueItem[]>([]);
  const [changelog, setChangelog] = useState<ChangelogEntry[]>([]);

  const [editMap, setEditMap] = useState<Record<string, string>>({});
  const [taskType, setTaskType] = useState<TaskQueueItem['task_type']>('custom');
  const [taskInstruction, setTaskInstruction] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    const [appRes, taskRes, logRes] = await Promise.all([
      supabase
        .from('approval_queue')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50),
      supabase
        .from('task_queue')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50),
      supabase
        .from('prime_changelog')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50),
    ]);

    setApprovals((appRes.data ?? []) as ApprovalItem[]);
    setTasks((taskRes.data ?? []) as TaskQueueItem[]);
    setChangelog((logRes.data ?? []) as ChangelogEntry[]);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const resolveApproval = async (
    item: ApprovalItem,
    decision: 'approved' | 'rejected'
  ) => {
    const editedText = editMap[item.id];
    const hasEdit = editedText !== undefined && editedText.trim().length > 0;
    const status =
      decision === 'rejected'
        ? 'rejected'
        : hasEdit
        ? 'edited_and_approved'
        : 'approved';

    const userEditedPayload = hasEdit ? { edited_text: editedText.trim() } : null;

    await supabase
      .from('approval_queue')
      .update({
        status,
        user_edited_payload: userEditedPayload,
        resolved_at: new Date().toISOString(),
      })
      .eq('id', item.id);

    // If approving a Core Fact contradiction update, apply it immediately to core_facts
    if (decision === 'approved' && item.action_type === 'fact_update') {
      const p = item.payload as {
        category?: string;
        fact_key?: string;
        new_value?: string;
      };
      const finalValue = hasEdit ? editedText.trim() : p.new_value;
      if (p.category && p.fact_key && finalValue) {
        await supabase.from('core_facts').upsert(
          {
            category: p.category,
            fact_key: p.fact_key,
            fact_value: finalValue,
            source_type: 'verified_edit',
            is_active: true,
          },
          { onConflict: 'category,fact_key' }
        );
      }
    }

    await loadData();
    onApprovalResolved();
  };

  const addQueuedTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskInstruction.trim()) return;
    setSubmitting(true);
    await supabase.from('task_queue').insert({
      device_id: 'fexzy-elitebook',
      task_type: taskType,
      instruction: taskInstruction.trim(),
      status: 'queued',
    });
    setTaskInstruction('');
    setSubmitting(false);
    await loadData();
  };

  const cancelTask = async (id: string) => {
    await supabase.from('task_queue').update({ status: 'cancelled' }).eq('id', id);
    await loadData();
  };

  const pendingApprovals = approvals.filter((a) => a.status === 'pending');

  return (
    <div className="space-y-4">
      <div className="inline-flex rounded-xl bg-white/80 backdrop-blur-xl border border-black/[0.06] p-1 shadow-sm">
        <button
          onClick={() => setSubTab('approvals')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
            subTab === 'approvals' ? 'bg-[#1d1d1f] text-white' : 'text-neutral-600'
          }`}
        >
          <ShieldAlert className="h-3.5 w-3.5" />
          <span>Approvals</span>
          <span className="text-[10px] opacity-75">
            {loading ? '·' : pendingApprovals.length}
          </span>
        </button>
        <button
          onClick={() => setSubTab('queue')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
            subTab === 'queue' ? 'bg-[#1d1d1f] text-white' : 'text-neutral-600'
          }`}
        >
          <ListTodo className="h-3.5 w-3.5" />
          <span>Laptop Queue</span>
          <span className="text-[10px] opacity-75">
            {loading ? '·' : tasks.filter((t) => t.status === 'queued').length}
          </span>
        </button>
        <button
          onClick={() => setSubTab('changelog')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
            subTab === 'changelog' ? 'bg-[#1d1d1f] text-white' : 'text-neutral-600'
          }`}
        >
          <GitBranch className="h-3.5 w-3.5" />
          <span>Change Log</span>
        </button>
      </div>

      {/* APPROVALS INBOX */}
      {subTab === 'approvals' && (
        <div className="space-y-3">
          {loading ? (
            <div className="rounded-2xl bg-white/80 border border-black/[0.06] p-4 space-y-2">
              <TextSkeleton width="w-48" />
              <div />
              <TextSkeleton width="w-72" />
            </div>
          ) : approvals.length === 0 ? (
            <div className="rounded-2xl bg-white/80 backdrop-blur-xl border border-black/[0.06] p-6 text-center text-xs text-neutral-400">
              No pending approvals. Drafted messages, website previews, fact updates, and self-improvement PRs will appear here before executing.
            </div>
          ) : (
            approvals.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl bg-white/80 backdrop-blur-xl border border-black/[0.06] p-4 space-y-2.5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-[10px]">
                      <span className="rounded bg-black/[0.06] px-1.5 py-0.5 font-semibold uppercase text-neutral-700">
                        {item.action_type.replace(/_/g, ' ')}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-semibold uppercase ${
                          item.risk_level === 'high'
                            ? 'bg-red-50 text-red-700'
                            : item.risk_level === 'medium'
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {item.risk_level} risk
                      </span>
                    </div>
                    <h4 className="mt-1 text-xs font-semibold text-[#1d1d1f]">
                      {item.title}
                    </h4>
                  </div>

                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${
                      item.status === 'pending'
                        ? 'bg-amber-50 text-amber-800'
                        : item.status === 'rejected'
                        ? 'bg-red-50 text-red-700'
                        : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {item.status.replace(/_/g, ' ')}
                  </span>
                </div>

                {item.diff_preview && (
                  <pre className="rounded-xl bg-[#f5f5f7] border border-black/[0.05] p-3 text-[11px] font-mono text-neutral-700 overflow-x-auto whitespace-pre-wrap">
                    {item.diff_preview}
                  </pre>
                )}

                {item.status === 'pending' && (
                  <div className="space-y-2 pt-1">
                    <textarea
                      rows={2}
                      value={editMap[item.id] ?? ''}
                      onChange={(e) =>
                        setEditMap((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      placeholder="Optional: type an edit before approving (Prime learns from your edits)"
                      className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-xs text-[#1d1d1f] placeholder:text-neutral-400 focus:border-[#1d1d1f] focus:outline-none"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => resolveApproval(item, 'approved')}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#1d1d1f] px-3 py-1.5 text-xs font-medium text-white hover:bg-black/85"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{editMap[item.id]?.trim() ? 'Save Edit & Approve' : 'Approve'}</span>
                      </button>
                      <button
                        onClick={() => resolveApproval(item, 'rejected')}
                        className="inline-flex items-center gap-1 rounded-lg border border-black/10 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* LAPTOP TASK QUEUE */}
      {subTab === 'queue' && (
        <div className="space-y-3">
          <form
            onSubmit={addQueuedTask}
            className="rounded-2xl bg-white/80 backdrop-blur-xl border border-black/[0.06] p-4 space-y-2.5 shadow-sm"
          >
            <h3 className="text-xs font-semibold text-[#1d1d1f]">
              Queue Task for HP EliteBook
            </h3>
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={taskType}
                onChange={(e) => setTaskType(e.target.value as TaskQueueItem['task_type'])}
                className="rounded-lg border border-black/10 bg-white px-2.5 py-2 text-xs text-[#1d1d1f]"
              >
                <option value="web_build">Website Build</option>
                <option value="video_edit">Video Edit (Auto)</option>
                <option value="capcut_edit">CapCut Windows Edit</option>
                <option value="whatsapp_check">Check WhatsApp</option>
                <option value="gmail_check">Check Gmail</option>
                <option value="self_improve">Self-Improvement Task</option>
                <option value="custom">Custom</option>
              </select>
              <input
                value={taskInstruction}
                onChange={(e) => setTaskInstruction(e.target.value)}
                placeholder="Describe what Prime should run when your laptop is online..."
                className="flex-1 rounded-lg border border-black/10 bg-white px-3 py-2 text-xs text-[#1d1d1f] placeholder:text-neutral-400 focus:border-[#1d1d1f] focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting || !taskInstruction.trim()}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#1d1d1f] px-3 py-2 text-xs font-medium text-white hover:bg-black/85 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Queue</span>
              </button>
            </div>
          </form>

          <div className="rounded-2xl bg-white/80 backdrop-blur-xl border border-black/[0.06] divide-y divide-black/[0.05] shadow-sm">
            {tasks.length === 0 ? (
              <p className="p-5 text-center text-xs text-neutral-400">
                Task queue is empty.
              </p>
            ) : (
              tasks.map((t) => (
                <div key={t.id} className="px-4 py-3 flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1.5 text-[10px]">
                      <span className="rounded bg-black/[0.05] px-1.5 py-0.5 font-semibold uppercase text-neutral-600">
                        {t.task_type.replace(/_/g, ' ')}
                      </span>
                      <span className="inline-flex items-center gap-1 text-neutral-400">
                        <Clock className="h-2.5 w-2.5" />
                        {new Date(t.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#1d1d1f]">{t.instruction}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-medium capitalize text-neutral-600">
                      {t.status}
                    </span>
                    {t.status === 'queued' && (
                      <button
                        onClick={() => cancelTask(t.id)}
                        className="text-[11px] font-medium text-neutral-400 hover:text-red-600"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* SELF-IMPROVEMENT CHANGE LOG */}
      {subTab === 'changelog' && (
        <div className="rounded-2xl bg-white/80 backdrop-blur-xl border border-black/[0.06] divide-y divide-black/[0.05] shadow-sm">
          {changelog.length === 0 ? (
            <p className="p-6 text-center text-xs text-neutral-400">
              No self-improvement code changes yet. In Phase 5, every sandboxed PR Prime proposes will record what changed, why, expected gain, and test results here.
            </p>
          ) : (
            changelog.map((entry) => (
              <div key={entry.id} className="p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#1d1d1f]">{entry.title}</span>
                  <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-medium capitalize text-neutral-700">
                    {entry.status}
                  </span>
                </div>
                <p className="text-[11px] font-mono text-neutral-400">{entry.git_branch}</p>
                <p className="text-xs text-neutral-700">
                  <strong className="font-semibold">What:</strong> {entry.what_changed}
                </p>
                <p className="text-xs text-neutral-700">
                  <strong className="font-semibold">Why:</strong> {entry.why_changed}
                </p>
                <p className="text-xs text-neutral-700">
                  <strong className="font-semibold">Expected Gain:</strong> {entry.expected_gain}
                </p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}