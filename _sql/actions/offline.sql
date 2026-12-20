DELETE FROM games WHERE instance=$instance AND owner=coalesce($_user,
  (SELECT owner FROM craft_devices WHERE visitor=$_visitor AND guest=1 AND expires>unixepoch()));
