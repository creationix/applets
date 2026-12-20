UPDATE craft_devices SET seen=unixepoch()
WHERE visitor=$_visitor AND (owner=$_user OR (guest=1 AND expires>unixepoch()));
SELECT device,label,guest,seen,expires,visitor=$_visitor AS current FROM craft_devices
WHERE owner=coalesce($_user,(SELECT owner FROM craft_devices WHERE visitor=$_visitor AND guest=1 AND expires>unixepoch()))
  AND (guest=0 OR expires>unixepoch())
ORDER BY current DESC,guest,seen DESC;
