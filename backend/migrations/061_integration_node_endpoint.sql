-- An outbound endpoint can belong to one node of one cycle, so a stage tells exactly the systems it
-- is configured to tell. An endpoint with no node hears every stage event.
ALTER TABLE integration_endpoints ADD COLUMN cycle_node_id uuid REFERENCES cycle_nodes(id) ON DELETE SET NULL;
CREATE INDEX integration_endpoints_node_idx ON integration_endpoints (cycle_node_id);
