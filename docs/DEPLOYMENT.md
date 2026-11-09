# Deployment Guide - Railway + Netlify

This guide walks you through deploying your Twilight Imperium 4 Tracker with:
- **Backend** on Railway (WebSocket + REST API)
- **Frontend** on Netlify (Static React app)

---

## Prerequisites

- GitHub account (optional, makes updates easier)
- Railway account (https://railway.app - free tier)
- Netlify account (https://netlify.com - free tier)
- Supabase project already set up

---

## Step 1: Deploy Backend to Railway (5 minutes)

### Option A: Deploy from GitHub (Recommended)
1. Push your code to GitHub (if not already)
2. Go to https://railway.app/new
3. Click "Deploy from GitHub repo"
4. Select your repository
5. Railway will auto-detect Node.js and deploy `server/`

### Option B: Deploy from Local Folder
1. Go to https://railway.app/new
2. Click "Empty Project"
3. Click "Deploy from local folder"
4. Select the `server/` folder
5. Railway deploys automatically

### Configure Backend
1. In Railway dashboard, click your service
2. Go to "Variables" tab
3. Add these environment variables:
   ```
   PORT=3001
   NODE_ENV=production
   ```
4. Go to "Settings" tab
5. Under "Networking" → Click "Generate Domain"
6. **Copy your Railway URL** (e.g., `https://twilight-tracker-production.up.railway.app`)

---

## Step 2: Deploy Frontend to Netlify (5 minutes)

### Build for Production
```bash
npm run build
```

### Deploy to Netlify

#### Option A: Drag & Drop (Easiest)
1. Go to https://app.netlify.com/drop
2. Drag your `dist/` folder
3. Site is live!

#### Option B: Connect GitHub
1. Go to https://app.netlify.com
2. Click "Add new site" → "Import an existing project"
3. Connect GitHub
4. Select your repository
5. Build settings:
   - Build command: `npm run build`
   - Publish directory: `dist`
6. Click "Deploy site"

### Configure Frontend Environment Variables
1. In Netlify dashboard, go to "Site configuration" → "Environment variables"
2. Add these variables:
   ```
   VITE_API_URL=<YOUR-RAILWAY-URL>
   VITE_SUPABASE_URL=<YOUR-SUPABASE-URL>
   VITE_SUPABASE_ANON_KEY=<YOUR-SUPABASE-ANON-KEY>
   ```
3. Click "Save"
4. Go to "Deploys" → "Trigger deploy" → "Clear cache and deploy site"

**Example:**
```
VITE_API_URL=https://twilight-tracker-production.up.railway.app
VITE_SUPABASE_URL=https://abcdefghijk.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

---

## Step 3: Verify Deployment

### Test Backend (Railway)
Visit: `https://your-railway-url.up.railway.app/health`

Should return:
```json
{"status":"ok","timestamp":1702234567890}
```

### Test Frontend (Netlify)
Visit your Netlify URL (e.g., `https://your-site.netlify.app`)

1. Create a game
2. Test multiplayer room creation
3. Start a battle and verify sync
4. Check audio controls work

---

## Step 4: Hardware Controller Setup (Optional)

If using physical hardware controllers:

1. Get your Railway backend URL
2. Update your nRF app to POST to:
   ```
   https://your-railway-url.up.railway.app/api/button
   ```
3. Hardware WebSocket:
   ```
   wss://your-railway-url.up.railway.app (port 4000)
   ```

---

## Updating Your Deployment

### Update Backend (Railway)
- **From GitHub**: Push changes → Railway auto-deploys
- **From Local**: Click "Deploy" in Railway dashboard → Upload new `server/` folder

### Update Frontend (Netlify)
```bash
npm run build
```
Then either:
- **From GitHub**: Push changes → Netlify auto-deploys
- **Drag & Drop**: Drag new `dist/` folder to Netlify

---

## Troubleshooting

### Backend Issues

**"Cannot connect to server"**
- Check Railway logs: Dashboard → Service → Deployments → View logs
- Verify environment variables are set
- Check Railway domain is generated

**"WebSocket connection failed"**
- Railway supports WebSockets by default
- Check firewall/network settings

### Frontend Issues

**"API request failed"**
- Verify `VITE_API_URL` in Netlify environment variables
- Must include `https://` protocol
- Check Railway backend is running

**"404 on page refresh"**
- Netlify redirects should handle this (from `netlify.toml`)
- If not working, check `netlify.toml` is in root directory

**"Environment variables not working"**
- Must start with `VITE_` prefix
- Redeploy after adding variables
- Clear cache and redeploy

---

## Cost Breakdown (Free Tiers)

### Railway
- ✅ $5 free credit per month
- ✅ ~550 hours of uptime
- ✅ Good for hobby projects

### Netlify
- ✅ 100GB bandwidth/month
- ✅ Unlimited sites
- ✅ Automatic SSL
- ✅ Perfect for static sites

**Total cost: $0/month** for typical usage! 🎉

---

## Production Checklist

- [ ] Railway backend deployed and accessible
- [ ] Railway environment variables set
- [ ] Railway domain generated
- [ ] Netlify frontend deployed
- [ ] Netlify environment variables set
- [ ] Tested multiplayer room creation
- [ ] Tested battle sync
- [ ] Tested audio controls
- [ ] Tested hardware controllers (if applicable)
- [ ] Custom domain configured (optional)

---

## Next Steps

1. **Custom Domain**: Add your own domain in Netlify/Railway settings
2. **Analytics**: Add Google Analytics or similar
3. **Monitoring**: Set up Railway notifications for downtime
4. **Backups**: Export controller bindings regularly

Enjoy your deployed Twilight Imperium 4 Tracker! 🚀
