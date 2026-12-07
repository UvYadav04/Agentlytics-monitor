#!/bin/bash
set -e

IMAGE="itzdineshyadav/data-analyzer:monitoring"
CONTAINER="data-analyzer-monitoring"
COMPOSE_DIR="$HOME/agentlytics/monitoring"

echo "Stopping $CONTAINER..."
docker stop $CONTAINER 2>/dev/null || true

echo "Removing $CONTAINER..."
docker rm $CONTAINER 2>/dev/null || true

echo "Removing old image..."
docker rmi $IMAGE 2>/dev/null || true

echo "Pulling latest image..."
docker pull $IMAGE

echo "Fixing traces directory permissions and compose volume flags..."
mkdir -p "$HOME/agentlytics/server/traces"
chmod -R 777 "$HOME/agentlytics/server/traces" 2>/dev/null || true

# Mount dataanalyzer_traces_data when the server compose stack uses that named volume
if docker volume inspect dataanalyzer_traces_data >/dev/null 2>&1; then
    echo "Detected dataanalyzer_traces_data volume; updating $COMPOSE_DIR/docker-compose.yml..."
    cat << 'EOF' > "$COMPOSE_DIR/docker-compose.yml"
services:
  monitoring:
    image: itzdineshyadav/data-analyzer:monitoring
    container_name: data-analyzer-monitoring
    restart: unless-stopped
    user: "0:0"
    ports:
      - "3001:3001"
    extra_hosts:
      - "host.docker.internal:host-gateway"
    environment:
      - MONITORING_TRACES_DIR=/app/traces
      - MONITORING_DB_PATH=/app/traces/traces.db
      - API_URL=http://host.docker.internal:8000/api
    volumes:
      - traces_data:/app/traces
      - ../server/traces:/app/traces-host

volumes:
  traces_data:
    external: true
    name: dataanalyzer_traces_data
EOF
elif [ -f "$COMPOSE_DIR/docker-compose.yml" ]; then
    # Ensure traces volume in docker-compose.yml points to ../server/traces and is mounted read-write (remove :ro)
    sed -i 's|\.\./Server/traces|../server/traces|g' "$COMPOSE_DIR/docker-compose.yml"
    sed -i 's|- \.\./traces:/app/traces|- ../server/traces:/app/traces|g' "$COMPOSE_DIR/docker-compose.yml"
    sed -i 's|/app/traces:ro|/app/traces|g' "$COMPOSE_DIR/docker-compose.yml"
    sed -i 's|/app/traces-fallback:ro|/app/traces-fallback|g' "$COMPOSE_DIR/docker-compose.yml"
fi

echo "Starting monitoring service..."
cd $COMPOSE_DIR
docker compose up -d

echo "Monitoring deployment completed."

