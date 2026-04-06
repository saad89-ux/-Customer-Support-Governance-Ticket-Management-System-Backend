# -----------------------------
# 1. Base Image
# -----------------------------
FROM node:20-alpine

# -----------------------------
# 2. App Working Directory
# -----------------------------
WORKDIR /app

# -----------------------------
# 3. Copy package.json files
# (Better caching for Docker layers)
# -----------------------------
COPY package*.json ./

# -----------------------------
# 4. Install only production deps
# -----------------------------
RUN npm install --production

# -----------------------------
# 5. Copy full backend
# -----------------------------
COPY . .

# -----------------------------
# 6. Create uploads folder
# (Your code uses uploads/ for multer)
# -----------------------------
RUN mkdir -p uploads

# -----------------------------
# 7. Expose your backend port
# Your env uses PORT=5001
# -----------------------------
EXPOSE 5001

# -----------------------------
# 8. Start Backend
# -----------------------------
CMD ["npm", "start"]
