# 班級網站

聯絡簿、公佈欄、課表、投票、缺交查詢（學生號碼牌＋密碼）、班級相簿，加上導師後台。每個班一份 Google 試算表，學生姓名、密碼、照片都只存在導師自己的試算表與雲端硬碟。

- 班級選單：https://ericson1617.github.io/class-site/
- 705 班：https://ericson1617.github.io/class-site/?c=705
- 導師後台：https://ericson1617.github.io/class-site/admin.html?c=705
- 示範（假資料）：https://ericson1617.github.io/class-site/?c=705&demo=1 （學生密碼 1234、相簿密碼 705、後台密碼 demo）

## 開通一個班（約 5 分鐘）
打開 `admin.html?c=班級代號`，照畫面 7 個步驟：新建 Google 試算表 → 擴充功能 → Apps Script → 貼上 `apps-script.gs` → 改 `ADMIN_PASSWORD` → 部署成「網頁應用程式」（執行身分：我；存取：所有人）→ 把網址貼回後台。
要讓學生網址乾淨（不帶 ?api=），把網址填進 `config.js` 的 `classes["班級代號"].api`。

## 檔案
- `index.html` 班級選單＋班級頁；`admin.html` 導師後台；`common.js` 共用與示範模式；`config.js` 各班設定；`timetable.js` 115-1 全校課表（由學校 PDF 轉出）；`apps-script.gs` 後台程式。
