-- @signed-in
DELETE FROM login_codes WHERE owner=$_user OR expires<=unixepoch();
INSERT INTO login_codes(owner,code,expires) VALUES($_user,hex(randomblob(6)),unixepoch()+300);
SELECT code FROM login_codes WHERE owner=$_user;
