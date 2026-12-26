// 從「編隊器」網站讀取資料（角色、屬性與命途、規則範本與索引）。資料只存在編隊器的 repo，這裡不保留副本，
// 因此編隊器更新 data/ 後，產生器重新整理就會取得最新內容。GitHub Pages 對所有來源開放 CORS，所以可跨網站讀取。
import { sanitizeRules } from './storage.js';

export const D = { base: '', chars: [], byId: new Map(), elements: [], paths: [], elByName: new Map(), pathByName: new Map(), templates: [] };

export function normalizeBase(input) {
  const u = new URL(String(input).trim(), location.href);
  if (!/^https?:$/.test(u.protocol)) throw new Error('網址必須以 http:// 或 https:// 開頭');
  let p = u.pathname;
  if (/\.[a-z0-9]+$/i.test(p.split('/').pop())) p = p.slice(0, p.lastIndexOf('/') + 1); // 若貼的是 .../index.html，取其所在目錄
  if (!p.endsWith('/')) p += '/';
  return u.origin + p;
}

async function fetchJson(path) {
  const r = await fetch(new URL(path, D.base), { cache: 'no-cache' });
  if (!r.ok) throw new Error(`${path}（HTTP ${r.status}）`);
  return r.json();
}

export const iconUrl = (rel) => (rel ? new URL('icons/' + rel, D.base).href : '');

const derive = (chars, key) => [...new Set(chars.map((c) => c[key]).filter(Boolean))].map((name) => ({ name, key: name, icon: '', color: '' }));
const validList = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x.name === 'string' && x.name) : []);

const BUILTIN_TEMPLATES = [
  { name: '不重複角色', description: '整個組合中，每個角色只能使用 1 次', rules: sanitizeRules({ maxUses: 1 }) },
  { name: '可重複角色（不限次數）', description: '不同隊伍可使用相同角色（單隊內仍不可重複）', rules: sanitizeRules({ unlimited: true }) },
];

function resolveIds(list) {
  return (Array.isArray(list) ? list : []).map(Number).filter((n) => Number.isInteger(n));
}
function resolveKeys(list, items) {
  const map = new Map(items.flatMap((it) => [[it.key, it.name], [it.name, it.name]]));
  return (Array.isArray(list) ? list : []).map((x) => map.get(String(x))).filter(Boolean);
}

/** 目前編隊器 repo 中 rule_template_index.json 列出的檔名 */
export async function loadIndex() {
  try {
    const j = await fetchJson('data/rule_template_index.json');
    return Array.isArray(j?.templates) ? j.templates.map(String) : [];
  } catch { return []; }
}

/** 讀取資料。characters.json 讀取失敗時丟出錯誤（通常代表資料來源網址不正確） */
export async function loadData() {
  const raw = await fetchJson('data/characters.json');
  const seen = new Set();
  const chars = [];
  for (const c of Array.isArray(raw) ? raw : []) {
    const id = Number(c?.id);
    if (!Number.isInteger(id) || seen.has(id)) continue;
    seen.add(id);
    chars.push({ id, name: String(c.name ?? ''), icon: String(c.icon ?? ''), path: String(c.path ?? ''), element: String(c.element ?? ''), rarity: Number.isInteger(Number(c.rarity)) ? Number(c.rarity) : 0 });
  }
  let ep = null;
  try { ep = await fetchJson('data/elements_and_paths.json'); } catch { /* 缺少時由角色資料推導 */ }
  D.chars = chars;
  D.byId = new Map(chars.map((c) => [c.id, c]));
  D.elements = validList(ep?.elements); if (!D.elements.length) D.elements = derive(chars, 'element');
  D.paths = validList(ep?.paths); if (!D.paths.length) D.paths = derive(chars, 'path');
  D.elByName = new Map(D.elements.map((x) => [x.name, x]));
  D.pathByName = new Map(D.paths.map((x) => [x.name, x]));

  D.templates = [...BUILTIN_TEMPLATES];
  for (const file of await loadIndex()) {
    try {
      const t = await fetchJson('data/rule_templates/' + encodeURI(file));
      if (!t?.name) throw new Error('缺少 name');
      const r = t.rules ?? {};
      D.templates.push({ name: String(t.name), description: String(t.description ?? ''), file,
        rules: sanitizeRules({ ...r, bannedElements: resolveKeys(r.bannedElements, D.elements), bannedPaths: resolveKeys(r.bannedPaths, D.paths), trial: resolveIds(r.trial), exempt: resolveIds(r.exempt) }) });
    } catch (e) { console.warn(`規則範本 ${file} 載入失敗`, e); }
  }
}
