/**
 * Spoken text for the audio description, built from the page itself so it
 * always matches what is on screen, in the page's language.
 *
 * The idea (describe what is on screen on demand, plain language first, a
 * written description of what is only visual) comes from AHI, Astronaut
 * Health Intelligence (NASA Space Apps 2026), frontend/web/src/features/a11y/
 * describe.ts, https://github.com/lucaspalharesbarbosa/astronaut-health-intelligence-platform
 * (MIT License, Copyright (c) 2026 Lucas Palhares Barbosa). AHI describes its
 * health state; here the text comes from the DOM of the current section plus
 * an authored description of its images and animations (a11y_visual_<id>).
 */

/** Page sections in keyboard order: key 0 is the introduction, 1 to 6 the rest. */
export const SECTION_IDS = [
  'hero',
  'about',
  'jobs',
  'education',
  'languages',
  'projects',
  'contact',
];

/** Section ids whose images or animations have an authored description. */
const VISUAL_IDS = ['hero', 'about', 'jobs', 'education', 'languages', 'projects', 'contact'];

export const pageSections = () =>
  typeof document === 'undefined'
    ? []
    : SECTION_IDS.map(id => document.getElementById(id)).filter(Boolean);

/** Every block of the page's <main> (also the unnamed ones, such as certifications). */
const mainBlocks = () => Array.from(document.querySelectorAll('main > *'));

/** The block of <main> that crosses the line at 40% of the viewport height (or the nearest above it). */
export function currentSection() {
  const line = window.innerHeight * 0.4;
  let found = null;
  mainBlocks().forEach(el => {
    if (el.getBoundingClientRect().top <= line) {
      found = el;
    }
  });
  return found || mainBlocks()[0] || null;
}

/** Visible name of a section: its first h2 or h3 (the introduction has an authored name). */
export function sectionName(el, intl) {
  if (el.id === 'hero') {
    return intl.formatMessage({ id: 'a11y_section_hero' });
  }
  const h = el.querySelector('h2:not(.overline), h3');
  return h ? h.textContent.replace(/\s+/g, ' ').trim() : '';
}

export function visualDescription(el, intl) {
  return VISUAL_IDS.includes(el.id) ? intl.formatMessage({ id: `a11y_visual_${el.id}` }) : '';
}

/** null when the element is not read (hidden or decorative), else its computed display. */
function displayOf(el) {
  if (el.getAttribute('aria-hidden') === 'true' || el.hidden) {
    return null;
  }
  if (/^(SCRIPT|STYLE|NOSCRIPT|SVG|CANVAS|TEMPLATE)$/i.test(el.tagName)) {
    return null;
  }
  const cs = window.getComputedStyle(el);
  return cs.display === 'none' || cs.visibility === 'hidden' ? null : cs.display;
}

/**
 * Visible text of `root`, without hidden parts (inactive tabs, duplicated
 * marquee items, decorative layers) and without the section heading, which is
 * said first.
 */
export function visibleText(root) {
  // The introduction has no heading of its own to skip: its h1/h2 are the content.
  const heading = root.id === 'hero' ? null : root.querySelector('h2:not(.overline), h3');
  const out = [];
  const walk = node => {
    if (node.nodeType === 3) {
      // Separators drawn as text ("•", "|") are not read.
      if (!/^[\s•·|]*$/.test(node.nodeValue)) {
        out.push(node.nodeValue);
      }
      return;
    }
    if (node.nodeType !== 1 || node === heading) {
      return;
    }
    const display = displayOf(node);
    if (!display) {
      return;
    }
    node.childNodes.forEach(walk);
    // Anything laid out as its own box (block, flex item, list item, chip)
    // ends with a pause, so "Company" and "Role" never run together.
    if (display !== 'inline' && display !== 'contents') {
      const last = out.length ? out[out.length - 1].trimEnd() : '';
      if (last && !/[.!?:;。！？：；]$/.test(last)) {
        out.push('. ');
      } else {
        out.push(' ');
      }
    }
  };
  walk(root);
  return out
    .join('')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,!?;:])/g, '$1')
    .replace(/(\.\s*){2,}/g, '. ')
    .trim();
}

/** "Section: About Me. <what the images show>. <the section's text>" */
export function describeSection(el, intl, { withText = true } = {}) {
  const name = sectionName(el, intl);
  const parts = [
    name ? intl.formatMessage({ id: 'a11y_section' }, { name }) : '',
    visualDescription(el, intl),
    withText ? visibleText(el) : '',
  ];
  return parts.filter(Boolean).join(' ');
}
