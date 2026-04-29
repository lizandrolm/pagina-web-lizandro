'use strict';

const express   = require('express');
const rateLimit = require('express-rate-limit');
const { body, validationResult } = require('express-validator');
const nodemailer = require('nodemailer');

const router = express.Router();

/* ─── Strict rate limit for contact form ─── */
const contactLimit = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: parseInt(process.env.CONTACT_LIMIT_MAX || '5', 10),
    message: { error: 'Has enviado demasiados mensajes. Intenta en 1 hora.' },
    keyGenerator: req => req.ip,
});

/* ─── Validation rules ──────────────────── */
const validate = [
    body('name')
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage('El nombre debe tener entre 2 y 100 caracteres.')
        .matches(/^[\p{L}\p{N}\s'\-\.]+$/u)
        .withMessage('El nombre contiene caracteres no permitidos.'),

    body('email')
        .trim()
        .isEmail()
        .normalizeEmail()
        .withMessage('El correo electrónico no es válido.')
        .isLength({ max: 254 }),

    body('service')
        .trim()
        .optional({ checkFalsy: true })
        .isIn(['', 'desarrollo', 'consultoria', 'integraciones', 'automatizacion', 'arquitectura', 'soporte', 'otro'])
        .withMessage('Servicio no válido.'),

    body('message')
        .trim()
        .isLength({ min: 10, max: 2000 })
        .withMessage('El mensaje debe tener entre 10 y 2000 caracteres.'),
];

/* ─── Nodemailer transporter ────────────── */
const createTransporter = () => nodemailer.createTransport({
    host:   process.env.SMTP_HOST || 'smtp.gmail.com',
    port:   parseInt(process.env.SMTP_PORT || '587', 10),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
    },
});

/* ─── POST /api/contact ─────────────────── */
router.post('/', contactLimit, validate, async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(422).json({ error: errors.array()[0].msg });
    }

    const { name, email, service, message } = req.body;

    if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
        console.warn('[contact] SMTP not configured – logging message instead');
        console.log(`[contact] From: ${name} <${email}> | Service: ${service} | Message: ${message}`);
        return res.json({ ok: true, message: 'Mensaje recibido correctamente.' });
    }

    try {
        const transporter = createTransporter();
        await transporter.sendMail({
            from:    process.env.MAIL_FROM || process.env.SMTP_USER,
            to:      process.env.MAIL_TO   || process.env.SMTP_USER,
            replyTo: email,
            subject: `[Contacto Web] ${service ? `[${service}] ` : ''}Mensaje de ${name}`,
            text: `
Nombre:   ${name}
Email:    ${email}
Servicio: ${service || 'No especificado'}

Mensaje:
${message}
            `.trim(),
            html: `
<div style="font-family:sans-serif;max-width:600px;padding:24px;background:#0a1628;color:#f1f5f9;border-radius:12px">
  <h2 style="color:#00d4ff;margin-top:0">Nuevo mensaje de contacto</h2>
  <table style="border-collapse:collapse;width:100%">
    <tr><td style="padding:8px 0;color:#94a3b8;width:100px">Nombre:</td><td style="padding:8px 0"><strong>${escHtml(name)}</strong></td></tr>
    <tr><td style="padding:8px 0;color:#94a3b8">Email:</td><td style="padding:8px 0"><a href="mailto:${escHtml(email)}" style="color:#00d4ff">${escHtml(email)}</a></td></tr>
    <tr><td style="padding:8px 0;color:#94a3b8">Servicio:</td><td style="padding:8px 0">${escHtml(service || 'No especificado')}</td></tr>
  </table>
  <hr style="border-color:#1e293b;margin:16px 0">
  <p style="color:#94a3b8;margin:0 0 8px">Mensaje:</p>
  <div style="background:#060b18;padding:16px;border-radius:8px;border-left:3px solid #00d4ff">
    <p style="margin:0;white-space:pre-wrap">${escHtml(message)}</p>
  </div>
</div>
            `,
        });

        res.json({ ok: true, message: 'Mensaje enviado correctamente. Te responderé pronto.' });
    } catch (err) {
        console.error('[contact] Email error:', err.message);
        res.status(500).json({ error: 'No se pudo enviar el mensaje. Intenta más tarde o contáctame por WhatsApp.' });
    }
});

function escHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

module.exports = router;
