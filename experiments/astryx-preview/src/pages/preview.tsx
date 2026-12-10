// Preview page: the scaffolded table-page template rendered inside the app theme.
// This is the "app root" wiring described by `astryx theme add neutral`.
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';

import {Theme} from '@astryxdesign/core/theme';
import {themes, defaultThemeSlug} from '../../astryx-themes.js';

import InvoiceLineItemsTemplate from './table-page';

export default function Preview() {
  return (
    <Theme theme={themes[defaultThemeSlug]}>
      <InvoiceLineItemsTemplate />
    </Theme>
  );
}
