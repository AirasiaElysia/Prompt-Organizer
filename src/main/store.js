const fs = require("fs");
const path = require("path");
const { randomUUID } = require("crypto");

const DATA_FILE = "prompts.json";
const IMAGE_DIR = "images";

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

function createStore(userDataPath) {
  const dataFile = path.join(userDataPath, DATA_FILE);
  const imageDir = path.join(userDataPath, IMAGE_DIR);
  ensureDir(userDataPath);
  ensureDir(imageDir);

  function imageFile(name) {
    return path.join(imageDir, path.basename(name));
  }

  function seedIfNeeded() {
    if (fs.existsSync(dataFile)) return;
    const seed = readJson(path.join(seedPath(), "seed-data.json"));
    const prompts = seed.prompts.map((item) => {
      const ext = path.extname(item.image) || ".png";
      const imageName = `${item.id}${ext}`;
      const src = path.join(seedPath(), "images", item.image);
      if (fs.existsSync(src)) copyFile(src, imageFile(imageName));
      return {
        id: item.id,
        title: item.title,
        content: item.content,
        categoryId: item.categoryId,
        tags: item.tags || [],
        imageName,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
    });
    writeJson(dataFile, {
      categories: seed.categories.filter((c) => c.id !== "all"),
      prompts,
    });
  }

  function load() {
    seedIfNeeded();
    const data = readJson(dataFile);
    const prompts = (data.prompts || []).map((prompt) => ({
      ...prompt,
      imageUrl: prompt.imageName && fs.existsSync(imageFile(prompt.imageName))
        ? `promptimg://local/${encodeURIComponent(prompt.imageName)}?t=${fs.statSync(imageFile(prompt.imageName)).mtimeMs}`
        : "",
    }));
    return {
      categories: [{ id: "all", name: "全部提示词" }, ...(data.categories || [])],
      prompts,
    };
  }

  function save(data) {
    const prompts = (data.prompts || []).map(({ imageUrl, ...rest }) => rest);
    writeJson(dataFile, {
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

  function newId() {
    return randomUUID();
  }

  return { load, save, attachImage, removeImage, resolveImage, newId, imageDir };
}

module.exports = { createStore };
