import { beforeEach, describe, expect, it } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import recipeFixture from '../../../test/fixtures/recipe-fixture-pack.json';
import type { SongPackV1 } from '../../../domain/types';
import { getAudioEngine } from '../../../audio/engineInstance';
import { useAppStore } from '../../../store/useAppStore';
import { Step4SingCard } from '../steps/Step4SingCard';

const fixturePack = recipeFixture as SongPackV1;
const chorus1 = fixturePack.segments.find((s) => s.id === 'chorus-1')!;
const chorus2 = fixturePack.segments.find((s) => s.id === 'chorus-2')!;
const verse1 = fixturePack.segments.find((s) => s.id === 'verse-1')!;
const bridge = fixturePack.segments.find((s) => s.id === 'bridge')!;

function resetStore() {
  useAppStore.setState({
    route: { name: 'study', songId: fixturePack.id },
    loadedPacks: { [fixturePack.id]: fixturePack },
    activeSegmentId: chorus1.id,
    activeLineId: chorus1.lines[0].id,
    stage: 'sing',
    viewMode: 'guided',
    selectedTokenKey: null,
    peekedLineIds: [],
    readingAid: 'starter',
    translationMode: 'natural',
    headphoneMode: true,
    recordingOffsetMs: 0,
    progress: {},
    collections: { expressions: [], lines: [] },
    takeawayModalOpen: false,
    collectionDrawerOpen: false,
  });
}

describe('Step4SingCard', () => {
  beforeEach(() => {
    resetStore();
    const engine = getAudioEngine();
    engine.setListeningMode('full');
    engine.setPlaybackRate(1.0);
  });

  it('removes challenge presets and teleprompter header while preserving high-contrast dark teleprompter', () => {
    render(<Step4SingCard pack={fixturePack} segment={chorus1} />);

    const teleprompter = screen.getByTestId('step4-teleprompter');
    expect(teleprompter).toHaveAttribute('data-surface', 'dark');
    expect(teleprompter).toHaveClass('octo-teleprompter');

    expect(screen.queryByText('三档一键挑战预设')).not.toBeInTheDocument();
    expect(screen.queryByText('高对比度跟唱提词器')).not.toBeInTheDocument();
    expect(screen.queryByText(/当前组合可点亮/)).not.toBeInTheDocument();
  });

  it('syncs 耳机/外放 toggles, shows 开始录音 label, and omits redundant recorder tips and scope switcher', async () => {
    const user = userEvent.setup();
    render(<Step4SingCard pack={fixturePack} segment={chorus1} />);

    expect(screen.queryByText(/仅留存当前会话内存/)).not.toBeInTheDocument();
    expect(screen.queryByText(/HFP/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '当前乐句' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '当前乐段' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '开始录音' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '外放' }));
    expect(useAppStore.getState().headphoneMode).toBe(false);

    await user.click(screen.getByRole('button', { name: '耳机' }));
    expect(useAppStore.getState().headphoneMode).toBe(true);

    expect(screen.getByRole('button', { name: '原声参考' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '我的录音' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '对比叠听' })).toBeInTheDocument();
  });

  it('saves 3-item checklist under 验收学习成果 and upgrades highestBadge without downgrading', async () => {
    const user = userEvent.setup();
    const engine = getAudioEngine();
    const { rerender } = render(<Step4SingCard pack={fixturePack} segment={chorus1} />);

    act(() => {
      engine.setPlaybackRate(1.0);
      engine.setListeningMode('guide');
      useAppStore.setState({ readingAid: 'intermediate' });
    });

    const checklist = screen.getByTestId('step4-checklist');
    expect(within(checklist).getByRole('heading', { name: '验收学习成果' })).toBeInTheDocument();
    expect(screen.queryByText(/请先勾选全部 3 项自检清单/)).not.toBeInTheDocument();
    expect(screen.queryByText(/无分数毕业自检清单/)).not.toBeInTheDocument();
    expect(screen.queryByText(/全曲进度：/)).not.toBeInTheDocument();

    const checkboxes = within(checklist).getAllByRole('checkbox');
    expect(checkboxes).toHaveLength(3);

    const confirmBtn = screen.getByRole('button', { name: /确认本段通关/ });
    expect(confirmBtn).toBeDisabled();

    await user.click(checkboxes[0]);
    expect(useAppStore.getState().progress[fixturePack.id]?.segments.chorus?.checklist).toEqual([
      true,
      false,
      false,
    ]);
    await user.click(checkboxes[1]);
    await user.click(checkboxes[2]);
    expect(confirmBtn).toBeEnabled();
    await user.click(confirmBtn);

    expect(useAppStore.getState().progress[fixturePack.id]?.segments.chorus?.highestBadge).toBe(
      '去罗马音 · 微导唱通关',
    );
    expect(
      useAppStore.getState().progress[fixturePack.id]?.segments.chorus?.completedAt,
    ).toBeTruthy();

    rerender(<Step4SingCard pack={fixturePack} segment={chorus2} />);
    expect(screen.getByText(/已点亮：.*去罗马音 · 微导唱通关/)).toBeInTheDocument();

    // Lower combination must NOT downgrade
    act(() => {
      engine.setPlaybackRate(0.75);
      engine.setListeningMode('full');
      useAppStore.setState({ readingAid: 'starter' });
    });
    await user.click(screen.getByRole('button', { name: '更新最高徽标' }));
    expect(useAppStore.getState().progress[fixturePack.id]?.segments.chorus?.highestBadge).toBe(
      '去罗马音 · 微导唱通关',
    );

    // Higher combination MUST upgrade
    act(() => {
      engine.setPlaybackRate(1.0);
      engine.setListeningMode('inst');
      useAppStore.setState({ readingAid: 'native' });
    });
    await user.click(screen.getByRole('button', { name: '更新最高徽标' }));
    expect(useAppStore.getState().progress[fixturePack.id]?.segments.chorus?.highestBadge).toBe(
      '零注音 · 纯伴奏通关',
    );
  });

  it('unlocks full-song graduation notice and opens takeaway card when all unique segment groups complete', async () => {
    const user = userEvent.setup();
    const engine = getAudioEngine();
    useAppStore.setState({
      progress: {
        [fixturePack.id]: {
          segments: {
            [verse1.id]: {
              checklist: [true, true, true],
              completedAt: '2026-01-01T00:00:00.000Z',
              highestBadge: '原唱热身通关',
            },
            [bridge.id]: {
              checklist: [true, true, true],
              completedAt: '2026-01-01T00:00:00.000Z',
              highestBadge: '去罗马音 · 微导唱通关',
            },
          },
        },
      },
    });

    render(<Step4SingCard pack={fixturePack} segment={chorus1} />);
    expect(screen.queryByTestId('song-graduated-banner')).not.toBeInTheDocument();

    act(() => {
      engine.setPlaybackRate(1.0);
      engine.setListeningMode('inst');
      useAppStore.setState({ readingAid: 'native' });
    });
    const checkboxes = within(screen.getByTestId('step4-checklist')).getAllByRole('checkbox');
    for (const checkbox of checkboxes) {
      await user.click(checkbox);
    }
    await user.click(screen.getByRole('button', { name: /确认本段通关/ }));

    const banner = screen.getByTestId('song-graduated-banner');
    expect(banner).toBeInTheDocument();

    await user.click(within(banner).getByRole('button', { name: /单曲收获卡/ }));
    expect(useAppStore.getState().takeawayModalOpen).toBe(true);
  });
});
