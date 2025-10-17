# 🔒 Security Policy

## Reporting Security Vulnerabilities

If you discover a security vulnerability in PizzaPenny, please send an email to security@yourdomain.com. Please do not create public GitHub issues for security vulnerabilities.

## Security Best Practices

### Environment Variables

**NEVER commit the following files:**
- `.env`
- `.env.local`
- `.env.production`
- Any file containing API keys, passwords, or secrets

**Always use `.env.example` files** with placeholder values for documentation.

### Database Security

1. **Strong Passwords**: Use passwords with minimum 16 characters including uppercase, lowercase, numbers, and symbols
2. **Limited Access**: Create a dedicated MySQL user with minimal required privileges
3. **Regular Backups**: Backup your database regularly
4. **Network Security**: Bind MySQL to localhost only unless remote access is required

```sql
-- Good practice: Create user with limited privileges
CREATE USER 'pizzapenny_user'@'localhost' IDENTIFIED BY 'StrongPassword123!@#';
GRANT SELECT, INSERT, UPDATE, DELETE ON pizzapenny_db.* TO 'pizzapenny_user'@'localhost';
```

### JWT Security

1. **Secret Key**: Minimum 32 random characters
2. **Token Expiration**: Set appropriate expiration times
3. **Secure Storage**: Never log or expose JWT tokens
4. **HTTPS Only**: Always use HTTPS in production

```bash
# Generate a strong JWT secret
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### API Security

The application includes:
- ✅ Rate limiting on all endpoints
- ✅ Input validation with express-validator
- ✅ SQL injection protection (parameterized queries)
- ✅ XSS protection with helmet.js
- ✅ CORS configuration
- ✅ Authentication middleware

### Telegram Bot Security

1. **Verify Init Data**: Always validate Telegram init data
2. **Bot Token**: Keep your bot token secret
3. **Webhook Security**: Use HTTPS for webhooks
4. **Rate Limiting**: Implement rate limiting for bot commands

### Production Deployment Checklist

- [ ] Enable HTTPS with valid SSL certificate
- [ ] Configure firewall (UFW/iptables)
- [ ] Set `NODE_ENV=production`
- [ ] Disable debug/verbose logging
- [ ] Configure CORS to specific domains
- [ ] Set up monitoring and alerting
- [ ] Regular security updates
- [ ] Implement backup strategy
- [ ] Use PM2 or similar process manager
- [ ] Configure nginx/Apache properly

### File Permissions

```bash
# Backend
chmod 600 backend/.env
chmod 755 backend/dist

# Frontend
chmod 600 frontend/.env
chmod 755 frontend/dist

# Database backups
chmod 600 database/backups/*.sql
```

### Dependencies

- Regularly update dependencies: `npm audit fix`
- Review dependency changes before updating
- Use `npm ci` in production for reproducible builds

### Nginx Configuration Example

```nginx
server {
    listen 443 ssl http2;
    server_name api.yourdomain.com;

    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;

    location / {
        proxy_pass http://localhost:5000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### Common Security Mistakes to Avoid

❌ **DON'T**:
- Commit `.env` files
- Use default/weak passwords
- Expose database ports publicly
- Disable CORS in production
- Use HTTP instead of HTTPS
- Store sensitive data in frontend code
- Log sensitive information
- Use `eval()` or similar unsafe functions

✅ **DO**:
- Use environment variables
- Implement rate limiting
- Validate all user input
- Use parameterized queries
- Keep dependencies updated
- Enable security headers
- Implement proper error handling
- Use HTTPS everywhere

### Monitoring

Set up monitoring for:
- Failed login attempts
- Unusual API usage patterns
- Database connection errors
- High memory/CPU usage
- SSL certificate expiration

### Backup Strategy

1. **Database**: Daily automated backups
2. **Configuration**: Version control for config files
3. **User Data**: Regular encrypted backups
4. **Retention**: Keep backups for 30 days minimum

```bash
# Example backup script
mysqldump -u pizzapenny_user -p pizzapenny_db > backup_$(date +%Y%m%d).sql
```

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 1.0.x   | :white_check_mark: |
| < 1.0   | :x:                |

## Security Updates

We release security updates as soon as possible. Subscribe to our GitHub repository to receive notifications.

## Contact

For security concerns, contact: security@yourdomain.com

---

**Security is everyone's responsibility. Help us keep PizzaPenny secure!**
