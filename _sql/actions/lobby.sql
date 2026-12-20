-- @signed-in
SELECT p.owner AS id,p.name,p.coat,p.trim,p.hat,p.pack,
       g.kind,g.xr,g.code,g.seen
FROM players p LEFT JOIN games g ON g.owner=p.owner AND g.seen>unixepoch()-60
WHERE p.owner=$_user OR p.owner IN (
  SELECT b FROM friends WHERE a=$_user UNION SELECT a FROM friends WHERE b=$_user
)
ORDER BY p.owner=$_user DESC, g.seen DESC, p.name;
