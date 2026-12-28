import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import indexFixture from './test/fixtures/index-fixture.json';
import recipeFixture from './test/fixtures/recipe-fixture-pack.json';
import { App } from './App';
import { useAppStore } from './store/useAppStore';

function mockFetchJson(routes: Record<string, unknown>) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const normalized = url.replace(/^\.?\//, '');
    if (Object.prototype.hasOwnProperty.call(routes, normalized)) {
      return new Response(JSON.stringify(routes[normalized]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response('Not Found', { status: 404 });
  });
}

describe('App catalog to study shell flow', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.location.hash = '#/';
    useAppStore.setState({
      route: { name: 'catalog' },
      songIndex: null,
      loadedPacks: {},
      loadError: null,
      activeSegmentId: null,
      activeLineId: null,
      stage: 'hear',
      viewMode: 'guided',
      selectedTokenKey: null,
      peekedLineIds: [],
      collectionDrawerOpen: false,
      takeawayModalOpen: false,
      progress: {},
      collections: { expressions: [], lines: [] },
    });
  });

  it('renders catalog cards from validated index, opens study shell, and navigates back', async () => {
    const user = userEvent.setup();
    mockFetchJson({
      'content/songs/index.json': indexFixture,
      'content/songs/recipe-fixture/pack.json': recipeFixture,
    });

    render(<App />);

    expect(await screen.findByText('ふたりのレシピ（测试夹具曲）')).toBeInTheDocument();
    expect(screen.getByText('Song Spark Fixture')).toBeInTheDocument();
    expect(screen.queryByText(/N5–N4 · 抒情中慢板/)).not.toBeInTheDocument();
    expect(screen.queryByText(/8 分钟/)).not.toBeInTheDocument();
    expect(screen.getByText('共 4 乐段')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /开始学习.*ふたりのレシピ/ }));

    await waitFor(() => {
      expect(window.location.hash).toBe('#/song/recipe-fixture');
    });
    expect(await screen.findByTestId('study-workbench')).toBeInTheDocument();
    expect(screen.getByTestId('global-player-bar')).toBeInTheDocument();
    expect(useAppStore.getState().activeSegmentId).toBe('chorus-1');

    await user.click(screen.getByRole('button', { name: /返回曲库/ }));

    await waitFor(() => {
      expect(window.location.hash).toBe('#/');
    });
    expect(await screen.findByRole('heading', { name: '精选曲库' })).toBeInTheDocument();
  });

  it('opens collection drawer from top button in catalog page', async () => {
    const user = userEvent.setup();
    mockFetchJson({
      'content/songs/index.json': indexFixture,
    });

    render(<App />);
    await screen.findByText('ふたりのレシピ（测试夹具曲）');

    await user.click(screen.getByRole('button', { name: /我的收藏/ }));
    expect(useAppStore.getState().collectionDrawerOpen).toBe(true);
    expect(await screen.findByTestId('collection-drawer')).toBeInTheDocument();
  });

  it('opens app-level data backup modal from catalog header', async () => {
    const user = userEvent.setup();
    mockFetchJson({
      'content/songs/index.json': indexFixture,
    });

    render(<App />);
    await screen.findByText('ふたりのレシピ（测试夹具曲）');

    await user.click(screen.getByRole('button', { name: /数据备份/ }));
    expect(await screen.findByTestId('data-backup-modal')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '导出全部数据' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '导入数据备份' })).toBeInTheDocument();
  });

  it('displays clear error state when song pack fails validation', async () => {
    const user = userEvent.setup();
    mockFetchJson({
      'content/songs/index.json': indexFixture,
      'content/songs/recipe-fixture/pack.json': { ...recipeFixture, schemaVersion: 99 },
    });

    render(<App />);
    await screen.findByText('ふたりのレシピ（测试夹具曲）');
    await user.click(screen.getByRole('button', { name: /开始学习.*ふたりのレシピ|ふたりのレシピ/ }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/歌曲学习包校验失败/);
    expect(alert).toHaveTextContent(/schemaVersion/);

    await user.click(screen.getByRole('button', { name: /返回曲库/ }));
    expect(await screen.findByText('ふたりのレシピ（测试夹具曲）')).toBeInTheDocument();
  });

  it('displays clear error state when catalog index fails validation', async () => {
    mockFetchJson({
      'content/songs/index.json': { schemaVersion: 2, songs: [] },
    });

    render(<App />);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(/曲库索引校验失败/)).toBeInTheDocument();
  });
});
