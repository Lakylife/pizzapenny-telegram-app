// ecosystem.config.js
// PM2 configuration file for PizzaPenny backend
// Note: It's recommended to use .env files instead of hardcoding values here

module.exports = {
  apps: [
    {
      name: 'pizzapenny-backend',
      script: './dist/server.js',
      instances: 1,
      exec_mode: 'fork',
      max_memory_restart: '400M',

      // The application will use environment variables from .env file
      // or from the system environment
      // You can override specific values here if needed

      env: {
        NODE_ENV: 'production'
      },

      env_development: {
        NODE_ENV: 'development'
      },

      env_production: {
        NODE_ENV: 'production'
      }
    }
  ]
};