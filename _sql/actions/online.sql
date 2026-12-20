-- @signed-in
-- @require EXISTS (SELECT 1 FROM profiles WHERE owner=$_user AND slot=$slot) : Choose a player on this account.
-- @require $_user=$owner AND length($instance)=24 AND $instance NOT GLOB '*[^0-9a-f]*' : Sign in again to host.
-- @require length($code) BETWEEN 4 AND 8 AND $code NOT GLOB '*[^BCDFGHJKLMNPQRSTVWXZ23456789]*' : Invalid room.
-- @require $kind IN ('Playground','Star Hunt','Fly','Guest') AND $xr IN (0,1) : Unknown game.
DELETE FROM games WHERE seen<=unixepoch()-60;
INSERT OR REPLACE INTO games(owner,slot,instance,code,kind,xr,seen)
VALUES($_user,$slot,$instance,$code,$kind,$xr,unixepoch());
