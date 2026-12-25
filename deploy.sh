#!/usr/bin/env bash
# 《蜃湾》一键部署：在一台全新的 Linux 服务器上安装 nginx 并放好游戏。重复运行即可更新。
set -euo pipefail
say() { printf '\n\033[1;33m%s\033[0m\n' "$*"; }
[ "$(id -u)" = 0 ] || { echo '请用 root 运行：命令里的 bash 前面要有 sudo'; exit 1; }
SRC=${SRC:-https://codeload.github.com/Zzzaclin/mirage-bay/tar.gz/refs/heads/main}
PORT=${PORT:-80}
ROOT=/usr/share/nginx/mirage-bay

say '1/4 安装 nginx'
if ! command -v nginx >/dev/null; then
  if command -v ss >/dev/null && ss -ltn | grep -qE "[:.]$PORT[[:space:]]"; then
    echo "$PORT 端口已经被别的程序占用，为了不影响它，先停在这里。请换一台全新的服务器。"; exit 1
  fi
  if command -v apt-get >/dev/null; then
    export DEBIAN_FRONTEND=noninteractive
    apt-get -o DPkg::Lock::Timeout=180 update -qq
    apt-get -o DPkg::Lock::Timeout=180 install -y -qq nginx curl tar gzip >/dev/null
  elif command -v dnf >/dev/null; then dnf install -y -q nginx curl tar gzip
  else yum install -y -q nginx curl tar gzip; fi
fi

say '2/4 下载游戏'
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
curl -fL --retry 4 --retry-delay 3 --connect-timeout 15 -sS "$SRC" -o "$TMP/g.tgz"
mkdir "$TMP/x"; tar -xzf "$TMP/g.tgz" -C "$TMP/x" --strip-components=1
[ -s "$TMP/x/index.html" ] && [ -s "$TMP/x/js/assets.js" ] || { echo '下载不完整，请重新运行一次'; exit 1; }

say '3/4 放好文件'
mkdir -p "$ROOT.new"; rm -rf "$ROOT.new"; mkdir -p "$ROOT.new"
cp -r "$TMP/x/index.html" "$TMP/x/css" "$TMP/x/js" "$TMP/x/fonts" "$TMP/x/THIRD_PARTY.md" "$ROOT.new/"
find "$ROOT.new" -type f \( -name '*.js' -o -name '*.css' -o -name '*.html' \) -exec gzip -9 -k {} +
chmod -R a+rX "$ROOT.new"
rm -rf "$ROOT.old"; [ ! -d "$ROOT" ] || mv "$ROOT" "$ROOT.old"; mv "$ROOT.new" "$ROOT"; rm -rf "$ROOT.old"
command -v restorecon >/dev/null && restorecon -R "$ROOT" 2>/dev/null || true

say '4/4 启动网站'
C=/etc/nginx/nginx.conf
grep -q 'mirage-bay' "$C" || cp "$C" "$C.before-mirage-bay"
cat > "$C" <<N
# mirage-bay（原配置备份在 nginx.conf.before-mirage-bay）
worker_processes auto;
pid /run/nginx.pid;
events { worker_connections 1024; }
http {
  include /etc/nginx/mime.types;
  default_type application/octet-stream;
  sendfile on; tcp_nopush on; server_tokens off; keepalive_timeout 65;
  access_log off;
  server {
    listen $PORT default_server;
    root $ROOT;
    index index.html;
    charset utf-8;
    gzip_static on;
    gzip on; gzip_types text/css application/javascript text/javascript; gzip_vary on;
    add_header Cache-Control "no-cache";
    add_header X-Content-Type-Options nosniff;
    location / { try_files \$uri \$uri/ =404; }
  }
}
N
nginx -t -q
if command -v systemctl >/dev/null && [ -d /run/systemd/system ]; then systemctl enable -q nginx; systemctl restart nginx
else nginx -s reload 2>/dev/null || nginx >/dev/null 2>&1; fi
if command -v firewall-cmd >/dev/null && firewall-cmd --state >/dev/null 2>&1; then firewall-cmd -q --permanent --add-port="$PORT/tcp"; firewall-cmd -q --reload; fi
if command -v ufw >/dev/null && ufw status 2>/dev/null | grep -q 'Status: active'; then ufw allow "$PORT/tcp" >/dev/null; fi
sleep 1
curl -fsS -o /dev/null "http://127.0.0.1:$PORT/js/assets.js" || { echo '网站没有启动成功，请把上面的文字截图发给我'; exit 1; }
say '完成！用手机浏览器打开： http://你的服务器公网IP/'
echo '打不开的话，到云服务器的“防火墙”里放行 TCP 80 端口。'
