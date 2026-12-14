export interface RouteSeoMeta {
  title: string;
  description: string;
  path?: string;
}

function setMetaTag(attrName: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.querySelector<HTMLMetaElement>(`meta[${attrName}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonicalLink(href: string): void {
  if (typeof document === 'undefined') return;
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function applyRouteSeo({ title, description, path }: RouteSeoMeta): void {
  if (typeof document === 'undefined') return;
  document.title = title;

  const cleanDesc = description.trim();
  setMetaTag('name', 'description', cleanDesc);
  setMetaTag('property', 'og:title', title);
  setMetaTag('property', 'og:description', cleanDesc);
  setMetaTag('name', 'twitter:title', title);
  setMetaTag('name', 'twitter:description', cleanDesc);

  if (typeof window !== 'undefined') {
    const targetPath = path ?? window.location.pathname;
    const canonicalUrl = `${window.location.origin}${targetPath.startsWith('/') ? targetPath : `/${targetPath}`}`;
    setCanonicalLink(canonicalUrl);
    setMetaTag('property', 'og:url', canonicalUrl);
  }
}
