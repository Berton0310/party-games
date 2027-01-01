// 綽號用的詞。前半是特色，三個字，跟著頭；後半是稱呼，兩個字，跟著身體。合起來像「沒睡飽新娘」
// 規矩：都要有圖，只放舊電腦也畫得出來的表情符號；長相只寫怪物才有的東西，不寫胖瘦、高矮、牙齒、鼻子、禿頭這種會拿來笑家人的
const list = s => s.trim().split(/\s+/).map(x => { const i = x.search(/[^\u4e00-\u9fff]/); return [x.slice(0, i), x.slice(i)]; });
// 習慣：每隻怪物都說得通，看長相看不出來
const habits = list(`愛放屁💨 沒睡飽😴 愛遲到⏰ 講不停💬 怕打雷⚡ 愛唱歌🎵 愛跳舞💃 愛吃糖🍬 愛偷笑🤭 哭不停😭 怕洗澡🛁 怕打針💉 愛作夢💭 愛拍照📷 躲貓貓🙈 忘帶傘☂️ 怕毛蟲🐛 愛買菜🛒 打噴嚏🤧 滑手機📱 肚子餓🍚 想回家🏠 不吃菜🥦 找鑰匙🔑 愛釣魚🎣 翻跟斗🤸 搶遙控📺 愛喝湯🍲`);
// 長相：第幾個頭用第幾行，順序跟 monsters.js 的 HEADS 一樣
const looks = [`大眼睛👁️ 收訊好📶 愛眨眼😉`, `三隻眼👀 看很遠🔭 眼睛多👓`, `長牛角🐂 愛生氣😡 愛吃辣🌶️`, `長耳朵🐰 吃蘿蔔🥕 順風耳👂`, `香菇頭🍄 戴帽子🎩 躲太陽🌞`, `毛茸茸🐻 沒梳頭💇 怕剪髮✂️`, `水滴頭💧 濕答答💦 愛流汗😅`, `螃蟹臉🦀 曬紅紅☀️ 橫著走↔️`].map(list);
// 稱呼：第幾個身體適合叫什麼，順序跟 BODIES 一樣；others 是誰都可以叫的
const titles = [`廚師🍳 國王👑 老闆💼`, `司機🚌 寶寶👶 農夫🚜`, `教練🏅 超人💪 警察👮`, `公主👸 新娘👰 歌手🎤`, `明星🌟 舞王🕺 同學🎒`, `老師📚 木匠🔨 主任📋`, `船長⚓ 醫生💊 阿嬤👵`, `郵差📮 偵探🔍 阿公👴`].map(list), others = list(`班長📣 隊長🚩 阿姨👜 王子🤴`);
const words = L => L.map(x => x[0]);
export const HABITS = words(habits), LOOKS = looks.map(words), FITS = titles.map(words), TITLES = [...FITS.flat(), ...words(others)];
export const WORDS = Object.fromEntries([...habits, ...looks.flat(), ...titles.flat(), ...others]);      // 詞 → 圖
