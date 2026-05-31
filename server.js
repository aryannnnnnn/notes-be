"use strict";

// Tiny notes API — the backend half of the Ansible practice project.
// Talks to PostgreSQL (see db.js for connection config).
//
// Endpoints:
//   GET    /api/health       -> liveness + db connectivity probe
//   GET    /api/notes        -> list all notes
//   POST   /api/notes        -> create a note  { "text": "..." }
//   DELETE /api/notes/:id    -> delete a note
//
// Config via environment variables:
//   PORT        port to listen on   (default 8000)
//   HOST        bind address        (default 0.0.0.0)
//   plus the PG* / DATABASE_URL vars consumed by db.js

// Load backend/.env for local development convenience. Must run before ./db is
// required, since the pool reads process.env at module load.
// In production we install with `npm ci --omit=dev`, so dotenv is absent and
// this require is skipped — env comes from systemd's EnvironmentFile instead.
try {
  require("dotenv").config();
} catch {
  /* dotenv not installed (production) — env is provided by the service manager */
}

const express = require("express");
const cors = require("cors");
const { pool, init } = require("./db");

const PORT = parseInt(process.env.PORT || "8000", 10);
const HOST = process.env.HOST || "0.0.0.0";

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", db: "up" });
  } catch (err) {
    res.status(503).json({ status: "degraded", db: "down", error: err.message });
  }
});

app.get("/api/notes", async (_req, res, next) => {
  try {
    const { rows } = await pool.query("SELECT id, text FROM notes ORDER BY id DESC");
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

app.post("/api/notes", async (req, res, next) => {
  const text = (req.body && typeof req.body.text === "string" ? req.body.text : "").trim();
  if (!text) return res.status(400).json({ error: "text is required" });
  try {
    const { rows } = await pool.query(
      "INSERT INTO notes (text) VALUES ($1) RETURNING id, text",
      [text]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

app.delete("/api/notes/:id", async (req, res, next) => {
  const id = parseInt(req.params.id, 10);
  try {
    await pool.query("DELETE FROM notes WHERE id = $1", [id]);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "internal server error" });
});

init()
  .then(() => {
    app.listen(PORT, HOST, () => {
      console.log(`notes-backend listening on http://${HOST}:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("failed to initialize database:", err.message);
    process.exit(1);
  });
