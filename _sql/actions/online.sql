-- @require coalesce($_user,(SELECT owner FROM craft_devices WHERE visitor=$_visitor AND guest=1 AND expires>unixepoch()))=$owner AND length($instance)=24 AND $instance NOT GLOB '*[^0-9a-f]*' : Sign in again to host.
-- @require EXISTS (SELECT 1 FROM profiles WHERE owner=$owner AND slot=$slot) : Choose a player on this account.
-- @require length($code) BETWEEN 4 AND 8 AND $code NOT GLOB '*[^BCDFGHJKLMNPQRSTVWXZ23456789]*' : Invalid room.
-- @require $kind IN ('Playground','Star Hunt','Fly','Guest') AND $xr IN (0,1) : Unknown game.
DELETE FROM games WHERE seen<=unixepoch()-60;
UPDATE craft_devices SET seen=unixepoch() WHERE visitor=$_visitor AND owner=$owner;
INSERT OR REPLACE INTO games(owner,slot,instance,code,kind,xr,seen,device)
VALUES($owner,$slot,$instance,$code,$kind,$xr,unixepoch(),(SELECT device FROM craft_devices WHERE visitor=$_visitor AND owner=$owner));
