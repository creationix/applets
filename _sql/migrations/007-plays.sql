-- One row for each session a player shared: a short summary of how it
-- went, with no name, account or visitor. See libs/play-log.js.
CREATE TABLE plays (
  id TEXT PRIMARY KEY,
  at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  build TEXT NOT NULL,
  channel TEXT NOT NULL,
  log TEXT NOT NULL
);
CREATE INDEX plays_at ON plays (at);
CREATE INDEX plays_updated ON plays (updated);
