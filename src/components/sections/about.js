import React, { useEffect, useRef } from 'react';
import { StaticImage } from 'gatsby-plugin-image';
import styled, { keyframes } from 'styled-components';
import { srConfig } from '@config';
import sr from '@utils/sr';
import { usePrefersReducedMotion } from '@hooks';
// 1. Importar o componente de tradução
import { FormattedMessage, useIntl } from 'gatsby-plugin-intl';
import Skills from './skills';
import AsciiFlag from '../ascii-flag';
import AutismInfinity, { AUTISM_SPECTRUM_COLORS } from '../autism-infinity';
import GiftednessSymbol from '../giftedness-symbol';
import WordSpider from '../word-spider';
import PhotoShards from '../photo-shards';

const StyledAboutSection = styled.section`
  max-width: 900px;

  .inner {
    display: grid;
    grid-template-columns: 3fr 2fr;
    grid-gap: 50px;

    @media (max-width: 768px) {
      display: block;
    }
  }
`;
const StyledText = styled.div`
  position: relative; /* the spider's canvas covers it */

  /* Strengths and growth points: two short lists side by side. */
  .traits {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 20px;
    margin: 10px 0 20px;

    @media (max-width: 480px) {
      grid-template-columns: 1fr;
    }

    h3 {
      margin: 0 0 10px;
      color: var(--lightest-slate);
      font-size: var(--fz-md);
    }

    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }

    li {
      position: relative;
      margin-bottom: 8px;
      padding-left: 18px;
      font-size: var(--fz-md);
      line-height: 1.5;

      &:before {
        content: '▹';
        position: absolute;
        left: 0;
        color: var(--accent);
      }
    }
  }

  ul.skills-list {
    display: grid;
    grid-template-columns: repeat(2, minmax(140px, 200px));
    grid-gap: 0 10px;
    padding: 0;
    margin: 20px 0 0 0;
    overflow: hidden;
    list-style: none;

    li {
      position: relative;
      margin-bottom: 10px;
      padding-left: 20px;
      font-family: var(--font-mono);
      font-size: var(--fz-xs);

      &:before {
        content: '▹';
        position: absolute;
        left: 0;
        color: var(--accent);
        font-size: var(--fz-sm);
        line-height: 12px;
      }
    }
  }
`;
const auraSpin = keyframes`
  from {
    transform: translate(-50%, -50%) rotate(0deg);
  }
  to {
    transform: translate(-50%, -50%) rotate(360deg);
  }
`;

// Same red → magenta order as the autism infinity symbol, closed back on red
// so the conic gradient has no seam.
const AURA_GRADIENT = `conic-gradient(from 0deg, ${[
  ...AUTISM_SPECTRUM_COLORS,
  AUTISM_SPECTRUM_COLORS[0],
].join(', ')})`;

const StyledPic = styled.div`
  position: relative;
  max-width: 300px;

  @media (max-width: 768px) {
    margin: 50px auto 0;
    width: 70%;
  }

  /* The glow spills below the photo: keep the flag, symbol and motto above it. */
  > *:not(.photo) {
    position: relative;
    z-index: 1;
  }

  .photo {
    position: relative;
    isolation: isolate;
    transition: var(--transition);

    &:hover,
    &:focus-within {
      transform: translateY(-6px);

      .img {
        filter: none;
      }
    }
  }

  /* Only transform is animated, so both layers stay on the compositor and
     the blur is rasterized once instead of on every frame. */
  .aura-glow,
  .aura-ring:before {
    content: '';
    position: absolute;
    left: 50%;
    top: 50%;
    aspect-ratio: 1 / 1;
    background: ${AURA_GRADIENT};
    transform: translate(-50%, -50%);
    animation: ${auraSpin} 9s linear infinite;
    will-change: transform;
    pointer-events: none;
  }

  .aura-glow {
    z-index: -1;
    /* kept small enough that the blur fades out inside the 50px column gap
       and the phone's side margins, instead of tinting the text or being
       cut by the page's overflow-x: hidden */
    width: 112%;
    border-radius: 50%;
    filter: blur(20px);
    opacity: 0.6;
    animation-direction: reverse;
    animation-duration: 14s;
  }

  .aura-ring {
    position: absolute;
    inset: -5px;
    z-index: 0;
    border-radius: 16px;
    overflow: hidden;
    pointer-events: none;

    &:before {
      /* square wider than the ring's diagonal, so its corners never show */
      width: 200%;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .aura-glow,
    .aura-ring:before {
      animation: none;
    }
  }

  .wrapper {
    ${({ theme }) => theme.mixins.boxShadow};
    display: block;
    position: relative;
    z-index: 1;
    width: 100%;
    border-radius: 12px;
    overflow: hidden;
    background-color: var(--light-navy);

    .img {
      position: relative;
      display: block;
      border-radius: 12px;
      filter: grayscale(20%) contrast(1.02);
      transition: var(--transition);
    }
  }

  .symbols {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 20px;
    margin-top: 26px;

    svg {
      width: auto;
      height: 64px;
    }

    /* larger, so the icon in each of its 8 sectors stays legible */
    .giftedness {
      height: 112px;
    }
  }

  .motto {
    margin: 18px 0 0;
    text-align: center;

    figcaption {
      margin-bottom: 8px;
      color: var(--accent);
      font-family: var(--font-mono);
      font-size: var(--fz-xs);
    }

    blockquote {
      margin: 0;
      padding: 0;
      border: 0;
      color: var(--lightest-slate);
      font-size: var(--fz-md);
      font-style: italic;
      line-height: 1.4;

      p {
        margin: 0;
        font-size: inherit;
      }
    }
  }
`;

const About = () => {
  const revealContainer = useRef(null);
  const prefersReducedMotion = usePrefersReducedMotion();
  const intl = useIntl();

  useEffect(() => {
    if (prefersReducedMotion) {
      return;
    }

    // Taller than four phone screens, so a quarter of it may never fit in one.
    sr.reveal(revealContainer.current, srConfig(200, 0.05));
  }, []);

  const skills = [
    'Java (Spring Boot)',
    'Node.js (NestJS)',
    'Python (Django Ninja)',
    'React (DOM & Native)',
    'REST & Microservices',
    'AI Agents, RAG & LLMs',
    'Claude (Code, Science & Design)',
    'Bioinformatics (Biopython)',
    'Data Science (Pandas)',
    'SQL, Docker & Linux',
  ];

  return (
    <StyledAboutSection id="about" ref={revealContainer}>
      <h2 className="numbered-heading">
        <FormattedMessage id="about_heading" defaultMessage="About Me" />
      </h2>

      <div className="inner">
        <StyledText>
          <WordSpider />
          <div>
            <p>
              <FormattedMessage id="about_p1" />
            </p>

            <p>
              <FormattedMessage id="about_dream" />
            </p>

            <p>
              <FormattedMessage id="about_inclusive" />
            </p>

            <div className="traits">
              <div>
                <h3>
                  <FormattedMessage id="about_strengths_title" />
                </h3>
                <ul>
                  {[1, 2, 3].map(n => (
                    <li key={n}>
                      <FormattedMessage id={`about_strengths_${n}`} />
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3>
                  <FormattedMessage id="about_growth_title" />
                </h3>
                <ul>
                  {[1, 2, 3].map(n => (
                    <li key={n}>
                      <FormattedMessage id={`about_growth_${n}`} />
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <p>
              <FormattedMessage id="about_p2" />{' '}
              <a href="https://www.engdb.com.br/">
                <FormattedMessage id="about_p2_link" />
              </a>.{' '}
              <FormattedMessage id="about_p2_end" />
            </p>

            <p>
              <FormattedMessage id="about_p3" />
            </p>
          </div>

          <ul className="skills-list">
            {skills && skills.map((skill, i) => <li key={i}>{skill}</li>)}
          </ul>
        </StyledText>

        <StyledPic>
          <div className="photo">
            <span className="aura-glow" aria-hidden="true" />
            <span className="aura-ring" aria-hidden="true" />
            <div className="wrapper">
              <StaticImage
                className="img"
                src="../../images/me.png"
                width={500}
                quality={95}
                formats={['AUTO', 'WEBP', 'AVIF']}
                alt={intl.formatMessage({ id: 'about_photo_alt' })}
              />
            </div>
            <PhotoShards />
          </div>

          <AsciiFlag />

          <div className="symbols">
            <AutismInfinity label={intl.formatMessage({ id: 'about_infinity_label' })} />
            <GiftednessSymbol
              className="giftedness"
              label={intl.formatMessage({ id: 'about_giftedness_label' })} />
          </div>

          <figure className="motto">
            <figcaption>
              <FormattedMessage id="about_motto_label" />
            </figcaption>
            <blockquote>
              <p>
                “<FormattedMessage id="about_motto" />”
              </p>
            </blockquote>
          </figure>
        </StyledPic>
      </div>

      <Skills />
    </StyledAboutSection>
  );
};

export default About;