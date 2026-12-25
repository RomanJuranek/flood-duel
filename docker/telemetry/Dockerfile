FROM node:24-alpine
WORKDIR /app
COPY docker/telemetry/server.js .
# the volume mounted on /data inherits this owner, so the collector does not run as root
RUN mkdir /data && chown node /data
USER node
CMD ["node", "--disable-warning=ExperimentalWarning", "server.js"]
