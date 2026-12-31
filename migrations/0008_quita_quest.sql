-- Quest Diagnostics es de EE. UU. y la noticia no habla de afectados en Italia.
DELETE FROM fuentes WHERE empresa = 'questdiagnostics';
DELETE FROM brechas WHERE empresa = 'questdiagnostics';
DELETE FROM empresas WHERE id = 'questdiagnostics';
