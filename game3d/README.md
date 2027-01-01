# 3D 版

## 怎麼跑

需要 Node.js 20 以上。Windows 直接點兩下 `試手機搖桿.bat`，或在這個資料夾執行：

```
npm install
npm start
```

會自動打開主持台。按「開大螢幕」，再用手機掃 QR code。手機和電腦要連同一個 Wi-Fi。Windows 跳出防火牆視窗時要按允許。

## 現在做到哪

- **能動**：手機選角色、搖桿走路、跳、手指畫圖同步到大螢幕、主持台換場地、加電腦玩家、移除玩家、斷線接回。
- **還沒有**：任何一個遊戲的規則、計分、頒獎、聲音。
- **還沒試過**：真的手機、真的 Wi-Fi、使用者的電腦跑不跑得順。主持台會顯示每秒幾張和每支手機的延遲，先看這兩個數字。
- **下一步**：使用者試搖桿 → 派任務單 01、02 → 規則定案後做底座和木頭人。

## 檔案

| 位置 | 內容 |
|---|---|
| `play/server.mjs` | 伺服器：網頁、連線、每秒更新 60 次 |
| `play/room.mjs` | 玩家、走路、跳、推擠、畫布。不碰網路，可以單獨測試 |
| `play/scenes.mjs` | 每個場地哪裡能站 |
| `play/screen.js` | 大螢幕 |
| `play/host.html`、`play/phone.html` | 主持台、手機 |
| `src/character.js` | 角色骨架和動作 |
| `src/mapkit.js`、`maps.js`、`maps2.js`、`hub.js` | 做地圖的工具、9 張地圖、大廳／舞台／頒獎台 |
| `assets/people/` | 12 個角色，已經做好，不用重建 |
| `tools/people.py`、`tools/sdf.py` | 角色怎麼做出來的。要改外型才需要，要裝 `bpy`、`numpy` |
| `tools/dispatch.mjs`、`tasks/` | 派工給 AGY |

舊的，只有早期樣品在用，新程式不要引用：`src/` 的 `main.js`、`world.js`、`baked.js`、`scene_view.js`、`cast_view.js`、`_view.js`，`tools/` 其他的 `.py`，`assets/` 直接放著的檔，`畫質樣品.html`。

## 檢查

```
npm test        走路、跳、畫圖、斷線的規則
npm run e2e     開瀏覽器整套試一次，要先裝 Playwright
```

## 已知限制

- 區網是 `http`，手機瀏覽器不給用搖晃感應，也不能防止螢幕自動變暗。要用到就得走 `https`。
- 公司或店家的 Wi-Fi 可能擋手機連電腦。備案是手機版用的 Cloudflare 通道，3D 版還沒接。
- 角色一個 1.1～1.8 萬個三角形，還沒做簡化版。電腦跑不順時先處理這個。
