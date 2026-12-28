export type RomajiPart =
  | { type: 'word'; morae: string[] }
  | { type: 'literal'; text: string };

const SMALL_YOO_KANA = new Set(['ゃ', 'ゅ', 'ょ', 'ぁ', 'ぃ', 'ぅ', 'ぇ', 'ぉ', 'ゎ']);

const KANA_ROMAJI_MAP: Record<string, string[]> = {
  // Basic vowels
  あ: ['a'],
  い: ['i'],
  う: ['u', 'ū'],
  え: ['e'],
  お: ['o', 'ō'],
  // K-row
  か: ['ka'],
  き: ['ki'],
  く: ['ku'],
  け: ['ke'],
  こ: ['ko'],
  きゃ: ['kya'],
  きゅ: ['kyu'],
  きょ: ['kyo'],
  // G-row
  が: ['ga'],
  ぎ: ['gi'],
  ぐ: ['gu'],
  げ: ['ge'],
  ご: ['go'],
  ぎゃ: ['gya'],
  ぎゅ: ['gyu'],
  ぎょ: ['gyo'],
  // S-row
  さ: ['sa'],
  し: ['shi', 'si'],
  す: ['su'],
  せ: ['se'],
  そ: ['so'],
  しゃ: ['sha', 'sya'],
  しゅ: ['shu', 'syu'],
  しょ: ['sho', 'syo'],
  しぇ: ['she'],
  // Z-row
  ざ: ['za'],
  じ: ['ji', 'zi'],
  ず: ['zu'],
  ぜ: ['ze'],
  ぞ: ['zo'],
  じゃ: ['ja', 'jya', 'zya'],
  じゅ: ['ju', 'jyu', 'zyu'],
  じょ: ['jo', 'jyo', 'zyo'],
  じぇ: ['je'],
  // T-row
  た: ['ta'],
  ち: ['chi', 'ti'],
  つ: ['tsu', 'tu'],
  て: ['te'],
  と: ['to'],
  ちゃ: ['cha', 'tya'],
  ちゅ: ['chu', 'tyu'],
  ちょ: ['cho', 'tyo'],
  ちぇ: ['che'],
  てぃ: ['ti'],
  とぅ: ['tu'],
  // D-row
  だ: ['da'],
  ぢ: ['ji', 'di'],
  づ: ['zu', 'dzu', 'du'],
  で: ['de'],
  ど: ['do'],
  でぃ: ['di'],
  どぅ: ['du'],
  // N-row
  な: ['na'],
  に: ['ni'],
  ぬ: ['nu'],
  ね: ['ne'],
  の: ['no'],
  にゃ: ['nya'],
  にゅ: ['nyu'],
  にょ: ['nyo'],
  // H-row
  は: ['ha', 'wa'],
  ひ: ['hi'],
  ふ: ['fu', 'hu'],
  へ: ['he', 'e'],
  ほ: ['ho'],
  ひゃ: ['hya'],
  ひゅ: ['hyu'],
  ひょ: ['hyo'],
  ふぁ: ['fa'],
  ふぃ: ['fi'],
  ふぇ: ['fe'],
  ふぉ: ['fo'],
  ふゅ: ['fyu'],
  // B-row
  ば: ['ba'],
  び: ['bi'],
  ぶ: ['bu'],
  べ: ['be'],
  ぼ: ['bo'],
  びゃ: ['bya'],
  びゅ: ['byu'],
  びょ: ['byo'],
  // P-row
  ぱ: ['pa'],
  ぴ: ['pi'],
  ぷ: ['pu'],
  ぺ: ['pe'],
  ぽ: ['po'],
  ぴゃ: ['pya'],
  ぴゅ: ['pyu'],
  ぴょ: ['pyo'],
  // M-row
  ま: ['ma'],
  み: ['mi'],
  む: ['mu'],
  め: ['me'],
  も: ['mo'],
  みゃ: ['mya'],
  みゅ: ['myu'],
  みょ: ['myo'],
  // Y-row
  や: ['ya'],
  ゆ: ['yu'],
  よ: ['yo'],
  // R-row
  ら: ['ra'],
  り: ['ri'],
  る: ['ru'],
  れ: ['re'],
  ろ: ['ro'],
  りゃ: ['rya'],
  りゅ: ['ryu'],
  りょ: ['ryo'],
  // W-row & particles & specials
  わ: ['wa'],
  ゐ: ['wi', 'i'],
  ゑ: ['we', 'e'],
  を: ['o', 'wo'],
  ん: ["n'", 'n', 'm'],
  ゔ: ['vu'],
  ゔぁ: ['va'],
  ゔぃ: ['vi'],
  ゔぇ: ['ve'],
  ゔぉ: ['vo'],
  // Small vowels / loanword helpers
  ぃ: ['i'],
  ぇ: ['e'],
  ぉ: ['o'],
  ぁ: ['a'],
  ぅ: ['u'],
};

const MACRON_EXPAND: Record<string, [string, string]> = {
  ā: ['a', 'a'],
  ī: ['i', 'i'],
  ū: ['u', 'u'],
  ē: ['e', 'e'],
  ō: ['o', 'o'],
};

const LONG_VOWEL_CHARS: Record<string, string> = {
  a: 'ā',
  i: 'ī',
  u: 'ū',
  e: 'ē',
  o: 'ō',
};

const VOWEL_RE = /[aeiouāīūēōAEIOUĀĪŪĒŌ]/;
const ROMAJI_WORD_RE = /[A-Za-zĀĪŪĒŌāīūēō']+/g;

function katakanaToHiragana(input: string): string {
  let out = '';
  for (const ch of input) {
    const code = ch.charCodeAt(0);
    if (code >= 0x30a1 && code <= 0x30f6) {
      out += String.fromCharCode(code - 0x60);
    } else if (code === 0x30f4) {
      out += 'ゔ';
    } else {
      out += ch;
    }
  }
  return out;
}

function tokenizeKanaMorae(reading: string): string[] | null {
  const hira = katakanaToHiragana(reading.trim());
  if (!hira) return null;

  const morae: string[] = [];
  for (let i = 0; i < hira.length; i += 1) {
    const ch = hira[i];
    if (ch === 'っ' || ch === 'ー' || ch === 'ん') {
      morae.push(ch);
      continue;
    }
    const next = hira[i + 1];
    if (next && SMALL_YOO_KANA.has(next)) {
      const combined = ch + next;
      if (KANA_ROMAJI_MAP[combined]) {
        morae.push(combined);
        i += 1;
        continue;
      }
    }
    if (KANA_ROMAJI_MAP[ch]) {
      morae.push(ch);
      continue;
    }
    return null;
  }
  return morae.length > 0 ? morae : null;
}

function getVowelTail(str: string): string | null {
  if (!str) return null;
  const last = str[str.length - 1].toLowerCase();
  if (LONG_VOWEL_CHARS[last]) return last;
  const expanded = MACRON_EXPAND[last];
  return expanded ? expanded[1] : null;
}

function matchKanaMoraeToRomaji(morae: string[], romaji: string): string[] | null {
  const lower = romaji.toLowerCase();
  const len = lower.length;
  const memo = new Map<string, string[] | null>();

  function solve(mIdx: number, rIdx: number, prevVowel: string | null): string[] | null {
    if (mIdx === morae.length) {
      return rIdx === len ? [] : null;
    }
    if (rIdx >= len) {
      return null;
    }

    const key = `${mIdx}:${rIdx}:${prevVowel ?? ''}`;
    if (memo.has(key)) {
      return memo.get(key) ?? null;
    }

    const mora = morae[mIdx];

    // Sokuon (っ): attach the doubled/glottal consonant to the previous mora (e.g. mot·to, a·but·te, is·sho)
    if (mora === 'っ') {
      const ch = lower[rIdx];
      const next = lower[rIdx + 1];
      const isDoubleConsonant = Boolean(
        ch && next && /[bcdfghjklmnpqrstvwxyz]/.test(ch) && (ch === next || (ch === 't' && next === 'c')),
      );
      if (isDoubleConsonant) {
        const rest = solve(mIdx + 1, rIdx + 1, null);
        if (rest !== null) {
          const result = [`__GEMINATE__${romaji.slice(rIdx, rIdx + 1)}`, ...rest];
          memo.set(key, result);
          return result;
        }
      }
      // Fallback: っ absorbed without explicit doubled consonant
      const skipped = solve(mIdx + 1, rIdx, prevVowel);
      memo.set(key, skipped);
      return skipped;
    }

    // Chōonpu (ー): matches a repeated vowel, 'u' after 'o', or macron already merged into previous vowel
    if (mora === 'ー') {
      const ch = lower[rIdx];
      const candidates: Array<{ end: number; vowel: string }> = [];
      if (prevVowel && (ch === prevVowel || (prevVowel === 'o' && ch === 'u') || (prevVowel === 'e' && ch === 'i'))) {
        candidates.push({ end: rIdx + 1, vowel: ch });
      } else if (/[aeiou]/.test(ch)) {
        candidates.push({ end: rIdx + 1, vowel: ch });
      }
      for (const cand of candidates) {
        const rest = solve(mIdx + 1, cand.end, cand.vowel);
        if (rest !== null) {
          const result = [romaji.slice(rIdx, cand.end), ...rest];
          memo.set(key, result);
          return result;
        }
      }
      memo.set(key, null);
      return null;
    }

    const forms = KANA_ROMAJI_MAP[mora] ?? [];
    // Sort longer forms first so "shi" matches before shorter prefixes
    const orderedForms = [...forms].sort((a, b) => b.length - a.length);

    for (const form of orderedForms) {
      if (lower.startsWith(form, rIdx)) {
        const end = rIdx + form.length;
        const slice = romaji.slice(rIdx, end);
        const rest = solve(mIdx + 1, end, getVowelTail(form));
        if (rest !== null) {
          const result = [slice, ...rest];
          memo.set(key, result);
          return result;
        }
      }
    }

    // Handle macron vowels merging current mora + following long-vowel mora (e.g. つくろう → tsukurō, だいじょうぶ → daijōbu)
    const nextMora = morae[mIdx + 1];
    if (nextMora && (nextMora === 'ー' || nextMora === 'う' || nextMora === 'お' || nextMora === 'あ' || nextMora === 'い' || nextMora === 'え')) {
      for (const form of orderedForms) {
        const lastChar = form[form.length - 1];
        const macron = LONG_VOWEL_CHARS[lastChar];
        if (!macron) continue;
        const isCompatibleLong =
          nextMora === 'ー' ||
          (lastChar === 'o' && (nextMora === 'う' || nextMora === 'お')) ||
          (lastChar === 'u' && nextMora === 'う') ||
          (lastChar === 'a' && nextMora === 'あ') ||
          (lastChar === 'i' && nextMora === 'い') ||
          (lastChar === 'e' && (nextMora === 'え' || nextMora === 'い'));
        if (!isCompatibleLong) continue;

        const macronForm = form.slice(0, -1) + macron;
        if (lower.startsWith(macronForm, rIdx)) {
          const end = rIdx + macronForm.length;
          const slice = romaji.slice(rIdx, end);
          const rest = solve(mIdx + 2, end, lastChar);
          if (rest !== null) {
            const result = [slice, ...rest];
            memo.set(key, result);
            return result;
          }
        }
      }
    }

    memo.set(key, null);
    return null;
  }

  const raw = solve(0, 0, null);
  if (!raw) return null;

  // Merge geminate markers onto the preceding mora (or next mora if geminate leads the word)
  const merged: string[] = [];
  let pendingPrefix = '';
  for (const piece of raw) {
    if (piece.startsWith('__GEMINATE__')) {
      const consonant = piece.slice('__GEMINATE__'.length);
      if (merged.length > 0) {
        merged[merged.length - 1] += consonant;
      } else {
        pendingPrefix += consonant;
      }
    } else {
      merged.push(pendingPrefix + piece);
      pendingPrefix = '';
    }
  }
  if (pendingPrefix) {
    if (merged.length > 0) {
      merged[merged.length - 1] += pendingPrefix;
    } else {
      merged.push(pendingPrefix);
    }
  }

  return merged.join('') === romaji ? merged : null;
}

function greedySplitRomajiWord(word: string): string[] {
  if (!word) return [];
  const lower = word.toLowerCase();
  const out: string[] = [];
  let i = 0;

  while (i < word.length) {
    // Handle standalone trailing or pre-consonant 'n' / "n'"
    if (lower[i] === 'n') {
      if (lower[i + 1] === "'") {
        out.push(word.slice(i, i + 2));
        i += 2;
        continue;
      }
      const next = lower[i + 1];
      if (!next || (!VOWEL_RE.test(next) && next !== 'y')) {
        out.push(word.slice(i, i + 1));
        i += 1;
        continue;
      }
    }

    // Collect onset consonants before the next vowel
    let j = i;
    while (j < word.length && !VOWEL_RE.test(lower[j])) {
      // Handle geminate consonant boundary (e.g. "tt" in "motto", "ssh" in "issho", "tch" in "matcha")
      const cur = lower[j];
      const next = lower[j + 1];
      if (
        out.length > 0 &&
        j === i &&
        next &&
        ((cur === next && /[bcdfghjklmnpqrstvwxz]/.test(cur)) || (cur === 't' && next === 'c'))
      ) {
        out[out.length - 1] += word[j];
        i += 1;
        j += 1;
        continue;
      }
      // Handle syllabic "n" inside consonant cluster before "y" or another consonant
      if (cur === 'n' && j > i && next && !VOWEL_RE.test(next)) {
        out.push(word.slice(i, j));
        out.push(word.slice(j, j + 1));
        i = j + 1;
        j = i;
        continue;
      }
      j += 1;
    }

    if (j >= word.length) {
      // Trailing consonants only
      if (out.length > 0) {
        out[out.length - 1] += word.slice(i);
      } else {
        out.push(word.slice(i));
      }
      break;
    }

    // Consume exactly one vowel character (each vowel is a mora)
    out.push(word.slice(i, j + 1));
    i = j + 1;
  }

  return out.join('') === word ? out : [word];
}

export function splitRomajiWordMorae(word: string, reading?: string): string[] {
  if (!word) return [];
  if (reading) {
    const kanaMorae = tokenizeKanaMorae(reading);
    if (kanaMorae) {
      const aligned = matchKanaMoraeToRomaji(kanaMorae, word);
      if (aligned && aligned.join('') === word) {
        return aligned;
      }
    }
  }
  return greedySplitRomajiWord(word);
}

/**
 * Splits a romaji string into structured word/literal parts where each word is broken into
 * Japanese morae (拍). Concatenating every word's morae and every literal part is guaranteed
 * to equal the original `romaji` string verbatim.
 */
export function segmentRomajiMorae(romaji: string, reading?: string): RomajiPart[] {
  if (!romaji) return [];

  // Fast path: single clean word with no spaces/punctuation
  if (/^[A-Za-zĀĪŪĒŌāīūēō']+$/.test(romaji)) {
    return [{ type: 'word', morae: splitRomajiWordMorae(romaji, reading) }];
  }

  // Strip spaces only from reading when attempting full-word alignment across multi-word romaji
  // (e.g. token surface "きれいな" reading "きれいな" romaji "kirei na")
  const parts: RomajiPart[] = [];
  let cursor = 0;
  let match: RegExpExecArray | null;
  ROMAJI_WORD_RE.lastIndex = 0;

  while ((match = ROMAJI_WORD_RE.exec(romaji)) !== null) {
    if (match.index > cursor) {
      parts.push({ type: 'literal', text: romaji.slice(cursor, match.index) });
    }
    const word = match[0];
    parts.push({ type: 'word', morae: splitRomajiWordMorae(word) });
    cursor = match.index + word.length;
  }

  if (cursor < romaji.length) {
    parts.push({ type: 'literal', text: romaji.slice(cursor) });
  }

  // Try whole-reading guided refinement for tokens that contain spaces in romaji
  // (e.g. "kirei na" with reading "きれいな", "mune kogasu" with "むねこがす").
  if (reading) {
    const compactReading = reading.replace(/\s+/g, '');
    const wordParts = parts.filter((p): p is { type: 'word'; morae: string[] } => p.type === 'word');
    const allSeparatorsSpaces = parts.every((p) => p.type === 'word' || /^\s+$/.test(p.text));
    if (allSeparatorsSpaces && wordParts.length > 1) {
      const compactRomaji = wordParts.map((p) => p.morae.join('')).join('');
      const kanaMorae = tokenizeKanaMorae(compactReading);
      const aligned = kanaMorae ? matchKanaMoraeToRomaji(kanaMorae, compactRomaji) : null;
      if (aligned) {
        const refined: RomajiPart[] = [];
        let mCursor = 0;
        let charOffset = 0;
        let ok = true;

        for (const part of parts) {
          if (part.type === 'literal') {
            refined.push(part);
            continue;
          }
          const target = part.morae.join('');
          const wordMorae: string[] = [];
          let acc = '';
          while (mCursor < aligned.length && acc.length < target.length) {
            acc += aligned[mCursor];
            wordMorae.push(aligned[mCursor]);
            mCursor += 1;
          }
          if (acc !== target) {
            ok = false;
            break;
          }
          charOffset += target.length;
          refined.push({ type: 'word', morae: wordMorae });
        }

        if (ok && charOffset === compactRomaji.length && mCursor === aligned.length) {
          const joined = refined.map((p) => (p.type === 'literal' ? p.text : p.morae.join(''))).join('');
          if (joined === romaji) {
            return refined;
          }
        }
      }
    }
  }

  return parts;
}

export function flattenRomajiParts(parts: RomajiPart[]): string {
  return parts.map((p) => (p.type === 'literal' ? p.text : p.morae.join(''))).join('');
}

/**
 * Deterministically converts a hiragana/katakana reading into Hepburn romaji
 * (handling sokuon gemination, chōonpu lengthening, and nasal ん).
 */
export function kanaToRomaji(reading: string): string {
  const morae = tokenizeKanaMorae(reading);
  if (!morae) {
    return '';
  }

  const out: string[] = [];
  for (let i = 0; i < morae.length; i += 1) {
    const mora = morae[i];
    const next = morae[i + 1];

    if (mora === 'っ') {
      const nextForm = next ? KANA_ROMAJI_MAP[next]?.[0] : undefined;
      if (nextForm) {
        const first = nextForm[0];
        if (first && /[bcdfghjklmnpqrstvwxyz]/.test(first)) {
          out.push(nextForm.startsWith('ch') ? 't' : first);
        }
      }
      continue;
    }

    if (mora === 'ー') {
      const prev = out[out.length - 1];
      const last = prev ? prev[prev.length - 1] : '';
      const macron = LONG_VOWEL_CHARS[last];
      if (prev && macron) {
        out[out.length - 1] = `${prev.slice(0, -1)}${macron}`;
      }
      continue;
    }

    if (mora === 'ん') {
      const nextForm = next ? KANA_ROMAJI_MAP[next]?.[0] : undefined;
      if (nextForm && /^[aeiouyāīūēō]/.test(nextForm)) {
        out.push("n'");
      } else {
        out.push('n');
      }
      continue;
    }

    const mapped = KANA_ROMAJI_MAP[mora]?.[0];
    if (mapped) {
      out.push(mapped);
    }
  }

  return out.join('');
}
