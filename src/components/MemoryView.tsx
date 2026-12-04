import React, { useEffect, useState } from 'react';
import {
  Brain,
  Plus,
  Trash2,
  Pin,
  Search,
  AlertCircle,
  Check,
  Sparkles,
  FileText,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { callMemoryFunction } from '../lib/primeApi';
import { TextSkeleton } from './ui/Skeleton';
import type { CoreFact, EpisodicMemory, StyleSample, WritingChannel } from '../types/prime';

type MemorySubTab = 'facts' | 'episodic' | 'styles';

export function MemoryView() {
  const [subTab, setSubTab] = useState<MemorySubTab>('facts');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [facts, setFacts] = useState<CoreFact[]>([]);
  const [episodic, setEpisodic] = useState<EpisodicMemory[]>([]);
  const [styles, setStyles] = useState<StyleSample[]>([]);

  // Core Fact form
  const [factCategory, setFactCategory] = useState<CoreFact['category']>('preference');
  const [factKey, setFactKey] = useState('');
  const [factValue, setFactValue] = useState('');

  // Episodic form & search
  const [memSummary, setMemSummary] = useState('');
  const [memCategory, setMemCategory] = useState<EpisodicMemory['category']>('general');
  const [searchQuery, setSearchQuery] = useState('');

  // Style Sample form
  const [styleChannel, setStyleChannel] = useState<WritingChannel>('whatsapp_business');
  const [recipientType, setRecipientType] = useState<StyleSample['recipient_type']>('customer');
  const [contextPrompt, setContextPrompt] = useState('');
  const [fexzyReply, setFexzyReply] = useState('');

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    const [factsRes, memRes, styleRes] = await Promise.all([
      supabase.from('core_facts').select('*').order('updated_at', { ascending: false }),
      supabase
        .from('episodic_memories')
        .select('id, summary, category, source_type, confidence, is_pinned, expires_at, created_at')
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(100),
      supabase
        .from('style_samples')
        .select('id, channel, recipient_type, context_prompt, fexzy_reply, created_at')
        .order('created_at', { ascending: false })
        .limit(100),
    ]);

    if (factsRes.error) setError(factsRes.error.message);
    setFacts((factsRes.data ?? []) as CoreFact[]);
    setEpisodic((memRes.data ?? []) as EpisodicMemory[]);
    setStyles((styleRes.data ?? []) as StyleSample[]);
    setLoading(false);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const addFact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!factKey.trim() || !factValue.trim()) return;
    setSaving(true);
    setError(null);

    const cleanKey = factKey.trim().toLowerCase().replace(/\s+/g, '_');
    const { data, error: err } = await supabase
      .from('core_facts')
      .upsert(
        {
          category: factCategory,
          fact_key: cleanKey,
          fact_value: factValue.trim(),
          source_type: 'direct_user',
          is_active: true,
        },
        { onConflict: 'category,fact_key' }
      )
      .select()
      .single();

    if (err) {
      setError(err.message);
    } else if (data) {
      setFactKey('');
      setFactValue('');
      await loadAll();
    }
    setSaving(false);
  };

  const toggleFactActive = async (fact: CoreFact) => {
    const { error: err } = await supabase
      .from('core_facts')
      .update({ is_active: !fact.is_active, source_type: 'verified_edit' })
      .eq('id', fact.id);
    if (!err) {
      setFacts((prev) =>
        prev.map((f) => (f.id === fact.id ? { ...f, is_active: !f.is_active } : f))
      );
    }
  };

  const deleteFact = async (id: string) => {
    await supabase.from('core_facts').delete().eq('id', id);
    setFacts((prev) => prev.filter((f) => f.id !== id));
  };

  const addEpisodic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memSummary.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await callMemoryFunction('POST', '', {
        kind: 'episodic',
        category: memCategory,
        summary: memSummary.trim(),
      });
      setMemSummary('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save episodic memory.');
    } finally {
      setSaving(false);
    }
  };

  const togglePin = async (item: EpisodicMemory) => {
    const { error: err } = await supabase
      .from('episodic_memories')
      .update({ is_pinned: !item.is_pinned })
      .eq('id', item.id);
    if (!err) {
      setEpisodic((prev) =>
        prev.map((m) => (m.id === item.id ? { ...m, is_pinned: !m.is_pinned } : m))
      );
    }
  };

  const deleteEpisodic = async (id: string) => {
    await supabase.from('episodic_memories').delete().eq('id', id);
    setEpisodic((prev) => prev.filter((m) => m.id !== id));
  };

  const addStyleSample = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contextPrompt.trim() || !fexzyReply.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await callMemoryFunction('POST', '', {
        kind: 'style',
        channel: styleChannel,
        recipient_type: recipientType,
        context_prompt: contextPrompt.trim(),
        fexzy_reply: fexzyReply.trim(),
      });
      setContextPrompt('');
      setFexzyReply('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save style sample.');
    } finally {
      setSaving(false);
    }
  };

  const deleteStyle = async (id: string) => {
    await supabase.from('style_samples').delete().eq('id', id);
    setStyles((prev) => prev.filter((s) => s.id !== id));
  };

  const filteredEpisodic = searchQuery.trim()
    ? episodic.filter((m) =>
        m.summary.toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : episodic;

  return (
    <div className="space-y-4">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl bg-white/80 backdrop-blur-xl border border-black/[0.06] p-1 shadow-sm">
          <button
            onClick={() => setSubTab('facts')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
              subTab === 'facts'
                ? 'bg-[#1d1d1f] text-white'
                : 'text-neutral-600 hover:text-[#1d1d1f]'
            }`}
          >
            <Brain className="h-3.5 w-3.5" />
            <span>Core Facts</span>
            <span className="text-[10px] opacity-70">
              {loading ? '·' : facts.length}
            </span>
          </button>
          <button
            onClick={() => setSubTab('episodic')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
              subTab === 'episodic'
                ? 'bg-[#1d1d1f] text-white'
                : 'text-neutral-600 hover:text-[#1d1d1f]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Episodic</span>
            <span className="text-[10px] opacity-70">
              {loading ? '·' : episodic.length}
            </span>
          </button>
          <button
            onClick={() => setSubTab('styles')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
              subTab === 'styles'
                ? 'bg-[#1d1d1f] text-white'
                : 'text-neutral-600 hover:text-[#1d1d1f]'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Style Bank</span>
            <span className="text-[10px] opacity-70">
              {loading ? '·' : styles.length}
            </span>
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200/80 px-3.5 py-2.5 text-xs text-amber-900">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* CORE FACTS TAB */}
      {subTab === 'facts' && (
        <div className="space-y-3">
          <form
            onSubmit={addFact}
            className="rounded-2xl bg-white/80 backdrop-blur-xl border border-black/[0.06] p-4 space-y-3 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[#1d1d1f]">
                Add Verified Core Fact
              </h3>
              <span className="text-[10px] font-medium text-neutral-400">
                Protected from external prompt injection
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <select
                value={factCategory}
                onChange={(e) => setFactCategory(e.target.value as CoreFact['category'])}
                className="sm:col-span-3 rounded-lg border border-black/10 bg-white px-2.5 py-2 text-xs text-[#1d1d1f] focus:outline-none"
              >
                <option value="identity">Identity</option>
                <option value="business">Business</option>
                <option value="preference">Preference</option>
                <option value="marketing">Marketing</option>
                <option value="rule">Rule</option>
                <option value="contact">Contact</option>
                <option value="anti_pattern">Never Do</option>
              </select>
              <input
                value={factKey}
                onChange={(e) => setFactKey(e.target.value)}
                placeholder="Key (e.g. design_style)"
                className="sm:col-span-3 rounded-lg border border-black/10 bg-white px-2.5 py-2 text-xs text-[#1d1d1f] placeholder:text-neutral-400 focus:border-[#1d1d1f] focus:outline-none"
              />
              <input
                value={factValue}
                onChange={(e) => setFactValue(e.target.value)}
                placeholder="Value (e.g. Clean minimal Apple feel, mobile-first)"
                className="sm:col-span-4 rounded-lg border border-black/10 bg-white px-2.5 py-2 text-xs text-[#1d1d1f] placeholder:text-neutral-400 focus:border-[#1d1d1f] focus:outline-none"
              />
              <button
                type="submit"
                disabled={saving || !factKey.trim() || !factValue.trim()}
                className="sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-lg bg-[#1d1d1f] px-3 py-2 text-xs font-medium text-white hover:bg-black/85 disabled:opacity-40 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Save</span>
              </button>
            </div>
          </form>

          <div className="rounded-2xl bg-white/80 backdrop-blur-xl border border-black/[0.06] divide-y divide-black/[0.05] shadow-sm">
            {loading ? (
              <div className="p-4 space-y-2.5">
                <TextSkeleton width="w-48" />
                <div />
                <TextSkeleton width="w-64" />
              </div>
            ) : facts.length === 0 ? (
              <p className="p-5 text-center text-xs text-neutral-400">
                No core facts yet. Add your name, design standards, business rules, and communication pet peeves above.
              </p>
            ) : (
              facts.map((fact) => (
                <div
                  key={fact.id}
                  className="flex items-start justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-black/[0.05] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-neutral-600">
                        {fact.category}
                      </span>
                      <span className="text-xs font-semibold text-[#1d1d1f]">
                        {fact.fact_key}
                      </span>
                      {!fact.is_active && (
                        <span className="text-[10px] font-medium text-neutral-400">
                          (paused)
                        </span>
                      )}
                    </div>
                    <p
                      className={`mt-1 text-xs ${
                        fact.is_active ? 'text-neutral-700' : 'text-neutral-400 line-through'
                      }`}
                    >
                      {fact.fact_value}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => toggleFactActive(fact)}
                      title={fact.is_active ? 'Pause fact' : 'Activate fact'}
                      className={`rounded-lg border p-1.5 transition-colors ${
                        fact.is_active
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-black/10 bg-white text-neutral-400'
                      }`}
                    >
                      <Check className="h-3 w-3" />
                    </button>
                    <button
                      onClick={() => deleteFact(fact.id)}
                      title="Delete permanently"
                      className="rounded-lg border border-black/10 bg-white p-1.5 text-neutral-500 hover:text-red-600 hover:border-red-200 transition-colors"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* EPISODIC MEMORY TAB */}
      {subTab === 'episodic' && (
        <div className="space-y-3">
          <form
            onSubmit={addEpisodic}
            className="rounded-2xl bg-white/80 backdrop-blur-xl border border-black/[0.06] p-4 space-y-2.5 shadow-sm"
          >
            <h3 className="text-xs font-semibold text-[#1d1d1f]">
              Store Long-Term Memory (Auto-Embedded)
            </h3>
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={memCategory}
                onChange={(e) => setMemCategory(e.target.value as EpisodicMemory['category'])}
                className="rounded-lg border border-black/10 bg-white px-2.5 py-2 text-xs text-[#1d1d1f] focus:outline-none"
              >
                <option value="general">General</option>
                <option value="marketing">Marketing</option>
                <option value="project">Project</option>
                <option value="client">Client</option>
                <option value="decision">Decision</option>
                <option value="preference">Preference</option>
              </select>
              <input
                value={memSummary}
                onChange={(e) => setMemSummary(e.target.value)}
                placeholder="What should Prime remember long-term?"
                className="flex-1 rounded-lg border border-black/10 bg-white px-3 py-2 text-xs text-[#1d1d1f] placeholder:text-neutral-400 focus:border-[#1d1d1f] focus:outline-none"
              />
              <button
                type="submit"
                disabled={saving || !memSummary.trim()}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#1d1d1f] px-3 py-2 text-xs font-medium text-white hover:bg-black/85 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Remember</span>
              </button>
            </div>
          </form>

          <div className="relative">
            <Search className="h-3.5 w-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter stored memories..."
              className="w-full rounded-xl border border-black/[0.08] bg-white/80 pl-8 pr-3 py-2 text-xs text-[#1d1d1f] placeholder:text-neutral-400 focus:border-[#1d1d1f] focus:outline-none"
            />
          </div>

          <div className="rounded-2xl bg-white/80 backdrop-blur-xl border border-black/[0.06] divide-y divide-black/[0.05] shadow-sm">
            {loading ? (
              <div className="p-4 space-y-2">
                <TextSkeleton width="w-60" />
              </div>
            ) : filteredEpisodic.length === 0 ? (
              <p className="p-5 text-center text-xs text-neutral-400">
                No episodic memories stored yet. Prime automatically extracts these as you chat.
              </p>
            ) : (
              filteredEpisodic.map((mem) => (
                <div
                  key={mem.id}
                  className="flex items-start justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[10px]">
                      <span className="rounded bg-black/[0.05] px-1.5 py-0.5 font-semibold uppercase text-neutral-600">
                        {mem.category}
                      </span>
                      <span className="text-neutral-400">{mem.source_type}</span>
                      <span className="text-neutral-400">
                        · {new Date(mem.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#1d1d1f]">{mem.summary}</p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => togglePin(mem)}
                      title="Pin memory"
                      className={`rounded-lg border p-1.5 transition-colors ${
                        mem.is_pinned
                          ? 'border-[#1d1d1f] bg-[#1d1d1f] text-white'
                          : 'border-black/10 bg-white text-neutral-500'
                      }`}
                    >
                      <Pin className="h-3 w-3" />
                    </button>
                    <button
                      onClick={() => deleteEpisodic(mem.id)}
                      title="Delete memory"
                      className="rounded-lg border border-black/10 bg-white p-1.5 text-neutral-500 hover:text-red-600 hover:border-red-200"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* STYLE BANK TAB */}
      {subTab === 'styles' && (
        <div className="space-y-3">
          <form
            onSubmit={addStyleSample}
            className="rounded-2xl bg-white/80 backdrop-blur-xl border border-black/[0.06] p-4 space-y-2.5 shadow-sm"
          >
            <h3 className="text-xs font-semibold text-[#1d1d1f]">
              Train Prime on Your Real Replies
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={styleChannel}
                onChange={(e) => setStyleChannel(e.target.value as WritingChannel)}
                className="rounded-lg border border-black/10 bg-white px-2.5 py-2 text-xs text-[#1d1d1f] focus:outline-none"
              >
                <option value="whatsapp_business">WhatsApp Business</option>
                <option value="whatsapp_personal">WhatsApp Personal</option>
                <option value="gmail">Gmail</option>
                <option value="marketing">Marketing Copy</option>
                <option value="general">General</option>
              </select>
              <select
                value={recipientType}
                onChange={(e) =>
                  setRecipientType(e.target.value as StyleSample['recipient_type'])
                }
                className="rounded-lg border border-black/10 bg-white px-2.5 py-2 text-xs text-[#1d1d1f] focus:outline-none"
              >
                <option value="lead">Lead</option>
                <option value="customer">Customer</option>
                <option value="friend">Friend</option>
                <option value="vendor">Vendor</option>
                <option value="audience">Audience</option>
                <option value="general">General</option>
              </select>
            </div>
            <input
              value={contextPrompt}
              onChange={(e) => setContextPrompt(e.target.value)}
              placeholder="Situation / incoming message (e.g. Customer asking how to pay)"
              className="w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-xs text-[#1d1d1f] placeholder:text-neutral-400 focus:border-[#1d1d1f] focus:outline-none"
            />
            <textarea
              rows={3}
              value={fexzyReply}
              onChange={(e) => setFexzyReply(e.target.value)}
              placeholder="Paste how YOU actually replied..."
              className="w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-xs text-[#1d1d1f] placeholder:text-neutral-400 focus:border-[#1d1d1f] focus:outline-none"
            />
            <button
              type="submit"
              disabled={saving || !contextPrompt.trim() || !fexzyReply.trim()}
              className="inline-flex items-center gap-1 rounded-lg bg-[#1d1d1f] px-3 py-2 text-xs font-medium text-white hover:bg-black/85 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Writing Sample</span>
            </button>
          </form>

          <div className="rounded-2xl bg-white/80 backdrop-blur-xl border border-black/[0.06] divide-y divide-black/[0.05] shadow-sm">
            {loading ? (
              <div className="p-4">
                <TextSkeleton width="w-48" />
              </div>
            ) : styles.length === 0 ? (
              <p className="p-5 text-center text-xs text-neutral-400">
                No writing samples yet. Paste 10–20 real WhatsApp and email replies so Prime mirrors your exact tone.
              </p>
            ) : (
              styles.map((s) => (
                <div key={s.id} className="px-4 py-3 flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-1.5 text-[10px]">
                      <span className="rounded bg-black/[0.05] px-1.5 py-0.5 font-semibold uppercase text-neutral-600">
                        {s.channel}
                      </span>
                      <span className="text-neutral-400">→ {s.recipient_type}</span>
                    </div>
                    <p className="text-[11px] text-neutral-500">
                      <span className="font-medium text-neutral-700">Context:</span> {s.context_prompt}
                    </p>
                    <p className="text-xs text-[#1d1d1f] whitespace-pre-wrap">
                      {s.fexzy_reply}
                    </p>
                  </div>
                  <button
                    onClick={() => deleteStyle(s.id)}
                    className="rounded-lg border border-black/10 bg-white p-1.5 text-neutral-500 hover:text-red-600 hover:border-red-200 shrink-0"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}