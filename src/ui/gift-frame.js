import { h } from './dom.js';

// Use only the bundled font faces, independent of chat content or page styles.
export function portableFonts() {
  const sheet = document.querySelector('style[data-chatograph]')?.sheet;
  if (!sheet) return '';
  const fonts = ['/* ' + __FONT_LICENSES__ + ' */'];
  for (const rule of sheet.cssRules) {
    if (rule.type !== CSSRule.FONT_FACE_RULE) continue;
    const family = rule.style.getPropertyValue('font-family').replace(/["']/g, '');
    if (['Unbounded', 'Onest'].includes(family) && rule.style.getPropertyValue('src').includes('data:font/')) fonts.push(rule.cssText);
  }
  return fonts.join('\n');
}

// Never pass a URL or arbitrary input to srcdoc. Only giftHtml() output.
export function giftFrame(doc, title, onClose) {
  const frame = h('iframe', { title, sandbox:'allow-same-origin', referrerpolicy:'no-referrer', srcdoc:doc });
  frame.addEventListener('load', () => {
    const inner = frame.contentDocument;
    if (!inner) return;
    // Keep fragment navigation inside the frame without adding a history entry.
    inner.addEventListener('click', event => {
      const link = event.target.closest('a[href^="#"]');
      if (!link) return;
      event.preventDefault();
      const section = inner.getElementById(link.hash.slice(1));
      if (!section) return;
      section.focus({preventScroll:true});
      inner.defaultView.scrollTo({top:section.offsetTop});
    });
    if (onClose) inner.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    });
  });
  return frame;
}
