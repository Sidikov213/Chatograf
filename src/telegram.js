// Telegram-specific entry point. The bridge is bundled here, never fetched at runtime.
// It transports interface events only. No account data, chat statistics or files are sent.
import { createPostEvent, onEvent, hasWebviewProxy, isIframe } from '@tma.js/bridge';
import { boot } from './main.js';

function initTelegram() {
  const params = new URLSearchParams(location.hash.slice(1));
  const version = params.get('tgWebAppVersion');
  const preview = (params.get('tgWebAppStartParam') ?? new URLSearchParams(location.search).get('tgWebAppStartParam')) === 'year_preview';
  const theme = params.get('tgWebAppThemeParams');
  // Telegram puts launch data in the fragment our router uses. Discard it before
  // creating history entries. Do not copy initData into storage or the DOM.
  if ([...params.keys()].some(k => k.startsWith('tgWebApp'))) {
    history.replaceState(null, '', location.pathname + location.search);
  }
  if (!hasWebviewProxy() && !window.external?.notify && !(isIframe() && version)) return null;

  const post = createPostEvent(/^\d{1,2}\.\d{1,3}$/.test(version) ? version : '6.0', {onUnsupported: () => {}});
  const send = (...args) => { try { post(...args); } catch { /* detached WebView */ } };
  const doc = document.documentElement;
  doc.classList.add('tg');
  const applyTheme = (palette) => {
    const bg = palette?.bg_color;
    if (!/^#[a-f0-9]{6}$/i.test(bg)) return;
    const [r,g,b] = bg.slice(1).match(/../g).map(s => parseInt(s,16));
    doc.dataset.theme = (r*299 + g*587 + b*114) < 140000 ? 'dark' : 'light';
    send('web_app_set_background_color', {color: doc.dataset.theme === 'dark' ? '#0d0e1a' : '#eef0f7'});
  };
  const inset = (kind, values) => {
    for (const edge of ['top','right','bottom','left']) {
      const px = values?.[edge];
      if (Number.isFinite(px) && px >= 0 && px <= 220) doc.style.setProperty('--tg-' + kind + '-' + edge, px + 'px');
    }
  };
  if (theme) {
    try { applyTheme(JSON.parse(theme)); } catch { /* use the OS theme */ }
  }
  onEvent('theme_changed', e => applyTheme(e?.theme_params));
  onEvent('safe_area_changed', e => inset('safe', e));
  onEvent('content_safe_area_changed', e => inset('content', e));
  onEvent('viewport_changed', e => {
    if (e?.is_state_stable && Number.isFinite(e.height) && e.height > 100 && e.height < 5000) {
      doc.style.setProperty('--tg-height', e.height + 'px');
    }
  });
  const externalUrl = new URL('../', location.href);
  externalUrl.search = externalUrl.hash = '';
  function openSite(address) {
    if (address.protocol === 'https:') send('web_app_open_link', {url: address.href});
    else window.open(address.href, '_blank', 'noopener,noreferrer');
  }
  let previous = null;
  return {
    onBack(cb) { onEvent('back_button_pressed', cb); },
    backVisible(visible) {
      if (previous === visible) return;
      previous = visible;
      send('web_app_setup_back_button', {is_visible:visible});
    },
    openBrowser: () => openSite(externalUrl),
    // Explicit, non-sensitive preview link. The destination is fixed and receives no launch data.
    previewYear: preview ? () => openSite(new URL('year/', externalUrl)) : null,
    ready() {
      if (isIframe()) send('iframe_ready', {reload_supported:false});
      send('web_app_ready');
      send('web_app_expand');
      send('web_app_request_theme');
      send('web_app_request_viewport');
      send('web_app_request_safe_area');
      send('web_app_request_content_safe_area');
      send('web_app_setup_swipe_behavior', {allow_vertical_swipe:false});
    }
  };
}

boot(initTelegram());
