FROM node:24-alpine
WORKDIR /app
COPY analysis.js server.js signals.js provider.js history.js ./
COPY public public
COPY samples samples
USER node
ENV HOST=0.0.0.0
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/status').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node","server.js"]
