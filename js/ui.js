// 規則編輯介面：外觀與操作與編隊器的「陣容規則設定」相同（樣式來自 css/style.css）。
import { D, iconUrl } from './data.js';
import { createFilter, applyFilter, sortChars } from './filters.js';
import { $, el, modal } from './dom.js';

// ───── 角色卡（整張圖片，左上屬性、左下命途） ─────
function bindImg(img, host, ch) {
  img.alt = ch.name;
  host.dataset.name = ch.name;
  host.dataset.rarity = ch.rarity; // 底色依星級（5 星金色、4 星紫色）
  if (!ch.icon) { host.classList.add('is-missing-img'); return; }
  img.addEventListener('error', () => host.classList.add('is-missing-img'), { once: true });
  img.src = iconUrl(ch.icon);
}

function pathIcon(name) {
  const span = el('span', { class: 'bar-ico bar-path' });
  const p = D.pathByName.get(name);
  if (p?.icon) {
    const img = el('img', { alt: name, title: name, draggable: false });
    img.addEventListener('error', () => img.remove(), { once: true });
    img.src = iconUrl(p.icon);
    span.append(img);
  }
  return span;
}

function elementIcon(name) {
  const span = el('span', { class: 'bar-ico bar-el', title: name });
  if (!name) return span;
  const e = D.elByName.get(name);
  const fallback = () => { span.replaceChildren(name.slice(0, 1)); span.classList.add('is-fallback'); span.style.setProperty('--el', e?.color || '#667'); };
  if (e?.icon) {
    const img = el('img', { alt: name, draggable: false });
    img.addEventListener('error', fallback, { once: true });
    img.src = iconUrl(e.icon);
    span.append(img);
  } else fallback();
  return span;
}

function createCharCard(ch) {
  const n = el('button', { class: 'char is-owned is-plain', type: 'button' });
  n.dataset.id = ch.id;
  n.title = ch.name;
  n.setAttribute('aria-label', ch.name);
  const img = el('img', { class: 'char-img', draggable: false });
  bindImg(img, n, ch);
  const e = elementIcon(ch.element), p = pathIcon(ch.path);
  e.classList.add('ov', 'ov-tl');
  p.classList.add('ov', 'ov-bl');
  n.append(img, e, p);
  return n;
}

// ───── 篩選列（文字、命途、屬性、星級） ─────
function iconImg(it) {
  const img = el('img', { class: 'opt-icon', alt: '', draggable: false });
  img.addEventListener('error', () => img.remove(), { once: true });
  img.src = iconUrl(it.icon);
  return img;
}

function starIcons(n, label) { // 星級以 icons/UI/star.png 重複 n 次表示（圖檔來自編隊器網站）；缺圖時退回文字 ★
  const wrap = el('span', { class: 'stars', title: label });
  wrap.setAttribute('role', 'img');
  wrap.setAttribute('aria-label', label);
  for (let i = 0; i < n; i++) {
    const img = el('img', { class: 'opt-star', alt: '', draggable: false });
    img.addEventListener('error', () => img.replaceWith(el('span', { class: 'star-fb', textContent: '★' })), { once: true });
    img.src = iconUrl('UI/star.png');
    wrap.append(img);
  }
  return wrap;
}

/** 收合時的標題：標籤文字＋已選條件數量，例如「屬性 (3)」 */
function updateSummary(box, filter, key, items) {
  const n = items.filter((it) => filter[key].has(it.value ?? it.name)).length;
  $('summary', box).replaceChildren(el('span', { class: 'ms-sum', textContent: box.dataset.label + (n ? ` (${n})` : '') }));
  box.classList.toggle('has-value', n > 0);
}

function buildFilterBar(host, filter, onChange) {
  const text = el('input', { class: 'field', type: 'search', placeholder: '文字搜尋', autocomplete: 'off' });
  text.setAttribute('aria-label', '文字搜尋');
  text.addEventListener('input', () => { filter.text = text.value; onChange(); });
  const rarityItems = [...new Set(D.chars.map((c) => c.rarity).filter((r) => r > 0))].sort((a, b) => b - a).map((r) => ({ name: `${r} 星`, value: r, stars: r }));
  const groups = [['命途', D.paths, 'paths'], ['屬性', D.elements, 'elements'], ['星級', rarityItems, 'rarities']];
  const boxes = groups.map(([label, items, key]) => {
    const box = el('details', { class: 'ms', dataset: { label } }, el('summary'), el('div', { class: 'ms-menu' }));
    $('.ms-menu', box).replaceChildren(...items.map((it) => {
      const value = it.value ?? it.name;
      const cb = el('input', { type: 'checkbox', value });
      cb.addEventListener('change', () => { filter[key][cb.checked ? 'add' : 'delete'](value); updateSummary(box, filter, key, items); onChange(); });
      const lab = el('label', {}, cb);
      if (it.stars) lab.append(starIcons(it.stars, it.name));
      else { if (it.icon) lab.append(iconImg(it)); lab.append(el('span', { textContent: it.name })); }
      return lab;
    }));
    box.addEventListener('toggle', () => { if (box.open) boxes.forEach((o) => { if (o !== box) o.open = false; }); });
    updateSummary(box, filter, key, items);
    return box;
  });
  host.replaceChildren(text, ...boxes);
}

// ───── 角色挑選視窗 ─────
export function pickCharacters(title, initial) {
  const sel = new Set(initial);
  const filter = createFilter();
  const host = el('div', { class: 'filters' });
  const count = el('p', { class: 'picker-count' });
  const grid = el('div', { class: 'picker-grid' });
  const order = new Map(D.elements.map((e, i) => [e.name, i]));
  const draw = () => {
    grid.replaceChildren(...sortChars(applyFilter(D.chars, filter, () => null), () => null, order).map((ch) => {
      const n = createCharCard(ch);
      n.classList.toggle('is-picked', sel.has(ch.id));
      n.addEventListener('click', () => {
        if (sel.has(ch.id)) sel.delete(ch.id); else sel.add(ch.id);
        n.classList.toggle('is-picked', sel.has(ch.id));
        count.textContent = `已選擇 ${sel.size} 名（點擊角色切換選取）`;
      });
      return n;
    }));
    count.textContent = `已選擇 ${sel.size} 名（點擊角色切換選取）`;
  };
  buildFilterBar(host, filter, draw);
  draw();
  return modal({
    title, wide: true, fixed: true, body: [host, count, grid],
    actions: [{ label: '取消', value: null }, { label: '確定', cls: 'btn-gold', get value() { return [...sel]; } }],
  });
}

// ───── 規則區渲染與操作 ─────
function toggleGrid(sel, items, picked, group) {
  $(sel).replaceChildren(...items.map((it) => {
    const on = picked.includes(it.name);
    const b = el('button', { type: 'button', class: 'toggle-btn' + (on ? ' is-on' : ''), dataset: { action: 'rule-toggle', group, name: it.name } });
    b.setAttribute('aria-pressed', String(on));
    if (it.icon) b.append(iconImg(it));
    b.append(el('span', { textContent: it.name }));
    return b;
  }));
}

function chipArea(sel, ids, group) {
  const chips = ids.map((id) => {
    const ch = D.byId.get(id) ?? { id, name: `ID ${id}`, icon: '', rarity: 0 };
    const ico = el('span', { class: 'chip-ico', dataset: { rarity: ch.rarity } });
    if (ch.icon) { const img = el('img', { alt: '', draggable: false }); img.addEventListener('error', () => img.remove(), { once: true }); img.src = iconUrl(ch.icon); ico.append(img); }
    const x = el('button', { type: 'button', class: 'chip-x', textContent: '✕', dataset: { action: 'rule-chip-remove', group, id } });
    x.setAttribute('aria-label', `移除 ${ch.name}`);
    return el('span', { class: 'chip' }, ico, el('span', { textContent: ch.name }), x);
  });
  if (!chips.length) chips.push(el('span', { class: 'chip-empty', textContent: '尚未選擇' }));
  $(sel).replaceChildren(...chips, el('button', { type: 'button', class: 'btn btn-sm', dataset: { action: 'rule-pick', group }, textContent: '＋ 從角色池選擇' }));
}

/** 依草稿 draft（{ name, rules }）更新規則區的所有元件 */
export function renderRules(draft) {
  const r = draft.rules;
  $('#rule-name').value = draft.name;
  const inp = $('#rule-max');
  inp.type = r.unlimited ? 'text' : 'number';
  inp.value = r.unlimited ? '不限次數' : String(r.maxUses);
  inp.disabled = r.unlimited;
  $('#rule-unlimited').checked = r.unlimited;
  $('[data-action="rule-max-minus"]').disabled = r.unlimited || r.maxUses <= 1;
  $('[data-action="rule-max-plus"]').disabled = r.unlimited;
  toggleGrid('#rule-elements', D.elements, r.bannedElements, 'bannedElements');
  toggleGrid('#rule-paths', D.paths, r.bannedPaths, 'bannedPaths');
  chipArea('#rule-trial', r.trial, 'trial');
  chipArea('#rule-exempt', r.exempt, 'exempt');
  $('#rule-template').replaceChildren(el('option', { value: '', textContent: '選擇範本…' }),
    ...D.templates.map((t, i) => el('option', { value: String(i), textContent: t.name, title: t.description })));
}

/** 處理規則區的按鈕操作並修改草稿。回傳 true 表示草稿已變動，呼叫端需重繪 */
export async function handleRuleAction(a, btn, draft) {
  const r = draft.rules;
  if (a === 'rule-max-minus') r.maxUses = Math.max(1, r.maxUses - 1);
  else if (a === 'rule-max-plus') r.maxUses = Math.min(99, r.maxUses + 1);
  else if (a === 'rule-toggle') {
    const arr = r[btn.dataset.group], i = arr.indexOf(btn.dataset.name);
    if (i >= 0) arr.splice(i, 1); else arr.push(btn.dataset.name);
  } else if (a === 'rule-chip-remove') r[btn.dataset.group] = r[btn.dataset.group].filter((x) => x !== Number(btn.dataset.id));
  else if (a === 'rule-pick') {
    const g = btn.dataset.group;
    const res = await pickCharacters(g === 'trial' ? '選擇試用角色' : '選擇不受禁用規則束縛的角色', r[g]);
    if (!res) return false;
    r[g] = res;
  } else return false;
  return true;
}
