# syntax = docker/dockerfile:1

# Adjust NODE_VERSION as desired
ARG NODE_VERSION=22.22.0
FROM node:${NODE_VERSION}-slim AS base

LABEL fly_launch_runtime="Node.js"

# Node.js app lives here
WORKDIR /app

# Set production environment
ENV NODE_ENV="production"
ENV PORT=3000

# Throw-away build stage to reduce size of final image
FROM base AS build

# Install packages needed to build node modules. The Cairo/Pango dependencies let
# fabric's optional `canvas` dependency compile, which fetch-images uses to build
# the gigantic-creature composite images.
RUN apt-get update -qq && \
    apt-get install --no-install-recommends -y \
        build-essential \
        libcairo2-dev \
        libgif-dev \
        libjpeg-dev \
        libpango1.0-dev \
        librsvg2-dev \
        node-gyp \
        pkg-config \
        python-is-python3

# Install node modules
COPY .npmrc package-lock.json package.json ./
RUN npm ci --include=dev

# Download the card images (cached until the card data or card implementations change)
# fetch-images loads the card implementations to identify gigantic creatures, so
# server must be present before this step.
COPY server server
COPY scripts scripts
COPY master-vault-data master-vault-data
RUN npm run images

# Copy application code
COPY . .

# Build application
RUN npm run build

# Remove development dependencies
RUN npm prune --omit=dev


# Final stage for app image
FROM base

# Copy built application
COPY --from=build /app /app

# Start the server by default, this can be overwritten at runtime
EXPOSE 3000
CMD [ "npm", "run", "start" ]
