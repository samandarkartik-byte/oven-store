# Runs the OVÉN store and its Razorpay payment API (serve.pl) on a hosting service.
FROM debian:bookworm-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends perl libhttp-daemon-perl libio-socket-ssl-perl ca-certificates \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY *.html serve.pl ./
COPY css ./css
COPY js ./js
RUN mkdir orders && chown www-data orders
USER www-data
ENV PORT=10000 OVEN_PUBLIC=1
EXPOSE 10000
CMD ["perl", "serve.pl"]
