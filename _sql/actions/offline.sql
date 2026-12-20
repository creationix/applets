-- @signed-in
DELETE FROM games WHERE owner=$_user AND instance=$instance;
