/** 路径由系统端解析，普通路径里的 %、#、+ 等字符要原样保留。 */
export function pathQuery(input: string): string | null {
  const s = input.trim().replace(/^(["'])(.*)\1$/, "$2");
  if (/[\r\n\0]/.test(s)) return null;
  return /^(?:file:\/|\/|~(?:[\\/]|$)|[a-z]:[\\/])/i.test(s) ? s : null;
}

export type Address = { kind: "path"; value: string } | { kind: "web"; value: string };

/** 所有入口共用同一套判断。f 前缀禁用网址识别，仍可直接定位绝对路径。 */
export function addressFor(input: string, filesOnly = false): Address | null {
  const path = pathQuery(input);
  if (path) return { kind: "path", value: path };
  const url = !filesOnly && webAddress(input);
  return url ? { kind: "web", value: url } : null;
}

export function isLoopback(hostname: string) {
  return hostname === "localhost" || hostname.endsWith(".localhost") ||
    /^127(?:\.\d{1,3}){3}$/.test(hostname) || hostname === "[::1]" || hostname === "0.0.0.0" || hostname === "[::]";
}

/** 裸域名也可能是源文件或设计稿，提供显式的文件搜索入口。 */
export function looksLikeFilename(input: string) {
  return /^[^\s/:?#]+\.(cc|ai|dev|me|info)$/i.test(input.trim());
}

/** 无协议时只补全常见域名和本地开发地址，避免把文件名、算式当作网址。 */
export function webAddress(input: string): string | null {
  const s = input.trim();
  if (!s || /[\s\\]/.test(s)) return null;
  const explicit = /^https?:\/\/[^/?#]/i.test(s);
  const local = /^(?:localhost|(?:\d{1,3}\.){3}\d{1,3}|\[[\da-f:]+\])(?::\d+)?(?:[/?#]|$)/i.test(s);
  if (!explicit && !local) {
    const host = s.split(/[/?#]/, 1)[0].replace(/:\d+$/, "");
    if (!/^(?:[\p{L}\d-]+\.)+[\p{L}]{2,}$/u.test(host)) return null;
    if (!/^www\./i.test(host) && !/\.(com|cn|net|org|edu|gov|io|dev|ai|me|co|cc|tv|xyz|info|tech|site|cloud|uk|jp|de|hk)$/i.test(host)) return null;
  }
  try {
    const url = new URL(explicit ? s : (local ? "http://" : "https://") + s);
    if (url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}
