-- @require coalesce($_user,(SELECT owner FROM craft_devices WHERE visitor=$_visitor AND guest=1 AND expires>unixepoch()))=$owner : Sign in or link this device to the player’s account.
-- @require EXISTS(SELECT 1 FROM profiles WHERE owner=$owner AND slot=$slot) : Choose a player on this account.
-- @require typeof($name)='text' AND length(trim($name)) BETWEEN 1 AND 18 AND instr($name,char(0))=0 : Pick a name of 1 to 18 characters.
-- @require NOT EXISTS (SELECT 1 FROM profiles WHERE owner=$owner AND slot<>$slot AND name=trim($name) COLLATE NOCASE) : Choose a different name for each player.
UPDATE profiles SET name=trim($name) WHERE owner=$owner AND slot=$slot;
SELECT slot,name,coat,trim,hat,pack,outfit,skin,hair,dye FROM profiles WHERE owner=$owner AND slot=$slot;
