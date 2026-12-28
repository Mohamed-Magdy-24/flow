import { adminQueries } from './adminQueries';
import { documentQueries } from './documentQueries';
import { accountQueries } from './accountQueries';
import { operationsQueries } from './operationsQueries';
import { profileQueries } from './profileQueries';
import { documentActionQueries } from './documentActionQueries';
import { etaQueries } from './etaQueries';
import { adminActionQueries } from './adminActionQueries';
import { operationsActionQueries } from './operationsActionQueries';

/** Every read/write the web app makes, grouped by domain in sibling files. */
export const queries = {
  ...adminQueries,
  ...documentQueries,
  ...accountQueries,
  ...operationsQueries,
  ...profileQueries,
  ...documentActionQueries,
  ...etaQueries,
  ...adminActionQueries,
  ...operationsActionQueries,
};
