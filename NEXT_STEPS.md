# Supabase Migration Checklist

## ✅ Completed Steps

1. **Supabase Project Created** ✅
   - Your credentials are configured in `.env`
   - URL: `https://sltpnxrgbxwffwbzupls.supabase.co`

2. **Code Migration Complete** ✅
   - All components updated to use Supabase
   - Production build successful (850 KB)
   - Dev server running on `http://localhost:5173`

## 🔄 Next: Run Database Schema

**You need to run the SQL schema in Supabase before testing multiplayer:**

1. Open your Supabase project: https://app.supabase.com/project/sltpnxrgbxwffwbzupls
2. Click **SQL Editor** in the left sidebar
3. Click **New Query**
4. Copy the entire contents of `supabase-schema.sql` (currently open in your editor!)
5. Paste into the SQL editor
6. Click **Run** or press Ctrl+Enter
7. You should see: "Success. No rows returned"

This creates 3 tables:
- `rooms` - Game rooms with codes
- `players` - Players in each room
- `game_states` - Current game state (JSON)

## 🧪 Testing Multiplayer (After Running Schema)

1. **Open http://localhost:5173**
2. Click **"Host Multiplayer Game"**
3. You should see:
   - Room code generated (6 characters)
   - QR code displayed
   - Waiting for players message

4. **Join from another device:**
   - Open another browser tab or use your phone
   - Go to http://localhost:5173
   - Click "Join Multiplayer Game"
   - Enter the room code
   - Select a faction
   - Click "Ready"

5. **Start the game:**
   - As host, click "Start Game" when all players are ready
   - The game should begin!

## 🚀 Deploy to Netlify (After Testing)

Once local testing works:

1. **Commit your changes:**
   ```bash
   git add .
   git commit -m "Migrated to Supabase multiplayer"
   git push
   ```

2. **Add environment variables in Netlify:**
   - Go to Netlify dashboard
   - Site settings → Environment variables
   - Add:
     - `VITE_SUPABASE_URL` = `https://sltpnxrgbxwffwbzupls.supabase.co`
       - `VITE_SUPABASE_ANON_KEY` = `<YOUR_SUPABASE_PUBLIC_ANON_KEY>`
       - Ensure that you do not expose your secret keys in public repositories.
       - Use environment variables to manage sensitive information securely.

3. **Trigger deploy:**
   - Go to Deploys tab
   - Click "Trigger deploy" → "Deploy site"

4. **Test live:**
   - Wait for deployment (1-2 minutes)
   - Open your live URL
   - Try creating and joining games from different devices/networks!

## 📦 Old Files You Can Delete

After everything is working, you can safely remove:
- `server/` folder (entire directory)
- `src/hooks/useMultiplayer.ts` (replaced by useSupabaseMultiplayer.ts)
- `MULTIPLAYER.md` (outdated - replaced by SUPABASE_SETUP.md)
- `QUICKSTART.md` (outdated - replaced by SUPABASE_SETUP.md)
- `DEMO.md` (outdated)

## 🐛 Troubleshooting

### "Failed to create room"
- Make sure you ran the SQL schema in Supabase (see above)
- Check browser console for errors
- Verify your Supabase URL and anon key are correct

### Room code shows but can't join
- Check that all 3 tables exist in Supabase (Database → Tables)
- Verify Row Level Security policies are enabled
- Check browser console on both host and joining device

### Dev server showing old version
- Hard refresh: Ctrl+Shift+R (Windows) or Cmd+Shift+R (Mac)
- Clear browser cache
- Close and restart dev server

---

**Next step: Run the SQL schema from `supabase-schema.sql` in your Supabase SQL Editor!**
