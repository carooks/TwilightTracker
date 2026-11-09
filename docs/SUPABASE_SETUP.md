# Supabase Setup Guide for Twilight Imperium Tracker

This guide will help you set up Supabase for your multiplayer Twilight Imperium tracker.

## Step 1: Create a Supabase Account

1. Go to [https://supabase.com](https://supabase.com)
2. Click "Start your project" or "Sign Up"
3. Sign up with GitHub, GitLab, Google, or email

## Step 2: Create a New Project

1. Click "New Project" in your Supabase dashboard
2. Fill in the project details:
   - **Name**: `twilight-imperium-tracker` (or any name you prefer)
   - **Database Password**: Choose a strong password (save this!)
   - **Region**: Select the region closest to your users
   - **Pricing Plan**: Select "Free" (perfect for your game tracker)
3. Click "Create new project"
4. Wait 2-3 minutes for the project to provision

## Step 3: Set Up the Database Schema

1. In your Supabase project dashboard, click on the **SQL Editor** icon in the left sidebar
2. Click "New Query"
3. Copy the entire contents of `sql/supabase-schema.sql` from your project folder
4. Paste it into the SQL editor
5. Click "Run" (or press Cmd/Ctrl + Enter)
6. You should see: "Success. No rows returned"

This creates three tables:
- `rooms` - Stores game room information
- `players` - Stores player data for each room
- `game_states` - Stores the current game state as JSON

## Step 4: Get Your API Credentials

1. Click on the **Settings** icon (gear icon) in the left sidebar
2. Click on **API** in the settings menu
3. You'll see two important values:
   - **Project URL**: Something like `https://abcdefghijklm.supabase.co`
   - **anon/public key**: A long string starting with `eyJ...`

## Step 5: Configure Your App

1. In your project folder, create a new file called `.env` (copy from `.env.example`)
2. Add your Supabase credentials:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

Replace `your-project-id` and `your-anon-key-here` with your actual values from Step 4.

**Important**: 
- Make sure `.env` is in your `.gitignore` file (it already is!)
- Never commit your `.env` file to git
- The `.env.example` file is for reference only

## Step 6: Test Locally

1. Open a terminal in your project folder
2. Stop any running dev server (Ctrl+C)
3. Start the dev server again:
```bash
npm run dev
```

4. Open your browser to `http://localhost:5173`
5. Try creating a multiplayer game:
   - Click "Host Multiplayer Game"
   - You should see a room code and QR code
   - Open another browser tab/phone and join the room

## Step 7: Deploy to Netlify

Once your local testing works:

1. Make sure all changes are committed to git:
```bash
git add .
git commit -m "Migrated to Supabase multiplayer"
git push
```

2. In Netlify dashboard:
   - Go to "Site configuration" → "Environment variables"
   - Add two variables:
     - `VITE_SUPABASE_URL` = your Supabase URL
     - `VITE_SUPABASE_ANON_KEY` = your Supabase anon key
   - Click "Save"

3. Trigger a new deploy:
   - Go to "Deploys"
   - Click "Trigger deploy" → "Deploy site"

4. Wait for deployment to complete (1-2 minutes)

5. Test your live site - multiplayer should work from anywhere!

## What You Get with Supabase Free Tier

✅ **Database**: 500MB storage (way more than you'll need)
✅ **Bandwidth**: 2GB per month (handles thousands of games)
✅ **Realtime**: Unlimited connections, 10 messages per second
✅ **API Requests**: Unlimited
✅ **No Cold Starts**: Your backend is always running
✅ **50,000 Monthly Active Users**: More than enough for your game group

## Troubleshooting

### "Supabase credentials not found"
- Make sure your `.env` file exists in the project root
- Check that variable names start with `VITE_`
- Restart your dev server after creating/editing `.env`

### Players can't join rooms
- Check the browser console for errors
- Verify your Supabase URL and key are correct
- Make sure you ran the SQL schema in Step 3

### Room not found
- Rooms automatically expire after 4 hours
- The host needs to create a new room

### Game state not syncing
- Check your internet connection
- Open browser DevTools → Network tab
- Look for WebSocket errors (should see `wss://` connections)

## Migration from Old Server

Your old `server/` folder is no longer needed! Supabase replaces:
- Express server (HTTP endpoints)
- WebSocket server (real-time sync)
- Room management code
- All backend infrastructure

You can safely delete the `server/` folder or keep it as a backup.

## Next Steps

- Share your deployed URL with friends
- Create a bookmarkable link for easy access
- Consider adding game history/statistics with Supabase database
- Explore Supabase Auth if you want user accounts

## Support

Supabase has excellent documentation:
- [Supabase Docs](https://supabase.com/docs)
- [Realtime Guide](https://supabase.com/docs/guides/realtime)
- [JavaScript Client](https://supabase.com/docs/reference/javascript/introduction)

Need help? Check the Supabase Discord or GitHub discussions!
