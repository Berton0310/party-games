# 3D 版

## 怎麼跑

需要 Node.js 20 以上。Windows 直接點兩下 `試手機搖桿.bat`，或在這個資料夾執行：

```
npm install
npm start
```

會自動打開電視畫面，把視窗拖到電視上、按 F11 全螢幕，點一下開聲音，再用手機掃 QR code。手機和電腦要連同一個 Wi-Fi。Windows 跳出防火牆視窗時要按允許。

## 現在做到哪

- **現在是測試階段**：先把每個遊戲和角色各自做好，最後才合起來做關卡。總分、長柱子、頒獎、怎麼串關卡，都等那時候再談，現在不用為它們加東西。
- **打開就能挑遊戲玩**：掃碼加入 → 大廳 → 挑一個遊戲 → 各自或分隊（兩人以上才問）→ 示範 → 試玩 → 倒數 → 玩 → 回來再挑。房主可以隨時離開，換別的遊戲。最多 10 人。
- **整套流程先收著**：選好幾關、算總分、長柱子、頒獎都做好了，要看就執行 `npm start -- --full`。
- **地基**：自動流程、計分、分隊、手機遙控器、音效和音樂、特效、鏡頭。新遊戲照 `play/games/README.md` 放一個資料夾就會出現在選單。
- **遊戲**：木頭人，各自和分隊都能玩。
- **還沒試過**：真的手機、真的 Wi-Fi、真的電視喇叭。難度、秒數、懲罰輕重都要真人玩過再調。
- **下一步**：把木頭人改好、角色做好 → 使用者用真的手機試玩 → 逐個討論下一個遊戲怎麼玩、怎麼演，定案一個開一張單，做完單獨試玩 → 全部做好才談關卡。你畫我猜和詞庫由雲端的 Claude 在做。任務單 02 隨時可以派。

## 檔案

| 位置 | 內容 |
|---|---|
| `play/server.mjs` | 伺服器：網頁和連線，不管遊戲 |
| `play/core/` | 地基。`flow.mjs` 整套流程和選單、`single.mjs` 測試階段的挑一個玩、`room.mjs` 玩家、`score.mjs` 計分、`scenes.mjs` 場地、`tower.mjs` 長柱子、`podium.mjs` 頒獎台站位 |
| `play/games/` | 一個遊戲一個資料夾，格式看 `play/games/README.md` |
| `play/phone/` | 手機遙控器。`panels/` 一種按法一個檔，`feel.js` 震動和聲音 |
| `play/tv/` | 電視。`screen.js` 換場、`shows/` 大廳／長柱子／頒獎、`actors.js` 角色、`camera.js` 鏡頭、`fx.js` 特效、`sound.js` 音效音樂、`hud.js` 大字 |
| `play/host.html` | 測試台，開發時用：加電腦玩家、換場地、看延遲。網址在啟動時的黑色視窗裡 |
| `src/character.js` | 角色骨架和動作 |
| `src/toy.js` | 角色的材質：霧面、亮面、金屬、發光、果凍，整隻還是一個材質 |
| `src/mapkit.js`、`maps.js`、`maps2.js`、`hub.js` | 做地圖的工具、9 張地圖、大廳／舞台／頒獎台 |
| `assets/people/`、`play/faces/` | 25 個角色的模型和大頭照，已經做好，不用重建 |
| `tools/people.py`、`tools/sdf.py` | 角色怎麼做出來的，要改外型才需要。做法看下面「做角色」 |
| `tools/look.mjs` | 看全部角色：`npm run look` |
| `tools/dispatch.mjs`、`tasks/` | 派工給 AGY |

舊的，只有早期樣品在用，新程式不要引用：`src/` 的 `main.js`、`world.js`、`baked.js`、`scene_view.js`、`cast_view.js`、`_view.js`，`tools/` 其他的 `.py`，`assets/` 直接放著的檔，`畫質樣品.html`。

## 做角色

男生、女生各一副身體，造型在各自的身體上做。骨頭一樣，所以動作共用。不做別人的角色。

1. 在 `tools/people.py` 寫一個函式，第一行選 `as_boy()` 或 `as_girl()`，再加進最下面的 `CAST`。
2. 做模型。工具只要裝一次：`uv venv --python 3.13 .venv`，再 `uv pip install bpy==5.3.1`（約 360 MB）。然後 `.venv/Scripts/python tools/people.py 輸出資料夾 名字`，把 `p_名字.glb` 改名放進 `assets/people/`。
3. 名字加進 `play/core/scenes.mjs` 的 `CAST`，執行 `npm run look -- faces` 重拍大頭照。
4. `npm run look` 打開來看，每個動作都按一遍，背面也要看。

做的時候記得：電視上一個人大約 45 個像素高，先看輪廓和顏色，細節看不到。頭頂要有突出去的東西，背面也要認得出來，主色不要跟別人撞。一個 1.8 萬個三角形以內。

## 檢查

```
npm test        規則、流程、計分、格式，幾秒
npm run e2e     真的開伺服器跑：挑一個玩，還有整套流程的各自、分隊、10 支手機，同時跑，約一分多鐘
```

畫面好不好看、好不好玩，測試看不出來，要自己開來看。

## 已知限制

- 區網是 `http`，手機瀏覽器不給用搖晃感應，也不能防止螢幕自動變暗。要用到就得走 `https`。
- 公司或店家的 Wi-Fi 可能擋手機連電腦。備案是手機版用的 Cloudflare 通道，3D 版還沒接。
- 角色一個 1.1～1.8 萬個三角形，還沒做簡化版。電腦跑不順時先處理這個。
