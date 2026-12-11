/**
 * MX論壇 雲端設定檔
 * ============================================================
 * 已連線至專屬 Supabase 雲端資料庫，支援全班同學跨裝置免登入匿名實時交流。
 * 注意：此處使用的為 Supabase Publishable Key（可公開於前端），
 * 所有寫入限制、點讚防刷與管理員密鑰雜湊驗證均由伺服器端 RLS 與安全 RPC 保護。
 */
window.MX_FORUM_CONFIG = {
  // 網站標題與副標
  siteName: 'MX論壇',
  siteTagline: '同學們的匿名交流廣場',

  // Supabase 連線設定（全班實時同步）
  supabaseUrl: 'https://mmrckdergwmrdwaooszy.supabase.co',
  supabaseAnonKey: 'sb_publishable_FXEzprOj8oMdErGjuqMqvg_VdNjeygO',

  // 發帖冷卻秒數（防止刷屏）
  postCooldownSeconds: 10,
  commentCooldownSeconds: 5,
};
