---
狀態: 可以派
可以改: 手機版/server.js
檢查: node --test game3d/tasks/02.test.mjs
分鐘: 15
---
# 02 手機版伺服器會被怪網址弄當

`手機版/server.js` 收到路徑是 `//` 的要求時，`new URL(req.url, 'http://x')` 會丟出錯誤，整個伺服器跟著關掉，全場斷線。

要做的事：

- 網頁要求（`http.createServer` 那段）和連線升級（`server.on('upgrade')` 那段）都要處理網址解析失敗：網頁回 400，升級直接關掉連線。
- 正常的網址行為不變。
- 不要加套件，不要整理其他程式。
