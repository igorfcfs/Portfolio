import React from 'react';
import styled from 'styled-components';
import { Icon } from '@components/icons';
import { socialMedia } from '@config';
import { FormattedMessage } from 'gatsby-plugin-intl';

const StyledFooter = styled.footer`
  ${({ theme }) => theme.mixins.flexCenter};
  flex-direction: column;
  height: auto;
  min-height: 70px;
  padding: 15px;
  text-align: center;
`;

const StyledSocialLinks = styled.div`
  display: none;

  @media (max-width: 768px) {
    display: block;
    width: 100%;
    max-width: 270px;
    margin: 0 auto 10px;
    color: var(--light-slate);
  }

  ul {
    ${({ theme }) => theme.mixins.flexBetween};
    padding: 0;
    margin: 0;
    list-style: none;

    a {
      padding: 10px;
      svg {
        width: 20px;
        height: 20px;
      }
    }
  }
`;

const StyledCredit = styled.div`
  color: var(--light-slate);
  font-family: var(--font-mono);
  font-size: var(--fz-xxs);
  line-height: 1;

  a {
    padding: 10px;
  }

  .github-stats {
    margin-top: 10px;

    & > span {
      display: inline-flex;
      align-items: center;
      margin: 0 7px;
    }
    svg {
      display: inline-block;
      margin-right: 5px;
      width: 14px;
      height: 14px;
    }
  }
`;

// Oversized signature that fades into the page. Inspired by "Wordmark Footer",
// https://21st.dev/@vilqor/components/wordmark-footer (own implementation).
const StyledWordmark = styled.div`
  width: 100%;
  margin-top: 30px;
  overflow: hidden;
  font-size: clamp(48px, 17vw, 280px);
  font-weight: 600;
  letter-spacing: -0.04em;
  line-height: 0.95;
  white-space: nowrap;
  user-select: none;
  pointer-events: none;
  background: linear-gradient(to bottom, var(--accent-tint-50), transparent 88%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
`;

const StyledInspiration = styled.p`
  margin: 14px 0 0;
  color: var(--slate);
  font-family: var(--font-mono);
  font-size: var(--fz-xxs);
  line-height: 1.5;

  a {
    ${({ theme }) => theme.mixins.inlineLink};
  }
`;

const Footer = () => (
  <StyledFooter>
    <StyledSocialLinks>
      <ul>
        {socialMedia &&
          socialMedia.map(({ name, url }, i) => (
            <li key={i}>
              <a href={url} aria-label={name}>
                <Icon name={name} />
              </a>
            </li>
          ))}
      </ul>
    </StyledSocialLinks>

    <StyledCredit tabindex="-1">
      <a href="https://github.com/igorfcfs">
        <div>
          <FormattedMessage
            id="footer_rights"
            defaultMessage="Designed &amp; Built by Igor Fernando Casita"
          />
        </div>
      </a>
    </StyledCredit>

    <StyledInspiration>
      <FormattedMessage
        id="footer_inspiration"
        values={{ link: <a href="https://21st.dev/community/components">21st.dev</a> }}
      />
    </StyledInspiration>

    <StyledWordmark aria-hidden="true">Igor Casita</StyledWordmark>
  </StyledFooter>
);

export default Footer;
