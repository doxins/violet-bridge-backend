# Sync Bridge Backend

WebSocket server for Roblox script settings management.

## Deployment Options

### Option 1: Render (Recommended)
1. Create account at [render.com](https://render.com)
2. Click "New +" → "Web Service"
3. Connect your GitHub repository or upload files
4. Set:
   - Build Command: `npm install`
   - Start Command: `node server.js`
5. Deploy and copy the URL (e.g., `your-app.onrender.com`)

### Option 2: Railway
1. Create account at [railway.app](https://railway.app)
2. Click "New Project" → "Deploy from GitHub"
3. Select your repository
4. Railway will auto-detect Node.js
5. Deploy and copy the URL

### Option 3: Replit
1. Create account at [replit.com](https://replit.com)
2. Create new Node.js Repl
3. Upload all files
4. Click Run and copy the URL

## Local Testing
```bash
npm install
npm start
```
Server will run on `http://localhost:3000`
