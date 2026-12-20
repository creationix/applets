-- @signed-in
-- @require typeof($name)='text' AND length(trim($name)) BETWEEN 1 AND 18 AND instr($name,char(0))=0 : Pick a name of 1 to 18 characters.
-- @require typeof($coat)='integer' AND $coat BETWEEN 0 AND 7 AND typeof($trim)='integer' AND $trim BETWEEN 0 AND 7 : Choose a color.
-- @require typeof($hat)='integer' AND $hat BETWEEN 0 AND 2 AND typeof($pack)='integer' AND $pack BETWEEN 0 AND 2 : Choose a style.
-- @require $_user=$owner AND ($slot=0 OR EXISTS(SELECT 1 FROM profiles WHERE owner=$_user AND slot=$slot)) : Choose a player on this account.
-- @require $slot<>0 OR (SELECT count(*) FROM profiles WHERE owner=$_user)<32 : This account already has 32 players.
-- @require NOT EXISTS (SELECT 1 FROM profiles WHERE owner=$_user AND slot<>$slot AND name=trim($name) COLLATE NOCASE) : Choose a different name for each player.
INSERT INTO profiles(owner,slot,name,coat,trim,hat,pack)
VALUES($_user,CASE WHEN $slot=0 THEN (SELECT coalesce(max(slot),0)+1 FROM profiles WHERE owner=$_user) ELSE $slot END,
       trim($name),$coat,$trim,$hat,$pack)
ON CONFLICT(owner,slot) DO UPDATE SET name=excluded.name,coat=excluded.coat,trim=excluded.trim,hat=excluded.hat,pack=excluded.pack;
SELECT slot,name,coat,trim,hat,pack FROM profiles
WHERE owner=$_user AND ($slot=0 OR slot=$slot) ORDER BY slot DESC LIMIT 1;
