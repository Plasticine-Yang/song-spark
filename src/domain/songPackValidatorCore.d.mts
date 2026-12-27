import type { SongIndexV1, SongPackV1, ValidationResult } from './types';

export function isSafeRelativePath(value: unknown): value is string;
export function validateSongIndex(input: unknown): ValidationResult<SongIndexV1>;
export function validateSongPack(input: unknown): ValidationResult<SongPackV1>;
