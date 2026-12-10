FROM nginx:1.31.11-alpine-slim


COPY nginx.conf /etc/nginx/conf.d/default.conf

COPY index.html style.css app.js /usr/share/nginx/html/

COPY config.docker.js /usr/share/nginx/html/config.js

EXPOSE 80