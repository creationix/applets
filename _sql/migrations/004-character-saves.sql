CREATE TABLE character_saves (
  owner TEXT NOT NULL,
  slot INTEGER NOT NULL,
  world TEXT NOT NULL,
  generation INTEGER NOT NULL DEFAULT 1,
  sequence INTEGER NOT NULL DEFAULT 0,
  snapshot TEXT,
  PRIMARY KEY(owner,slot,world)
);
