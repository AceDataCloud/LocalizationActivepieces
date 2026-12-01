import { createPiece } from '@activepieces/pieces-framework';
import { aceAuth } from './lib/auth';
import { localize } from './lib/actions/localization';

export const localization = createPiece({
  displayName: 'Localization',
  description: 'Translate text or nested JSON in Activepieces through Ace Data Cloud.',
  logoUrl: 'https://cdn.acedata.cloud/ce61d3228b.svg',
  authors: ['Ace Data Cloud'],
  minimumSupportedRelease: '0.94.0',
  auth: aceAuth,
  actions: [localize],
  triggers: [],
});
