import { test } from "node:test";
import assert from "node:assert/strict";
import { addressFor, isLoopback, looksLikeFilename, pathQuery, webAddress } from "../src/lib/launcherAddress.ts";

test("多个入口统一识别路径和网址，文件搜索模式保留路径，关闭域名补全", () => {
  const path = "file:///Users/me/文档%20示例/test.html?x=1&x=2#top";
  assert.deepEqual(addressFor("'" + path + "'", true), { kind: "path", value: path });
  assert.deepEqual(addressFor("main.cc"), { kind: "web", value: "https://main.cc/" });
  assert.equal(addressFor("main.cc", true), null);
  assert.equal(looksLikeFilename("main.cc"), true);
  assert.equal(looksLikeFilename("https://main.cc"), false);
  assert.equal(looksLikeFilename("main.cc/path"), false);
  for (const input of ["/a\n/b", "C:\\Folder\rfile.txt", "/tmp/\0a", "https://user:pw@site.com",
    "site.com\nother.net", "file://host/x\n/tmp/y", "https://a.com\\evil"]) {
    assert.equal(addressFor(input), null, input);
  }
});

test("二维码只对回环、未指定地址和本机域名给出手机访问提示", () => {
  for (const host of ["localhost", "app.localhost", "[::]", "[::1]", "127.0.0.1", "127.1.2.3", "0.0.0.0"]) {
    assert.equal(isLoopback(host), true, host);
  }
  for (const host of ["127.example.org", "192.168.0.1", "localhost.example.org", "github.com"]) {
    assert.equal(isLoopback(host), false, host);
  }
});

test("启动器区分路径、文件名和网址，保留路径里的特殊字符", () => {
  for (const path of ["file:///Users/me/docs/ad/loadInterstitialAd.html", "/tmp/a%20b #1", "~/文档/a b", "C:\\Users\\me\\a.txt"]) {
    assert.equal(pathQuery(' "' + path + '" '), path);
    assert.equal(webAddress(path), null);
  }
  assert.equal(pathQuery("https://example.com/"), null);
  assert.equal(pathQuery("report.pdf"), null);
});

test("浏览器地址保留查询参数和锚点，补全常用域名和开发地址", () => {
  assert.equal(webAddress(" HTTPS://Example.com/a%20b?q=a+b&x=1#top "), "https://example.com/a%20b?q=a+b&x=1#top");
  assert.equal(webAddress("github.com/ADroidCoder/ToolTree"), "https://github.com/ADroidCoder/ToolTree");
  assert.equal(webAddress("www.example.travel"), "https://www.example.travel/");
  assert.equal(webAddress("localhost:3000/docs"), "http://localhost:3000/docs");
  assert.equal(webAddress("127.0.0.1:8080"), "http://127.0.0.1:8080/");
  assert.equal(webAddress("[::1]:1423"), "http://[::1]:1423/");
});

test("搜索词、文件名、算式和非网页协议不交给浏览器", () => {
  for (const s of ["launch", "report.pdf", "app.ts", "3.14", "12/3", "https://", "https://a.com:99999", "user@example.com",
    "javascript:alert(1)", "data:text/html,test", "ftp://example.org", "https://foo.com@evil.com", "see example.com"]) {
    assert.equal(webAddress(s), null, s);
  }
});
