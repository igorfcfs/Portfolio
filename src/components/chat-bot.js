import React, { useState, useRef, useEffect } from 'react';
import styled, { keyframes, css } from 'styled-components';
import { useIntl } from 'gatsby-plugin-intl';
import { getA11y } from '@utils/a11y-store';
import { OPEN_CHAT_EVENT } from '@utils/a11y-actions';
import { speak } from '@utils/speech';
import KatAvatar, { KAT_COLORS } from './kat-avatar';
import KatSoundToggle from './kat-sound-toggle';

const ENDPOINT =
  typeof window !== 'undefined' && window.location.hostname === 'localhost'
    ? 'http://localhost:3001'
    : '/api/chat';

// Topic chips: a short label, and the full question that is sent. They greet the
// visitor; once the conversation starts they fold behind a button, so that
// Kat's answers get the room.
const topics = list => list.map(([label, question]) => ({ label, question }));
const SUGGESTIONS_BY_LOCALE = {
  pt: topics([
    ['Quem é o Igor?', 'Quem é o Igor?'],
    ['Interesses', 'Quais são os interesses profissionais e acadêmicos do Igor?'],
    ['Experiência', 'Qual a experiência profissional do Igor?'],
    ['Projetos', 'Quais são os projetos mais relevantes do Igor?'],
    ['Formação', 'Qual a formação acadêmica do Igor?'],
    ['Idiomas', 'Quais idiomas o Igor fala?'],
    ['Estou contratando', 'Estou contratando: o Igor se encaixa na minha vaga?'],
    ['Proposta de IC', 'Tenho uma proposta de iniciação científica para o Igor.'],
    ['Neurodivergência', 'O Igor tem alguma deficiência?'],
    ['Pretensão salarial', 'Qual é a pretensão salarial do Igor?'],
  ]),
  en: topics([
    ['Who is Igor?', 'Who is Igor?'],
    ['Interests', "What are Igor's professional and academic interests?"],
    ['Experience', "What is Igor's professional experience?"],
    ['Projects', "What are Igor's most relevant projects?"],
    ['Education', "What is Igor's education?"],
    ['Languages', 'Which languages does Igor speak?'],
    ["I'm hiring", "I'm hiring: is Igor a fit for my role?"],
    ['Research offer', 'I have an undergraduate research opportunity for Igor.'],
    ['Neurodivergence', 'Does Igor have a disability?'],
    ['Salary', "What is Igor's salary expectation?"],
  ]),
  es: topics([
    ['¿Quién es Igor?', '¿Quién es Igor?'],
    ['Intereses', '¿Cuáles son los intereses profesionales y académicos de Igor?'],
    ['Experiencia', '¿Cuál es la experiencia profesional de Igor?'],
    ['Proyectos', '¿Cuáles son los proyectos más relevantes de Igor?'],
    ['Formación', '¿Cuál es la formación académica de Igor?'],
    ['Idiomas', '¿Qué idiomas habla Igor?'],
    ['Estoy contratando', 'Estoy contratando: ¿Igor encaja en mi vacante?'],
    ['Propuesta de investigación', 'Tengo una propuesta de iniciación científica para Igor.'],
    ['Neurodivergencia', '¿Igor tiene alguna discapacidad?'],
    ['Pretensión salarial', '¿Cuál es la pretensión salarial de Igor?'],
  ]),
  zh: topics([
    ['Igor是谁？', 'Igor是谁？'],
    ['兴趣方向', 'Igor的职业和学术兴趣是什么？'],
    ['工作经历', 'Igor有哪些工作经历？'],
    ['项目', 'Igor最重要的项目有哪些？'],
    ['教育背景', 'Igor的教育背景是什么？'],
    ['语言', 'Igor会说哪些语言？'],
    ['我在招聘', '我在招聘：Igor适合我的职位吗？'],
    ['科研机会', '我有一个本科科研机会想邀请Igor。'],
    ['神经多样性', 'Igor有残障吗？'],
    ['薪资期望', 'Igor的薪资期望是多少？'],
  ]),
};

const PLACEHOLDER_BY_LOCALE = {
  pt: 'Pergunte à Kat sobre o Igor...',
  en: 'Ask Kat about Igor...',
  es: 'Pregúntale a Kat sobre Igor...',
  zh: '向 Kat 询问关于 Igor 的问题...',
};

const WELCOME_BY_LOCALE = {
  pt: 'Oi! Eu sou a **Katherine**, assistente de IA do Igor, mas pode me chamar de **Kat** 🐾\n\nMe conta o que te traz aqui: uma vaga, uma proposta de pesquisa, um projeto ou só curiosidade? Assim eu te mostro o que é mais relevante. Ou escolha um tópico abaixo.',
  en: "Hi! I'm **Katherine**, Igor's AI assistant, but you can call me **Kat** 🐾\n\nWhat brings you here: a job opening, a research opportunity, a project, or just curiosity? Tell me and I'll show you what matters most, or pick a topic below.",
  es: '¡Hola! Soy **Katherine**, la asistente de IA de Igor, pero puedes llamarme **Kat** 🐾\n\n¿Qué te trae por aquí: una vacante, una propuesta de investigación, un proyecto o pura curiosidad? Cuéntame y te muestro lo más relevante, o elige un tema abajo.',
  zh: '你好！我是 **Katherine**，Igor 的 AI 助手，你也可以叫我 **Kat** 🐾\n\n您来这里是为了招聘、科研合作、项目合作，还是只是好奇？告诉我，我会为您展示最相关的信息，或者选择下面的话题。',
};

// Same cap as the server's MAX_MESSAGE_CHARS (api/chat.js).
const MAX_INPUT_CHARS = 2000;

// Shown when the assistant can't answer. "busy" = the AI provider's rate
// limit; anything else = unavailable or no connection.
const ERROR_BY_LOCALE = {
  pt: {
    busy: 'Recebi muitas perguntas em pouco tempo. Espere alguns segundos e tente de novo 🐾',
    unavailable: 'Não consegui responder agora. Tente de novo em alguns segundos 🐾',
    tooLong: 'Sua mensagem ficou longa demais. Resuma em até 2.000 caracteres 🐾',
  },
  en: {
    busy: "I've had a lot of questions in a short time. Wait a few seconds and try again 🐾",
    unavailable: "I couldn't answer right now. Please try again in a few seconds 🐾",
    tooLong: 'Your message is too long. Please keep it under 2,000 characters 🐾',
  },
  es: {
    busy: 'Recibí muchas preguntas en poco tiempo. Espera unos segundos e inténtalo de nuevo 🐾',
    unavailable: 'No pude responder ahora. Inténtalo de nuevo en unos segundos 🐾',
    tooLong: 'Tu mensaje es demasiado largo. Resúmelo en hasta 2.000 caracteres 🐾',
  },
  zh: {
    busy: '短时间内收到太多问题了。请稍等几秒再试 🐾',
    unavailable: '我现在无法回答。请几秒后再试 🐾',
    tooLong: '你的消息太长了。请控制在 2000 个字符以内 🐾',
  },
};

const LABEL_BY_LOCALE = {
  pt: { title: 'Fale com a Kat', subtitle: 'Assistente de IA do Igor', topics: 'Tópicos', show: 'Ver tópicos', hide: 'Ocultar tópicos' },
  en: { title: 'Chat with Kat', subtitle: "Igor's AI assistant", topics: 'Topics', show: 'Show topics', hide: 'Hide topics' },
  es: { title: 'Habla con Kat', subtitle: 'Asistente de IA de Igor', topics: 'Temas', show: 'Ver temas', hide: 'Ocultar temas' },
  zh: { title: '与 Kat 对话', subtitle: 'Igor 的 AI 助手', topics: '话题', show: '显示话题', hide: '隐藏话题' },
};

const HEADER_BY_LOCALE = {
  pt: { role: 'Katherine · assistente de IA do Igor', online: 'Online', avatar: 'Kat, gatinha mascote da assistente' },
  en: { role: "Katherine · Igor's AI assistant", online: 'Online', avatar: "Kat, the assistant's kitten mascot" },
  es: { role: 'Katherine · asistente de IA de Igor', online: 'En línea', avatar: 'Kat, la gatita mascota de la asistente' },
  zh: { role: 'Katherine · Igor 的 AI 助手', online: '在线', avatar: 'Kat，助手的小猫吉祥物' },
};

// Kat's own game (platformer, runs in the browser). Kat is the one inviting.
const GAME_URL = 'https://kitty-kat-game.vercel.app/';
const GAME_BY_LOCALE = {
  pt: { title: 'Vem jogar comigo!', subtitle: 'Kitty Kat, o jogo da Kat', newTab: 'abre em nova aba' },
  en: { title: 'Come play with me!', subtitle: "Kitty Kat, Kat's own game", newTab: 'opens in a new tab' },
  es: { title: '¡Ven a jugar conmigo!', subtitle: 'Kitty Kat, el juego de Kat', newTab: 'se abre en una pestaña nueva' },
  zh: { title: '来和我一起玩吧！', subtitle: 'Kitty Kat，Kat 的游戏', newTab: '在新标签页中打开' },
};

// ---------------------------------------------------------------------------
// Animations
// ---------------------------------------------------------------------------
const fadeIn = keyframes`
  from { opacity: 0; transform: translateY(12px) scale(0.97); }
  to   { opacity: 1; transform: translateY(0)    scale(1); }
`;

const pulse = keyframes`
  0%, 80%, 100% { transform: scale(0); opacity: 0.4; }
  40%           { transform: scale(1); opacity: 1; }
`;

const float = keyframes`
  0%, 100% { transform: translateY(0); }
  50%       { transform: translateY(-4px); }
`;

const labelSlide = keyframes`
  from { opacity: 0; transform: translateX(8px); }
  to   { opacity: 1; transform: translateX(0); }
`;

// ---------------------------------------------------------------------------
// Styled components
// ---------------------------------------------------------------------------
// Computer screens too short for Kat to sit on top of the panel without
// covering the site's menu: there she sits inside the panel's header.
// 950px = nav (100px) + Kat (82px) + panel (760px) + bottom offset (8px).
const KAT_IN_HEADER = '@media (min-width: 481px) and (max-height: 949px)';

const Wrapper = styled.div`
  position: fixed;
  /* low enough that Kat stays below the email in the right-hand column */
  bottom: 8px;
  right: 32px;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 12px;

  /* Kat's visual identity: pink bow + lilac, on top of the site's theme. */
  --kat-pink: ${KAT_COLORS.pink};
  --kat-lilac: ${KAT_COLORS.lilac};
  --kat-pink-soft: ${KAT_COLORS.pinkSoft};
  --kat-gradient: linear-gradient(135deg, #ff8fc0 0%, ${KAT_COLORS.pink} 45%, ${KAT_COLORS.lilac} 100%);
  --kat-tint: rgba(255, 95, 162, 0.14);
  /* Text in Kat's colour, and fills that carry white icons: both have to
     stay readable on the light theme's white surfaces too. */
  --kat-ink: #ff7ab6;
  --kat-text-gradient: var(--kat-gradient);
  --kat-solid: linear-gradient(135deg, #e0377f 0%, #b83fd0 100%);

  html[data-theme='light'] & {
    --kat-ink: #c2185b;
    --kat-text-gradient: linear-gradient(135deg, #c2185b 0%, #8e24aa 100%);
  }

  @media (max-width: 480px) {
    bottom: 16px;
    right: 16px;
  }
`;

const ToggleBtnWrapper = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;

  /* On a computer the header's own close button is enough: the round one
     would take height away from the conversation. */
  @media (min-width: 481px) {
    display: ${({ $open }) => ($open ? 'none' : 'flex')};
  }
`;

const BtnLabel = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 9px 15px;
  border-radius: 14px;
  background: var(--light-navy);
  border: 1px solid var(--kat-pink);
  box-shadow: 0 6px 24px var(--navy-shadow), 0 0 0 4px var(--kat-tint);
  white-space: nowrap;
  animation: ${labelSlide} 0.4s var(--easing), ${float} 3s ease-in-out infinite;
  cursor: pointer;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }

  /* little arrow pointing to the button */
  &:after {
    content: '';
    position: absolute;
    top: 50%;
    right: -6px;
    width: 12px;
    height: 12px;
    transform: translateY(-50%) rotate(45deg);
    background: var(--light-navy);
    border-right: 1px solid var(--kat-pink);
    border-top: 1px solid var(--kat-pink);
  }

  .label-title {
    background: var(--kat-text-gradient);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
    font-family: var(--font-mono);
    font-size: var(--fz-xs);
    font-weight: 700;
    letter-spacing: 0.02em;
  }

  .label-subtitle {
    color: var(--slate);
    font-size: 11px;
    line-height: 1.2;
  }

  @media (max-width: 480px) {
    display: none;
  }
`;

// Chat closed: Kat herself is the button, sitting in the corner.
const Launcher = styled.button`
  position: relative;
  display: block;
  width: 128px;
  /* the frame has room around her for the clips: pull her next to the label */
  margin-left: -24px;
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
  flex-shrink: 0;
  filter: drop-shadow(0 10px 18px rgba(255, 95, 162, 0.35));
  -webkit-tap-highlight-color: transparent;

  /* soft pink "spotlight" she sits on */
  &:before {
    content: '';
    position: absolute;
    left: 12%;
    right: 12%;
    bottom: 0;
    height: 14%;
    border-radius: 50%;
    background: radial-gradient(ellipse at center, rgba(255, 95, 162, 0.45) 0%, rgba(197, 139, 255, 0) 70%);
  }

  &:focus-visible {
    outline: 2px solid var(--kat-pink);
    outline-offset: 4px;
    border-radius: 16px;
  }

  @media (max-width: 480px) {
    width: 100px;
  }
`;

// Chat open: a small round button closes it.
const CloseToggle = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  padding: 0;
  border-radius: 50%;
  border: none;
  background: var(--kat-solid);
  color: #fff;
  cursor: pointer;
  box-shadow: 0 8px 24px rgba(255, 95, 162, 0.35);
  transition: var(--transition);

  &:hover {
    transform: scale(1.08);
  }

  &:focus-visible {
    outline: 2px solid var(--kat-pink);
    outline-offset: 4px;
  }

  svg {
    width: 22px;
    height: 22px;
  }
`;

// Holds the panel and the Kat who peeks over its top edge. She sits
// behind the panel, which hides the bottom of her clips (where some of
// them crop her feet).
const PanelShell = styled.div`
  position: relative;
  padding-top: 82px;

  .perched {
    position: absolute;
    top: 0;
    left: 4px;
    width: 112px;
    z-index: 0;
    cursor: pointer;
  }

  ${KAT_IN_HEADER} {
    padding-top: 0;

    .perched {
      top: 5px;
      left: 10px;
      width: 108px;
      z-index: 2;
      /* some clips crop her feet: cut the frame at the header's edge */
      clip-path: inset(0 0 11% 0);
    }
  }
`;

const Panel = styled.div`
  position: relative;
  z-index: 1;
  width: min(500px, calc(100vw - 64px));
  /* Never reach the site's menu: subtract the nav (100px), the wrapper's
     bottom offset (8px) and a small margin (4px). */
  height: 760px;
  max-height: calc(100vh - 112px);
  display: flex;
  flex-direction: column;
  background: var(--light-navy);
  border: 1px solid var(--lightest-navy);
  border-radius: 16px;
  box-shadow: 0 30px 60px -20px var(--navy-shadow);
  overflow: hidden;
  animation: ${fadeIn} 0.25s var(--easing);

  @media (max-width: 480px) {
    width: calc(100vw - 32px);
    height: auto;
    /* and keep Kat clear of the site's top bar */
    max-height: calc(100vh - 244px);
  }
`;

const PanelHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px 20px;
  background: var(--navy);
  border-bottom: 1px solid var(--lightest-navy);
  flex-shrink: 0;

  ${KAT_IN_HEADER} {
    min-height: 86px;
    padding-left: 122px;
  }

  .info {
    flex: 1;
    min-width: 0;
  }

  .name {
    font-size: var(--fz-md);
    font-weight: 700;
    line-height: 1.2;
    background: var(--kat-text-gradient);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
    width: fit-content;
  }

  .role {
    font-size: var(--fz-xxs);
    color: var(--slate);
    line-height: 1.3;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .status {
    font-size: var(--fz-xxs);
    color: var(--accent);
    font-family: var(--font-mono);
  }

  .close-btn {
    background: none;
    border: none;
    cursor: pointer;
    color: var(--slate);
    padding: 4px;
    border-radius: 4px;
    display: flex;
    align-items: center;
    transition: color 0.2s;

    &:hover {
      color: var(--lightest-slate);
    }

    svg {
      width: 18px;
      height: 18px;
    }
  }
`;

// Invitation to Kat's game, pinned under the header so it stays in view
// however long the conversation gets.
const GameCta = styled.a`
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 10px 16px 0;
  padding: 8px 14px;
  border-radius: 12px;
  background: var(--kat-solid);
  color: #fff;
  flex-shrink: 0;
  box-shadow: 0 6px 18px rgba(255, 95, 162, 0.3);
  transition: var(--transition);

  &:hover,
  &:focus-visible {
    color: #fff;
    transform: translateY(-2px);
    box-shadow: 0 10px 24px rgba(255, 95, 162, 0.45);
  }

  &:focus-visible {
    outline: 2px solid var(--kat-pink);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;

    &:hover,
    &:focus-visible {
      transform: none;
    }
  }

  /* Global styles fill every icon; these are line drawings. */
  && svg {
    width: 26px;
    height: 26px;
    flex-shrink: 0;
    fill: none;
  }

  .game-text {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    line-height: 1.3;
  }

  .game-title {
    font-size: var(--fz-sm);
    font-weight: 700;
  }

  .game-subtitle {
    font-size: 12px;
  }

  && .arrow {
    width: 18px;
    height: 18px;
  }
`;

const MessageList = styled.div`
  flex: 1;
  overflow-y: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  scroll-behavior: smooth;

  &::-webkit-scrollbar {
    width: 4px;
  }
  &::-webkit-scrollbar-track {
    background: transparent;
  }
  &::-webkit-scrollbar-thumb {
    background: var(--lightest-navy);
    border-radius: 4px;
  }
`;

const Bubble = styled.div`
  max-width: 82%;
  padding: 10px 14px;
  border-radius: 14px;
  font-size: var(--fz-sm);
  line-height: 1.55;
  word-break: break-word;

  @media (min-width: 481px) {
    max-width: 92%;
    font-size: 17px;
    line-height: 1.6;
  }

  p {
    margin: 0 0 8px;
    &:last-child {
      margin-bottom: 0;
    }
  }

  strong {
    font-weight: 600;
    color: ${({ $role }) => ($role === 'user' ? 'inherit' : 'var(--white)')};
  }

  a {
    color: ${({ $role }) => ($role === 'user' ? 'var(--navy)' : 'var(--accent)')};
    text-decoration: underline;
  }

  ul {
    margin: 4px 0 8px;
    padding-left: 4px;
    list-style: none;

    &:last-child {
      margin-bottom: 0;
    }
  }

  li {
    position: relative;
    padding-left: 16px;
    margin-bottom: 5px;

    &:before {
      content: '▹';
      position: absolute;
      left: 0;
      color: ${({ $role }) => ($role === 'user' ? 'var(--navy)' : 'var(--accent)')};
    }
  }

  ${({ $role }) =>
    $role === 'user'
      ? css`
          align-self: flex-end;
          background: var(--accent);
          color: var(--navy);
          border-bottom-right-radius: 4px;
        `
      : css`
          align-self: flex-start;
          background: var(--navy);
          color: var(--lightest-slate);
          border: 1px solid var(--lightest-navy);
          border-bottom-left-radius: 4px;
        `}
`;

const TypingIndicator = styled.div`
  align-self: flex-start;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 10px 14px;
  background: var(--navy);
  border: 1px solid var(--lightest-navy);
  border-radius: 14px;
  border-bottom-left-radius: 4px;

  span {
    display: inline-block;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--kat-pink);
    animation: ${pulse} 1.2s infinite ease-in-out;

    &:nth-child(2) { animation-delay: 0.15s; }
    &:nth-child(3) { animation-delay: 0.3s; }
  }
`;

const SuggestionsRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  padding: 2px 16px 10px;
  flex-shrink: 0;
  /* On short screens (phone in landscape, zoomed window) the chips scroll
     instead of pushing the input out of the panel. */
  max-height: min(96px, 22vh);
  overflow-y: auto;
`;

const SuggestionChip = styled.button`
  padding: 4px 10px;
  border-radius: 20px;
  border: 1px solid var(--kat-ink);
  background: transparent;
  color: var(--kat-ink);
  font-size: 11px;
  font-family: var(--font-mono);
  cursor: pointer;
  transition: var(--transition);
  white-space: nowrap;

  &:hover {
    background: var(--kat-tint);
  }
`;

const TopicsToggle = styled.button`
  display: flex;
  align-items: center;
  align-self: flex-start;
  gap: 6px;
  margin: 0 16px;
  padding: 6px 0;
  border: none;
  background: none;
  color: var(--kat-ink);
  font-family: var(--font-mono);
  font-size: 12px;
  cursor: pointer;
  flex-shrink: 0;

  &:disabled {
    opacity: 0.5;
    cursor: default;
  }

  &:focus-visible {
    outline: 2px solid var(--kat-pink);
    outline-offset: 2px;
    border-radius: 4px;
  }

  && svg {
    width: 12px;
    height: 12px;
    fill: none;
    transform: rotate(${({ $open }) => ($open ? '0deg' : '180deg')});
  }
`;

const InputRow = styled.form`
  display: flex;
  align-items: flex-end;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--lightest-navy);
  background: var(--navy);
  flex-shrink: 0;
`;

const Input = styled.textarea`
  flex: 1;
  /* One line (20px) + padding + border = 38px, the send button's height,
     so the text and the placeholder sit vertically centred in the box. */
  box-sizing: border-box;
  height: 38px;
  min-height: 38px;
  padding: 8px 14px;
  border-radius: 18px;
  border: 1px solid var(--lightest-navy);
  background: var(--light-navy);
  color: var(--lightest-slate);
  font-size: var(--fz-sm);
  font-family: var(--font-sans);
  line-height: 20px;
  outline: none;
  transition: border-color 0.2s;
  min-width: 0;
  resize: none;
  /* Grows with content up to 3 lines, then scrolls vertically.
     Height and overflow are driven by JS auto-resize; overflow stays
     hidden until the content actually exceeds max-height so the
     scrollbar never shows on an empty/short field. */
  max-height: 78px;
  overflow-y: hidden;
  white-space: pre-wrap;
  word-break: break-word;

  &:focus {
    border-color: var(--kat-pink);
  }

  &::placeholder {
    color: var(--slate);
  }

  &::-webkit-scrollbar {
    width: 4px;
  }
  &::-webkit-scrollbar-thumb {
    background: var(--lightest-navy);
    border-radius: 4px;
  }
`;

const SendBtn = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  border: none;
  background: var(--kat-solid);
  color: #fff;
  cursor: pointer;
  flex-shrink: 0;
  transition: var(--transition);
  opacity: ${({ disabled }) => (disabled ? 0.5 : 1)};

  &:hover:not(:disabled) {
    transform: scale(1.08);
  }

  svg {
    width: 18px;
    height: 18px;
  }
`;

// ---------------------------------------------------------------------------
// Icons (inline SVG — no extra dependency)
// ---------------------------------------------------------------------------
const CloseIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const GamepadIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="2" y="6" width="20" height="12" rx="6" />
    <line x1="6" y1="12" x2="10" y2="12" />
    <line x1="8" y1="10" x2="8" y2="14" />
    <line x1="15" y1="13" x2="15.01" y2="13" />
    <line x1="18" y1="11" x2="18.01" y2="11" />
  </svg>
);

const ArrowIcon = () => (
  <svg className="arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line x1="7" y1="17" x2="17" y2="7" />
    <polyline points="8 7 17 7 17 16" />
  </svg>
);

const ChevronIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="6 9 12 15 18 9" />
  </svg>
);

const SendIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor">
    <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
  </svg>
);

// ---------------------------------------------------------------------------
// Lightweight Markdown renderer (no dependency)
// Handles: **bold**, [links](url), `-`/`*` bullet lists, and paragraphs.
// ---------------------------------------------------------------------------
const renderInline = text => {
  // Split on **bold** and [text](url), keeping the delimiters
  const parts = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, i) => {
    const bold = part.match(/^\*\*([^*]+)\*\*$/);
    if (bold) return <strong key={i}>{bold[1]}</strong>;
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      return (
        <a key={i} href={link[2]} target="_blank" rel="noopener noreferrer">
          {link[1]}
        </a>
      );
    }
    return part;
  });
};

const MarkdownContent = ({ text }) => {
  // Split into blocks by blank lines; group consecutive bullet lines into <ul>
  const lines = text.split('\n');
  const blocks = [];
  let list = null;
  let para = [];

  const flushPara = () => {
    if (para.length) {
      blocks.push({ type: 'p', content: para.join(' ') });
      para = [];
    }
  };
  const flushList = () => {
    if (list) {
      blocks.push({ type: 'ul', items: list });
      list = null;
    }
  };

  lines.forEach(raw => {
    const line = raw.trim();
    const bullet = line.match(/^[-*]\s+(.*)$/);
    if (bullet) {
      flushPara();
      if (!list) list = [];
      list.push(bullet[1]);
    } else if (line === '') {
      flushPara();
      flushList();
    } else {
      flushList();
      para.push(line);
    }
  });
  flushPara();
  flushList();

  return (
    <>
      {blocks.map((b, i) =>
        b.type === 'ul' ? (
          <ul key={i}>
            {b.items.map((item, j) => (
              <li key={j}>{renderInline(item)}</li>
            ))}
          </ul>
        ) : (
          <p key={i}>{renderInline(b.content)}</p>
        ),
      )}
    </>
  );
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
const ChatBot = () => {
  const intl = useIntl();
  const locale = intl.locale || 'en';
  const suggestions = SUGGESTIONS_BY_LOCALE[locale] || SUGGESTIONS_BY_LOCALE.en;
  const placeholder = PLACEHOLDER_BY_LOCALE[locale] || PLACEHOLDER_BY_LOCALE.en;
  const welcomeContent = WELCOME_BY_LOCALE[locale] || WELCOME_BY_LOCALE.en;
  const label = LABEL_BY_LOCALE[locale] || LABEL_BY_LOCALE.en;
  const errors = ERROR_BY_LOCALE[locale] || ERROR_BY_LOCALE.en;
  const header = HEADER_BY_LOCALE[locale] || HEADER_BY_LOCALE.en;
  const game = GAME_BY_LOCALE[locale] || GAME_BY_LOCALE.en;

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([{ role: 'assistant', content: welcomeContent }]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [streamingIdx, setStreamingIdx] = useState(-1);
  const [topicsOpen, setTopicsOpen] = useState(false);
  const started = messages.length > 1;
  const answering = loading || streamingIdx !== -1;
  // Bumped on every exchange so Kat shows heart eyes (see kat-avatar.js).
  const [loveSignal, setLoveSignal] = useState(0);
  const love = () => setLoveSignal(n => n + 1);
  const [danceSignal, setDanceSignal] = useState(0);
  // Any interaction with the chat; Kat gets bored after a while without one.
  const [activity, setActivity] = useState(0);
  const touch = () => setActivity(n => n + 1);
  // Reading counts too: scrolling or clicking in the panel, at most once a
  // second so a scroll doesn't re-render the chat on every frame.
  const lastTouch = useRef(0);
  const touchSoft = () => {
    const now = Date.now();
    if (now - lastTouch.current > 1000) {
      lastTouch.current = now;
      touch();
    }
  };
  // Opening from Kat lets her grin for a moment first.
  const openTimer = useRef(null);
  const openWithGrin = () => {
    if (openTimer.current) {
      return;
    }
    // Touch screens: open right away; Kat grins in the chat instead.
    if (window.matchMedia && window.matchMedia('(hover: none)').matches) {
      setOpen(true);
      return;
    }
    openTimer.current = setTimeout(() => {
      openTimer.current = null;
      setOpen(true);
    }, 380);
  };
  useEffect(() => () => clearTimeout(openTimer.current), []);
  // Finished replies only, for screen readers: announcing the word-by-word
  // reveal would read out fragments of the same sentence over and over.
  // Announced once, when a reply (or an error) arrives, as plain text; the
  // counter remounts the node so an identical text is still re-announced.
  const [announcement, setAnnouncement] = useState({ id: 0, text: '' });
  const announce = text => {
    const plain = text
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      // Only markdown syntax: heading and quote markers at line start,
      // emphasis/code delimiters around words. "C#" or snake_case stay.
      .replace(/^\s{0,3}#{1,6}\s+/gm, '')
      .replace(/^\s{0,3}>\s?/gm, '')
      .replace(/(\*\*|__|\*|`)(\S(?:.*?\S)?)\1/g, '$2')
      .replace(/(^|\W)_(\S(?:.*?\S)?)_(?=\W|$)/g, '$1$2')
      .replace(/^\s*[-+*]\s+/gm, '');
    setAnnouncement(prev => ({ id: prev.id + 1, text: plain }));
    // Audio description on: Kat's answer is also read aloud, in the page's language.
    const { speechOn, speechRate } = getA11y();
    if (speechOn) {
      speak(plain, { locale, rate: speechRate, interrupt: true });
    }
  };
  const [streamedText, setStreamedText] = useState('');
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const newMsgRef = useRef(null);
  const listRef = useRef(null);
  const follow = useRef(false);
  const streamTimer = useRef(null);

  // Keyboard: closing hands focus back to Kat's button (the close buttons
  // disappear with the panel), and the C shortcut / skip link open the chat or
  // focus its field.
  const launcherRef = useRef(null);
  const returnFocus = useRef(false);
  const closeChat = () => {
    returnFocus.current = true;
    setOpen(false);
  };
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 100);
    } else if (returnFocus.current) {
      returnFocus.current = false;
      launcherRef.current?.focus();
    }
  }, [open]);
  useEffect(() => {
    const onOpen = () => {
      if (inputRef.current) {
        inputRef.current.focus();
      } else {
        setOpen(true);
      }
    };
    window.addEventListener(OPEN_CHAT_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_CHAT_EVENT, onOpen);
  }, []);
  const onWrapperKeyDown = e => {
    if (e.key === 'Escape' && open) {
      e.preventDefault();
      closeChat();
    }
  };
  const a11y = id => intl.formatMessage({ id });

  // Scroll behavior: while the user is sending / awaiting a reply, keep the
  // bottom (their message + typing dots) in view. When an assistant reply
  // arrives, align the TOP of that new message instead of jumping to the
  // bottom, so the user reads it from the start. Keyed on messages.length +
  // loading only, so the typewriter reveal (streamedText) doesn't re-scroll.
  useEffect(() => {
    const last = messages[messages.length - 1];
    if (loading || (last && last.role === 'user')) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    } else if (last && last.role === 'assistant') {
      newMsgRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [messages.length, loading]);

  // The reply is still empty when it arrives, so there is nothing to scroll yet:
  // while it is written, bring its first line up to the top of the list, unless
  // the visitor scrolls by themselves.
  useEffect(() => {
    const list = listRef.current;
    const msg = newMsgRef.current;
    if (streamingIdx === -1 || !follow.current || !list || !msg) {
      return;
    }
    const gap = msg.getBoundingClientRect().top - list.getBoundingClientRect().top - 12;
    if (gap > 0) {
      list.scrollTo({ top: list.scrollTop + gap, behavior: 'instant' });
    }
  }, [streamedText, streamingIdx]);
  const stopFollowing = () => {
    follow.current = false;
  };

  // Reveal an assistant reply word-by-word at a readable pace.
  const streamReply = (fullText, index) => {
    if (streamTimer.current) clearTimeout(streamTimer.current);
    const tokens = fullText.split(/(\s+)/); // words + whitespace, order preserved
    let i = 0;
    follow.current = true;
    setStreamingIdx(index);
    setStreamedText('');
    const step = () => {
      i += 2; // one word + its trailing space per tick
      setStreamedText(tokens.slice(0, i).join(''));
      if (i < tokens.length) {
        streamTimer.current = setTimeout(step, 35);
      } else {
        setStreamingIdx(-1);
        setStreamedText('');
      }
    };
    streamTimer.current = setTimeout(step, 35);
  };

  useEffect(() => () => {
    if (streamTimer.current) clearTimeout(streamTimer.current);
  }, []);

  // Auto-grow the textarea with its content (capped by CSS max-height).
  // Only enable the scrollbar once content actually overflows the cap.
  // 3 lines (20px each) + vertical padding (16px) + border (2px) = 78px.
  // scrollHeight leaves out the border, which border-box sizing counts.
  const MAX_INPUT_HEIGHT = 78;
  const autoResize = el => {
    if (!el) return;
    el.style.height = 'auto';
    const next = el.scrollHeight + (el.offsetHeight - el.clientHeight);
    el.style.height = `${Math.min(next, MAX_INPUT_HEIGHT)}px`;
    el.style.overflowY = next > MAX_INPUT_HEIGHT ? 'auto' : 'hidden';
  };

  useEffect(() => {
    autoResize(inputRef.current);
  }, [input]);

  const handleKeyDown = e => {
    // Enter sends; Shift+Enter inserts a newline.
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send(input);
    }
  };

  const send = async text => {
    if (!text.trim() || loading) return;
    touch();

    const userMsg = { role: 'user', content: text.trim() };
    const updated = [...messages, userMsg];
    setMessages(updated);
    setInput('');
    setTopicsOpen(false);
    setLoading(true);
    setDanceSignal(n => n + 1);
    love();

    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Error bubbles stay on screen but are never sent back as if the
        // assistant had said them.
        body: JSON.stringify({
          messages: updated.filter(m => !m.error).map(({ role, content }) => ({ role, content })),
          locale: intl.locale,
        }),
      });
      const data = await res.json().catch(() => ({}));
      const failed = !res.ok || !data.reply;
      const reply = failed ? errors[data.code] || errors.unavailable : data.reply;
      // Assistant message index = current length of `updated` (which already
      // includes the user message), since the welcome message occupies index 0.
      const assistantIdx = updated.length;
      setMessages(prev => [...prev, { role: 'assistant', content: reply, error: failed }]);
      announce(reply);
      streamReply(reply, assistantIdx);
      if (!failed) love();
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', content: errors.unavailable, error: true }]);
      announce(errors.unavailable);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = e => {
    e.preventDefault();
    send(input);
  };

  return (
    <Wrapper onKeyDown={onWrapperKeyDown}>
      {open && (
        <PanelShell>
          <KatAvatar
            className="perched"
            context="header"
            title={header.avatar}
            dancing={answering}
            danceSignal={danceSignal}
            loveSignal={loveSignal}
            activity={activity}
          />
          <Panel
            role="dialog"
            aria-label={label.title}
            onScrollCapture={touchSoft}
            onPointerDownCapture={touchSoft}>
            <PanelHeader>
              <div className="info">
                <div className="name">Kat</div>
                <div className="role">{header.role}</div>
                <div className="status">● {header.online}</div>
              </div>
              <KatSoundToggle labelOn={a11y('a11y_kat_unmute')} labelOff={a11y('a11y_kat_mute')} />
              <button className="close-btn" onClick={closeChat} aria-label={a11y('a11y_chat_close')}>
                <CloseIcon />
              </button>
            </PanelHeader>

            <GameCta
              href={GAME_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${game.title} ${game.subtitle} (${game.newTab})`}>
              <GamepadIcon />
              <span className="game-text">
                <span className="game-title">{game.title}</span>
                <span className="game-subtitle">{game.subtitle}</span>
              </span>
              <ArrowIcon />
            </GameCta>

            <div
              aria-live="polite"
              style={{
                position: 'absolute',
                width: 1,
                height: 1,
                overflow: 'hidden',
                clip: 'rect(0 0 0 0)',
                whiteSpace: 'nowrap',
              }}>
              <span key={announcement.id}>{announcement.text}</span>
            </div>
            <MessageList
              ref={listRef}
              onWheel={stopFollowing}
              onTouchMove={stopFollowing}
              onPointerDown={stopFollowing}>
              {messages.map((m, i) => {
                const isLast = i === messages.length - 1;
                const content = i === streamingIdx ? streamedText : m.content;
                return (
                  <Bubble
                    key={i}
                    $role={m.role}
                    ref={isLast && m.role === 'assistant' ? newMsgRef : null}>
                    {m.role === 'assistant' ? <MarkdownContent text={content} /> : m.content}
                  </Bubble>
                );
              })}
              {loading && (
                <TypingIndicator>
                  <span /><span /><span />
                </TypingIndicator>
              )}
              <div ref={bottomRef} />
            </MessageList>

            {started && (
              <TopicsToggle
                type="button"
                $open={topicsOpen}
                aria-expanded={topicsOpen}
                disabled={answering}
                onClick={() => setTopicsOpen(!topicsOpen)}>
                {topicsOpen ? label.hide : label.show}
                <ChevronIcon />
              </TopicsToggle>
            )}
            {!answering && (!started || topicsOpen) && (
              <SuggestionsRow role="group" aria-label={label.topics}>
                {suggestions.map(s => (
                  <SuggestionChip
                    key={s.label}
                    type="button"
                    title={s.question}
                    onClick={() => send(s.question)}>
                    {s.label}
                  </SuggestionChip>
                ))}
              </SuggestionsRow>
            )}

            <InputRow onSubmit={handleSubmit}>
              <Input
                ref={inputRef}
                rows={1}
                value={input}
                onChange={e => {
                  setInput(e.target.value);
                  touch();
                }}
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                maxLength={MAX_INPUT_CHARS}
                // readOnly, not disabled: a disabled field drops keyboard focus
                // to the page while Kat answers, and Esc could not close the chat.
                readOnly={loading}
                aria-busy={loading}
                aria-label={a11y('a11y_chat_input')}
              />
              <SendBtn type="submit" disabled={!input.trim() || loading} aria-label={a11y('a11y_chat_send')}>
                <SendIcon />
              </SendBtn>
            </InputRow>
          </Panel>
        </PanelShell>
      )}

      <ToggleBtnWrapper $open={open}>
        {!open && (
          // Pointer shortcut only: Kat's button next to it is the keyboard stop.
          <BtnLabel onClick={() => setOpen(true)} aria-hidden="true">
            <span className="label-title">{label.title}</span>
            <span className="label-subtitle">{label.subtitle}</span>
          </BtnLabel>
        )}
        {open ? (
          <CloseToggle onClick={closeChat} aria-label={a11y('a11y_chat_close')}>
            <CloseIcon />
          </CloseToggle>
        ) : (
          <Launcher
            ref={launcherRef}
            onClick={openWithGrin}
            aria-label={a11y('a11y_chat_open')}
            title={`${label.title} (C)`}>
            <KatAvatar context="launcher" />
          </Launcher>
        )}
        {!open && (
          <KatSoundToggle className="badge" labelOn={a11y('a11y_kat_unmute')} labelOff={a11y('a11y_kat_mute')} />
        )}
      </ToggleBtnWrapper>
    </Wrapper>
  );
};

export default ChatBot;
