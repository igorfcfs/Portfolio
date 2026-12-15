import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useStaticQuery, graphql } from 'gatsby';
import { GatsbyImage, getImage } from 'gatsby-plugin-image';
import styled from 'styled-components';
import sr from '@utils/sr';
import { srConfig } from '@config';
import { Icon } from '@components/icons';
import { usePrefersReducedMotion } from '@hooks';
import Lightbox from '../lightbox';
// 1. Importar useIntl
import { FormattedMessage, useIntl } from 'gatsby-plugin-intl';

const StyledProjectsGrid = styled.ul`
  ${({ theme }) => theme.mixins.resetList};

  a {
    position: relative;
    z-index: 1;
  }
`;

const StyledProject = styled.li`
  position: relative;
  display: grid;
  grid-gap: 10px;
  grid-template-columns: repeat(12, 1fr);
  align-items: center;

  @media (max-width: 768px) {
    ${({ theme }) => theme.mixins.boxShadow};
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border: 1px solid var(--glass-border);
    border-radius: calc(var(--border-radius) * 2);
    background-color: var(--light-navy);
  }

  &:not(:last-of-type) {
    margin-bottom: 100px;

    @media (max-width: 768px) {
      margin-bottom: 70px;
    }

    @media (max-width: 480px) {
      margin-bottom: 30px;
    }
  }

  &:nth-of-type(odd) {
    .project-content {
      grid-column: 7 / -1;
      text-align: right;

      @media (max-width: 1080px) {
        grid-column: 5 / -1;
      }
      @media (max-width: 768px) {
        grid-column: 1 / -1;
        padding: 28px 28px 20px;
        text-align: left;
      }
      @media (max-width: 480px) {
        padding: 22px 20px 16px;
      }
    }
    .project-tech-list {
      justify-content: flex-end;

      @media (max-width: 768px) {
        justify-content: flex-start;
      }

      li {
        margin: 0 0 5px 20px;

        @media (max-width: 768px) {
          margin: 0 10px 5px 0;
        }
      }
    }
    .project-links {
      justify-content: flex-end;
      margin-left: 0;
      margin-right: -10px;

      @media (max-width: 768px) {
        justify-content: flex-start;
        margin-left: -10px;
        margin-right: 0;
      }
    }
    .project-image {
      grid-column: 1 / 8;

      @media (max-width: 768px) {
        grid-column: 1 / -1;
      }
    }
  }

  .project-content {
    position: relative;
    grid-column: 1 / 7;
    grid-row: 1 / -1;

    @media (max-width: 1080px) {
      grid-column: 1 / 9;
    }

    @media (max-width: 768px) {
      display: flex;
      flex-direction: column;
      justify-content: center;
      grid-column: 1 / -1;
      padding: 28px 28px 20px;
      z-index: 5;
    }

    @media (max-width: 480px) {
      padding: 22px 20px 16px;
    }
  }

  .project-overline {
    margin: 10px 0;
    color: var(--accent);
    font-family: var(--font-mono);
    font-size: var(--fz-xs);
    font-weight: 400;
  }

  .project-title {
    color: var(--lightest-slate);
    font-size: clamp(24px, 5vw, 28px);

    @media (min-width: 768px) {
      margin: 0 0 20px;
    }

    @media (max-width: 768px) {
      color: var(--white);
    }
  }

  .project-description {
    ${({ theme }) => theme.mixins.boxShadow};
    position: relative;
    z-index: 2;
    padding: 25px;
    border-radius: var(--border-radius);
    background-color: var(--light-navy);
    color: var(--light-slate);
    font-size: var(--fz-lg);

    @media (max-width: 768px) {
      padding: 20px 0;
      background-color: transparent;
      box-shadow: none;

      &:hover {
        box-shadow: none;
      }
    }

    a {
      ${({ theme }) => theme.mixins.inlineLink};
    }

    strong {
      color: var(--white);
      font-weight: normal;
    }
  }

  .project-tech-list {
    display: flex;
    flex-wrap: wrap;
    position: relative;
    z-index: 2;
    margin: 25px 0 10px;
    padding: 0;
    list-style: none;

    li {
      margin: 0 20px 5px 0;
      color: var(--light-slate);
      font-family: var(--font-mono);
      font-size: var(--fz-xs);
      white-space: nowrap;
    }

    @media (max-width: 768px) {
      margin: 10px 0;

      li {
        margin: 0 10px 5px 0;
        color: var(--lightest-slate);
      }
    }
  }

  .project-links {
    display: flex;
    align-items: center;
    position: relative;
    margin-top: 10px;
    margin-left: -10px;
    color: var(--lightest-slate);

    a {
      ${({ theme }) => theme.mixins.flexCenter};
      padding: 10px;

      &.external {
        svg {
          width: 22px;
          height: 22px;
          margin-top: -4px;
        }
      }

      svg {
        width: 20px;
        height: 20px;
      }
    }

    .cta {
      ${({ theme }) => theme.mixins.smallButton};
      margin: 10px;
    }
  }

  .project-image {
    grid-column: 6 / -1;
    grid-row: 1 / -1;
    position: relative;
    z-index: 1;
    perspective: 1400px;

    @media (max-width: 768px) {
      order: -1;
      grid-column: 1 / -1;
      perspective: 900px;
    }
  }

  /* The pointer tilts the card a little (--hover-rx/ry). The strip of the
     project's images moves one whole image at a time on its own timer
     (--slide, set from React), independent of the page scroll. */
  .project-image-inner {
    ${({ theme }) => theme.mixins.boxShadow};
    position: relative;
    display: block;
    width: 100%;
    padding: 0;
    overflow: hidden;
    border: 0;
    border-radius: var(--border-radius);
    background: none;
    cursor: zoom-in;
    transform: rotateY(var(--hover-ry, 0deg)) rotateX(var(--hover-rx, 0deg));
    transform-style: preserve-3d;
    transition: transform 0.15s ease-out, box-shadow 0.3s var(--easing);
    will-change: transform;

    @media (max-width: 768px) {
      border-radius: 0;
      box-shadow: none;
      transform: none;
    }

    /* Glare that follows the pointer */
    &:after {
      content: '';
      position: absolute;
      inset: 0;
      z-index: 2;
      background: radial-gradient(
        circle at var(--glare-x, 50%) var(--glare-y, 50%),
        var(--accent-tint-30),
        transparent 55%
      );
      opacity: 0;
      transition: opacity 0.3s ease;
      pointer-events: none;
    }

    &:hover,
    &:focus-visible {
      outline: 0;
      box-shadow: 0 30px 60px -20px var(--navy-shadow), 0 0 0 2px var(--accent-tint-50),
        0 0 40px var(--pink-tint-40);

      &:after {
        opacity: 1;
      }

      .img {
        filter: none;
        transform: scale(1.04);
      }

      .project-gallery-chip {
        border-color: var(--accent);
        color: var(--accent);
      }
    }

    .strip-window {
      display: block;
      position: relative;
      aspect-ratio: 16 / 10;
      overflow: hidden;
      background: var(--light-navy);
    }

    .strip {
      display: flex;
      height: 100%;
      /* n images plus a copy of the first at the end: the strip always
         moves forward, then jumps back to the real first image unseen. */
      width: calc(var(--count, 1) * 100%);
      transform: translate3d(calc(var(--slide, 0) * -100% / var(--count, 1)), 0, 0);
      transition: transform 0.7s cubic-bezier(0.16, 1, 0.3, 1);
      will-change: transform;
    }

    .slide {
      display: block;
      flex: 1 1 0;
      height: 100%;
      min-width: 0;
    }

    .strip-progress {
      position: absolute;
      left: 0;
      bottom: 0;
      z-index: 3;
      height: 3px;
      width: 100%;
      background: linear-gradient(90deg, var(--accent), var(--pink));
      transform: scaleX(calc((var(--pos, 0) + 1) / var(--n, 1)));
      transform-origin: left center;
      transition: transform 0.7s cubic-bezier(0.16, 1, 0.3, 1);
    }

    .strip-window.is-jumping .strip,
    .strip-window.is-first .strip-progress {
      transition: none;
    }

    .img {
      display: block;
      width: 100%;
      height: 100%;
      border-radius: var(--border-radius);
      filter: grayscale(15%) contrast(1.02);
      transition: filter 0.4s var(--easing), transform 0.6s var(--easing);

      @media (max-width: 768px) {
        border-radius: 0;
        filter: none;
      }
    }
  }

  .project-gallery-chip {
    position: absolute;
    right: 12px;
    bottom: 12px;
    z-index: 3;
    padding: 6px 12px;
    border: 1px solid var(--glass-border);
    border-radius: 999px;
    background: var(--nav-bg);
    backdrop-filter: blur(6px);
    color: var(--lightest-slate);
    font-family: var(--font-mono);
    font-size: var(--fz-xxs);
    transition: var(--transition);
  }
`;

const Featured = () => {
  const data = useStaticQuery(graphql`
    {
      featured: allMarkdownRemark(
        filter: { fileAbsolutePath: { regex: "/content/featured/" } }
        sort: { frontmatter: { date: DESC } }
      ) {
        edges {
          node {
            frontmatter {
              title
              cover {
                childImageSharp {
                  gatsbyImageData(width: 700, placeholder: BLURRED, formats: [AUTO, WEBP, AVIF])
                }
              }
              # Lightbox versions at the source's own resolution (no width:
              # asking for more pixels than the file has yields a broken URL).
              coverFull: cover {
                childImageSharp {
                  gatsbyImageData(placeholder: BLURRED, formats: [AUTO, WEBP])
                }
              }
              gallery {
                childImageSharp {
                  gatsbyImageData(placeholder: BLURRED, formats: [AUTO, WEBP])
                }
              }
              tech
              github
              external
              cta
              lang
            }
            html
          }
        }
      }
    }
  `);

  // 2. Hook de internacionalização
  const intl = useIntl();

  // 3. Filtro de linguagem
  const featuredProjects = data.featured.edges.filter(({ node }) => {
    const lang = node.frontmatter.lang || 'en';
    return lang === intl.locale;
  });

  const revealTitle = useRef(null);
  const revealProjects = useRef([]);
  const revealImages = useRef([]);
  const prefersReducedMotion = usePrefersReducedMotion();
  const [lightbox, setLightbox] = useState(null);
  // Strip images after the first only load once their card is close to
  // the screen; lazy loading alone never fetches them, because they sit
  // sideways outside the card's clipped window.
  const [nearStrips, setNearStrips] = useState({});
  // Current image of each strip. Strips advance on a timer only while on
  // screen, not hovered or focused, the tab is visible and motion is allowed.
  const [slides, setSlides] = useState({});
  const [jumping, setJumping] = useState({});
  const slidesRef = useRef({});
  const lightboxOpen = useRef(false);
  const focusFromLightbox = useRef(false);
  const visibleStrips = useRef(new Set());
  const pausedStrips = useRef(new Set());

  useEffect(() => {
    const elements = revealImages.current.filter(Boolean);
    if (!elements.length || typeof IntersectionObserver === 'undefined') {
      return undefined;
    }
    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            const index = elements.indexOf(entry.target);
            setNearStrips(prev => (prev[index] ? prev : { ...prev, [index]: true }));
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '600px 0px' },
    );
    elements.forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // Once the strip has slid onto the copy of the first image (its
  // transitionend), swap to the real first image with the transition off.
  // The effect below turns the transition back on only after that frame is
  // committed and styled, so the swap can never animate.
  const jumpToStart = useCallback(index => {
    slidesRef.current = { ...slidesRef.current, [index]: 0 };
    setJumping(prev => ({ ...prev, [index]: true }));
    setSlides(slidesRef.current);
  }, []);

  useEffect(() => {
    const elements = revealImages.current.filter(Boolean);
    if (prefersReducedMotion || !elements.length || typeof IntersectionObserver === 'undefined') {
      return undefined;
    }
    const visible = visibleStrips.current;
    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          const index = elements.indexOf(entry.target);
          if (entry.isIntersecting) {
            visible.add(index);
          } else {
            visible.delete(index);
          }
        });
      },
      { threshold: 0.4 },
    );
    elements.forEach(el => observer.observe(el));
    const timer = setInterval(() => {
      if (document.hidden || lightboxOpen.current || !visible.size) {
        return;
      }
      const next = { ...slidesRef.current };
      visible.forEach(index => {
        const count = Number(elements[index].dataset.slides || 0);
        const current = next[index] || 0;
        if (count > 1 && current === count) {
          // Still on the copy (its transitionend never came): jump now.
          jumpToStart(index);
          next[index] = 0;
        } else if (count > 1 && !pausedStrips.current.has(index)) {
          next[index] = current + 1;
        }
      });
      slidesRef.current = { ...slidesRef.current, ...next };
      setSlides(slidesRef.current);
    }, 3200);
    return () => {
      observer.disconnect();
      clearInterval(timer);
      visible.clear();
    };
  }, [prefersReducedMotion, jumpToStart]);

  useEffect(() => {
    const done = Object.keys(jumping).filter(index => jumping[index]);
    if (!done.length) {
      return;
    }
    done.forEach(index => {
      const strip =
        revealImages.current[index] && revealImages.current[index].querySelector('.strip');
      if (strip) {
        // Force style/layout with the transition still off.
        strip.getBoundingClientRect();
      }
    });
    setJumping(prev => {
      const next = { ...prev };
      done.forEach(index => {
        next[index] = false;
      });
      return next;
    });
  }, [jumping]);

  const pauseStrip = index => pausedStrips.current.add(index);
  // Only keyboard focus pauses, and not the focus the lightbox gives back
  // when it closes, which would otherwise freeze the strip.
  const pauseOnKeyboardFocus = (e, index) => {
    if (focusFromLightbox.current) {
      focusFromLightbox.current = false;
      return;
    }
    if (e.currentTarget.matches(':focus-visible')) {
      pauseStrip(index);
    }
  };
  const openLightbox = value => {
    lightboxOpen.current = true;
    setLightbox(value);
  };
  // Stable, so the strip's re-renders don't re-run the lightbox's effect
  // (which would hand focus back to the page behind the dialog).
  const closeLightbox = useCallback(() => {
    lightboxOpen.current = false;
    focusFromLightbox.current = true;
    // Safari doesn't focus a clicked button, so focus may never come back:
    // don't let the flag swallow a later, real keyboard focus.
    setTimeout(() => {
      focusFromLightbox.current = false;
    }, 300);
    setLightbox(null);
  }, []);
  const resumeStrip = index => pausedStrips.current.delete(index);

  // Pointer tilt + glare position, written as CSS variables (no re-render).
  const handleTilt = e => {
    if (prefersReducedMotion || e.pointerType !== 'mouse') {
      return;
    }
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    el.style.setProperty('--hover-ry', `${(x - 0.5) * 14}deg`);
    el.style.setProperty('--hover-rx', `${(0.5 - y) * 10}deg`);
    el.style.setProperty('--glare-x', `${x * 100}%`);
    el.style.setProperty('--glare-y', `${y * 100}%`);
  };
  const resetTilt = e => {
    const el = e.currentTarget;
    el.style.setProperty('--hover-ry', '0deg');
    el.style.setProperty('--hover-rx', '0deg');
  };

  useEffect(() => {
    if (prefersReducedMotion) {
      return;
    }

    sr.reveal(revealTitle.current, srConfig());
    revealProjects.current.forEach((ref, i) => sr.reveal(ref, srConfig(i * 100)));
  }, []);

  return (
    <section id="projects">
      <h2 className="numbered-heading" ref={revealTitle}>
        <FormattedMessage id="projects_heading" defaultMessage="Projects" />
      </h2>

      <StyledProjectsGrid>
        {featuredProjects &&
          featuredProjects.map(({ node }, i) => {
            const { frontmatter, html } = node;
            const { external, title, tech, github, cover, coverFull, gallery, cta } = frontmatter;
            const image = getImage(cover);
            const galleryImages = [coverFull, ...(gallery || [])]
              .map(file => getImage(file))
              .filter(Boolean)
              .map((img, n) => ({ image: img, alt: `${title} — ${n + 1}` }));

            return (
              <StyledProject key={i} ref={el => (revealProjects.current[i] = el)}>
                <div className="project-content">
                  <div>
                    <p className="project-overline">
                      <FormattedMessage id="featured_overline" defaultMessage="Featured Project" />
                    </p>

                    <h3 className="project-title">
                      <a href={external}>{title}</a>
                    </h3>

                    <div
                      className="project-description"
                      dangerouslySetInnerHTML={{ __html: html }}
                    />

                    {tech.length && (
                      <ul className="project-tech-list">
                        {tech.map((tech, i) => (
                          <li key={i}>{tech}</li>
                        ))}
                      </ul>
                    )}

                    <div className="project-links">
                      {cta && (
                        <a href={cta} aria-label="Course Link" className="cta">
                          <FormattedMessage id="featured_cta" defaultMessage="Learn more" />
                        </a>
                      )}
                      {github && (
                        <a href={github} aria-label="GitHub Link">
                          <Icon name="GitHub" />
                        </a>
                      )}
                      {external && !cta && (
                        <a href={external} aria-label="External Link" className="external">
                          <Icon name="External" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                <div className="project-image">
                  <button
                    type="button"
                    className="project-image-inner"
                    data-slides={galleryImages.length}
                    ref={el => (revealImages.current[i] = el)}
                    onPointerMove={handleTilt}
                    onPointerEnter={e => e.pointerType === 'mouse' && pauseStrip(i)}
                    onPointerLeave={e => {
                      resetTilt(e);
                      resumeStrip(i);
                    }}
                    onFocus={e => pauseOnKeyboardFocus(e, i)}
                    onBlur={() => resumeStrip(i)}
                    onClick={() => openLightbox({ images: galleryImages, title })}
                    aria-label={intl.formatMessage(
                      { id: 'featured_gallery_label', defaultMessage: 'Open {title} images' },
                      { title },
                    )}
                  >
                    {galleryImages.length > 1 ? (
                      <span
                        className={`strip-window${jumping[i] ? ' is-jumping' : ''}${
                          (slides[i] || 0) % galleryImages.length === 0 ? ' is-first' : ''
                        }`}
                        style={{
                          '--n': galleryImages.length,
                          '--count': galleryImages.length + 1,
                          '--slide': slides[i] || 0,
                          '--pos': (slides[i] || 0) % galleryImages.length,
                        }}
                      >
                        <span
                          className="strip"
                          onTransitionEnd={e => {
                            if (
                              e.target === e.currentTarget &&
                              (slidesRef.current[i] || 0) === galleryImages.length
                            ) {
                              jumpToStart(i);
                            }
                          }}
                        >
                          {[...galleryImages, galleryImages[0]].map((g, n) => (
                            <span
                              className="slide"
                              key={n}
                              aria-hidden={n === galleryImages.length ? 'true' : undefined}
                            >
                              {(n === 0 || nearStrips[i]) && (
                                <GatsbyImage
                                  image={g.image}
                                  alt={g.alt}
                                  className="img"
                                  objectFit="contain"
                                  loading={n === 0 ? 'lazy' : 'eager'}
                                />
                              )}
                            </span>
                          ))}
                        </span>
                        <span className="strip-progress" />
                      </span>
                    ) : (
                      <GatsbyImage image={image} alt={title} className="img" />
                    )}
                    <span className="project-gallery-chip" aria-hidden="true">
                      ⤢{' '}
                      <FormattedMessage
                        id="featured_gallery"
                        defaultMessage="{count, plural, one {View image} other {View # images}}"
                        values={{ count: galleryImages.length }}
                      />
                    </span>
                  </button>
                </div>
              </StyledProject>
            );
          })}
      </StyledProjectsGrid>

      {lightbox && (
        <Lightbox images={lightbox.images} title={lightbox.title} onClose={closeLightbox} />
      )}
    </section>
  );
};

export default Featured;
