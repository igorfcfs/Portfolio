import styled from 'styled-components';
import { palette, alpha } from '@styles/palette';

// Buttons over the Languages stage, which stays dark in both themes.
export const StageButton = styled.button`
  ${({ theme }) => theme.mixins.button};
  padding: 11px 16px;
  border: 1px solid ${palette.dark.accent};
  color: ${palette.dark.accent};
  background: ${alpha(palette.dark.navy, 0.85)};
  font-size: 13px;

  &:hover,
  &:focus-visible {
    transform: none;
    box-shadow: none;
  }

  &:focus-visible {
    outline: 2px solid ${palette.dark.white};
    outline-offset: 2px;
  }

  &[aria-pressed='true'] {
    background: ${palette.dark.accent};
    color: ${palette.dark.navy};
  }
`;
