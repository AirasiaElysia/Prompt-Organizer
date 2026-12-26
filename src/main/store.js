const fs = require("fs");
const path = require("path");
const { randomUUID } = require("crypto");

const DATA_FILE = "prompts.json";
const IMAGE_DIR = "images";
const LIBRARY_VERSION = 4;
const SAVES_FILE = "saves.json";
const BANNED = /loli|shota|lolita|shotacon|child|children|toddler|underage|萝莉|正太|幼女|小女孩|小朋友|儿童/i;
const BANNED_EXACT = new Set(["teen", "teenager", "schoolgirl", "schoolboy", "student", "青少年", "女学生", "学生", "儿童"]);

function isBanned(prompt) {
  const content = String(prompt?.content || "").trim();
  const zh = String(prompt?.zh || prompt?.title || "").trim();
  if (BANNED.test(`${content} ${zh}`)) return true;
  return BANNED_EXACT.has(content.toLowerCase()) || BANNED_EXACT.has(zh);
}

const IMAGE_MAP = {
  masterpiece: "quality.png",
  "best quality": "quality.png",
  "1girl": "girl.png",
  "blue eyes": "girl.png",
  "cinematic lighting": "cinematic.png",
  cityscape: "cyberpunk.png",
  "anime coloring": "anime.png",
  lowres: "negative.png",
  portrait: "portrait.png",
  lake: "landscape.png",
};

function seedPath() {
  return path.join(__dirname, "..", "seed");
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function writeJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
}

function copyFile(src, dest) {
  ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
}

function libraryData() {
  return readJson(path.join(seedPath(), "forge-library.json"));
}

function createStore(userDataPath) {
  const dataFile = path.join(userDataPath, DATA_FILE);
  const imageDir = path.join(userDataPath, IMAGE_DIR);
  ensureDir(userDataPath);
  ensureDir(imageDir);

  function imageFile(name) {
    return path.join(imageDir, path.basename(name));
  }

  function copySeedImages() {
    const srcDir = path.join(seedPath(), "images");
    if (!fs.existsSync(srcDir)) return;
    for (const name of fs.readdirSync(srcDir)) {
      const dest = imageFile(name);
      if (!fs.existsSync(dest)) copyFile(path.join(srcDir, name), dest);
    }
  }

  function libraryRecords() {
    copySeedImages();
    const lib = libraryData();
    const categories = lib.categories.map((cat) => ({
      id: cat.id,
      name: cat.name,
      icon: cat.icon || "•",
      nsfw: Boolean(cat.nsfw),
    }));
    const prompts = [];
    for (const cat of lib.categories) {
      cat.tags.forEach((tag, index) => {
        const imageName = IMAGE_MAP[tag.en] || "";
        prompts.push({
          id: `lib-${cat.id}-${index}`,
          title: tag.zh || tag.en,
          zh: tag.zh || "",
          content: tag.en,
          categoryId: cat.id,
          tags: [cat.name],
          imageName,
          weight: 1,
          library: true,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
      });
    }
    return { categories, prompts };
  }

  function seedIfNeeded() {
    if (fs.existsSync(dataFile)) return;
    const lib = libraryRecords();
    writeJson(dataFile, {
      libraryVersion: LIBRARY_VERSION,
      categories: lib.categories,
      prompts: lib.prompts,
    });
  }

  function migrateIfNeeded() {
    const data = readJson(dataFile);
    const stripped = (data.prompts || []).filter((item) => !isBanned(item));
    if (stripped.length !== (data.prompts || []).length) {
      data.prompts = stripped;
      writeJson(dataFile, data);
    }
    if (data.libraryVersion >= LIBRARY_VERSION) return;
    const lib = libraryRecords();
    const categories = [...(data.categories || [])];
    for (const cat of lib.categories) {
      if (!categories.some((item) => item.id === cat.id)) categories.push(cat);
    }
    const prompts = [...(data.prompts || [])].filter((item) => !isBanned(item));
    const contents = new Set(prompts.map((item) => String(item.content || "").trim().toLowerCase()));
    for (const prompt of lib.prompts) {
      if (contents.has(prompt.content.toLowerCase())) continue;
      prompts.push(prompt);
    }
    for (const cat of categories) {
      const libCat = lib.categories.find((item) => item.id === cat.id);
      if (libCat) cat.nsfw = Boolean(libCat.nsfw);
    }
    writeJson(dataFile, {
      libraryVersion: LIBRARY_VERSION,
      categories,
      prompts,
    });
  }

  function withImages(prompts) {
    return (prompts || []).map((prompt) => ({
      ...prompt,
      imageUrl:
        prompt.imageName && fs.existsSync(imageFile(prompt.imageName))
          ? `promptimg://local/${encodeURIComponent(prompt.imageName)}?t=${fs.statSync(imageFile(prompt.imageName)).mtimeMs}`
          : "",
    }));
  }

  function load() {
    seedIfNeeded();
    migrateIfNeeded();
    const data = readJson(dataFile);
    return {
      categories: [{ id: "all", name: "全部", icon: "▣" }, ...(data.categories || [])],
      prompts: withImages((data.prompts || []).filter((item) => !isBanned(item))),
    };
  }

  function save(data) {
    const current = fs.existsSync(dataFile) ? readJson(dataFile) : {};
    const prompts = (data.prompts || []).map(({ imageUrl, ...rest }) => rest).filter((item) => !isBanned(item));
    writeJson(dataFile, {
      libraryVersion: LIBRARY_VERSION,
      categories: (data.categories || []).filter((c) => c.id !== "all"),
      prompts,
    });
    return load();
  }

  function attachImage(promptId, sourcePath) {
    if (!sourcePath || !fs.existsSync(sourcePath)) {
      throw new Error("找不到预览图文件");
    }
    const ext = path.extname(sourcePath).toLowerCase() || ".png";
    const allowed = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp"]);
    if (!allowed.has(ext)) {
      throw new Error("仅支持 png / jpg / jpeg / webp / gif / bmp");
    }
    const imageName = `${promptId}${ext}`;
    copyFile(sourcePath, imageFile(imageName));
    return {
      imageName,
      imageUrl: `promptimg://local/${encodeURIComponent(imageName)}?t=${Date.now()}`,
    };
  }

  function removeImage(imageName) {
    if (!imageName) return;
    const file = imageFile(imageName);
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }

  function resolveImage(name) {
    const safeName = path.basename(name);
    const file = imageFile(safeName);
    if (!file.startsWith(imageDir) || !fs.existsSync(file)) return null;
    return file;
  }

  function exportData(targetPath, payload) {
    writeJson(targetPath, payload);
    return true;
  }

  function importData(sourcePath) {
    const incoming = readJson(sourcePath);
    if (!incoming || !Array.isArray(incoming.prompts)) {
      throw new Error("导入文件格式不正确");
    }
    const current = readJson(dataFile);
    writeJson(dataFile, {
      libraryVersion: current.libraryVersion || LIBRARY_VERSION,
      categories: incoming.categories || current.categories,
      prompts: incoming.prompts.map(({ imageUrl, ...rest }) => rest).filter((item) => !isBanned(item)),
    });
    return load();
  }

  function extras() {
    return readJson(path.join(seedPath(), "forge-extras.json"));
  }

  function savesPath() {
    return path.join(userDataPath, SAVES_FILE);
  }

  function loadSaves() {
    const file = savesPath();
    if (!fs.existsSync(file)) return [];
    return readJson(file);
  }

  function saveSaves(list) {
    writeJson(savesPath(), Array.isArray(list) ? list : []);
    return loadSaves();
  }

  function readImageMeta(sourcePath) {
    if (!sourcePath || !fs.existsSync(sourcePath)) throw new Error("找不到图片文件");
    const buf = fs.readFileSync(sourcePath);
    const texts = [];
    if (buf.length >= 8 && buf.readUInt32BE(0) === 0x89504e47) {
      let off = 8;
      while (off + 8 <= buf.length) {
        const len = buf.readUInt32BE(off);
        const type = buf.slice(off + 4, off + 8).toString("latin1");
        const start = off + 8;
        const end = start + len;
        if (end > buf.length) break;
        if (type === "tEXt" || type === "iTXt") {
          const raw = buf.slice(start, end).toString("utf8");
          texts.push(raw.replace(/\0/g, ": "));
        }
        off = end + 4;
      }
    }
    const joined = texts.join("\n");
    const promptMatch = joined.match(/parameters?:?\s*([\s\S]+)/i) || joined.match(/prompt:?\s*([\s\S]+)/i);
    return {
      raw: joined,
      prompt: promptMatch ? promptMatch[1].trim() : joined.trim(),
    };
  }

  function newId() {
    return randomUUID();
  }

  return {
    load,
    save,
    attachImage,
    removeImage,
    resolveImage,
    exportData,
    importData,
    extras,
    loadSaves,
    saveSaves,
    readImageMeta,
    newId,
    imageDir,
  };
}

module.exports = { createStore };
