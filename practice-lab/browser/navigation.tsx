import { createContext, useContext, useMemo, forwardRef } from 'react';

export const BASE = 'https://tsaat.practice.invalid';
export const NavigationContext = createContext('/');

export function practiceLocation() {
  return new URL(location.hash.startsWith('#/') ? location.hash.slice(1) : '/', BASE);
}

export function currentRoute() {
  const url = practiceLocation();
  return url.pathname + url.search;
}

// Next's native history integration updates useSearchParams without rerunning
// a server page. Risk and topology tabs rely on this to keep focus and panels.
export function shallowNavigate(href: string) {
  const url = new URL(href, practiceLocation());
  if (url.origin !== BASE || url.pathname !== practiceLocation().pathname) return;
  history.replaceState(history.state, '', '#' + url.pathname + url.search + url.hash);
  window.dispatchEvent(new Event('practice:shallow-navigation'));
}

// A native document transition discards pending component work and open
// dialogs. Recreate the layout without requesting the file-created Blob URL
// from its document's opaque origin.
export function navigateDocument(href: string, replace = false) {
  const url = new URL(href, practiceLocation());
  if (url.origin !== BASE) return;
  const hash = '#' + url.pathname + url.search + url.hash;
  if (replace) history.replaceState(history.state, '', hash);
  else history.pushState(history.state, '', hash);
  window.dispatchEvent(new Event('practice:document-navigation'));
}

export function navigate(href: string, replace = false) {
  const url = new URL(href, practiceLocation());
  if (url.origin !== BASE) throw Error('Unknown workspace address.');
  const hash = '#' + url.pathname + url.search + url.hash;
  if (location.hash !== hash) {
    if (replace) history.replaceState(history.state, '', hash);
    else history.pushState(history.state, '', hash);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }
  if (url.hash) document.getElementById(decodeURIComponent(url.hash.slice(1)))?.scrollIntoView();
}

// A file-launched Blob cannot use Web Storage and can lose history.state on
// refresh. Its browsing-context name persists with this guide-launched window.
export const practiceStorage = {
  getItem: (_key: string) => window.name.split(':')[2] || null,
  setItem: (_key: string, value: string | null) => {
    const session = window.name.split(':', 2).join(':');
    window.name = value && /^[a-z][a-z0-9-]*$/.test(value) ? session + ':' + value : session;
  },
  removeItem(key: string) { this.setItem(key, null); }
};

export function installPracticeNavigation() {
  const marker = document.getElementById('practice-launch')!;
  // Save the pristine self-contained document before React mounts. Each new
  // tab receives its own launch marker and the same bundled data and assets.
  const template = '<!doctype html>\n' + document.documentElement.outerHTML;
  const markerHtml = marker.outerHTML;
  // A native fragment here names the Blob route. Restore the nested section
  // once its source page renders, including on bookmarks and browser Forward.
  let pendingSection: MutationObserver | undefined;
  function restoreSection() {
    pendingSection?.disconnect();
    const fragment = practiceLocation().hash;
    if (!fragment) return;
    const id = decodeURIComponent(fragment.slice(1));
    function scroll() {
      const section = document.getElementById(id);
      if (!section) return false;
      section.scrollIntoView();
      pendingSection?.disconnect();
      return true;
    }
    if (!scroll()) {
      pendingSection = new MutationObserver(scroll);
      pendingSection.observe(document.getElementById('practice-root')!, { childList: true, subtree: true });
    }
  }
  window.addEventListener('hashchange', restoreSection);
  restoreSection();
  const onLink = (event: MouseEvent, popup = false) => {
    if (event.defaultPrevented || event.altKey || (event.type === 'auxclick' ? event.button !== 1 : event.button !== 0)) return;
    const anchor = event.target instanceof Element ? event.target.closest('a') : null;
    const href = anchor?.getAttribute('href');
    if (!href || anchor!.hasAttribute('download') || href.startsWith('//')) return;
    if (!href.startsWith('/') && !href.startsWith('#') && !href.startsWith('?')) return;
    const target = href.startsWith('#/') ? href.slice(1) : href;
    const url = new URL(target, practiceLocation());
    if (url.origin !== BASE) return;
    event.preventDefault();
    const route = url.pathname + url.search + url.hash;
    if (event.button === 1 || event.ctrlKey || event.metaKey || event.shiftKey || anchor!.getAttribute('target') === '_blank') {
      const child = window.open('about:blank', '_blank', popup ? 'popup' : undefined);
      if (!child) return;
      child.opener = null;
      const token = Array.from(crypto.getRandomValues(new Uint8Array(16)), value => value.toString(16).padStart(2, '0')).join('');
      const childMarker = marker.cloneNode(false) as HTMLScriptElement;
      childMarker.textContent = JSON.stringify({ windowToken: token });
      const persona = practiceStorage.getItem('');
      child.name = 'tsaat-practice:' + token + (persona ? ':' + persona : '');
      const childUrl = URL.createObjectURL(new Blob([template.replace(markerHtml, () => childMarker.outerHTML)], {type:'text/html'}));
      child.location.replace(childUrl + '#' + route);
      const cleanup = window.setInterval(() => {
        if (child.closed) { URL.revokeObjectURL(childUrl); window.clearInterval(cleanup); }
      }, 2000);
      return;
    }
    if (href.startsWith('/')) navigateDocument(route);
    else navigate(route, anchor!.hasAttribute('data-practice-replace'));
  };
  // The app requests a separate window for device drill-throughs. Open its
  // guide-authorized copy before the source click handler sees the Blob URL.
  document.addEventListener('click', event => {
    if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey
      && event.target instanceof Element && event.target.closest('a[data-explorer-window]')) {
      onLink(event, true);
    }
  }, true);
  document.addEventListener('click', onLink);
  document.addEventListener('auxclick', onLink);
}

export function usePathname() { return new URL(useContext(NavigationContext), BASE).pathname; }
export function useSearchParams() {
  const route = useContext(NavigationContext);
  return useMemo(() => new URL(route, BASE).searchParams, [route]);
}
const router = {
  push: (href: string) => navigate(href), replace: (href: string) => navigate(href, true),
  back: () => history.back(), forward: () => history.forward(), prefetch: () => {}
};
export function useRouter() { return router; }
export function redirect(href: string) { queueMicrotask(() => navigate(href, true)); }
export class MissingPage extends Error {}
export function notFound(): never { throw new MissingPage(); }

export const Link = forwardRef<HTMLAnchorElement, any>(function Link({ href, prefetch, replace, scroll, ...props }, ref) {
  return <a {...props} ref={ref} href={href.startsWith('/') ? '#' + href : href} data-practice-replace={replace || undefined} />;
});
export default Link;
