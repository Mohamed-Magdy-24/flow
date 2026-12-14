FROM node:22-alpine3.23 AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine3.23
WORKDIR /app
ENV NODE_ENV=production
# chromium renders PDF exports; poppler-utils (pdftotext) and tesseract with English and Arabic data
# extract text for archive search. Versions are pinned to the Alpine 3.23 packages (chromium 149.0.7827.53-r0 on x86_64 and aarch64).
RUN apk add --no-cache \
    chromium=149.0.7827.53-r0 \
    poppler-utils=25.12.0-r0 \
    tesseract-ocr=5.5.1-r0 \
    tesseract-ocr-data-eng=5.5.1-r0 \
    tesseract-ocr-data-ara=5.5.1-r0 \
  && mkdir -p /data/attachments /data/secrets && chown node:node /data/attachments /data/secrets
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
COPY migrations ./migrations
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=5s --start-period=20s --retries=6 \
  CMD wget -qO- http://127.0.0.1:3000/api/v1/health || exit 1
CMD ["node", "dist/main.js"]
