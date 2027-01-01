-- Sin fecha de alta escrita, cada compilación ponía la suya y todas las fichas salían como «Nuova».
UPDATE brechas SET anadida = revision || 'T00:00:00Z';
