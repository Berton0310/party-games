# 遊戲的固定格式

一個遊戲一個資料夾，放進 `play/games/` 就會自動出現在選單，不用改別的檔。

```
games/doll/
  rules.mjs        規則。只算，不碰網路、畫面、時鐘
  rules.test.mjs   驗收測試，由負責人先寫好
  tv.js            電視畫面
```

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
  rules: ['一直點手機就往前走'],   // 電視上的規則，最多 4 句，每句 16 字以內
  teamRule: '全隊都到才算',       // 分隊時多顯示的一句
  hint: '一直點就前進',           // 手機上的一句話，12 字以內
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
| `result()` | `[{ side: id, score, text }]`。每一邊都要有，分數越大越好，同分就是同名次。`text` 是結算畫面的一句話，16 字以內 |

動作編號：0 站、1 跑、2 跳、3 定住、4 跌倒、5 歡呼、6 轉圈。

面向用弧度：0 面對電視前的人，`Math.PI / 2` 面向右邊。

## 手機面板

| 名稱 | 給玩家看 | 送回來 |
|---|---|---|
| `tap` | `{ color, big, small, mark }` | `{ k: 'tap', n, mark, age }`：點了幾下、當時畫面的 `mark`、看到這個 `mark` 幾毫秒 |
| `choice` | `{ title, options: [{ icon, label, color }], picked, locked }` | `{ k: 'pick', i }` |
| `info` | `{ big, small }` | 沒有 |

需要新的面板就加一個檔案，寫法看 `phone/panels/` 裡現有的。

## 檢查

```
node --test play/games/doll/rules.test.mjs    這個遊戲的規則
node --test play/core/contract.test.mjs       每個遊戲都要過的格式檢查
```
