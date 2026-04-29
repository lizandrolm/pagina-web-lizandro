'use strict';

const express = require('express');
const path    = require('path');
const Database = require('better-sqlite3');

const router = express.Router();
const DB_PATH = path.join(__dirname, '..', 'db', 'visits.db');

let db;
function getDb() {
    if (!db) {
        db = new Database(DB_PATH);
        db.pragma('journal_mode = WAL');
        db.exec(`
            CREATE TABLE IF NOT EXISTS visits (
                id      INTEGER PRIMARY KEY AUTOINCREMENT,
                date    TEXT NOT NULL,
                ip_hash TEXT NOT NULL,
                UNIQUE(date, ip_hash)
            );
        `);
    }
    return db;
}

/* ─── Simple hash – no PII stored ──────── */
const crypto = require('crypto');
function hashIp(ip) {
    return crypto.createHash('sha256').update(ip + 'salt-lizandro-site').digest('hex').slice(0, 16);
}

function today() {
    return new Date().toISOString().slice(0, 10);
}

/* ─── GET /api/counter – register + return counts ─── */
router.get('/', (req, res) => {
    try {
        const database = getDb();
        const date     = today();
        const ipHash   = hashIp(req.ip || '0.0.0.0');

        database.prepare('INSERT OR IGNORE INTO visits (date, ip_hash) VALUES (?, ?)').run(date, ipHash);

        const total = database.prepare('SELECT COUNT(DISTINCT ip_hash) AS n FROM visits').get().n;
        const todayCount = database.prepare('SELECT COUNT(*) AS n FROM visits WHERE date = ?').get(date).n;

        res.json({ total, today: todayCount });
    } catch (err) {
        console.error('[counter] DB error:', err.message);
        res.status(500).json({ error: 'Counter unavailable' });
    }
});

module.exports = router;
