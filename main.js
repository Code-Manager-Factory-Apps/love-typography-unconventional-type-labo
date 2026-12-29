import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import Home from './features/home/Home.jsx';
import Learn from './features/learn/Learn.jsx';
import Gallery from './features/gallery/Gallery.jsx';
import Studio from './features/studio/Studio.jsx';
import Profile from './features/profile/Profile.jsx';
import { fonts } from './shared/fonts.ts';
import { requestUpgrade } from './shared/entitlements.ts';
import { setSide, UI_COPY, useSide } from './shared/lang.ts';

const h = React.createElement;

const ROUTES = {
  home: { label: 'Home', title: 'Love Typography — Typography, learned by doing' },
  learn: { label: 'Learn', title: 'Learn — Love Typography' },
  research: { label: 'Research', title: 'Research — Love Typography' },
  practise: { label: 'Practise', title: 'Practise — Love Typography' },
  profile: { label: 'Profile', title: 'Profile — Love Typography' },
};

const NAV_ITEMS = [
  { key: 'learn', href: '#learn', copy: 'learn' },
  { key: 'practise', href: '#practise', copy: 'practise' },
  { key: 'research', href: '#research', copy: 'research' },
];

export function parseHash(rawHash) {
  const cleaned = (rawHash || '').replace(/^#\/?/, '').trim();
  if (!cleaned) {
    return { route: 'practise', param: undefined };
  }
  const slashIndex = cleaned.indexOf('/');
  const head = (slashIndex === -1 ? cleaned : cleaned.slice(0, slashIndex)).toLowerCase();
  let tail;
  if (slashIndex !== -1) {
    try {
      tail = decodeURIComponent(cleaned.slice(slashIndex + 1));
    } catch {
      return { route: 'practise', param: undefined };
    }
  }

  if (head === 'studio') return { route: 'practise', param: tail || undefined };
  if (head === 'gallery') return { route: 'research', param: tail || undefined };
  if (head in ROUTES) {
    return { route: head, param: tail || undefined };
  }
  return { route: 'practise', param: undefined };
}

function renderRoute({ route, param }) {
  switch (route) {
    case 'learn':
      return h(Learn, { key: `learn:${param || ''}`, id: param });
    case 'research':
      return h(Gallery, { key: 'gallery' });
    case 'practise':
      return h(Studio, { key: `studio:${param || ''}`, boardId: param });
    case 'profile':
      return h(Profile, { key: 'profile' });
    case 'home':
    default:
      return h(Home, { key: 'home' });
  }
}

function App() {
  const [locationState, setLocationState] = useState(() => parseHash(window.location.hash));
  const side = useSide();
  const copy = UI_COPY[side];
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const contentRef = useRef(null);
  const dialogRef = useRef(null);
  const returnFocusRef = useRef(null);
  const badgeRef = useRef(null);
  const isFirstRender = useRef(true);

  useEffect(() => {
    document.documentElement.lang = side;
    document.documentElement.dataset.side = side;
  }, [side]);

  useEffect(() => {
    const onHashChange = () => {
      setLocationState(parseHash(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const meta = ROUTES[locationState.route] || ROUTES.home;
    document.title = meta.title;

    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const mainEl = contentRef.current;
    if (mainEl) {
      mainEl.focus({ preventScroll: true });
    }
    window.scrollTo(0, 0);
  }, [locationState.route, locationState.param]);

  useEffect(() => {
    const onUpgradeRequest = () => {
      if (document.activeElement instanceof HTMLElement) {
        returnFocusRef.current = document.activeElement;
      } else {
        returnFocusRef.current = badgeRef.current;
      }
      setUpgradeOpen(true);
    };
    window.addEventListener('typolab:upgrade', onUpgradeRequest);
    return () => window.removeEventListener('typolab:upgrade', onUpgradeRequest);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (upgradeOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [upgradeOpen]);

  const closeUpgradeDialog = () => {
    setUpgradeOpen(false);
    const target = returnFocusRef.current || badgeRef.current;
    if (target && typeof target.focus === 'function') {
      requestAnimationFrame(() => target.focus());
    }
  };

  const handleDialogBackdropClick = (event) => {
    if (event.target === dialogRef.current) {
      closeUpgradeDialog();
    }
  };

  const creditedFonts = fonts.filter((entry) => !entry.id.startsWith('local-') && entry.url);

  return h(
    React.Fragment,
    null,
    h('a', { className: 'skip-link', href: '#content', onClick(event) { event.preventDefault(); contentRef.current?.focus(); } }, 'Skip to content'),
    h(
      'header',
      { className: 'site-header' },
      h(
        'div',
        { className: 'wrap site-header-inner' },
        h(
          'a',
          { className: 'brand-mark', href: '#practise', 'aria-label': `${copy.brand} home` },
          copy.brand,
          h('span', null, '.')
        ),
        h(
          'nav',
          { id: 'nav', 'aria-label': 'Primary' },
          NAV_ITEMS.map((item) =>
            h(
              'a',
              {
                key: item.key,
                href: item.href,
                'aria-current': locationState.route === item.key ? 'page' : undefined,
              },
              copy.nav[item.copy]
            )
          )
        ),
        h(
          'div',
          { className: 'header-actions' },
            h('div', { className: 'side-switch', role: 'group', 'aria-label': 'Language' },
              h('button', { type: 'button', 'aria-pressed': side === 'en', onClick: () => setSide('en') }, 'EN'),
              h('span', { 'aria-hidden': 'true' }, '|'),
              h('button', { type: 'button', lang: 'ar', 'aria-pressed': side === 'ar', onClick: () => setSide('ar') }, 'العربية')
            ),
            h('a', { className: 'profile-link', href: '#profile', 'aria-current': locationState.route === 'profile' ? 'page' : undefined }, side === 'ar' ? 'الملف' : 'Profile'),
          h(
            'button',
            {
              ref: badgeRef,
              type: 'button',
              className: 'launch-badge',
              onClick: () => requestUpgrade(),
            },
            h('span', { className: 'launch-badge-dot', 'aria-hidden': 'true' }),
            h('span', null, 'Free launch version')
          )
        )
      )
    ),
    h(
      'main',
      { id: 'content', className: 'wrap', ref: contentRef, tabIndex: -1 },
      renderRoute(locationState)
    ),
    h(
      'footer',
      { className: 'site-footer' },
      h(
        'div',
        { className: 'wrap' },
        h(
          'div',
          { className: 'footer-top' },
          h('p', { className: 'kicker' }, 'Typeface Credits & Open Licenses'),
          h(
            'p',
            { className: 'footer-note' },
            'TypoLab v1 is free and open for learning, inspection, and studio practice. Specimen typefaces are loaded from Google Fonts under open licenses.'
          )
        ),
        h(
          'ul',
          { className: 'footer-fonts', 'aria-label': 'Bundled typefaces and licenses' },
          creditedFonts.map((font) => {
            const licenseLabel = font.licenseUrl.toLowerCase().includes('apache')
              ? 'Apache 2.0'
              : 'OFL';
            return h(
              'li',
              { key: font.id },
              h(
                'a',
                { href: font.url, target: '_blank', rel: 'noopener noreferrer' },
                font.name
              ),
              h(
                'a',
                {
                  className: 'footer-license',
                  href: font.licenseUrl,
                  target: '_blank',
                  rel: 'noopener noreferrer',
                  'aria-label': `${font.name} ${licenseLabel} license`,
                },
                licenseLabel
              )
            );
          })
        )
      )
    ),
    h(
      'dialog',
      {
        id: 'upgrade',
        ref: dialogRef,
        'aria-labelledby': 'upgrade-title',
        onCancel: (event) => {
          event.preventDefault();
          closeUpgradeDialog();
        },
        onClick: handleDialogBackdropClick,
      },
      h(
        'div',
        { className: 'upgrade-box' },
        h(
          'div',
          { className: 'upgrade-head' },
          h(
            'div',
            null,
            h('p', { className: 'kicker' }, 'Launch edition · v1'),
            h('h2', { id: 'upgrade-title' }, 'Everything is free right now')
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'upgrade-close',
              onClick: closeUpgradeDialog,
              'aria-label': 'Close dialog',
            },
            'Close'
          )
        ),
        h(
          'div',
          { className: 'upgrade-body' },
          h(
            'p',
            null,
            'Every lesson, gallery specimen, local font upload, and SVG/PNG export is unlocked during this public v1 launch. Your progress and boards stay in your browser.'
          ),
          h('p', null, 'Potential future subscription additions may include:'),
          h(
            'ul',
            { className: 'upgrade-list' },
            h('li', null, 'Cross-device cloud sync for lesson progress and saved boards'),
            h('li', null, 'Shared team specimen libraries and critique workspaces'),
            h('li', null, 'Extended foundry specimen packs and print-ready templates')
          ),
          h(
            'div',
            { className: 'upgrade-foot' },
            h(
              'button',
              { type: 'button', className: 'btn', onClick: closeUpgradeDialog },
              'Continue free'
            )
          )
        )
      )
    )
  );
}

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(h(App));
}
