-- @owner
-- Read with: node agent.mjs --sql craft plays '{"after": ""}', then again
-- with the last row's updated time.
SELECT * FROM plays WHERE updated > $after ORDER BY updated LIMIT 200;
