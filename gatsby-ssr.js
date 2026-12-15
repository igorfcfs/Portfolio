/**
 * Implement Gatsby's SSR (Server Side Rendering) APIs in this file.
 *
 * See: https://www.gatsbyjs.org/docs/ssr-apis/
 */

const React = require('react');
const en = require('./src/intl/en.json');

// Sets data-theme on <html> before hydration so there is no light/dark flash
// on load — reads the user's saved choice, falling back to their OS preference.
const setThemeScript = `
(function() {
  try {
    var stored = window.localStorage.getItem('theme');
    var theme = stored === 'light' || stored === 'dark'
      ? stored
      : (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
    document.documentElement.setAttribute('data-theme', theme);
  } catch (e) {}
})();
`;

// Pages without a locale prefix (e.g. "/") are only gatsby-plugin-intl's
// client-side redirect, so they render no <Head>. Link-preview crawlers don't
// run JS, so give those pages the English Open Graph tags directly.
// Mirrors siteMetadata in gatsby-config.js (this file is bundled by webpack,
// which can't require gatsby-config).
const title = 'Igor Fernando Casita';
const siteUrl = 'https://igorcasita.com';
const LOCALE_PREFIX = /^\/(en|pt|es|zh)(\/|$)/;
const fallbackOgTags = pathname => {
  const image = `${siteUrl}/og/en.png`;
  const tags = {
    'og:title': title,
    'og:description': en.seo_description,
    'og:site_name': title,
    'og:url': `${siteUrl}${pathname}`,
    'og:type': 'website',
    'og:image': image,
    'og:image:secure_url': image,
    'og:image:type': 'image/png',
    'og:image:width': '1200',
    'og:image:height': '630',
    'og:image:alt': en.seo_image_alt,
  };
  const twitter = {
    'twitter:card': 'summary_large_image',
    'twitter:title': title,
    'twitter:description': en.seo_description,
    'twitter:image': image,
    'twitter:image:alt': en.seo_image_alt,
  };
  return [
    React.createElement('meta', { key: 'description', name: 'description', content: en.seo_description }),
    ...Object.entries(tags).map(([property, content]) =>
      React.createElement('meta', { key: property, property, content }),
    ),
    ...Object.entries(twitter).map(([name, content]) =>
      React.createElement('meta', { key: name, name, content }),
    ),
  ];
};

exports.onRenderBody = ({ pathname, setHeadComponents, setPreBodyComponents }) => {
  if (!LOCALE_PREFIX.test(pathname)) {
    setHeadComponents(fallbackOgTags(pathname));
  }

  setPreBodyComponents([
    React.createElement('script', {
      key: 'set-theme',
      dangerouslySetInnerHTML: { __html: setThemeScript },
    }),
  ]);
};
