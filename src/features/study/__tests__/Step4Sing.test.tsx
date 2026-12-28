import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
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

  it('applies challenge presets to both audioEngine and store readingAid', async () => {
    const user = userEvent.setup();
    const engine = getAudioEngine();
    const rateSpy = vi.spyOn(engine, 'setPlaybackRate');
    const modeSpy = vi.spyOn(engine, 'setListeningMode');

    render(<Step4SingCard pack={fixturePack} segment={chorus1} />);

    // Teleprompter renders high-contrast dark Octopot container
    const teleprompter = screen.getByTestId('step4-teleprompter');
    expect(teleprompter).toHaveAttribute('data-surface', 'dark');
    expect(teleprompter).toHaveClass('octo-teleprompter');

    // Warmup preset
    await user.click(screen.getByRole('button', { name: /0\.75x 原唱热身/ }));
    expect(rateSpy).toHaveBeenLastCalledWith(0.75);
    expect(modeSpy).toHaveBeenLastCalledWith('full');
    expect(useAppStore.getState().readingAid).toBe('starter');

    // Guide preset
    await user.click(screen.getByRole('button', { name: /1\.0x 微导唱 · 去罗马音/ }));
    expect(rateSpy).toHaveBeenLastCalledWith(1.0);
    expect(modeSpy).toHaveBeenLastCalledWith('guide');
    expect(useAppStore.getState().readingAid).toBe('intermediate');

    // Inst preset
    await user.click(screen.getByRole('button', { name: /1\.0x 纯伴奏 · 零注音/ }));
    expect(rateSpy).toHaveBeenLastCalledWith(1.0);
    expect(modeSpy).toHaveBeenLastCalledWith('inst');
    expect(useAppStore.getState().readingAid).toBe('native');

    rateSpy.mockRestore();
    modeSpy.mockRestore();
  });

  it('syncs headphone mode, offset slider, and shows privacy and Bluetooth HFP notes', async () => {
    const user = userEvent.setup();
    render(<Step4SingCard pack={fixturePack} segment={chorus1} />);

    expect(screen.getByText(/仅留存当前会话内存，不上传、不落盘/)).toBeInTheDocument();
    expect(screen.getByText(/HFP/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /外放模式（开启回声消除）/ }));
    expect(useAppStore.getState().headphoneMode).toBe(false);

    await user.click(screen.getByRole('button', { name: /已戴耳机（高保真）/ }));
    expect(useAppStore.getState().headphoneMode).toBe(true);

    // Playback mode switch labels
    expect(screen.getByRole('button', { name: '原声参考' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '我的录音' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '对比叠听' })).toBeInTheDocument();
  });

  it('saves 3-item checklist and upgrades highestBadge under sharedProgressGroup without downgrading', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Step4SingCard pack={fixturePack} segment={chorus1} />);

    // Select guide preset -> 去罗马音 · 微导唱通关
    await user.click(screen.getByRole('button', { name: /1\.0x 微导唱 · 去罗马音/ }));

    const checklist = screen.getByTestId('step4-checklist');
    const checkboxes = within(checklist).getAllByRole('checkbox');
    expect(checkboxes).toHaveLength(3);

    const confirmBtn = screen.getByRole('button', { name: /确认本段通关/ });
    expect(confirmBtn).toBeDisabled();
    expect(screen.getByText('请先勾选全部 3 项自检清单')).toBeInTheDocument();

    await user.click(checkboxes[0]);
    expect(useAppStore.getState().progress[fixturePack.id]?.segments.chorus?.checklist).toEqual([
      true,
      false,
      false,
    ]);
    expect(confirmBtn).toBeDisabled();

    await user.click(checkboxes[1]);
    expect(confirmBtn).toBeDisabled();
    await user.click(checkboxes[2]);
    expect(confirmBtn).toBeEnabled();
    expect(screen.queryByText('请先勾选全部 3 项自检清单')).not.toBeInTheDocument();
    await user.click(confirmBtn);

    expect(useAppStore.getState().progress[fixturePack.id]?.segments.chorus?.highestBadge).toBe(
      '去罗马音 · 微导唱通关',
    );
    expect(
      useAppStore.getState().progress[fixturePack.id]?.segments.chorus?.completedAt,
    ).toBeTruthy();

    // Switching to chorus-2 reflects the shared progress immediately
    rerender(<Step4SingCard pack={fixturePack} segment={chorus2} />);
    expect(screen.getByText(/已点亮：.*去罗马音 · 微导唱通关/)).toBeInTheDocument();

    // Completing again at warmup must NOT downgrade the badge
    await user.click(screen.getByRole('button', { name: /0\.75x 原唱热身/ }));
    await user.click(screen.getByRole('button', { name: /更新最高徽标|再次确认通关/ }));
    expect(useAppStore.getState().progress[fixturePack.id]?.segments.chorus?.highestBadge).toBe(
      '去罗马音 · 微导唱通关',
    );

    // Completing at inst + native MUST upgrade the badge
    await user.click(screen.getByRole('button', { name: /1\.0x 纯伴奏 · 零注音/ }));
    await user.click(screen.getByRole('button', { name: /更新最高徽标|再次确认通关/ }));
    expect(useAppStore.getState().progress[fixturePack.id]?.segments.chorus?.highestBadge).toBe(
      '零注音 · 纯伴奏通关',
    );
  });

  it('unlocks full-song graduation notice and opens takeaway card when all unique segment groups complete', async () => {
    const user = userEvent.setup();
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

    await user.click(screen.getByRole('button', { name: /1\.0x 纯伴奏 · 零注音/ }));
    const checkboxes = within(screen.getByTestId('step4-checklist')).getAllByRole('checkbox');
    for (const checkbox of checkboxes) {
      await user.click(checkbox);
    }
    await user.click(screen.getByRole('button', { name: /确认本段通关/ }));

    // chorus-1 and chorus-2 share 'chorus', so completing chorus completes 3/3 unique groups
    const banner = screen.getByTestId('song-graduated-banner');
    expect(banner).toBeInTheDocument();

    await user.click(within(banner).getByRole('button', { name: /单曲收获卡/ }));
    expect(useAppStore.getState().takeawayModalOpen).toBe(true);
  });
});
