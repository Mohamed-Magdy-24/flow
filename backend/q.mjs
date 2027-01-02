import pg from 'pg';
const c = new pg.Client({ connectionString: 'postgres://flow:flow@localhost:5433/flowdb' });
await c.connect();
const rows = await c.query("select code, name_en, enabled, creator_roles, workflow_id from document_types where enabled order by name_en limit 10");
console.log(rows.rows.map(r=>`${r.code} | ${r.name_en} | roles=${JSON.stringify(r.creator_roles)} | wf=${r.workflow_id}`).join('\n'));
await c.end();
