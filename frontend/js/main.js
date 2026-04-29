'use strict';

/* =====================================================
   CONFIG
   ===================================================== */
const CONFIG = {
    API_BASE: '/api',
    TYPING_WORDS: [
        'Arquitectura de Sistemas',
        'Desarrollo de Software',
        'Consultoría Tecnológica',
        'Integraciones Empresariales',
        'Automatización de Procesos',
        'Seguridad Web'
    ],
    TYPING_SPEED:   80,
    ERASE_SPEED:    40,
    PAUSE_DURATION: 2200,
};

/* =====================================================
   DOM READY
   ===================================================== */
document.addEventListener('DOMContentLoaded', () => {
    initNavbar();
    initScrollReveal();
    initTyping();
    initCountUp();
    loadNews();
    initContactForm();
    initBackToTop();
    initMobileMenu();
    loadVisitCounter();
    document.getElementById('year').textContent = new Date().getFullYear();
});

/* =====================================================
   NAVBAR – shrink on scroll
   ===================================================== */
function initNavbar() {
    const navbar = document.getElementById('navbar');
    const onScroll = () => navbar.classList.toggle('scrolled', window.scrollY > 60);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
}

/* =====================================================
   MOBILE MENU
   ===================================================== */
function initMobileMenu() {
    const toggle = document.getElementById('navToggle');
    const links  = document.getElementById('navLinks');

    toggle.addEventListener('click', () => {
        const open = links.classList.toggle('open');
        toggle.classList.toggle('active', open);
        toggle.setAttribute('aria-expanded', open);
        document.body.style.overflow = open ? 'hidden' : '';
    });

    links.querySelectorAll('a').forEach(a => {
        a.addEventListener('click', () => {
            links.classList.remove('open');
            toggle.classList.remove('active');
            toggle.setAttribute('aria-expanded', 'false');
            document.body.style.overflow = '';
        });
    });

    document.addEventListener('click', e => {
        if (!toggle.contains(e.target) && !links.contains(e.target)) {
            links.classList.remove('open');
            toggle.classList.remove('active');
            toggle.setAttribute('aria-expanded', 'false');
            document.body.style.overflow = '';
        }
    });
}

/* =====================================================
   SCROLL REVEAL – Intersection Observer
   ===================================================== */
function initScrollReveal() {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry, i) => {
            if (entry.isIntersecting) {
                setTimeout(() => entry.target.classList.add('visible'), i * 80);
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
}

/* =====================================================
   TYPING ANIMATION
   ===================================================== */
function initTyping() {
    const el    = document.getElementById('typingText');
    if (!el) return;
    const words = CONFIG.TYPING_WORDS;
    let wi = 0, ci = 0, deleting = false;

    const tick = () => {
        const word = words[wi];
        el.textContent = word.slice(0, ci);

        if (!deleting && ci === word.length) {
            setTimeout(() => { deleting = true; tick(); }, CONFIG.PAUSE_DURATION);
            return;
        }
        if (deleting && ci === 0) {
            deleting = false;
            wi = (wi + 1) % words.length;
        }
        ci += deleting ? -1 : 1;
        setTimeout(tick, deleting ? CONFIG.ERASE_SPEED : CONFIG.TYPING_SPEED);
    };
    tick();
}

/* =====================================================
   COUNT-UP ANIMATION
   ===================================================== */
function initCountUp() {
    const counters = document.querySelectorAll('.stat-number[data-count]');
    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            observer.unobserve(entry.target);
            const target = parseInt(entry.target.dataset.count, 10);
            const duration = 1800;
            const start = performance.now();
            const update = (now) => {
                const progress = Math.min((now - start) / duration, 1);
                const eased = 1 - Math.pow(1 - progress, 3);
                entry.target.textContent = Math.floor(eased * target);
                if (progress < 1) requestAnimationFrame(update);
                else entry.target.textContent = target;
            };
            requestAnimationFrame(update);
        });
    }, { threshold: 0.5 });

    counters.forEach(c => observer.observe(c));
}

/* =====================================================
   NEWS – fetches from /api/news (HackerNews + dev.to)
   ===================================================== */
let newsOffset = 0;

async function loadNews() {
    const grid   = document.getElementById('newsGrid');
    const btn    = document.getElementById('loadMoreNews');
    const isFirst = newsOffset === 0;

    if (isFirst) {
        grid.innerHTML = `<div class="news-loading" aria-busy="true">
            <div class="spinner" aria-hidden="true"></div>
            <span>Cargando noticias...</span>
        </div>`;
    } else {
        btn.disabled = true;
        btn.innerHTML = '<div class="spinner" style="width:20px;height:20px;border-width:2px"></div>';
    }

    try {
        const res  = await fetch(`${CONFIG.API_BASE}/news?offset=${newsOffset}`);
        const data = await res.json();

        if (isFirst) grid.innerHTML = '';

        data.articles.forEach(article => {
            grid.insertAdjacentHTML('beforeend', buildNewsCard(article));
        });

        newsOffset += data.articles.length;
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-sync-alt" aria-hidden="true"></i> Cargar más noticias';

        if (!data.hasMore) btn.style.display = 'none';

        initScrollReveal();
    } catch (err) {
        if (isFirst) {
            grid.innerHTML = `<div class="news-loading">
                <i class="fas fa-exclamation-triangle" style="font-size:2rem;color:var(--orange)"></i>
                <span>No se pudieron cargar las noticias. Intenta más tarde.</span>
            </div>`;
        }
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-sync-alt"></i> Reintentar';
    }
}

function buildNewsCard(a) {
    const date    = a.date ? new Date(a.date).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }) : '';
    const snippet = a.snippet ? escapeHtml(a.snippet.slice(0, 120)) + '…' : '';
    return `
    <article class="news-card reveal">
        <div class="news-source">
            <i class="fas fa-circle" style="font-size:6px" aria-hidden="true"></i>
            ${escapeHtml(a.source)}
        </div>
        <h3>${escapeHtml(a.title)}</h3>
        ${snippet ? `<p>${snippet}</p>` : ''}
        <div class="news-footer-card">
            <span>${date}</span>
            <a href="${escapeHtml(a.url)}" class="news-link" target="_blank" rel="noopener noreferrer">
                Leer <i class="fas fa-external-link-alt" aria-hidden="true"></i>
            </a>
        </div>
    </article>`;
}

document.getElementById('loadMoreNews')?.addEventListener('click', loadNews);

/* =====================================================
   CONTACT FORM
   ===================================================== */
function initContactForm() {
    const form    = document.getElementById('contactForm');
    const msgEl   = document.getElementById('message');
    const counter = document.getElementById('charCount');
    const status  = document.getElementById('formStatus');

    if (!form) return;

    msgEl?.addEventListener('input', () => {
        counter.textContent = `${msgEl.value.length} / 2000`;
    });

    form.addEventListener('submit', async e => {
        e.preventDefault();
        if (!validateForm()) return;

        const btn = document.getElementById('submitBtn');
        const origHtml = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<div class="spinner" style="width:20px;height:20px;border-width:2px"></div><span>Enviando...</span>';
        status.className = 'form-status';
        status.style.display = 'none';

        try {
            const payload = {
                name:    sanitize(form.name.value),
                email:   sanitize(form.email.value),
                service: sanitize(form.service.value),
                message: sanitize(form.message.value),
            };

            const res  = await fetch(`${CONFIG.API_BASE}/contact`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();

            if (res.ok) {
                status.className  = 'form-status success';
                status.innerHTML  = '<i class="fas fa-check-circle" aria-hidden="true"></i> ¡Mensaje enviado correctamente! Te responderé pronto.';
                form.reset();
                counter.textContent = '0 / 2000';
            } else {
                throw new Error(data.error || 'Error al enviar');
            }
        } catch (err) {
            status.className = 'form-status error';
            status.innerHTML = `<i class="fas fa-exclamation-circle" aria-hidden="true"></i> ${escapeHtml(err.message)}`;
        }

        btn.disabled  = false;
        btn.innerHTML = origHtml;
    });
}

function validateForm() {
    let valid = true;

    const name    = document.getElementById('name');
    const email   = document.getElementById('email');
    const message = document.getElementById('message');

    clearError('nameError');
    clearError('emailError');
    clearError('messageError');

    if (!name.value.trim() || name.value.trim().length < 2) {
        showError('nameError', 'Por favor ingresa tu nombre completo (mínimo 2 caracteres).');
        valid = false;
    }

    const emailRx = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/;
    if (!emailRx.test(email.value.trim())) {
        showError('emailError', 'Por favor ingresa un correo electrónico válido.');
        valid = false;
    }

    if (!message.value.trim() || message.value.trim().length < 10) {
        showError('messageError', 'Por favor escribe tu mensaje (mínimo 10 caracteres).');
        valid = false;
    }

    return valid;
}

function showError(id, msg) {
    const el = document.getElementById(id);
    if (el) el.textContent = msg;
}
function clearError(id) {
    const el = document.getElementById(id);
    if (el) el.textContent = '';
}

/* =====================================================
   VISIT COUNTER
   ===================================================== */
async function loadVisitCounter() {
    try {
        const res  = await fetch(`${CONFIG.API_BASE}/counter`);
        const data = await res.json();
        const totalEl = document.getElementById('counterNumber');
        const todayEl = document.getElementById('counterToday');
        if (totalEl) animateNumber(totalEl, data.total);
        if (todayEl)  animateNumber(todayEl,  data.today);
    } catch {
        // counter unavailable – fail silently
    }
}

function animateNumber(el, target) {
    const duration = 1200;
    const start    = performance.now();
    const update   = (now) => {
        const p = Math.min((now - start) / duration, 1);
        const e = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.floor(e * target).toLocaleString('es');
        if (p < 1) requestAnimationFrame(update);
        else el.textContent = target.toLocaleString('es');
    };
    requestAnimationFrame(update);
}

/* =====================================================
   BACK TO TOP
   ===================================================== */
function initBackToTop() {
    const btn = document.getElementById('backToTop');
    if (!btn) return;

    window.addEventListener('scroll', () => {
        btn.classList.toggle('visible', window.scrollY > 400);
    }, { passive: true });

    btn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });
}

/* =====================================================
   UTILITIES
   ===================================================== */
function escapeHtml(str) {
    if (typeof str !== 'string') return '';
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;');
}

function sanitize(str) {
    if (typeof str !== 'string') return '';
    return str.trim().slice(0, 2000);
}
