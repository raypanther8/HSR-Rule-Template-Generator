// 規則的預設值與驗證（與編隊器 js/storage.js 的 sanitizeRules 同一套規則）
const str = (v) => (v == null ? '' : String(v).trim());
function toCharId(v) {
  if (v === null || v === undefined || v === '' || typeof v === 'boolean') return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 ? n : null;
}
const strList = (v) => [...new Set((Array.isArray(v) ? v : []).map(str).filter(Boolean))];
const idList = (v) => [...new Set((Array.isArray(v) ? v : []).map(toCharId).filter((x) => x !== null))];

export const defaultRules = () => ({ maxUses: 1, unlimited: false, bannedElements: [], bannedPaths: [], trial: [], exempt: [] });

export function sanitizeRules(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const n = Math.floor(Number(r.maxUses));
  return {
    maxUses: Number.isFinite(n) && n >= 1 ? Math.min(n, 99) : 1,
    unlimited: r.unlimited === true,
    bannedElements: strList(r.bannedElements), bannedPaths: strList(r.bannedPaths),
    trial: idList(r.trial), exempt: idList(r.exempt),
  };
}
