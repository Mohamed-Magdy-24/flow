import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';
const pg = new EmbeddedPostgres({
  databaseDir: '/tmp/pg-embedded/data',
  user: 'flow', password: 'flow', port: 5433,
  persistent: true,
});
if (!existsSync('/tmp/pg-embedded/data/PG_VERSION')) await pg.initialise();
await pg.start();
await pg.createDatabase('flowdb').catch((e) => { if (!/exists/.test(String(e))) throw e; });
console.log('EMBEDDED_PG_READY port=5433');
setInterval(() => {}, 60000);
