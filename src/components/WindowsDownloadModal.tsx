import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Monitor,
  Package,
  Terminal,
  X,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface WindowsDownloadModalProps {
  open: boolean;
  onClose: () => void;
  windowsExeUrl: string;
  onUpdateWindowsExeUrl: (url: string) => void;
}

export const WindowsDownloadModal: React.FC<WindowsDownloadModalProps> = ({
  open,
  onClose,
  windowsExeUrl,
  onUpdateWindowsExeUrl,
}) => {
  const [exeInput, setExeInput] = useState(windowsExeUrl);
  const [repoSlug, setRepoSlug] = useState('');
  const [copiedCmd, setCopiedCmd] = useState(false);

  useEffect(() => {
    if (open) {
      setExeInput(windowsExeUrl);
    }
  }, [open, windowsExeUrl]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const trimmedExeUrl = exeInput.trim();
  const isValidExeUrl = /^https?:\/\/.+/i.test(trimmedExeUrl);
  const portableUrl = isValidExeUrl
    ? trimmedExeUrl.replace(/Dark-Web-AI-x64-nsis\.exe$/i, 'Dark-Web-AI-x64-portable.exe')
    : '';

  const applyGitHubRepo = () => {
    const cleanSlug = repoSlug.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\/+$/, '');
    if (!cleanSlug.includes('/')) return;
    const releaseUrl = `https://github.com/${cleanSlug}/releases/latest/download/Dark-Web-AI-x64-nsis.exe`;
    setExeInput(releaseUrl);
    onUpdateWindowsExeUrl(releaseUrl);
  };

  const handleSaveExeUrl = () => {
    onUpdateWindowsExeUrl(trimmedExeUrl);
  };

  const handleDownloadLauncherBat = () => {
    const appOrigin =
      typeof window !== 'undefined' ? window.location.origin : 'https://arnzo.com';
    const batContent = [
      '@echo off',
      'title Dark Web AI - arnzo.com',
      `set "APP_URL=${appOrigin}"`,
      'where msedge >nul 2>&1',
      'if %errorlevel%==0 (',
      '  start "" msedge --app="%APP_URL%" --window-size=1360,860',
      '  exit /b 0',
      ')',
      'where chrome >nul 2>&1',
      'if %errorlevel%==0 (',
      '  start "" chrome --app="%APP_URL%" --window-size=1360,860',
      '  exit /b 0',
      ')',
      'start "" "%APP_URL%"',
    ].join('\r\n');

    const blob = new Blob([batContent], { type: 'application/x-msdos-program;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'DarkWebAI-Windows-Launcher.bat';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const ciCommand = 'git tag v1.0.0 && git push origin v1.0.0';

  const handleCopyCommand = async () => {
    try {
      await navigator.clipboard.writeText(ciCommand);
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="windows-download-title"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-zinc-800 bg-[#09090B]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <BrandLogo size="md" />
            <div>
              <h2
                id="windows-download-title"
                className="font-display text-base font-semibold text-white"
              >
                Dark Web AI for Windows (.exe)
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400">
                Windows 10 & Windows 11 (x64) · Powered by arnzo.com
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Windows download dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Direct Windows .exe Installer Section */}
          <div className="space-y-3 rounded-xl border border-zinc-800 bg-[#08090C] p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-semibold text-white">
                  Direct Windows .exe Installer
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                  Link your GitHub Release installer URL or custom hosted{' '}
                  <code className="font-mono text-zinc-300">.exe</code> binary for direct
                  one-click downloads.
                </p>
              </div>
              <Monitor className="h-5 w-5 shrink-0 text-[#E11D48]" />
            </div>

            {isValidExeUrl ? (
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <a
                  href={trimmedExeUrl}
                  download
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#E11D48] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#BE123C] whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download Setup .exe</span>
                </a>
                {portableUrl && portableUrl !== trimmedExeUrl && (
                  <a
                    href={portableUrl}
                    download
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-[#09090B] px-3.5 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-600 hover:text-white whitespace-nowrap"
                  >
                    <Package className="h-3.5 w-3.5" />
                    <span>Portable .exe</span>
                  </a>
                )}
              </div>
            ) : (
              <p className="text-xs text-amber-300/90">
                Enter your GitHub repository (<code className="font-mono">owner/repo</code>) or
                direct <code className="font-mono">.exe</code> URL below to enable the direct
                installer button.
              </p>
            )}

            <div className="space-y-2 border-t border-zinc-800/80 pt-3">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={repoSlug}
                  onChange={(e) => setRepoSlug(e.target.value)}
                  placeholder="GitHub owner/repo (e.g. arnzo/dark-web-ai)"
                  aria-label="GitHub repository slug"
                  className="flex-1 rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-1.5 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#E11D48]"
                />
                <button
                  type="button"
                  onClick={applyGitHubRepo}
                  className="rounded-lg border border-zinc-700 bg-[#121318] px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-600 hover:text-white whitespace-nowrap shrink-0"
                >
                  Use Release URL
                </button>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="url"
                  value={exeInput}
                  onChange={(e) => setExeInput(e.target.value)}
                  placeholder="https://github.com/owner/repo/releases/latest/download/Dark-Web-AI-x64-nsis.exe"
                  aria-label="Direct Windows .exe download URL"
                  className="flex-1 rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-1.5 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#E11D48]"
                />
                <button
                  type="button"
                  onClick={handleSaveExeUrl}
                  className="rounded-lg border border-zinc-700 bg-[#121318] px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-600 hover:text-white whitespace-nowrap shrink-0"
                >
                  Save URL
                </button>
              </div>
            </div>
          </div>

          {/* Instant Windows Desktop App Launcher (.bat) */}
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-800 bg-[#08090C] p-4 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <h3 className="font-display text-sm font-semibold text-white">
                Instant Windows Desktop Launcher (.bat)
              </h3>
              <p className="text-xs leading-relaxed text-zinc-400">
                Launches Dark Web AI immediately as a standalone Windows app window via Edge or
                Chrome without waiting for a binary build.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadLauncherBat}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-[#09090B] px-3.5 py-2 text-xs font-medium text-zinc-100 transition-colors hover:border-[#E11D48]/60 hover:text-white whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5 text-[#E11D48]" />
              <span>Download .bat</span>
            </button>
          </div>

          {/* Automated GitHub Actions .exe Builder Info */}
          <div className="space-y-2.5 rounded-xl border border-zinc-800 bg-[#08090C] p-4">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-[#E11D48]" />
              <h3 className="font-display text-sm font-semibold text-white">
                Automated GitHub Actions .exe Build
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-zinc-400">
              This repository includes Electron packaging (<code className="font-mono text-zinc-300">electron/main.cjs</code>,{' '}
              <code className="font-mono text-zinc-300">electron-builder.yml</code>) and a{' '}
              <code className="font-mono text-zinc-300">windows-latest</code> workflow. Push a
              release tag to compile and publish both NSIS and Portable{' '}
              <code className="font-mono text-zinc-300">.exe</code> files automatically:
            </p>
            <div className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2">
              <code className="font-mono text-xs text-zinc-200 truncate">{ciCommand}</code>
              <button
                type="button"
                onClick={handleCopyCommand}
                className="inline-flex items-center gap-1 rounded border border-zinc-800 px-2 py-1 text-[11px] text-zinc-300 hover:border-zinc-700 hover:text-white whitespace-nowrap shrink-0"
              >
                {copiedCmd ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" />
                    <span className="text-emerald-400">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-zinc-800 px-5 py-3.5 text-xs text-zinc-400">
          <a
            href="https://arnzo.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-zinc-400 transition-colors hover:text-[#E11D48]"
          >
            <span>arnzo.com</span>
            <ExternalLink className="h-3 w-3" />
          </a>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-800 bg-[#08090C] px-4 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-700 hover:text-white"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
