# MX論壇

> 專為同學打造的免登入匿名交流論壇，部署於 GitHub Pages，搭配免費 Supabase 資料庫實現跨裝置實時同步。

線上網址：**https://mulv888.github.io/mx-forum/**

## 功能特色

- **後端強制人機驗證門禁**：首次進入首頁需通過由 Supabase Edge Function 即時繪製的防爬蟲矢量圖形驗證碼（不含 `<text>` 文字節點）；通過後核發 2 小時有效通行憑證，資料庫同時鎖死未驗證的直接讀寫請求。
- **免登入匿名發帖與回覆**：系統自動配發隨機匿名代號（如 `匿名同學 #A3F2`），支援一鍵「換個馬甲」、自訂臨時暱稱，以及單次「完全匿名」模式。
- **五大討論板塊**：綜合吹水、學習交流、樹洞心事、資源分享、校園求助。
- **點讚、搜尋與多維排序**：支援全文搜尋、標籤篩選、最新發布／熱門討論／最多點讚／最多回覆排序，以及樓層回覆（`#1`、`#2` 跳轉）。
- **Markdown 排版與圖片連結**：內建編輯／預覽切換、快捷排版工具列、程式碼複製與圖片燈箱預覽，並嚴格防範 XSS。
- **安全管理員模式**：管理員密鑰以 `bcrypt` 雜湊儲存在 Supabase 私密資料表中，**絕不寫在公開原始碼內**；驗證後可置頂公告、刪除不當帖子與評論。
- **深色／淺色模式 & 手機自適應**：自動跟隨系統主題，電腦與手機皆流暢好用。

---

## 2 分鐘開啟全班跨裝置實時同步（Supabase 免費方案）

由於 GitHub Pages 屬於靜態網站託管，在未填入雲端設定前，論壇會自動以**本地示範模式**運行（方便預覽介面與功能）。按照以下 3 步即可完全免費開通全班實時聯機（免綁信用卡）：

### 步驟 1：建立免費 Supabase 專案
1. 前往 [Supabase](https://supabase.com/dashboard/projects) 並使用 GitHub 帳號登入。
2. 點擊 **New project**，輸入專案名稱（例如 `mx-forum`），地區建議選擇 **Singapore** 或 **Tokyo**，建立後等候約 1 分鐘。

### 步驟 2：執行建表與安全策略 SQL
1. 打開你的 Supabase 專案，點左側選單 **SQL Editor → New query**。
2. 複製本倉庫中的 [`supabase/schema.sql`](./supabase/schema.sql)（或直接在網站右上角點「示範模式 · 配置雲端」，在網頁精靈中自訂管理員密鑰並一鍵複製 SQL）。
3. **修改管理員密鑰**：在 SQL 中將 `'mx-admin-2026'` 改成你自己的私密管理員密碼。
4. 點擊 **Run** 執行完成。

### 步驟 3：填入 `config.js` 即可全班生效
1. 在 Supabase 左側點 **Project Settings → API**，複製：
   - **Project URL**（例如 `https://xxxxxxxxxxxx.supabase.co`）
   - **anon public** 金鑰
2. 打開 GitHub 上的 [`config.js`](https://github.com/mulv888/mx-forum/edit/main/config.js)，填入 `supabaseUrl` 與 `supabaseAnonKey` 並 Commit：

```js
window.MX_FORUM_CONFIG = {
  siteName: 'MX論壇',
  siteTagline: '同學們的匿名交流廣場',

  supabaseUrl: 'https://你的專案ID.supabase.co',
  supabaseAnonKey: '你的_anon_public_key',

  postCooldownSeconds: 10,
  commentCooldownSeconds: 5,
};
```

3. 等待約 30 秒，重新整理 **https://mulv888.github.io/mx-forum/**，右上角顯示綠色 **「實時聯機中」** 即完成！

---

## 日常管理：如何更改管理員密鑰？

在 Supabase 的 **SQL Editor** 執行以下指令即可隨時更新密鑰：

```sql
UPDATE private.forum_settings
SET value = extensions.crypt('你的新管理員密鑰', extensions.gen_salt('bf')),
    updated_at = now()
WHERE key = 'admin_key_hash';
```
