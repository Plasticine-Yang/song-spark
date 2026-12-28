import { useEffect, useMemo } from 'react';
import { IconClose, IconDownload, IconUpload } from '../../components/Icons';
import { summarizePersistedState } from '../../domain/backup';
import { STORAGE_VERSION } from '../../domain/persistence';
import { useAppStore } from '../../store/useAppStore';
import { useBackupTransfer } from './useBackupTransfer';

export interface DataBackupModalProps {
  open: boolean;
  onClose: () => void;
}

export function DataBackupModal({ open, onClose }: DataBackupModalProps) {
  const progress = useAppStore((s) => s.progress);
  const collections = useAppStore((s) => s.collections);
  const readingAid = useAppStore((s) => s.readingAid);
  const translationMode = useAppStore((s) => s.translationMode);
  const headphoneMode = useAppStore((s) => s.headphoneMode);
  const recordingOffsetMs = useAppStore((s) => s.recordingOffsetMs);

  const {
    fileInputRef,
    feedback,
    importing,
    exportBackup,
    triggerImport,
    handleFileChange,
    clearFeedback,
  } = useBackupTransfer();

  useEffect(() => {
    if (!open) {
      clearFeedback();
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, clearFeedback]);

  const summary = useMemo(
    () =>
      summarizePersistedState({
        storageVersion: STORAGE_VERSION,
        preferences: {
          readingAid,
          translationMode,
          headphoneMode,
          recordingOffsetMs,
        },
        progress,
        collections,
      }),
    [progress, collections, readingAid, translationMode, headphoneMode, recordingOffsetMs],
  );

  if (!open) {
    return null;
  }

  return (
    <div
      data-testid="data-backup-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[var(--pd-color-navy)]/42 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="数据备份与恢复"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="octo-modal-enter w-full max-w-md overflow-hidden rounded-[var(--pd-radius-lg)] bg-[var(--pd-color-bg)] shadow-[var(--octo-shadow-stage)]">
        <div className="flex items-center justify-between border-b border-[var(--pd-color-border)] bg-[var(--pd-color-surface)] px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-extrabold tracking-[-0.02em] text-[var(--pd-color-ink)]">
              数据备份与恢复
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="octo-press inline-flex min-h-10 items-center gap-1 rounded-full bg-[var(--pd-color-surface-recessed)] px-3.5 py-1.5 text-sm font-semibold text-[var(--pd-color-ink)]"
          >
            <IconClose className="h-3.5 w-3.5" />
            <span>关闭</span>
          </button>
        </div>

        <div className="space-y-4 px-6 py-5">
          <p className="text-sm text-[var(--pd-color-ink-muted)]">
            完整导出或导入全部歌曲的学习进度、收藏记录与偏好设置。
          </p>

          <dl className="grid grid-cols-3 gap-2 rounded-[var(--pd-radius-md)] bg-[var(--pd-color-surface)] p-4 text-center">
            <div>
              <dt className="text-xs text-[var(--pd-color-ink-muted)]">歌曲进度</dt>
              <dd className="octo-nums mt-1 text-lg font-bold text-[var(--pd-color-ink)]">
                {summary.songCount}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--pd-color-ink-muted)]">收藏表达</dt>
              <dd className="octo-nums mt-1 text-lg font-bold text-[var(--pd-color-ink)]">
                {summary.expressionCount}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--pd-color-ink-muted)]">收藏乐句</dt>
              <dd className="octo-nums mt-1 text-lg font-bold text-[var(--pd-color-ink)]">
                {summary.lineCount}
              </dd>
            </div>
          </dl>

          {feedback && (
            <div
              role={feedback.kind === 'error' ? 'alert' : 'status'}
              className={`rounded-[var(--pd-radius-sm)] border px-3.5 py-2.5 text-xs leading-relaxed ${
                feedback.kind === 'error'
                  ? 'border-[var(--pd-color-danger)]/35 bg-[var(--pd-color-danger)]/8 text-[var(--pd-color-danger)]'
                  : 'border-[var(--pd-color-success)]/35 bg-[var(--pd-color-success)]/10 text-[var(--pd-color-success)]'
              }`}
            >
              {feedback.message}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(event) => void handleFileChange(event)}
            className="sr-only"
            aria-label="选择备份 JSON 文件"
            data-testid="backup-file-input"
          />

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={exportBackup}
              className="octo-press octo-dark-surface inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[var(--pd-color-navy)] px-4 py-2 text-sm font-semibold text-[var(--pd-color-accent-ink)] hover:bg-[var(--pd-color-navy-soft)]"
            >
              <IconDownload className="h-4 w-4 text-[var(--pd-color-coral)]" />
              <span>导出全部数据</span>
            </button>
            <button
              type="button"
              disabled={importing}
              onClick={triggerImport}
              className="octo-press inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border border-[var(--pd-color-border)] bg-[var(--pd-color-surface-raised)] px-4 py-2 text-sm font-semibold text-[var(--pd-color-ink)] hover:border-[var(--pd-color-accent)]/40 disabled:opacity-50"
            >
              <IconUpload className="h-4 w-4" />
              <span>{importing ? '导入中…' : '导入数据备份'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
