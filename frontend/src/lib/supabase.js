import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// Only used for Google sign-in. It's null when running locally without Supabase;
// email sign-in goes through the backend, so it still works.
const supabase = url && anonKey ? createClient(url, anonKey) : null

export default supabase
