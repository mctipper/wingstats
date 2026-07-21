FROM node:24-slim

WORKDIR /app

# Copy dependency manifests first to leverage caching
COPY package*.json ./
RUN npm install

# Copy the rest of the project files
COPY . .

EXPOSE 3033

CMD ["npm", "run", "dev"]
