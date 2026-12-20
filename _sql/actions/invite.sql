-- @signed-in
DELETE FROM invitations WHERE owner=$_user OR expires<=unixepoch();
INSERT INTO invitations(owner,code,expires) VALUES($_user,hex(randomblob(5)),unixepoch()+600);
SELECT code FROM invitations WHERE owner=$_user;
