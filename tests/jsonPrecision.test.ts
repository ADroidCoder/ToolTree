import { test } from "node:test";
import assert from "node:assert/strict";
import { parseJson, formatJson, sortKeys, toTypeScript } from "../src/tools/json/json.ts";
import { dumpYaml, loadYaml } from "../src/tools/json/yaml.ts";

const sample = '{"id":9223372036854775807,"signed":-9223372036854775808,"values":[-0,1.00,1e400,0.1234567890123456789],"str":"9223372036854775807"}';

test("格式化、压缩和排序不改变数字的原始写法", () => {
  const { value, error } = parseJson(sample);
  assert.equal(error, undefined);
  assert.equal(formatJson(parseJson(formatJson(value, 2)).value), sample);
  assert.equal(formatJson(sortKeys(parseJson('{"b":1.00,"a":9007199254740993}').value)),
    '{"a":9007199254740993,"b":1.00}');
  assert.match(parseJson('{\n"x":\n}').error ?? "", /3:1/);
});

test("生成 TypeScript 时长整数仍是数字，数组合并保留可选字段", () => {
  const ts = toTypeScript(parseJson('[{"id":9223372036854775807},{"id":1,"amount":1e400}]').value);
  assert.match(ts, /id: number;/);
  assert.match(ts, /amount\?: number;/);
  assert.doesNotMatch(ts, /value: string;/);
});

test("JSON 转 YAML 再转回时保留长 ID、小数、指数和字符串类型", () => {
  assert.equal(formatJson(loadYaml(dumpYaml(parseJson(sample).value, 2))), sample);
  assert.equal(formatJson(loadYaml("a: true\nb: 0xff\nc: null\nd: 9223372036854775807\n")),
    '{"a":true,"b":255,"c":null,"d":9223372036854775807}');
  assert.equal(loadYaml("   # no data\n"), undefined);
  assert.equal(loadYaml("  \n  "), undefined);
  assert.equal(loadYaml("null # intentional\n"), null);
});
