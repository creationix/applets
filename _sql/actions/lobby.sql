-- @signed-in
SELECT p.owner AS id,p.slot,p.name,p.coat,p.trim,p.hat,p.pack,g.kind,g.xr,g.code
FROM profiles p LEFT JOIN games g ON g.owner=p.owner AND g.slot=p.slot AND g.seen>unixepoch()-60
WHERE (p.owner=$_user OR p.owner IN (
  SELECT b FROM friends WHERE a=$_user UNION SELECT a FROM friends WHERE b=$_user
)) AND (p.owner=$_user OR p.slot=1 OR g.code IS NOT NULL)
ORDER BY p.owner=$_user DESC,p.owner,p.slot,g.instance;
