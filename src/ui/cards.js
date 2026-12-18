export function escapeText(value) {
  return String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;')
    .replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
}

export function picture(index, size = '') {
  return `<div aria-hidden="true" class="art tile-${index} ${size}"></div>`;
}

export function choices(list, attr, selected = -1, alphabet = 'ABCDEF') {
  return `<div class="pick-list">${list.map((label,i)=>`
    <button class="pick ${i===selected?'chosen':''}" data-${attr}="${i}">
      <span>${alphabet[i]}</span>${label}
    </button>`).join('')}</div>`;
}

export function heading(first, last = '') {
  return `<h1 class="headline">${first}${last ? `<br><em>${last}</em>` : ''}</h1>`;
}

export function masthead(action) {
  return `<header class="topbar">
    <button data-action="go-home" class="brand-wrap" aria-label="人生刻度首页">
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <rect width="28" height="28" rx="8" fill="#0047DF"/>
        <path d="M6 20L10 10M12 20L17 6M19 20L22 12" stroke="white" stroke-width="3"/>
      </svg>人生刻度 <small>LIFE SCALE</small>
    </button>${action}</header>`;
}

export async function copyText(text, fallback = '请长按复制') {
  try { await navigator.clipboard.writeText(text); return true; }
  catch { window.prompt(fallback,text); return false; }
}
