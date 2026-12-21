-- @require coalesce($_user,(SELECT owner FROM craft_devices WHERE visitor=$_visitor AND guest=1 AND expires>unixepoch()))=$owner AND EXISTS(SELECT 1 FROM profiles WHERE owner=$owner AND slot=$slot) : Choose a player on your account.
-- @require typeof($world)='text' AND length($world) BETWEEN 1 AND 128 : Invalid world.
-- A new device takes over this character in this world. Old writes must stop.
INSERT INTO character_saves(owner,slot,world) VALUES($owner,$slot,$world)
ON CONFLICT(owner,slot,world) DO UPDATE SET generation=generation+1,sequence=0;
SELECT generation,snapshot FROM character_saves WHERE owner=$owner AND slot=$slot AND world=$world;
