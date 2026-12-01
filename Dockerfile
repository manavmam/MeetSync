# Use PHP 8.3 with Apache as base image.
FROM php:8.3-apache

# Install PostgreSQL tools, enable PHP database support, and configure Apache.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libpq-dev postgresql-client \
    && docker-php-ext-install pdo_pgsql \
    && rm -rf /var/lib/apt/lists/* \
    && mv "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini" \
    && echo "ServerName localhost" > /etc/apache2/conf-available/servername.conf \
    && a2enconf servername

# Copy the app files and database shema into the container.
COPY public/ /var/www/html/
COPY database/schema.sql /app/
COPY database/seed.sql /app/seed.sql

# Copy the startup script and make it executable
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

# Configure the port used by Apache.
ENV PORT=10000
EXPOSE 10000

# Run the startup script before launching Apache
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["apache2-foreground"]
