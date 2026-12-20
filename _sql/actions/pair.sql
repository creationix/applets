-- @signed-in
-- @require EXISTS (SELECT 1 FROM invitations WHERE code=$code AND owner<>$_user AND expires>unixepoch()) : Check the friend code. It may have expired or already been used.
INSERT OR IGNORE INTO friends(a,b)
SELECT min($_user,owner),max($_user,owner) FROM invitations
WHERE code=$code AND owner<>$_user AND expires>unixepoch();
DELETE FROM invitations WHERE code=$code;
