import type { DB } from './internal';
import type { D1Tags } from './augmented';

/** Default export of `index.js`: given a D1 binding, returns the tagged-SQL API (cached per `DB`). */
export default function d1Tags(DB: DB): D1Tags;

/** Escape a value as a single-quoted SQLite string literal (single quotes are doubled). */
export function escape(field: unknown): string;

/**
 * Given an array of row objects, returns a `Proxy` that exposes each property as a column array
 * (`rows.map((row) => row[key])`), suitable for spreading into {@link D1Tags.batch}.
 */
export function map<T extends Record<string, unknown>>(list: readonly T[]): MappedList<T>;

export type {
  DB,
  PreparedStatement,
  Cache,
  Result,
  ExecResult,
} from './internal';
export type {
  D1FirstRow,
  D1FirstCurried,
  D1RawRows,
  D1RawRowsWithNames,
  AugmentedFirst,
  AugmentedRaw,
  AugmentedFactory,
  D1Tags,
  MappedList,
} from './augmented';
