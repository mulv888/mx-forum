import {
  CATEGORIES,
  DEMO_ADMIN_KEY,
  escapeHtml,
  formatExactTime,
  formatRelativeTime,
  getAvatarStyle,
  getCategoryMeta,
  POST_CATEGORIES,
  SORT_OPTIONS,
} from './constants.js';
import { extractExcerpt, extractFirstImage, renderMarkdown, sanitizeUrl } from './markdown.js';
import { buildConfigJsSnippet, buildSupabaseSetupSql } from './setup-sql.js';
import { ForumStore } from './store.js';

const store = new ForumStore();

const state = {
  posts: [],
  loading: true,
  category: 'all',
  sort: 'latest',
  search: '',
  activeTag: '',
  selectedPostCategory: 'general',
  activePostId: null,
  activeComments: [],
  replyToFloor: null,
  pendingImageTextareaId: null,
  confirmResolver: null,
  hasRealtimeUpdates: false,
  captchaChallengeId: null,
  captchaLoading: false,
  syncTimerId: null,
};

// ==================== DOM References ====================
const $ = (id) => document.getElementById(id);

const dom = {
  // Human Verification Gate
  humanGate: $('humanGate'),
  gateThemeToggleBtn: $('gateThemeToggleBtn'),
  gateCheckingView: $('gateCheckingView'),
  humanGateForm: $('humanGateForm'),
  captchaImageBtn: $('captchaImageBtn'),
  captchaImg: $('captchaImg'),
  captchaLoadingOverlay: $('captchaLoadingOverlay'),
  refreshCaptchaBtn: $('refreshCaptchaBtn'),
  captchaAnswerInput: $('captchaAnswerInput'),
  humanGateError: $('humanGateError'),
  humanGateSubmitBtn: $('humanGateSubmitBtn'),

  siteName: $('siteNameEl'),
  siteTagline: $('siteTaglineEl'),
  brandHomeBtn: $('brandHomeBtn'),
  searchInput: $('searchInput'),
  searchClearBtn: $('searchClearBtn'),
  connectionStatusBtn: $('connectionStatusBtn'),
  themeToggleBtn: $('themeToggleBtn'),
  adminToggleBtn: $('adminToggleBtn'),
  openNewPostBtn: $('openNewPostBtn'),
  fabNewPostBtn: $('fabNewPostBtn'),
  demoBanner: $('demoBanner'),
  demoBannerMsg: $('demoBannerMsg'),
  openSetupFromBannerBtn: $('openSetupFromBannerBtn'),
  footerSetupBtn: $('footerSetupBtn'),

  categoryNav: $('categoryNav'),
  mobileCategoryNav: $('mobileCategoryNav'),
  mobileIdentityInfo: $('mobileIdentityInfo'),
  mobileRerollBtn: $('mobileRerollBtn'),
  identityCard: $('identityCard'),
  rerollIdentityBtn: $('rerollIdentityBtn'),
  defaultNicknameInput: $('defaultNicknameInput'),

  currentCategoryTitle: $('currentCategoryTitle'),
  feedCountBadge: $('feedCountBadge'),
  sortTabs: $('sortTabs'),
  refreshFeedBtn: $('refreshFeedBtn'),
  activeFilterBar: $('activeFilterBar'),
  activeFilterText: $('activeFilterText'),
  clearFiltersBtn: $('clearFiltersBtn'),
  realtimeNoticeBtn: $('realtimeNoticeBtn'),
  postsList: $('postsList'),

  statPosts: $('statPosts'),
  statComments: $('statComments'),
  statToday: $('statToday'),
  hotPostsList: $('hotPostsList'),

  // Modals
  newPostModal: $('newPostModal'),
  newPostForm: $('newPostForm'),
  postCategoryPicker: $('postCategoryPicker'),
  postTitleInput: $('postTitleInput'),
  postTitleCounter: $('postTitleCounter'),
  postContentInput: $('postContentInput'),
  postContentPreview: $('postContentPreview'),
  postTagsInput: $('postTagsInput'),
  postNicknameInput: $('postNicknameInput'),
  postPureAnonCheckbox: $('postPureAnonCheckbox'),
  submitPostBtn: $('submitPostBtn'),

  postDetailModal: $('postDetailModal'),
  detailHeaderMeta: $('detailHeaderMeta'),
  detailShareBtn: $('detailShareBtn'),
  detailArticle: $('detailArticle'),
  commentsHeading: $('commentsHeading'),
  commentsList: $('commentsList'),
  commentForm: $('commentForm'),
  replyTargetBanner: $('replyTargetBanner'),
  replyTargetText: $('replyTargetText'),
  clearReplyTargetBtn: $('clearReplyTargetBtn'),
  commentContentInput: $('commentContentInput'),
  commentContentPreview: $('commentContentPreview'),
  commentNicknameInput: $('commentNicknameInput'),
  commentPureAnonCheckbox: $('commentPureAnonCheckbox'),
  commentOpLabel: $('commentOpLabel'),
  commentOpCheckbox: $('commentOpCheckbox'),
  submitCommentBtn: $('submitCommentBtn'),

  adminModal: $('adminModal'),
  adminUnlockForm: $('adminUnlockForm'),
  adminKeyInput: $('adminKeyInput'),
  adminKeyHelp: $('adminKeyHelp'),
  adminUnlockBtn: $('adminUnlockBtn'),
  adminUnlockedView: $('adminUnlockedView'),
  adminLockBtn: $('adminLockBtn'),

  setupModal: $('setupModal'),
  setupStatusBox: $('setupStatusBox'),
  setupAdminKeyInput: $('setupAdminKeyInput'),
  copySqlBtn: $('copySqlBtn'),
  cloudConnectForm: $('cloudConnectForm'),
  setupUrlInput: $('setupUrlInput'),
  setupAnonKeyInput: $('setupAnonKeyInput'),
  testConnectBtn: $('testConnectBtn'),
  disconnectOverrideBtn: $('disconnectOverrideBtn'),
  copyConfigBtn: $('copyConfigBtn'),
  configSnippetPreview: $('configSnippetPreview'),
  setupDemoTools: $('setupDemoTools'),
  resetDemoBtn: $('resetDemoBtn'),

  confirmModal: $('confirmModal'),
  confirmModalTitle: $('confirmModalTitle'),
  confirmModalMessage: $('confirmModalMessage'),
  confirmCancelBtn: $('confirmCancelBtn'),
  confirmOkBtn: $('confirmOkBtn'),

  imageInsertModal: $('imageInsertModal'),
  imageInsertForm: $('imageInsertForm'),
  imageUrlInput: $('imageUrlInput'),
  imageAltInput: $('imageAltInput'),

  imageLightbox: $('imageLightbox'),
  lightboxImg: $('lightboxImg'),
  lightboxCloseBtn: $('lightboxCloseBtn'),
  toastContainer: $('toastContainer'),
};

// ==================== Toast & Modal Helpers ====================
function showToast(message, type = 'info') {
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = message;
  dom.toastContainer.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    el.style.transition = 'opacity 0.2s, transform 0.2s';
    setTimeout(() => el.remove(), 220);
  }, 2800);
}

function openModal(modalEl) {
  modalEl.classList.remove('hidden');
  document.body.classList.add('modal-open');
}

function closeModal(modalEl) {
  modalEl.classList.add('hidden');
  if (modalEl === dom.postDetailModal) {
    state.activePostId = null;
    state.activeComments = [];
    state.replyToFloor = null;
    if (window.location.hash.startsWith('#post/')) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }
  const anyVisible = document.querySelector('.modal-backdrop:not(.hidden)');
  if (!anyVisible) {
    document.body.classList.remove('modal-open');
  }
}

function confirmAction({ title = '確認操作', message, okLabel = '確認刪除' }) {
  return new Promise((resolve) => {
    state.confirmResolver = resolve;
    dom.confirmModalTitle.textContent = title;
    dom.confirmModalMessage.textContent = message;
    dom.confirmOkBtn.textContent = okLabel;
    openModal(dom.confirmModal);
  });
}

async function copyText(text, successMsg = '已複製到剪貼簿') {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMsg, 'success');
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    showToast(successMsg, 'success');
  }
}

// ==================== Render Helpers ====================
function renderAvatar(seed, name, small = false) {
  const { fg, bg, initials } = getAvatarStyle(seed, name);
  return `<span class="avatar${small ? ' avatar-sm' : ''}" style="background:${bg};color:${fg}" aria-hidden="true">${escapeHtml(initials)}</span>`;
}

function renderConnectionStatus() {
  const isCloud = store.mode === 'cloud';
  dom.connectionStatusBtn.classList.toggle('is-cloud', isCloud);
  dom.connectionStatusBtn.classList.toggle('is-demo', !isCloud);

  const label = dom.connectionStatusBtn.querySelector('.status-label');
  if (isCloud) {
    label.textContent = store.configSource === 'local-override' ? '雲端測試中' : '實時聯機中';
    dom.demoBanner.classList.add('hidden');
  } else {
    label.textContent = '示範模式 · 配置雲端';
    dom.demoBanner.classList.remove('hidden');
    if (store.connectionError) {
      dom.demoBannerMsg.textContent = `Supabase 連線異常（${store.connectionError}），已暫時切換至本地預覽模式。`;
    } else {
      dom.demoBannerMsg.textContent =
        '目前帖子僅保存在你的瀏覽器本機；完成 2 分鐘免費 Supabase 雲端配置後，全班同學即可跨裝置實時匿名交流。';
    }
  }

  dom.adminToggleBtn.classList.toggle('admin-active', store.isAdminUnlocked());
  dom.adminToggleBtn.title = store.isAdminUnlocked() ? '管理員模式已啟用（點擊管理）' : '管理員模式';
}

function renderIdentityPanel() {
  const author = store.getDisplayAuthor();
  dom.identityCard.innerHTML = `
    ${renderAvatar(author.author_avatar_seed, author.author_name)}
    <div class="identity-meta">
      <span class="identity-name">${escapeHtml(author.author_name)}</span>
      <span class="identity-code">匿名代號 #${escapeHtml(store.identity.anonCode)}</span>
    </div>
  `;
  if (dom.mobileIdentityInfo) {
    dom.mobileIdentityInfo.innerHTML = `
      ${renderAvatar(author.author_avatar_seed, author.author_name, true)}
      <span>目前身份：${escapeHtml(author.author_name)}</span>
    `;
  }
  if (document.activeElement !== dom.defaultNicknameInput) {
    dom.defaultNicknameInput.value = store.identity.customNickname || '';
  }
  dom.postNicknameInput.placeholder = `留空將顯示「${author.author_name}」`;
  dom.commentNicknameInput.placeholder = `留空顯示「${author.author_name}」`;
}

function renderCategories() {
  const counts = { all: state.posts.length };
  for (const p of state.posts) {
    counts[p.category] = (counts[p.category] || 0) + 1;
  }

  dom.categoryNav.innerHTML = CATEGORIES.map((cat) => {
    const active = state.category === cat.id ? ' active' : '';
    const count = counts[cat.id] || 0;
    return `
      <button type="button" class="cat-item${active}" data-category="${cat.id}">
        <span class="cat-item-icon" style="color:${cat.color}">${cat.icon}</span>
        <span>${cat.label}</span>
        <span class="cat-item-count">${count}</span>
      </button>
    `;
  }).join('');

  dom.mobileCategoryNav.innerHTML = CATEGORIES.map((cat) => {
    const active = state.category === cat.id ? ' active' : '';
    return `<button type="button" class="mobile-cat-pill${active}" data-category="${cat.id}">${cat.label}</button>`;
  }).join('');

  const currentMeta = getCategoryMeta(state.category);
  dom.currentCategoryTitle.textContent = currentMeta.label;
}

function renderSortTabs() {
  dom.sortTabs.innerHTML = SORT_OPTIONS.map((opt) => {
    const active = state.sort === opt.id ? ' active' : '';
    return `<button type="button" class="sort-tab${active}" role="tab" aria-selected="${state.sort === opt.id}" data-sort="${opt.id}">${opt.label}</button>`;
  }).join('');
}

function renderPostCategoryPicker() {
  dom.postCategoryPicker.innerHTML = POST_CATEGORIES.map((cat) => {
    const selected = state.selectedPostCategory === cat.id ? ' selected' : '';
    return `<button type="button" class="cat-pick-btn${selected}" data-pick-category="${cat.id}">${cat.icon}<span>${cat.label}</span></button>`;
  }).join('');
}

function computeHotScore(post) {
  const likes = Number(post.likes_count || 0);
  const comments = Number(post.comments_count || 0);
  const ageHours = Math.max(0.5, (Date.now() - new Date(post.created_at).getTime()) / 3600000);
  return (likes * 2 + comments * 3 + 1) / Math.pow(ageHours + 2, 1.15);
}

function getFilteredPosts() {
  let list = [...state.posts];

  if (state.category !== 'all') {
    list = list.filter((p) => p.category === state.category);
  }

  if (state.activeTag) {
    const tLower = state.activeTag.toLowerCase();
    list = list.filter((p) => (p.tags || []).some((t) => String(t).toLowerCase() === tLower));
  }

  if (state.search.trim()) {
    const q = state.search.trim().toLowerCase();
    list = list.filter((p) => {
      const inTitle = (p.title || '').toLowerCase().includes(q);
      const inBody = (p.content || '').toLowerCase().includes(q);
      const inAuthor = (p.author_name || '').toLowerCase().includes(q);
      const inTags = (p.tags || []).some((t) => String(t).toLowerCase().includes(q));
      return inTitle || inBody || inAuthor || inTags;
    });
  }

  list.sort((a, b) => {
    if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
    if (state.sort === 'hot') return computeHotScore(b) - computeHotScore(a);
    if (state.sort === 'likes') return (b.likes_count || 0) - (a.likes_count || 0);
    if (state.sort === 'comments') return (b.comments_count || 0) - (a.comments_count || 0);
    return new Date(b.created_at) - new Date(a.created_at);
  });

  return list;
}

function renderSidebarWidgets() {
  const totalPosts = state.posts.length;
  const totalComments = state.posts.reduce((acc, p) => acc + Number(p.comments_count || 0), 0);
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayPosts = state.posts.filter((p) => new Date(p.created_at) >= startOfToday).length;

  dom.statPosts.textContent = String(totalPosts);
  dom.statComments.textContent = String(totalComments);
  dom.statToday.textContent = String(todayPosts);

  const hot = [...state.posts]
    .sort((a, b) => computeHotScore(b) - computeHotScore(a))
    .slice(0, 5);

  if (!hot.length) {
    dom.hotPostsList.innerHTML = `<p style="margin:0;font-size:12.5px;color:var(--text-muted)">尚無熱門帖子</p>`;
    return;
  }

  dom.hotPostsList.innerHTML = hot
    .map(
      (p, idx) => `
      <button type="button" class="hot-item" data-open-post="${escapeHtml(p.id)}">
        <span class="hot-rank">${idx + 1}</span>
        <span class="hot-info">
          <span class="hot-title">${escapeHtml(p.title)}</span>
          <span class="hot-meta">${p.likes_count || 0} 讚 · ${p.comments_count || 0} 回覆</span>
        </span>
      </button>
    `
    )
    .join('');
}

function renderSkeletons() {
  dom.postsList.innerHTML = [1, 2, 3]
    .map(
      () => `
      <div class="skeleton-card">
        <div class="skel" style="width:36%;margin-bottom:14px"></div>
        <div class="skel" style="width:72%;height:18px;margin-bottom:10px"></div>
        <div class="skel" style="width:94%;margin-bottom:6px"></div>
        <div class="skel" style="width:65%"></div>
      </div>
    `
    )
    .join('');
}

function renderFeed() {
  if (state.loading) {
    renderSkeletons();
    return;
  }

  const filtered = getFilteredPosts();
  dom.feedCountBadge.textContent = `${filtered.length} 篇`;

  // 顯示篩選狀態條
  const filterLabels = [];
  if (state.search.trim()) filterLabels.push(`搜尋「${state.search.trim()}」`);
  if (state.activeTag) filterLabels.push(`標籤 #${state.activeTag}`);
  if (filterLabels.length) {
    dom.activeFilterBar.classList.remove('hidden');
    dom.activeFilterText.textContent = `目前篩選：${filterLabels.join(' · ')}（共 ${filtered.length} 篇）`;
  } else {
    dom.activeFilterBar.classList.add('hidden');
  }

  if (!filtered.length) {
    const isFiltered = state.search.trim() || state.activeTag || state.category !== 'all';
    dom.postsList.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
        </div>
        <h3>${isFiltered ? '找不到符合條件的帖子' : '這裡還沒有任何帖子'}</h3>
        <p>${isFiltered ? '試試更換關鍵字或切換回「全部帖子」看看。' : '來當第一個開話題的同學吧，完全免登入匿名發佈！'}</p>
        <button type="button" class="btn btn-primary" data-empty-action="${isFiltered ? 'clear' : 'new'}">
          ${isFiltered ? '檢視全部帖子' : '立即發表第一篇帖子'}
        </button>
      </div>
    `;
    return;
  }

  const isAdmin = store.isAdminUnlocked();

  dom.postsList.innerHTML = filtered
    .map((post) => {
      const cat = getCategoryMeta(post.category);
      const liked = store.isPostLiked(post.id);
      const excerpt = extractExcerpt(post.content, 160);
      const thumb = extractFirstImage(post.content);
      const tagsHtml = (post.tags || []).length
        ? `<div class="post-tags">${post.tags
            .map((t) => `<button type="button" class="tag-chip" data-filter-tag="${escapeHtml(t)}">#${escapeHtml(t)}</button>`)
            .join('')}</div>`
        : '';

      const adminControls = isAdmin
        ? `
          <button type="button" class="action-chip admin-chip" data-admin-pin="${escapeHtml(post.id)}" title="${post.is_pinned ? '取消置頂' : '置頂帖子'}">
            ${post.is_pinned ? '取消置頂' : '置頂'}
          </button>
          <button type="button" class="action-chip danger-chip" data-admin-delete-post="${escapeHtml(post.id)}" title="刪除帖子">
            刪除
          </button>
        `
        : '';

      return `
        <article class="post-card${post.is_pinned ? ' is-pinned' : ''}" data-open-post="${escapeHtml(post.id)}">
          <div class="post-card-top">
            <div class="post-author-wrap">
              ${renderAvatar(post.author_avatar_seed, post.author_name, true)}
              <span class="post-author-name">${escapeHtml(post.author_name)}</span>
              <span class="post-time" title="${escapeHtml(formatExactTime(post.created_at))}">· ${escapeHtml(formatRelativeTime(post.created_at))}</span>
            </div>
            <div class="post-badges">
              ${post.is_pinned ? '<span class="pin-badge">置頂</span>' : ''}
              <span class="cat-badge" style="color:${cat.color};background:${cat.bg}">${cat.label}</span>
            </div>
          </div>

          <div class="post-card-body">
            <div class="post-card-text">
              <h2 class="post-title">${escapeHtml(post.title)}</h2>
              <p class="post-excerpt">${escapeHtml(excerpt)}</p>
              ${tagsHtml}
            </div>
            ${thumb ? `<img class="post-thumb" src="${escapeHtml(thumb)}" alt="貼文縮圖" loading="lazy" referrerpolicy="no-referrer" />` : ''}
          </div>

          <div class="post-card-footer">
            <div class="post-actions-left">
              <button type="button" class="action-chip${liked ? ' liked' : ''}" data-like-post="${escapeHtml(post.id)}" aria-label="點讚">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
                <span>${post.likes_count || 0}</span>
              </button>
              <button type="button" class="action-chip" data-open-post="${escapeHtml(post.id)}" aria-label="查看評論">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
                <span>${post.comments_count || 0}</span>
              </button>
              <button type="button" class="action-chip" data-share-post="${escapeHtml(post.id)}" aria-label="分享連結">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                <span>分享</span>
              </button>
            </div>
            <div class="post-actions-right">${adminControls}</div>
          </div>
        </article>
      `;
    })
    .join('');
}

function renderAll() {
  renderConnectionStatus();
  renderIdentityPanel();
  renderCategories();
  renderSortTabs();
  renderFeed();
  renderSidebarWidgets();
}

// ==================== Post Detail & Comments ====================
async function openPostDetail(postId, updateHash = true) {
  const post = state.posts.find((p) => p.id === postId);
  if (!post) {
    showToast('找不到該帖子，可能已被刪除', 'error');
    return;
  }

  state.activePostId = postId;
  state.replyToFloor = null;
  dom.replyTargetBanner.classList.add('hidden');
  dom.commentOpLabel.classList.toggle('hidden', !store.isMyPost(postId));
  dom.commentOpCheckbox.checked = true;

  // 重置回覆編輯器預覽狀態
  setEditorTab('comment', 'write');

  if (updateHash) {
    history.replaceState(null, '', `#post/${encodeURIComponent(postId)}`);
  }

  renderDetailArticle(post);
  dom.commentsHeading.textContent = `全部回覆（${post.comments_count || 0}）`;
  dom.commentsList.innerHTML = `<div class="comment-empty">載入評論中…</div>`;
  openModal(dom.postDetailModal);

  try {
    state.activeComments = await store.fetchComments(postId);
    post.comments_count = state.activeComments.length;
    renderDetailComments();
    renderFeed();
    renderSidebarWidgets();
  } catch (err) {
    if (handleHumanError(err)) return;
    dom.commentsList.innerHTML = `<div class="comment-empty">載入評論失敗：${escapeHtml(err.message)}</div>`;
  }
}

function renderDetailArticle(post) {
  const cat = getCategoryMeta(post.category);
  const liked = store.isPostLiked(post.id);
  const isAdmin = store.isAdminUnlocked();

  dom.detailHeaderMeta.innerHTML = `
    <span class="cat-badge" style="color:${cat.color};background:${cat.bg}">${cat.label}</span>
    ${post.is_pinned ? '<span class="pin-badge">置頂公告</span>' : ''}
  `;

  const tagsHtml = (post.tags || []).length
    ? `<div class="post-tags">${post.tags
        .map((t) => `<button type="button" class="tag-chip" data-filter-tag="${escapeHtml(t)}">#${escapeHtml(t)}</button>`)
        .join('')}</div>`
    : '';

  const adminHtml = isAdmin
    ? `
      <div class="post-actions-right">
        <button type="button" class="action-chip admin-chip" data-admin-pin="${escapeHtml(post.id)}">${post.is_pinned ? '取消置頂' : '設為置頂'}</button>
        <button type="button" class="action-chip danger-chip" data-admin-delete-post="${escapeHtml(post.id)}">刪除帖子</button>
      </div>
    `
    : '';

  dom.detailArticle.innerHTML = `
    <h2 class="detail-title" id="detailPostTitle">${escapeHtml(post.title)}</h2>
    <div class="detail-author-bar">
      <div class="detail-author-info">
        ${renderAvatar(post.author_avatar_seed, post.author_name)}
        <div class="detail-author-text">
          <strong>${escapeHtml(post.author_name)}</strong>
          <span title="${escapeHtml(formatExactTime(post.created_at))}">${escapeHtml(formatRelativeTime(post.created_at))} · ${escapeHtml(formatExactTime(post.created_at))}</span>
        </div>
      </div>
    </div>
    <div class="markdown-body">${renderMarkdown(post.content)}</div>
    ${tagsHtml}
    <div class="detail-actions-bar">
      <div class="post-actions-left">
        <button type="button" class="action-chip${liked ? ' liked' : ''}" data-like-post="${escapeHtml(post.id)}">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
          <span>${liked ? '已點讚' : '點讚'}（${post.likes_count || 0}）</span>
        </button>
      </div>
      ${adminHtml}
    </div>
  `;
}

function renderDetailComments() {
  const comments = state.activeComments;
  dom.commentsHeading.textContent = `全部回覆（${comments.length}）`;

  if (!comments.length) {
    dom.commentsList.innerHTML = `<div class="comment-empty">還沒有人回覆，搶個 #1 沙發吧！</div>`;
    return;
  }

  const isAdmin = store.isAdminUnlocked();

  dom.commentsList.innerHTML = comments
    .map((c, index) => {
      const floor = index + 1;
      const liked = store.isCommentLiked(c.id);
      return `
        <div class="comment-item" id="comment-floor-${floor}" data-comment-id="${escapeHtml(c.id)}">
          <div class="comment-head">
            ${renderAvatar(c.author_avatar_seed, c.author_name, true)}
            <span class="post-author-name">${escapeHtml(c.author_name)}</span>
            ${c.is_op ? '<span class="op-badge">樓主</span>' : ''}
            <span class="floor-badge">#${floor}</span>
            ${c.parent_floor ? `<button type="button" class="reply-ref-btn" data-jump-floor="${c.parent_floor}">回覆 #${c.parent_floor}</button>` : ''}
            <span class="post-time" title="${escapeHtml(formatExactTime(c.created_at))}">${escapeHtml(formatRelativeTime(c.created_at))}</span>
          </div>
          <div class="comment-body markdown-body">${renderMarkdown(c.content)}</div>
          <div class="comment-footer">
            <button type="button" class="action-chip${liked ? ' liked' : ''}" data-like-comment="${escapeHtml(c.id)}">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
              <span>${c.likes_count || 0}</span>
            </button>
            <button type="button" class="action-chip" data-reply-floor="${floor}" data-reply-author="${escapeHtml(c.author_name)}">
              回覆
            </button>
            ${
              isAdmin
                ? `<button type="button" class="action-chip danger-chip" data-admin-delete-comment="${escapeHtml(c.id)}">刪除</button>`
                : ''
            }
          </div>
        </div>
      `;
    })
    .join('');
}

// ==================== Markdown Toolbar & Editor Tabs ====================
function setEditorTab(target, mode) {
  const textarea = target === 'post' ? dom.postContentInput : dom.commentContentInput;
  const preview = target === 'post' ? dom.postContentPreview : dom.commentContentPreview;
  const tabs = document.querySelectorAll(`.editor-tab[data-target="${target}"]`);
  tabs.forEach((btn) => btn.classList.toggle('active', btn.dataset.editorTab === mode));

  if (mode === 'preview') {
    preview.innerHTML = textarea.value.trim()
      ? renderMarkdown(textarea.value)
      : `<p style="color:var(--text-muted);margin:0">尚未輸入任何內容。</p>`;
    textarea.classList.add('hidden');
    preview.classList.remove('hidden');
  } else {
    preview.classList.add('hidden');
    textarea.classList.remove('hidden');
  }
}

function insertMarkdownSyntax(textarea, type) {
  if (!textarea) return;
  if (type === 'image') {
    state.pendingImageTextareaId = textarea.id;
    dom.imageUrlInput.value = '';
    dom.imageAltInput.value = '';
    openModal(dom.imageInsertModal);
    setTimeout(() => dom.imageUrlInput.focus(), 50);
    return;
  }

  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const selected = textarea.value.slice(start, end);
  let before = '';
  let after = '';
  let placeholder = '';

  switch (type) {
    case 'bold':
      before = '**';
      after = '**';
      placeholder = '粗體文字';
      break;
    case 'italic':
      before = '*';
      after = '*';
      placeholder = '斜體文字';
      break;
    case 'heading':
      before = '\n### ';
      after = '\n';
      placeholder = '小標題';
      break;
    case 'quote':
      before = '\n> ';
      after = '\n';
      placeholder = '引用內容';
      break;
    case 'list':
      before = '\n- ';
      after = '\n';
      placeholder = '清單項目';
      break;
    case 'code':
      if (selected.includes('\n')) {
        before = '\n```\n';
        after = '\n```\n';
        placeholder = '程式碼';
      } else {
        before = '`';
        after = '`';
        placeholder = '程式碼';
      }
      break;
    default:
      return;
  }

  const insert = before + (selected || placeholder) + after;
  textarea.value = textarea.value.slice(0, start) + insert + textarea.value.slice(end);
  const cursorStart = start + before.length;
  const cursorEnd = cursorStart + (selected || placeholder).length;
  textarea.focus();
  textarea.setSelectionRange(cursorStart, cursorEnd);
}

// ==================== Human Verification Gate ====================
function setGateError(msg) {
  if (!msg) {
    dom.humanGateError.textContent = '';
    dom.humanGateError.classList.add('hidden');
    return;
  }
  dom.humanGateError.textContent = msg;
  dom.humanGateError.classList.remove('hidden');
}

function shakeCaptchaInput() {
  dom.captchaAnswerInput.classList.remove('shake');
  void dom.captchaAnswerInput.offsetWidth;
  dom.captchaAnswerInput.classList.add('shake');
}

async function loadHumanCaptcha() {
  if (state.captchaLoading) return;
  state.captchaLoading = true;
  dom.refreshCaptchaBtn.disabled = true;
  dom.refreshCaptchaBtn.classList.add('spinning');
  dom.captchaLoadingOverlay.classList.remove('hidden');

  try {
    const res = await store.fetchHumanChallenge();
    state.captchaChallengeId = res.challengeId;
    dom.captchaImg.src = res.imageUrl;
    dom.captchaAnswerInput.value = '';
    dom.captchaAnswerInput.focus();
  } catch (err) {
    setGateError(err.message || '載入驗證碼失敗，請點擊右側重新整理');
  } finally {
    state.captchaLoading = false;
    dom.refreshCaptchaBtn.disabled = false;
    dom.refreshCaptchaBtn.classList.remove('spinning');
    dom.captchaLoadingOverlay.classList.add('hidden');
  }
}

function showHumanGate(noticeMsg = '') {
  stopAutoSync();
  document.body.classList.add('gate-locked');
  dom.humanGate.classList.remove('hidden');
  dom.gateCheckingView.classList.add('hidden');
  dom.humanGateForm.classList.remove('hidden');
  setGateError(noticeMsg);
  loadHumanCaptcha();
}

function hideHumanGate() {
  dom.humanGate.classList.add('hidden');
  document.body.classList.remove('gate-locked');
}

function handleHumanError(err) {
  if (err && err.code === 'HUMAN_VERIFICATION_REQUIRED') {
    showHumanGate('安全通行憑證已過期（每 2 小時更新一次），請重新完成人機驗證。');
    return true;
  }
  return false;
}

// ==================== Data Fetching & Realtime ====================
async function loadPosts(silent = false) {
  if (!silent) {
    state.loading = true;
    renderFeed();
  }
  dom.refreshFeedBtn.classList.add('spinning');
  try {
    state.posts = await store.fetchPosts();
    state.hasRealtimeUpdates = false;
    dom.realtimeNoticeBtn.classList.add('hidden');
  } catch (err) {
    if (handleHumanError(err)) return;
    showToast(`載入帖子失敗：${err.message}`, 'error');
  } finally {
    state.loading = false;
    dom.refreshFeedBtn.classList.remove('spinning');
    renderAll();
  }
}

async function checkForNewPostsSilently() {
  if (!store.isHumanVerified() || store.mode !== 'cloud' || document.visibilityState !== 'visible') {
    return;
  }
  try {
    const latest = await store.fetchPosts();
    const knownIds = new Set(state.posts.map((p) => p.id));
    const hasNew = latest.some((p) => !knownIds.has(p.id));
    if (hasNew) {
      state.hasRealtimeUpdates = true;
      dom.realtimeNoticeBtn.classList.remove('hidden');
    } else if (latest.length !== state.posts.length) {
      state.posts = latest;
      renderAll();
    }
  } catch (err) {
    if (err?.code === 'HUMAN_VERIFICATION_REQUIRED') {
      handleHumanError(err);
    }
  }
}

function startAutoSync() {
  stopAutoSync();
  if (store.mode !== 'cloud') return;
  state.syncTimerId = window.setInterval(checkForNewPostsSilently, 20000);
}

function stopAutoSync() {
  if (state.syncTimerId) {
    clearInterval(state.syncTimerId);
    state.syncTimerId = null;
  }
}

function setupRealtime() {
  store.subscribeRealtime({
    onActivity: async (payload) => {
      if (!store.isHumanVerified()) return;
      if (payload.kind === 'post') {
        state.hasRealtimeUpdates = true;
        dom.realtimeNoticeBtn.classList.remove('hidden');
      } else if (payload.kind === 'comment' && payload.postId && state.activePostId === payload.postId) {
        try {
          state.activeComments = await store.fetchComments(payload.postId);
          const post = state.posts.find((p) => p.id === payload.postId);
          if (post) post.comments_count = state.activeComments.length;
          renderDetailComments();
          renderFeed();
          renderSidebarWidgets();
        } catch {}
      }
    },
  });
}

// ==================== Setup Wizard Modal ====================
function openSetupModal() {
  const isCloud = store.mode === 'cloud';
  dom.setupStatusBox.classList.toggle('is-cloud', isCloud);
  if (isCloud) {
    const sourceText =
      store.configSource === 'config.js'
        ? '已透過 config.js 全站啟用 Supabase 雲端實時同步'
        : '目前已在本機瀏覽器啟用雲端測試連線（請完成步驟 4 寫入 GitHub config.js 讓所有同學自動連線）';
    dom.setupStatusBox.innerHTML = `<strong>連線狀態：雲端模式運行中</strong><br />${escapeHtml(sourceText)}`;
  } else {
    dom.setupStatusBox.innerHTML = `<strong>連線狀態：本地示範模式</strong><br />尚未設定 Supabase 連線，目前帖子僅存在本機瀏覽器。完成以下步驟即可讓全班同學聯機互動！`;
  }

  dom.setupUrlInput.value = store.supabaseUrl || '';
  dom.setupAnonKeyInput.value = store.supabaseAnonKey || '';
  dom.disconnectOverrideBtn.classList.toggle('hidden', store.configSource !== 'local-override');
  dom.setupDemoTools.classList.toggle('hidden', store.mode === 'cloud');
  updateConfigSnippetPreview();
  openModal(dom.setupModal);
}

function updateConfigSnippetPreview() {
  const url = dom.setupUrlInput.value.trim() || 'https://你的專案ID.supabase.co';
  const key = dom.setupAnonKeyInput.value.trim() || '你的_supabase_anon_public_key';
  dom.configSnippetPreview.textContent = buildConfigJsSnippet(url, key);
}

// ==================== Admin Modal ====================
function openAdminModal() {
  const unlocked = store.isAdminUnlocked();
  dom.adminUnlockForm.classList.toggle('hidden', unlocked);
  dom.adminUnlockedView.classList.toggle('hidden', !unlocked);
  if (!unlocked) {
    dom.adminKeyInput.value = '';
    dom.adminKeyHelp.textContent =
      store.mode === 'cloud'
        ? '請輸入你在 Supabase 建表 SQL 中設定的管理員密鑰（於資料庫端雜湊驗證）。'
        : `目前為本地示範模式，體驗用密鑰為：${DEMO_ADMIN_KEY}`;
    setTimeout(() => dom.adminKeyInput.focus(), 50);
  }
  openModal(dom.adminModal);
}

// ==================== Event Listeners ====================
function bindEvents() {
  // 品牌點擊重置篩選
  dom.brandHomeBtn.addEventListener('click', (e) => {
    e.preventDefault();
    state.category = 'all';
    state.search = '';
    state.activeTag = '';
    dom.searchInput.value = '';
    dom.searchClearBtn.classList.add('hidden');
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // 主題切換（主頁與人機驗證頁共用）
  const toggleTheme = () => {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem('mx_forum_theme', next);
    } catch {}
  };
  dom.themeToggleBtn.addEventListener('click', toggleTheme);
  if (dom.gateThemeToggleBtn) dom.gateThemeToggleBtn.addEventListener('click', toggleTheme);

  // 人機驗證門禁事件
  const handleRefreshCaptcha = () => {
    setGateError('');
    loadHumanCaptcha();
  };
  dom.refreshCaptchaBtn.addEventListener('click', handleRefreshCaptcha);
  dom.captchaImageBtn.addEventListener('click', handleRefreshCaptcha);

  dom.captchaAnswerInput.addEventListener('input', () => {
    dom.captchaAnswerInput.value = dom.captchaAnswerInput.value
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 4);
    if (dom.captchaAnswerInput.value.length > 0) {
      setGateError('');
    }
  });

  dom.humanGateForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const answer = dom.captchaAnswerInput.value.trim();
    if (answer.length < 4) {
      setGateError('請完整輸入圖中 4 位字元');
      shakeCaptchaInput();
      dom.captchaAnswerInput.focus();
      return;
    }

    dom.humanGateSubmitBtn.disabled = true;
    dom.humanGateSubmitBtn.textContent = '驗證中…';
    setGateError('');
    try {
      const res = await store.verifyHumanChallenge(state.captchaChallengeId, answer);
      if (res?.verified) {
        hideHumanGate();
        setupRealtime();
        startAutoSync();
        if (!state.posts.length) {
          await loadPosts();
          handleHashRoute();
        } else {
          renderAll();
        }
        showToast('人機驗證通過，歡迎來到 MX論壇！', 'success');
      } else {
        shakeCaptchaInput();
        const reason = res?.reason || 'wrong_answer';
        if (reason === 'wrong_answer' && Number(res?.remaining_attempts) > 0) {
          setGateError(`驗證碼不正確，還剩 ${res.remaining_attempts} 次機會`);
          dom.captchaAnswerInput.select();
        } else if (reason === 'too_many_attempts') {
          setGateError('嘗試次數已滿，已為你更換新驗證碼');
          await loadHumanCaptcha();
        } else {
          setGateError('驗證碼已失效，已為你更換新驗證碼，請重新輸入');
          await loadHumanCaptcha();
        }
      }
    } catch (err) {
      setGateError(err.message || '驗證失敗，請重試');
      shakeCaptchaInput();
    } finally {
      dom.humanGateSubmitBtn.disabled = false;
      dom.humanGateSubmitBtn.textContent = '驗證並進入 MX論壇';
    }
  });

  // 搜尋
  let searchTimer = null;
  dom.searchInput.addEventListener('input', () => {
    const val = dom.searchInput.value;
    dom.searchClearBtn.classList.toggle('hidden', !val);
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.search = val;
      renderFeed();
    }, 150);
  });

  dom.searchClearBtn.addEventListener('click', () => {
    dom.searchInput.value = '';
    dom.searchClearBtn.classList.add('hidden');
    state.search = '';
    renderFeed();
    dom.searchInput.focus();
  });

  dom.clearFiltersBtn.addEventListener('click', () => {
    state.search = '';
    state.activeTag = '';
    dom.searchInput.value = '';
    dom.searchClearBtn.classList.add('hidden');
    renderFeed();
  });

  // 匿名身份
  const handleReroll = () => {
    const next = store.rerollIdentity();
    renderIdentityPanel();
    showToast(`已更換全新匿名代號：#${next.anonCode}`, 'success');
  };
  dom.rerollIdentityBtn.addEventListener('click', handleReroll);
  if (dom.mobileRerollBtn) dom.mobileRerollBtn.addEventListener('click', handleReroll);

  dom.defaultNicknameInput.addEventListener('input', () => {
    store.setCustomNickname(dom.defaultNicknameInput.value);
    renderIdentityPanel();
  });

  // 板塊切換（桌面 + 行動版）
  const onCategoryClick = (e) => {
    const btn = e.target.closest('[data-category]');
    if (!btn) return;
    state.category = btn.dataset.category;
    renderCategories();
    renderFeed();
  };
  dom.categoryNav.addEventListener('click', onCategoryClick);
  dom.mobileCategoryNav.addEventListener('click', onCategoryClick);

  // 排序切換
  dom.sortTabs.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-sort]');
    if (!btn) return;
    state.sort = btn.dataset.sort;
    renderSortTabs();
    renderFeed();
  });

  // 刷新與實時更新按鈕
  dom.refreshFeedBtn.addEventListener('click', () => loadPosts(true));
  dom.realtimeNoticeBtn.addEventListener('click', () => loadPosts(true));

  // 熱門帖子點擊
  dom.hotPostsList.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-open-post]');
    if (btn) openPostDetail(btn.dataset.openPost);
  });

  // 帖子列表事件委託
  dom.postsList.addEventListener('click', async (e) => {
    const emptyBtn = e.target.closest('[data-empty-action]');
    if (emptyBtn) {
      if (emptyBtn.dataset.emptyAction === 'clear') {
        state.category = 'all';
        state.search = '';
        state.activeTag = '';
        dom.searchInput.value = '';
        dom.searchClearBtn.classList.add('hidden');
        renderAll();
      } else {
        openNewPostModal();
      }
      return;
    }

    const tagBtn = e.target.closest('[data-filter-tag]');
    if (tagBtn) {
      e.stopPropagation();
      state.activeTag = tagBtn.dataset.filterTag;
      renderFeed();
      return;
    }

    const likeBtn = e.target.closest('[data-like-post]');
    if (likeBtn) {
      e.stopPropagation();
      await handleTogglePostLike(likeBtn.dataset.likePost);
      return;
    }

    const shareBtn = e.target.closest('[data-share-post]');
    if (shareBtn) {
      e.stopPropagation();
      const postId = shareBtn.dataset.sharePost;
      const shareUrl = `${window.location.origin}${window.location.pathname}#post/${encodeURIComponent(postId)}`;
      copyText(shareUrl, '帖子分享連結已複製');
      return;
    }

    const pinBtn = e.target.closest('[data-admin-pin]');
    if (pinBtn) {
      e.stopPropagation();
      await handleAdminTogglePin(pinBtn.dataset.adminPin);
      return;
    }

    const delBtn = e.target.closest('[data-admin-delete-post]');
    if (delBtn) {
      e.stopPropagation();
      await handleAdminDeletePost(delBtn.dataset.adminDeletePost);
      return;
    }

    const card = e.target.closest('[data-open-post]');
    if (card) {
      openPostDetail(card.dataset.openPost);
    }
  });

  // 打開發新帖
  const openNewPostModal = () => {
    if (state.category !== 'all') {
      state.selectedPostCategory = state.category;
    }
    renderPostCategoryPicker();
    renderIdentityPanel();
    setEditorTab('post', 'write');
    openModal(dom.newPostModal);
    setTimeout(() => dom.postTitleInput.focus(), 50);
  };
  dom.openNewPostBtn.addEventListener('click', openNewPostModal);
  dom.fabNewPostBtn.addEventListener('click', openNewPostModal);

  // 新帖分類選擇
  dom.postCategoryPicker.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-pick-category]');
    if (!btn) return;
    state.selectedPostCategory = btn.dataset.pickCategory;
    renderPostCategoryPicker();
  });

  // 標題字數統計
  dom.postTitleInput.addEventListener('input', () => {
    dom.postTitleCounter.textContent = `${dom.postTitleInput.value.length} / 120`;
  });

  // 提交新帖
  dom.newPostForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const waitSec = store.getCooldownRemaining('post');
    if (waitSec > 0) {
      showToast(`發帖太快了，請等待 ${waitSec} 秒後再試`, 'error');
      return;
    }

    dom.submitPostBtn.disabled = true;
    dom.submitPostBtn.textContent = '發佈中…';
    try {
      const rawTags = dom.postTagsInput.value
        .split(/[,，\s]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      const created = await store.createPost({
        category: state.selectedPostCategory,
        title: dom.postTitleInput.value,
        content: dom.postContentInput.value,
        nickname: dom.postNicknameInput.value,
        forcePureAnon: dom.postPureAnonCheckbox.checked,
        tags: rawTags,
      });

      state.posts.unshift(created);
      dom.newPostForm.reset();
      dom.postTitleCounter.textContent = '0 / 120';
      closeModal(dom.newPostModal);
      renderAll();
      showToast('帖子已成功發佈！', 'success');
      openPostDetail(created.id);
    } catch (err) {
      if (handleHumanError(err)) return;
      showToast(err.message || '發佈失敗', 'error');
    } finally {
      dom.submitPostBtn.disabled = false;
      dom.submitPostBtn.textContent = '發佈帖子';
    }
  });

  // 帖子詳情內事件委託
  dom.detailShareBtn.addEventListener('click', () => {
    if (!state.activePostId) return;
    const url = `${window.location.origin}${window.location.pathname}#post/${encodeURIComponent(state.activePostId)}`;
    copyText(url, '帖子分享連結已複製');
  });

  dom.postDetailModal.addEventListener('click', async (e) => {
    // 複製程式碼按鈕
    const copyCodeBtn = e.target.closest('[data-copy-code]');
    if (copyCodeBtn) {
      const code = copyCodeBtn.closest('.md-code-wrap')?.querySelector('code')?.textContent || '';
      await copyText(code, '程式碼已複製');
      return;
    }

    // 圖片燈箱
    const img = e.target.closest('[data-lightbox-src]');
    if (img) {
      dom.lightboxImg.src = img.dataset.lightboxSrc;
      dom.imageLightbox.classList.remove('hidden');
      return;
    }

    // 標籤點擊
    const tagBtn = e.target.closest('[data-filter-tag]');
    if (tagBtn) {
      state.activeTag = tagBtn.dataset.filterTag;
      closeModal(dom.postDetailModal);
      renderFeed();
      return;
    }

    // 貼文點讚
    const likePostBtn = e.target.closest('[data-like-post]');
    if (likePostBtn) {
      await handleTogglePostLike(likePostBtn.dataset.likePost);
      return;
    }

    // 評論點讚
    const likeCommentBtn = e.target.closest('[data-like-comment]');
    if (likeCommentBtn) {
      await handleToggleCommentLike(likeCommentBtn.dataset.likeComment);
      return;
    }

    // 跳轉樓層
    const jumpBtn = e.target.closest('[data-jump-floor]');
    if (jumpBtn) {
      const targetEl = $(`comment-floor-${jumpBtn.dataset.jumpFloor}`);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        targetEl.classList.add('highlight');
        setTimeout(() => targetEl.classList.remove('highlight'), 1400);
      }
      return;
    }

    // 回覆某樓層
    const replyBtn = e.target.closest('[data-reply-floor]');
    if (replyBtn) {
      state.replyToFloor = Number(replyBtn.dataset.replyFloor);
      dom.replyTargetText.textContent = `正在回覆 #${state.replyToFloor}（${replyBtn.dataset.replyAuthor}）`;
      dom.replyTargetBanner.classList.remove('hidden');
      setEditorTab('comment', 'write');
      dom.commentContentInput.focus();
      return;
    }

    // 管理員置頂 / 刪帖 / 刪評
    const pinBtn = e.target.closest('[data-admin-pin]');
    if (pinBtn) {
      await handleAdminTogglePin(pinBtn.dataset.adminPin);
      return;
    }

    const delPostBtn = e.target.closest('[data-admin-delete-post]');
    if (delPostBtn) {
      await handleAdminDeletePost(delPostBtn.dataset.adminDeletePost);
      return;
    }

    const delCommentBtn = e.target.closest('[data-admin-delete-comment]');
    if (delCommentBtn) {
      await handleAdminDeleteComment(delCommentBtn.dataset.adminDeleteComment);
    }
  });

  dom.clearReplyTargetBtn.addEventListener('click', () => {
    state.replyToFloor = null;
    dom.replyTargetBanner.classList.add('hidden');
  });

  // 提交評論
  dom.commentForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.activePostId) return;

    const waitSec = store.getCooldownRemaining('comment');
    if (waitSec > 0) {
      showToast(`回覆太快了，請等待 ${waitSec} 秒後再試`, 'error');
      return;
    }

    dom.submitCommentBtn.disabled = true;
    dom.submitCommentBtn.textContent = '送出中…';
    try {
      const created = await store.createComment({
        postId: state.activePostId,
        content: dom.commentContentInput.value,
        nickname: dom.commentNicknameInput.value,
        forcePureAnon: dom.commentPureAnonCheckbox.checked,
        parentFloor: state.replyToFloor,
        showAsOp: dom.commentOpCheckbox.checked,
      });

      if (!state.activeComments.some((c) => c.id === created.id)) {
        state.activeComments.push(created);
      }
      const post = state.posts.find((p) => p.id === state.activePostId);
      if (post) {
        post.comments_count = state.activeComments.length;
      }

      dom.commentContentInput.value = '';
      dom.commentPureAnonCheckbox.checked = false;
      state.replyToFloor = null;
      dom.replyTargetBanner.classList.add('hidden');
      setEditorTab('comment', 'write');

      renderDetailComments();
      renderFeed();
      renderSidebarWidgets();
      showToast('回覆已送出', 'success');
    } catch (err) {
      if (handleHumanError(err)) return;
      showToast(err.message || '回覆失敗', 'error');
    } finally {
      dom.submitCommentBtn.disabled = false;
      dom.submitCommentBtn.textContent = '送出回覆';
    }
  });

  // Cmd/Ctrl + Enter 快速送出回覆
  dom.commentContentInput.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      dom.commentForm.requestSubmit();
    }
  });

  // 編輯 / 預覽頁籤與 Markdown 工具列
  document.addEventListener('click', (e) => {
    const tab = e.target.closest('.editor-tab');
    if (tab) {
      setEditorTab(tab.dataset.target, tab.dataset.editorTab);
      return;
    }

    const mdBtn = e.target.closest('.md-toolbar button[data-md]');
    if (mdBtn) {
      const targetId = mdBtn.closest('.md-toolbar')?.dataset.toolbarFor;
      const textarea = $(targetId);
      insertMarkdownSyntax(textarea, mdBtn.dataset.md);
      return;
    }

    const closeBtn = e.target.closest('[data-close-modal]');
    if (closeBtn) {
      const modal = $(closeBtn.dataset.closeModal);
      if (modal) closeModal(modal);
    }
  });

  // 點擊遮罩關閉 Modal
  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        if (backdrop === dom.confirmModal && state.confirmResolver) {
          state.confirmResolver(false);
          state.confirmResolver = null;
        }
        closeModal(backdrop);
      }
    });
  });

  // 插入圖片表單
  dom.imageInsertForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const safeUrl = sanitizeUrl(dom.imageUrlInput.value);
    if (!safeUrl) {
      showToast('請輸入有效的 http:// 或 https:// 圖片連結', 'error');
      return;
    }
    const alt = dom.imageAltInput.value.trim().replace(/[\[\]]/g, '') || '圖片';
    const textarea = $(state.pendingImageTextareaId);
    if (textarea) {
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const snippet = `\n![${alt}](${safeUrl})\n`;
      textarea.value = textarea.value.slice(0, start) + snippet + textarea.value.slice(end);
      textarea.focus();
    }
    closeModal(dom.imageInsertModal);
  });

  // 確認對話框
  dom.confirmCancelBtn.addEventListener('click', () => {
    if (state.confirmResolver) state.confirmResolver(false);
    state.confirmResolver = null;
    closeModal(dom.confirmModal);
  });

  dom.confirmOkBtn.addEventListener('click', () => {
    if (state.confirmResolver) state.confirmResolver(true);
    state.confirmResolver = null;
    closeModal(dom.confirmModal);
  });

  // 燈箱關閉
  const closeLightbox = () => {
    dom.imageLightbox.classList.add('hidden');
    dom.lightboxImg.src = '';
  };
  dom.lightboxCloseBtn.addEventListener('click', closeLightbox);
  dom.imageLightbox.addEventListener('click', (e) => {
    if (e.target === dom.imageLightbox) closeLightbox();
  });

  // 管理員模式
  dom.adminToggleBtn.addEventListener('click', openAdminModal);
  dom.adminUnlockForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    dom.adminUnlockBtn.disabled = true;
    dom.adminUnlockBtn.textContent = '驗證中…';
    try {
      await store.unlockAdmin(dom.adminKeyInput.value);
      closeModal(dom.adminModal);
      renderAll();
      if (state.activePostId) {
        const post = state.posts.find((p) => p.id === state.activePostId);
        if (post) renderDetailArticle(post);
        renderDetailComments();
      }
      showToast('管理員模式已解鎖', 'success');
    } catch (err) {
      showToast(err.message || '驗證失敗', 'error');
    } finally {
      dom.adminUnlockBtn.disabled = false;
      dom.adminUnlockBtn.textContent = '解鎖管理權限';
    }
  });

  dom.adminLockBtn.addEventListener('click', () => {
    store.lockAdmin();
    closeModal(dom.adminModal);
    renderAll();
    if (state.activePostId) {
      const post = state.posts.find((p) => p.id === state.activePostId);
      if (post) renderDetailArticle(post);
      renderDetailComments();
    }
    showToast('已退出管理員模式', 'info');
  });

  // 雲端設定精靈
  dom.connectionStatusBtn.addEventListener('click', openSetupModal);
  dom.openSetupFromBannerBtn.addEventListener('click', openSetupModal);
  dom.footerSetupBtn.addEventListener('click', openSetupModal);

  dom.setupUrlInput.addEventListener('input', updateConfigSnippetPreview);
  dom.setupAnonKeyInput.addEventListener('input', updateConfigSnippetPreview);

  dom.copySqlBtn.addEventListener('click', () => {
    const sql = buildSupabaseSetupSql(dom.setupAdminKeyInput.value);
    copyText(sql, '已複製完整建表 SQL（含你的專屬管理員密鑰）');
  });

  dom.copyConfigBtn.addEventListener('click', () => {
    copyText(dom.configSnippetPreview.textContent, '已複製 config.js 設定內容');
  });

  dom.cloudConnectForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    dom.testConnectBtn.disabled = true;
    dom.testConnectBtn.textContent = '驗證連線中…';
    try {
      await store.testAndSaveCloudOverride(dom.setupUrlInput.value, dom.setupAnonKeyInput.value);
      closeModal(dom.setupModal);
      showHumanGate('已連線至雲端資料庫，請完成一次人機驗證以載入帖子。');
      showToast('已成功連線至 Supabase 雲端資料庫！', 'success');
    } catch (err) {
      showToast(err.message || '連線失敗', 'error');
    } finally {
      dom.testConnectBtn.disabled = false;
      dom.testConnectBtn.textContent = '測試並立即切換至雲端模式';
    }
  });

  dom.disconnectOverrideBtn.addEventListener('click', async () => {
    await store.clearCloudOverride();
    closeModal(dom.setupModal);
    showHumanGate('已切回本地示範模式，請完成人機驗證繼續。');
    showToast('已切回本地示範模式', 'info');
  });

  dom.resetDemoBtn.addEventListener('click', async () => {
    store.resetDemoData();
    await loadPosts();
    showToast('示範帖子已重置', 'success');
  });

  // 全域快捷鍵
  document.addEventListener('keydown', (e) => {
    if (document.body.classList.contains('gate-locked')) return;
    if (e.key === 'Escape') {
      if (!dom.imageLightbox.classList.contains('hidden')) {
        closeLightbox();
        return;
      }
      const modals = [
        dom.confirmModal,
        dom.imageInsertModal,
        dom.adminModal,
        dom.setupModal,
        dom.newPostModal,
        dom.postDetailModal,
      ];
      for (const m of modals) {
        if (!m.classList.contains('hidden')) {
          if (m === dom.confirmModal && state.confirmResolver) {
            state.confirmResolver(false);
            state.confirmResolver = null;
          }
          closeModal(m);
          return;
        }
      }
      return;
    }

    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || e.metaKey || e.ctrlKey || e.altKey) return;

    if (e.key === '/') {
      e.preventDefault();
      dom.searchInput.focus();
    } else if (e.key.toLowerCase() === 'n' && !document.querySelector('.modal-backdrop:not(.hidden)')) {
      e.preventDefault();
      openNewPostModal();
    }
  });

  // Hash 路由變化（分享連結）
  window.addEventListener('hashchange', handleHashRoute);
}

// ==================== Action Handlers ====================
async function handleTogglePostLike(postId) {
  try {
    const result = await store.togglePostLike(postId);
    const post = state.posts.find((p) => p.id === postId);
    if (post) {
      post.likes_count = result.likes_count;
      renderFeed();
      renderSidebarWidgets();
      if (state.activePostId === postId) {
        renderDetailArticle(post);
      }
    }
  } catch (err) {
    if (handleHumanError(err)) return;
    showToast(err.message || '點讚失敗', 'error');
  }
}

async function handleToggleCommentLike(commentId) {
  try {
    const result = await store.toggleCommentLike(commentId);
    const comment = state.activeComments.find((c) => c.id === commentId);
    if (comment) {
      comment.likes_count = result.likes_count;
      renderDetailComments();
    }
  } catch (err) {
    if (handleHumanError(err)) return;
    showToast(err.message || '點讚失敗', 'error');
  }
}

async function handleAdminTogglePin(postId) {
  try {
    const newPinned = await store.adminTogglePin(postId);
    const post = state.posts.find((p) => p.id === postId);
    if (post) post.is_pinned = newPinned;
    renderAll();
    if (state.activePostId === postId && post) {
      renderDetailArticle(post);
    }
    showToast(newPinned ? '帖子已置頂' : '已取消置頂', 'success');
  } catch (err) {
    showToast(err.message || '操作失敗', 'error');
  }
}

async function handleAdminDeletePost(postId) {
  const ok = await confirmAction({
    title: '刪除帖子',
    message: '確定要永久刪除此帖子及其底下的全部評論嗎？此操作無法復原。',
    okLabel: '永久刪除',
  });
  if (!ok) return;

  try {
    await store.adminDeletePost(postId);
    state.posts = state.posts.filter((p) => p.id !== postId);
    if (state.activePostId === postId) {
      closeModal(dom.postDetailModal);
    }
    renderAll();
    showToast('帖子已刪除', 'success');
  } catch (err) {
    showToast(err.message || '刪除失敗', 'error');
  }
}

async function handleAdminDeleteComment(commentId) {
  const ok = await confirmAction({
    title: '刪除評論',
    message: '確定要刪除此條評論嗎？此操作無法復原。',
    okLabel: '刪除評論',
  });
  if (!ok) return;

  try {
    await store.adminDeleteComment(commentId, state.activePostId);
    state.activeComments = state.activeComments.filter((c) => c.id !== commentId);
    const post = state.posts.find((p) => p.id === state.activePostId);
    if (post) post.comments_count = state.activeComments.length;
    renderDetailComments();
    renderFeed();
    renderSidebarWidgets();
    showToast('評論已刪除', 'success');
  } catch (err) {
    showToast(err.message || '刪除失敗', 'error');
  }
}

function handleHashRoute() {
  const hash = window.location.hash || '';
  const match = hash.match(/^#post\/(.+)$/);
  if (match) {
    const postId = decodeURIComponent(match[1]);
    if (postId && state.activePostId !== postId && state.posts.some((p) => p.id === postId)) {
      openPostDetail(postId, false);
    }
  }
}

// ==================== Bootstrap ====================
async function init() {
  const cfg = window.MX_FORUM_CONFIG || {};
  if (cfg.siteName) {
    dom.siteName.textContent = cfg.siteName;
    document.title = `${cfg.siteName} · ${cfg.siteTagline || '同學們的匿名交流廣場'}`;
  }
  if (cfg.siteTagline) {
    dom.siteTagline.textContent = cfg.siteTagline;
  }

  bindEvents();
  renderAll();

  await store.init();
  renderConnectionStatus();

  if (store.isHumanVerified()) {
    hideHumanGate();
    setupRealtime();
    startAutoSync();
    await loadPosts();
    handleHashRoute();
  } else {
    showHumanGate();
  }
}

init();
