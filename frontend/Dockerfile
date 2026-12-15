# Step 1: Build stage
FROM node:22-alpine AS builder

WORKDIR /app

# Copy dependency configs
COPY package.json package-lock.json ./

# Install the exact versions pinned in the lockfile
RUN npm ci

# Copy frontend source
COPY . .

# Compile TypeScript and build build bundle
RUN npm run build

# Step 2: Nginx server runner stage
FROM nginx:alpine

# Copy built assets
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy custom Nginx configs to support React SPA routing fallback
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
