-- Pulizia: schede del Garante generate per errore (erano articoli di statistica, non violazioni subite).
DELETE FROM brechas WHERE empresa IN ('garanteprivacy', 'autoritagaranteperlaprotezionedeidatiper');
DELETE FROM empresas WHERE id IN ('garanteprivacy', 'autoritagaranteperlaprotezionedeidatiper');
