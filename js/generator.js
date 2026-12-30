// 規則範本產生器（獨立專案）：資料一律從編隊器網站讀取；產出範本檔與更新後的索引檔，由維護者放進編隊器的 repo。
import { DEFAULT_BASE } from './config.js';
import { D, loadData, loadIndex, normalizeBase } from './data.js';
import { defaultRules } from './storage.js';
import { renderRules, handleRuleAction } from './ui.js';
import { $, $$, el, toast, modal, fieldGroup } from './dom.js';
import { createCombo } from './combo.js';

const BASE_KEY = 'hsr-gen:base';
const INDEX_FILE = 'rule_template_index.json';
const FILE_RE = /^[^\\/:*?"<>|\s]+\.json$/i;
const clone = (o) => JSON.parse(JSON.stringify(o));

let draft = { name: '', rules: defaultRules() }; // 編輯中的範本（名稱＋規則）
let meta = { file: '', description: '' };        // 檔名與說明
let indexList = [];                              // 編隊器 repo 目前的 rule_template_index.json 檔名清單

// ───── 資料來源（編隊器網站網址） ─────
function initialBase() {
  const q = new URLSearchParams(location.search).get('base');
  try { if (q) { const b = normalizeBase(q); localStorage.setItem(BASE_KEY, b); return b; } } catch { /* 忽略無效參數 */ }
  return localStorage.getItem(BASE_KEY) || DEFAULT_BASE || '';
}

function setStatus(text, bad = false) {
  const s = $('#gen-status');
  s.textContent = text;
  s.classList.toggle('is-bad', bad);
}

/** 連線並載入資料；成功回傳 true */
async function connect(base) {
  setStatus('讀取資料中…');
  const prev = D.base;
  D.base = base;
  try {
    await loadData();
    indexList = await loadIndex();
  } catch (e) {
    D.base = prev;
    console.warn(e);
    setStatus(`無法讀取編隊器的資料（${e.message}）`, true);
    return false;
  }
  localStorage.setItem(BASE_KEY, base);
  $('#gen-base').textContent = base;
  const back = $('#gen-back');
  back.href = base;
  back.hidden = false;
  setStatus(`已讀取 ${D.chars.length} 名角色、${D.templates.length} 個範本`);
  return true;
}

async function askBase(message = '') {
  const input = el('input', { class: 'field', type: 'url', value: D.base || '', placeholder: 'https://你的帳號.github.io/hsr-roster-team-builder/', spellcheck: false });
  const err = el('p', { class: 'form-error', textContent: message });
  const res = await modal({
    title: '設定資料來源',
    body: [
      el('p', { textContent: '請輸入「編隊器」網站的網址（GitHub Pages）。產生器會從那裡讀取角色、屬性與命途、規則範本，不另外保存資料。' }),
      fieldGroup('編隊器網址', input), err,
    ],
    actions: [
      { label: '取消', value: null },
      { label: '確定', cls: 'btn-gold',
        validate() { try { normalizeBase(input.value); return true; } catch (e) { err.textContent = e.message || '網址格式不正確'; return false; } },
        get value() { return normalizeBase(input.value); } },
    ],
  });
  if (!res) return false;
  if (await connect(res)) { render(); fillMeta(); return true; }
  return askBase('無法從這個網址讀取資料，請確認是編隊器網站的根目錄網址，且已啟用 GitHub Pages。');
}

// ───── 輸出 ─────
/** 屬性／命途改以 elements_and_paths.json 的 key 記錄；角色以 id */
const keyOf = (items, name) => items.find((i) => i.name === name)?.key ?? name;

function templateObject() {
  const r = draft.rules, desc = meta.description.trim();
  return {
    name: draft.name.trim(),
    ...(desc ? { description: desc } : {}),
    rules: {
      maxUses: r.maxUses, unlimited: r.unlimited,
      bannedElements: r.bannedElements.map((n) => keyOf(D.elements, n)),
      bannedPaths: r.bannedPaths.map((n) => keyOf(D.paths, n)),
      trial: [...r.trial], exempt: [...r.exempt],
    },
  };
}

/** 縮排 2 格，但短陣列維持在同一行，方便閱讀 */
const pretty = (o) => JSON.stringify(o, null, 2).replace(/\[\n\s+([^[\]{}]*?)\n\s+\]/g, (_, inner) => '[' + inner.replace(/,\n\s+/g, ', ') + ']');

function renderOutput() {
  const file = meta.file.trim();
  const fileOk = FILE_RE.test(file);
  const nameOk = !!draft.name.trim();
  const problems = [];
  if (!D.base) problems.push('尚未設定資料來源');
  if (!nameOk) problems.push('請輸入範本名稱');
  if (!fileOk) problems.push('檔名需以 .json 結尾，且不可含空白或 / \\ : * ? " < > |');

  const note = $('#gen-file-note');
  note.className = 'rule-hint';
  if (fileOk && indexList.includes(file)) { note.textContent = '索引中已有同名範本，放入後會覆蓋原檔。'; note.classList.add('field-warn'); }
  else note.textContent = fileOk ? '新範本：索引檔會加入此檔名。' : '';

  $('#gen-file-label').textContent = fileOk ? `data/rule_templates/${file}` : '';
  $('#gen-json').value = pretty(templateObject());
  const list = fileOk && !indexList.includes(file) ? [...indexList, file] : indexList;
  $('#gen-index').value = JSON.stringify({ templates: list }, null, 2);
  $('#gen-problems').textContent = problems.join('；');
  const ok = !problems.length;
  for (const id of ['gen-copy-json', 'gen-dl-json', 'gen-copy-index', 'gen-dl-index']) $('#' + id).disabled = !ok;
}

function render() { if (D.base) renderRules(draft); renderOutput(); }
function fillMeta() { $('#gen-file').value = meta.file; $('#gen-desc').value = meta.description; }

function reset() {
  draft = { name: '', rules: defaultRules() };
  meta = { file: '', description: '' };
  fillMeta();
  render();
}

// ───── 複製／下載 ─────
async function copyText(text, ta) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* 改用舊式複製 */ }
  try { ta.select(); return document.execCommand('copy'); } catch { return false; }
}

function download(filename, text) {
  const url = URL.createObjectURL(new Blob([text + '\n'], { type: 'application/json' }));
  const a = el('a', { href: url, download: filename });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// ───── 事件 ─────
function bind() {
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (btn && D.base && await handleRuleAction(btn.dataset.action, btn, draft)) render();
    $$('details.ms[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; }); // 點外部關閉多選選單
  });
  $('#rule-name').addEventListener('input', (e) => { draft.name = e.target.value; renderOutput(); });
  $('#gen-file').addEventListener('input', (e) => { meta.file = e.target.value; renderOutput(); });
  $('#gen-desc').addEventListener('input', (e) => { meta.description = e.target.value; renderOutput(); });
  $('#rule-max').addEventListener('input', (e) => {
    const n = Math.floor(Number(e.target.value));
    if (n >= 1) { draft.rules.maxUses = Math.min(99, n); renderOutput(); }
  });
  $('#rule-max').addEventListener('change', render);
  $('#rule-unlimited').addEventListener('change', (e) => { draft.rules.unlimited = e.target.checked; render(); });
  createCombo($('#rule-template-combo'), { // 載入現有範本到編輯區（含名稱、檔名、說明）：下拉選擇或輸入文字搜尋
    items: () => D.templates.map((t) => ({ label: t.name, title: t.description })),
    onPick: (i) => {
      const t = D.templates[i];
      if (!t) return;
      draft = { name: t.name, rules: clone(t.rules) };
      meta = { file: t.file ?? '', description: t.description ?? '' };
      fillMeta();
      render();
      toast('已載入範本');
    },
  });
  const copy = (id) => async () => toast((await copyText($('#' + id).value, $('#' + id))) ? '已複製' : '無法自動複製，請手動選取文字');
  $('#gen-copy-json').addEventListener('click', copy('gen-json'));
  $('#gen-copy-index').addEventListener('click', copy('gen-index'));
  $('#gen-dl-json').addEventListener('click', () => download(meta.file.trim(), $('#gen-json').value));
  $('#gen-dl-index').addEventListener('click', () => download(INDEX_FILE, $('#gen-index').value));
  $('#gen-reset').addEventListener('click', reset);
  $('#gen-set-base').addEventListener('click', () => askBase());
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $$('details.ms[open]').forEach((d) => (d.open = false)); });
}

async function init() {
  bind();
  fillMeta();
  render();
  const base = initialBase();
  if (base && await connect(normalizeBase(base))) { render(); return; }
  await askBase(base ? '無法讀取已儲存的資料來源，請重新輸入。' : '');
}
init();
