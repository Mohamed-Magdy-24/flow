import { adminQueries } from './adminQueries';
import { documentQueries } from './documentQueries';
import { accountQueries } from './accountQueries';
import { operationsQueries } from './operationsQueries';

/** Every read/write the web app makes, grouped by domain in sibling files. */
export const queries = {
  ...adminQueries,
  ...documentQueries,
  ...accountQueries,
  ...operationsQueries,
};
