#!/bin/sh
set -e

# Configure Apache to listen on the port required by Render.
: "${PORT:=10000}"
sed -i "s/^Listen 80\$/Listen ${PORT}/" /etc/apache2/ports.conf
sed -i "s/<VirtualHost \*:80>/<VirtualHost *:${PORT}>/" /etc/apache2/sites-available/000-default.conf

# Apply the database schema and demo data when the container starts.
if [ -n "$DATABASE_URL" ]; then

  # Retry initialization while PostgreSQL is starting up.
  i=0

  until (
    psql "$DATABASE_URL" -q -1 -v ON_ERROR_STOP=1 -f /app/schema.sql &&
    psql "$DATABASE_URL" -q -1 -v ON_ERROR_STOP=1 -f /app/seed.sql
  ); do

    i=$((i + 1))

    # Stop after 15 failed attempts.
    if [ "$i" -ge 15 ]; then
      echo "ERROR: could not initialize database" >&2
      exit 1
    fi

    echo "Database initialization failed (attempt $i); retrying in 3s..." >&2
    sleep 3

  done

else

  echo "WARNING: DATABASE_URL is not set" >&2

fi

# Start the Apache server.
exec "$@"
