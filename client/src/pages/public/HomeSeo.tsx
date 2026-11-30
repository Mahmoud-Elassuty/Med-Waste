import { useEffect } from 'react';
import { site, type SiteContent } from '../../content/site';
import { t } from '../../lib/i18n';

type SeoAttribute = 'content' | 'href';

function upsertHeadElement<K extends 'meta' | 'link'>(
  tag: K,
  selector: string,
  keyAttribute: string,
  keyValue: string,
  attribute: SeoAttribute,
  value: string,
  created: Element[],
  previousValues: Map<Element, string | null>,
): void {
  let element = document.head.querySelector<HTMLElement>(selector);
  if (!element) {
    element = document.createElement(tag);
    created.push(element);
    document.head.append(element);
  } else if (!previousValues.has(element)) {
    previousValues.set(element, element.getAttribute(attribute));
  }
  element.setAttribute(keyAttribute, keyValue);
  element.setAttribute(attribute, value);
}

function isConfiguredValue(value: string | undefined): value is string {
  return Boolean(value?.trim() && !/placeholder|pending|example\.(com|org|net)/i.test(value));
}

export function buildOrganizationJsonLd(content: SiteContent): Record<string, unknown> | null {
  const address = isConfiguredValue(content.address) ? content.address.trim() : undefined;
  const email = isConfiguredValue(content.email) ? content.email.trim() : undefined;
  const telephone = isConfiguredValue(content.phone) ? content.phone.trim() : undefined;

  if (!address || !email || !telephone) return null;

  const sameAs = Object.values(content.socialUrls).filter(isConfiguredValue).map((url) => url.trim());
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: t('appName'),
    address,
    email,
    telephone,
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

export function HomeSeo() {
  useEffect(() => {
    const previousTitle = document.title;
    const created: Element[] = [];
    const previousValues = new Map<Element, string | null>();
    const canonicalUrl = new URL('/', window.location.origin).href;
    const imageUrl = new URL('/media/medwaste-social-cover-v1.jpg', window.location.origin).href;
    const title = t('homeSeoTitle');
    const description = t('homeSeoDescription');

    document.title = title;
    const metas: Array<[string, 'name' | 'property', string, string]> = [
      ['meta[name="description"]', 'name', 'description', description],
      ['meta[name="theme-color"]', 'name', 'theme-color', '#0A1F26'],
      ['meta[property="og:title"]', 'property', 'og:title', title],
      ['meta[property="og:description"]', 'property', 'og:description', description],
      ['meta[property="og:type"]', 'property', 'og:type', 'website'],
      ['meta[property="og:url"]', 'property', 'og:url', canonicalUrl],
      ['meta[property="og:site_name"]', 'property', 'og:site_name', t('appName')],
      ['meta[property="og:image"]', 'property', 'og:image', imageUrl],
      ['meta[property="og:image:secure_url"]', 'property', 'og:image:secure_url', imageUrl],
      ['meta[property="og:image:type"]', 'property', 'og:image:type', 'image/jpeg'],
      ['meta[property="og:image:width"]', 'property', 'og:image:width', '1200'],
      ['meta[property="og:image:height"]', 'property', 'og:image:height', '627'],
      ['meta[property="og:image:alt"]', 'property', 'og:image:alt', t('homeSeoImageAlt')],
      ['meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image'],
      ['meta[name="twitter:title"]', 'name', 'twitter:title', title],
      ['meta[name="twitter:description"]', 'name', 'twitter:description', description],
      ['meta[name="twitter:image"]', 'name', 'twitter:image', imageUrl],
      ['meta[name="twitter:image:alt"]', 'name', 'twitter:image:alt', t('homeSeoImageAlt')],
    ];
    for (const [selector, keyAttribute, keyValue, value] of metas) upsertHeadElement('meta', selector, keyAttribute, keyValue, 'content', value, created, previousValues);
    upsertHeadElement('link', 'link[rel="canonical"]', 'rel', 'canonical', 'href', canonicalUrl, created, previousValues);
    upsertHeadElement('link', 'link[rel="icon"]', 'rel', 'icon', 'href', '/logo-new.png', created, previousValues);

    const organization = buildOrganizationJsonLd(site);
    let jsonLd: HTMLScriptElement | undefined;
    if (organization) {
      jsonLd = document.createElement('script');
      jsonLd.type = 'application/ld+json';
      jsonLd.dataset.homeSeoOrganization = 'true';
      jsonLd.textContent = JSON.stringify(organization);
      document.head.append(jsonLd);
    }

    return () => {
      document.title = previousTitle;
      created.forEach((element) => element.remove());
      previousValues.forEach((value, element) => {
        if (value === null) element.removeAttribute(element.tagName === 'LINK' ? 'href' : 'content');
        else element.setAttribute(element.tagName === 'LINK' ? 'href' : 'content', value);
      });
      jsonLd?.remove();
    };
  }, []);

  return null;
}

/** Search engines should not index verification lookups or their private lookup codes. */
export function NoIndexSeo() {
  useEffect(() => {
    const selector = 'meta[name="robots"]';
    let element = document.head.querySelector<HTMLMetaElement>(selector);
    const created = !element;
    if (!element) {
      element = document.createElement('meta');
      element.name = 'robots';
      document.head.append(element);
    }
    const previous = created ? null : element.content;
    element.content = 'noindex, nofollow';
    return () => {
      if (created) element?.remove();
      else if (element) {
        if (previous === null) element.removeAttribute('content');
        else element.content = previous;
      }
    };
  }, []);
  return null;
}
