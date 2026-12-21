WITH me AS (
  SELECT coalesce($_user,(SELECT owner FROM craft_devices WHERE visitor=$_visitor AND guest=1 AND expires>unixepoch())) AS id
)
SELECT p.owner AS id,p.slot,p.name,p.coat,p.trim,p.hat,p.pack,p.outfit,p.skin,p.hair,p.dye,g.kind,g.xr,g.code,CASE WHEN p.owner=me.id THEN d.label END AS label
FROM me JOIN profiles p ON (p.owner=me.id OR p.owner IN (
  SELECT b FROM friends WHERE a=me.id UNION SELECT a FROM friends WHERE b=me.id
)) LEFT JOIN games g ON g.owner=p.owner AND g.slot=p.slot AND g.seen>unixepoch()-60
LEFT JOIN craft_devices d ON d.device=g.device AND d.owner=g.owner
WHERE p.owner=me.id OR p.slot=1 OR g.code IS NOT NULL
ORDER BY p.owner=me.id DESC,p.owner,p.slot,g.instance;
