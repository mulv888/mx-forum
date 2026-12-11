export const CATEGORIES = [
  {
    id: 'all',
    label: '全部帖子',
    shortLabel: '全部',
    desc: '瀏覽所有板塊的最新討論',
    color: '#4F46E5',
    bg: 'rgba(79, 70, 229, 0.10)',
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>`,
  },
  {
    id: 'general',
    label: '綜合吹水',
    shortLabel: '吹水',
    desc: '日常話題、校園趣事與閒聊',
    color: '#2563EB',
    bg: 'rgba(37, 99, 235, 0.10)',
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
  },
  {
    id: 'study',
    label: '學習交流',
    shortLabel: '學習',
    desc: '功課討論、溫書心得與考試攻略',
    color: '#059669',
    bg: 'rgba(5, 150, 105, 0.10)',
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`,
  },
  {
    id: 'confession',
    label: '樹洞心事',
    shortLabel: '樹洞',
    desc: '匿名傾訴、心情筆記與暖心鼓勵',
    color: '#DB2777',
    bg: 'rgba(219, 39, 119, 0.10)',
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`,
  },
  {
    id: 'resources',
    label: '資源分享',
    shortLabel: '資源',
    desc: '筆記整理、實用工具與學習連結',
    color: '#D97706',
    bg: 'rgba(217, 119, 6, 0.11)',
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>`,
  },
  {
    id: 'help',
    label: '校園求助',
    shortLabel: '求助',
    desc: '解題發問、選科建議與疑難雜症',
    color: '#7C3AED',
    bg: 'rgba(124, 58, 237, 0.10)',
    icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
  },
];

export const POST_CATEGORIES = CATEGORIES.filter((c) => c.id !== 'all');

export function getCategoryMeta(id) {
  return CATEGORIES.find((c) => c.id === id) || CATEGORIES[1];
}

export const SORT_OPTIONS = [
  { id: 'latest', label: '最新發布' },
  { id: 'hot', label: '熱門討論' },
  { id: 'likes', label: '最多點讚' },
  { id: 'comments', label: '最多回覆' },
];

const AVATAR_PALETTES = [
  ['#4F46E5', '#EEF2FF'],
  ['#0891B2', '#ECFEFF'],
  ['#059669', '#ECFDF5'],
  ['#D97706', '#FFFBEB'],
  ['#DB2777', '#FDF2F8'],
  ['#7C3AED', '#F5F3FF'],
  ['#DC2626', '#FEF2F2'],
  ['#2563EB', '#EFF6FF'],
  ['#0D9488', '#F0FDFA'],
  ['#EA580C', '#FFF7ED'],
];

export function generateAnonCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  const bytes = new Uint8Array(4);
  if (window.crypto && window.crypto.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 4; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  for (let i = 0; i < 4; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

export function generateClientId() {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(20);
  if (window.crypto && window.crypto.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 20; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  let out = 'mx_';
  for (let i = 0; i < bytes.length; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

export function getAvatarStyle(seed = 'MX01', name = '') {
  const source = `${seed || ''}${name || ''}`;
  let hash = 0;
  for (let i = 0; i < source.length; i++) {
    hash = (hash * 31 + source.charCodeAt(i)) >>> 0;
  }
  const [fg, bg] = AVATAR_PALETTES[hash % AVATAR_PALETTES.length];
  const cleanName = (name || '').trim();
  let initials = '匿';
  if (cleanName && !cleanName.startsWith('匿名同學')) {
    initials = Array.from(cleanName).slice(0, 2).join('').toUpperCase();
  } else if (seed && seed.length >= 2) {
    initials = seed.slice(0, 2).toUpperCase();
  }
  return { fg, bg, initials };
}

export function formatRelativeTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return '剛剛';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} 分鐘前`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} 小時前`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay === 1) {
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return `昨天 ${hh}:${mm}`;
  }
  if (diffDay < 7) return `${diffDay} 天前`;
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const nowYear = new Date().getFullYear();
  return y === nowYear ? `${m}月${d}日` : `${y}/${m}/${d}`;
}

export function formatExactTime(isoString) {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const DEMO_ADMIN_KEY = 'mx-admin-demo';

export function createInitialDemoData() {
  const now = Date.now();
  const minsAgo = (m) => new Date(now - m * 60 * 1000).toISOString();

  const posts = [
    {
      id: 'demo-post-welcome',
      category: 'general',
      title: '歡迎來到 MX論壇！免登入匿名發帖與使用指南',
      content: [
        '歡迎各位同學來到 **MX論壇**！這是一個專屬於我們大家的匿名交流空間。',
        '',
        '### 功能亮點',
        '- **真正免登入匿名**：系統會自動配發隨機代號（例如 `匿名同學 #A3F2`），你也可以隨時在左側點擊「換個馬甲」，或臨時輸入自訂暱稱。',
        '- **五大討論板塊**：綜合吹水、學習交流、樹洞心事、資源分享、校園求助。',
        '- **支援 Markdown 排版與圖片連結**：發帖與評論都支援粗體、清單、程式碼區塊與圖片預覽。',
        '- **跨裝置實時同步**：目前正處於**本地示範模式**，點擊上方狀態列完成 2 分鐘 Supabase 免費配置，即可開啟全班實時聯機！',
        '',
        '> 友善提醒：匿名是為了讓大家更自在地分享想法，請互相尊重、理性交流，切勿人身攻擊或洩露他人私隱。',
      ].join('\n'),
      author_name: 'MX 管理員',
      author_avatar_seed: 'MXAD',
      tags: ['置頂公告', '新手指南'],
      likes_count: 18,
      comments_count: 2,
      is_pinned: true,
      created_at: minsAgo(360),
    },
    {
      id: 'demo-post-study',
      category: 'study',
      title: '數學二次方程與微積分溫習小貼士，大家平時點樣整理錯題？',
      content: [
        '最近做 Past Paper 發覺成日喺同類型的代數轉換扣分，特別係時間緊迫嗰陣容易睇漏負號。',
        '',
        '我自己最近試咗用**三色錯題法**：',
        '1. **藍色**：記低標準解法嘅關鍵第一步',
        '2. **紅色**：標註自己當時卡住或者粗心嘅陷阱位',
        '3. **綠色**：寫一句「下次見到咩關鍵字就即時聯想呢條公式」',
        '',
        '順便貼一段 Python 幫手驗算微分嘅小程式碼：',
        '```python',
        'import sympy as sp',
        'x = sp.Symbol("x")',
        'print(sp.diff(x**3 - 4*x**2 + 7*x, x))',
        '```',
        '大家有冇其他好用的溫書工具或者錯題本模板可以分享？',
      ].join('\n'),
      author_name: '匿名同學 #K8M2',
      author_avatar_seed: 'K8M2',
      tags: ['數學', '溫書技巧', '錯題本'],
      likes_count: 14,
      comments_count: 2,
      is_pinned: false,
      created_at: minsAgo(95),
    },
    {
      id: 'demo-post-confession',
      category: 'confession',
      title: '【樹洞】放學後留在圖書館溫書，突然覺得大家一齊努力嘅感覺幾好',
      content: [
        '平時總覺得考試壓力好大，成日驚自己追唔上進度。',
        '',
        '但係今日傍晚六點幾喺自修室抬起頭，見到窗外面落日嘅橙紅色，隔離枱同學仲好專心寫緊筆記，突然間覺得好似冇咁孤單。',
        '',
        '無論你而家覺得幾攰、或者啱啱考完一次唔理想嘅小測，都想同你講一聲：**加油，我哋一齊撐過去！**',
      ].join('\n'),
      author_name: '黃昏圖書館',
      author_avatar_seed: 'SUN7',
      tags: ['樹洞', '正能量'],
      likes_count: 27,
      comments_count: 1,
      is_pinned: false,
      created_at: minsAgo(42),
    },
    {
      id: 'demo-post-resources',
      category: 'resources',
      title: '整理了幾個超實用的免費學習網站（英語寫作＋物理動畫＋專注計時）',
      content: [
        '最近收集咗幾個無廣告又好用嘅免費工具，分享俾各位同學：',
        '',
        '- **PhET 互動模擬實驗**：物理同化學概念可以直接拖拉參數睇變化，比淨係睇課本易明好多。',
        '- **Pomofocus 番茄鐘**：溫書 25 分鐘休息 5 分鐘，幫自己戒掉成日拎起部手機睇嘅習慣。',
        '- **Markdown 筆記法**：用 `#` 做標題、`>` 做重點引用，溫習之前一眼掃完晒成課核心！',
        '',
        '歡迎大家喺評論區補充自己私藏嘅神器！',
      ].join('\n'),
      author_name: '匿名同學 #R4T9',
      author_avatar_seed: 'R4T9',
      tags: ['資源', '工具推薦'],
      likes_count: 11,
      comments_count: 0,
      is_pinned: false,
      created_at: minsAgo(18),
    },
  ];

  const comments = [
    {
      id: 'demo-c-1',
      post_id: 'demo-post-welcome',
      parent_floor: null,
      content: '介面好乾淨！終於有屬於我哋自己嘅匿名論壇可以吹水同問功課 🎉',
      author_name: '匿名同學 #P3Q8',
      author_avatar_seed: 'P3Q8',
      is_op: false,
      likes_count: 6,
      created_at: minsAgo(310),
    },
    {
      id: 'demo-c-2',
      post_id: 'demo-post-welcome',
      parent_floor: 1,
      content: '同意！而且唔使註冊帳號直接就可以問問題，問「蠢問題」都唔使怕尷尬 haha',
      author_name: '匿名同學 #W9C4',
      author_avatar_seed: 'W9C4',
      is_op: false,
      likes_count: 4,
      created_at: minsAgo(250),
    },
    {
      id: 'demo-c-3',
      post_id: 'demo-post-study',
      parent_floor: null,
      content: '三色錯題法好正！我自己會每個星期日抽 40 分鐘專門重做嗰個星期錯嘅題目，遮住答案再計一次，記性會深好多。',
      author_name: '匿名同學 #H2V6',
      author_avatar_seed: 'H2V6',
      is_op: false,
      likes_count: 5,
      created_at: minsAgo(64),
    },
    {
      id: 'demo-c-4',
      post_id: 'demo-post-study',
      parent_floor: 1,
      content: '多謝分享！我呢個星期日都試吓每週清一次錯題 👍',
      author_name: '匿名同學 #K8M2',
      author_avatar_seed: 'K8M2',
      is_op: true,
      likes_count: 2,
      created_at: minsAgo(51),
    },
    {
      id: 'demo-c-5',
      post_id: 'demo-post-confession',
      parent_floor: null,
      content: '睇完好暖心 🥹 今日數學測驗考砸咗本身好灰，多謝樓主！大家一齊加油！',
      author_name: '匿名同學 #E5N1',
      author_avatar_seed: 'E5N1',
      is_op: false,
      likes_count: 9,
      created_at: minsAgo(24),
    },
  ];

  return { posts, comments };
}
