import { test } from "node:test";
import assert from "node:assert/strict";
import type { Clip } from "../src/lib/api";
import { compareClips, olderFirst, visibleRows } from "../src/lib/clipCompare.ts";

test("先勾选新记录也能按复制时间排序，同一毫秒按记录 ID 排序", () => {
  const a: Clip = { id: 10, time: 10, kind: "text", text: "a", size: 1, pinned: false, source: "", width: 0, height: 0 };
  const b = { ...a, id: 1, time: 11, text: "b" };
  assert.deepEqual(olderFirst(b, a), [a, b]);
  b.time = 10;
  assert.deepEqual(olderFirst(a, b), [b, a]);
});

test("以字段名对齐 JSON，精确比较长 ID，在嵌套结构中也能开关动态字段", () => {
  const { mode, rows } = compareClips(
    '{"slot":"home","data":[{"id":9007199254740992,"requestId":"r-1"}],"timestamp":1,"otherTimestamp":2}',
    '{"timestamp":2,"data":[{"requestId":"r-2","id":9007199254740993}],"slot":"home","otherTimestamp":3}',
  );
  assert.equal(mode, "json");
  assert.equal(visibleRows(rows, false, false).count, 4);
  assert.equal(visibleRows(rows, true, false).rows.length, 3);
  const changes = visibleRows(rows, true, true);
  assert.equal(changes.count, 2);
  assert.deepEqual(changes.rows.map(r => r.field), ["data[0].id", "otherTimestamp"]);
  assert.deepEqual([changes.rows[0].left, changes.rows[0].right], ["9007199254740992", "9007199254740993"]);
});

test("数组保序，空数组、空对象、缺失、null、字符串和数字均可区分", () => {
  const { rows } = compareClips('[{},[],2,"2",null]', '[[],{},"2",2]');
  assert.equal(visibleRows(rows, true, true).count, 5);
  assert.deepEqual(rows.map(r => [r.left, r.right]), [
    ["{}", "[]"], ["[]", "{}"], ["2", '"2"'], ['"2"', "2"], ["null", undefined],
  ]);
  assert.equal(visibleRows(compareClips('[1,2]', '[2,1]').rows, true, false).count, 2);
});

test("特殊键名不会与嵌套路径或继承属性混淆", () => {
  const { rows } = compareClips(
    '{"a.b":1,"a":{"b":1},"__proto__":"x","constructor":1}',
    '{"a.b":2,"a":{"b":2},"toString":1}',
  );
  assert.deepEqual(rows.map(r => r.field), ['["a.b"]', "a.b", "__proto__", "constructor", "toString"]);
  assert.equal(rows[2].right, undefined);
  assert.equal(rows[4].left, undefined);
});

test("普通文本逐行对齐，保留空行和末尾换行，处理不完整的 JSON", () => {
  const { mode, rows } = compareClips("a\r\nb\r\nc\r\n", "a\nadd\nb\nnew");
  assert.equal(mode, "text");
  assert.deepEqual(rows.map(r => [r.left, r.right]), [
    ["a", "a"], [undefined, "add"], ["b", "b"], ["c", "new"], ["", undefined],
  ]);
  assert.equal(visibleRows(rows, false, true).count, 3);
  assert.equal(compareClips('{"key":2}', '{"key":').mode, "text");
  assert.equal(visibleRows(compareClips('line', 'line\n').rows, false, true).count, 1);
});

test("超出计算预算时切换到完整原文，不展示截断的差异", () => {
  const raw = { mode: "raw", rows: [] };
  assert.deepEqual(compareClips("x".repeat(2_000_000), "y"), raw);
  assert.deepEqual(compareClips("a\n".repeat(20_000), "b"), raw);
  assert.deepEqual(compareClips(JSON.stringify(Array(20_001).fill(0)), "[]"), raw);
});
