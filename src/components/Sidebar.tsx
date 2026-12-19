import React, { useState } from 'react';
import {
  Check,
  ExternalLink,
  MessageSquare,
  PanelLeftClose,
  Pencil,
  Plus,
  Search,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import { ApiSettings, ChatSession } from '../types/chat';
import { BrandLogo } from './BrandLogo';

interface SidebarProps {
  open: boolean;
  onCloseMobile: () => void;
  onCollapseDesktop: () => void;
  sessions: ChatSession[];
  activeSessionId: string | null;
  onSelectSession: (id: string) => void;
  onNewChat: () => void;
  onRenameSession: (id: string, title: string) => void;
  onDeleteSession: (id: string) => void;
  onOpenSettings: () => void;
  settings: ApiSettings;
}

function formatShortDate(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  if (isToday) {
    return new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    }).format(date);
  }
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
  }).format(date);
}

function getEndpointSummary(settings: ApiSettings): string {
  if (settings.runtimeMode === 'demo') return 'Demo mode · Local simulator';
  if (settings.runtimeMode === 'builtin') return 'Built-in AI · Server engine';
  try {
    const url = new URL(settings.baseUrl);
    return url.host;
  } catch {
    return settings.baseUrl || 'Custom endpoint';
  }
}

export const Sidebar: React.FC<SidebarProps> = ({
  open,
  onCloseMobile,
  onCollapseDesktop,
  sessions,
  activeSessionId,
  onSelectSession,
  onNewChat,
  onRenameSession,
  onDeleteSession,
  onOpenSettings,
  settings,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  const filteredSessions = sessions.filter((session) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      session.title.toLowerCase().includes(q) ||
      session.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  });

  const startRename = (session: ChatSession, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(session.id);
    setEditDraft(session.title);
  };

  const commitRename = (id: string) => {
    const trimmed = editDraft.trim();
    if (trimmed) {
      onRenameSession(id, trimmed);
    }
    setEditingId(null);
  };

  const sidebarContent = (
    <aside
      aria-label="Chat history sidebar"
      className="flex h-full w-[268px] flex-col border-r border-zinc-800/70 bg-[#09090B]"
    >
      {/* Brand + Collapse */}
      <div className="flex h-13 shrink-0 items-center justify-between border-b border-zinc-800/70 px-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandLogo size="sm" />
          <span className="font-display text-[15px] font-semibold tracking-tight text-white whitespace-nowrap">
            Dark Web AI
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            onCollapseDesktop();
            onCloseMobile();
          }}
          aria-label="Close sidebar"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-800/70 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48]"
        >
          <PanelLeftClose className="h-4 w-4 hidden lg:block" />
          <X className="h-4 w-4 lg:hidden" />
        </button>
      </div>

      {/* New Chat & Search */}
      <div className="space-y-2.5 p-3">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#E11D48] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#BE123C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5 shrink-0" />
          <span>New Chat</span>
        </button>

        {sessions.length > 0 && (
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter history..."
              aria-label="Filter chat history"
              className="w-full rounded-lg border border-zinc-800 bg-[#08090C] py-1.5 pr-3 pl-8 text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#E11D48]"
            />
          </div>
        )}
      </div>

      {/* Chat List */}
      <div className="flex-1 overflow-y-auto px-2.5 pb-3">
        {filteredSessions.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <p className="text-xs text-zinc-500">
              {sessions.length === 0
                ? 'No saved conversations yet.'
                : 'No chats match your filter.'}
            </p>
          </div>
        ) : (
          <ul className="space-y-1" role="list">
            {filteredSessions.map((session) => {
              const isActive = session.id === activeSessionId;
              const isEditing = editingId === session.id;
              const msgCount = session.messages.length;

              return (
                <li key={session.id}>
                  <div
                    onClick={() => {
                      if (!isEditing) {
                        onSelectSession(session.id);
                        onCloseMobile();
                      }
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (!isEditing && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        onSelectSession(session.id);
                        onCloseMobile();
                      }
                    }}
                    className={`group relative flex cursor-pointer items-start gap-2.5 rounded-lg border px-2.5 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] ${
                      isActive
                        ? 'border-zinc-700/80 bg-[#121318] text-white'
                        : 'border-transparent text-zinc-300 hover:border-zinc-800/80 hover:bg-[#0D0E12] hover:text-white'
                    }`}
                  >
                    <MessageSquare
                      className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                        isActive ? 'text-[#E11D48]' : 'text-zinc-500'
                      }`}
                    />

                    <div className="min-w-0 flex-1">
                      {isEditing ? (
                        <div
                          className="flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="text"
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitRename(session.id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            autoFocus
                            className="w-full rounded border border-zinc-700 bg-[#08090C] px-1.5 py-0.5 text-xs text-white focus:border-[#E11D48] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => commitRename(session.id)}
                            aria-label="Save chat title"
                            className="rounded p-1 text-emerald-400 hover:bg-zinc-800"
                          >
                            <Check className="h-3 w-3" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <p className="truncate text-xs font-medium leading-snug">
                            {session.title}
                          </p>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-zinc-500 tabular-nums">
                            <span>
                              {msgCount} {msgCount === 1 ? 'msg' : 'msgs'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{formatShortDate(session.updatedAt)}</span>
                          </div>
                        </>
                      )}
                    </div>

                    {!isEditing && (
                      <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => startRename(session, e)}
                          aria-label={`Rename ${session.title}`}
                          className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E11D48]"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteSession(session.id);
                          }}
                          aria-label={`Delete ${session.title}`}
                          className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-rose-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E11D48]"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Footer Settings & arnzo.com Branding */}
      <div className="space-y-2.5 border-t border-zinc-800/80 p-3">
        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            onCloseMobile();
          }}
          className="flex w-full items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-[#08090C] px-3 py-2.5 text-left transition-colors hover:border-zinc-700 hover:bg-[#111216] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48]"
        >
          <div className="min-w-0">
            <p className="text-xs font-medium text-zinc-200">Settings & API</p>
            <p className="truncate font-mono text-[11px] text-zinc-500">
              {getEndpointSummary(settings)}
            </p>
          </div>
          <Settings2 className="h-4 w-4 shrink-0 text-zinc-400" />
        </button>

        <div className="flex items-center justify-between px-1 text-[11px] text-zinc-500">
          <span>Dark Web AI</span>
          <a
            href="https://arnzo.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-zinc-400 transition-colors hover:text-[#E11D48]"
          >
            <span>arnzo.com</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop Collapsible Sidebar */}
      {open && <div className="hidden lg:block h-full shrink-0">{sidebarContent}</div>}

      {/* Mobile Slide-Over Drawer */}
      {open && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
