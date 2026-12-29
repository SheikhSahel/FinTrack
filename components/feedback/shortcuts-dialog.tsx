'use client';

import { Dialog } from '@/components/ui/dialog';

const SHORTCUTS = [
  { keys: '⌘K / Ctrl+K', label: 'Open command palette' },
  { keys: 'G then D', label: 'Go to Dashboard' },
  { keys: 'G then T', label: 'Go to Transactions' },
  { keys: 'G then A', label: 'Go to Accounts' },
  { keys: 'G then B', label: 'Go to Budgets' },
  { keys: 'G then S', label: 'Go to Settings' },
  { keys: '?', label: 'Show keyboard shortcuts' },
  { keys: 'Esc', label: 'Close open dialog or menu' },
] as const;

export function ShortcutsDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Keyboard shortcuts"
      description="Navigate Fintrack rapidly without leaving your keyboard."
    >
      <div className="divide-y divide-slate-200 dark:divide-slate-800">
        {SHORTCUTS.map((item) => (
          <div
            key={item.keys}
            className="flex items-center justify-between gap-4 py-2.5 text-sm"
          >
            <span className="text-slate-700 dark:text-slate-300">
              {item.label}
            </span>
            <kbd className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-600 dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-300">
              {item.keys}
            </kbd>
          </div>
        ))}
      </div>
    </Dialog>
  );
}
