-- @signed-in
-- @require typeof($name)='text' AND length(trim($name)) BETWEEN 1 AND 18 AND instr($name,char(0))=0 : Pick a name of 1 to 18 characters.
-- @require typeof($coat)='integer' AND $coat BETWEEN 0 AND 7 AND typeof($trim)='integer' AND $trim BETWEEN 0 AND 7 : Choose a color.
-- @require typeof($hat)='integer' AND $hat BETWEEN 0 AND 2 AND typeof($pack)='integer' AND $pack BETWEEN 0 AND 2 : Choose a style.
UPDATE players SET name=trim($name), coat=$coat, trim=$trim, hat=$hat, pack=$pack WHERE owner=$_user;
SELECT name,coat,trim,hat,pack FROM players WHERE owner=$_user;
