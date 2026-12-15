import React, { useEffect, useRef } from 'react';
import { useStaticQuery, graphql } from 'gatsby';
import { GatsbyImage, getImage } from 'gatsby-plugin-image';
import styled from 'styled-components';
import sr from '@utils/sr';
import { srConfig } from '@config';
import { Icon } from '@components/icons';
import { usePrefersReducedMotion } from '@hooks';
import { FormattedMessage, useIntl } from 'gatsby-plugin-intl';
import DnaHelix from '../dna-helix';

const StyledAcademicSection = styled.section`
  padding-top: 100px;
  padding-bottom: 100px;
  position: relative;

  h2 {
    margin-bottom: 60px;
    text-align: center;
  }
`;

const TimelineContainer = styled.div`
  position: relative;
  max-width: 1000px;
  margin: 0 auto;
`;

const StyledDegreeGrid = styled.ul`
  ${({ theme }) => theme.mixins.resetList};
  position: relative;
  z-index: 2;
`;

const StyledDegree = styled.li`
  position: relative;
  display: grid;
  grid-gap: 10px;
  grid-template-columns: repeat(12, 1fr);
  align-items: center;
  margin-bottom: 120px;

  &:last-child {
    margin-bottom: 0;
  }

  /* --- PONTO (Bolinha) --- */
  &::after {
    content: '';
    position: absolute;
    top: 20px;
    width: 16px; 
    height: 16px;
    border-radius: 50%;
    background-color: var(--navy); 
    border: 2px solid var(--accent);
    box-shadow: 0 0 0 4px var(--accent-tint), 0 0 10px var(--accent-tint-30);
    z-index: 10;
    transition: var(--transition);
    
    /* DESKTOP: Centralizado */
    left: 50%;
    transform: translateX(-50%);

    /* MOBILE: Alinhado com o DNA na esquerda */
    @media (max-width: 768px) {
      left: 30px; /* centro do DNA no mobile */
      transform: translateX(-50%);
    }
  }

  &::before {
    content: '';
    position: absolute;
    top: 28px;
    height: 1px;
    width: 8%;
    background-color: var(--accent);
    opacity: 0.3;
    z-index: 0;

    @media (max-width: 1080px) {
      width: 5%;
    }
    @media (max-width: 768px) {
      display: none;
    }
  }

  /* ÍMPARES (Texto esquerda no Desktop) */
  &:nth-of-type(odd) {
    &::before {
      left: 50%;
      margin-left: 10px;
    }

    .degree-content {
      grid-column: 7 / -1;
      text-align: left;
      padding-left: 60px;

      @media (max-width: 1080px) {
        grid-column: 6 / -1;
      }
      
      /* MOBILE ADJUST */
      @media (max-width: 768px) {
        grid-column: 1 / -1;
        padding-left: 70px; /* Empurra o texto para não bater no DNA */
        text-align: left;
      }
    }
    
    .degree-image {
      grid-column: 1 / 7;
      text-align: right;
      padding-right: 40px;

      @media (max-width: 768px) {
        display: none;
      }
    }
    
    .degree-tech-list {
      justify-content: flex-start;
    }
  }

  /* PARES (Texto direita no Desktop) */
  &:nth-of-type(even) {
    &::before {
      right: 50%;
      margin-right: 10px;
    }

    .degree-content {
      grid-column: 1 / 7;
      text-align: right;
      padding-right: 60px;

      @media (max-width: 1080px) {
        grid-column: 1 / 7;
      }
      
      /* MOBILE ADJUST */
      @media (max-width: 768px) {
        grid-column: 1 / -1;
        padding-left: 70px; /* Empurra o texto para não bater no DNA */
        text-align: left;
        padding-right: 0;
      }
    }
    
    .degree-image {
      grid-column: 7 / -1;
      text-align: left;
      padding-left: 40px;

      @media (max-width: 768px) {
        display: none;
      }
    }
    
    .degree-tech-list {
      justify-content: flex-end;
      @media (max-width: 768px) {
        justify-content: flex-start;
      }
    }
  }

  .degree-content {
    position: relative;
    grid-row: 1 / -1;
  }

  .degree-overline {
    margin: 10px 0;
    color: var(--accent);
    font-family: var(--font-mono);
    font-size: var(--fz-xs);
    font-weight: 400;
  }

  .degree-date {
    font-family: var(--font-mono);
    font-size: var(--fz-xs);
    color: var(--light-slate);
    margin-bottom: 5px;
    display: block;
  }
  
  .degree-title {
    color: var(--lightest-slate);
    font-size: clamp(24px, 5vw, 28px);
    margin: 0 0 20px;
    
    a {
      position: static;
      &:before {
        content: '';
        display: block;
        position: absolute;
        z-index: 0;
        width: 100%;
        height: 100%;
        top: 0;
        left: 0;
      }
    }
  }

  .degree-description {
    ${({ theme }) => theme.mixins.boxShadow};
    position: relative;
    z-index: 2;
    padding: 25px;
    border-radius: var(--border-radius);
    background-color: var(--light-navy);
    color: var(--light-slate);
    font-size: var(--fz-lg);
    text-align: justify;

    @media (max-width: 768px) {
      text-align: left;
      hyphens: auto;
    }

    @media (max-width: 768px) {
      padding: 20px 0;
      background-color: transparent;
      box-shadow: none;
    }

    a {
      ${({ theme }) => theme.mixins.inlineLink};
    }
  }

  .degree-tech-list {
    display: flex;
    flex-wrap: wrap;
    position: relative;
    z-index: 2;
    margin: 25px 0 10px;
    padding: 0;
    list-style: none;
    text-align: justify;

    @media (max-width: 768px) {
      text-align: left;
      hyphens: auto;
    }

    li {
      margin: 0 10px 5px 0;
      color: var(--light-slate);
      font-family: var(--font-mono);
      font-size: var(--fz-xs);
      white-space: nowrap;
    }
  }

  .degree-links {
    display: flex;
    align-items: center;
    justify-content: inherit;
    position: relative;
    margin-top: 10px;
    margin-left: -10px;
    color: var(--lightest-slate);

    a {
      ${({ theme }) => theme.mixins.flexCenter};
      padding: 10px;
      svg {
        width: 20px;
        height: 20px;
      }
    }
  }

  .degree-image {
    ${({ theme }) => theme.mixins.boxShadow};
    grid-row: 1 / -1;
    align-self: center;
    position: relative;
    z-index: 1;
    border-radius: var(--border-radius);

    a {
      width: 100%;
      border-radius: var(--border-radius);
      overflow: hidden;
      vertical-align: middle;
      display: block;
      transition: var(--transition);

      &:hover,
      &:focus {
        outline: 0;
        box-shadow: 0 20px 30px -15px var(--navy-shadow), 0 0 0 3px var(--accent-tint);

        .img {
          filter: none;
        }
      }
    }

    .img {
      border-radius: var(--border-radius);
      filter: grayscale(15%) contrast(1.02);
      transition: var(--transition);
    }
  }
`;

const AcademicFeatured = () => {
  const data = useStaticQuery(graphql`
    {
      degrees: allMarkdownRemark(
        filter: { fileAbsolutePath: { regex: "/content/academic/degrees/" } }
        sort: { frontmatter: { date: DESC } }
      ) {
        edges {
          node {
            frontmatter {
              title
              school
              date(formatString: "YYYY")
              cover {
                childImageSharp {
                  gatsbyImageData(width: 700, placeholder: BLURRED, formats: [AUTO, WEBP, AVIF])
                }
              }
              end(formatString: "YYYY")
              tech
              external
              lang
            }
            html
          }
        }
      }
    }
  `);

  const intl = useIntl();

  const featuredDegrees = data.degrees.edges.filter(({ node }) => {
    const lang = node.frontmatter.lang || 'en';
    return lang === intl.locale;
  });

  const revealTitle = useRef(null);
  const revealDegrees = useRef([]);
  const prefersReducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (prefersReducedMotion) return;
    sr.reveal(revealTitle.current, srConfig());
    revealDegrees.current.forEach((ref, i) => sr.reveal(ref, srConfig(i * 100)));
  }, []);

  return (
    <StyledAcademicSection id="education">
      <h2 className="numbered-heading" ref={revealTitle}>
        <FormattedMessage id="academic_featured_heading" defaultMessage="Academic Journey" />
      </h2>

      <TimelineContainer>
        <DnaHelix />

        <StyledDegreeGrid>
          {featuredDegrees &&
            featuredDegrees.map(({ node }, i) => {
              const { frontmatter, html } = node;
              const { external, title, tech, cover, school, date, end } = frontmatter;
              const image = getImage(cover);

              return (
                <StyledDegree key={i} ref={el => (revealDegrees.current[i] = el)}>
                  <div className="degree-content">
                    <div>
                      <span className="degree-date">{date}-{end}</span>
                      <p className="degree-overline">{school}</p>

                      <h3 className="degree-title">
                        <a href={external}>{title}</a>
                      </h3>

                      <div
                        className="degree-description"
                        dangerouslySetInnerHTML={{ __html: html }}
                      />

                      {tech.length && (
                        <ul className="degree-tech-list">
                          {tech.map((tech, i) => (
                            <li key={i}>{tech}</li>
                          ))}
                        </ul>
                      )}

                      <div className="degree-links">
                        {external && (
                          <a href={external} aria-label="University Link" className="external">
                            <Icon name="External" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="degree-image">
                    <a href={external ? external : '#'}>
                      <GatsbyImage image={image} alt={title} className="img" />
                    </a>
                  </div>
                </StyledDegree>
              );
            })}
        </StyledDegreeGrid>
      </TimelineContainer>
    </StyledAcademicSection>
  );
};

export default AcademicFeatured;