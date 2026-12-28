import { describe, expect, it } from 'vitest';
import recipePack from '../../../content/songs/recipe-tatsuro-yamashita/pack.json';
import recipeFixture from '../../test/fixtures/recipe-fixture-pack.json';
import {
  flattenRomajiParts,
  kanaToRomaji,
  segmentRomajiMorae,
  splitRomajiWordMorae,
} from '../romajiMora';

describe('romajiMora', () => {
  it('splits key multi-mora words using reading-guided alignment', () => {
    expect(splitRomajiWordMorae('shiawase', 'しあわせ')).toEqual(['shi', 'a', 'wa', 'se']);
    expect(splitRomajiWordMorae('reshipi', 'レシピ')).toEqual(['re', 'shi', 'pi']);
    expect(splitRomajiWordMorae('reshipi', 'れしぴ')).toEqual(['re', 'shi', 'pi']);
    expect(splitRomajiWordMorae('kimi', 'きみ')).toEqual(['ki', 'mi']);
    expect(splitRomajiWordMorae('konya', 'こんや')).toEqual(['ko', 'n', 'ya']);
    expect(splitRomajiWordMorae('eranda', 'えらんだ')).toEqual(['e', 'ra', 'n', 'da']);
    expect(splitRomajiWordMorae('hajimeyou', 'はじめよう')).toEqual(['ha', 'ji', 'me', 'yo', 'u']);
    expect(splitRomajiWordMorae('kyandoru', 'きゃんどる')).toEqual(['kya', 'n', 'do', 'ru']);
    expect(splitRomajiWordMorae('abutte', 'あぶって')).toEqual(['a', 'but', 'te']);
    expect(splitRomajiWordMorae('motto', 'もっと')).toEqual(['mot', 'to']);
    expect(splitRomajiWordMorae('minna', 'みんな')).toEqual(['mi', 'n', 'na']);
    expect(splitRomajiWordMorae('mazariatte', 'まざりあって')).toEqual([
      'ma',
      'za',
      'ri',
      'at',
      'te',
    ]);
    expect(splitRomajiWordMorae('hoobatte', 'ほおばって')).toEqual(['ho', 'o', 'bat', 'te']);
    expect(splitRomajiWordMorae('suupu', 'すーぷ')).toEqual(['su', 'u', 'pu']);
    expect(splitRomajiWordMorae('teriinu', 'てりーぬ')).toEqual(['te', 'ri', 'i', 'nu']);
    expect(splitRomajiWordMorae('furomaaju', 'ふろまーじゅ')).toEqual([
      'fu',
      'ro',
      'ma',
      'a',
      'ju',
    ]);
    expect(splitRomajiWordMorae('jerashii', 'じぇらしー')).toEqual(['je', 'ra', 'shi', 'i']);
    expect(splitRomajiWordMorae('kyuijiinu', 'きゅいじーぬ')).toEqual([
      'kyu',
      'i',
      'ji',
      'i',
      'nu',
    ]);
    expect(splitRomajiWordMorae('tsukurō', 'つくろう')).toEqual(['tsu', 'ku', 'rō']);
    expect(splitRomajiWordMorae('kyō', 'きょう')).toEqual(['kyō']);
    expect(splitRomajiWordMorae('daijōbu', 'だいじょうぶ')).toEqual(['da', 'i', 'jō', 'bu']);
    expect(splitRomajiWordMorae('chōdo', 'ちょうど')).toEqual(['chō', 'do']);
    expect(splitRomajiWordMorae('tabeyō', 'たべよう')).toEqual(['ta', 'be', 'yō']);
  });

  it('handles multi-word and templated expressions while preserving literals verbatim', () => {
    expect(segmentRomajiMorae('issho ni tsukurō')).toEqual([
      { type: 'word', morae: ['is', 'sho'] },
      { type: 'literal', text: ' ' },
      { type: 'word', morae: ['ni'] },
      { type: 'literal', text: ' ' },
      { type: 'word', morae: ['tsu', 'ku', 'rō'] },
    ]);

    expect(segmentRomajiMorae('~ ni ~ o tokasu')).toEqual([
      { type: 'literal', text: '~ ' },
      { type: 'word', morae: ['ni'] },
      { type: 'literal', text: ' ~ ' },
      { type: 'word', morae: ['o'] },
      { type: 'literal', text: ' ' },
      { type: 'word', morae: ['to', 'ka', 'su'] },
    ]);

    expect(segmentRomajiMorae('yuuutsu na', 'ゆううつな')).toEqual([
      { type: 'word', morae: ['yu', 'u', 'u', 'tsu'] },
      { type: 'literal', text: ' ' },
      { type: 'word', morae: ['na'] },
    ]);
  });

  it('preserves exact romaji strings for every token and expression in both song packs', () => {
    for (const pack of [recipePack, recipeFixture]) {
      for (const seg of pack.segments) {
        for (const line of seg.lines) {
          for (const token of line.tokens) {
            const parts = segmentRomajiMorae(token.romaji, token.reading);
            expect(flattenRomajiParts(parts)).toBe(token.romaji);
          }
        }
        for (const expr of seg.expressions ?? []) {
          const parts = segmentRomajiMorae(expr.romaji, expr.reading);
          expect(flattenRomajiParts(parts)).toBe(expr.romaji);
        }
      }
    }
  });

  it('deterministically converts kana readings to Hepburn romaji', () => {
    expect(kanaToRomaji('つくろう')).toBe('tsukurou');
    expect(kanaToRomaji('つくった')).toBe('tsukutta');
    expect(kanaToRomaji('まざりあって')).toBe('mazariatte');
    expect(kanaToRomaji('こんや')).toBe("kon'ya");
    expect(kanaToRomaji('えらんだ')).toBe('eranda');
    expect(kanaToRomaji('すーぷ')).toBe('sūpu');
    expect(kanaToRomaji('レシピ')).toBe('reshipi');
  });
});
