// PM2 process manager configuration
// Usage: pm2 start ecosystem.config.js --env production

module.exports = {
    apps: [
        {
            name:         'lizandro-web',
            script:       './backend/server.js',
            cwd:          '/var/www/lizandro',
            instances:    'max',           // one per CPU core
            exec_mode:    'cluster',
            watch:        false,
            max_memory_restart: '256M',
            env: {
                NODE_ENV: 'development',
                PORT:     3000,
            },
            env_production: {
                NODE_ENV: 'production',
                PORT:     3000,
            },
            log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
            error_file:  '/var/log/pm2/lizandro-web-error.log',
            out_file:    '/var/log/pm2/lizandro-web-out.log',
            merge_logs:  true,
        },
    ],
};
