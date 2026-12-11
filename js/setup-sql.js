/**
 * 生成可直接在 Supabase SQL Editor 一鍵執行的建表與安全策略 SQL
 * 會將管理員自設密鑰做 SQL 單引號轉義並以 bcrypt 雜湊保存
 */
export function buildSupabaseSetupSql(adminKey = 'mx-admin-2026') {
  const safeKey = (adminKey || 'mx-admin-2026').trim() || 'mx-admin-2026';
  const sqlEscapedKey = safeKey.replace(/'/g, "''");

  return `-- ============================================================
-- MX論壇 Supabase 資料庫建表與安全策略腳本
-- 執行方式：在 Supabase Dashboard -> SQL Editor -> New query 貼上並點 Run
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TABLE IF NOT EXISTS public.posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL CHECK (category IN ('general', 'study', 'confession', 'resources', 'help')),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 120),
  content text NOT NULL CHECK (char_length(trim(content)) BETWEEN 1 AND 10000),
  author_name text NOT NULL CHECK (char_length(trim(author_name)) BETWEEN 1 AND 32),
  author_avatar_seed text NOT NULL DEFAULT 'MX01',
  tags text[] NOT NULL DEFAULT '{}'::text[] CHECK (coalesce(array_length(tags, 1), 0) <= 5),
  likes_count integer NOT NULL DEFAULT 0 CHECK (likes_count >= 0),
  comments_count integer NOT NULL DEFAULT 0 CHECK (comments_count >= 0),
  is_pinned boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_posts_created_at ON public.posts (is_pinned DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_category ON public.posts (category, created_at DESC);

CREATE TABLE IF NOT EXISTS public.comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  parent_floor integer NULL CHECK (parent_floor IS NULL OR parent_floor > 0),
  content text NOT NULL CHECK (char_length(trim(content)) BETWEEN 1 AND 4000),
  author_name text NOT NULL CHECK (char_length(trim(author_name)) BETWEEN 1 AND 32),
  author_avatar_seed text NOT NULL DEFAULT 'MX01',
  is_op boolean NOT NULL DEFAULT false,
  likes_count integer NOT NULL DEFAULT 0 CHECK (likes_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_comments_post_id ON public.comments (post_id, created_at ASC);

CREATE TABLE IF NOT EXISTS public.post_likes (
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  client_id text NOT NULL CHECK (char_length(client_id) BETWEEN 8 AND 64),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, client_id)
);

CREATE TABLE IF NOT EXISTS public.comment_likes (
  comment_id uuid NOT NULL REFERENCES public.comments(id) ON DELETE CASCADE,
  client_id text NOT NULL CHECK (char_length(client_id) BETWEEN 8 AND 64),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (comment_id, client_id)
);

CREATE TABLE IF NOT EXISTS public.forum_settings (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.forum_settings (key, value)
VALUES (
  'admin_key_hash',
  extensions.crypt('${sqlEscapedKey}', extensions.gen_salt('bf'))
)
ON CONFLICT (key) DO UPDATE
SET value = EXCLUDED.value, updated_at = now();

CREATE OR REPLACE FUNCTION public.sync_post_comments_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.posts SET comments_count = comments_count + 1 WHERE id = NEW.post_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.posts SET comments_count = GREATEST(0, comments_count - 1) WHERE id = OLD.post_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_comments_count_insert ON public.comments;
CREATE TRIGGER trg_comments_count_insert
AFTER INSERT ON public.comments
FOR EACH ROW EXECUTE FUNCTION public.sync_post_comments_count();

DROP TRIGGER IF EXISTS trg_comments_count_delete ON public.comments;
CREATE TRIGGER trg_comments_count_delete
AFTER DELETE ON public.comments
FOR EACH ROW EXECUTE FUNCTION public.sync_post_comments_count();

ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comment_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "posts_public_read" ON public.posts;
CREATE POLICY "posts_public_read" ON public.posts
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "posts_public_insert" ON public.posts;
CREATE POLICY "posts_public_insert" ON public.posts
  FOR INSERT TO anon, authenticated
  WITH CHECK (is_pinned = false AND likes_count = 0 AND comments_count = 0);

DROP POLICY IF EXISTS "comments_public_read" ON public.comments;
CREATE POLICY "comments_public_read" ON public.comments
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "comments_public_insert" ON public.comments;
CREATE POLICY "comments_public_insert" ON public.comments
  FOR INSERT TO anon, authenticated
  WITH CHECK (likes_count = 0);

CREATE OR REPLACE FUNCTION public.toggle_post_like(p_post_id uuid, p_client_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_likes integer;
BEGIN
  IF char_length(coalesce(p_client_id, '')) < 8 THEN
    RAISE EXCEPTION 'Invalid client id';
  END IF;

  DELETE FROM public.post_likes WHERE post_id = p_post_id AND client_id = p_client_id;
  IF FOUND THEN
    UPDATE public.posts SET likes_count = GREATEST(0, likes_count - 1)
    WHERE id = p_post_id RETURNING likes_count INTO v_likes;
    RETURN jsonb_build_object('liked', false, 'likes_count', coalesce(v_likes, 0));
  ELSE
    INSERT INTO public.post_likes (post_id, client_id)
    VALUES (p_post_id, p_client_id) ON CONFLICT DO NOTHING;
    IF FOUND THEN
      UPDATE public.posts SET likes_count = likes_count + 1
      WHERE id = p_post_id RETURNING likes_count INTO v_likes;
    ELSE
      SELECT likes_count INTO v_likes FROM public.posts WHERE id = p_post_id;
    END IF;
    RETURN jsonb_build_object('liked', true, 'likes_count', coalesce(v_likes, 0));
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.toggle_comment_like(p_comment_id uuid, p_client_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_likes integer;
BEGIN
  IF char_length(coalesce(p_client_id, '')) < 8 THEN
    RAISE EXCEPTION 'Invalid client id';
  END IF;

  DELETE FROM public.comment_likes WHERE comment_id = p_comment_id AND client_id = p_client_id;
  IF FOUND THEN
    UPDATE public.comments SET likes_count = GREATEST(0, likes_count - 1)
    WHERE id = p_comment_id RETURNING likes_count INTO v_likes;
    RETURN jsonb_build_object('liked', false, 'likes_count', coalesce(v_likes, 0));
  ELSE
    INSERT INTO public.comment_likes (comment_id, client_id)
    VALUES (p_comment_id, p_client_id) ON CONFLICT DO NOTHING;
    IF FOUND THEN
      UPDATE public.comments SET likes_count = likes_count + 1
      WHERE id = p_comment_id RETURNING likes_count INTO v_likes;
    ELSE
      SELECT likes_count INTO v_likes FROM public.comments WHERE id = p_comment_id;
    END IF;
    RETURN jsonb_build_object('liked', true, 'likes_count', coalesce(v_likes, 0));
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_admin_key(p_key text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_hash text;
BEGIN
  SELECT value INTO v_hash FROM public.forum_settings WHERE key = 'admin_key_hash';
  IF v_hash IS NULL OR p_key IS NULL THEN RETURN false; END IF;
  RETURN extensions.crypt(p_key, v_hash) = v_hash;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_toggle_pin(p_key text, p_post_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_new_pinned boolean;
BEGIN
  IF NOT public.verify_admin_key(p_key) THEN
    RAISE EXCEPTION 'Unauthorized: invalid admin key';
  END IF;
  UPDATE public.posts SET is_pinned = NOT is_pinned
  WHERE id = p_post_id RETURNING is_pinned INTO v_new_pinned;
  RETURN coalesce(v_new_pinned, false);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_post(p_key text, p_post_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF NOT public.verify_admin_key(p_key) THEN
    RAISE EXCEPTION 'Unauthorized: invalid admin key';
  END IF;
  DELETE FROM public.posts WHERE id = p_post_id;
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_comment(p_key text, p_comment_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF NOT public.verify_admin_key(p_key) THEN
    RAISE EXCEPTION 'Unauthorized: invalid admin key';
  END IF;
  DELETE FROM public.comments WHERE id = p_comment_id;
  RETURN FOUND;
END;
$$;

GRANT EXECUTE ON FUNCTION public.toggle_post_like(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.toggle_comment_like(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_admin_key(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_toggle_pin(text, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_post(text, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_comment(text, uuid) TO anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'posts'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.posts;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'comments'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.comments;
  END IF;
END $$;

INSERT INTO public.posts (category, title, content, author_name, author_avatar_seed, tags, is_pinned)
SELECT
  'general',
  '歡迎來到 MX論壇！發帖與匿名交流指南',
  E'大家好！歡迎來到 **MX論壇** —— 屬於我們同學自己的自由交流空間。\\n\\n### 這裡可以做什麼？\\n- **完全免登入匿名發帖與回覆**：系統會自動為你配發隨機匿名代號（如 \`匿名同學 #A3F2\`），也可以隨時一鍵「換個馬甲」或填入自訂臨時暱稱。\\n- **五大主題板塊**：綜合吹水、學習交流、樹洞心事、資源分享、校園求助。\\n- **支援 Markdown 與圖片連結**：發帖支援粗體、清單、程式碼區塊與網路圖片預覽。\\n\\n> **社群公約**：匿名不代表沒有底線。請保持友善尊重，切勿進行人身攻擊、散播他人私隱或發佈違法內容。祝大家在這裡玩得開心、學習進步！',
  'MX 管理員',
  'MXAD',
  ARRAY['公告', '新手指南'],
  true
WHERE NOT EXISTS (SELECT 1 FROM public.posts);`;
}

export function buildConfigJsSnippet(supabaseUrl, supabaseAnonKey) {
  const safeUrl = (supabaseUrl || '').trim().replace(/'/g, "\\'");
  const safeKey = (supabaseAnonKey || '').trim().replace(/'/g, "\\'");
  return `window.MX_FORUM_CONFIG = {
  siteName: 'MX論壇',
  siteTagline: '同學們的匿名交流廣場',

  supabaseUrl: '${safeUrl}',
  supabaseAnonKey: '${safeKey}',

  postCooldownSeconds: 10,
  commentCooldownSeconds: 5,
};
`;
}
