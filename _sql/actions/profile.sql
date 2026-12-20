INSERT OR IGNORE INTO players(owner,name)
SELECT $_user,'Explorer ' || hex(randomblob(2)) WHERE $_user IS NOT NULL;
SELECT owner,name,coat,trim,hat,pack FROM players WHERE owner=$_user;
