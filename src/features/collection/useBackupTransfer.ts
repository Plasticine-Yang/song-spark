import { useCallback, useRef, useState, type ChangeEvent } from 'react';
import {
  buildBackupFilename,
  parseAppBackup,
  readFileAsText,
  serializeAppBackup,
} from '../../domain/backup';
import { downloadTextFile } from '../../domain/exporters';
import { STORAGE_VERSION } from '../../domain/persistence';
import type { PersistedStateV1 } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';

export interface BackupFeedback {
  kind: 'success' | 'error';
  message: string;
}

export function buildCurrentPersistedState(): PersistedStateV1 {
  const s = useAppStore.getState();
  return {
    storageVersion: STORAGE_VERSION,
    preferences: {
      readingAid: s.readingAid,
      translationMode: s.translationMode,
      headphoneMode: s.headphoneMode,
      recordingOffsetMs: s.recordingOffsetMs,
    },
    progress: s.progress,
    collections: s.collections,
  };
}

export function useBackupTransfer() {
  const hydratePersistedState = useAppStore((s) => s.hydratePersistedState);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [feedback, setFeedback] = useState<BackupFeedback | null>(null);
  const [importing, setImporting] = useState(false);

  const exportBackup = useCallback(() => {
    try {
      const state = buildCurrentPersistedState();
      const content = serializeAppBackup(state);
      downloadTextFile(buildBackupFilename(), content, 'application/json;charset=utf-8');
      setFeedback({
        kind: 'success',
        message: '已导出全部学习进度、收藏与偏好备份。',
      });
    } catch {
      setFeedback({
        kind: 'error',
        message: '导出失败，请稍后重试。',
      });
    }
  }, []);

  const triggerImport = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = '';
      if (!file) {
        return;
      }

      setImporting(true);
      try {
        const rawText = await readFileAsText(file);
        const result = parseAppBackup(rawText);
        if (!result.ok) {
          setFeedback({
            kind: 'error',
            message: result.error,
          });
          return;
        }
        hydratePersistedState(result.data);
        const { songCount, completedSegmentCount, expressionCount, lineCount } = result.summary;
        setFeedback({
          kind: 'success',
          message: `导入成功：${songCount} 首歌曲进度（${completedSegmentCount} 段已通关）、${expressionCount} 条表达、${lineCount} 个乐句。`,
        });
      } catch {
        setFeedback({
          kind: 'error',
          message: '导入失败：无法读取所选文件。',
        });
      } finally {
        setImporting(false);
      }
    },
    [hydratePersistedState],
  );

  const clearFeedback = useCallback(() => {
    setFeedback(null);
  }, []);

  return {
    fileInputRef,
    feedback,
    importing,
    exportBackup,
    triggerImport,
    handleFileChange,
    clearFeedback,
  };
}
