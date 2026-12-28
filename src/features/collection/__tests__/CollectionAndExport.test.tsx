import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import indexFixture from '../../../test/fixtures/index-fixture.json';
import recipeFixture from '../../../test/fixtures/recipe-fixture-pack.json';
import { serializeAppBackup } from '../../../domain/backup';
import { STORAGE_KEY, STORAGE_VERSION, loadPersistedState } from '../../../domain/persistence';
import type { SegmentProgressV1, SongIndexV1, SongPackV1 } from '../../../domain/types';
import { CatalogPage } from '../../catalog/CatalogPage';
import { CollectionDrawer } from '../CollectionDrawer';
import { TakeawayCardModal } from '../TakeawayCardModal';
import { useAppStore } from '../../../store/useAppStore';

const fixturePack = recipeFixture as SongPackV1;
const fixtureIndex = indexFixture as SongIndexV1;

function makeDone(badge: string): SegmentProgressV1 {
  return {
    checklist: [true, true, true],
    completedAt: '2026-12-27T10:00:00.000Z',
    highestBadge: badge,
  };
}

function mockDownloadApis() {
  let capturedContent = '';
  const OriginalBlob = globalThis.Blob;
  vi.stubGlobal(
    'Blob',
    class CapturingBlob extends OriginalBlob {
      constructor(parts?: BlobPart[], options?: BlobPropertyBag) {
        super(parts, options);
        capturedContent = (parts ?? []).map((p) => String(p)).join('');
      }
    },
  );

  const createObjectURL = vi.fn(() => 'blob:test-export');
  const revokeObjectURL = vi.fn();
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL });
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectURL });

  const downloadedFiles: string[] = [];
  const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    downloadedFiles.push(this.download);
  });

  return {
    getLastContent: () => capturedContent,
    downloadedFiles,
    createObjectURL,
    revokeObjectURL,
    clickSpy,
  };
}

describe('persistence, app backup, collection drawer, takeaway card, and catalog progress', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.localStorage.clear();
    useAppStore.setState({
      route: { name: 'catalog' },
      songIndex: fixtureIndex,
      loadedPacks: {},
      loadingCatalog: false,
      loadingSongId: null,
      loadError: null,
      activeSegmentId: null,
      activeLineId: null,
      stage: 'hear',
      viewMode: 'guided',
      selectedTokenKey: null,
      peekedLineIds: [],
      readingAid: 'starter',
      translationMode: 'natural',
      headphoneMode: true,
      recordingOffsetMs: 0,
      progress: {},
      collections: { expressions: [], lines: [] },
      collectionDrawerOpen: false,
      takeawayModalOpen: false,
    });
  });

  it('auto-persists preferences, progress, and collections without storing route or audio state', () => {
    const store = useAppStore.getState();
    store.setReadingAid('intermediate');
    store.setTranslationMode('literal');
    store.setHeadphoneMode(false);
    store.setRecordingOffsetMs(180);
    store.completeSegment('recipe-fixture', 'chorus', '去罗马音 · 纯伴奏通关');
    store.toggleSavedExpression({
      songId: 'recipe-fixture',
      segmentId: 'chorus-1',
      exprId: 'expr-tsukurou',
    });

    const raw = window.localStorage.getItem(STORAGE_KEY);
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw!);
    expect(Object.keys(parsed).sort()).toEqual([
      'collections',
      'preferences',
      'progress',
      'storageVersion',
    ]);
    expect(raw).not.toContain('route');
    expect(raw).not.toContain('loadedPacks');
    expect(raw).not.toContain('audio');

    const reloaded = loadPersistedState();
    expect(reloaded.preferences).toEqual({
      readingAid: 'intermediate',
      translationMode: 'literal',
      headphoneMode: false,
      recordingOffsetMs: 180,
    });
    expect(reloaded.progress['recipe-fixture'].segments.chorus.highestBadge).toBe(
      '去罗马音 · 纯伴奏通关',
    );
    expect(reloaded.collections.expressions).toHaveLength(1);
  });

  it('displays deduplicated progress and highest badge on CatalogPage when pack is loaded vs unloaded', () => {
    const { rerender } = render(<CatalogPage />);
    expect(screen.queryByText(/0\/4 段已通关/)).not.toBeInTheDocument();
    expect(screen.getByText('共 4 乐段')).toBeInTheDocument();

    act(() => {
      useAppStore.setState({
        progress: {
          'recipe-fixture': {
            segments: {
              chorus: makeDone('去罗马音 · 纯伴奏通关'),
              'verse-1': makeDone('原唱热身通关'),
            },
          },
        },
      });
    });
    rerender(<CatalogPage />);
    expect(screen.getByText('已完成 2 段')).toBeInTheDocument();
    expect(screen.getByText(/去罗马音 · 纯伴奏通关/)).toBeInTheDocument();

    act(() => {
      useAppStore.setState({ loadedPacks: { 'recipe-fixture': fixturePack } });
    });
    rerender(<CatalogPage />);
    expect(screen.getByText('2/3 段已通关')).toBeInTheDocument();
    expect(screen.getByText(/去罗马音 · 纯伴奏通关/)).toBeInTheDocument();
  });

  it('exports and imports full app-level backup JSON from CatalogPage modal and rejects invalid files safely', async () => {
    const user = userEvent.setup();
    const downloads = mockDownloadApis();

    useAppStore.setState({
      readingAid: 'native',
      progress: {
        'recipe-fixture': { segments: { chorus: makeDone('零注音 · 纯伴奏通关') } },
        'other-song': { segments: { intro: makeDone('原唱通关') } },
      },
      collections: {
        expressions: [
          {
            songId: 'recipe-fixture',
            segmentId: 'chorus-1',
            exprId: 'expr-tsukurou',
            savedAt: '2026-12-27T10:00:00.000Z',
          },
        ],
        lines: [],
      },
    });

    render(<CatalogPage />);
    await user.click(screen.getByRole('button', { name: '数据备份' }));

    const modal = screen.getByTestId('data-backup-modal');
    await user.click(within(modal).getByRole('button', { name: '导出全部数据' }));
    expect(downloads.downloadedFiles[0]).toMatch(/^song-spark-backup-\d{4}-\d{2}-\d{2}\.json$/);
    const exportedJson = downloads.getLastContent();
    expect(exportedJson).toContain('other-song');
    expect(exportedJson).toContain('零注音 · 纯伴奏通关');

    // Reset state, then import invalid file first — must show alert without clobbering state
    const fileInput = within(modal).getByTestId('backup-file-input') as HTMLInputElement;
    const badFile = new File(['{bad-json'], 'broken.json', { type: 'application/json' });
    await user.upload(fileInput, badFile);
    expect(await within(modal).findByRole('alert')).toHaveTextContent('JSON');
    expect(useAppStore.getState().progress['other-song']).toBeDefined();

    // Clear state, then import valid backup
    act(() => {
      useAppStore.setState({
        readingAid: 'starter',
        progress: {},
        collections: { expressions: [], lines: [] },
      });
    });

    const backupText = serializeAppBackup({
      storageVersion: STORAGE_VERSION,
      preferences: {
        readingAid: 'intermediate',
        translationMode: 'hidden',
        headphoneMode: false,
        recordingOffsetMs: -40,
      },
      progress: {
        'song-1': { segments: { s1: makeDone('去罗马音 · 纯伴奏通关') } },
        'song-2': { segments: { s2: makeDone('原唱通关') } },
      },
      collections: {
        expressions: [
          { songId: 'song-1', segmentId: 's1', exprId: 'e1', savedAt: '2026-12-29T00:00:00.000Z' },
        ],
        lines: [
          { songId: 'song-2', segmentId: 's2', lineId: 'l2', savedAt: '2026-12-29T00:00:00.000Z' },
        ],
      },
    });
    const goodFile = new File([backupText], 'backup.json', { type: 'application/json' });
    await user.upload(fileInput, goodFile);

    expect(await within(modal).findByRole('status')).toHaveTextContent('导入成功');
    expect(useAppStore.getState().readingAid).toBe('intermediate');
    expect(useAppStore.getState().translationMode).toBe('hidden');
    expect(useAppStore.getState().headphoneMode).toBe(false);
    expect(useAppStore.getState().recordingOffsetMs).toBe(-40);
    expect(useAppStore.getState().progress['song-1']).toBeDefined();
    expect(useAppStore.getState().progress['song-2']).toBeDefined();
    expect(useAppStore.getState().collections.expressions).toHaveLength(1);
    expect(useAppStore.getState().collections.lines).toHaveLength(1);
  });

  it('renders CollectionDrawer grouped by song, unsaves items, and replaces md/anki exports with app-level backup controls', async () => {
    const user = userEvent.setup();
    const downloads = mockDownloadApis();

    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      return new Response(JSON.stringify(fixturePack), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    useAppStore.setState({
      collectionDrawerOpen: true,
      loadedPacks: {},
      collections: {
        expressions: [
          {
            songId: 'recipe-fixture',
            segmentId: 'chorus-1',
            exprId: 'expr-tsukurou',
            savedAt: '2026-12-27T10:00:00.000Z',
          },
        ],
        lines: [
          {
            songId: 'recipe-fixture',
            segmentId: 'chorus-1',
            lineId: 'c1-l1',
            savedAt: '2026-12-27T10:01:00.000Z',
          },
        ],
      },
    });

    render(<CollectionDrawer />);

    const drawer = screen.getByTestId('collection-drawer');
    expect(await within(drawer).findByText('一緒に作ろう')).toBeInTheDocument();
    expect(within(drawer).getByText('一起做吧')).toBeInTheDocument();
    expect(within(drawer).getByText('ふたりの魔法作ろう')).toBeInTheDocument();
    expect(within(drawer).getByText('一起做一道属于我们的料理吧')).toBeInTheDocument();

    // No Markdown / Anki buttons remain
    expect(within(drawer).queryByRole('button', { name: /Markdown/i })).not.toBeInTheDocument();
    expect(within(drawer).queryByRole('button', { name: /Anki/i })).not.toBeInTheDocument();

    // App-level backup export works from drawer
    await user.click(within(drawer).getByRole('button', { name: '导出全部数据' }));
    expect(downloads.downloadedFiles[0]).toMatch(/\.json$/);
    expect(downloads.getLastContent()).toContain('song-spark-backup');

    // Unsave expression
    const unsaveButtons = within(drawer).getAllByRole('button', { name: /取消收藏/ });
    await user.click(unsaveButtons[0]);
    await waitFor(() => {
      expect(useAppStore.getState().collections.expressions).toHaveLength(0);
    });
    expect(within(drawer).queryByText('一緒に作ろう')).not.toBeInTheDocument();

    // Close drawer
    await user.click(within(drawer).getByRole('button', { name: '关闭' }));
    expect(useAppStore.getState().collectionDrawerOpen).toBe(false);
  });

  it('renders TakeawayCardModal with deduplicated segments and zero md/anki export buttons', async () => {
    const user = userEvent.setup();

    useAppStore.setState({
      takeawayModalOpen: true,
      loadedPacks: { 'recipe-fixture': fixturePack },
      progress: {
        'recipe-fixture': {
          segments: {
            'verse-1': makeDone('原唱热身通关'),
            chorus: makeDone('零注音 · 纯伴奏通关'),
            bridge: makeDone('去罗马音 · 微导唱通关'),
          },
        },
      },
      collections: {
        expressions: [
          {
            songId: 'recipe-fixture',
            segmentId: 'chorus-1',
            exprId: 'expr-tsukurou',
            savedAt: '2026-12-27T10:00:00.000Z',
          },
          {
            songId: 'other-song',
            segmentId: 's1',
            exprId: 'other-expr',
            savedAt: '2026-12-27T10:00:00.000Z',
          },
        ],
        lines: [
          {
            songId: 'recipe-fixture',
            segmentId: 'chorus-1',
            lineId: 'c1-l2',
            savedAt: '2026-12-27T10:02:00.000Z',
          },
        ],
      },
    });

    render(<TakeawayCardModal pack={fixturePack} />);

    const modal = screen.getByTestId('takeaway-card-modal');
    expect(within(modal).getByText(/全曲.*已.*通关/)).toBeInTheDocument();
    expect(within(modal).getByText('3/3')).toBeInTheDocument();
    expect(within(modal).getByText('零注音 · 纯伴奏通关')).toBeInTheDocument();
    expect(within(modal).getByText('去罗马音 · 微导唱通关')).toBeInTheDocument();
    expect(within(modal).getByText('原唱热身通关')).toBeInTheDocument();

    const segRows = within(modal).getAllByTestId(/^takeaway-segment-/);
    expect(segRows).toHaveLength(3);

    expect(within(modal).getByText('一緒に作ろう')).toBeInTheDocument();
    expect(within(modal).queryByText('other-expr')).not.toBeInTheDocument();

    expect(within(modal).queryByRole('button', { name: /Markdown/i })).not.toBeInTheDocument();
    expect(within(modal).queryByRole('button', { name: /Anki/i })).not.toBeInTheDocument();

    const unsaveLineBtn = within(modal).getByRole('button', { name: /取消收藏乐句/ });
    await user.click(unsaveLineBtn);
    expect(useAppStore.getState().collections.lines).toHaveLength(0);
  });
});
