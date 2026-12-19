import React, { useState } from 'react';
import {
  Download,
  EyeOff,
  Monitor,
  PanelLeft,
  Pause,
  Play,
  RefreshCw,
  Settings2,
  ShieldAlert,
  X,
} from 'lucide-react';
import { ApiSettings, ConnectionStatus, ThreatBulletin } from '../types/chat';
import { BrandLogo } from './BrandLogo';

interface TopBarProps {
  chatTitle: string;
  hasMessages: boolean;
  ephemeralMode: boolean;
  onToggleEphemeral: () => void;
  onExportMarkdown: () => void;
  onOpenWindowsDownload: () => void;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  status: ConnectionStatus;
  settings: ApiSettings;
  onTestConnection: () => void;
  onOpenSettings: () => void;
  bulletins: ThreatBulletin[];
  intelLoading: boolean;
  intelError: string | null;
  onRefreshIntel: () => void;
  onAnalyzeBulletin: (bulletin: ThreatBulletin) => void;
}

const STATUS_CONFIG: Record<
  ConnectionStatus,
  { label: string; dotClass: string; textClass: string; borderClass: string }
> = {
  connected: {
    label: 'Connected',
    dotClass: 'bg-emerald-500',
    textClass: 'text-emerald-400',
    borderClass: 'border-emerald-500/25 bg-emerald-500/10',
  },
  streaming: {
    label: 'Streaming',
    dotClass: 'bg-[#E11D48] animate-pulse',
    textClass: 'text-rose-300',
    borderClass: 'border-[#E11D48]/35 bg-[#E11D48]/10',
  },
  offline: {
    label: 'Offline',
    dotClass: 'bg-zinc-500',
    textClass: 'text-zinc-400',
    borderClass: 'border-zinc-800 bg-[#09090B]',
  },
  testing: {
    label: 'Testing',
    dotClass: 'bg-amber-400 animate-pulse',
    textClass: 'text-amber-300',
    borderClass: 'border-amber-500/30 bg-amber-500/10',
  },
};

export const TopBar: React.FC<TopBarProps> = ({
  chatTitle,
  hasMessages,
  ephemeralMode,
  onToggleEphemeral,
  onExportMarkdown,
  onOpenWindowsDownload,
  sidebarOpen,
  onToggleSidebar,
  status,
  settings,
  onTestConnection,
  onOpenSettings,
  bulletins,
  intelLoading,
  intelError,
  onRefreshIntel,
  onAnalyzeBulletin,
}) => {
  const [tickerPaused, setTickerPaused] = useState(false);
  const [tickerCollapsed, setTickerCollapsed] = useState(true);
  const activeStatus = STATUS_CONFIG[status];

  const modeLabel =
    settings.runtimeMode === 'demo'
      ? 'Demo'
      : settings.runtimeMode === 'builtin'
      ? 'Built-in'
      : '/v1';

  return (
    <header className="shrink-0 border-b border-zinc-800/70 bg-[#08090C]/95 backdrop-blur-sm">
      <div className="flex h-13 items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-[#09090B] text-zinc-400 transition-colors hover:border-zinc-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] shrink-0 ${
              sidebarOpen ? 'lg:hidden' : ''
            }`}
          >
            <PanelLeft className="h-4 w-4" />
          </button>

          <div className="min-w-0 flex items-center gap-2.5">
            <BrandLogo size="xs" />
            <h2 className="truncate font-display text-sm font-semibold tracking-tight text-zinc-100">
              {chatTitle}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onTestConnection}
            disabled={status === 'testing' || status === 'streaming'}
            title="Click to test active endpoint connection"
            className="inline-flex h-8 items-center gap-2 rounded-lg border border-zinc-800/90 bg-[#09090B] px-2.5 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] whitespace-nowrap shrink-0"
          >
            <span className={`h-1.5 w-1.5 rounded-full ${activeStatus.dotClass}`} />
            <span className={activeStatus.textClass}>{activeStatus.label}</span>
            <span className="hidden sm:inline text-zinc-500 font-normal">
              · {modeLabel}
            </span>
            <RefreshCw
              className={`h-3 w-3 text-zinc-500 ${status === 'testing' ? 'animate-spin' : ''}`}
            />
          </button>

          <button
            type="button"
            onClick={onToggleEphemeral}
            aria-pressed={ephemeralMode}
            title={
              ephemeralMode
                ? 'Ephemeral mode active: messages stay in RAM only'
                : 'Enable Ephemeral privacy mode (no localStorage history)'
            }
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] whitespace-nowrap shrink-0 ${
              ephemeralMode
                ? 'border-[#E11D48]/60 bg-[#E11D48]/15 text-rose-200'
                : 'border-zinc-800/90 bg-[#09090B] text-zinc-400 hover:border-zinc-700 hover:text-zinc-100'
            }`}
          >
            <EyeOff className={`h-3.5 w-3.5 ${ephemeralMode ? 'text-[#E11D48]' : ''}`} />
            <span className="hidden lg:inline">Ephemeral</span>
          </button>

          {hasMessages && (
            <button
              type="button"
              onClick={onExportMarkdown}
              title="Export chat as Markdown"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-800/90 bg-[#09090B] px-2.5 text-xs font-medium text-zinc-400 transition-colors hover:border-zinc-700 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Export</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenWindowsDownload}
            title="Download Dark Web AI for Windows (.exe)"
            className="inline-flex h-8 w-8 sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-zinc-800/90 bg-[#09090B] sm:px-2.5 text-xs font-medium text-zinc-400 transition-colors hover:border-zinc-700 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] whitespace-nowrap shrink-0"
          >
            <Monitor className="h-3.5 w-3.5 text-[#E11D48]" />
            <span className="hidden xl:inline">Windows</span>
          </button>

          <button
            type="button"
            onClick={() => setTickerCollapsed((prev) => !prev)}
            aria-pressed={!tickerCollapsed}
            title={tickerCollapsed ? 'Show live CISA KEV threat ticker' : 'Hide threat ticker'}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] whitespace-nowrap shrink-0 ${
              !tickerCollapsed
                ? 'border-[#E11D48]/60 bg-[#E11D48]/15 text-rose-200'
                : 'border-zinc-800/90 bg-[#09090B] text-zinc-400 hover:border-zinc-700 hover:text-zinc-100'
            }`}
          >
            <ShieldAlert className={`h-3.5 w-3.5 ${!tickerCollapsed ? 'text-[#E11D48]' : ''}`} />
            <span className="hidden lg:inline">Intel</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open API settings"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-800/90 bg-[#09090B] px-2.5 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] whitespace-nowrap shrink-0"
          >
            <Settings2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Settings</span>
          </button>
        </div>
      </div>

      {/* Live Scrolling Cybersecurity Threat Ticker Banner (hidden by default for clean UI) */}
      {!tickerCollapsed && (
        <div
          aria-label="Live cybersecurity threat intelligence ticker"
          className="flex h-7 items-center gap-3 border-t border-zinc-800/60 bg-[#09090B]/80 px-4 sm:px-6"
        >
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-300 whitespace-nowrap shrink-0">
            <ShieldAlert className="h-3 w-3 text-[#E11D48]" />
            <span>Intel</span>
            <span className="hidden sm:inline text-zinc-600" aria-hidden="true">
              ·
            </span>
            <span className="hidden sm:inline font-mono text-[10px] text-zinc-500">
              CISA KEV
            </span>
          </div>

        <div className="threat-ticker-viewport relative min-w-0 flex-1 overflow-hidden">
          {intelLoading && bulletins.length === 0 ? (
            <p className="truncate text-[11px] text-zinc-500">
              Loading live CISA Known Exploited Vulnerabilities bulletins...
            </p>
          ) : intelError && bulletins.length === 0 ? (
            <div className="flex items-center gap-2 text-[11px] text-zinc-400">
              <span className="truncate">Live threat intel feed unavailable ({intelError})</span>
              <button
                type="button"
                onClick={onRefreshIntel}
                className="text-rose-400 hover:text-rose-300 underline whitespace-nowrap shrink-0"
              >
                Retry
              </button>
            </div>
          ) : bulletins.length > 0 ? (
            <div className={`animate-threat-marquee items-center ${tickerPaused ? 'is-paused' : ''}`}>
              {[0, 1].map((loopIndex) => (
                <div
                  key={loopIndex}
                  aria-hidden={loopIndex === 1}
                  className="flex items-center gap-6 pr-6"
                >
                  {bulletins.map((item) => (
                    <button
                      key={`${loopIndex}-${item.id}`}
                      type="button"
                      tabIndex={loopIndex === 1 ? -1 : 0}
                      onClick={() => onAnalyzeBulletin(item)}
                      title={`Click to analyze ${item.cveId} (${item.vendorProject} ${item.product}) in chat`}
                      className="inline-flex items-center gap-2 text-[11px] text-zinc-300 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E11D48] rounded whitespace-nowrap shrink-0"
                    >
                      <span className="font-mono font-medium text-rose-400">
                        {item.cveId}
                      </span>
                      <span className="text-zinc-200">
                        {item.vendorProject} {item.product}
                      </span>
                      <span className="text-zinc-500">—</span>
                      <span className="max-w-[320px] truncate text-zinc-400">
                        {item.vulnerabilityName}
                      </span>
                      {item.dateAdded && (
                        <span className="font-mono text-[10px] text-zinc-500 tabular-nums">
                          {item.dateAdded}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          ) : (
            <p className="truncate text-[11px] text-zinc-500">
              No active advisories loaded.
            </p>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setTickerPaused((prev) => !prev)}
            aria-label={tickerPaused ? 'Resume threat ticker' : 'Pause threat ticker'}
            title={tickerPaused ? 'Resume ticker' : 'Pause ticker'}
            className="inline-flex h-6 w-6 items-center justify-center rounded text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E11D48]"
          >
            {tickerPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
          </button>
            <button
              type="button"
              onClick={onRefreshIntel}
              disabled={intelLoading}
              aria-label="Refresh live threat intel"
              title="Refresh live threat intel feed"
              className="inline-flex h-6 w-6 items-center justify-center rounded text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E11D48]"
            >
              <RefreshCw className={`h-3 w-3 ${intelLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setTickerCollapsed(true)}
              aria-label="Hide threat ticker"
              title="Hide threat intel ticker"
              className="inline-flex h-6 w-6 items-center justify-center rounded text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E11D48]"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
