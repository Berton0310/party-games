# 遊戲的固定格式

一個遊戲一個資料夾，放進 `play/games/` 就會自動出現在選單，不用改別的檔。木頭人（`doll/`）是範例。

```
games/doll/
  rules.mjs        規則。只算，不碰網路、畫面、時鐘
  rules.test.mjs   驗收測試，由負責人先寫好
  tv.js            電視畫面：示範、遊戲中的演出、音效、鏡頭
  cover.webp       選單上的圖，400×320，從遊戲畫面截
```

## 先記住：這是遊戲，不是網頁

- **電視演，手機按**。手機只是遙控器：大按鈕、一種底色、最多兩個字。不放遊戲畫面、角色、進度、名次、分數。例外：畫板，和只有這個人能看的東西。
- **不寫說明文字**。怎麼玩用 `demo()` 在場上演一遍：一個做對，一個做錯出糗，15 秒內。
- 字只用一兩個大字（`hud.slam('停！')`），馬上收掉。
- 開始、成功、失敗、時間快到，都要有動作、聲音、鏡頭或特效，而且在同一瞬間發生。
- 越少見的事越大聲。每個人每次都會發生的事，只給小回饋。
- 失敗要好笑，不要只是扣分。落後的人到最後都要有事做。

## 誰管什麼

| 誰 | 管 | 不管 |
|---|---|---|
| `core/` 地基 | 流程、倒數、分隊、名次換總分、連線 | 任何一個遊戲的規則 |
| `rules.mjs` | 這一關怎麼玩、什麼時候結束、每一邊幾分 | 總分、下一關、畫面 |
| `tv.js` | 把 `tv()` 的內容畫出來 | 判斷勝負 |
| `phone/panels/` 手機面板 | 收手指的動作、顯示資料 | 判斷對錯 |

遊戲之間不能互相引用。要共用的東西放 `core/`。

## rules.mjs

```js
export default {
  id: 'doll',                    // 跟資料夾同名
  name: '一二三木頭人',
  scene: 'doll',                 // core/scenes.mjs 裡的場地
  min: 1,                        // 最少幾人
  modes: ['solo', 'team'],       // 支援各自、分隊
  sec: 90,                       // 最久幾秒，超過一定要結束
  demo: 11,                      // 示範演幾秒，15 秒以內
  create({ sides, random }) { return new Game(...); }
};
```

`sides` 是 `[{ id, members: [玩家編號] }]`。各自玩時一個人就是一邊。`random()` 用法跟 `Math.random()` 一樣，要用傳進來的這個，測試才能重現。

## create 回傳的物件

| 名稱 | 說明 |
|---|---|
| `tick(dt)` | 每秒呼叫 60 次，`dt` 是秒。時間只能從這裡累加，不能用 `Date.now()`、`setTimeout` |
| `input(no, msg)` | 手機送來的操作。`msg` 是不能信的物件，欄位可能缺、可能是任何型別 |
| `drop(no)` | 這個人離開了，不會再回來。不能因為少了他就卡住 |
| `bot(no, dt)` | 電腦玩家的動作，每秒也呼叫 60 次 |
| `tv()` | 電視要畫的資料。能轉成 JSON，不放還沒公布的答案 |
| `phone(no)` | `{ panel: 'tap', ...資料 }`。只給這個人看得到的東西 |
| `poses()` | 選填。由遊戲決定角色站哪：`[[no, x, y, z, 面向, 動作], ...]`。沒寫就是用搖桿走路 |
| `events` | 陣列。發生什麼事就 push `{ k: '名稱', ... }`，地基會取走送給電視和手機 |
| `done` | `true` 就結束 |
| `result()` | `[{ side: id, score, text }]`。每一邊都要有，分數越大越好，同分就是同名次。`text` 是給測試和紀錄看的一句話，16 字以內，不會顯示 |

動作編號：0 站、1 跑、2 跳、3 定住、4 跌倒、5 歡呼、6 轉圈。

面向用弧度：0 面對電視前的人，`Math.PI / 2` 面向右邊。

## 手機面板

| 名稱 | 給玩家看 | 送回來 |
|---|---|---|
| `tap` | `{ color, big, mark, feel }`。整個畫面一顆按鈕，`big` 最多兩個字 | `{ k: 'tap', n, mark, age }`：點了幾下、當時畫面的 `mark`、看到這個 `mark` 幾毫秒 |
| `choice` | `{ title, options: [{ icon, label, color }], picked, locked }`。題目在電視上時 `title` 留空 | `{ k: 'pick', i }` |
| `walk` | 搖桿和跳，用走路的遊戲才需要 | 伺服器直接移動角色 |
| `info` | `{ big, small }`。都不給就顯示電視圖案，意思是抬頭看電視 | 沒有 |

`feel` 是手感，換了才會震動加出聲：`go`、`stop`、`bad`、`win`。

需要新的面板就加一個檔案，寫法看 `phone/panels/` 裡現有的。

## tv.js

```js
export default { make({ build, root, hud, actors, cam, fx, sound, flow }) {
  return {
    demo(t, dt) {},        // 示範，t 是演了幾秒。一定要有
    demoEnd() {},          // 示範演完或被跳過，把臨時演員收掉
    update(view, flow) {}, // view 是 rules.mjs 的 tv()
    event(e) {},           // rules.mjs push 的事件
    frame(dt, t) {},       // 每一格
    close() {}             // 離開這一關
  };
} };
```

除了 `demo`，其他都可以不寫。

| 工具 | 用來 |
|---|---|
| `build(k => ...)` | 在場上放東西，畫法看 `src/mapkit.js`。離開時自動清掉 |
| `actors` | `extra('dino')` 臨時演員、`prop(no, 東西)` 身上的道具、`note(no, 3)` 名字上的小字、`at(no)` 位置 |
| `cam` | `home()` 平常從哪裡看、`near()` 推近一個人、`shot()` 指定位置、`back()` 回去、`shake()` 晃一下 |
| `fx` | `burst()` 彩帶炸開、`dust()` 灰塵、`confetti()` 從天上掉 |
| `sound` | `play('caught')`、`music('run')`、`music('')` 停。名稱看 `tv/sound.js` |
| `hud` | `slam('衝！')` 大字、`pad('one', 'boba')` 教學用的手機和手指 |
| `tv/cues.js` | `cues()` 第幾秒做什麼、`path()` 第幾秒走到哪 |

位置、勝負都聽伺服器的，這裡只負責演。剩 10 秒的倒數、關卡名稱、暫停、結果和頒獎，地基已經做好了。

## 檢查

```
node --test play/games/doll/rules.test.mjs    這個遊戲的規則
node --test play/core/contract.test.mjs       每個遊戲都要過的格式檢查
```
