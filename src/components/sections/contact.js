import React, { useEffect, useRef } from 'react';
import styled from 'styled-components';
import { srConfig, email } from '@config';
import sr from '@utils/sr';
import { usePrefersReducedMotion } from '@hooks';
// 1. Importar o componente
import { FormattedMessage } from 'gatsby-plugin-intl';
import GlassCube from '../glass-cube';

const StyledContactSection = styled.section`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 40px;
  align-items: center;
  max-width: 1000px;
  margin: 0 auto 100px;

  @media (max-width: 900px) {
    grid-template-columns: 1fr;
    max-width: 600px;
    text-align: center;
  }

  @media (max-width: 768px) {
    margin: 0 auto 50px;
  }

  .overline {
    display: block;
    margin-bottom: 20px;
    color: var(--accent);
    font-family: var(--font-mono);
    font-size: var(--fz-md);
    font-weight: 400;

    &:before {
      bottom: 0;
      font-size: var(--fz-sm);
    }

    &:after {
      display: none;
    }
  }

  .title {
    font-size: clamp(40px, 5vw, 60px);
  }

  .email-link {
    ${({ theme }) => theme.mixins.bigButton};
    margin-top: 50px;
  }
`;

const Contact = () => {
  const revealContainer = useRef(null);
  const prefersReducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (prefersReducedMotion) {
      return;
    }

    sr.reveal(revealContainer.current, srConfig());
  }, []);

  return (
    <StyledContactSection id="contact" ref={revealContainer}>
      <div>
        <h2 className="numbered-heading overline">
          <FormattedMessage id="contact_overline" defaultMessage="What’s Next?" />
        </h2>

        <h2 className="title">
          <FormattedMessage id="contact_title" defaultMessage="Get In Touch" />
        </h2>

        <p>
          <FormattedMessage id="contact_description" />
        </p>

        <a className="email-link" href={`mailto:${email}`}>
          <FormattedMessage id="contact_button" defaultMessage="Say Hello" />
        </a>
      </div>

      <GlassCube />
    </StyledContactSection>
  );
};

export default Contact;
