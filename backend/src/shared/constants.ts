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

/** Time units. Timing arithmetic names its unit with these instead of bare numbers. */
export const MS_PER_SECOND = 1_000;
export const MS_PER_MINUTE = 60_000;
export const MS_PER_DAY = 86_400_000;
export const SECONDS_PER_DAY = 86_400;
export const SECONDS_PER_MINUTE = 60;
/** The window of every per-address request limit (see RATE_LIMIT_PER_MINUTE and LOGIN_RATE_LIMIT_PER_MINUTE). */
export const RATE_LIMIT_WINDOW = '1 minute';
/** Largest message a live-update socket client may send. The server only listens, so this is small. */
export const REALTIME_MAX_CLIENT_PAYLOAD_BYTES = 1024;

/** Rows the per-person monitoring screen returns in one read. The screen has no paging, so this is its ceiling. */
export const MONITORING_PEOPLE_LIMIT = 500;
/** Papers listed behind one measure on the monitoring screen. */
export const MONITORING_PAPERS_LIMIT = 200;
/** Changes one configuration import reports back; the rest are counted and kept in the database. */
export const CONFIG_TRANSFER_REPORT_LIMIT = 500;
/** Configuration transfers the settings screen lists. */
export const CONFIG_TRANSFER_LIST_LIMIT = 20;
