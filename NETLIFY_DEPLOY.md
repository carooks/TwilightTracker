# 🚀 Netlify Deployment Guide

## Quick Deploy Options

### Option 1: Netlify CLI (Fastest - 2 minutes)

```bash
# Install Netlify CLI globally (if not already installed)
npm install -g netlify-cli

# Login to Netlify
netlify login

# Deploy (this will create a new site and deploy)
netlify deploy --prod
```

When prompted:
- **Create & configure a new site?** → Yes
- **Team:** → Select your team
- **Site name:** → `twilight-imperium-tracker` (or your choice)
- **Publish directory:** → `dist`

After deployment completes, add environment variables:
```bash
netlify env:set VITE_SUPABASE_URL "https://sltpnxrgbxwffwbzupls.supabase.co"
netlify env:set VITE_SUPABASE_ANON_KEY "sb_secret_f6MAe1NsL2iIAveH_V-D4g_K9GprX4I"
```

Then redeploy with the env vars:
```bash
netlify deploy --prod
```

### Option 2: Netlify Dashboard (Manual - 5 minutes)

#### Step 1: Create GitHub Repository (Optional but Recommended)

```bash
# Create a new repo on GitHub, then:
git remote add origin https://github.com/YOUR_USERNAME/twilight-tracker.git
git branch -M main
git push -u origin main
```

#### Step 2: Deploy to Netlify

1. **Go to [app.netlify.com](https://app.netlify.com)**
2. Click **"Add new site"** → **"Import an existing project"**
3. Choose your Git provider (GitHub) or **"Deploy manually"**

**If using GitHub:**
- Authorize Netlify
- Select your repository
- Configure:
  - **Build command:** `npm run build`
  - **Publish directory:** `dist`
  - Click **"Deploy site"**

**If deploying manually:**
- Click **"Deploy manually"**
- Drag and drop the `dist` folder
- Click **"Deploy site"**

#### Step 3: Add Environment Variables

1. Go to **Site settings** → **Environment variables**
2. Click **"Add a variable"** → **"Add a single variable"**
3. Add these two variables:

   **Variable 1:**
   - Key: `VITE_SUPABASE_URL`
   - Value: `https://sltpnxrgbxwffwbzupls.supabase.co`
   - Scopes: Check all (Production, Deploy previews, Branch deploys)

   **Variable 2:**
   - Key: `VITE_SUPABASE_ANON_KEY`
   - Value: `sb_secret_f6MAe1NsL2iIAveH_V-D4g_K9GprX4I`
   - Scopes: Check all

4. Click **"Save"**

#### Step 4: Trigger Rebuild

1. Go to **Deploys** tab
2. Click **"Trigger deploy"** → **"Clear cache and deploy site"**
3. Wait 1-2 minutes for deployment

#### Step 5: Test Your Site

1. Click on your site URL (e.g., `https://your-site.netlify.app`)
2. Try creating a multiplayer game
3. Join from another device/browser
4. Verify everything works!

### Option 3: Drag & Drop (Quickest - 1 minute, but needs manual rebuild for updates)

1. Go to [app.netlify.com](https://app.netlify.com)
2. Click **"Add new site"** → **"Deploy manually"**
3. Drag the entire `dist` folder onto the upload area
4. Wait for deployment
5. Add environment variables (see Step 3 above)
6. Redeploy by dragging `dist` folder again

## 🎯 Your Site URLs

After deployment, you'll get:
- **Live URL:** `https://your-site-name.netlify.app`
- **Custom domain:** Can add later in Site settings → Domain management

## ✅ Post-Deployment Checklist

- [ ] Environment variables added (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY)
- [ ] Site rebuilds successfully
- [ ] Can access the site URL
- [ ] Can create a multiplayer game
- [ ] QR code displays correctly
- [ ] Can join from another device
- [ ] Game state syncs in real-time
- [ ] Solo mode still works offline

## 🐛 Troubleshooting

### Deployment fails
- Check that `netlify.toml` exists in project root (it does!)
- Verify `dist` folder exists and contains files
- Check build logs for errors

### "Failed to create room" on live site
- Verify environment variables are set correctly
- Check that variable names start with `VITE_`
- Make sure you triggered a new deploy after adding variables
- Clear browser cache (Ctrl+Shift+R)

### Variables not working
- In Netlify, they must start with `VITE_` (Vite requirement)
- Must redeploy after adding/changing variables
- Check "Production" scope is checked for variables

### QR code shows localhost URL
- This is normal for local dev
- On live site, QR should show your netlify.app URL
- If not, clear cache and hard refresh

## 📱 Sharing Your Game

Once deployed, share this with your gaming group:
- **Main URL:** `https://your-site.netlify.app`
- **Host Instructions:** Click "Host Multiplayer Game"
- **Player Instructions:** Click "Join Multiplayer Game" and enter code
- **Or scan QR code** from host's screen!

## 🔄 Future Updates

**If using GitHub:**
- Just push changes: `git push`
- Netlify auto-deploys on every push

**If deployed manually:**
- Run `npm run build`
- Drag new `dist` folder to Netlify
- Or use `netlify deploy --prod`

## 🎉 You're Live!

Your Twilight Imperium tracker is now:
- ✅ Hosted on Netlify's CDN (fast worldwide)
- ✅ Using Supabase for real-time multiplayer
- ✅ No server costs (both on generous free tiers)
- ✅ No cold starts
- ✅ Can handle thousands of games per month

Share your URL and enjoy your games! 🎲🚀
