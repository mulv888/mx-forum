/**
 * MX論壇 雲端設定檔
 * ============================================================
 * 如何開啟全班同學跨設備實時同步（免費、免信用卡，約 2 分鐘）：
 * 1. 前往 https://supabase.com 建立免費專案
 * 2. 在 Supabase SQL Editor 執行本倉庫中的 supabase/schema.sql
 * 3. 在 Supabase 左側 Project Settings -> API 複製 Project URL 與 anon public key
 * 4. 填入下方兩個欄位並提交（Commit），GitHub Pages 約 30 秒內自動生效！
 *
 * 留空時網站會自動以「本地示範模式」運行（方便預覽介面與功能）。
 */
window.MX_FORUM_CONFIG = {
  // 網站標題與副標
  siteName: 'MX論壇',
  siteTagline: '同學們的匿名交流廣場',

  // Supabase 連線設定（填入後即切換為全班實時同步模式）
  supabaseUrl: '',
  supabaseAnonKey: '',

  // 發帖冷卻秒數（防止刷屏）
  postCooldownSeconds: 10,
  commentCooldownSeconds: 5,
};
