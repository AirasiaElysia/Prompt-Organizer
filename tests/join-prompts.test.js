const { test } = require("node:test");
const assert = require("node:assert/strict");
const { joinComfyPrompts } = require("../src/shared/join-prompts");

test("用逗号空格连接选中片段", () => {
  assert.equal(
    joinComfyPrompts(["masterpiece", "best quality", "1girl"]),
    "masterpiece, best quality, 1girl"
  );
});

test("去掉首尾空白并丢弃空片段", () => {
  assert.equal(
    joinComfyPrompts(["  masterpiece  ", "", "   ", null, "best quality"]),
    "masterpiece, best quality"
  );
});

test("折叠重复分隔符", () => {
  assert.equal(
    joinComfyPrompts(["masterpiece, , best quality,", ", 1girl"]),
    "masterpiece, best quality, 1girl"
  );
});

test("保留权重语法", () => {
  assert.equal(
    joinComfyPrompts(["(blue eyes:1.2)", "cinematic lighting"]),
    "(blue eyes:1.2), cinematic lighting"
  );
});

test("空输入返回空字符串", () => {
  assert.equal(joinComfyPrompts([]), "");
  assert.equal(joinComfyPrompts(["", "  "]), "");
});
