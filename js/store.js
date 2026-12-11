import {
  createInitialDemoData,
  DEMO_ADMIN_KEY,
  generateAnonCode,
  generateClientId,
} from './constants.js';

const KEYS = {
  CLIENT_ID: 'mx_forum_client_id',
  IDENTITY: 'mx_forum_identity',
  MY_POSTS: 'mx_forum_my_posts',
  LIKED_POSTS: 'mx_forum_liked_posts',
  LIKED_COMMENTS: 'mx_forum_liked_comments',
  DEMO_DATA: 'mx_forum_demo_data_v1',
  CLOUD_OVERRIDE: 'mx_forum_cloud_override',
  THEME: 'mx_forum_theme',
  LAST_POST_AT: 'mx_forum_last_post_at',
  LAST_COMMENT_AT: 'mx_forum_last_comment_at',
};

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 忽略隱私模式或配額限制
  }
}

/**
 * 載入 Supabase SDK（優先使用已載入的全域 UMD，否則動態載入 ESM CDN）
 */
async function loadSupabaseCreateClient() {
  if (window.supabase && typeof window.supabase.createClient === 'function') {
    return window.supabase.createClient;
  }
  const mod = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  return mod.createClient;
}

export class ForumStore {
  constructor() {
    this.mode = 'demo'; // 'cloud' | 'demo'
    this.configSource = 'none'; // 'config.js' | 'local-override' | 'none'
    this.client = null;
    this.realtimeChannel = null;
    this.connectionError = null;
    this.supabaseUrl = '';
    this.supabaseAnonKey = '';

    this.clientId = this._ensureClientId();
    this.identity = this._ensureIdentity();
    this.likedPosts = new Set(readJson(KEYS.LIKED_POSTS, []));
    this.likedComments = new Set(readJson(KEYS.LIKED_COMMENTS, []));
    this.myPostIds = new Set(readJson(KEYS.MY_POSTS, []));
    this.adminKey = null;
  }

  _ensureClientId() {
    let id = localStorage.getItem(KEYS.CLIENT_ID);
    if (!id || id.length < 8) {
      id = generateClientId();
      try {
        localStorage.setItem(KEYS.CLIENT_ID, id);
      } catch {}
    }
    return id;
  }

  _ensureIdentity() {
    const saved = readJson(KEYS.IDENTITY, null);
    if (saved && saved.anonCode) {
      return {
        anonCode: saved.anonCode,
        customNickname: saved.customNickname || '',
      };
    }
    const fresh = { anonCode: generateAnonCode(), customNickname: '' };
    writeJson(KEYS.IDENTITY, fresh);
    return fresh;
  }

  rerollIdentity() {
    this.identity = {
      anonCode: generateAnonCode(),
      customNickname: '',
    };
    writeJson(KEYS.IDENTITY, this.identity);
    return this.identity;
  }

  setCustomNickname(name) {
    this.identity = {
      ...this.identity,
      customNickname: (name || '').trim().slice(0, 24),
    };
    writeJson(KEYS.IDENTITY, this.identity);
    return this.identity;
  }

  getDisplayAuthor(overrideName = '', forcePureAnon = false) {
    if (forcePureAnon) {
      const tempCode = generateAnonCode();
      return {
        author_name: `匿名同學 #${tempCode}`,
        author_avatar_seed: tempCode,
      };
    }
    const trimmed = (overrideName || '').trim().slice(0, 24);
    if (trimmed) {
      return {
        author_name: trimmed,
        author_avatar_seed: this.identity.anonCode,
      };
    }
    if (this.identity.customNickname) {
      return {
        author_name: this.identity.customNickname,
        author_avatar_seed: this.identity.anonCode,
      };
    }
    return {
      author_name: `匿名同學 #${this.identity.anonCode}`,
      author_avatar_seed: this.identity.anonCode,
    };
  }

  markMyPost(postId) {
    if (!postId) return;
    this.myPostIds.add(postId);
    writeJson(KEYS.MY_POSTS, Array.from(this.myPostIds).slice(-200));
  }

  isMyPost(postId) {
    return this.myPostIds.has(postId);
  }

  isPostLiked(postId) {
    return this.likedPosts.has(postId);
  }

  isCommentLiked(commentId) {
    return this.likedComments.has(commentId);
  }

  getCooldownRemaining(type) {
    const cfg = window.MX_FORUM_CONFIG || {};
    const limitSec =
      type === 'post'
        ? Number(cfg.postCooldownSeconds ?? 10)
        : Number(cfg.commentCooldownSeconds ?? 5);
    const key = type === 'post' ? KEYS.LAST_POST_AT : KEYS.LAST_COMMENT_AT;
    const last = Number(localStorage.getItem(key) || 0);
    if (!last) return 0;
    const elapsed = (Date.now() - last) / 1000;
    return elapsed < limitSec ? Math.ceil(limitSec - elapsed) : 0;
  }

  recordActionTimestamp(type) {
    const key = type === 'post' ? KEYS.LAST_POST_AT : KEYS.LAST_COMMENT_AT;
    try {
      localStorage.setItem(key, String(Date.now()));
    } catch {}
  }

  getResolvedCloudConfig() {
    const fileCfg = window.MX_FORUM_CONFIG || {};
    const fileUrl = (fileCfg.supabaseUrl || '').trim();
    const fileKey = (fileCfg.supabaseAnonKey || '').trim();
    if (fileUrl && fileKey) {
      return { url: fileUrl, key: fileKey, source: 'config.js' };
    }
    const localCfg = readJson(KEYS.CLOUD_OVERRIDE, null);
    if (localCfg && localCfg.url && localCfg.key) {
      return { url: localCfg.url.trim(), key: localCfg.key.trim(), source: 'local-override' };
    }
    return { url: '', key: '', source: 'none' };
  }

  async init() {
    this.connectionError = null;
    this.disconnectRealtime();
    const resolved = this.getResolvedCloudConfig();
    this.supabaseUrl = resolved.url;
    this.supabaseAnonKey = resolved.key;
    this.configSource = resolved.source;

    if (!resolved.url || !resolved.key) {
      this.mode = 'demo';
      this.client = null;
      this._ensureDemoData();
      return { mode: 'demo' };
    }

    try {
      const createClient = await loadSupabaseCreateClient();
      const client = createClient(resolved.url, resolved.key, {
        auth: { persistSession: false, autoRefreshToken: false },
      });

      // 輕量驗證資料庫連線與 posts 資料表是否已建立
      const { error } = await client
        .from('posts')
        .select('id', { count: 'exact', head: true });

      if (error) {
        throw error;
      }

      this.client = client;
      this.mode = 'cloud';
      return { mode: 'cloud' };
    } catch (err) {
      this.mode = 'demo';
      this.client = null;
      this.connectionError = err?.message || '無法連線至 Supabase 資料庫';
      this._ensureDemoData();
      return { mode: 'demo', error: this.connectionError };
    }
  }

  async testAndSaveCloudOverride(url, anonKey) {
    const cleanUrl = (url || '').trim().replace(/\/+$/, '');
    const cleanKey = (anonKey || '').trim();
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(cleanUrl) && !/^https?:\/\/.+/i.test(cleanUrl)) {
      throw new Error('請輸入正確的 Supabase Project URL（例如 https://xxxxx.supabase.co）');
    }
    if (cleanKey.length < 20) {
      throw new Error('請輸入有效的 Supabase anon public key');
    }

    const createClient = await loadSupabaseCreateClient();
    const testClient = createClient(cleanUrl, cleanKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { error } = await testClient
      .from('posts')
      .select('id', { count: 'exact', head: true });

    if (error) {
      if (String(error.message || '').includes('does not exist') || error.code === '42P01') {
        throw new Error('已連線到 Supabase，但找不到 posts 資料表！請先到 SQL Editor 執行建表腳本。');
      }
      throw new Error(`連線驗證失敗：${error.message || '請檢查 URL 與 anon key'}`);
    }

    writeJson(KEYS.CLOUD_OVERRIDE, { url: cleanUrl, key: cleanKey });
    this.adminKey = null;
    await this.init();
    return true;
  }

  async clearCloudOverride() {
    try {
      localStorage.removeItem(KEYS.CLOUD_OVERRIDE);
    } catch {}
    this.adminKey = null;
    await this.init();
  }

  subscribeRealtime(handlers) {
    this.disconnectRealtime();
    if (this.mode !== 'cloud' || !this.client) return;

    this.realtimeChannel = this.client
      .channel('mx-forum-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'posts' },
        (payload) => handlers?.onPostChange?.(payload)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'comments' },
        (payload) => handlers?.onCommentChange?.(payload)
      )
      .subscribe();
  }

  disconnectRealtime() {
    if (this.realtimeChannel && this.client) {
      try {
        this.client.removeChannel(this.realtimeChannel);
      } catch {}
    }
    this.realtimeChannel = null;
  }

  // ==================== Demo Storage ====================

  _ensureDemoData() {
    const existing = readJson(KEYS.DEMO_DATA, null);
    if (!existing || !Array.isArray(existing.posts) || !Array.isArray(existing.comments)) {
      const fresh = createInitialDemoData();
      writeJson(KEYS.DEMO_DATA, fresh);
      return fresh;
    }
    return existing;
  }

  _saveDemoData(data) {
    writeJson(KEYS.DEMO_DATA, data);
  }

  resetDemoData() {
    const fresh = createInitialDemoData();
    this._saveDemoData(fresh);
    return fresh;
  }

  // ==================== CRUD API ====================

  async fetchPosts() {
    if (this.mode === 'cloud' && this.client) {
      const { data, error } = await this.client
        .from('posts')
        .select('*')
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) throw new Error(error.message || '讀取帖子失敗');
      return data || [];
    }

    const demo = this._ensureDemoData();
    return [...demo.posts].sort((a, b) => {
      if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
      return new Date(b.created_at) - new Date(a.created_at);
    });
  }

  async fetchComments(postId) {
    if (this.mode === 'cloud' && this.client) {
      const { data, error } = await this.client
        .from('comments')
        .select('*')
        .eq('post_id', postId)
        .order('created_at', { ascending: true })
        .limit(500);
      if (error) throw new Error(error.message || '讀取評論失敗');
      return data || [];
    }

    const demo = this._ensureDemoData();
    return demo.comments
      .filter((c) => c.post_id === postId)
      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  }

  async createPost({ category, title, content, nickname, forcePureAnon, tags }) {
    const cleanTitle = (title || '').trim();
    const cleanContent = (content || '').trim();
    if (!cleanTitle || cleanTitle.length > 120) {
      throw new Error('標題需為 1 至 120 字');
    }
    if (!cleanContent || cleanContent.length > 10000) {
      throw new Error('內容需為 1 至 10000 字');
    }

    const author = this.getDisplayAuthor(nickname, forcePureAnon);
    const cleanTags = Array.from(
      new Set(
        (tags || [])
          .map((t) => String(t).trim().replace(/^#/, '').slice(0, 16))
          .filter(Boolean)
      )
    ).slice(0, 5);

    const payload = {
      category,
      title: cleanTitle,
      content: cleanContent,
      author_name: author.author_name,
      author_avatar_seed: author.author_avatar_seed,
      tags: cleanTags,
      likes_count: 0,
      comments_count: 0,
      is_pinned: false,
    };

    if (this.mode === 'cloud' && this.client) {
      const { data, error } = await this.client
        .from('posts')
        .insert(payload)
        .select('*')
        .single();
      if (error) throw new Error(error.message || '發佈帖子失敗');
      this.markMyPost(data.id);
      this.recordActionTimestamp('post');
      return data;
    }

    const demo = this._ensureDemoData();
    const created = {
      ...payload,
      id: `demo-post-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      created_at: new Date().toISOString(),
    };
    demo.posts.unshift(created);
    this._saveDemoData(demo);
    this.markMyPost(created.id);
    this.recordActionTimestamp('post');
    return created;
  }

  async createComment({ postId, content, nickname, forcePureAnon, parentFloor, showAsOp }) {
    const cleanContent = (content || '').trim();
    if (!cleanContent || cleanContent.length > 4000) {
      throw new Error('回覆內容需為 1 至 4000 字');
    }

    const author = this.getDisplayAuthor(nickname, forcePureAnon);
    const isOp = Boolean(showAsOp && this.isMyPost(postId));

    const payload = {
      post_id: postId,
      parent_floor: parentFloor ? Number(parentFloor) : null,
      content: cleanContent,
      author_name: author.author_name,
      author_avatar_seed: author.author_avatar_seed,
      is_op: isOp,
      likes_count: 0,
    };

    if (this.mode === 'cloud' && this.client) {
      const { data, error } = await this.client
        .from('comments')
        .insert(payload)
        .select('*')
        .single();
      if (error) throw new Error(error.message || '發佈回覆失敗');
      this.recordActionTimestamp('comment');
      return data;
    }

    const demo = this._ensureDemoData();
    const created = {
      ...payload,
      id: `demo-c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      created_at: new Date().toISOString(),
    };
    demo.comments.push(created);
    const targetPost = demo.posts.find((p) => p.id === postId);
    if (targetPost) {
      targetPost.comments_count = demo.comments.filter((c) => c.post_id === postId).length;
    }
    this._saveDemoData(demo);
    this.recordActionTimestamp('comment');
    return created;
  }

  async togglePostLike(postId) {
    if (this.mode === 'cloud' && this.client) {
      const { data, error } = await this.client.rpc('toggle_post_like', {
        p_post_id: postId,
        p_client_id: this.clientId,
      });
      if (error) throw new Error(error.message || '點讚操作失敗');
      if (data.liked) this.likedPosts.add(postId);
      else this.likedPosts.delete(postId);
      writeJson(KEYS.LIKED_POSTS, Array.from(this.likedPosts));
      return data;
    }

    const demo = this._ensureDemoData();
    const post = demo.posts.find((p) => p.id === postId);
    if (!post) throw new Error('找不到該帖子');
    const alreadyLiked = this.likedPosts.has(postId);
    if (alreadyLiked) {
      this.likedPosts.delete(postId);
      post.likes_count = Math.max(0, (post.likes_count || 0) - 1);
    } else {
      this.likedPosts.add(postId);
      post.likes_count = (post.likes_count || 0) + 1;
    }
    writeJson(KEYS.LIKED_POSTS, Array.from(this.likedPosts));
    this._saveDemoData(demo);
    return { liked: !alreadyLiked, likes_count: post.likes_count };
  }

  async toggleCommentLike(commentId) {
    if (this.mode === 'cloud' && this.client) {
      const { data, error } = await this.client.rpc('toggle_comment_like', {
        p_comment_id: commentId,
        p_client_id: this.clientId,
      });
      if (error) throw new Error(error.message || '點讚操作失敗');
      if (data.liked) this.likedComments.add(commentId);
      else this.likedComments.delete(commentId);
      writeJson(KEYS.LIKED_COMMENTS, Array.from(this.likedComments));
      return data;
    }

    const demo = this._ensureDemoData();
    const comment = demo.comments.find((c) => c.id === commentId);
    if (!comment) throw new Error('找不到該評論');
    const alreadyLiked = this.likedComments.has(commentId);
    if (alreadyLiked) {
      this.likedComments.delete(commentId);
      comment.likes_count = Math.max(0, (comment.likes_count || 0) - 1);
    } else {
      this.likedComments.add(commentId);
      comment.likes_count = (comment.likes_count || 0) + 1;
    }
    writeJson(KEYS.LIKED_COMMENTS, Array.from(this.likedComments));
    this._saveDemoData(demo);
    return { liked: !alreadyLiked, likes_count: comment.likes_count };
  }

  // ==================== Admin API ====================

  isAdminUnlocked() {
    return Boolean(this.adminKey);
  }

  async unlockAdmin(key) {
    const trimmed = (key || '').trim();
    if (!trimmed) throw new Error('請輸入管理員密鑰');

    if (this.mode === 'cloud' && this.client) {
      const { data, error } = await this.client.rpc('verify_admin_key', { p_key: trimmed });
      if (error) throw new Error(error.message || '驗證失敗');
      if (!data) throw new Error('管理員密鑰不正確');
      this.adminKey = trimmed;
      return true;
    }

    if (trimmed !== DEMO_ADMIN_KEY) {
      throw new Error(`示範模式管理員密鑰為：${DEMO_ADMIN_KEY}`);
    }
    this.adminKey = trimmed;
    return true;
  }

  lockAdmin() {
    this.adminKey = null;
  }

  async adminTogglePin(postId) {
    if (!this.adminKey) throw new Error('請先解鎖管理員模式');

    if (this.mode === 'cloud' && this.client) {
      const { data, error } = await this.client.rpc('admin_toggle_pin', {
        p_key: this.adminKey,
        p_post_id: postId,
      });
      if (error) throw new Error(error.message || '置頂操作失敗');
      return Boolean(data);
    }

    const demo = this._ensureDemoData();
    const post = demo.posts.find((p) => p.id === postId);
    if (!post) throw new Error('找不到該帖子');
    post.is_pinned = !post.is_pinned;
    this._saveDemoData(demo);
    return post.is_pinned;
  }

  async adminDeletePost(postId) {
    if (!this.adminKey) throw new Error('請先解鎖管理員模式');

    if (this.mode === 'cloud' && this.client) {
      const { error } = await this.client.rpc('admin_delete_post', {
        p_key: this.adminKey,
        p_post_id: postId,
      });
      if (error) throw new Error(error.message || '刪除帖子失敗');
      return true;
    }

    const demo = this._ensureDemoData();
    demo.posts = demo.posts.filter((p) => p.id !== postId);
    demo.comments = demo.comments.filter((c) => c.post_id !== postId);
    this._saveDemoData(demo);
    return true;
  }

  async adminDeleteComment(commentId, postId) {
    if (!this.adminKey) throw new Error('請先解鎖管理員模式');

    if (this.mode === 'cloud' && this.client) {
      const { error } = await this.client.rpc('admin_delete_comment', {
        p_key: this.adminKey,
        p_comment_id: commentId,
      });
      if (error) throw new Error(error.message || '刪除評論失敗');
      return true;
    }

    const demo = this._ensureDemoData();
    demo.comments = demo.comments.filter((c) => c.id !== commentId);
    const post = demo.posts.find((p) => p.id === postId);
    if (post) {
      post.comments_count = demo.comments.filter((c) => c.post_id === postId).length;
    }
    this._saveDemoData(demo);
    return true;
  }
}
