import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 
  import.meta.env.VITE_SUPABASE_URL || 
  'https://lbviiywhshnxjkpqkpur.supabase.co';

const SUPABASE_ANON_KEY = 
  import.meta.env.VITE_SUPABASE_ANON_KEY || 
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxidmlpeXdoc2hueGprcHFrcHVyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA3ODkxMTIsImV4cCI6MjEwNjM2NTExMn0.3WeKdTVRUvSln3NcqtBLx7Xx6BFqGvXU5POd6ACbyXA';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
