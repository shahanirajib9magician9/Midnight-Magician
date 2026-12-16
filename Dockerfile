FROM node:22-slim

WORKDIR /app

# Install app dependencies
COPY package*.json ./
RUN npm install

# Bundle app source
COPY . .

# Build the application
RUN npm run build

# Configure production environment and Cloud Run port
ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080

# Start server
CMD ["npm", "start"]
