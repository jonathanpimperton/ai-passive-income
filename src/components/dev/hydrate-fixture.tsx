/**
 * Hydrates the dev-only URL-state fixture (see src/pages/dev-fixtures/[fixture].astro).
 * Loaded by an inline module script, so it is never part of `astro build`.
 */
import { createElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import UrlStateFixture from './UrlStateFixture';

const root = document.getElementById('fixture-root');
if (root) hydrateRoot(root, createElement(UrlStateFixture));
