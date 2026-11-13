# syntax=docker/dockerfile:1

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci

FROM deps AS frontend-build
ARG VITE_KEYCLOAK_URL
ARG VITE_KEYCLOAK_REALM=animal-nutrition-tracker
ARG VITE_KEYCLOAK_CLIENT_ID=animal-nutrition-tracker-frontend
ARG VITE_KCAL_PER_100G_DRY
ARG VITE_KCAL_PER_100G_WET
ARG VITE_WATER_PERCENT_DRY
ARG VITE_WATER_PERCENT_WET
ENV VITE_KEYCLOAK_URL=$VITE_KEYCLOAK_URL \
    VITE_KEYCLOAK_REALM=$VITE_KEYCLOAK_REALM \
    VITE_KEYCLOAK_CLIENT_ID=$VITE_KEYCLOAK_CLIENT_ID \
    VITE_KCAL_PER_100G_DRY=$VITE_KCAL_PER_100G_DRY \
    VITE_KCAL_PER_100G_WET=$VITE_KCAL_PER_100G_WET \
    VITE_WATER_PERCENT_DRY=$VITE_WATER_PERCENT_DRY \
    VITE_WATER_PERCENT_WET=$VITE_WATER_PERCENT_WET
COPY frontend frontend
RUN npm run build -w frontend

FROM deps AS backend-build
COPY backend backend
RUN npm run build -w backend

FROM node:22-alpine AS runtime
ENV NODE_ENV=production PORT=3000 STATIC_DIR=/app/public
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --omit=dev -w backend && npm cache clean --force
COPY --from=backend-build /app/backend/dist backend/dist
COPY --from=frontend-build /app/frontend/dist public
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s CMD wget -qO- http://localhost:3000/api/health || exit 1
CMD ["node", "backend/dist/server.js"]
