CREATE TABLE guide_players (
  ordinal INTEGER PRIMARY KEY, name TEXT NOT NULL,
  coat INTEGER NOT NULL, trim INTEGER NOT NULL, hat INTEGER NOT NULL, pack INTEGER NOT NULL
);
INSERT INTO guide_players VALUES (1,'Pip',0,3,2,0),(2,'Sol',2,3,1,1),(3,'Kit',1,7,0,0);

-- The marker belongs to the account, not a name that a child can change.
CREATE TABLE guide_rosters (owner TEXT PRIMARY KEY, migrated INTEGER NOT NULL DEFAULT 0);
INSERT INTO guide_rosters(owner) SELECT DISTINCT owner FROM profiles;
INSERT INTO profiles(owner,slot,name,coat,trim,hat,pack)
SELECT old.owner,old.last_slot+g.ordinal,
  CASE WHEN NOT EXISTS (SELECT 1 FROM profiles p WHERE p.owner=old.owner AND p.name=g.name COLLATE NOCASE)
    THEN g.name
    WHEN NOT EXISTS (SELECT 1 FROM profiles p WHERE p.owner=old.owner AND p.name=g.name||' (Guide)' COLLATE NOCASE)
    THEN g.name||' (Guide)'
    ELSE g.name||' '||hex(randomblob(4)) END,
  g.coat,g.trim,g.hat,g.pack
FROM (SELECT owner,max(slot) AS last_slot FROM profiles GROUP BY owner) old CROSS JOIN guide_players g;
UPDATE guide_rosters SET migrated=1;
