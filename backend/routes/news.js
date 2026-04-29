'use strict';

const express = require('express');
const router  = express.Router();

/* ─── In-memory cache ───────────────────── */
let cache = { data: null, ts: 0 };
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

const PAGE_SIZE = 6;

/* ─── GET /api/news?offset=0 ─────────────── */
router.get('/', async (req, res) => {
    const offset = Math.max(0, parseInt(req.query.offset, 10) || 0);

    try {
        if (!cache.data || Date.now() - cache.ts > CACHE_TTL_MS) {
            const articles = await fetchAll();
            cache = { data: articles, ts: Date.now() };
        }

        const slice = cache.data.slice(offset, offset + PAGE_SIZE);
        res.json({
            articles: slice,
            hasMore: offset + PAGE_SIZE < cache.data.length,
            total: cache.data.length,
        });
    } catch (err) {
        console.error('[news] fetch error:', err.message);
        res.status(502).json({ error: 'No se pudieron cargar las noticias.' });
    }
});

/* ─── Aggregators ───────────────────────── */
async function fetchAll() {
    const results = await Promise.allSettled([
        fetchHackerNews(),
        fetchDevTo(),
    ]);

    const articles = [];
    for (const r of results) {
        if (r.status === 'fulfilled') articles.push(...r.value);
    }

    if (articles.length === 0) throw new Error('All news sources failed');

    // Sort by date desc, deduplicate by url
    const seen = new Set();
    return articles
        .filter(a => { if (seen.has(a.url)) return false; seen.add(a.url); return true; })
        .sort((a, b) => new Date(b.date) - new Date(a.date));
}

/* ─── Source 1: Hacker News Top Stories ── */
async function fetchHackerNews() {
    const { default: fetch } = await import('node-fetch');
    const ids = await fetchJson(fetch, 'https://hacker-news.firebaseio.com/v0/topstories.json');
    const top = ids.slice(0, 20);

    const items = await Promise.allSettled(
        top.map(id => fetchJson(fetch, `https://hacker-news.firebaseio.com/v0/item/${id}.json`))
    );

    return items
        .filter(r => r.status === 'fulfilled' && r.value?.url && r.value?.title)
        .map(r => r.value)
        .filter(item => item.type === 'story')
        .map(item => ({
            title:   item.title,
            url:     item.url,
            source:  'Hacker News',
            date:    new Date(item.time * 1000).toISOString(),
            snippet: item.text ? stripHtml(item.text).slice(0, 140) : '',
        }));
}

/* ─── Source 2: dev.to ───────────────────── */
async function fetchDevTo() {
    const { default: fetch } = await import('node-fetch');
    const items = await fetchJson(
        fetch,
        'https://dev.to/api/articles?tag=programming&per_page=20&top=1'
    );

    return items
        .filter(a => a.title && a.url)
        .map(a => ({
            title:   a.title,
            url:     a.url,
            source:  'dev.to',
            date:    a.published_at || new Date().toISOString(),
            snippet: a.description ? a.description.slice(0, 140) : '',
        }));
}

async function fetchJson(fetch, url) {
    const res = await fetch(url, {
        headers: { 'User-Agent': 'lizandro-web/1.0' },
        signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
    return res.json();
}

function stripHtml(html) {
    return html.replace(/<[^>]*>/g, '').replace(/&[a-z]+;/gi, ' ').trim();
}

module.exports = router;
