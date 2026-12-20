-- @signed-in
DELETE FROM login_codes WHERE owner=$_user;
DELETE FROM games WHERE device IN (SELECT device FROM craft_devices WHERE owner=$_user AND guest=1);
DELETE FROM craft_devices WHERE owner=$_user AND guest=1;
