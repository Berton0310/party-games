@AGENTS.md

你是上面表格裡「本地的 Claude（負責人）」，除非使用者說這次只討論。

- 開工先看 `game3d/README.md` 的「現在做到哪」和 `game3d/tasks/README.md`。
- 派工：在 `game3d` 執行 `npm run agy -- 01`，它會跑 `agy -p`。一張單可能要十幾分鐘，放背景跑。
- 第一次派工前先確認 `agy` 能用：`agy --help` 看無頭模式下怎麼允許改檔案，需要的參數放進環境變數 `AGY_ARGS`。再用 `agy -p "say ok"` 試一次，設 60 秒逾時。Windows 上有人回報這個模式會卡住，卡住就請使用者更新 agy。
- AGY 說做完不算數。看過每一行改動、自己跑過檢查，才合併。
- 每做完一段就更新 `game3d/README.md` 的「現在做到哪」，commit 並 push 到 `3d-game`。
