-- =====================================================================
-- COBIELLE · Categorías y precios (tabla de precios del negocio)
-- =====================================================================
SET NAMES utf8mb4;

INSERT INTO categorias (nombre, slug, nombre_uno, prefijo, precio_base, orden) VALUES
  ('Brazaletes',           'brazaletes',  'Brazalete',           'A',  999.00,  1),
  ('Charms separadores',   'separadores', 'Charm separador',     'B',  399.00,  2),
  ('Charms colgantes',     'colgantes',   'Charm colgante',      'C',  399.00,  3),
  ('Mini charms · Beads',  'mini',        'Mini charm',          'Y-', 399.00,  4),
  ('Letras',               'letras',      'Charm letra',         'J',  399.00,  5),
  ('Spacers',              'spacers',     'Spacer',              'F',  399.00,  6),
  ('Eslabones charms',     'eslabones',   'Eslabón charm',       'G',  399.00,  7),
  ('Aretes y arracadas',   'aretes',      'Aretes',              'K',  499.00,  8),
  ('Anillos',              'anillos',     'Anillo',              'R',  599.00,  9),
  ('Collares',             'collares',    'Collar',              'N',  699.00, 10),
  ('Cadenas de seguridad', 'cadenas',     'Cadena de seguridad', 'D',  499.00, 11),
  ('Clips de seguridad',   'clips',       'Clip de seguridad',   'E',  499.00, 12);
