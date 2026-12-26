/* 把原来的大分类拆成更细的中文分类。每个已有标签都会落到其中一个分类，不丢词。 */
(function () {
  'use strict';
  const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const has = (en, words) => words.some((w) => en.includes(w));

const CATS = [
  ['quality', '质量与评分', '✦'],
  ['rating', '内容分级', '🏷'],
  ['line_color', '上色与线条', '🖌'],
  ['medium', '绘画媒介', '🖼'],
  ['artstyle', '画风流派', '🎭'],
  ['palette', '色彩', '🎨'],
  ['worktype', '作品类型', '📰'],
  ['artist_anime', '画师·动画与导演', '🎬'],
  ['artist_manga', '画师·漫画家', '📖'],
  ['artist_illust', '画师·插画师', '✏️'],
  ['artist_fine', '画师·名画家', '🏛'],
  ['shot', '景别', '🖼'],
  ['viewpoint', '视角', '👁'],
  ['framing', '构图方法', '📐'],
  ['cast', '人数与设定图', '👥'],
  ['focus', '对焦与景深', '🔍'],
  ['lens', '镜头', '📷'],
  ['photo', '摄影质感', '🎞'],
  ['render', '渲染', '💎'],
  ['light_setup', '布光', '💡'],
  ['light_time', '时段光线', '🌅'],
  ['light_source', '光源', '🕯'],
  ['light_fx', '光效', '✨'],
  ['cast_count', '人数与主体', '👤'],
  ['age', '年龄', '🧒'],
  ['species', '种族特征', '🧝'],
  ['role', '职业身份', '🎖'],
  ['skin', '肤色与外貌', '🪞'],
  ['build', '体型', '📐'],
  ['bust', '胸型', '💗'],
  ['bodypart', '身体部位', '🧍'],
  ['stance', '基础姿势', '🧍'],
  ['sit_lie', '坐姿躺姿', '🛋'],
  ['hands', '手部动作', '✋'],
  ['holding', '手持物品', '📦'],
  ['motion', '移动与运动', '🏃'],
  ['combat', '战斗', '⚔'],
  ['interact', '互动动作', '🤝'],
  ['gaze', '视线与头部', '👀'],
  ['smile', '笑容', '😊'],
  ['mood', '情绪', '💭'],
  ['face_act', '口眼与神态', '😶'],
  ['hair_len', '发长', '💇'],
  ['hair_color', '发色', '🎨'],
  ['hair_style', '发型', '🎀'],
  ['hair_detail', '刘海与发丝', '🌬'],
  ['eye_color', '瞳色', '👁'],
  ['eye_shape', '眼型与眼神', '🔎'],
  ['face_feat', '妆容与五官', '💄'],
  ['kemono', '兽耳角翼尾', '🐾'],
  ['face_mark', '面部配饰与痕迹', '🩹'],
  ['top', '上衣', '👕'],
  ['dress', '裙装礼服', '👗'],
  ['bottom', '裤装', '👖'],
  ['uniform', '制服', '🎓'],
  ['ethnic', '和风与民族服饰', '👘'],
  ['outer', '外套', '🧥'],
  ['footwear', '鞋袜', '👟'],
  ['sleepwear', '泳装与睡衣', '👙'],
  ['cloth_detail', '服装细节', '🧵'],
  ['hair_acc', '发饰头饰', '🎗'],
  ['hat', '帽子', '🎩'],
  ['jewelry', '首饰', '💍'],
  ['wear_acc', '手套围巾与包', '👜'],
  ['weapon', '武器', '🗡'],
  ['indoor', '室内场景', '🏠'],
  ['school', '学校场景', '🏫'],
  ['city', '城市与建筑', '🏙'],
  ['nature', '自然场景', '🌲'],
  ['fantasy', '幻想场景', '🌌'],
  ['backdrop', '背景', '⬜'],
  ['season', '季节', '🍂'],
  ['weather_fx', '天气', '🌧'],
  ['sky_time', '时间与天空', '🌙'],
  ['food', '饮食', '🍱'],
  ['desk', '文具与电子', '💻'],
  ['home', '家居日用', '🛋'],
  ['play', '玩具乐器与运动', '🎮'],
  ['fest_prop', '节日与幻想道具', '🎁'],
  ['neg_quality', '负面·画质', '⛔'],
  ['neg_anatomy', '负面·人体', '⚠'],
  ['neg_text', '负面·文字水印', '🔤'],
  ['neg_frame', '负面·画面', '🚫'],
  ['text_hands', '文本·手势', '📝'],
  ['text_pose', '文本·姿势', '📝'],
  ['text_expr', '文本·表情视线', '📝'],
  ['text_scene', '文本·场景', '📝'],
  ['text_pair', '文本·互动', '📝'],
  ['text_cloth', '文本·服装', '📝'],
  ['text_light', '文本·光影', '📝']
];

const ARTIST_ANIME = new Set([
  'makoto shinkai', 'studio ghibli', 'kyoto animation', 'hayao miyazaki', 'satoshi kon', 'mamoru hosoda',
  'katsuhiro otomo', 'yoh yoshinari', 'kiyotaka oshiyama', 'yoshitoshi abe', 'yoshikazu yasuhiko',
  'leiji matsumoto', 'osamu tezuka'
]);
const ARTIST_MANGA = new Set([
  'tite kubo', 'masashi kishimoto', 'eiichiro oda', 'akira toriyama', 'rumiko takahashi', 'clamp',
  'takeshi obata', 'yusuke murata', 'kentaro miura', 'inio asano', 'taiyo matsumoto', 'naoki urasawa',
  'jiro taniguchi', 'hirohiko araki', 'tetsuya nomura', 'ken sugimori', 'hiro mashima', 'yasuhiro nightow',
  'go nagai', 'shotaro ishinomori', 'fujiko fujio', 'tsukasa hojo', 'takehiko inoue', 'q hayashida',
  'kousuke fujishima', 'kiyohiko azuma', 'keiichi arawi'
]);
const ARTIST_FINE = new Set([
  'alphonse mucha', 'yoshitaka amano', 'hiroshi nagai', 'yoshitomo nara', 'takashi murakami', 'hokusai',
  'anders zorn', 'john singer sargent', 'claude monet', 'vincent van gogh', 'gustav klimt', 'egon schiele',
  'rembrandt', 'caravaggio', 'norman rockwell', 'moebius', 'frank frazetta', 'boris vallejo'
]);

function classify(tag) {
  const en = norm(tag.en);
  const src = tag.cat;
  if (src.startsWith('nsfw_')) return src;

  if (src === 'style') {
    if (has(en, ['score_', 'masterpiece', 'best quality', 'highres', 'absurdres', 'very aesthetic', 'newest', 'year_', '4k', '8k', 'detailed', 'intricate'])) return 'quality';
    if (has(en, ['safe', 'sensitive', 'nsfw', 'explicit'])) return 'rating';
    if (has(en, ['coloring', 'flat color', 'cel shading', 'lineart', 'outline', 'screentone', 'monochrome', 'greyscale'])) return 'line_color';
    if (has(en, ['watercolor', 'oil painting', 'sketch', 'pixel art', 'digital painting', 'traditional', 'ink painting', 'gouache', 'vector', 'painterly', 'low poly', 'cg art'])) return 'medium';
    if (has(en, ['pastel', 'vivid', 'muted', 'contrast', 'saturated', 'desaturated'])) return 'palette';
    if (has(en, ['official art', 'game cg', 'promotional', 'concept art', 'illustration', 'light novel', 'visual novel'])) return 'worktype';
    return 'artstyle';
  }

  if (src === 'artist') {
    if (ARTIST_ANIME.has(en)) return 'artist_anime';
    if (ARTIST_MANGA.has(en)) return 'artist_manga';
    if (ARTIST_FINE.has(en)) return 'artist_fine';
    return 'artist_illust';
  }

  if (src === 'composition') {
    if (has(en, ['looking', 'facing viewer', 'pov'])) return 'gaze';
    if (has(en, ['solo', 'duo', 'group', 'multiple views', 'character sheet', 'reference sheet', 'comic panel', 'split screen', 'collage'])) return 'cast';
    if (has(en, ['from ', 'angle', 'view', 'dutch', 'straight-on', 'pov', 'over-the-shoulder', 'isometric', 'perspective', 'vanishing', 'aerial', 'top-down', 'eye level'])) return 'viewpoint';
    if (has(en, ['portrait', 'upper body', 'lower body', 'cowboy', 'full body', 'close-up', 'close framing', 'medium shot', 'wide shot', 'long shot', 'establishing', 'distant figure', 'full scene', 'scenery'])) return 'shot';
    return 'framing';
  }

  if (src === 'camera') {
    if (has(en, ['depth of field', 'bokeh', 'focus'])) return 'focus';
    if (has(en, ['lens', 'mm ', 'fisheye', 'anamorphic', 'tilt-shift', 'compression'])) return 'lens';
    if (has(en, ['render', 'ray tracing', 'hdr', 'tonemap', 'scattering', 'occlusion', 'illumination', 'reflection', 'cgi', '3d', 'octane', 'unreal', 'photoreal', 'hyperdetailed', 'posterized', 'color grading'])) return 'render';
    return 'photo';
  }

  if (src === 'lighting') {
    if (has(en, ['golden hour', 'blue hour', 'dawn', 'dusk', 'twilight', 'sunset', 'sunrise', 'moonlight', 'sunlight', 'overcast lighting'])) return 'light_time';
    if (has(en, ['candle', 'neon', 'spotlight', 'floodlight', 'strobe', 'firelight', 'city lights', 'window light', 'lamp', 'firework', 'aurora', 'lightning', 'practical', 'studio lighting', 'natural lighting'])) return 'light_source';
    if (has(en, ['rim', 'backlight', 'soft lighting', 'hard light', 'chiaroscuro', 'split lighting', 'butterfly', 'rembrandt', 'loop lighting', 'three point', 'key light', 'fill light', 'high key', 'low key', 'underlighting', 'top lighting', 'side lighting', 'frontal', 'silhouette lighting', 'studio'])) return 'light_setup';
    return 'light_fx';
  }

  if (src === 'base') {
    if (has(en, ['monster girl', 'catgirl', 'fox girl', 'elf', 'demon girl', 'angel', 'vampire', 'cyborg', 'mecha girl', 'animal ear', 'kemonomimi'])) return 'species';
    if (has(en, ['1girl', '1boy', '2girls', '2boys', '3girls', 'multiple girls', 'multiple boys', 'solo focus', 'male focus', 'female focus', 'couple', 'twins', 'siblings', 'androgynous']) || en === 'solo') return 'cast_count';
    if (has(en, ['child', 'teen', 'adult', 'elderly', 'mature'])) return 'age';
    if (has(en, ['skin', 'tan', 'freckle', 'tall']) || en === 'short') return 'skin';
    if (en === 'glasses') return 'face_mark';
    return 'role';
  }

  if (src === 'body') {
    if (has(en, ['breast', 'chest', 'buxom'])) return 'bust';
    if (has(en, ['petite', 'slender', 'curvy', 'muscular', 'chubby', 'toned', 'athletic', 'thin', 'skinny', 'plump', 'voluptuous', 'hourglass', 'pear', 'frame', 'height', 'figure', 'build'])) return 'build';
    return 'bodypart';
  }

  if (src === 'pose') {
    if (has(en, ['looking', 'head tilt', 'nodding', 'turning around'])) return 'gaze';
    if (en !== 'hugging knees' && has(en, ['hugging', 'kiss', 'holding hands', 'lap pillow'])) return 'interact';
    if (has(en, ['holding', 'carrying', 'drinking', 'eating', 'reading', 'writing', 'typing', 'playing instrument', 'selfie'])) return 'holding';
    if (has(en, ['fight', 'sword', 'spell', 'kick', 'punch', 'blocking', 'throwing'])) return 'combat';
    if (has(en, ['run', 'walk', 'jump', 'danc', 'crawl', 'climb', 'swim', 'float', 'fly', 'fall', 'spin', 'backflip', 'cartwheel', 'ski', 'skat', 'surf', 'driv', 'riding', 'yoga', 'push-up', 'sit-up', 'flex', 'skip', 'tiptoe', 'stretch'])) return 'motion';
    if (has(en, ['sit', 'lying', 'on back', 'on stomach', 'kneel', 'on one knee', 'squat', 'crouch', 'seiza', 'wariza', 'indian', 'sleep', 'collapsed', 'slumped', 'hugging knees', 'crossed legs', 'all fours'])) return 'sit_lie';
    if (has(en, ['hand', 'arm', 'peace', 'wav', 'point', 'salute', 'clap', 'finger', 'spread arms', 'covering', 'facepalm', 'victory', 'heart hands', 'shush', 'pocket'])) return 'hands';
    return 'stance';
  }

  if (src === 'expression') {
    if (has(en, ['smile', 'grin', 'laugh', 'giggl', 'chuckl', 'snicker', 'smirk'])) return 'smile';
    if (has(en, ['mouth', 'eye', 'wink', 'tongue', 'drool', 'sweat', 'shiver', 'trembl', 'brow', 'sigh', 'gasp', 'scream', 'shout', 'whisper', 'sing', 'hum', 'blush'])) return 'face_act';
    return 'mood';
  }

  if (src === 'hair' || src === 'extra' && has(en, ['hair', 'bald'])) {
    if (has(en, ['ribbon', 'hairband', 'ornament', 'clip', 'hairpin', 'flower', 'bow', 'scrunchie', 'headband', 'bandana'])) return 'hair_acc';
    if (en.endsWith(' hair') || has(en, ['blonde', 'brunette']) && !has(en, ['cut', 'bob'])) {
      if (has(en, ['long hair', 'short hair', 'medium hair', 'absurdly', 'chin-length', 'shoulder-length', 'waist-length', 'floor-length'])) return 'hair_len';
      if (!has(en, ['wavy', 'curly', 'straight', 'messy', 'wet', 'spiked', 'spiky', 'drill', 'layered', 'feathered', 'asymmetrical', 'floating', 'blown', 'spread', 'over '])) return 'hair_color';
    }
    if (has(en, ['long hair', 'short hair', 'medium hair', 'absurdly long', 'chin-length', 'shoulder-length', 'waist-length', 'floor-length'])) return 'hair_len';
    if (has(en, ['bangs', 'sidelock', 'ahoge', 'between eyes', 'messy', 'wet', 'blown', 'floating', 'intakes', 'flaps', 'over one eye', 'over shoulder', 'spread out', 'hair down'])) return 'hair_detail';
    return 'hair_style';
  }

  if (src === 'face' || (src === 'extra' && has(en, ['eyes', 'fangs', 'beard', 'whisker', 'tail', 'antler', 'ears']))) {
    if (has(en, [' eyes']) && !has(en, ['sharp eyes', 'empty eyes', 'glowing eyes', 'wide eyes', 'narrow eyes'])) return 'eye_color';
    if (has(en, ['heterochromia', 'pupils', 'tsurime', 'tareme', 'jitome', 'eyelash', 'gaze', 'squint', 'sharp eyes', 'empty eyes', 'glowing eyes', 'wide eyes', 'narrow eyes'])) return 'eye_shape';
    if (has(en, ['ear', 'horn', 'halo', 'wing', 'tail', 'antenna', 'feather', 'antler', 'whisker'])) return 'kemono';
    if (has(en, ['glass', 'goggle', 'monocle', 'mask', 'eyepatch', 'scar', 'bandaid', 'piercing', 'earring', 'tattoo', 'paint'])) return 'face_mark';
    return 'face_feat';
  }

  if (src === 'clothing' || src === 'extra') {
    if (en !== 'nightgown' && has(en, ['dress', 'gown', 'skirt', 'sundress', 'pinafore'])) return 'dress';
    if (has(en, ['kimono', 'yukata', 'hanfu', 'qipao', 'cheongsam', 'hakama', 'jinbei', 'haori', 'miko', 'chinese clothes', 'japanese clothes', 'geta', 'zori', 'tabi', 'obi'])) return 'ethnic';
    if (has(en, ['swimsuit', 'bikini', 'wetsuit', 'leotard', 'lingerie', 'babydoll', 'chemise', 'underwear', 'pajama', 'nightgown', 'bathrobe', 'garter']) || en === 'bra') return 'sleepwear';
    if (has(en, ['uniform', 'serafuku', 'sailor', 'gym uniform', 'maid outfit', 'nurse', 'military', 'police', 'waitress', 'flight attendant', 'chef', 'lab coat', 'office lady', 'jersey', 'blazer', 'jester', 'helmet', 'track suit', 'business suit']) || en === 'black suit' || en === 'suit' || en === 'maid') return 'uniform';
    if (has(en, ['boot', 'sneaker', 'shoe', 'sandal', 'heel', 'pump', 'loafer', 'mary jane', 'slipper', 'barefoot', 'sock', 'thighhigh', 'pantyhose', 'stocking', 'kneehigh', 'leg warmer', 'spats'])) return 'footwear';
    if (has(en, ['jacket', 'coat', 'raincoat', 'poncho', 'cape', 'cloak', 'parka', 'shawl', 'stole', 'feather boa', 'robe', 'hoodie'])) return 'outer';
    if (has(en, ['pants', 'jeans', 'shorts', 'trousers', 'leggings', 'bloomers', 'overall', 'romper', 'jumpsuit', 'bodysuit']) || en === 'denim') return 'bottom';
    if (has(en, ['shirt', 't-shirt', 'tank', 'camisole', 'crop', 'halter', 'tube', 'sweater', 'cardigan', 'vest', 'blouse', 'turtleneck', 'tunic', 'clothes'])) return 'top';
    if (has(en, ['glove', 'scarf', 'necktie', 'cravat', 'jewelry', 'thigh strap'])) return src === 'extra' && has(en, ['glove', 'scarf', 'necktie', 'cravat', 'jewelry']) ? 'wear_acc' : 'cloth_detail';
    if (has(en, ['sword', 'gun', 'rifle', 'axe', 'blade', 'weapon'])) return 'weapon';
    if (has(en, ['fire', 'bamboo', 'wine cup', 'brush', 'go board'])) return 'fest_prop';
    if (has(en, ['mermaid', 'robot', 'doll joint', 'mechanical', 'metal'])) return 'species';
    if (has(en, ['aqua eyes'])) return 'eye_color';
    return 'cloth_detail';
  }

  if (src === 'accessory') {
    if (has(en, ['hair', 'kanzashi', 'headdress', 'tiara', 'crown', 'maid headdress'])) return 'hair_acc';
    if (has(en, ['hat', 'beret', 'cap', 'fedora', 'visor', 'ear muff', 'nurse cap'])) return 'hat';
    if (has(en, ['sword', 'katana', 'dagger', 'staff', 'bow', 'quiver', 'pistol', 'rifle', 'spear', 'shield', 'wand', 'scepter', 'whip', 'chain'])) return 'weapon';
    if (has(en, ['necklace', 'choker', 'bracelet', 'ring', 'armlet', 'anklet', 'earring', 'brooch', 'pendant', 'watch', 'badge', 'jewelry'])) return 'jewelry';
    if (has(en, ['bag', 'backpack', 'handbag', 'pouch', 'purse', 'wallet', 'keychain', 'scarf', 'glove', 'belt', 'suspender', 'umbrella', 'fan', 'bandage', 'bandaid', 'armband', 'arm guard', 'knee pad', 'elbow', 'veil', 'headphone', 'earphone'])) return 'wear_acc';
    return 'wear_acc';
  }

  if (src === 'environment') {
    if (has(en, ['classroom', 'school', 'gymnasium', 'locker', 'infirmary', 'student council', 'club room', 'music room', 'art room', 'science lab', 'cafeteria', 'dormitory', 'swimming pool', 'poolside', 'sports field'])) return 'school';
    if (has(en, ['bedroom', 'library', 'cafe', 'kitchen', 'bathroom', 'living room', 'dining', 'hallway', 'attic', 'basement', 'office', 'laboratory', 'hospital', 'train interior', 'car interior', 'elevator', 'staircase', 'balcony', 'rooftop', 'window', 'ceiling', 'brick wall', 'wooden floor', 'tatami', 'castle hall', 'spaceship interior', 'indoors'])) return 'indoor';
    if (has(en, ['city', 'street', 'market', 'festival', 'shopping', 'station', 'airport', 'harbor', 'bridge', 'alley', 'crosswalk', 'skyscraper', 'industrial', 'factory', 'construction', 'amusement', 'ferris', 'aquarium', 'museum', 'cinema', 'bookstore', 'bakery', 'restaurant', 'inn', 'village', 'town', 'metropolis', 'park', 'shrine', 'temple', 'church', 'graveyard', 'castle', 'palace', 'tower', 'fortress', 'lighthouse', 'windmill', 'neon'])) return 'city';
    if (has(en, ['space', 'starry', 'night sky', 'nebula', 'moon surface', 'planet', 'galaxy', 'dimensional', 'floating island', 'magic', 'dungeon', 'crystal cave', 'cyberpunk', 'futuristic']) || en === 'sky' || en === 'clouds') return 'fantasy';
    if (has(en, ['forest', 'beach', 'mountain', 'desert', 'ruin', 'field', 'garden', 'greenhouse', 'courtyard', 'spring', 'onsen', 'bath', 'cliff', 'island', 'countryside', 'rice', 'vineyard', 'ocean', 'river', 'lake', 'waterfall', 'underwater', 'coral', 'deep sea', 'cave', 'camp', 'outdoors', 'snowy', 'volcano'])) return 'nature';
    return 'backdrop';
  }

  if (src === 'weather') {
    if (has(en, ['summer', 'winter', 'spring', 'autumn', 'rainy season', 'cherry', 'autumn leaves', 'falling leaves', 'petals'])) return 'season';
    if (has(en, ['night', 'day', 'dawn', 'dusk', 'sunset', 'sunrise', 'midnight', 'noon', 'starry', 'moon', 'rainbow', 'meteor', 'eclipse', 'sunbeam', 'firefl'])) return 'sky_time';
    return 'weather_fx';
  }

  if (src === 'props') {
    if (has(en, ['cup', 'teacup', 'mug', 'watermelon', 'ice cream', 'popsicle', 'water bottle', 'bread', 'cake', 'cookie', 'candy', 'chocolate', 'apple', 'orange', 'strawberry', 'banana', 'cherry', 'grape', 'lemon', 'peach', 'bento', 'onigiri', 'sushi', 'ramen', 'dango', 'taiyaki', 'bubble tea', 'juice', 'soda', 'wine', 'bottle', 'jar', 'teapot', 'kettle', 'rice cooker', 'frying', 'pot', 'chopstick', 'fork', 'spoon', 'knife', 'plate', 'bowl', 'picnic'])) return 'food';
    if (has(en, ['book', 'letter', 'envelope', 'notebook', 'pen', 'pencil', 'paintbrush', 'palette', 'chalk', 'blackboard', 'keyboard', 'mouse', 'monitor', 'television', 'radio', 'smartphone', 'laptop', 'camera', 'newspaper', 'magazine', 'poster', 'photograph', 'album', 'diary', 'map', 'globe'])) return 'desk';
    if (has(en, ['guitar', 'microphone', 'balloon', 'plush', 'doll', 'teddy', 'toy', 'puzzle', 'chess', 'playing card', 'dice', 'board game', 'controller', 'trophy', 'medal', 'ball', 'basketball', 'soccer', 'tennis', 'baseball', 'skipping', 'skateboard', 'bicycle', 'scooter', 'fishing', 'kite', 'origami', 'paper', 'pinwheel'])) return 'play';
    if (has(en, ['pumpkin', 'christmas', 'firework', 'sparkler', 'scroll', 'crystal', 'potion', 'treasure', 'lantern', 'hot air'])) return 'fest_prop';
    return 'home';
  }

  if (src === 'negative') {
    if (has(en, ['anatomy', 'finger', 'hand', 'limb', 'arm', 'leg', 'ear', 'feet', 'toe', 'teeth', 'eye', 'head', 'face', 'proportion', 'body', 'neck', 'disfigur', 'cross-eyed', 'ugly face'])) return 'neg_anatomy';
    if (has(en, ['watermark', 'text', 'signature', 'username', 'logo', 'patreon', 'artist name', 'web address', 'timestamp', 'dated', 'ui', 'subtitle', 'caption', 'stamp', 'speech'])) return 'neg_text';
    if (has(en, ['out of frame', 'composition', 'panel', 'comic', 'border', 'frame', 'letterboxed', 'censor', 'mosaic', 'nude', 'suggestive', 'duplicate', 'multiple'])) return 'neg_frame';
    return 'neg_quality';
  }

  if (src === 'text') {
    if (has(en, ['cinematic lighting', 'rim light', 'diffused light', 'golden hour', 'moonlight', 'neon', 'depth of field', 'bokeh', 'dust motes', 'shadow', 'silhouette', 'film grain', 'doorway', 'screen lighting'])) return 'text_light';
    if (has(en, ['dress', 'sweater', 'coat', 'ribbon', 'lace', 'clothes', 'scarf', 'skirt', 'hair tie', 'jewelry', 'bare feet', 'stockings', 'gloves', 'cape', 'uniform', 'apron'])) return 'text_cloth';
    if (has(en, ['other person', 'holding hands', 'embracing', 'carrying another', 'dancing together', 'whispering into', 'poking', 'sharing an umbrella', 'tie their hair', 'back to back', 'facing each other'])) return 'text_pair';
    if (has(en, ['smil', 'laugh', 'blush', 'pout', 'surprise', 'frown', 'staring', 'smirk', 'lip', 'tear', 'sleep', 'melanchol', 'expression', 'grin', 'determined', 'sleepy', 'gaze', 'looking', 'glancing', 'eyes', 'squint'])) return 'text_expr';
    if (has(en, ['street', 'snow', 'window', 'bus stop', 'field', 'grass', 'tree', 'bath', 'beach', 'rooftop', 'train', 'bed', 'kitchen', 'balcony', 'stairs', 'river', 'doorway', 'corridor', 'classroom', 'umbrella', 'rain'])) return 'text_scene';
    if (has(en, ['standing', 'sitting', 'lying', 'kneeling', 'walking', 'running', 'jumping', 'spinning', 'stretching', 'bending', 'crouching', 'leaning', 'tiptoe'])) return 'text_pose';
    return 'text_hands';
  }

  return '';
}


  window.PG_FINE_CATS = CATS.map(function (row) {
    return { id: row[0], name: row[1], icon: row[2] };
  });
  window.pgClassifyTag = classify;
})();
