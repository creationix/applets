INSERT OR IGNORE INTO profiles(owner,slot,name)
SELECT $_user,1,'Explorer ' || hex(randomblob(2)) WHERE $_user IS NOT NULL;
SELECT owner,slot,name,coat,trim,hat,pack FROM profiles WHERE owner=$_user ORDER BY slot;
