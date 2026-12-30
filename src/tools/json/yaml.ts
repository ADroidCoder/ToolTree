import yaml from "js-yaml";
import { isLosslessNumber, isNumber, LosslessNumber } from "lossless-json";

// js-yaml 4 导出了内置类型，但 @types/js-yaml 没有声明 types。
// 只替换数字构造器，保留 YAML 的日期、布尔值和非十进制数字规则。
const { types } = yaml as typeof yaml & { types: { int: yaml.Type; float: yaml.Type } };
function numeric(type: yaml.Type, name: string) {
  return new yaml.Type("tag:yaml.org,2002:" + name, {
    kind: "scalar",
    resolve: (s) => type.resolve(s) || (name === "float" && typeof s === "string" && isNumber(s)),
    construct: (s: string) => isNumber(s) ? new LosslessNumber(s) : type.construct(s),
    predicate: isLosslessNumber,
    represent: (n) => n.toString(),
  });
}
const schema = yaml.DEFAULT_SCHEMA.extend({ implicit: [numeric(types.int, "int"), numeric(types.float, "float")] });

export function dumpYaml(value: unknown, indent: number) {
  return yaml.dump(value, { schema, indent, lineWidth: -1, noRefs: true });
}

export function loadYaml(text: string) {
  // js-yaml 会把纯注释文档当作 null，显式的 null 才应转成 JSON null。
  if (text.split(/\r?\n/).every(line => !line.trim() || line.trimStart().startsWith("#"))) return undefined;
  return yaml.load(text, { schema });
}
