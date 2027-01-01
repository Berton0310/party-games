# 3D 版

## 怎麼跑

需要 Node.js 20 以上。Windows 直接點兩下 `試手機搖桿.bat`，或在這個資料夾執行：

```
npm install
npm start
```

會自動打開電視畫面，把視窗拖到電視上、按 F11 全螢幕，點一下開聲音，再用手機掃 QR code。手機和電腦要連同一個 Wi-Fi。Windows 跳出防火牆視窗時要按允許。

## 現在做到哪

- **能玩一整套**：掃碼加入 → 大廳跑跳 → 選玩法和關卡 → 選邊站（分隊）→ 示範 → 倒數 → 玩 → 長柱子 → 頒獎 → 再玩。最多 10 人，不用主持。
- **地基**：自動流程、計分、分隊、手機遙控器、音效和音樂、特效、鏡頭。新遊戲照 `play/games/README.md` 放一個資料夾就會出現在選單。
- **遊戲**：木頭人，各自和分隊都能玩。
- **還沒試過**：真的手機、真的 Wi-Fi、真的電視喇叭。難度、秒數、懲罰輕重都要真人玩過再調。
- **下一步**：使用者用真的手機試玩木頭人 → 逐個討論下一個遊戲怎麼玩、怎麼演 → 定案一個開一張單。任務單 01、02 隨時可以派。

## 檔案

| 位置 | 內容 |
|---|---|
| `play/server.mjs` | 伺服器：網頁和連線，不管遊戲 |
| `play/core/` | 地基。`flow.mjs` 流程和選單、`room.mjs` 玩家、`score.mjs` 計分、`scenes.mjs` 場地、`tower.mjs` 長柱子、`podium.mjs` 頒獎台站位 |
| `play/games/` | 一個遊戲一個資料夾，格式看 `play/games/README.md` |
| `play/phone/` | 手機遙控器。`panels/` 一種按法一個檔，`feel.js` 震動和聲音 |
| `play/tv/` | 電視。`screen.js` 換場、`shows/` 大廳／長柱子／頒獎、`actors.js` 角色、`camera.js` 鏡頭、`fx.js` 特效、`sound.js` 音效音樂、`hud.js` 大字 |
| `play/host.html` | 測試台，開發時用：加電腦玩家、換場地、看延遲。網址在啟動時的黑色視窗裡 |
| `src/character.js` | 角色骨架和動作 |
| `src/mapkit.js`、`maps.js`、`maps2.js`、`hub.js` | 做地圖的工具、9 張地圖、大廳／舞台／頒獎台 |
| `assets/people/` | 12 個角色，已經做好，不用重建 |
| `tools/people.py`、`tools/sdf.py` | 角色怎麼做出來的。要改外型才需要，要裝 `bpy`、`numpy` |
| `tools/dispatch.mjs`、`tasks/` | 派工給 AGY |

舊的，只有早期樣品在用，新程式不要引用：`src/` 的 `main.js`、`world.js`、`baked.js`、`scene_view.js`、`cast_view.js`、`_view.js`，`tools/` 其他的 `.py`，`assets/` 直接放著的檔，`畫質樣品.html`。

## 檢查

```
npm test        規則、流程、計分、格式，幾秒
npm run e2e     真的開伺服器，從大廳跑到頒獎，各自、分隊、10 支手機同時跑，約一分多鐘
```

畫面好不好看、好不好玩，測試看不出來，要自己開來看。

## 已知限制

- 區網是 `http`，手機瀏覽器不給用搖晃感應，也不能防止螢幕自動變暗。要用到就得走 `https`。
- 公司或店家的 Wi-Fi 可能擋手機連電腦。備案是手機版用的 Cloudflare 通道，3D 版還沒接。
- 角色一個 1.1～1.8 萬個三角形，還沒做簡化版。電腦跑不順時先處理這個。
