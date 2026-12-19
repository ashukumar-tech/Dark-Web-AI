import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Search,
  Send,
  Shield,
  Terminal,
  X,
} from 'lucide-react';
import {
  SECURITY_PROMPT_TEMPLATES,
  SecurityPromptTemplate,
  TEMPLATE_CATEGORIES,
  TemplateCategoryId,
} from '../lib/securityTemplates';

interface PromptTemplatesModalProps {
  open: boolean;
  onClose: () => void;
  activeSystemPrompt: string;
  onLoadSystemPrompt: (systemPrompt: string, starterQuery?: string) => void;
}

export const PromptTemplatesModal: React.FC<PromptTemplatesModalProps> = ({
  open,
  onClose,
  activeSystemPrompt,
  onLoadSystemPrompt,
}) => {
  const [category, setCategory] = useState<TemplateCategoryId>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(SECURITY_PROMPT_TEMPLATES[0].id);
  const [editedPrompt, setEditedPrompt] = useState<string>(
    SECURITY_PROMPT_TEMPLATES[0].systemPrompt
  );
  const [copied, setCopied] = useState(false);

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SECURITY_PROMPT_TEMPLATES.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.framework.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.systemPrompt.toLowerCase().includes(q)
      );
    });
  }, [category, search]);

  const selectedTemplate: SecurityPromptTemplate = useMemo(() => {
    return (
      filteredTemplates.find((t) => t.id === selectedId) ??
      filteredTemplates[0] ??
      SECURITY_PROMPT_TEMPLATES[0]
    );
  }, [filteredTemplates, selectedId]);

  useEffect(() => {
    if (selectedTemplate) {
      setEditedPrompt(selectedTemplate.systemPrompt);
    }
  }, [selectedTemplate]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(editedPrompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const isCurrentlyActive =
    activeSystemPrompt.trim() === editedPrompt.trim() && editedPrompt.trim().length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="security-templates-title"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-zinc-800 bg-[#09090B]">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 border-b border-zinc-800 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-[#08090C] text-[#E11D48]">
              <Shield className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2
                id="security-templates-title"
                className="font-display text-base font-semibold text-white truncate"
              >
                Cybersecurity &amp; Pentesting Prompt Templates
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400 truncate">
                Load pre-built red-team, OWASP, MITRE ATT&amp;CK, and vulnerability triage scripts directly into your system prompt.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close prompt templates"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search & Category Filter Bar */}
        <div className="space-y-2.5 border-b border-zinc-800/80 bg-[#08090C] px-5 py-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search templates by framework, TTP, OWASP, CVE, IAM, Sigma..."
              aria-label="Search security prompt templates"
              className="w-full rounded-lg border border-zinc-800 bg-[#09090B] py-2 pr-3 pl-9 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#E11D48]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {TEMPLATE_CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#E11D48] text-white'
                      : 'border border-zinc-800 bg-[#09090B] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Split Master-Detail Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-zinc-800/80 overflow-hidden md:grid-cols-12 md:divide-x md:divide-y-0">
          {/* Left Template List */}
          <div className="max-h-56 overflow-y-auto p-3 md:col-span-5 md:max-h-none">
            {filteredTemplates.length === 0 ? (
              <div className="px-3 py-8 text-center text-xs text-zinc-500">
                No prompt templates match your search filter.
              </div>
            ) : (
              <ul className="space-y-1.5" role="list">
                {filteredTemplates.map((template) => {
                  const selected = selectedTemplate.id === template.id;
                  const loaded =
                    activeSystemPrompt.trim() === template.systemPrompt.trim();
                  return (
                    <li key={template.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(template.id)}
                        className={`w-full rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] ${
                          selected
                            ? 'border-[#E11D48] bg-[#E11D48]/10'
                            : 'border-zinc-800/80 bg-[#08090C] hover:border-zinc-700 hover:bg-[#121318]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-display text-xs font-semibold text-zinc-100">
                            {template.title}
                          </span>
                          {loaded && (
                            <span className="text-[11px] font-medium text-emerald-400 whitespace-nowrap shrink-0">
                              Loaded
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-zinc-400">
                          <span className="text-rose-300">{template.categoryLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate font-mono text-zinc-500">
                            {template.framework}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-zinc-400">
                          {template.summary}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Right Script Inspector & Loader */}
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4 md:col-span-7">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-display text-sm font-semibold text-white">
                  {selectedTemplate.title}
                </h3>
                <p className="mt-0.5 text-[11px] text-zinc-400">
                  <span>{selectedTemplate.categoryLabel}</span>
                  <span className="mx-1.5 text-zinc-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono">{selectedTemplate.framework}</span>
                </p>
              </div>

              <button
                type="button"
                onClick={handleCopyScript}
                className="inline-flex h-7 items-center gap-1.5 rounded-md border border-zinc-800 bg-[#08090C] px-2.5 text-[11px] font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white whitespace-nowrap shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" />
                    <span className="text-emerald-400">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>Copy Script</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex-1 space-y-3">
              <div>
                <label
                  htmlFor="template-script-editor"
                  className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-zinc-300"
                >
                  <span>System Prompt Analysis Script (editable before loading)</span>
                  <span className="font-mono text-zinc-500 tabular-nums">
                    {editedPrompt.length} chars
                  </span>
                </label>
                <textarea
                  id="template-script-editor"
                  value={editedPrompt}
                  onChange={(e) => setEditedPrompt(e.target.value)}
                  rows={10}
                  className="w-full resize-y rounded-lg border border-zinc-800 bg-[#08090C] p-3 font-mono text-xs leading-relaxed text-zinc-200 focus:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#E11D48]"
                />
              </div>

              <div className="rounded-lg border border-zinc-800/80 bg-[#08090C] p-3">
                <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-zinc-300">
                  <Terminal className="h-3.5 w-3.5 text-[#E11D48]" />
                  <span>Included Starter Query</span>
                </div>
                <p className="text-xs leading-relaxed text-zinc-400">
                  {selectedTemplate.starterQuery}
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-3">
              <span className="text-[11px] text-zinc-500">
                For authorized security testing &amp; defensive research
              </span>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onLoadSystemPrompt(editedPrompt);
                    onClose();
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-700 bg-[#121318] px-3 text-xs font-medium text-zinc-100 transition-colors hover:border-zinc-600 hover:bg-zinc-800 whitespace-nowrap shrink-0"
                >
                  <Shield className="h-3.5 w-3.5 text-[#E11D48]" />
                  <span>
                    {isCurrentlyActive ? 'Re-apply System Prompt' : 'Load System Prompt'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onLoadSystemPrompt(editedPrompt, selectedTemplate.starterQuery);
                    onClose();
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#E11D48] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#BE123C] whitespace-nowrap shrink-0"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Load + Prefill Chat</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
