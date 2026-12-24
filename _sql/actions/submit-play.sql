-- Anyone can call this, and the offline package calls it from another
-- origin, so it checks sizes, keeps 4,000 plays of 12,000 characters and
-- drops what's older than 60 days. A session sends its summary again as
-- it goes on. Only a play begun in the last day can be replaced.
-- @require typeof($id)='text' AND length($id) BETWEEN 8 AND 64 AND typeof($build)='text' AND length($build) <= 64 AND $channel IN ('web', 'test', 'store') : That isn't a play.
-- @require typeof($log)='text' AND length($log) <= 12000 : That play is too long to send.
-- @require EXISTS (SELECT 1 FROM plays WHERE id = $id) OR (SELECT count(*) FROM plays WHERE at > datetime('now', '-1 day')) < 500 : That's enough for today.
-- @require EXISTS (SELECT 1 FROM plays WHERE id = $id) OR (SELECT count(*) FROM plays WHERE at > datetime('now', '-60 days')) < 4000 : There are enough plays.
-- A seed someone typed may hold their name, so only a random one, craft or custom is taken.
-- @require CASE WHEN typeof($log)='text' AND json_valid($log) THEN coalesce(json_extract($log,'$.world.seed'),'custom') IN ('craft','custom') OR (length(json_extract($log,'$.world.seed'))=8 AND json_extract($log,'$.world.seed') NOT GLOB '*[^0-9a-f]*') ELSE 0 END : That isn't a play.
DELETE FROM plays WHERE at < datetime('now', '-60 days');
INSERT INTO plays (id, build, channel, log) VALUES ($id, $build, $channel, $log)
  ON CONFLICT (id) DO UPDATE SET log = excluded.log, updated = CURRENT_TIMESTAMP
  WHERE plays.at > datetime('now', '-1 day');
