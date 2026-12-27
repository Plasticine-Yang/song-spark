import {
  isSafeRelativePath,
  validateSongIndex as validateSongIndexCore,
  validateSongPack as validateSongPackCore,
} from './songPackValidatorCore.mjs';
import type { SongIndexV1, SongPackV1, ValidationResult } from './types';

export { isSafeRelativePath };

export function validateSongIndex(input: unknown): ValidationResult<SongIndexV1> {
  return validateSongIndexCore(input);
}

export function validateSongPack(input: unknown): ValidationResult<SongPackV1> {
  return validateSongPackCore(input);
}
