# Mama Office Cátedra: exact routes, no generic proxy or public model port.
location = /mama-office { return 308 /mama-office/$is_args$args; }
location = /mama-office/ {
    proxy_pass http://127.0.0.1:8794/;
    include /etc/nginx/fox-t42-mama-proxy.inc;
    sub_filter '/mama-catedra/' '/mama-office/';
    sub_filter_once off;
}
location = /mama-office/offline.html {
    proxy_pass http://127.0.0.1:8794/offline.html;
    include /etc/nginx/fox-t42-mama-proxy.inc;
    add_header Content-Disposition 'attachment; filename="mama-catedra.html"' always;
}
location = /mama-office/health {
    proxy_pass http://127.0.0.1:8794/health;
    include /etc/nginx/fox-t42-mama-proxy.inc;
}
location = /mama-office/mapa/ {
    proxy_pass http://127.0.0.1:8794/mapa/;
    include /etc/nginx/fox-t42-mama-proxy.inc;
}
location = /mama-office/mapa/guia.html {
    proxy_pass http://127.0.0.1:8794/mapa/guia.html;
    include /etc/nginx/fox-t42-mama-proxy.inc;
}
location = /mama-office/mapa/mapa.json {
    proxy_pass http://127.0.0.1:8794/mapa/mapa.json;
    include /etc/nginx/fox-t42-mama-proxy.inc;
}
location = /mama-office/mapa/edicion.json {
    proxy_pass http://127.0.0.1:8794/mapa/edicion.json;
    include /etc/nginx/fox-t42-mama-proxy.inc;
}
location = /mama-office/local-health {
    limit_req zone=fox_mama_teacher_rate burst=3 nodelay;
    limit_req_status 429;
    proxy_pass http://127.0.0.1:8794/local-health;
    include /etc/nginx/fox-t42-mama-proxy.inc;
}
location = /mama-office/api/assist {
    limit_except POST { deny all; }
    limit_req zone=fox_mama_teacher_rate burst=3 nodelay;
    limit_req_status 429;
    limit_conn fox_mama_teacher_conn 2;
    limit_conn_status 429;
    client_max_body_size 2m;
    proxy_pass http://127.0.0.1:8794/api/assist;
    include /etc/nginx/fox-t42-mama-proxy.inc;
    proxy_read_timeout 330s;
    proxy_next_upstream off;
}

# Legacy exact routes; POST never redirected.
location = /mama-catedra { return 308 /mama-office/$is_args$args; }
location = /mama-catedra/ { return 308 /mama-office/$is_args$args; }
location = /mama-catedra/offline.html { return 308 /mama-office/offline.html$is_args$args; }
location = /mama-catedra/health { return 308 /mama-office/health$is_args$args; }
location = /mama-catedra/mapa/ { return 308 /mama-office/mapa/$is_args$args; }
location = /mama-catedra/mapa/guia.html { return 308 /mama-office/mapa/guia.html$is_args$args; }
location = /mama-catedra/mapa/mapa.json { return 308 /mama-office/mapa/mapa.json$is_args$args; }
location = /mama-catedra/mapa/edicion.json { return 308 /mama-office/mapa/edicion.json$is_args$args; }
location = /mama-catedra/local-health {
    limit_req zone=fox_mama_teacher_rate burst=3 nodelay;
    limit_req_status 429;
    proxy_pass http://127.0.0.1:8794/local-health;
    include /etc/nginx/fox-t42-mama-proxy.inc;
}
location = /mama-catedra/api/assist {
    limit_except POST { deny all; }
    limit_req zone=fox_mama_teacher_rate burst=3 nodelay;
    limit_req_status 429;
    limit_conn fox_mama_teacher_conn 2;
    limit_conn_status 429;
    client_max_body_size 2m;
    proxy_pass http://127.0.0.1:8794/api/assist;
    include /etc/nginx/fox-t42-mama-proxy.inc;
    proxy_read_timeout 330s;
    proxy_next_upstream off;
}
