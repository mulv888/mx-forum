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
  HUMAN_SESSION: 'mx_forum_human_session_v1',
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

async function loadSupabaseCreateClient() {
  if (window.supabase && typeof window.supabase.createClient === 'function') {
    return window.supabase.createClient;
  }
  const mod = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  return mod.createClient;
}

function isHumanRequiredError(error) {
  const msg = String(error?.message || '');
  return error?.code === 'P0001' || msg.includes('HUMAN_VERIFICATION_REQUIRED');
}

function makeHumanRequiredError() {
  const err = new Error('人機驗證憑證已失效，請重新驗證');
  err.code = 'HUMAN_VERIFICATION_REQUIRED';
  return err;
}

/**
 * 本地示範模式專用離線圖形驗證碼生成器（不影響雲端模式，雲端完全由伺服器生成與驗證）
 */
function createLocalDemoCaptcha() {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  const canvas = document.createElement('canvas');
  canvas.width = 220;
  canvas.height = 76;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#eef2ff';
  ctx.fillRect(0, 0, 220, 76);

  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = `hsla(${200 + i * 25}, 60%, 55%, 0.35)`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(Math.random() * 40, Math.random() * 76);
    ctx.bezierCurveTo(70, Math.random() * 76, 150, Math.random() * 76, 180 + Math.random() * 40, Math.random() * 76);
    ctx.stroke();
  }

  const colors = ['#3730A3', '#1D4ED8', '#0F766E', '#6D28D9', '#BE123C'];
  for (let i = 0; i < code.length; i++) {
    ctx.save();
    ctx.translate(38 + i * 48, 42 + (Math.random() * 10 - 5));
    ctx.rotate((Math.random() * 28 - 14) * (Math.PI / 180));
    ctx.font = '800 32px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = colors[i % colors.length];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(code[i], 0, 0);
    ctx.restore();
  }

  return {
    challenge_id: `demo-cap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    imageUrl: canvas.toDataURL('image/png'),
    _demoAnswer: code,
  };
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

    // 人機驗證狀態
    const savedHuman = readJson(KEYS.HUMAN_SESSION, null);
    this.humanToken = savedHuman?.token || '';
    this.humanExpiresAt = savedHuman?.expires_at || null;
    this.humanVerified = false;
    this._demoCaptcha = null;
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

  saveHumanSession(token, expiresAt) {
    this.humanToken = token;
    this.humanExpiresAt = expiresAt;
    this.humanVerified = Boolean(token);
    writeJson(KEYS.HUMAN_SESSION, { token, expires_at: expiresAt });
  }

  clearHumanSession() {
    this.humanToken = '';
    this.humanExpiresAt = null;
    this.humanVerified = false;
    try {
      localStorage.removeItem(KEYS.HUMAN_SESSION);
    } catch {}
  }

  isHumanVerified() {
    return Boolean(this.humanVerified && this.humanToken);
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
      this._checkDemoHumanSession();
      return { mode: 'demo', humanVerified: this.humanVerified };
    }

    try {
      const createClient = await loadSupabaseCreateClient();
      const client = createClient(resolved.url, resolved.key, {
        auth: { persistSession: false, autoRefreshToken: false },
      });

      // 使用 check_human_token 同時驗證 Supabase 連線與既有通行憑證是否仍有效
      const { data, error } = await client.rpc('check_human_token', {
        p_human_token: this.humanToken || '',
      });

      if (error) {
        throw error;
      }

      this.client = client;
      this.mode = 'cloud';
      if (data?.valid) {
        this.humanVerified = true;
        this.humanExpiresAt = data.expires_at || this.humanExpiresAt;
      } else {
        this.clearHumanSession();
      }
      return { mode: 'cloud', humanVerified: this.humanVerified };
    } catch (err) {
      this.mode = 'demo';
      this.client = null;
      this.connectionError = err?.message || '無法連線至 Supabase 資料庫';
      this._ensureDemoData();
      this._checkDemoHumanSession();
      return { mode: 'demo', error: this.connectionError, humanVerified: this.humanVerified };
    }
  }

  _checkDemoHumanSession() {
    if (this.humanToken && this.humanToken.startsWith('demo_human_') && this.humanExpiresAt) {
      if (new Date(this.humanExpiresAt).getTime() > Date.now()) {
        this.humanVerified = true;
        return;
      }
    }
    this.clearHumanSession();
  }

  // ==================== Human Verification API ====================

  async fetchHumanChallenge() {
    if (this.mode === 'cloud' && this.supabaseUrl && this.supabaseAnonKey) {
      const res = await fetch(`${this.supabaseUrl}/functions/v1/captcha-challenge`, {
        method: 'GET',
        headers: {
          apikey: this.supabaseAnonKey,
        },
        cache: 'no-store',
      });
      if (!res.ok) {
        throw new Error(`無法載入圖形驗證碼（HTTP ${res.status}）`);
      }
      const data = await res.json();
      if (!data.challenge_id || !data.svg) {
        throw new Error('驗證碼回傳格式異常');
      }
      const imageUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(data.svg)}`;
      return {
        challengeId: data.challenge_id,
        imageUrl,
      };
    }

    const local = createLocalDemoCaptcha();
    this._demoCaptcha = {
      id: local.challenge_id,
      answer: local._demoAnswer,
      attempts: 0,
    };
    return {
      challengeId: local.challenge_id,
      imageUrl: local.imageUrl,
    };
  }

  async verifyHumanChallenge(challengeId, answer) {
    const cleanAnswer = (answer || '').trim().toUpperCase();
    if (!cleanAnswer) {
      return { verified: false, reason: 'empty' };
    }

    if (this.mode === 'cloud' && this.client) {
      const { data, error } = await this.client.rpc('verify_human_challenge', {
        p_challenge_id: challengeId,
        p_answer: cleanAnswer,
      });
      if (error) {
        throw new Error(error.message || '驗證服務暫時異常');
      }
      if (data?.verified && data.token) {
        this.saveHumanSession(data.token, data.expires_at);
      }
      return data;
    }

    // Demo 模式本地驗證
    if (!this._demoCaptcha || this._demoCaptcha.id !== challengeId) {
      return { verified: false, reason: 'expired' };
    }
    this._demoCaptcha.attempts += 1;
    if (cleanAnswer === this._demoCaptcha.answer) {
      const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
      const token = `demo_human_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      this._demoCaptcha = null;
      this.saveHumanSession(token, expiresAt);
      return { verified: true, token, expires_at: expiresAt };
    }
    const remaining = Math.max(0, 3 - this._demoCaptcha.attempts);
    return {
      verified: false,
      reason: remaining === 0 ? 'too_many_attempts' : 'wrong_answer',
      remaining_attempts: remaining,
    };
  }

  async testAndSaveCloudOverride(url, anonKey) {
    const cleanUrl = (url || '').trim().replace(/\/+$/, '');
    const cleanKey = (anonKey || '').trim();
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(cleanUrl) && !/^https?:\/\/.+/i.test(cleanUrl)) {
      throw new Error('請輸入正確的 Supabase Project URL（例如 https://xxxxx.supabase.co）');
    }
    if (cleanKey.length < 20) {
      throw new Error('請輸入有效的 Supabase Publishable / anon key');
    }

    const createClient = await loadSupabaseCreateClient();
    const testClient = createClient(cleanUrl, cleanKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { error } = await testClient.rpc('check_human_token', { p_human_token: '' });
    if (error) {
      throw new Error(`連線驗證失敗：${error.message || '請檢查 URL、金鑰與資料庫遷移狀態'}`);
    }

    writeJson(KEYS.CLOUD_OVERRIDE, { url: cleanUrl, key: cleanKey });
    this.adminKey = null;
    this.clearHumanSession();
    await this.init();
    return true;
  }

  async clearCloudOverride() {
    try {
      localStorage.removeItem(KEYS.CLOUD_OVERRIDE);
    } catch {}
    this.adminKey = null;
    this.clearHumanSession();
    await this.init();
  }

  subscribeRealtime(handlers) {
    this.disconnectRealtime();
    if (this.mode !== 'cloud' || !this.client) return;

    // 使用無敏感內容的 Broadcast 通知信號，實際資料仍全由驗證後 RPC 讀取
    this.realtimeChannel = this.client
      .channel('mx-forum-activity')
      .on('broadcast', { event: 'activity' }, (msg) => {
        handlers?.onActivity?.(msg?.payload || {});
      })
      .subscribe();
  }

  notifyActivity(payload) {
    if (this.mode !== 'cloud' || !this.realtimeChannel) return;
    try {
      this.realtimeChannel.send({
        type: 'broadcast',
        event: 'activity',
        payload,
      });
    } catch {}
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

  // ==================== Verified CRUD API ====================

  _handleRpcError(error, fallbackMsg) {
    if (isHumanRequiredError(error)) {
      this.clearHumanSession();
      throw makeHumanRequiredError();
    }
    const rawMsg = String(error?.message || fallbackMsg || '操作失敗');
    throw new Error(rawMsg.replace(/^RATE_LIMITED:\s*/i, ''));
  }

  async fetchPosts() {
    if (this.mode === 'cloud' && this.client) {
      if (!this.humanToken) throw makeHumanRequiredError();
      const { data, error } = await this.client.rpc('get_posts_verified', {
        p_human_token: this.humanToken,
      });
      if (error) this._handleRpcError(error, '讀取帖子失敗');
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
      if (!this.humanToken) throw makeHumanRequiredError();
      const { data, error } = await this.client.rpc('get_comments_verified', {
        p_human_token: this.humanToken,
        p_post_id: postId,
      });
      if (error) this._handleRpcError(error, '讀取評論失敗');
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

    if (this.mode === 'cloud' && this.client) {
      if (!this.humanToken) throw makeHumanRequiredError();
      const { data, error } = await this.client.rpc('create_post_verified', {
        p_human_token: this.humanToken,
        p_category: category,
        p_title: cleanTitle,
        p_content: cleanContent,
        p_author_name: author.author_name,
        p_author_avatar_seed: author.author_avatar_seed,
        p_tags: cleanTags,
      });
      if (error) this._handleRpcError(error, '發佈帖子失敗');
      this.markMyPost(data.id);
      this.recordActionTimestamp('post');
      this.notifyActivity({ kind: 'post', postId: data.id });
      return data;
    }

    const demo = this._ensureDemoData();
    const created = {
      id: `demo-post-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      category,
      title: cleanTitle,
      content: cleanContent,
      author_name: author.author_name,
      author_avatar_seed: author.author_avatar_seed,
      tags: cleanTags,
      likes_count: 0,
      comments_count: 0,
      is_pinned: false,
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

    if (this.mode === 'cloud' && this.client) {
      if (!this.humanToken) throw makeHumanRequiredError();
      const { data, error } = await this.client.rpc('create_comment_verified', {
        p_human_token: this.humanToken,
        p_post_id: postId,
        p_parent_floor: parentFloor ? Number(parentFloor) : null,
        p_content: cleanContent,
        p_author_name: author.author_name,
        p_author_avatar_seed: author.author_avatar_seed,
        p_is_op: isOp,
      });
      if (error) this._handleRpcError(error, '發佈回覆失敗');
      this.recordActionTimestamp('comment');
      this.notifyActivity({ kind: 'comment', postId });
      return data;
    }

    const demo = this._ensureDemoData();
    const created = {
      id: `demo-c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      post_id: postId,
      parent_floor: parentFloor ? Number(parentFloor) : null,
      content: cleanContent,
      author_name: author.author_name,
      author_avatar_seed: author.author_avatar_seed,
      is_op: isOp,
      likes_count: 0,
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
      if (!this.humanToken) throw makeHumanRequiredError();
      const { data, error } = await this.client.rpc('toggle_post_like', {
        p_post_id: postId,
        p_client_id: this.clientId,
        p_human_token: this.humanToken,
      });
      if (error) this._handleRpcError(error, '點讚操作失敗');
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
      if (!this.humanToken) throw makeHumanRequiredError();
      const { data, error } = await this.client.rpc('toggle_comment_like', {
        p_comment_id: commentId,
        p_client_id: this.clientId,
        p_human_token: this.humanToken,
      });
      if (error) this._handleRpcError(error, '點讚操作失敗');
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
