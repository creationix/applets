-- @signed-in
DELETE FROM friends WHERE a=min($_user,$friend) AND b=max($_user,$friend);
