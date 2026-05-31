FROM node:24-bookworm-slim

WORKDIR /usr/src/app

RUN apt update && apt upgrade -y

RUN apt install dumb-init

COPY --chown=node:node . .

RUN npm ci --only=production

EXPOSE 8000

USER node

ENTRYPOINT [ "/usr/bin/dumb-init" , "--" ]

CMD [ "node", "server.js" ]
