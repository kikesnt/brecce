-- Fornitori, sanzioni e date già citati nelle schede di 0005.
INSERT OR REPLACE INTO origenes (id, nombre, descripcion) VALUES
  ('acerparma', 'ACER Parma', 'Attacco al software di gestione delle domande per gli alloggi ERP.'),
  ('intercom', 'Intercom', 'Accesso non autorizzato all''account Intercom in cui l''azienda teneva informazioni.'),
  ('yotpo', 'Yotpo', 'Violazione avvenuta tramite un fornitore esterno.'),
  ('teamsystem', 'TeamSystem', 'Attacco informatico subìto il 6 dicembre 2026.');
UPDATE brechas SET origen = 'acerparma', incidente = '2026-12-09', deteccion = '2026-12-17', aviso = '2026-12-28' WHERE empresa = 'comunedifidenza' AND fecha = '2026-12-28';
UPDATE brechas SET origen = 'intercom' WHERE empresa = 'linktree' AND fecha = '2026-12-31';
UPDATE brechas SET origen = 'yotpo' WHERE empresa = 'casio' AND fecha = '2026-12-30';
UPDATE brechas SET origen = 'teamsystem' WHERE empresa = 'bancaditalia' AND fecha = '2026-12-30';
INSERT OR REPLACE INTO sanciones (empresa, fecha, autoridad, tipo, importe, url)
SELECT f.empresa, f.fecha, 'Garante', 'multa', v.importe, f.url
FROM fuentes f
JOIN (SELECT 'intesasanpaolo' AS empresa, 31800000 AS importe UNION ALL SELECT 'windtre', 1715600 UNION ALL SELECT 'ambrosetti', 85000) v ON v.empresa = f.empresa
WHERE f.orden = 0;
