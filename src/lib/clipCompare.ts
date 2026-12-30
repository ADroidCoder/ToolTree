import { diffArrays } from "diff";
import { isLosslessNumber } from "lossless-json";
import { formatJson, parseJson } from "../tools/json/json.ts";
import type { Clip } from "./api";

export interface CompareRow {
  field: string;
  left?: string;
  right?: string;
  dynamic: boolean;
}

export interface Comparison {
  mode: "json" | "text" | "raw";
  rows: CompareRow[];
}

const MAX_CHARS = 2_000_000;
const MAX_ROWS = 20_000;
const dynamicKeys = new Set(["requestId", "timestamp"]);

/** 按最近复制时间排序，不依赖用户勾选的顺序。 */
export function olderFirst(a: Clip, b: Clip): [Clip, Clip] {
  return a.time < b.time || (a.time === b.time && a.id < b.id) ? [a, b] : [b, a];
}

function record(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === "object" && !Array.isArray(x) && !isLosslessNumber(x);
}

function childPath(parent: string, key: string) {
  // 数据本身的 "a.b" 和 {a:{b:…}} 要能区分。
  if (!/^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(key)) return parent + "[" + JSON.stringify(key) + "]";
  return parent ? parent + "." + key : key;
}

function fields(a: unknown, b: unknown): CompareRow[] {
  const rows: CompareRow[] = [];
  const value = (v: unknown) => v === undefined ? undefined : formatJson(v);
  function visit(left: unknown, right: unknown, path: string, dynamic: boolean) {
    if (rows.length >= MAX_ROWS || path.length > 4096) throw new RangeError("Comparison too large");
    if (record(left) && record(right)) {
      const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
      for (const k of keys) {
        visit(Object.hasOwn(left, k) ? left[k] : undefined, Object.hasOwn(right, k) ? right[k] : undefined,
          childPath(path, k), dynamic || dynamicKeys.has(k));
      }
      if (keys.size) return;
    } else if (Array.isArray(left) && Array.isArray(right)) {
      const length = Math.max(left.length, right.length);
      for (let i = 0; i < length; i++) visit(left[i], right[i], path + "[" + i + "]", dynamic);
      if (length) return;
    }
    rows.push({ field: path || "$", left: value(left), right: value(right), dynamic });
  }
  visit(a, b, "", false);
  return rows;
}

/** 普通文本按行对齐。超出预算时始终能查看两份原文，不截断后冒充完整结果。 */
function lines(left: string, right: string): Comparison {
  const a = left.split(/\r?\n/);
  const b = right.split(/\r?\n/);
  const raw: Comparison = { mode: "raw", rows: [] };
  if (a.length > MAX_ROWS || b.length > MAX_ROWS) return raw;
  const changes = diffArrays(a, b, { timeout: 120, maxEditLength: 2000 });
  if (!changes) return raw;
  const rows: CompareRow[] = [];
  let oldLine = 1;
  let newLine = 1;
  for (let i = 0; i < changes.length; i++) {
    const chunk = changes[i];
    const before = chunk.added ? [] : chunk.value;
    const after = !chunk.removed ? chunk.value : changes[i + 1]?.added ? changes[++i].value : [];
    for (let j = 0; j < Math.max(before.length, after.length); j++) {
      const l = before[j], r = after[j];
      const x = l === undefined ? "–" : String(oldLine++);
      const y = r === undefined ? "–" : String(newLine++);
      rows.push({ field: x === y ? x : x + " / " + y, left: l, right: r, dynamic: false });
    }
  }
  return { mode: "text", rows };
}

export function compareClips(left: string, right: string): Comparison {
  if (left.length + right.length > MAX_CHARS) return { mode: "raw", rows: [] };
  if (/^\s*[[{]/.test(left) && /^\s*[[{]/.test(right)) {
    const a = parseJson(left), b = parseJson(right);
    if (!a.error && !b.error) {
      try {
        return { mode: "json", rows: fields(a.value, b.value) };
      } catch {
        return { mode: "raw", rows: [] };
      }
    }
  }
  return lines(left, right);
}

export function visibleRows(rows: CompareRow[], ignoreDynamic: boolean, onlyChanges: boolean) {
  const visible = ignoreDynamic ? rows.filter(r => !r.dynamic) : rows;
  const changed = visible.filter(r => r.left !== r.right);
  return { rows: onlyChanges ? changed : visible, count: changed.length };
}
