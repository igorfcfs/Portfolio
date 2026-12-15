import React from 'react';
import PropTypes from 'prop-types';
import { Helmet } from 'react-helmet';
import { useLocation } from '@reach/router';
import { useStaticQuery, graphql } from 'gatsby';
import { useIntl } from 'gatsby-plugin-intl';

const LOCALES = ['en', 'pt', 'es', 'zh'];
const HTML_LANG = { en: 'en', pt: 'pt-BR', es: 'es', zh: 'zh-CN' };
const OG_LOCALE = { en: 'en_US', pt: 'pt_BR', es: 'es_ES', zh: 'zh_CN' };

// https://www.gatsbyjs.com/docs/add-seo-component/

const Head = ({ title, description, image }) => {
  const { pathname } = useLocation();
  const { locale, formatMessage } = useIntl();

  const { site } = useStaticQuery(
    graphql`
      query {
        site {
          siteMetadata {
            defaultTitle: title
            defaultDescription: description
            siteUrl
          }
        }
      }
    `,
  );

  const {
    defaultTitle,
    defaultDescription,
    siteUrl,
  } = site.siteMetadata;

  // Link previews (WhatsApp, LinkedIn, X...) need an absolute image URL and
  // its size up front. One 1200x630 card per locale lives in static/og/.
  const lang = LOCALES.includes(locale) ? locale : 'en';
  const defaultImage = `/og/${lang}.png`;

  const seo = {
    title: title || defaultTitle,
    description: description || formatMessage({ id: 'seo_description', defaultMessage: defaultDescription }),
    image: `${siteUrl}${image || defaultImage}`,
    url: `${siteUrl}${pathname}`,
  };

  // Same page in the other languages, for hreflang: swap the locale segment.
  const localePattern = new RegExp(`/(${LOCALES.join('|')})(/|$)`);
  const pathFor = lang =>
    localePattern.test(pathname) ? pathname.replace(localePattern, `/${lang}$2`) : `/${lang}${pathname}`;

  return (
    <Helmet title={title} defaultTitle={seo.title} titleTemplate={`%s | ${defaultTitle}`}>
      <html lang={HTML_LANG[locale] || 'en'} />

      {LOCALES.map(lang => (
        <link key={lang} rel="alternate" hrefLang={HTML_LANG[lang]} href={`${siteUrl}${pathFor(lang)}`} />
      ))}
      <link rel="alternate" hrefLang="x-default" href={`${siteUrl}${pathFor('en')}`} />
      <meta property="og:locale" content={OG_LOCALE[locale] || 'en_US'} />

      <meta name="description" content={seo.description} />
      <meta name="image" content={seo.image} />

      <meta property="og:title" content={seo.title} />
      <meta property="og:description" content={seo.description} />
      <meta property="og:site_name" content={defaultTitle} />
      <meta property="og:image" content={seo.image} />
      <meta property="og:image:secure_url" content={seo.image} />
      <meta property="og:image:type" content="image/png" />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content={formatMessage({ id: 'seo_image_alt' })} />
      <meta property="og:url" content={seo.url} />
      <meta property="og:type" content="website" />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={seo.title} />
      <meta name="twitter:description" content={seo.description} />
      <meta name="twitter:image" content={seo.image} />
      <meta name="twitter:image:alt" content={formatMessage({ id: 'seo_image_alt' })} />

      <meta name="google-site-verification" content="DCl7VAf9tcz6eD9gb67NfkNnJ1PKRNcg8qQiwpbx9Lk" />
    </Helmet>
  );
};

export default Head;

Head.propTypes = {
  title: PropTypes.string,
  description: PropTypes.string,
  image: PropTypes.string,
};

Head.defaultProps = {
  title: null,
  description: null,
  image: null,
};
