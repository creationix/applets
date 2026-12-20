-- @require $_user IS NULL AND NOT EXISTS (SELECT 1 FROM craft_devices WHERE visitor=$_visitor AND guest=1 AND expires>unixepoch()) : Sign out of Craft on this device first.
-- @require typeof($label)='text' AND length($label)<=32 AND instr($label,char(0))=0 : Pick a device name up to 32 characters.
-- @require typeof($code)='text' AND EXISTS (SELECT 1 FROM login_codes WHERE code=$code AND expires>unixepoch()) : Check the login code. It may have expired or already been used.
DELETE FROM craft_devices WHERE expires<=unixepoch();
INSERT OR REPLACE INTO craft_devices(visitor,owner,label,guest,seen,expires)
SELECT $_visitor,owner,coalesce(nullif(trim($label),''),'Guest device'),1,unixepoch(),unixepoch()+2592000
FROM login_codes WHERE code=$code AND expires>unixepoch();
DELETE FROM login_codes WHERE code=$code;
