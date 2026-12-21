INSERT OR IGNORE INTO profiles(owner,slot,name)
SELECT $_user,1,'Explorer ' || hex(randomblob(2)) WHERE $_user IS NOT NULL;
-- Only a Revision sign-in registers a full device. The registry never grants full access.
DELETE FROM craft_devices WHERE visitor=$_visitor AND
  (expires<=unixepoch() OR (guest=0 AND $_user IS NULL) OR ($_user IS NOT NULL AND (owner<>$_user OR guest=1)));
INSERT OR IGNORE INTO craft_devices(visitor,owner,label,guest,seen)
SELECT $_visitor,$_user,'Personal device',0,unixepoch() WHERE $_user IS NOT NULL;
UPDATE craft_devices SET seen=unixepoch() WHERE visitor=$_visitor;
SELECT owner,slot,name,coat,trim,hat,pack,outfit,skin,hair,dye,$_user IS NULL AS linked FROM profiles
WHERE owner=coalesce($_user,(SELECT owner FROM craft_devices WHERE visitor=$_visitor AND guest=1 AND expires>unixepoch()))
ORDER BY slot;
