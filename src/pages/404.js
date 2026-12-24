import React from 'react';
import { FormattedMessage, Link, useIntl } from 'gatsby-plugin-intl';
import { Helmet } from 'react-helmet';
import PropTypes from 'prop-types';
import styled, { keyframes } from 'styled-components';
import { Layout, LostInSpace } from '@components';

const rise = keyframes`
  from {
    opacity: 0;
    transform: translateY(20px);
  }
`;
const StyledMainContainer = styled.main`
  ${({ theme }) => theme.mixins.flexCenter};
  flex-direction: column;

  &.fillHeight {
    padding-top: calc(var(--nav-height) + 24px);
    padding-bottom: 24px;
  }
`;
const StyledSection = styled.section`
  ${({ theme }) => theme.mixins.flexCenter};
  flex-direction: column;
  width: 100%;
  padding: 0;
  text-align: center;
  animation: ${rise} 0.5s var(--easing) both;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;
const StyledTitle = styled.h1`
  margin: 36px 0 0;
  font-size: clamp(26px, 4.4vw, 44px);
  font-weight: 600;
`;
const StyledText = styled.p`
  max-width: 480px;
  margin: 14px 0 0;
  font-size: var(--fz-xl);
`;
const StyledHomeButton = styled(Link)`
  ${({ theme }) => theme.mixins.bigButton};
  margin-top: 32px;
`;

const NotFoundPage = ({ location }) => {
  const intl = useIntl();

  return (
    <Layout location={location}>
      <Helmet title={intl.formatMessage({ id: 'lost_page' })} />

      <StyledMainContainer className="fillHeight">
        <StyledSection id="lost">
          <LostInSpace />
          <StyledTitle>
            <FormattedMessage id="lost_title" />
          </StyledTitle>
          <StyledText>
            <FormattedMessage id="lost_text" />
          </StyledText>
          <StyledHomeButton to="/">
            <FormattedMessage id="lost_home" />
          </StyledHomeButton>
        </StyledSection>
      </StyledMainContainer>
    </Layout>
  );
};

NotFoundPage.propTypes = {
  location: PropTypes.object.isRequired,
};

export default NotFoundPage;
