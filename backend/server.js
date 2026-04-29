'use strict';

const path       = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express    = require('express');
const helmet     = require('helmet');
const cors       = require('cors');
const rateLimit  = require('express-rate-limit');

const contactRoute = require('./routes/contact');
const counterRoute = require('./routes/counter');
const newsRoute    = require('./routes/news');

const app  = express();
const PORT = parseInt(process.env.PORT || '3000', 10);

/* ─── Security headers ─────────────────────────────── */
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc:  ["'self'"],
            scriptSrc:   ["'self'", "'unsafe-inline'", 'cdnjs.cloudflare.com', 'fonts.googleapis.com'],
            styleSrc:    ["'self'", "'unsafe-inline'", 'fonts.googleapis.com', 'cdnjs.cloudflare.com', 'fonts.gstatic.com'],
            fontSrc:     ["'self'", 'fonts.gstatic.com', 'cdnjs.cloudflare.com'],
            imgSrc:      ["'self'", 'data:', 'https:'],
            connectSrc:  ["'self'"],
            frameSrc:    ["'none'"],
            objectSrc:   ["'none'"],
            upgradeInsecureRequests: [],
        },
    },
    crossOriginEmbedderPolicy: false,
}));

/* ─── CORS ─────────────────────────────────────────── */
const allowedOrigins = [
    process.env.ALLOWED_ORIGIN,
    'http://localhost:3000',
    'http://127.0.0.1:3000',
].filter(Boolean);

app.use(cors({
    origin: (origin, cb) => {
        if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
        cb(new Error('Not allowed by CORS'));
    },
    methods:     ['GET', 'POST'],
    credentials: false,
}));

/* ─── General rate limit ────────────────────────────── */
app.use('/api', rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
    max:      parseInt(process.env.RATE_LIMIT_MAX       || '100',    10),
    standardHeaders: true,
    legacyHeaders:   false,
    message: { error: 'Demasiadas solicitudes. Intenta más tarde.' },
}));

/* ─── Body parser ───────────────────────────────────── */
app.use(express.json({ limit: '16kb' }));
app.use(express.urlencoded({ extended: false, limit: '16kb' }));

/* ─── API routes ────────────────────────────────────── */
app.use('/api/contact', contactRoute);
app.use('/api/counter', counterRoute);
app.use('/api/news',    newsRoute);

/* ─── Health check ──────────────────────────────────── */
app.get('/api/health', (_req, res) => res.json({ status: 'ok', ts: Date.now() }));

/* ─── Serve static frontend ─────────────────────────── */
const FRONTEND = path.join(__dirname, '..', 'frontend');
app.use(express.static(FRONTEND, { maxAge: '1d', etag: true }));

app.get('*', (_req, res) => {
    res.sendFile(path.join(FRONTEND, 'index.html'));
});

/* ─── Error handler ─────────────────────────────────── */
app.use((err, _req, res, _next) => {
    const status = err.status || 500;
    const msg    = process.env.NODE_ENV === 'production' ? 'Error interno del servidor' : err.message;
    res.status(status).json({ error: msg });
});

/* ─── Start ─────────────────────────────────────────── */
app.listen(PORT, '127.0.0.1', () => {
    console.log(`[server] Listening on port ${PORT} (${process.env.NODE_ENV || 'development'})`);
});

module.exports = app;
