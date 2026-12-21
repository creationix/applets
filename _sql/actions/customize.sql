-- @require coalesce($_user,(SELECT owner FROM craft_devices WHERE visitor=$_visitor AND guest=1 AND expires>unixepoch()))=$owner : Sign in or link this device to the player’s account.
-- @require typeof($name)='text' AND length(trim($name)) BETWEEN 1 AND 18 AND instr($name,char(0))=0 : Pick a name of 1 to 18 characters.
-- @require typeof($coat)='integer' AND $coat BETWEEN 0 AND 23 AND typeof($trim)='integer' AND $trim BETWEEN 0 AND 23 : Choose a color.
-- @require typeof($hat)='integer' AND $hat BETWEEN 0 AND 8 AND typeof($pack)='integer' AND $pack BETWEEN 0 AND 5 : Choose a style.
-- @require typeof($outfit)='integer' AND $outfit BETWEEN 0 AND 7 : Choose a valid outfit.
-- @require typeof($skin)='integer' AND $skin BETWEEN 0 AND 6 : Choose a valid skin.
-- @require typeof($hair)='integer' AND $hair BETWEEN 0 AND 8 : Choose a valid hair.
-- @require typeof($dye)='integer' AND $dye BETWEEN 0 AND 23 : Choose a valid dye.
-- @require (($slot=0 AND $_user IS NOT NULL) OR EXISTS(SELECT 1 FROM profiles WHERE owner=$owner AND slot=$slot)) : Choose a player on this account.
-- @require $slot<>0 OR (SELECT count(*) FROM profiles WHERE owner=$owner)<32 : This account already has 32 players.
-- @require NOT EXISTS (SELECT 1 FROM profiles WHERE owner=$owner AND slot<>$slot AND name=trim($name) COLLATE NOCASE) : Choose a different name for each player.
INSERT INTO profiles(owner,slot,name,coat,trim,hat,pack,outfit,skin,hair,dye)
VALUES($owner,CASE WHEN $slot=0 THEN (SELECT coalesce(max(slot),0)+1 FROM profiles WHERE owner=$owner) ELSE $slot END,
       trim($name),$coat,$trim,$hat,$pack,$outfit,$skin,$hair,$dye)
ON CONFLICT(owner,slot) DO UPDATE SET name=excluded.name,coat=excluded.coat,trim=excluded.trim,hat=excluded.hat,pack=excluded.pack,outfit=excluded.outfit,skin=excluded.skin,hair=excluded.hair,dye=excluded.dye;
SELECT slot,name,coat,trim,hat,pack,outfit,skin,hair,dye FROM profiles
WHERE owner=$owner AND ($slot=0 OR slot=$slot) ORDER BY slot DESC LIMIT 1;
