-- El mismo ataque contado por varios medios. De Cucinelli se conserva el texto confirmado por la empresa.
UPDATE brechas SET (titulo, hechos, datos, respuesta, revisar) =
  (SELECT titulo, hechos, datos, respuesta, revisar FROM brechas WHERE empresa = 'brunellocucinellispa')
  WHERE empresa = 'brunellocucinelli' AND fecha = '2026-12-31';
INSERT INTO fuentes (empresa, fecha, orden, titulo, url)
  SELECT 'brunellocucinelli', '2026-12-31', 1, titulo, url FROM fuentes WHERE empresa = 'brunellocucinellispa';
DELETE FROM fuentes WHERE (empresa = 'nexi' AND fecha IN ('2026-12-27', '2026-12-28')) OR empresa = 'brunellocucinellispa';
DELETE FROM brechas WHERE (empresa = 'nexi' AND fecha IN ('2026-12-27', '2026-12-28')) OR empresa = 'brunellocucinellispa';
DELETE FROM empresas WHERE id = 'brunellocucinellispa';
