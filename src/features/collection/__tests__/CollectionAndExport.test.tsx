import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import indexFixture from '../../../test/fixtures/index-fixture.json';
import recipeFixture from '../../../test/fixtures/recipe-fixture-pack.json';
import { STORAGE_KEY, loadPersistedState } from '../../../domain/persistence';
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

describe('persistence, collection drawer, takeaway card, and catalog progress', () => {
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
    // Unloaded with 0 completed: avoid misleading un-deduplicated "0/4 段已通关"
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
    // Pack not loaded yet: safe persisted count + highest badge
    expect(screen.getByText('已完成 2 段')).toBeInTheDocument();
    expect(screen.getByText(/去罗马音 · 纯伴奏通关/)).toBeInTheDocument();

    // Once pack is loaded: deduplicated by sharedProgressGroup (verse-1, chorus, bridge = 3)
    act(() => {
      useAppStore.setState({ loadedPacks: { 'recipe-fixture': fixturePack } });
    });
    rerender(<CatalogPage />);
    expect(screen.getByText('2/3 段已通关')).toBeInTheDocument();
    expect(screen.getByText(/去罗马音 · 纯伴奏通关/)).toBeInTheDocument();
  });

  it('renders CollectionDrawer grouped by song, loads missing pack, unsaves items, and exports md/tsv', async () => {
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

    // Export Markdown
    await user.click(within(drawer).getByRole('button', { name: /导出 Markdown/ }));
    expect(downloads.downloadedFiles[0]).toMatch(/\.md$/);
    expect(downloads.getLastContent()).toContain('## ふたりのレシピ（测试夹具曲）');
    expect(downloads.getLastContent()).toContain('一緒に作ろう');
    expect(downloads.getLastContent()).toContain('ふたりの魔法作ろう');

    // Export Anki TSV
    await user.click(within(drawer).getByRole('button', { name: /导出 Anki/ }));
    expect(downloads.downloadedFiles[1]).toMatch(/\.tsv$/);
    const tsvRows = downloads.getLastContent().split('\n');
    expect(tsvRows).toHaveLength(2);
    for (const row of tsvRows) {
      expect(row.split('\t')).toHaveLength(2);
    }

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

  it('renders TakeawayCardModal with deduplicated segments, graduation highlight, and song-scoped exports', async () => {
    const user = userEvent.setup();
    const downloads = mockDownloadApis();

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

    // Shared chorus deduplicated: chorus-2 should NOT appear as a separate segment row
    const segRows = within(modal).getAllByTestId(/^takeaway-segment-/);
    expect(segRows).toHaveLength(3);

    // Song-scoped saved items only
    expect(within(modal).getByText('一緒に作ろう')).toBeInTheDocument();
    expect(within(modal).queryByText('other-expr')).not.toBeInTheDocument();

    // Export Markdown & Anki TSV for this song
    await user.click(within(modal).getByRole('button', { name: /导出本曲 Markdown/ }));
    expect(downloads.downloadedFiles[0]).toMatch(/recipe-fixture.*\.md$/);
    expect(downloads.getLastContent()).toContain('一緒に作ろう');
    expect(downloads.getLastContent()).not.toContain('other-expr');

    await user.click(within(modal).getByRole('button', { name: /导出本曲 Anki/ }));
    expect(downloads.downloadedFiles[1]).toMatch(/recipe-fixture.*\.tsv$/);
    expect(downloads.getLastContent().split('\n')).toHaveLength(2);

    // Unsave line inside modal
    const unsaveLineBtn = within(modal).getByRole('button', { name: /取消收藏乐句/ });
    await user.click(unsaveLineBtn);
    expect(useAppStore.getState().collections.lines).toHaveLength(0);
  });
});
