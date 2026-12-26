/**
 * ComfyUI 提示词拼接：
 * 去掉首尾空白、丢弃空片段、折叠重复分隔符，再用 ", " 连接。
 * 保留 (token:1.2) 等权重语法。
 */
function joinComfyPrompts(fragments) {
  const pieces = [];

  for (const raw of fragments || []) {
    if (raw == null) continue;
    let piece = String(raw).trim();
    if (!piece) continue;

    piece = piece
      .replace(/\s*,\s*/g, ", ")
      .replace(/(?:, )+/g, ", ")
      .replace(/^(?:, )+|(?:, )+$/g, "")
      .trim();

    if (piece) pieces.push(piece);
  }

  return pieces
    .join(", ")
    .replace(/(?:, )+/g, ", ")
    .replace(/^(?:, )+|(?:, )+$/g, "")
    .trim();
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { joinComfyPrompts };
}

if (typeof window !== "undefined") {
  window.joinComfyPrompts = joinComfyPrompts;
}
