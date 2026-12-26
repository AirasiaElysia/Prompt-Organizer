const ORDER_IDS = [
  "style",
  "artist",
  "base",
  "body",
  "hair",
  "face",
  "expression",
  "clothing",
  "accessory",
  "pose",
  "props",
  "environment",
  "weather",
  "lighting",
  "camera",
  "composition",
  "text",
];

const settings = {
  showNsfw: false,
  syntax: "sd",
  escape: true,
  autoOrder: true,
  randomN: 8,
  autosave: true,
  autoTr: true,
};

const state = {
  categories: [],
  prompts: [],
  categoryId: "all",
  query: "",
  currentId: null,
  mode: "pos",
  posIds: [],
  negIds: [],
  showZh: true,
  editingId: null,
  pendingImagePath: null,
  pendingImagePreview: "",
  clearImage: false,
  appliedChars: [],
};

const els = {
  searchInput: document.getElementById("searchInput"),
  categoryList: document.getElementById("categoryList"),
  promptGrid: document.getElementById("promptGrid"),
  emptyState: document.getElementById("emptyState"),
  centerTitle: document.getElementById("centerTitle"),
  resultCount: document.getElementById("resultCount"),
  previewBox: document.getElementById("previewBox"),
  previewMeta: document.getElementById("previewMeta"),
  previewTitle: document.getElementById("previewTitle"),
  previewContent: document.getElementById("previewContent"),
  selectedList: document.getElementById("selectedList"),
  selectedCount: document.getElementById("selectedCount"),
  joinedText: document.getElementById("joinedText"),
  chkZh: document.getElementById("chkZh"),
  libStat: document.getElementById("libStat"),
  editorModal: document.getElementById("editorModal"),
  editorForm: document.getElementById("editorForm"),
  editorTitle: document.getElementById("editorTitle"),
  fieldTitle: document.getElementById("fieldTitle"),
  fieldContent: document.getElementById("fieldContent"),
  fieldCategory: document.getElementById("fieldCategory"),
  fieldZh: document.getElementById("fieldZh"),
  editorPreview: document.getElementById("editorPreview"),
  categoryModal: document.getElementById("categoryModal"),
  categoryForm: document.getElementById("categoryForm"),
  fieldCategoryName: document.getElementById("fieldCategoryName"),
  categoryError: document.getElementById("categoryError"),
  parseModal: document.getElementById("parseModal"),
  parseInput: document.getElementById("parseInput"),
  settingsModal: document.getElementById("settingsModal"),
  setTheme: document.getElementById("setTheme"),
  setNsfw: document.getElementById("setNsfw"),
  setSyntax: document.getElementById("setSyntax"),
  setRandom: document.getElementById("setRandom"),
  setAutosave: document.getElementById("setAutosave"),
  setAutoTr: document.getElementById("setAutoTr"),
  syntax: document.getElementById("syntax"),
  chkEscape: document.getElementById("chkEscape"),
  chkOrder: document.getElementById("chkOrder"),
  charChip: document.getElementById("charChip"),
  toast: document.getElementById("toast"),
};

function persistable() {
  return {
    categories: state.categories,
    prompts: state.prompts.map(({ imageUrl, ...rest }) => rest),
  };
}

async function persist() {
  const data = await window.promptApi.save(persistable());
  applyData(data);
}

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem("pg_settings") || "null");
    if (saved && typeof saved === "object") Object.assign(settings, saved);
  } catch {
    /* ignore */
  }
  settings.showNsfw = Boolean(settings.showNsfw);
  settings.syntax = ["sd", "nai", "plain"].includes(settings.syntax) ? settings.syntax : "sd";
  settings.escape = settings.escape !== false;
  settings.autoOrder = settings.autoOrder !== false;
  settings.randomN = Math.min(20, Math.max(2, Number(settings.randomN) || 8));
  settings.autosave = settings.autosave !== false;
  settings.autoTr = settings.autoTr !== false;
  els.setNsfw.checked = settings.showNsfw;
  els.setSyntax.value = settings.syntax;
  els.setRandom.value = String(settings.randomN);
  els.setAutosave.checked = settings.autosave;
  els.setAutoTr.checked = settings.autoTr;
  els.syntax.value = settings.syntax;
  els.chkEscape.checked = settings.escape;
  els.chkOrder.checked = settings.autoOrder;
  els.chkEscape.disabled = settings.syntax !== "sd";
}

function saveSettings() {
  localStorage.setItem("pg_settings", JSON.stringify(settings));
}

function saveSelection() {
  if (!settings.autosave) return;
  localStorage.setItem(
    "pg_sel",
    JSON.stringify({ posIds: state.posIds, negIds: state.negIds, mode: state.mode, appliedChars: state.appliedChars })
  );
}

function loadSelection() {
  try {
    const saved = JSON.parse(localStorage.getItem("pg_sel") || "null");
    if (!saved) return;
    state.posIds = Array.isArray(saved.posIds) ? saved.posIds : [];
    state.negIds = Array.isArray(saved.negIds) ? saved.negIds : [];
    state.mode = saved.mode === "neg" ? "neg" : "pos";
    state.appliedChars = Array.isArray(saved.appliedChars) ? saved.appliedChars : [];
  } catch {
    /* ignore */
  }
}

function isNsfwCategory(category) {
  return Boolean(category?.nsfw) || String(category?.id || "").startsWith("nsfw");
}

function visibleCategories() {
  return state.categories.filter((category) => category.id === "all" || settings.showNsfw || !isNsfwCategory(category));
}

function visibleLibraryPrompts() {
  const allowed = new Set(visibleCategories().map((item) => item.id));
  return state.prompts.filter((prompt) => allowed.has(prompt.categoryId) || prompt.categoryId === "all");
}

function applyData(data) {
  state.categories = data.categories || [];
  state.prompts = data.prompts || [];
  const ids = new Set(state.prompts.map((item) => item.id));
  if (state.currentId && !ids.has(state.currentId)) state.currentId = null;
  state.posIds = state.posIds.filter((id) => ids.has(id));
  state.negIds = state.negIds.filter((id) => ids.has(id));
  const visible = visibleLibraryPrompts();
  els.libStat.textContent = `${visible.length} 条提示词 · ${Math.max(visibleCategories().length - 1, 0)} 个分类`;
  render();
}

function categoryName(id) {
  return state.categories.find((item) => item.id === id)?.name || "未分类";
}

function currentPrompt() {
  return state.prompts.find((item) => item.id === state.currentId) || null;
}

function activeIds() {
  return state.mode === "neg" ? state.negIds : state.posIds;
}

function setActiveIds(ids) {
  if (state.mode === "neg") state.negIds = ids;
  else state.posIds = ids;
  saveSelection();
}

function selectedPrompts(mode = state.mode) {
  const ids = mode === "neg" ? state.negIds : state.posIds;
  return ids.map((id) => state.prompts.find((item) => item.id === id)).filter(Boolean);
}

function fragmentOf(prompt) {
  let content = String(prompt.content || "").trim();
  const weight = Number(prompt.weight || 1);
  if (!content) return "";
  if (settings.syntax === "plain") {
    const weighted = content.match(/^\((.+):([\d.]+)\)$/);
    return weighted ? weighted[1] : content;
  }
  if (settings.syntax === "nai") {
    if (weight > 1.001) {
      const n = Math.min(8, Math.max(1, Math.round((weight - 1) / 0.05)));
      return `${"{".repeat(n)}${content}${"}".repeat(n)}`;
    }
    if (weight < 0.999) {
      const n = Math.min(8, Math.max(1, Math.round((1 - weight) / 0.05)));
      return `${"[".repeat(n)}${content}${"]".repeat(n)}`;
    }
    return content;
  }
  if (settings.escape && !/\([^)]+:\s*\d/.test(content)) {
    content = content.replace(/[()[\]]/g, (mark) => `\\${mark}`);
  }
  if (!weight || Math.abs(weight - 1) < 0.001) return content;
  if (/\([^)]+:\s*\d/.test(content)) return content;
  return `(${content}:${Number(weight.toFixed(2))})`;
}

function rankOf(prompt) {
  const index = ORDER_IDS.indexOf(prompt.categoryId);
  if (prompt.categoryId === "negative") return 5;
  if (index >= 0) return 10 + index * 10;
  return 999;
}

function orderedSelected(mode = state.mode) {
  const items = selectedPrompts(mode);
  if (!settings.autoOrder) return items;
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => rankOf(a.item) - rankOf(b.item) || a.index - b.index)
    .map((entry) => entry.item);
}

function outputText(mode = state.mode) {
  return window.joinComfyPrompts(orderedSelected(mode).map(fragmentOf));
}

function toast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("show");
  clearTimeout(els.toast._timer);
  els.toast._timer = setTimeout(() => els.toast.classList.remove("show"), 1800);
}

function visiblePrompts() {
  const query = state.query.trim().toLowerCase();
  return visibleLibraryPrompts().filter((prompt) => {
    const inCategory = state.categoryId === "all" || prompt.categoryId === state.categoryId;
    if (!query) return inCategory;
    const haystack = [prompt.title, prompt.zh, prompt.content, ...(prompt.tags || []), categoryName(prompt.categoryId)]
      .join(" ")
      .toLowerCase();
    return haystack.includes(query);
  });
}

function renderCategories() {
  els.categoryList.innerHTML = "";
  const visible = visibleLibraryPrompts();
  for (const category of visibleCategories()) {
    const count = category.id === "all" ? visible.length : visible.filter((item) => item.categoryId === category.id).length;
    const button = document.createElement("button");
    button.type = "button";
    button.className = `cat-item${category.id === state.categoryId ? " active" : ""}`;
    button.innerHTML = `<span class="ico"></span><span class="nm"></span><span class="ct"></span>`;
    button.querySelector(".ico").textContent = category.icon || "•";
    button.querySelector(".nm").textContent = category.name;
    button.querySelector(".ct").textContent = String(count);
    button.addEventListener("click", () => {
      state.categoryId = category.id;
      if (category.id === "negative" || category.name.includes("负面")) state.mode = "neg";
      else if (state.mode === "neg" && category.id !== "all") state.mode = "pos";
      else if (category.id === "all") state.mode = "pos";
      render();
    });
    els.categoryList.appendChild(button);
  }
}

function makeChip(prompt) {
  const chip = document.createElement("button");
  chip.type = "button";
  chip.className = "chip";
  if (activeIds().includes(prompt.id) || state.negIds.includes(prompt.id) || state.posIds.includes(prompt.id)) {
    chip.classList.add("on");
  }
  if (prompt.id === state.currentId) chip.classList.add("current");
  if (prompt.imageUrl) {
    const img = document.createElement("img");
    img.className = "chip-thumb";
    img.src = prompt.imageUrl;
    img.alt = "";
    img.title = "点击更换预览图";
    img.addEventListener("click", (event) => {
      event.stopPropagation();
      state.currentId = prompt.id;
      attachImageToPrompt(prompt.id).catch((error) => window.alert(error.message));
    });
    chip.appendChild(img);
  } else {
    const badge = document.createElement("span");
    badge.className = "chip-img";
    badge.textContent = "图";
    badge.title = "点击添加预览图";
    badge.addEventListener("click", (event) => {
      event.stopPropagation();
      state.currentId = prompt.id;
      attachImageToPrompt(prompt.id).catch((error) => window.alert(error.message));
    });
    chip.appendChild(badge);
  }
  const en = document.createElement("span");
  en.textContent = prompt.content;
  chip.appendChild(en);
  if (state.showZh && (prompt.zh || prompt.title) && (prompt.zh || prompt.title) !== prompt.content) {
    const zh = document.createElement("span");
    zh.className = "zh";
    zh.textContent = prompt.zh || prompt.title;
    chip.appendChild(zh);
  }
  chip.addEventListener("click", (event) => {
    state.currentId = prompt.id;
    if (prompt.categoryId === "negative") state.mode = "neg";
    toggleSelected(prompt.id, event.shiftKey ? 1.2 : null);
    render();
  });
  return chip;
}

function renderGrid() {
  const items = visiblePrompts();
  const searching = Boolean(state.query.trim());
  const currentCategory = state.categories.find((item) => item.id === state.categoryId);
  els.centerTitle.textContent = searching ? `搜索：${state.query.trim()}` : currentCategory?.name || "全部";
  els.resultCount.textContent = `${items.length} 项`;
  els.promptGrid.innerHTML = "";
  els.emptyState.classList.toggle("hidden", items.length > 0);

  if (state.categoryId === "all" || searching) {
    const groups = new Map();
    for (const prompt of items) {
      const key = prompt.categoryId;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(prompt);
    }
    for (const category of visibleCategories().filter((item) => item.id !== "all")) {
      const list = groups.get(category.id);
      if (!list?.length) continue;
      const title = document.createElement("div");
      title.className = "group-title";
      title.innerHTML = `<b></b><span></span>`;
      title.querySelector("b").textContent = `${category.icon || ""} ${category.name}`;
      title.querySelector("span").textContent = String(list.length);
      els.promptGrid.appendChild(title);
      list.forEach((prompt) => els.promptGrid.appendChild(makeChip(prompt)));
    }
  } else {
    items.forEach((prompt) => els.promptGrid.appendChild(makeChip(prompt)));
  }
}

function renderPreview() {
  const prompt = currentPrompt();
  els.previewBox.innerHTML = "";
  if (!prompt) {
    els.previewBox.innerHTML = `<p class="muted">点击中间的提示词查看预览图</p>`;
    els.previewMeta.classList.add("hidden");
    return;
  }
  if (prompt.imageUrl) {
    const img = document.createElement("img");
    img.src = prompt.imageUrl;
    img.alt = prompt.title;
    els.previewBox.appendChild(img);
  }
  const hint = document.createElement("span");
  hint.className = "preview-hint";
  hint.textContent = prompt.imageUrl ? "点击更换图片" : "还没有预览图，点击添加图片";
  els.previewBox.appendChild(hint);
  els.previewMeta.classList.remove("hidden");
  els.previewTitle.textContent = prompt.zh || prompt.title;
  els.previewContent.textContent = prompt.content;
}

function renderCharChips() {
  els.charChip.innerHTML = "";
  els.charChip.classList.toggle("hidden", !state.appliedChars.length);
  state.appliedChars.forEach((item) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "char-chip";
    chip.textContent = `${item.name} ⨯`;
    chip.addEventListener("click", () => {
      state.appliedChars = state.appliedChars.filter((entry) => entry.tag !== item.tag);
      item.ids.forEach((id) => {
        state.posIds = state.posIds.filter((pid) => pid !== id);
      });
      saveSelection();
      render();
    });
    els.charChip.appendChild(chip);
  });
}

function renderJoin() {
  document.querySelectorAll("#modeSeg button").forEach((button) => {
    button.classList.toggle("active", button.dataset.mode === state.mode);
  });
  renderCharChips();
  const items = orderedSelected();
  els.selectedCount.textContent = `${items.length} 个标签`;
  els.selectedList.innerHTML = "";
  if (!items.length) {
    els.selectedList.innerHTML = `<div class="sel-empty">${
      state.mode === "pos" ? "还没有选择提示词<br>点击中间标签即可加入，Shift+点击 = 权重 1.2" : "负面提示词为空<br>切到「负面」后可以挑选"
    }</div>`;
  }
  items.forEach((prompt) => {
    const row = document.createElement("div");
    row.className = "sel-item";
    row.innerHTML = `<button data-act="up">↑</button><button data-act="down">↓</button><span class="sel-txt"></span><button data-act="dec">−</button><button data-act="inc">＋</button><button data-act="del">×</button>`;
    const label = row.querySelector(".sel-txt");
    label.textContent = prompt.content;
    if (state.showZh && (prompt.zh || prompt.title)) {
      const zh = document.createElement("span");
      zh.className = "zh";
      zh.textContent = prompt.zh || prompt.title;
      label.appendChild(zh);
    }
    if (prompt.weight && prompt.weight !== 1) {
      const w = document.createElement("span");
      w.className = "w";
      w.textContent = `×${prompt.weight}`;
      label.appendChild(w);
    }
    row.addEventListener("click", (event) => {
      const act = event.target.dataset.act;
      if (!act) {
        state.currentId = prompt.id;
        renderPreview();
        renderGrid();
        return;
      }
      if (act === "del") toggleSelected(prompt.id, false);
      if (act === "up") moveSelected(prompt.id, -1);
      if (act === "down") moveSelected(prompt.id, 1);
      if (act === "inc") changeWeight(prompt.id, 0.05);
      if (act === "dec") changeWeight(prompt.id, -0.05);
    });
    els.selectedList.appendChild(row);
  });
  els.joinedText.value = outputText();
}

function toggleSelected(id, force) {
  const prompt = state.prompts.find((item) => item.id === id);
  if (!prompt) return;
  const ids = activeIds();
  const exists = ids.includes(id);
  const next = typeof force === "boolean" ? force : !exists;
  if (next && !exists) {
    if (typeof force === "number") prompt.weight = force;
    setActiveIds([...ids, id]);
  }
  if (!next) setActiveIds(ids.filter((item) => item !== id));
  renderJoin();
  renderGrid();
  renderPreview();
}

function moveSelected(id, delta) {
  if (settings.autoOrder) return;
  const ids = [...activeIds()];
  const index = ids.indexOf(id);
  const next = index + delta;
  if (index < 0 || next < 0 || next >= ids.length) return;
  [ids[index], ids[next]] = [ids[next], ids[index]];
  setActiveIds(ids);
  renderJoin();
}

function changeWeight(id, delta) {
  const prompt = state.prompts.find((item) => item.id === id);
  if (!prompt) return;
  const next = Math.min(2, Math.max(0.1, Number(((prompt.weight || 1) + delta).toFixed(2))));
  prompt.weight = next;
  persist().catch((error) => window.alert(error.message));
}

function renderEditorCategories() {
  els.fieldCategory.innerHTML = "";
  for (const category of visibleCategories().filter((item) => item.id !== "all")) {
    const option = document.createElement("option");
    option.value = category.id;
    option.textContent = category.name;
    els.fieldCategory.appendChild(option);
  }
}

function renderEditorPreview() {
  els.editorPreview.innerHTML = "";
  if (state.pendingImagePreview) {
    const img = document.createElement("img");
    img.src = state.pendingImagePreview;
    img.alt = "预览图";
    els.editorPreview.appendChild(img);
  } else {
    els.editorPreview.textContent = "未选择预览图，点击此处选择";
  }
}

function openEditor(prompt) {
  const editing = Boolean(prompt?.id);
  state.editingId = prompt?.id || null;
  state.pendingImagePath = null;
  state.clearImage = false;
  state.pendingImagePreview = prompt?.imageUrl || "";
  els.editorTitle.textContent = editing ? "编辑提示词" : "添加提示词";
  els.fieldTitle.value = prompt?.title || "";
  els.fieldContent.value = prompt?.content || "";
  els.fieldZh.value = prompt?.zh || "";
  renderEditorCategories();
  els.fieldCategory.value =
    prompt?.categoryId || (state.categoryId !== "all" ? state.categoryId : visibleCategories().find((item) => item.id !== "all")?.id || "");
  renderEditorPreview();
  els.editorModal.classList.remove("hidden");
  els.fieldTitle.focus();
}

function closeModals() {
  document.querySelectorAll(".modal").forEach((modal) => modal.classList.add("hidden"));
}

function fileUrl(filePath) {
  const normalized = filePath.replace(/\\/g, "/");
  return normalized.startsWith("/") ? `file://${normalized}` : `file:///${normalized}`;
}

async function pickEditorImage() {
  const filePath = await window.promptApi.pickImage();
  if (!filePath) return;
  state.pendingImagePath = filePath;
  state.clearImage = false;
  state.pendingImagePreview = fileUrl(filePath);
  renderEditorPreview();
}

async function attachImageToPrompt(promptId) {
  const prompt = state.prompts.find((item) => item.id === promptId);
  if (!prompt) return;
  const filePath = await window.promptApi.pickImage();
  if (!filePath) return;
  const previousName = prompt.imageName;
  const attached = await window.promptApi.attachImage(promptId, filePath);
  if (previousName && previousName !== attached.imageName) {
    await window.promptApi.removeImage(previousName);
  }
  prompt.imageName = attached.imageName;
  prompt.imageUrl = attached.imageUrl;
  state.currentId = promptId;
  await persist();
}

async function saveEditor(event) {
  event.preventDefault();
  const title = els.fieldTitle.value.trim();
  const content = els.fieldContent.value.trim();
  if (!title || !content) return;
  const id = state.editingId || (await window.promptApi.newId());
  const existing = state.prompts.find((item) => item.id === id);
  let imageName = existing?.imageName || "";
  let imageUrl = existing?.imageUrl || "";
  if (state.clearImage && imageName) {
    await window.promptApi.removeImage(imageName);
    imageName = "";
    imageUrl = "";
  }
  if (state.pendingImagePath) {
    const attached = await window.promptApi.attachImage(id, state.pendingImagePath);
    imageName = attached.imageName;
    imageUrl = attached.imageUrl;
  }
  const next = {
    id,
    title,
    zh: els.fieldZh.value.trim() || title,
    content,
    categoryId: els.fieldCategory.value,
    tags: existing?.tags || [],
    imageName,
    imageUrl,
    weight: existing?.weight || 1,
    createdAt: existing?.createdAt || Date.now(),
    updatedAt: Date.now(),
  };
  if (existing) state.prompts = state.prompts.map((item) => (item.id === id ? next : item));
  else state.prompts.unshift(next);
  state.currentId = id;
  await persist();
  closeModals();
}

async function deleteCurrent() {
  const prompt = currentPrompt();
  if (!prompt) return;
  if (!window.confirm(`确定删除「${prompt.zh || prompt.title}」吗？`)) return;
  if (prompt.imageName) await window.promptApi.removeImage(prompt.imageName);
  state.prompts = state.prompts.filter((item) => item.id !== prompt.id);
  state.posIds = state.posIds.filter((id) => id !== prompt.id);
  state.negIds = state.negIds.filter((id) => id !== prompt.id);
  state.currentId = null;
  saveSelection();
  await persist();
}

function openCategoryModal() {
  els.fieldCategoryName.value = "";
  els.categoryError.classList.add("hidden");
  els.categoryModal.classList.remove("hidden");
  els.fieldCategoryName.focus();
}

async function saveCategory(event) {
  event.preventDefault();
  const name = els.fieldCategoryName.value.trim();
  if (!name) {
    els.categoryError.textContent = "请输入分类名称";
    els.categoryError.classList.remove("hidden");
    return;
  }
  if (state.categories.some((item) => item.name === name)) {
    els.categoryError.textContent = "这个分类已经存在";
    els.categoryError.classList.remove("hidden");
    return;
  }
  const id = await window.promptApi.newId();
  state.categories.push({ id, name, icon: "★" });
  state.categoryId = id;
  await persist();
  closeModals();
}

function applyTheme(theme) {
  const next = theme === "light" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("pg_theme", next);
  els.setTheme.value = next;
}

function findPromptByText(text) {
  const bare = String(text || "")
    .replace(/^\(+|\)+$/g, "")
    .replace(/[{}\[\]]/g, "")
    .replace(/:[\d.]+$/, "")
    .replace(/\\([()[\]])/g, "$1")
    .trim()
    .toLowerCase();
  return state.prompts.find((item) => item.content.trim().toLowerCase() === bare || item.content.trim().toLowerCase() === String(text).trim().toLowerCase());
}

function parsePromptText(text) {
  const pieces = String(text || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  let matched = 0;
  for (const piece of pieces) {
    const prompt = findPromptByText(piece);
    if (!prompt) continue;
    state.currentId = prompt.id;
    if (prompt.categoryId === "negative") state.mode = "neg";
    else state.mode = "pos";
    const ids = activeIds();
    if (!ids.includes(prompt.id)) setActiveIds([...ids, prompt.id]);
    matched += 1;
  }
  render();
  toast(matched ? `已勾选 ${matched} 条提示词` : "没有识别到词库中的提示词");
}

async function addCustomPrompt(content, zh, categoryId = "extra") {
  const id = await window.promptApi.newId();
  const next = {
    id,
    title: zh || content,
    zh: zh || "",
    content,
    categoryId: state.categories.some((item) => item.id === categoryId) ? categoryId : state.categories.find((item) => item.id !== "all")?.id,
    tags: [],
    imageName: "",
    imageUrl: "",
    weight: 1,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  state.prompts.unshift(next);
  return next;
}

function render() {
  renderCategories();
  renderGrid();
  renderPreview();
  renderJoin();
}

function syncOutputControls() {
  settings.syntax = els.syntax.value;
  settings.escape = els.chkEscape.checked;
  settings.autoOrder = els.chkOrder.checked;
  els.chkEscape.disabled = settings.syntax !== "sd";
  els.setSyntax.value = settings.syntax;
  saveSettings();
  renderJoin();
}

async function exportLibrary() {
  const ok = await window.promptApi.exportData(persistable());
  if (ok) toast("已导出提示词库");
}

async function importLibrary() {
  const data = await window.promptApi.importData();
  if (data) {
    applyData(data);
    toast("已导入提示词库");
  }
}

function bind() {
  els.searchInput.addEventListener("input", () => {
    state.query = els.searchInput.value;
    renderGrid();
  });
  els.chkZh.addEventListener("change", () => {
    state.showZh = els.chkZh.checked;
    render();
  });
  document.getElementById("addPromptBtn").addEventListener("click", () => openEditor(null));
  document.getElementById("createCategoryBtn").addEventListener("click", openCategoryModal);
  document.getElementById("editCurrentBtn").addEventListener("click", () => {
    const prompt = currentPrompt();
    if (prompt) openEditor(prompt);
  });
  document.getElementById("deleteCurrentBtn").addEventListener("click", () => {
    deleteCurrent().catch((error) => window.alert(error.message));
  });
  document.getElementById("clearSelectedBtn").addEventListener("click", () => {
    setActiveIds([]);
    if (state.mode === "pos") state.appliedChars = [];
    saveSelection();
    render();
  });
  document.getElementById("copyJoinedBtn").addEventListener("click", async () => {
    const text = els.joinedText.value;
    if (!text) {
      toast("还没有内容可以复制");
      return;
    }
    await window.promptApi.copyText(text);
    toast("已复制到剪贴板");
  });
  document.querySelectorAll("#modeSeg button").forEach((button) => {
    button.addEventListener("click", () => {
      state.mode = button.dataset.mode;
      saveSelection();
      render();
    });
  });
  els.previewBox.addEventListener("click", () => {
    const prompt = currentPrompt();
    if (!prompt) return;
    attachImageToPrompt(prompt.id).catch((error) => window.alert(error.message));
  });
  els.editorPreview.addEventListener("click", () => pickEditorImage().catch((error) => window.alert(error.message)));
  document.getElementById("pickImageBtn").addEventListener("click", () => pickEditorImage().catch((error) => window.alert(error.message)));
  document.getElementById("clearImageBtn").addEventListener("click", () => {
    state.pendingImagePath = null;
    state.pendingImagePreview = "";
    state.clearImage = true;
    renderEditorPreview();
  });
  document.getElementById("cancelEditorBtn").addEventListener("click", closeModals);
  document.getElementById("cancelEditorBtn2").addEventListener("click", closeModals);
  document.getElementById("cancelCategoryBtn").addEventListener("click", closeModals);
  document.getElementById("cancelCategoryBtn2").addEventListener("click", closeModals);
  document.getElementById("cancelParseBtn").addEventListener("click", closeModals);
  document.getElementById("cancelParseBtn2").addEventListener("click", closeModals);
  document.getElementById("closeSettingsBtn").addEventListener("click", closeModals);
  document.getElementById("parseBtn").addEventListener("click", () => {
    els.parseInput.value = "";
    els.parseModal.classList.remove("hidden");
  });
  document.getElementById("settingsBtn").addEventListener("click", () => els.settingsModal.classList.remove("hidden"));
  document.getElementById("exportBtn").addEventListener("click", () => exportLibrary().catch((error) => window.alert(error.message)));
  document.getElementById("exportBtn2").addEventListener("click", () => exportLibrary().catch((error) => window.alert(error.message)));
  document.getElementById("importBtn").addEventListener("click", () => importLibrary().catch((error) => window.alert(error.message)));
  document.getElementById("importBtn2").addEventListener("click", () => importLibrary().catch((error) => window.alert(error.message)));
  document.getElementById("resetBtn").addEventListener("click", async () => {
    if (!window.confirm("清空所有已选、自定义标签与设置？此操作不可撤销。")) return;
    state.posIds = [];
    state.negIds = [];
    state.appliedChars = [];
    state.prompts = state.prompts.filter((item) => item.library);
    localStorage.removeItem("pg_sel");
    localStorage.removeItem("pg_settings");
    saveSelection();
    await persist();
    toast("已清空已选与自定义内容");
  });
  els.setTheme.addEventListener("change", () => applyTheme(els.setTheme.value));
  els.setNsfw.addEventListener("change", () => {
    settings.showNsfw = els.setNsfw.checked;
    if (!settings.showNsfw && String(state.categoryId).startsWith("nsfw")) state.categoryId = "all";
    saveSettings();
    applyData({ categories: state.categories, prompts: state.prompts });
  });
  els.setSyntax.addEventListener("change", () => {
    els.syntax.value = els.setSyntax.value;
    syncOutputControls();
  });
  els.setRandom.addEventListener("change", () => {
    settings.randomN = Math.min(20, Math.max(2, Number(els.setRandom.value) || 8));
    els.setRandom.value = String(settings.randomN);
    saveSettings();
  });
  els.setAutosave.addEventListener("change", () => {
    settings.autosave = els.setAutosave.checked;
    saveSettings();
    saveSelection();
  });
  els.setAutoTr.addEventListener("change", () => {
    settings.autoTr = els.setAutoTr.checked;
    saveSettings();
  });
  els.syntax.addEventListener("change", syncOutputControls);
  els.chkEscape.addEventListener("change", syncOutputControls);
  els.chkOrder.addEventListener("change", syncOutputControls);
  els.editorForm.addEventListener("submit", (event) => saveEditor(event).catch((error) => window.alert(error.message)));
  els.categoryForm.addEventListener("submit", (event) => saveCategory(event).catch((error) => window.alert(error.message)));
  document.getElementById("parseForm").addEventListener("submit", (event) => {
    event.preventDefault();
    parsePromptText(els.parseInput.value);
    closeModals();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "/" && document.activeElement !== els.searchInput) {
      event.preventDefault();
      els.searchInput.focus();
    }
    if (event.key === "Escape") closeModals();
  });
}

async function boot() {
  applyTheme(localStorage.getItem("pg_theme") || "dark");
  loadSettings();
  loadSelection();
  bind();
  const data = await window.promptApi.load();
  applyData(data);
}

window.forgeApp = {
  state,
  settings,
  persist,
  persistable,
  applyData,
  render,
  toast,
  closeModals,
  findPromptByText,
  parsePromptText,
  addCustomPrompt,
  selectedPrompts,
  orderedSelected,
  outputText,
  setActiveIds,
  saveSelection,
  visibleCategories,
  visibleLibraryPrompts,
  isNsfwCategory,
};

boot().catch((error) => {
  document.body.innerHTML = `<pre style="padding:24px;color:#fff">启动失败：${error.message}</pre>`;
});
