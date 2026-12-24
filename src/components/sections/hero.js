import React, { useState, useEffect } from 'react';
import { CSSTransition, TransitionGroup } from 'react-transition-group';
import styled, { keyframes } from 'styled-components';
import { navDelay, loaderDelay } from '@utils';
import { usePrefersReducedMotion } from '@hooks';
// 1. Importar o componente de tradução
import { FormattedMessage } from 'gatsby-plugin-intl';
import RobotHero from '../robot-hero';
import ParticleName from '../particle-name';

const shine = keyframes`
  to { background-position: 300% center; }
`;

const StyledHeroSection = styled.section`
  ${({ theme }) => theme.mixins.flexCenter};
  flex-direction: column;
  align-items: flex-start;
  min-height: 100vh;
  height: 100vh;
  padding: 0;
  max-width: 1400px;
  position: relative;

  @media (max-height: 700px) and (min-width: 700px) {
    height: auto;
    padding-top: var(--nav-height);
  }

  /* Phones: the text is taller than one screen, so a fixed 100vh height
     centred it and pushed the name up under the navbar. */
  @media (max-width: 768px) {
    height: auto;
    min-height: 100vh;
    min-height: 100svh;
    justify-content: flex-start;
    padding: calc(var(--nav-height) + 10px) 0 60px;
  }

  /* Name in an animated gradient that sweeps across the letters */
  h2.big-heading {
    padding-bottom: 0.08em;
    background: linear-gradient(
      90deg,
      var(--lightest-slate) 0%,
      var(--accent) 25%,
      var(--pink) 50%,
      var(--accent) 75%,
      var(--lightest-slate) 100%
    );
    background-size: 300% auto;
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
    animation: ${shine} 9s linear infinite;

    @media (prefers-reduced-motion: reduce) {
      animation: none;
    }
  }

  h1 {
    margin: 0 0 30px 4px;
    color: var(--accent);
    font-family: var(--font-mono);
    font-size: clamp(var(--fz-sm), 5vw, var(--fz-md));
    font-weight: 400;

    @media (max-width: 480px) {
      margin: 0 0 20px 2px;
    }
  }

  h3 {
    margin-top: 5px;
    color: var(--slate);
    line-height: 0.9;
  }

  p {
    margin: 20px 0 0;
    max-width: 540px;
  }

  .email-link {
    ${({ theme }) => theme.mixins.bigButton};
    margin-top: 50px;
  }
`;

const StyledRobotWrapper = styled.div`
  position: absolute;
  top: 75%;
  left: 85%;
  transform: translate(-50%, -50%);
  width: 600px;
  height: 600px;
  pointer-events: none;

  canvas {
    pointer-events: auto;
    position: relative;
    z-index: 1;
  }

  /* The robot's chassis is near-white, so on the light theme's near-white
     page background it has almost no silhouette to read against — unlike
     the dark theme, where the dark page already gives it contrast for free.
     This soft accent-tinted "stage" behind the model gives it something to
     sit on in both themes, without touching the 3D scene itself. */
  &:before {
    content: '';
    position: absolute;
    inset: 12%;
    z-index: 0;
    border-radius: 50%;
    background: radial-gradient(
      closest-side,
      var(--accent-tint-30),
      var(--accent-tint) 55%,
      transparent 80%
    );
    filter: blur(30px);
    opacity: var(--robot-stage-opacity);
  }

  @media (max-width: 1300px) {
    right: -40px;
  }

  @media (max-width: 1080px) {
    display: none;
  }
`;

const Hero = () => {
  const [isMounted, setIsMounted] = useState(false);
  const prefersReducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (prefersReducedMotion) {
      return;
    }

    const timeout = setTimeout(() => setIsMounted(true), navDelay);
    return () => clearTimeout(timeout);
  }, []);

  // 2. Traduções simples
  const one = (
    <h1>
      <FormattedMessage id="hero_greeting" defaultMessage="Hi, my name is" />
    </h1>
  );
  const two = (
    <ParticleName className="big-heading">
      <FormattedMessage id="hero_name" defaultMessage="Igor Fernando Casita." />
    </ParticleName>
  );
  const three = (
    <h3 className="big-heading">
      <FormattedMessage id="hero_subtitle" defaultMessage="Full Stack Developer & AI Engineer." />
    </h3>
  );

  // 3. Tradução complexa com injeção de HTML (Negrito e quebra de linha)
  const four = (
    <>
      <p>
        <FormattedMessage
          id="hero_description"
          values={{
            java: <strong>Java (Spring Boot)</strong>,
            node: <strong>Node.js (NestJS)</strong>,
            python: <strong>Python (Django Ninja)</strong>,
            postgres: <strong>PostgreSQL</strong>,
            docker: <strong>Docker</strong>,
            swagger: <strong>Swagger/OpenAPI</strong>,
            react: <strong>React (DOM & Native)</strong>,
            usp: <strong>USP</strong>,
            br: <><br /></>, // Injeção da quebra de linha
          }}
        />
      </p>
    </>
  );

  const items = [one, two, three, four];

  return (
    <StyledHeroSection id="hero">
      {prefersReducedMotion ? (
        <>
          {items.map((item, i) => (
            <div key={i}>{item}</div>
          ))}
        </>
      ) : (
        <TransitionGroup component={null}>
          {isMounted &&
            items.map((item, i) => (
              <CSSTransition key={i} classNames="fadeup" timeout={loaderDelay}>
                <div style={{ transitionDelay: `${i + 1}00ms` }}>{item}</div>
              </CSSTransition>
            ))}
        </TransitionGroup>
      )}

      <StyledRobotWrapper>
        <RobotHero />
      </StyledRobotWrapper>
    </StyledHeroSection>
  );
};

export default Hero;