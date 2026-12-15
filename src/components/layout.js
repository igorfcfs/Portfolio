import React, { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import styled, { ThemeProvider } from 'styled-components';
import { Head, Loader, Nav, Social, Email, Footer } from '@components';
import { GlobalStyle, theme } from '@styles';
import InteractiveBackground from './sections/interactive-background';
import ChatBot from './chat-bot';
import ScrollProgress from './scroll-progress';
import SkipLinks from './skip-links';
import A11yLayer from './a11y-layer';

const StyledContent = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 100vh;
`;

// The chat (and its keyboard shortcut and skip link) only exists where the
// /api/chat function does (Vercel + dev).
const chatEnabled = process.env.GATSBY_ENABLE_AI === 'true';

const Layout = ({ children, location }) => {
  const path = location.pathname;
  // Home = site root or a locale root, with or without the GitHub Pages
  // `/Portfolio` prefix (e.g. `/`, `/es/`, `/Portfolio/pt`).
  const isHome = /^(\/Portfolio)?\/?((en|pt|es|zh)\/?)?$/.test(path);
  const [isLoading, setIsLoading] = useState(isHome);

  // Sets target="_blank" rel="noopener noreferrer" on external links
  const handleExternalLinks = () => {
    const allLinks = Array.from(document.querySelectorAll('a'));
    if (allLinks.length > 0) {
      allLinks.forEach(link => {
        if (link.host !== window.location.host) {
          link.setAttribute('rel', 'noopener noreferrer');
          link.setAttribute('target', '_blank');
        }
      });
    }
  };

  useEffect(() => {
    if (isLoading) {
      return;
    }

    if (location.hash) {
      const id = location.hash.substring(1); // location.hash without the '#'
      setTimeout(() => {
        const el = document.getElementById(id);
        if (el) {
          el.scrollIntoView();
          el.focus();
        }
      }, 0);
    }

    handleExternalLinks();
  }, [isLoading]);

  return (
    <>
      <Head />

      <InteractiveBackground />

      <div id="root">
        <ThemeProvider theme={theme}>
          <GlobalStyle />

          <SkipLinks isHome={isHome} chatEnabled={chatEnabled} />

          {/* Outside the loader switch: a language change is announced at once. */}
          <A11yLayer chatEnabled={chatEnabled} />

          {isLoading && isHome ? (
            <Loader finishLoading={() => setIsLoading(false)} />
          ) : (
            <StyledContent>
              <ScrollProgress />
              <Nav isHome={isHome} />
              <Social isHome={isHome} />
              <Email isHome={isHome} />

              <div id="content">
                {children}
                <Footer />
              </div>

              {chatEnabled && <ChatBot />}
            </StyledContent>
          )}
        </ThemeProvider>
      </div>
    </>
  );
};

Layout.propTypes = {
  children: PropTypes.node.isRequired,
  location: PropTypes.object.isRequired,
};

export default Layout;
