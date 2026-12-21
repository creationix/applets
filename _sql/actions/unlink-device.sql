-- @signed-in
DELETE FROM games WHERE device IN (SELECT device FROM craft_devices WHERE visitor=$_visitor AND owner=$_user AND guest=0);
DELETE FROM craft_devices WHERE visitor=$_visitor AND owner=$_user AND guest=0;
