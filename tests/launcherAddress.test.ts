import { test } from "node:test";
import assert from "node:assert/strict";
import { pathQuery, webAddress } from "../src/lib/launcherAddress.ts";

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
