-- Linktree es australiana y la fuente no habla de afectados en Italia.
DELETE FROM fuentes WHERE empresa = 'linktree';
DELETE FROM brechas WHERE empresa = 'linktree';
DELETE FROM empresas WHERE id = 'linktree';
