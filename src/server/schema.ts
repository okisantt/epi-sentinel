/**
 * Esquema do banco. Cada item da lista é uma migração: a posição é a versão gravada
 * em PRAGMA user_version. Para mudar o banco, acrescente um item, nunca edite um antigo.
 */
export const MIGRATIONS: readonly string[] = [
  `
  CREATE TABLE users (
    id            INTEGER PRIMARY KEY,
    name          TEXT NOT NULL,
    email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL CHECK (role IN ('admin', 'tecnico', 'auditor')),
    active        INTEGER NOT NULL DEFAULT 1,
    created_at    TEXT NOT NULL
  );

  CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );

  CREATE TABLE login_attempts (
    id  INTEGER PRIMARY KEY,
    key TEXT NOT NULL,
    at  TEXT NOT NULL
  );
  CREATE INDEX login_attempts_key ON login_attempts (key, at);

  CREATE TABLE employees (
    id           INTEGER PRIMARY KEY,
    registration TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name         TEXT NOT NULL,
    job_title    TEXT NOT NULL,
    department   TEXT NOT NULL,
    cost_center  TEXT NOT NULL,
    active       INTEGER NOT NULL DEFAULT 1,
    created_at   TEXT NOT NULL,
    updated_at   TEXT NOT NULL
  );

  CREATE TABLE epis (
    id              INTEGER PRIMARY KEY,
    name            TEXT NOT NULL,
    category        TEXT NOT NULL,
    ca_number       TEXT NOT NULL,
    ca_expires_on   TEXT NOT NULL,
    unit_cost_cents INTEGER NOT NULL CHECK (unit_cost_cents >= 0),
    stock           INTEGER NOT NULL CHECK (stock >= 0),
    min_stock       INTEGER NOT NULL CHECK (min_stock >= 0),
    lifespan_days   INTEGER NOT NULL CHECK (lifespan_days > 0),
    active          INTEGER NOT NULL DEFAULT 1,
    created_at      TEXT NOT NULL,
    updated_at      TEXT NOT NULL
  );

  CREATE TABLE deliveries (
    id                INTEGER PRIMARY KEY,
    epi_id            INTEGER NOT NULL REFERENCES epis(id),
    employee_id       INTEGER NOT NULL REFERENCES employees(id),
    quantity          INTEGER NOT NULL CHECK (quantity > 0),
    returned_quantity INTEGER NOT NULL DEFAULT 0 CHECK (returned_quantity BETWEEN 0 AND quantity),
    unit_cost_cents   INTEGER NOT NULL,
    ca_number         TEXT NOT NULL,
    delivered_on      TEXT NOT NULL,
    replace_by        TEXT NOT NULL,
    notes             TEXT NOT NULL DEFAULT '',
    created_by        INTEGER NOT NULL REFERENCES users(id),
    created_at        TEXT NOT NULL
  );
  CREATE INDEX deliveries_employee ON deliveries (employee_id);
  CREATE INDEX deliveries_epi ON deliveries (epi_id);

  CREATE TABLE delivery_returns (
    id          INTEGER PRIMARY KEY,
    delivery_id INTEGER NOT NULL REFERENCES deliveries(id),
    quantity    INTEGER NOT NULL CHECK (quantity > 0),
    condition   TEXT NOT NULL CHECK (condition IN ('bom', 'danificado', 'extraviado')),
    notes       TEXT NOT NULL DEFAULT '',
    returned_on TEXT NOT NULL,
    created_by  INTEGER NOT NULL REFERENCES users(id)
  );

  CREATE TABLE inspections (
    id           INTEGER PRIMARY KEY,
    title        TEXT NOT NULL,
    location     TEXT NOT NULL,
    inspected_on TEXT NOT NULL,
    notes        TEXT NOT NULL DEFAULT '',
    inspector_id INTEGER NOT NULL REFERENCES users(id),
    created_at   TEXT NOT NULL
  );

  CREATE TABLE inspection_items (
    id            INTEGER PRIMARY KEY,
    inspection_id INTEGER NOT NULL REFERENCES inspections(id),
    description   TEXT NOT NULL,
    conform       INTEGER NOT NULL,
    correction    TEXT NOT NULL DEFAULT '',
    resolved_on   TEXT,
    resolved_by   INTEGER REFERENCES users(id)
  );

  CREATE TABLE audit_log (
    id        INTEGER PRIMARY KEY,
    at        TEXT NOT NULL,
    user_id   INTEGER,
    user_name TEXT NOT NULL,
    action    TEXT NOT NULL,
    entity    TEXT NOT NULL,
    entity_id INTEGER,
    details   TEXT NOT NULL,
    prev_hash TEXT NOT NULL,
    hash      TEXT NOT NULL UNIQUE
  );

  -- A trilha só aceita novos registros. Alterar ou apagar é recusado pelo próprio banco.
  CREATE TRIGGER audit_log_no_update BEFORE UPDATE ON audit_log
  BEGIN SELECT RAISE(ABORT, 'a trilha de auditoria não pode ser alterada'); END;

  CREATE TRIGGER audit_log_no_delete BEFORE DELETE ON audit_log
  BEGIN SELECT RAISE(ABORT, 'a trilha de auditoria não pode ser apagada'); END;
  `,
];
