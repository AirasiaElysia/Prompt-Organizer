const fs = require("fs");
const path = require("path");
const { randomUUID } = require("crypto");

const DATA_FILE = "prompts.json";
const IMAGE_DIR = "images";
const LIBRARY_VERSION = 3;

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
    if (data.libraryVersion >= LIBRARY_VERSION) return;
    const lib = libraryRecords();
    const categories = [...(data.categories || [])];
    for (const cat of lib.categories) {
      if (!categories.some((item) => item.id === cat.id)) categories.push(cat);
    }
    const prompts = [...(data.prompts || [])];
    const contents = new Set(prompts.map((item) => String(item.content || "").trim().toLowerCase()));
    for (const prompt of lib.prompts) {
      if (contents.has(prompt.content.toLowerCase())) continue;
      prompts.push(prompt);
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
      prompts: withImages(data.prompts),
    };
  }

  function save(data) {
    const current = fs.existsSync(dataFile) ? readJson(dataFile) : {};
    const prompts = (data.prompts || []).map(({ imageUrl, ...rest }) => rest);
    writeJson(dataFile, {
      libraryVersion: current.libraryVersion || LIBRARY_VERSION,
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
      prompts: incoming.prompts.map(({ imageUrl, ...rest }) => rest),
    });
    return load();
  }

  function newId() {
    return randomUUID();
  }

  return { load, save, attachImage, removeImage, resolveImage, exportData, importData, newId, imageDir };
}

module.exports = { createStore };
