-- @signed-in
-- @require typeof($label)='text' AND length(trim($label)) BETWEEN 1 AND 32 AND instr($label,char(0))=0 : Pick a device name of 1 to 32 characters.
UPDATE craft_devices SET label=trim($label) WHERE owner=$_user AND device=$device;
