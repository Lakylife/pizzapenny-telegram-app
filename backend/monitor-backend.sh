#!/bin/bash

# backend/monitor-backend.sh - PizzaPenny Backend Monitor
# Automaticky reštartuje backend, ak spadne

LOG_FILE="/var/log/pizzapenny-monitor.log"
BACKEND_NAME="pizzapenny-backend"
CHECK_INTERVAL=30  # sekúnd

log_message() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "$LOG_FILE"
}

check_backend() {
    # Skontroluj, či backend beží
    if ! pm2 describe "$BACKEND_NAME" > /dev/null 2>&1; then
        log_message "ERROR: Backend process not found in PM2"
        return 1
    fi
    
    # Skontroluj status backendu
    STATUS=$(pm2 jlist | jq -r ".[] | select(.name == \"$BACKEND_NAME\") | .pm2_env.status")
    
    if [[ "$STATUS" != "online" ]]; then
        log_message "ERROR: Backend status is $STATUS, restarting..."
        return 1
    fi
    
    # Testuj API endpoint
    if ! curl -s --max-time 10 "https://mini.pizzapenny.com/api/health" > /dev/null 2>&1; then
        log_message "ERROR: Backend API not responding, restarting..."
        return 1
    fi
    
    return 0
}

restart_backend() {
    log_message "Restarting backend..."
    pm2 restart "$BACKEND_NAME"
    sleep 5
    
    # Počkaj na štart
    for i in {1..30}; do
        if check_backend; then
            log_message "Backend successfully restarted"
            return 0
        fi
        sleep 2
    done
    
    log_message "ERROR: Backend failed to restart properly"
    return 1
}

# Hlavný monitoring loop
log_message "PizzaPenny Backend Monitor started"

while true; do
    if ! check_backend; then
        restart_backend
    fi
    
    sleep "$CHECK_INTERVAL"
done