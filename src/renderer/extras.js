const extras = {
  characters: [],
  presets: [],
  charGame: "全部",
  randPicks: [],
  aiLast: [],
  imgPrompt: "",
  trMemory: {},
};

const AI_DEFAULT_BASE = "https://api.deepseek.com";
const COMFY_DIRECT = "http://127.0.0.1:8188";
const COMFY_PROXY = "http://127.0.0.1:8199";

function app() {
  return window.forgeApp;
}

function showModal(id) {
  app().closeModals();
  document.getElementById(id).classList.remove("hidden");
}

function loadJson(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function aiCfg() {
  return loadJson("pg_ai_cfg_v2", { base: "", model: "deepseek-chat", key: "" });
}

function comfyCfg() {
  return loadJson("pg_comfy_v1", {
    base: COMFY_DIRECT,
    ckpt: "",
    steps: 26,
    cfg: 7,
    sampler: "euler_ancestral",
    scheduler: "normal",
    width: 832,
    height: 1216,
  });
}

function aiBaseUrl(cfg) {
  return String(cfg.base || AI_DEFAULT_BASE).replace(/\/+$/, "");
}

function aiIsServer(cfg) {
  return /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?/i.test(cfg.base || "");
}

function isNetErr(error) {
  const message = String(error?.message || error);
  return /Failed to fetch|NetworkError|Load failed|aborted|ECONNREFUSED|ENOTFOUND|net::/i.test(message);
}

function aiErrorText(error, cfg) {
  const msg = String(error?.message || error);
  if (msg.includes("还没填") || msg.includes("API Key")) return msg;
  if (isNetErr(error)) {
    return (
      "连不上：Failed to fetch\n" +
      (aiIsServer(cfg)
        ? `当前是「本地服务」模式，但 ${aiBaseUrl(cfg)} 没有响应。\n两个办法：① 把「接口」改成 https://api.deepseek.com 用直连；② 先把本地服务开起来。`
        : `当前是「直连」模式，${aiBaseUrl(cfg)} 没能访问。\n可能是：接口地址写错、网络不通。点上面的「测试连接」能看到更具体的原因。`)
    );
  }
  return `出错了：${msg}`;
}

async function netRequest(payload) {
  try {
    return await window.promptApi.request(payload);
  } catch (error) {
    throw new Error(error?.message || "Failed to fetch");
  }
}

function appendAiLog(text) {
  const log = document.getElementById("aiLog");
  const line = document.createElement("div");
  line.textContent = text;
  log.appendChild(line);
  log.scrollTop = log.scrollHeight;
  return line;
}

function dictMaps() {
  const zhToEn = new Map();
  const enToZh = new Map();
  for (const prompt of app().state.prompts) {
    const en = String(prompt.content || "").trim();
    const zh = String(prompt.zh || prompt.title || "").trim();
    if (!en) continue;
    if (zh) {
      zhToEn.set(zh, en);
      enToZh.set(en.toLowerCase(), zh);
    }
    const memory = extras.trMemory[en.toLowerCase()];
    if (memory) enToZh.set(en.toLowerCase(), memory);
  }
  return { zhToEn, enToZh };
}

function translateLocal(text) {
  const { zhToEn, enToZh } = dictMaps();
  const segs = String(text || "")
    .split(/[\n,，、;；/|]+/)
    .map((item) => item.trim())
    .filter(Boolean);
  const miss = [];
  const out = [];
  const chinese = /[\u4e00-\u9fff]/.test(text);
  for (const seg of segs) {
    if (chinese) {
      if (zhToEn.has(seg)) out.push(zhToEn.get(seg));
      else miss.push(seg);
    } else if (enToZh.has(seg.toLowerCase())) {
      out.push(enToZh.get(seg.toLowerCase()));
    } else {
      miss.push(seg);
    }
  }
  return { chinese, out, miss };
}

async function onlineTranslate(text, from, to) {
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(`${from}|${to}`)}`;
  const result = await netRequest({ url, timeout: 9000 });
  if (!result.ok) throw new Error(`HTTP ${result.status}`);
  const data = JSON.parse(result.text || "{}");
  const translated = data?.responseData?.translatedText;
  if (!translated || /MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(String(translated))) {
    throw new Error("在线翻译暂无结果");
  }
  return String(translated).trim();
}

async function runTranslate() {
  const src = document.getElementById("transSrc").value.trim();
  const stat = document.getElementById("transStat");
  if (!src) {
    stat.textContent = "请先输入要翻译的内容";
    return;
  }
  const local = translateLocal(src);
  const pieces = [...local.out];
  if (local.miss.length && document.getElementById("transOnline").checked) {
    try {
      for (const miss of local.miss) {
        const translated = await onlineTranslate(miss, local.chinese ? "zh-CN" : "en", local.chinese ? "en" : "zh-CN");
        pieces.push(translated);
        if (!local.chinese) extras.trMemory[miss.toLowerCase()] = translated;
      }
      saveJson("pg_tr_memory", extras.trMemory);
      stat.textContent = "已用词库和联网翻译完成";
    } catch (error) {
      stat.textContent = "联网翻译暂时连不上，先停一下";
      app().toast("联网翻译暂时连不上，先停一下");
      if (!pieces.length) return;
    }
  } else if (local.miss.length) {
    pieces.push(...local.miss);
    stat.textContent = "词库未覆盖的词已原样保留，可勾选联网翻译";
  } else {
    stat.textContent = "已按词库翻译";
  }
  document.getElementById("transOut").value = pieces.join(local.chinese ? ", " : "，");
}

function renderCharacters() {
  const grid = document.getElementById("charGrid");
  const query = document.getElementById("charSearch").value.trim().toLowerCase();
  grid.innerHTML = "";
  extras.characters
    .filter((item) => extras.charGame === "全部" || item.game === extras.charGame)
    .filter((item) => !query || `${item.name} ${item.tag} ${item.charZh} ${item.game}`.toLowerCase().includes(query))
    .slice(0, 120)
    .forEach((item) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "char-card";
      card.innerHTML = `<b></b><small></small>`;
      card.querySelector("b").textContent = item.name || item.charZh;
      card.querySelector("small").textContent = `${item.game} · ${item.tag}`;
      card.addEventListener("click", () => applyCharacter(item).catch((error) => window.alert(error.message)));
      grid.appendChild(card);
    });
}

function renderGameTabs() {
  const tabs = document.getElementById("gameTabs");
  const games = ["全部", ...new Set(extras.characters.map((item) => item.game).filter(Boolean))];
  tabs.innerHTML = "";
  games.slice(0, 24).forEach((game) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = game;
    button.classList.toggle("active", game === extras.charGame);
    button.addEventListener("click", () => {
      extras.charGame = game;
      renderGameTabs();
      renderCharacters();
    });
    tabs.appendChild(button);
  });
}

async function ensureTag(en, zh) {
  let prompt = app().findPromptByText(en);
  if (prompt) return prompt;
  prompt = await app().addCustomPrompt(en, zh || en, "base");
  return prompt;
}

async function applyCharacter(character) {
  if (app().state.appliedChars.some((item) => item.tag === character.tag)) {
    app().toast("这个角色已经套用过了");
    return;
  }
  const ids = [];
  const main = await ensureTag(character.tag, character.charZh || character.name);
  ids.push(main.id);
  const autos = String(character.auto || "")
    .split(";")
    .map((item) => item.trim())
    .filter(Boolean);
  for (const item of autos) {
    const [en, zh] = item.split("|");
    const prompt = await ensureTag((en || "").trim(), (zh || "").trim());
    ids.push(prompt.id);
  }
  await app().persist();
  app().state.mode = "pos";
  const next = [...app().state.posIds];
  ids.forEach((id) => {
    if (!next.includes(id)) next.push(id);
  });
  app().setActiveIds(next);
  app().state.appliedChars.push({ name: character.name || character.charZh, tag: character.tag, ids });
  app().saveSelection();
  app().render();
  app().toast(`已套用角色「${character.name || character.charZh}」`);
}

function renderPresets() {
  const list = document.getElementById("presetList");
  const query = document.getElementById("presetSearch").value.trim().toLowerCase();
  list.innerHTML = "";
  extras.presets
    .filter((item) => !query || `${item.name} ${item.desc} ${item.tags}`.toLowerCase().includes(query))
    .forEach((item) => {
      const row = document.createElement("button");
      row.type = "button";
      row.className = "preset-item";
      row.innerHTML = `<b></b><small></small>`;
      row.querySelector("b").textContent = item.name;
      row.querySelector("small").textContent = item.desc || item.tags;
      row.addEventListener("click", async () => {
        const tags = String(item.tags || "")
          .split(";")
          .map((tag) => tag.trim())
          .filter(Boolean);
        app().state.mode = "pos";
        const next = [...app().state.posIds];
        for (const tag of tags) {
          const [en, zh] = tag.split("|");
          const prompt = await ensureTag((en || "").trim(), (zh || "").trim());
          if (!next.includes(prompt.id)) next.push(prompt.id);
        }
        await app().persist();
        app().setActiveIds(next);
        app().render();
        app().closeModals();
        app().toast(`已应用预设「${item.name}」`);
      });
      list.appendChild(row);
    });
}

async function renderSaves() {
  const list = document.getElementById("saveList");
  const saves = await window.promptApi.loadSaves();
  list.innerHTML = "";
  if (!saves.length) {
    list.innerHTML = `<div class="muted">还没有存档</div>`;
    return;
  }
  saves.forEach((item) => {
    const row = document.createElement("div");
    row.className = "save-item";
    row.innerHTML = `<b></b><small></small><div class="row"><button class="mini" data-act="load">载入</button><button class="mini danger" data-act="del">删除</button></div>`;
    row.querySelector("b").textContent = item.name;
    row.querySelector("small").textContent = item.preview || "";
    row.addEventListener("click", async (event) => {
      const act = event.target.dataset.act;
      if (act === "load") {
        app().state.posIds = item.posIds || [];
        app().state.negIds = item.negIds || [];
        app().state.appliedChars = item.appliedChars || [];
        app().saveSelection();
        app().render();
        app().closeModals();
        app().toast("已载入存档");
      }
      if (act === "del") {
        const next = saves.filter((entry) => entry.id !== item.id);
        await window.promptApi.saveSaves(next);
        renderSaves();
      }
    });
    list.appendChild(row);
  });
}

function pickRandom() {
  const includeNsfw = document.getElementById("randNsfw").checked;
  const includeArtist = document.getElementById("randArtist").checked;
  const includeQuality = document.getElementById("randQuality").checked;
  const scene = document.querySelector("#randScene button.active")?.dataset.scene || "portrait";
  const preferred = {
    portrait: ["style", "base", "hair", "face", "expression", "clothing", "lighting", "camera"],
    full: ["style", "base", "body", "hair", "clothing", "pose", "environment", "lighting"],
    scenery: ["style", "environment", "weather", "lighting", "composition", "camera", "props"],
  }[scene];
  const cats = app()
    .visibleCategories()
    .filter((item) => item.id !== "all" && item.id !== "negative")
    .filter((item) => includeNsfw || !app().isNsfwCategory(item))
    .filter((item) => includeArtist || item.id !== "artist")
    .filter((item) => includeQuality || item.id !== "style");
  const ordered = [
    ...preferred.map((id) => cats.find((item) => item.id === id)).filter(Boolean),
    ...cats.filter((item) => !preferred.includes(item.id)),
  ];
  const picks = [];
  for (const category of ordered) {
    const list = app().state.prompts.filter((item) => item.categoryId === category.id);
    if (!list.length) continue;
    picks.push(list[Math.floor(Math.random() * list.length)]);
    if (picks.length >= app().settings.randomN) break;
  }
  extras.randPicks = picks;
  const chips = document.getElementById("randChips");
  chips.innerHTML = "";
  picks.forEach((prompt) => {
    const chip = document.createElement("span");
    chip.className = "chip on";
    chip.textContent = app().state.showZh && prompt.zh ? `${prompt.content} ${prompt.zh}` : prompt.content;
    chips.appendChild(chip);
  });
  document.getElementById("randOutput").value = window.joinComfyPrompts(picks.map((item) => item.content));
  document.getElementById("randStat").textContent = `${picks.length} 个标签`;
}

function setGenStatus(text, kind) {
  const box = document.getElementById("genStatus");
  box.querySelector(".gen-dot").className = `gen-dot ${kind || ""}`;
  box.querySelector("span:last-child").textContent = text;
}

async function probeComfy(base) {
  const result = await netRequest({ url: `${String(base).replace(/\/+$/, "")}/system_stats`, timeout: 6000 });
  if (!result.ok) throw new Error(`HTTP ${result.status}`);
  return JSON.parse(result.text || "{}");
}

async function comfyPing(quiet) {
  const cfg = comfyCfg();
  const typed = document.getElementById("genBase").value.trim() || cfg.base || COMFY_DIRECT;
  const list = [typed, COMFY_DIRECT, COMFY_PROXY].filter((item, index, arr) => item && arr.indexOf(item) === index);
  setGenStatus("连接中…", "wait");
  for (const base of list) {
    try {
      const data = await probeComfy(base);
      cfg.base = base;
      saveJson("pg_comfy_v1", cfg);
      document.getElementById("genBase").value = base;
      const version = data?.system?.comfyui_version || data?.system?.python_version || "";
      setGenStatus(`已连接 ${base}${version ? ` · ${version}` : ""}`, "ok");
      return true;
    } catch {
      /* try next */
    }
  }
  const why = "代理没在跑，且本机 ComfyUI（127.0.0.1:8188）没响应 —— 先把 ComfyUI 开起来";
  setGenStatus(`${why}（点这行重试）`, "bad");
  if (!quiet) app().toast(why);
  return false;
}

async function refreshCkpts() {
  const cfg = comfyCfg();
  const base = (document.getElementById("genBase").value.trim() || cfg.base || COMFY_DIRECT).replace(/\/+$/, "");
  try {
    const result = await netRequest({ url: `${base}/object_info/CheckpointLoaderSimple`, timeout: 12000 });
    if (!result.ok) throw new Error(`HTTP ${result.status}`);
    const data = JSON.parse(result.text || "{}");
    const names = data?.CheckpointLoaderSimple?.input?.required?.ckpt_name?.[0] || [];
    const select = document.getElementById("genCkpt");
    select.innerHTML = names.length
      ? names.map((name) => `<option value="${name}">${name}</option>`).join("")
      : `<option value="">（没有读到模型）</option>`;
    if (cfg.ckpt && names.includes(cfg.ckpt)) select.value = cfg.ckpt;
  } catch (error) {
    document.getElementById("genCkpt").innerHTML = `<option value="">（读取模型失败）</option>`;
    app().toast(`读不到模型列表：${error.message || "连不上 ComfyUI"}`);
  }
}

function syncGenForm() {
  const cfg = comfyCfg();
  document.getElementById("genBase").value = cfg.base || COMFY_DIRECT;
  document.getElementById("genW").value = cfg.width || 832;
  document.getElementById("genH").value = cfg.height || 1216;
  document.getElementById("genSteps").value = cfg.steps || 26;
  document.getElementById("genCfg").value = cfg.cfg || 7;
  document.getElementById("genSampler").value = cfg.sampler || "euler_ancestral";
  document.getElementById("genSched").value = cfg.scheduler || "normal";
}

function readGenForm() {
  const cfg = comfyCfg();
  cfg.base = document.getElementById("genBase").value.trim() || COMFY_DIRECT;
  cfg.width = Number(document.getElementById("genW").value) || 832;
  cfg.height = Number(document.getElementById("genH").value) || 1216;
  cfg.steps = Number(document.getElementById("genSteps").value) || 26;
  cfg.cfg = Number(document.getElementById("genCfg").value) || 7;
  cfg.sampler = document.getElementById("genSampler").value;
  cfg.scheduler = document.getElementById("genSched").value;
  cfg.ckpt = document.getElementById("genCkpt").value;
  saveJson("pg_comfy_v1", cfg);
  return cfg;
}

function syncCurrentPrompts() {
  document.getElementById("genPos").value = app().outputText("pos");
  document.getElementById("genNeg").value = app().outputText("neg");
  app().toast("已同步当前提示词");
}

async function openGen() {
  showModal("genModal");
  syncGenForm();
  if (!document.getElementById("genPos").value) syncCurrentPrompts();
  await comfyPing(true);
}

async function generateImage() {
  const ok = await comfyPing(true);
  if (!ok) return;
  const cfg = readGenForm();
  if (!cfg.ckpt) {
    await refreshCkpts();
    cfg.ckpt = document.getElementById("genCkpt").value;
  }
  if (!cfg.ckpt) {
    app().toast("请先刷新并选择模型");
    return;
  }
  const pos = document.getElementById("genPos").value.trim() || app().outputText("pos");
  const neg = document.getElementById("genNeg").value.trim() || app().outputText("neg");
  const workflow = {
    3: {
      class_type: "KSampler",
      inputs: {
        seed: Math.floor(Math.random() * 1e9),
        steps: cfg.steps,
        cfg: cfg.cfg,
        sampler_name: cfg.sampler,
        scheduler: cfg.scheduler,
        denoise: 1,
        model: ["4", 0],
        positive: ["6", 0],
        negative: ["7", 0],
        latent_image: ["5", 0],
      },
    },
    4: { class_type: "CheckpointLoaderSimple", inputs: { ckpt_name: cfg.ckpt } },
    5: { class_type: "EmptyLatentImage", inputs: { width: cfg.width, height: cfg.height, batch_size: 1 } },
    6: { class_type: "CLIPTextEncode", inputs: { text: pos, clip: ["4", 1] } },
    7: { class_type: "CLIPTextEncode", inputs: { text: neg, clip: ["4", 1] } },
    8: { class_type: "VAEDecode", inputs: { samples: ["3", 0], vae: ["4", 2] } },
    9: { class_type: "SaveImage", inputs: { filename_prefix: "PromptForge", images: ["8", 0] } },
  };
  const base = cfg.base.replace(/\/+$/, "");
  try {
    const queued = await netRequest({
      url: `${base}/prompt`,
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: workflow }),
      timeout: 15000,
    });
    if (!queued.ok) throw new Error(queued.text || `HTTP ${queued.status}`);
    const promptId = JSON.parse(queued.text || "{}").prompt_id;
    setGenStatus("正在生成…", "wait");
    for (let i = 0; i < 40; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const hist = await netRequest({ url: `${base}/history/${promptId}`, timeout: 8000 });
      const data = JSON.parse(hist.text || "{}");
      const images = data?.[promptId]?.outputs?.["9"]?.images;
      if (images?.length) {
        const image = images[0];
        const view = await netRequest({
          url: `${base}/view?filename=${encodeURIComponent(image.filename)}&subfolder=${encodeURIComponent(image.subfolder || "")}&type=${encodeURIComponent(image.type || "output")}`,
          binary: true,
          timeout: 15000,
        });
        const box = document.getElementById("genImgs");
        box.innerHTML = "";
        const img = document.createElement("img");
        img.src = `data:${view.contentType};base64,${view.base64}`;
        box.appendChild(img);
        setGenStatus("已连接并完成出图", "ok");
        return;
      }
    }
    throw new Error("等待出图超时");
  } catch (error) {
    setGenStatus(`生成失败：${error.message}`, "bad");
    app().toast(`生成失败：${error.message}`);
  }
}

async function testAi() {
  const cfg = {
    base: document.getElementById("aiBase").value.trim(),
    model: document.getElementById("aiModel").value.trim() || "deepseek-chat",
    key: document.getElementById("aiKey").value.trim(),
  };
  const line = appendAiLog("测试连接中…");
  try {
    if (!cfg.key && !aiIsServer(cfg)) throw new Error("还没填 API Key：点设置里的「API Key」，或者改用本地服务模式。");
    if (aiIsServer(cfg)) {
      const result = await netRequest({ url: `${aiBaseUrl(cfg)}/api/health`, timeout: 8000 });
      line.textContent = result.ok ? `本地服务在线：${aiBaseUrl(cfg)}` : `本地服务返回 HTTP ${result.status}`;
      return;
    }
    const result = await netRequest({
      url: `${aiBaseUrl(cfg)}/chat/completions`,
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.key}` },
      body: JSON.stringify({ model: cfg.model, messages: [{ role: "user", content: "ping" }], max_tokens: 1 }),
      timeout: 12000,
    });
    if (result.ok) {
      line.textContent = `直连成功：${aiBaseUrl(cfg)}（模型 ${cfg.model}）`;
      return;
    }
    line.textContent = `接口能连上，但返回 HTTP ${result.status}：${String(result.text).slice(0, 200)}${result.status === 401 ? "\nKey 不对或已失效。" : ""}`;
  } catch (error) {
    line.textContent = aiErrorText(error, cfg);
  }
}

async function sendAi() {
  const cfg = {
    base: document.getElementById("aiBase").value.trim(),
    model: document.getElementById("aiModel").value.trim() || "deepseek-chat",
    key: document.getElementById("aiKey").value.trim(),
  };
  const message = document.getElementById("aiMsg").value.trim();
  if (!message) return;
  appendAiLog(`我：${message}`);
  try {
    if (!cfg.key && !aiIsServer(cfg)) throw new Error("还没填 API Key：点设置里的「API Key」，或者改用本地服务模式。");
    const catalog = app()
      .visibleLibraryPrompts()
      .slice(0, 400)
      .map((item) => item.content)
      .join(", ");
    const result = await netRequest({
      url: `${aiBaseUrl(cfg)}${aiIsServer(cfg) ? "/api/select" : "/chat/completions"}`,
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(cfg.key ? { Authorization: `Bearer ${cfg.key}` } : {}),
      },
      body: JSON.stringify(
        aiIsServer(cfg)
          ? { message }
          : {
              model: cfg.model,
              messages: [
                {
                  role: "system",
                  content: `你是提示词助手。根据用户描述挑选英文标签，只返回 JSON：{"positive":["tag"],"negative":["tag"]}。可参考这些标签：${catalog}`,
                },
                { role: "user", content: message },
              ],
            }
      ),
      timeout: 30000,
    });
    if (!result.ok) throw new Error(`HTTP ${result.status} ${String(result.text).slice(0, 160)}`);
    const data = JSON.parse(result.text || "{}");
    const content = data?.choices?.[0]?.message?.content || result.text;
    let parsed = data.positive ? data : null;
    if (!parsed) {
      const match = String(content).match(/\{[\s\S]*\}/);
      parsed = match ? JSON.parse(match[0]) : { positive: String(content).split(",").map((item) => item.trim()) };
    }
    extras.aiLast = [...(parsed.positive || []), ...(parsed.negative || [])].filter(Boolean);
    const chips = document.getElementById("aiChips");
    chips.innerHTML = extras.aiLast.map((tag) => `<span class="chip on">${tag}</span>`).join("");
    document.getElementById("aiResult").classList.remove("hidden");
    appendAiLog(`AI：选出 ${extras.aiLast.length} 个标签`);
  } catch (error) {
    appendAiLog(aiErrorText(error, cfg));
    app().toast("AI 请求失败");
  }
}

async function applyAi(replace) {
  if (!extras.aiLast.length) {
    app().toast("还没有可应用的选词结果");
    return;
  }
  const next = replace ? [] : [...app().state.posIds];
  for (const tag of extras.aiLast) {
    const prompt = await ensureTag(tag, "");
    if (!next.includes(prompt.id)) next.push(prompt.id);
  }
  await app().persist();
  app().state.mode = "pos";
  app().setActiveIds(next);
  app().render();
  app().toast(replace ? "已替换已选" : "已追加到已选");
}

function renderTrList() {
  const list = document.getElementById("trList");
  const query = document.getElementById("trSearch").value.trim().toLowerCase();
  list.innerHTML = "";
  app()
    .state.prompts.filter((item) => !query || `${item.content} ${item.zh}`.toLowerCase().includes(query))
    .slice(0, 80)
    .forEach((prompt) => {
      const row = document.createElement("div");
      row.className = "tr-item";
      row.innerHTML = `<b></b> <input />`;
      row.querySelector("b").textContent = prompt.content;
      const input = row.querySelector("input");
      input.value = extras.trMemory[prompt.content.toLowerCase()] || prompt.zh || "";
      input.addEventListener("change", () => {
        extras.trMemory[prompt.content.toLowerCase()] = input.value.trim();
        saveJson("pg_tr_memory", extras.trMemory);
      });
      list.appendChild(row);
    });
}

async function autoTranslateMissing() {
  const missing = app().state.prompts.filter((item) => !item.zh && !extras.trMemory[item.content.toLowerCase()]).slice(0, 12);
  if (!missing.length) {
    app().toast("没有需要翻的词了");
    return;
  }
  try {
    for (const prompt of missing) {
      const zh = await onlineTranslate(prompt.content, "en", "zh-CN");
      extras.trMemory[prompt.content.toLowerCase()] = zh;
      prompt.zh = zh;
    }
    saveJson("pg_tr_memory", extras.trMemory);
    await app().persist();
    renderTrList();
    app().toast(`已自动翻译 ${missing.length} 个词`);
  } catch {
    app().toast("联网翻译暂时连不上，先停一下");
  }
}

async function handleImageReverse() {
  const meta = await window.promptApi.pickMetaImage();
  if (!meta) return;
  document.getElementById("imgStatus").textContent = meta.prompt ? "已从图片元数据读出提示词" : "这张图里没有生成参数。要看图反推，得先在「AI 选词」里填 API Key 和视觉模型（例如 gpt-4o-mini）。";
  extras.imgPrompt = meta.prompt || "";
  const raw = document.getElementById("imgRaw");
  raw.textContent = meta.raw || extras.imgPrompt || "没有读到文本";
  raw.classList.toggle("hidden", !raw.textContent);
  document.getElementById("imgApplyBtn").disabled = !extras.imgPrompt;
}

function bindExtras() {
  extras.trMemory = loadJson("pg_tr_memory", {});
  const cfg = aiCfg();
  document.getElementById("aiBase").value = cfg.base || "";
  document.getElementById("aiModel").value = cfg.model || "deepseek-chat";
  document.getElementById("aiKey").value = cfg.key || "";

  document.getElementById("aiBtn").addEventListener("click", () => showModal("aiModal"));
  document.getElementById("transBtn").addEventListener("click", () => showModal("transModal"));
  document.getElementById("imgBtn").addEventListener("click", () => showModal("imgModal"));
  document.getElementById("randomBtn").addEventListener("click", () => {
    showModal("randomModal");
    pickRandom();
  });
  document.getElementById("charBtn").addEventListener("click", () => {
    showModal("charModal");
    renderGameTabs();
    renderCharacters();
  });
  document.getElementById("presetBtn").addEventListener("click", () => {
    showModal("presetModal");
    renderPresets();
  });
  document.getElementById("savesBtn").addEventListener("click", () => {
    showModal("savesModal");
    renderSaves();
  });
  document.getElementById("genBtn").addEventListener("click", () => openGen().catch((error) => window.alert(error.message)));
  document.getElementById("genQuickBtn").addEventListener("click", () => openGen().catch((error) => window.alert(error.message)));
  document.getElementById("trMgrBtn").addEventListener("click", () => {
    showModal("trModal");
    renderTrList();
  });

  [
    "closeCharBtn",
    "closePresetBtn",
    "closeSavesBtn",
    "closeTransBtn",
    "closeImgBtn",
    "closeAiBtn",
    "closeRandomBtn",
    "closeTrBtn",
    "closeGenBtn",
  ].forEach((id) => document.getElementById(id).addEventListener("click", () => app().closeModals()));

  document.getElementById("charSearch").addEventListener("input", renderCharacters);
  document.getElementById("presetSearch").addEventListener("input", renderPresets);
  document.getElementById("transRunBtn").addEventListener("click", () => runTranslate());
  document.getElementById("transSwapBtn").addEventListener("click", () => {
    const src = document.getElementById("transSrc");
    const out = document.getElementById("transOut");
    const tmp = src.value;
    src.value = out.value;
    out.value = tmp;
  });
  document.getElementById("transCopyBtn").addEventListener("click", async () => {
    await window.promptApi.copyText(document.getElementById("transOut").value);
    app().toast("结果已复制");
  });
  document.getElementById("transSelBtn").addEventListener("click", async () => {
    const text = document.getElementById("transOut").value;
    const pieces = text.split(",").map((item) => item.trim()).filter(Boolean);
    app().state.mode = "pos";
    const next = [...app().state.posIds];
    for (const piece of pieces) {
      const prompt = (await ensureTag(piece, "")) || null;
      if (prompt && !next.includes(prompt.id)) next.push(prompt.id);
    }
    await app().persist();
    app().setActiveIds(next);
    app().render();
    app().closeModals();
  });

  document.getElementById("imgDrop").addEventListener("click", () => handleImageReverse().catch((error) => window.alert(error.message)));
  document.getElementById("imgCopyBtn").addEventListener("click", async () => {
    await window.promptApi.copyText(extras.imgPrompt || document.getElementById("imgRaw").textContent);
    app().toast("原文已复制");
  });
  document.getElementById("imgApplyBtn").addEventListener("click", () => {
    if (document.getElementById("imgWipe").checked) {
      app().state.posIds = [];
      app().state.negIds = [];
    }
    app().parsePromptText(extras.imgPrompt);
    app().closeModals();
  });

  document.getElementById("aiSaveBtn").addEventListener("click", () => {
    const next = {
      base: document.getElementById("aiBase").value.trim().replace(/\/+$/, ""),
      model: document.getElementById("aiModel").value.trim() || "deepseek-chat",
      key: document.getElementById("aiKey").value.trim(),
    };
    saveJson("pg_ai_cfg_v2", next);
    app().toast(`接口设置已保存${aiIsServer(next) ? "（本地服务模式）" : "（直连模式）"}`);
  });
  document.getElementById("aiTestBtn").addEventListener("click", () => testAi());
  document.getElementById("aiClearBtn").addEventListener("click", () => {
    document.getElementById("aiLog").innerHTML = `<div class="ai-hint">接口填 https://api.deepseek.com、模型 deepseek-chat、再填上自己的 Key，保存后就能直接用。</div>`;
    document.getElementById("aiResult").classList.add("hidden");
    extras.aiLast = [];
  });
  document.getElementById("aiSendBtn").addEventListener("click", () => sendAi());
  document.getElementById("aiApplyBtn").addEventListener("click", () => applyAi(true));
  document.getElementById("aiAppendBtn").addEventListener("click", () => applyAi(false));

  document.querySelectorAll("#randScene button").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll("#randScene button").forEach((item) => item.classList.toggle("active", item === button));
      pickRandom();
    });
  });
  ["randArtist", "randQuality", "randNsfw"].forEach((id) => document.getElementById(id).addEventListener("change", pickRandom));
  document.getElementById("rerollBtn").addEventListener("click", pickRandom);
  document.getElementById("randCopyBtn").addEventListener("click", async () => {
    await window.promptApi.copyText(document.getElementById("randOutput").value);
    app().toast("已复制随机结果");
  });
  document.getElementById("randApplyBtn").addEventListener("click", () => {
    app().state.mode = "pos";
    app().setActiveIds(extras.randPicks.map((item) => item.id));
    app().state.currentId = extras.randPicks[0]?.id || null;
    app().render();
    app().closeModals();
    app().toast("已应用随机组合");
  });

  document.getElementById("saveNowBtn").addEventListener("click", async () => {
    const saves = await window.promptApi.loadSaves();
    const name = document.getElementById("saveName").value.trim() || new Date().toLocaleString("zh-CN");
    saves.unshift({
      id: await window.promptApi.newId(),
      name,
      posIds: [...app().state.posIds],
      negIds: [...app().state.negIds],
      appliedChars: [...app().state.appliedChars],
      preview: app().outputText("pos").slice(0, 80),
    });
    await window.promptApi.saveSaves(saves);
    document.getElementById("saveName").value = "";
    renderSaves();
    app().toast("已保存当前提示词");
  });
  document.getElementById("saveWipeBtn").addEventListener("click", async () => {
    if (!window.confirm("清空全部存档？")) return;
    await window.promptApi.saveSaves([]);
    renderSaves();
  });

  document.getElementById("trSearch").addEventListener("input", renderTrList);
  document.getElementById("trAutoBtn").addEventListener("click", () => autoTranslateMissing());
  document.getElementById("trClearBtn").addEventListener("click", () => {
    extras.trMemory = {};
    saveJson("pg_tr_memory", extras.trMemory);
    renderTrList();
  });

  document.getElementById("genPingBtn").addEventListener("click", async () => {
    if (await comfyPing(false)) await refreshCkpts();
  });
  document.getElementById("genCkptBtn").addEventListener("click", () => refreshCkpts());
  document.getElementById("genRunBtn").addEventListener("click", () => generateImage());
  document.getElementById("genSyncBtn").addEventListener("click", syncCurrentPrompts);
  document.getElementById("genStatus").addEventListener("click", () => comfyPing(false));
  document.getElementById("genSize").addEventListener("change", () => {
    const [width, height] = document.getElementById("genSize").value.split("x");
    document.getElementById("genW").value = width;
    document.getElementById("genH").value = height;
  });
}

async function bootExtras() {
  const data = await window.promptApi.extras();
  extras.characters = data.characters || [];
  extras.presets = data.presets || [];
  const wait = () => {
    if (!window.forgeApp?.state?.prompts?.length) {
      setTimeout(wait, 40);
      return;
    }
    bindExtras();
    if (app().settings.autoTr) {
      /* 自动翻译只在设置打开时由翻译记忆手动触发，避免启动就联网 */
    }
  };
  wait();
}

bootExtras().catch((error) => {
  console.error(error);
});
