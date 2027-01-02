const DEFAULTS = {
  dark: false,
  images: true,
  step: false,
  emphasis: true,
  nsfw: true,
};

const state = {
  catalog: null,
  dataRoot: "",
  lib: "tags",
  categoryId: "",
  query: "",
  settings: loadSettings(),
  positive: loadCart("positive"),
  negative: loadCart("negative"),
  favorites: loadCart("favorites"),
  recent: loadCart("recent"),
};

function loadCart(key) {
  try {
    return JSON.parse(localStorage.getItem(`po-${key}`) || "[]");
  } catch {
    return [];
  }
}

function saveCart() {
  localStorage.setItem("po-positive", JSON.stringify(state.positive));
  localStorage.setItem("po-negative", JSON.stringify(state.negative));
  localStorage.setItem("po-favorites", JSON.stringify(state.favorites));
  localStorage.setItem("po-recent", JSON.stringify(state.recent));
}

function tagByKey(key) {
  return state.catalog.tags.find((tag) => tag.key === key);
}

function displayName(key) {
  return tagByKey(key)?.name || key;
}

function loadSettings() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem("po-settings") || "{}") };
  } catch {
    return { ...DEFAULTS };
  }
}

function saveSettings() {
  localStorage.setItem("po-settings", JSON.stringify(state.settings));
}

function toast(message) {
  const el = document.getElementById("toast");
  el.hidden = false;
  el.textContent = message;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => {
    el.hidden = true;
  }, 1400);
}

async function copyText(text) {
  if (window.desktop?.copyText) {
    await window.desktop.copyText(text);
  } else {
    await navigator.clipboard.writeText(text);
  }
  toast("已复制");
}

function imageUrl(rel) {
  if (!rel) return "";
  if (window.desktop?.fileUrl && state.dataRoot) {
    return window.desktop.fileUrl(state.dataRoot, rel);
  }
  return `../data/${rel}`;
}

function visibleTags() {
  const nsfw = state.settings.nsfw;
  return state.catalog.tags.filter((tag) => nsfw || !tag.restricted);
}

function groupedCategories() {
  const groups = new Map();
  for (const cat of state.catalog.categories) {
    if (!state.settings.nsfw && cat.restricted) continue;
    const group = cat.path[0] || "精选";
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(cat);
  }
  return groups;
}

function applyChrome() {
  document.documentElement.classList.toggle("dark", state.settings.dark);
  window.desktop?.setTheme?.(state.settings.dark);
  const map = {
    dark: state.settings.dark,
    images: state.settings.images,
    step: state.settings.step,
    emphasis: state.settings.emphasis,
    nsfw: state.settings.nsfw,
  };
  document.querySelectorAll(".pill").forEach((btn) => {
    const key = btn.dataset.switch;
    const on = map[key];
    btn.classList.toggle("on", on);
    btn.classList.toggle("blue", key !== "nsfw");
    btn.classList.toggle("red", key === "nsfw");
    const icon = btn.querySelector(".pill-icon");
    if (key === "dark") icon.textContent = on ? "☾" : "💡";
    if (key === "images") icon.textContent = on ? "◎" : "◌";
    if (key === "step") icon.innerHTML = on ? "+" : "a<sup>x</sup>";
    if (key === "emphasis") icon.textContent = on ? "()" : "{}";
    if (key === "nsfw") icon.textContent = "🛡";
  });
}

function weightLabel(item) {
  if (item.weight === 1) return "×1.00";
  return `×${item.weight.toFixed(2)}`;
}

function bump(item, dir) {
  if (state.settings.step) {
    const delta = state.settings.emphasis ? 0.1 : 0.05;
    item.weight = Math.max(0.05, +(item.weight + dir * delta).toFixed(4));
  } else {
    const factor = state.settings.emphasis ? 1.1 : 1.05;
    item.weight = dir > 0 ? item.weight * factor : item.weight / factor;
    item.weight = +item.weight.toFixed(4);
  }
}

function serializeTag(item) {
  const name = item.key;
  if (item.weight === 1) return name;
  if (state.settings.emphasis) {
    return `(${name}:${item.weight.toFixed(2)})`;
  }
  const step = state.settings.emphasis ? 1.1 : 1.05;
  const n = Math.round(Math.log(item.weight) / Math.log(step));
  if (n === 0) return name;
  const open = n > 0 ? "{" : "[";
  const close = n > 0 ? "}" : "]";
  return `${open.repeat(Math.abs(n))}${name}${close.repeat(Math.abs(n))}`;
}

function promptText(list) {
  return list.map(serializeTag).join(", ");
}

function findIn(list, key) {
  return list.find((item) => item.key === key);
}

function toggleTag(key, side) {
  const target = side === "pos" ? state.positive : state.negative;
  const other = side === "pos" ? state.negative : state.positive;
  const existing = findIn(target, key);
  if (existing) {
    target.splice(target.indexOf(existing), 1);
  } else {
    const otherHit = findIn(other, key);
    if (otherHit) other.splice(other.indexOf(otherHit), 1);
    target.push({ key, weight: 1 });
  }
  rememberRecent(key);
  saveCart();
  render();
}

function rememberRecent(key) {
  state.recent = [key, ...state.recent.filter((item) => item !== key)].slice(0, 12);
  saveCart();
}

function renderCategories() {
  const root = document.getElementById("categories");
  root.innerHTML = "";
  if (state.lib === "presets") {
    state.catalog.presets.forEach((group, index) => {
      const btn = document.createElement("button");
      btn.className = "cat-item" + (state.categoryId === `preset:${index}` ? " active" : "");
      btn.innerHTML = `<span>${group.name}</span><span class="meta">${group.items.length}</span>`;
      btn.onclick = () => {
        state.categoryId = `preset:${index}`;
        render();
      };
      root.appendChild(btn);
    });
    return;
  }
  if (state.lib === "models") {
    ["embeddings", "hypernetworks"].forEach((kind) => {
      const btn = document.createElement("button");
      btn.className = "cat-item" + (state.categoryId === kind ? " active" : "");
      const count = state.catalog[kind].filter((m) => state.settings.nsfw || !m.restricted).length;
      btn.innerHTML = `<span>${kind === "embeddings" ? "嵌入模型" : "超网络"}</span><span class="meta">${count}</span>`;
      btn.onclick = () => {
        state.categoryId = kind;
        render();
      };
      root.appendChild(btn);
    });
    return;
  }

  const nsfwJump = document.createElement("button");
  nsfwJump.className =
    "cat-item nsfw-jump" +
    (state.catalog.categories.find((c) => c.id === state.categoryId)?.restricted
      ? " active"
      : "");
  nsfwJump.innerHTML = `<span>限制级快捷入口</span><span class="meta">NSFW</span>`;
  nsfwJump.onclick = () => {
    const cat = state.catalog.categories.find((c) => c.restricted);
    if (!state.settings.nsfw) {
      state.settings.nsfw = true;
      saveSettings();
    }
    if (cat) state.categoryId = cat.id;
    state.query = "";
    document.getElementById("search").value = "";
    state.lib = "tags";
    render();
  };
  root.appendChild(nsfwJump);

  for (const [group, cats] of groupedCategories()) {
    const wrap = document.createElement("div");
    wrap.className = "cat-group";
    wrap.innerHTML = `<h3>${group}</h3>`;
    cats.forEach((cat) => {
      const btn = document.createElement("button");
      btn.className =
        "cat-item" + (!state.query && state.categoryId === cat.id ? " active" : "");
      btn.innerHTML = `<span>${cat.name}</span><span class="meta">${cat.count}</span>`;
      btn.onclick = () => {
        state.categoryId = cat.id;
        state.query = "";
        document.getElementById("search").value = "";
        render();
      };
      wrap.appendChild(btn);
    });
    root.appendChild(wrap);
  }

  if (state.favorites.length) {
    const favWrap = document.createElement("div");
    favWrap.className = "cat-group";
    favWrap.innerHTML = `<h3>收藏</h3>`;
    state.favorites.slice(0, 8).forEach((key) => {
      const btn = document.createElement("button");
      btn.className = "cat-item";
      btn.innerHTML = `<span>${displayName(key)}</span><span class="meta">收藏</span>`;
      btn.onclick = () => toggleTag(key, "pos");
      favWrap.appendChild(btn);
    });
    root.appendChild(favWrap);
  }

  if (state.recent.length) {
    const recentWrap = document.createElement("div");
    recentWrap.className = "cat-group";
    recentWrap.innerHTML = `<h3>最近使用</h3>`;
    state.recent.slice(0, 6).forEach((key) => {
      const btn = document.createElement("button");
      btn.className = "cat-item";
      btn.innerHTML = `<span>${displayName(key)}</span><span class="meta">再用</span>`;
      btn.onclick = () => toggleTag(key, "pos");
      recentWrap.appendChild(btn);
    });
    root.appendChild(recentWrap);
  }
}

function tagCard(tag) {
  const card = document.createElement("article");
  card.className = "card";
  const showImage = state.settings.images && tag.image;
  if (!state.settings.images) card.classList.add("no-image");
  const media = showImage
    ? `<img src="${imageUrl(tag.image)}" alt="${tag.name}" loading="lazy" />`
    : state.settings.images
      ? `<div class="ph">暂无配图</div>`
      : "";
  card.innerHTML = `
    ${media}
    <div class="card-body">
      <h3>${tag.name}</h3>
      <div class="en">${tag.key}</div>
      ${state.query.trim() ? `<div class="en">${tag.categoryName}</div>` : ""}
      ${tag.restricted ? `<span class="badge">NSFW</span>` : ""}
      <div class="card-actions">
        <button class="mini pos${findIn(state.positive, tag.key) ? " active" : ""}">想要</button>
        <button class="mini neg${findIn(state.negative, tag.key) ? " active" : ""}">不要</button>
        <button class="mini copy">复制</button>
        <button class="mini fav${state.favorites.includes(tag.key) ? " active" : ""}">收藏</button>
      </div>
    </div>
  `;
  card.querySelector(".pos").onclick = () => toggleTag(tag.key, "pos");
  card.querySelector(".neg").onclick = () => toggleTag(tag.key, "neg");
  card.querySelector(".copy").onclick = () => copyText(tag.key);
  card.querySelector(".fav").onclick = () => {
    if (state.favorites.includes(tag.key)) {
      state.favorites = state.favorites.filter((key) => key !== tag.key);
    } else {
      state.favorites.unshift(tag.key);
    }
    saveCart();
    render();
  };
  const img = card.querySelector("img");
  if (img) {
    img.onclick = () => openLightbox(img.src, tag.name);
  }
  return card;
}

function openLightbox(src, alt) {
  const box = document.createElement("div");
  box.className = "lightbox";
  box.innerHTML = `<img src="${src}" alt="${alt}" />`;
  box.onclick = () => box.remove();
  document.body.appendChild(box);
}

function renderMain() {
  const grid = document.getElementById("grid");
  const title = document.getElementById("section-title");
  const kicker = document.getElementById("section-kicker");
  const count = document.getElementById("section-count");
  grid.innerHTML = "";

  const q = state.query.trim().toLowerCase();
  if (state.lib === "tags") {
    let tags = visibleTags();
    if (q) {
      tags = tags.filter((tag) =>
        [tag.key, tag.name, ...(tag.aliases || [])].join(" ").toLowerCase().includes(q)
      );
      tags = [...tags].sort((a, b) => Number(a.restricted) - Number(b.restricted));
      title.textContent = "搜索结果";
      kicker.textContent = `匹配 “${state.query.trim()}”`;
    } else {
      tags = tags.filter((tag) => tag.categoryId === state.categoryId);
      const cat = state.catalog.categories.find((c) => c.id === state.categoryId);
      title.textContent = cat ? cat.name : "标签";
      kicker.textContent = cat ? cat.path.join(" / ") || "分类" : "分类";
    }
    count.textContent = `${tags.length} 个标签`;
    if (!tags.length) {
      grid.innerHTML = `<div class="empty">没有找到标签</div>`;
      return;
    }
    tags.forEach((tag) => grid.appendChild(tagCard(tag)));
    return;
  }

  if (state.lib === "presets") {
    const index = Number(String(state.categoryId).split(":")[1] || 0);
    const group = state.catalog.presets[index];
    title.textContent = group?.name || "预设";
    kicker.textContent = "预设提示词";
    count.textContent = `${group?.items.length || 0} 组`;
    (group?.items || []).forEach((item) => {
      const card = document.createElement("article");
      card.className = "card preset-card";
      const preview = state.settings.images && item.previews[0];
      if (!preview) card.classList.add("no-image");
      card.innerHTML = `
        ${preview ? `<img src="${imageUrl(preview)}" alt="${item.name}" />` : ""}
        <div class="card-body">
          <h3>${item.name}</h3>
          <p class="desc">${item.description || item.tags.join(", ")}</p>
          <div class="card-actions">
            <button class="mini pos">加入正向</button>
            <button class="mini copy">复制</button>
          </div>
        </div>
      `;
      card.querySelector(".pos").onclick = () => {
        item.tags.forEach((raw) => {
          const [key, w] = String(raw).split(":");
          if (!findIn(state.positive, key)) {
            state.positive.push({ key, weight: w ? Number(w) : 1 });
          }
        });
        renderCart();
        toast("已加入预设");
      };
      card.querySelector(".copy").onclick = () => copyText(item.tags.join(", "));
      grid.appendChild(card);
    });
    return;
  }

  const kind = state.categoryId === "hypernetworks" ? "hypernetworks" : "embeddings";
  const models = state.catalog[kind].filter((m) => state.settings.nsfw || !m.restricted);
  title.textContent = kind === "embeddings" ? "嵌入模型" : "超网络";
  kicker.textContent = "模型";
  count.textContent = `${models.length} 个`;
  models.forEach((model) => {
    const card = document.createElement("article");
    card.className = "card model-card";
    const preview = state.settings.images && model.image;
    if (!state.settings.images) card.classList.add("no-image");
    const media = preview
      ? `<img src="${imageUrl(model.image)}" alt="${model.name}" />`
      : state.settings.images
        ? `<div class="ph">暂无配图</div>`
        : "";
    card.innerHTML = `
      ${media}
      <div class="card-body">
        <h3>${model.name}</h3>
        <div class="en">${model.prompt}</div>
        <p class="desc">${model.description || model.author || ""}</p>
        <div class="card-actions">
          <button class="mini pos">加入正向</button>
          <button class="mini copy">复制</button>
        </div>
      </div>
    `;
    card.querySelector(".pos").onclick = () => {
      if (!findIn(state.positive, model.prompt)) {
        state.positive.push({ key: model.prompt, weight: 1 });
      }
      (model.suggestPositive || []).forEach((key) => {
        if (!findIn(state.positive, key)) state.positive.push({ key, weight: 1 });
      });
      renderCart();
    };
    card.querySelector(".copy").onclick = () => copyText(model.prompt);
    grid.appendChild(card);
  });
}

function renderChipList(el, list, side) {
  el.innerHTML = "";
  if (!list.length) {
    el.innerHTML = `<div class="empty">还没有标签</div>`;
    return;
  }
  list.forEach((item, index) => {
    const chip = document.createElement("div");
    chip.className = "chip";
    chip.draggable = true;
    chip.dataset.index = String(index);
    chip.innerHTML = `
      <div>
        <div class="name">${displayName(item.key)}</div>
        <div class="weight">${item.key} · ${weightLabel(item)}${
          serializeTag(item) !== item.key ? ` · ${serializeTag(item)}` : ""
        }</div>
      </div>
      <div class="chip-tools">
        <button data-act="down" title="减轻">减轻</button>
        <button data-act="up" title="加重">加重</button>
        <button data-act="swap" title="换到另一侧">换边</button>
        <button data-act="del" title="删除">删除</button>
      </div>
    `;
    chip.ondragstart = (event) => {
      event.dataTransfer.setData("text/plain", `${side}:${index}`);
    };
    chip.ondragover = (event) => event.preventDefault();
    chip.ondrop = (event) => {
      event.preventDefault();
      const [fromSide, fromIndex] = event.dataTransfer.getData("text/plain").split(":");
      if (fromSide !== side) return;
      const moving = list.splice(Number(fromIndex), 1)[0];
      list.splice(index, 0, moving);
      saveCart();
      renderCart();
    };
    chip.querySelector('[data-act="up"]').onclick = () => {
      bump(item, 1);
      saveCart();
      renderCart();
    };
    chip.querySelector('[data-act="down"]').onclick = () => {
      bump(item, -1);
      saveCart();
      renderCart();
    };
    chip.querySelector('[data-act="swap"]').onclick = () => {
      list.splice(index, 1);
      const other = side === "pos" ? state.negative : state.positive;
      other.push(item);
      saveCart();
      renderCart();
      renderMain();
    };
    chip.querySelector('[data-act="del"]').onclick = () => {
      list.splice(index, 1);
      saveCart();
      renderCart();
      renderMain();
    };
    el.appendChild(chip);
  });
}

function qualityActive() {
  return (
    ["masterpiece", "best quality"].every((key) => findIn(state.positive, key)) &&
    ["lowres", "bad anatomy", "bad hands", "worst quality"].every((key) =>
      findIn(state.negative, key)
    )
  );
}

function renderCart() {
  renderChipList(document.getElementById("positive"), state.positive, "pos");
  renderChipList(document.getElementById("negative"), state.negative, "neg");
  document.getElementById("prompt-pos").value = promptText(state.positive);
  document.getElementById("prompt-neg").value = promptText(state.negative);
  document.getElementById("pos-count").textContent =
    `正向提示词 · ${state.positive.length} 个标签`;
  const qualityBtn = document.getElementById("quality-btn");
  if (qualityBtn) {
    const on = qualityActive();
    qualityBtn.textContent = on ? "画质：已加入" : "画质：正向+反向";
    qualityBtn.classList.toggle("primary", on);
  }
}

function render() {
  applyChrome();
  document.getElementById("app").classList.toggle("compact", !state.settings.images);
  renderCategories();
  renderMain();
  renderCart();
  const main = document.querySelector(".main");
  if (main && render._viewKey !== `${state.lib}:${state.categoryId}:${state.query}`) {
    main.scrollTop = 0;
    render._viewKey = `${state.lib}:${state.categoryId}:${state.query}`;
  }
}

function bind() {
  document.querySelectorAll(".pill").forEach((btn) => {
    btn.onclick = () => {
      const key = btn.dataset.switch;
      state.settings[key] = !state.settings[key];
      saveSettings();
      if (key === "nsfw" && !state.settings.nsfw) {
        const stillVisible = state.catalog.categories.find(
          (c) => c.id === state.categoryId && !c.restricted
        );
        if (!stillVisible) {
          state.categoryId = state.catalog.categories.find((c) => !c.restricted)?.id || "";
        }
      }
      render();
    };
  });

  document.querySelectorAll("#library-tabs .seg").forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll("#library-tabs .seg").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.lib = btn.dataset.lib;
      state.query = "";
      document.getElementById("search").value = "";
      if (state.lib === "presets") state.categoryId = "preset:0";
      if (state.lib === "models") state.categoryId = "embeddings";
      if (state.lib === "tags") {
        const preferred = state.catalog.categories.find((c) => c.id === "人物/头发");
        state.categoryId =
          preferred?.id ||
          state.catalog.categories.find((c) => !c.restricted)?.id ||
          "";
      }
      render();
    };
  });

  document.getElementById("search").addEventListener("input", (event) => {
    state.query = event.target.value;
    if (state.query) state.lib = "tags";
    render();
  });

  document.getElementById("copy-pos").onclick = () => copyText(promptText(state.positive));
  document.getElementById("copy-neg").onclick = () => copyText(promptText(state.negative));
  document.getElementById("copy-both").onclick = () =>
    copyText(`${promptText(state.positive)}\n${promptText(state.negative)}`);
  document.getElementById("about-btn").onclick = () => {
    const stats = state.catalog.stats;
    document.getElementById("about-body").textContent =
      `按 tags.novelai.dev 的分类、配图和提示词整理。当前收录 ${stats.tags} 个标签、${stats.categories} 个分类、${stats.tagsWithImages || 0} 个带配图标签、${stats.presets} 组预设。界面为 iOS 液态玻璃。成人向 NSFW 默认显示。未成年人相关内容已排除。数据来源：danbooru-diffusion-prompt-builder（AGPL-3.0）。`;
    document.getElementById("about-sheet").hidden = false;
  };
  document.getElementById("about-close").onclick = () => {
    document.getElementById("about-sheet").hidden = true;
  };
  document.getElementById("quality-btn").onclick = () => {
    ["masterpiece", "best quality"].forEach((key) => {
      if (!findIn(state.positive, key)) state.positive.unshift({ key, weight: 1 });
    });
    ["lowres", "bad anatomy", "bad hands", "worst quality"].forEach((key) => {
      if (!findIn(state.negative, key)) state.negative.push({ key, weight: 1 });
    });
    saveCart();
    render();
    toast("已加入 NovelAI 画质预设");
  };
  document.getElementById("clear-cart").onclick = () => {
    state.positive = [];
    state.negative = [];
    saveCart();
    render();
  };
  document.addEventListener("keydown", (event) => {
    if (event.key === "/" && document.activeElement?.id !== "search") {
      event.preventDefault();
      document.getElementById("search").focus();
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "c" && !window.getSelection()?.toString()) {
      if (document.activeElement?.tagName === "TEXTAREA" || document.activeElement?.tagName === "INPUT") return;
      copyText(promptText(state.positive));
    }
  });

  document.getElementById("import-btn").onclick = () => {
    const raw = document.getElementById("import-text").value;
    raw
      .split(/[,，\n]/)
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((token) => {
        const weighted = token.match(/^\((.+):([0-9.]+)\)$/);
        const key = weighted ? weighted[1] : token.replace(/^[\{\[\(]+|[\}\]\)]+$/g, "");
        const weight = weighted ? Number(weighted[2]) : 1;
        if (!findIn(state.positive, key)) state.positive.push({ key, weight });
      });
    saveCart();
    renderCart();
    toast("已导入");
  };
}

async function boot() {
  if (window.desktop) {
    state.catalog = await window.desktop.loadCatalog();
    state.dataRoot = await window.desktop.dataRoot();
  } else {
    const res = await fetch("../data/catalog.json");
    state.catalog = await res.json();
  }
  const preferred = state.catalog.categories.find((c) => c.id === "人物/头发");
  const firstSafe = state.catalog.categories.find((c) =>
    state.settings.nsfw ? true : !c.restricted
  );
  state.categoryId = preferred?.id || firstSafe?.id || state.catalog.categories[0].id;
  bind();
  render();
}

boot();
