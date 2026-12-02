import { useEffect } from 'react';

export interface PageMetaProps {
  title: string;
  description?: string;
  canonical?: string;
  ogType?: 'website' | 'restaurant' | 'article';
  noindex?: boolean;
}

export const PageMeta: React.FC<PageMetaProps> = ({
  title,
  description = 'SmartDine AI — Verified, location-aware restaurant discovery, personalized dining recommendations, and group plans.',
  canonical,
  ogType = 'website',
  noindex = false
}) => {
  useEffect(() => {
    const fullTitle = `${title} | SmartDine AI`;
    document.title = fullTitle;

    // Update meta tags
    const setMetaTag = (attr: 'name' | 'property', key: string, value: string) => {
      let tag = document.querySelector(`meta[${attr}="${key}"]`);
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute(attr, key);
        document.head.appendChild(tag);
      }
      tag.setAttribute('content', value);
    };

    if (noindex) {
      setMetaTag('name', 'robots', 'noindex, nofollow');
    } else {
      const robotsTag = document.querySelector('meta[name="robots"]');
      if (robotsTag) robotsTag.setAttribute('content', 'index, follow');
    }

    setMetaTag('name', 'description', description);
    setMetaTag('property', 'og:title', fullTitle);
    setMetaTag('property', 'og:description', description);
    setMetaTag('property', 'og:type', ogType);
    setMetaTag('name', 'twitter:title', fullTitle);
    setMetaTag('name', 'twitter:description', description);

    if (canonical) {
      let link = document.querySelector('link[rel="canonical"]');
      if (!link) {
        link = document.createElement('link');
        link.setAttribute('rel', 'canonical');
        document.head.appendChild(link);
      }
      link.setAttribute('href', canonical);
    }
  }, [title, description, canonical, ogType]);

  return null;
};
