# Step 1: Build stage
FROM node:20-alpine AS builder

WORKDIR /app

# Copy dependency configs
COPY package.json .

# Install dependencies using legacy-peer-deps to ignore react 19 peer mismatches
RUN npm install --legacy-peer-deps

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
