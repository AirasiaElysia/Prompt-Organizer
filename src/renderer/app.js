const state = {
  categories: [],
  prompts: [],
  categoryId: "all",
  query: "",
  currentId: null,
  selectedIds: [],
  editingId: null,
  pendingImagePath: null,
  pendingImagePreview: "",
  clearImage: false,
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
  previewTags: document.getElementById("previewTags"),
  selectedList: document.getElementById("selectedList"),
  selectedCount: document.getElementById("selectedCount"),
  joinedText: document.getElementById("joinedText"),
  copyStatus: document.getElementById("copyStatus"),
  editorModal: document.getElementById("editorModal"),
  editorForm: document.getElementById("editorForm"),
  editorTitle: document.getElementById("editorTitle"),
  fieldTitle: document.getElementById("fieldTitle"),
  fieldContent: document.getElementById("fieldContent"),
  fieldCategory: document.getElementById("fieldCategory"),
  fieldTags: document.getElementById("fieldTags"),
  editorPreview: document.getElementById("editorPreview"),
  categoryModal: document.getElementById("categoryModal"),
  categoryForm: document.getElementById("categoryForm"),
  fieldCategoryName: document.getElementById("fieldCategoryName"),
  categoryError: document.getElementById("categoryError"),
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

function applyData(data) {
  state.categories = data.categories || [];
  state.prompts = data.prompts || [];
  if (state.currentId && !state.prompts.some((item) => item.id === state.currentId)) {
    state.currentId = null;
  }
  state.selectedIds = state.selectedIds.filter((id) => state.prompts.some((item) => item.id === id));
  render();
}

function visiblePrompts() {
  const query = state.query.trim().toLowerCase();
  return state.prompts.filter((prompt) => {
    const inCategory = state.categoryId === "all" || prompt.categoryId === state.categoryId;
    if (!inCategory) return false;
    if (!query) return true;
    const haystack = [prompt.title, prompt.content, ...(prompt.tags || []), categoryName(prompt.categoryId)]
      .join(" ")
      .toLowerCase();
    return haystack.includes(query);
  });
}

function categoryName(id) {
  return state.categories.find((item) => item.id === id)?.name || "未分类";
}

function currentPrompt() {
  return state.prompts.find((item) => item.id === state.currentId) || null;
}

function selectedPrompts() {
  return state.selectedIds
    .map((id) => state.prompts.find((item) => item.id === id))
    .filter(Boolean);
}

function setCurrent(id) {
  state.currentId = id;
  renderPreview();
  renderGrid();
}

function toggleSelected(id, force) {
  const exists = state.selectedIds.includes(id);
  const next = typeof force === "boolean" ? force : !exists;
  if (next && !exists) state.selectedIds.push(id);
  if (!next) state.selectedIds = state.selectedIds.filter((item) => item !== id);
  renderJoin();
  renderGrid();
}

function renderCategories() {
  els.categoryList.innerHTML = "";
  for (const category of state.categories) {
    const count =
      category.id === "all"
        ? state.prompts.length
        : state.prompts.filter((item) => item.categoryId === category.id).length;
    const button = document.createElement("button");
    button.type = "button";
    button.className = category.id === state.categoryId ? "active" : "";
    const name = document.createElement("span");
    name.textContent = category.name;
    const total = document.createElement("span");
    total.textContent = String(count);
    button.append(name, total);
    button.addEventListener("click", () => {
      state.categoryId = category.id;
      render();
    });
    els.categoryList.appendChild(button);
  }
}

function renderGrid() {
  const items = visiblePrompts();
  const currentCategory = state.categories.find((item) => item.id === state.categoryId);
  els.centerTitle.textContent = currentCategory?.name || "全部提示词";
  els.resultCount.textContent = `${items.length} 条`;
  els.promptGrid.innerHTML = "";
  els.emptyState.classList.toggle("hidden", items.length > 0);

  for (const prompt of items) {
    const card = document.createElement("article");
    card.className = "card";
    if (prompt.id === state.currentId) card.classList.add("current");
    if (state.selectedIds.includes(prompt.id)) card.classList.add("selected");
    card.dataset.id = prompt.id;

    const thumb = document.createElement("div");
    thumb.className = "card-thumb";
    thumb.title = prompt.imageUrl ? "点击更换预览图" : "点击添加预览图";
    if (prompt.imageUrl) {
      const img = document.createElement("img");
      img.src = prompt.imageUrl;
      img.alt = prompt.title;
      thumb.appendChild(img);
    }
    const hint = document.createElement("span");
    hint.className = "card-thumb-hint";
    hint.textContent = prompt.imageUrl ? "点击更换图片" : "点击添加图片";
    thumb.appendChild(hint);
    thumb.addEventListener("click", (event) => {
      event.stopPropagation();
      attachImageToPrompt(prompt.id).catch((error) => window.alert(error.message));
    });

    const body = document.createElement("div");
    body.className = "card-body";
    body.innerHTML = `
      <h3></h3>
      <p></p>
      <div class="card-tags"></div>
      <div class="card-foot">
        <span class="tag"></span>
        <label class="check"><input type="checkbox" />加入拼接</label>
      </div>
    `;
    body.querySelector("h3").textContent = prompt.title;
    body.querySelector("p").textContent = prompt.content;
    body.querySelector(".card-tags").textContent = (prompt.tags || []).join(" · ");
    body.querySelector(".tag").textContent = categoryName(prompt.categoryId);
    const checkbox = body.querySelector("input");
    checkbox.checked = state.selectedIds.includes(prompt.id);
    checkbox.addEventListener("click", (event) => event.stopPropagation());
    checkbox.addEventListener("change", () => {
      setCurrent(prompt.id);
      toggleSelected(prompt.id, checkbox.checked);
    });

    card.append(thumb, body);
    card.addEventListener("click", () => setCurrent(prompt.id));
    els.promptGrid.appendChild(card);
  }
}

function renderPreview() {
  const prompt = currentPrompt();
  els.previewBox.innerHTML = "";
  if (!prompt) {
    els.previewBox.innerHTML = `<p class="muted">点击中间的提示词查看预览图</p>`;
    els.previewBox.classList.remove("clickable");
    els.previewMeta.classList.add("hidden");
    return;
  }

  els.previewBox.classList.add("clickable");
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
  els.previewTitle.textContent = prompt.title;
  els.previewContent.textContent = prompt.content;
  els.previewTags.textContent = (prompt.tags || []).length ? `标签：${prompt.tags.join(" · ")}` : "";
}

function renderJoin() {
  const items = selectedPrompts();
  els.selectedCount.textContent = `${items.length} 条`;
  els.selectedList.innerHTML = "";
  for (const prompt of items) {
    const li = document.createElement("li");
    const name = document.createElement("span");
    name.textContent = prompt.title;
    const actions = document.createElement("span");
    const up = document.createElement("button");
    up.type = "button";
    up.textContent = "上移";
    up.addEventListener("click", () => moveSelected(prompt.id, -1));
    const down = document.createElement("button");
    down.type = "button";
    down.textContent = "下移";
    down.addEventListener("click", () => moveSelected(prompt.id, 1));
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "移除";
    remove.addEventListener("click", () => toggleSelected(prompt.id, false));
    actions.append(up, down, remove);
    li.append(name, actions);
    els.selectedList.appendChild(li);
  }
  els.joinedText.value = window.joinComfyPrompts(items.map((item) => item.content));
}

function moveSelected(id, delta) {
  const index = state.selectedIds.indexOf(id);
  const next = index + delta;
  if (index < 0 || next < 0 || next >= state.selectedIds.length) return;
  const copy = [...state.selectedIds];
  [copy[index], copy[next]] = [copy[next], copy[index]];
  state.selectedIds = copy;
  renderJoin();
}

function renderEditorCategories() {
  els.fieldCategory.innerHTML = "";
  for (const category of state.categories.filter((item) => item.id !== "all")) {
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
  if (!editing && state.categoryId !== "all") {
    prompt = { ...(prompt || {}), categoryId: state.categoryId };
  }
  els.fieldTitle.value = prompt?.title || "";
  els.fieldContent.value = prompt?.content || "";
  els.fieldCategory.value = prompt?.categoryId || "quality";
  els.fieldTags.value = (prompt?.tags || []).join(", ");
  renderEditorCategories();
  if (prompt?.categoryId) els.fieldCategory.value = prompt.categoryId;
  renderEditorPreview();
  els.editorModal.classList.remove("hidden");
  els.fieldTitle.focus();
}

function closeEditor() {
  els.editorModal.classList.add("hidden");
}

function parseTags(value) {
  return value
    .split(/[,，]/)
    .map((item) => item.trim())
    .filter(Boolean);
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
    content,
    categoryId: els.fieldCategory.value,
    tags: parseTags(els.fieldTags.value),
    imageName,
    imageUrl,
    createdAt: existing?.createdAt || Date.now(),
    updatedAt: Date.now(),
  };

  if (existing) {
    state.prompts = state.prompts.map((item) => (item.id === id ? next : item));
  } else {
    state.prompts.unshift(next);
  }
  state.currentId = id;
  await persist();
  closeEditor();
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

function openCategoryModal() {
  els.fieldCategoryName.value = "";
  els.categoryError.classList.add("hidden");
  els.categoryError.textContent = "";
  els.categoryModal.classList.remove("hidden");
  els.fieldCategoryName.focus();
}

function closeCategoryModal() {
  els.categoryModal.classList.add("hidden");
}

async function saveCategory(event) {
  event.preventDefault();
  const name = els.fieldCategoryName.value.trim();
  if (!name) {
    els.categoryError.textContent = "请输入分类名称";
    els.categoryError.classList.remove("hidden");
    return;
  }
  const exists = state.categories.some((item) => item.name === name);
  if (exists) {
    els.categoryError.textContent = "这个分类已经存在";
    els.categoryError.classList.remove("hidden");
    return;
  }
  const id = await window.promptApi.newId();
  state.categories.push({ id, name });
  state.categoryId = id;
  await persist();
  closeCategoryModal();
}

async function deleteCurrent() {
  const prompt = currentPrompt();
  if (!prompt) return;
  const ok = window.confirm(`确定删除「${prompt.title}」吗？`);
  if (!ok) return;
  if (prompt.imageName) await window.promptApi.removeImage(prompt.imageName);
  state.prompts = state.prompts.filter((item) => item.id !== prompt.id);
  state.selectedIds = state.selectedIds.filter((id) => id !== prompt.id);
  state.currentId = null;
  await persist();
}

function render() {
  renderCategories();
  renderGrid();
  renderPreview();
  renderJoin();
}

function bind() {
  els.searchInput.addEventListener("input", () => {
    state.query = els.searchInput.value;
    renderGrid();
  });
  document.getElementById("newPromptBtn").addEventListener("click", () => openEditor(null));
  document.getElementById("addPromptBtn").addEventListener("click", () => openEditor(null));
  document.getElementById("createCategoryBtn").addEventListener("click", openCategoryModal);
  document.getElementById("cancelCategoryBtn").addEventListener("click", closeCategoryModal);
  els.categoryForm.addEventListener("submit", (event) => {
    saveCategory(event).catch((error) => window.alert(error.message));
  });
  els.categoryModal.addEventListener("click", (event) => {
    if (event.target === els.categoryModal) closeCategoryModal();
  });
  els.previewBox.addEventListener("click", () => {
    const prompt = currentPrompt();
    if (!prompt) return;
    attachImageToPrompt(prompt.id).catch((error) => window.alert(error.message));
  });
  els.editorPreview.addEventListener("click", () => {
    pickEditorImage().catch((error) => window.alert(error.message));
  });
  document.getElementById("editCurrentBtn").addEventListener("click", () => {
    const prompt = currentPrompt();
    if (prompt) openEditor(prompt);
  });
  document.getElementById("deleteCurrentBtn").addEventListener("click", () => {
    deleteCurrent().catch((error) => window.alert(error.message));
  });
  document.getElementById("clearSelectedBtn").addEventListener("click", () => {
    state.selectedIds = [];
    renderJoin();
    renderGrid();
  });
  document.getElementById("copyJoinedBtn").addEventListener("click", async () => {
    const text = els.joinedText.value;
    if (!text) {
      els.copyStatus.textContent = "还没有可复制的拼接结果";
      els.copyStatus.classList.remove("ok");
      return;
    }
    await window.promptApi.copyText(text);
    els.copyStatus.textContent = "已复制到剪贴板";
    els.copyStatus.classList.add("ok");
  });
  document.getElementById("cancelEditorBtn").addEventListener("click", closeEditor);
  document.getElementById("pickImageBtn").addEventListener("click", () => {
    pickEditorImage().catch((error) => window.alert(error.message));
  });
  document.getElementById("clearImageBtn").addEventListener("click", () => {
    state.pendingImagePath = null;
    state.pendingImagePreview = "";
    state.clearImage = true;
    renderEditorPreview();
  });
  els.editorForm.addEventListener("submit", (event) => {
    saveEditor(event).catch((error) => window.alert(error.message));
  });
  els.editorModal.addEventListener("click", (event) => {
    if (event.target === els.editorModal) closeEditor();
  });
}

async function boot() {
  bind();
  const data = await window.promptApi.load();
  applyData(data);
}

boot().catch((error) => {
  document.body.innerHTML = `<pre style="padding:24px;color:#fff">启动失败：${error.message}</pre>`;
});
