/** Sentinel stored in user_capabilities.site_id for a global (factory-less) override. */
export const GLOBAL_SITE = '00000000-0000-0000-0000-000000000000';

/** An id that matches no row, for filters whose allowed list is empty. */
export const NO_MATCH_ID = '00000000-0000-0000-0000-000000000000';

/** Most rows one read returns where the screen has no paging. */
export const MY_ACCESS_REQUESTS_LIMIT = 50;
export const ACCESS_REQUESTS_REVIEW_LIMIT = 100;
export const STUCK_DOCUMENTS_LIMIT = 200;

/** Path prefix of every API route. Cookie paths are derived from it so they cannot drift from the routes. */
export const API_PREFIX = '/api/v1';
/** Postgres LISTEN/NOTIFY channel for live updates. A fixed identifier, never user input. */
export const REALTIME_CHANNEL = 'flow_realtime';
