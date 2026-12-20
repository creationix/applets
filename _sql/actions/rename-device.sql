-- @require EXISTS (SELECT 1 FROM craft_devices WHERE device=$device AND (owner=$_user OR ($_user IS NULL AND visitor=$_visitor AND guest=1 AND expires>unixepoch()))) : You can only rename your own device or one you manage.
-- @require typeof($label)='text' AND length(trim($label)) BETWEEN 1 AND 32 AND instr($label,char(0))=0 : Pick a device name of 1 to 32 characters.
UPDATE craft_devices SET label=trim($label) WHERE device=$device
  AND (owner=$_user OR ($_user IS NULL AND visitor=$_visitor AND guest=1 AND expires>unixepoch()));
