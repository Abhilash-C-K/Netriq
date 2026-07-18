# Stage 1: Build the React Application
FROM node:20-alpine AS build

WORKDIR /app

# Copy package descriptors and install dependencies
COPY package.json package-lock.json ./
RUN npm ci

# Copy source and build static assets
COPY . .
RUN npm run build

# Stage 2: Serve static assets with Nginx
FROM nginx:alpine

# Copy built assets to Nginx default html directory
COPY --from=build /app/dist /usr/share/nginx/html

# Copy default nginx configuration if customized, otherwise default is fine.
# We will expose port 80
EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
