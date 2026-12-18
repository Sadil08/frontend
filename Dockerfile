# Build
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Empty = call /api on the same domain, so one image works in every environment.
ENV NEXT_PUBLIC_API_URL="" NEXT_TELEMETRY_DISABLED=1
# Feature switches, frozen into the bundle at build time. "1" turns one on; empty leaves it hidden.
# Video and note chat spend money on every use and the backend has its own switch for each
# (VIDEO_ENABLED, NOTE_CHAT_ENABLED): turn both sides on together.
ARG NEXT_PUBLIC_AI_VIDEO=""
ARG NEXT_PUBLIC_NOTE_CHAT=""
ARG NEXT_PUBLIC_LANGUAGES=""
ENV NEXT_PUBLIC_AI_VIDEO=$NEXT_PUBLIC_AI_VIDEO NEXT_PUBLIC_NOTE_CHAT=$NEXT_PUBLIC_NOTE_CHAT NEXT_PUBLIC_LANGUAGES=$NEXT_PUBLIC_LANGUAGES
RUN npm run build && mkdir -p public

# Run
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s CMD wget -qO /dev/null http://127.0.0.1:3000/ || exit 1
CMD ["node", "server.js"]
