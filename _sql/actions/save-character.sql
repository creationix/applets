-- @require coalesce($_user,(SELECT owner FROM craft_devices WHERE visitor=$_visitor AND guest=1 AND expires>unixepoch()))=$owner AND EXISTS(SELECT 1 FROM profiles WHERE owner=$owner AND slot=$slot) : Choose a player on your account.
-- @require typeof($generation)='integer' AND typeof($sequence)='integer' AND $sequence>0 : Invalid checkpoint.
-- @require CASE WHEN typeof($snapshot)='text' AND length($snapshot)<=32768 AND json_valid($snapshot) THEN json_array_length($snapshot,'$.feet')=3 AND json_type($snapshot,'$.pack.items')='array' AND json_type($snapshot,'$.pack.equipped')='array' ELSE 0 END : Invalid character save.
UPDATE character_saves SET snapshot=$snapshot,sequence=$sequence
WHERE owner=$owner AND slot=$slot AND world=$world AND generation=$generation AND sequence<$sequence;
SELECT generation,sequence FROM character_saves WHERE owner=$owner AND slot=$slot AND world=$world;
