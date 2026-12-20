-- @signed-in
DELETE FROM games WHERE device IN (SELECT device FROM craft_devices WHERE owner=$_user AND device=$device AND guest=1);
DELETE FROM craft_devices WHERE owner=$_user AND device=$device AND guest=1;
