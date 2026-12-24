-- Pausas de suscripción gestionadas en OpoGen AI.
-- El estado de la pausa vive en el usuario (datos.txt) y el historial en SQLite.
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS pausas_historial (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  plan TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('semestral', 'A', 'B')),
  dias_solicitados INTEGER NOT NULL,
  dias_reales INTEGER NOT NULL DEFAULT 0,
  inicio TEXT NOT NULL,
  fin TEXT NOT NULL,
  desbloqueada INTEGER NOT NULL DEFAULT 0,
  fecha_desbloqueo TEXT,
  created_at TEXT NOT NULL,
  aviso_3d_enviado_en TEXT,
  reactivacion_enviada_en TEXT
);

CREATE INDEX IF NOT EXISTS idx_pausas_usuario ON pausas_historial(user_id);
CREATE INDEX IF NOT EXISTS idx_pausas_fin ON pausas_historial(fin);
CREATE INDEX IF NOT EXISTS idx_pausas_estado ON pausas_historial(desbloqueada, fin);
