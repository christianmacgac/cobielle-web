-- =====================================================================
-- COBIELLE · Estructura de la base de datos (MySQL / MariaDB)
-- Cómo usarlo: en phpMyAdmin → pestaña "Importar" → elegir este archivo.
-- Después importar datos_iniciales.sql y correr importar_catalogo.php.
-- =====================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS pedido_detalle;
DROP TABLE IF EXISTS pedidos;
DROP TABLE IF EXISTS productos;
DROP TABLE IF EXISTS categorias;
DROP TABLE IF EXISTS mensajes_contacto;
DROP TABLE IF EXISTS usuarios_admin;

SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------
-- categorias: los tipos de pieza (brazaletes, charms colgantes, anillos…)
-- precio_base = precio de la categoría cuando la pieza no trae uno propio
-- ---------------------------------------------------------------------
CREATE TABLE categorias (
  id           INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  nombre       VARCHAR(60)   NOT NULL,
  slug         VARCHAR(40)   NOT NULL,              -- nombre corto para la web: 'anillos'
  nombre_uno   VARCHAR(40)   NOT NULL,              -- en singular: 'Anillo'
  prefijo      VARCHAR(4)    NOT NULL,              -- letra del código: 'R'
  precio_base  DECIMAL(10,2) NOT NULL,
  orden        TINYINT UNSIGNED NOT NULL DEFAULT 0, -- orden en el menú
  PRIMARY KEY (id),
  UNIQUE KEY uq_categorias_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- productos: cada pieza del catálogo (una fila por código)
-- ---------------------------------------------------------------------
CREATE TABLE productos (
  id            INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  codigo        VARCHAR(20)   NOT NULL,                 -- 'C25', 'Y-05'
  nombre        VARCHAR(120)  NOT NULL,
  categoria_id  INT UNSIGNED  NOT NULL,                 -- llave foránea → categorias
  precio        DECIMAL(10,2) NOT NULL,
  imagen        VARCHAR(160)  NULL,                     -- 'assets/productos/C25.webp' (NULL = sin foto)
  medidas       VARCHAR(60)   NULL,                     -- '16-17-18-19-20-21cm'
  tono          ENUM('plata','oro','rosa') NULL,        -- tono aproximado (para sugerencias)
  disponible    TINYINT(1)    NOT NULL DEFAULT 1,       -- 0 = oculto en la tienda
  entrega       ENUM('inmediata','catalogo') NOT NULL DEFAULT 'catalogo',
  orden         INT UNSIGNED  NOT NULL DEFAULT 0,       -- orden en que aparece en el catálogo
  fecha_alta    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_productos_codigo (codigo),
  KEY idx_productos_categoria (categoria_id, disponible, orden),
  KEY idx_productos_precio (precio),
  CONSTRAINT fk_productos_categoria FOREIGN KEY (categoria_id)
    REFERENCES categorias (id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- pedidos: se crea uno cada vez que la clienta toca "Enviar pedido por WhatsApp"
-- ---------------------------------------------------------------------
CREATE TABLE pedidos (
  id          INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  folio       VARCHAR(20)   NULL,                       -- 'COB-00001' (se asigna al guardar)
  nombre      VARCHAR(80)   NOT NULL,
  telefono    VARCHAR(20)   NOT NULL,
  num_piezas  INT UNSIGNED  NOT NULL,
  total       DECIMAL(10,2) NOT NULL,
  estado      ENUM('nuevo','confirmado','entregado') NOT NULL DEFAULT 'nuevo',
  fecha       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_pedidos_folio (folio),
  KEY idx_pedidos_estado (estado, fecha)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- pedido_detalle: las piezas de cada pedido (relación muchos a muchos
-- entre pedidos y productos, con la cantidad y el precio de ese momento)
-- ---------------------------------------------------------------------
CREATE TABLE pedido_detalle (
  id               INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  pedido_id        INT UNSIGNED  NOT NULL,              -- llave foránea → pedidos
  producto_id      INT UNSIGNED  NULL,                  -- llave foránea → productos
  codigo           VARCHAR(20)   NOT NULL,              -- copia, por si luego se borra la pieza
  nombre           VARCHAR(120)  NOT NULL,
  precio_unitario  DECIMAL(10,2) NOT NULL,
  cantidad         SMALLINT UNSIGNED NOT NULL,
  subtotal         DECIMAL(10,2) NOT NULL,
  PRIMARY KEY (id),
  KEY idx_detalle_pedido (pedido_id),
  CONSTRAINT fk_detalle_pedido FOREIGN KEY (pedido_id)
    REFERENCES pedidos (id) ON DELETE CASCADE,
  CONSTRAINT fk_detalle_producto FOREIGN KEY (producto_id)
    REFERENCES productos (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- mensajes_contacto: lo que llega por el formulario "Contacto y pedidos especiales"
-- ---------------------------------------------------------------------
CREATE TABLE mensajes_contacto (
  id                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nombre              VARCHAR(80)  NOT NULL,
  whatsapp            VARCHAR(20)  NOT NULL,
  correo              VARCHAR(120) NULL,
  tipo                ENUM('duda','cotizacion','mayoreo','otro') NOT NULL DEFAULT 'duda',
  mensaje             TEXT         NOT NULL,
  acepto_privacidad   TINYINT(1)   NOT NULL DEFAULT 0,
  leido               TINYINT(1)   NOT NULL DEFAULT 0,
  ip                  VARCHAR(45)  NULL,                -- para el límite de envíos (anti-spam)
  fecha               DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_mensajes_fecha (fecha),
  KEY idx_mensajes_ip (ip, fecha)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- usuarios_admin: quién puede entrar al panel. La contraseña se guarda
-- CIFRADA con password_hash() de PHP (nunca en texto).
-- ---------------------------------------------------------------------
CREATE TABLE usuarios_admin (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  usuario         VARCHAR(40)  NOT NULL,
  nombre          VARCHAR(80)  NOT NULL,
  password_hash   VARCHAR(255) NOT NULL,
  ultimo_acceso   DATETIME     NULL,
  fecha_alta      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_admin_usuario (usuario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
