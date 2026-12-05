// Runtime settings for a prebuilt (drag-and-drop) deploy.
// Fill these in to turn on online rooms, login and saved stats. Leave them empty
// if the site is built by Netlify with VITE_SUPABASE_* environment variables.
// Use the PUBLIC anon/publishable key only, never a secret or service_role key.
window.TT_CONFIG = {
  SUPABASE_URL: "",       // e.g. "https://abcd1234.supabase.co"
  SUPABASE_ANON_KEY: "",  // Supabase → Project Settings → API → anon public key
};
