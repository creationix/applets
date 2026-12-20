CREATE TABLE login_codes (
  owner TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  expires INTEGER NOT NULL
);
CREATE TABLE craft_devices (
  visitor TEXT PRIMARY KEY,
  device TEXT UNIQUE NOT NULL DEFAULT (hex(randomblob(12))),
  owner TEXT NOT NULL,
  label TEXT NOT NULL,
  guest INTEGER NOT NULL,
  seen INTEGER NOT NULL,
  expires INTEGER
);
CREATE INDEX device_owner ON craft_devices(owner);
ALTER TABLE games ADD COLUMN device TEXT;
