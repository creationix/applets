DELETE FROM games WHERE device IN (SELECT device FROM craft_devices WHERE visitor=$_visitor AND (guest=1 OR owner=$_user));
DELETE FROM craft_devices WHERE visitor=$_visitor AND (guest=1 OR owner=$_user);
