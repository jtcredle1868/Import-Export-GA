FROM node:22-alpine
WORKDIR /app
COPY . .
RUN mkdir -p data && chown -R node data
USER node
ENV HOST=0.0.0.0 PORT=4173
EXPOSE 4173
CMD ["node", "--use-env-proxy", "server.js"]
