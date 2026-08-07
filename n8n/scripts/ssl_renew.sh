#!/bin/bash
# NEXUS RAJAN TRACKER PRO — SSL certificate renewal
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
RESULT=$(certbot renew --nginx --quiet 2>&1)
if [ $? -eq 0 ]; then
    nginx -s reload 2>/dev/null || systemctl reload nginx 2>/dev/null || true
    echo "STATUS=ok"
    echo "MESSAGE=Certificate renewed or still valid"
else
    echo "STATUS=failed"
    echo "MESSAGE=$RESULT"
    exit 1
fi
