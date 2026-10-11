import { createClient, SupabaseClient } from '@supabase/supabase-js';

const LS_SUPABASE_URL = 'qudrat_custom_supabase_url';
const LS_SUPABASE_KEY = 'qudrat_custom_supabase_key';

export function readEnvVar(keys: string[]): string {
  if (typeof import.meta !== 'undefined' && import.meta.env) {
    for (const key of keys) {
      const val = (import.meta.env as any)[key];
      if (typeof val === 'string' && val.trim()) return val.trim();
    }
  }
  if (typeof process !== 'undefined' && process.env) {
    for (const key of keys) {
      const val = (process.env as any)[key];
      if (typeof val === 'string' && val.trim()) return val.trim();
    }
  }
  return '';
}

const DEFAULT_SUPABASE_URL = 'https://lbviiywhshnxjkpqkpur.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxidmlpeXdoc2hueGprcHFrcHVyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA3ODkxMTIsImV4cCI6MjEwNjM2NTExMn0.3WeKdTVRUvSln3NcqtBLx7Xx6BFqGvXU5POd6ACbyXA';

export function getSupabaseConfig(): { 
  url: string; 
  key: string; 
  isCustom: boolean; 
  isFromEnv: boolean; 
  envUrl: string; 
  envKey: string;
} {
  const envUrl = readEnvVar(['VITE_SUPABASE_URL', 'SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL']);
  const envKey = readEnvVar(['VITE_SUPABASE_ANON_KEY', 'SUPABASE_ANON_KEY', 'SUPABASE_KEY', 'NEXT_PUBLIC_SUPABASE_ANON_KEY']);

  try {
    const customUrl = localStorage.getItem(LS_SUPABASE_URL);
    const customKey = localStorage.getItem(LS_SUPABASE_KEY);
    if (customUrl && customKey) {
      return { 
        url: customUrl.trim(), 
        key: customKey.trim(), 
        isCustom: true, 
        isFromEnv: false, 
        envUrl, 
        envKey 
      };
    }
  } catch {
    // Ignore in non-browser
  }

  const finalUrl = envUrl || DEFAULT_SUPABASE_URL;
  const finalKey = envKey || DEFAULT_SUPABASE_ANON_KEY;

  return { 
    url: finalUrl, 
    key: finalKey, 
    isCustom: false, 
    isFromEnv: Boolean(envUrl && envKey), 
    envUrl, 
    envKey 
  };
}

export function getApiConfig(): {
  mode: 'supabase' | 'rest_api';
  apiUrl: string;
  supabaseUrl: string;
  isFromEnv: boolean;
} {
  const restUrl = readEnvVar(['VITE_API_URL', 'API_URL', 'VITE_API_BASE_URL', 'NEXT_PUBLIC_API_URL']);
  const explicitDataSource = readEnvVar(['VITE_DATA_SOURCE', 'DATA_SOURCE']).toLowerCase();
  const subConfig = getSupabaseConfig();

  const isRest = explicitDataSource === 'api' || (Boolean(restUrl) && explicitDataSource !== 'supabase');

  return {
    mode: isRest ? 'rest_api' : 'supabase',
    apiUrl: restUrl || '/api',
    supabaseUrl: subConfig.url,
    isFromEnv: isRest ? Boolean(restUrl) : subConfig.isFromEnv
  };
}

export let supabase: SupabaseClient = createClient(
  getSupabaseConfig().url,
  getSupabaseConfig().key
);

export function updateSupabaseClient(url: string, key: string) {
  try {
    localStorage.setItem(LS_SUPABASE_URL, url.trim());
    localStorage.setItem(LS_SUPABASE_KEY, key.trim());
  } catch (e) {
    console.error(e);
  }
  supabase = createClient(url.trim(), key.trim());
  return supabase;
}

export function resetSupabaseConfig() {
  try {
    localStorage.removeItem(LS_SUPABASE_URL);
    localStorage.removeItem(LS_SUPABASE_KEY);
  } catch (e) {
    console.error(e);
  }
  const config = getSupabaseConfig();
  supabase = createClient(config.url, config.key);
  return supabase;
}

export const SUPABASE_SQL_SCHEMA = `-- 1. إنشاء جدول الأسئلة
CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY,
  question_type TEXT,
  title TEXT,
  content TEXT,
  options JSONB,
  correct_answer TEXT,
  explanation TEXT,
  passage TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. إنشاء جدول الاختبارات
CREATE TABLE IF NOT EXISTS quizzes (
  id TEXT PRIMARY KEY,
  title TEXT,
  description TEXT,
  password TEXT,
  max_attempts INT DEFAULT 1,
  show_results_immediately BOOLEAN DEFAULT TRUE,
  results_released BOOLEAN DEFAULT TRUE,
  show_answer_immediately_on_select BOOLEAN DEFAULT FALSE,
  time_limit_minutes INT DEFAULT 15,
  question_ids JSONB,
  randomize_order BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. إنشاء جدول تسليمات الطلاب
CREATE TABLE IF NOT EXISTS submissions (
  id TEXT PRIMARY KEY,
  quiz_id TEXT,
  student_name TEXT,
  student_identifier TEXT,
  attempt_number INT DEFAULT 1,
  answers JSONB,
  score INT DEFAULT 0,
  total_questions INT DEFAULT 0,
  percentage INT DEFAULT 0,
  duration_seconds INT DEFAULT 0,
  released_to_student BOOLEAN DEFAULT TRUE,
  submitted_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. إنشاء جدول الإعدادات
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT
);

-- 5. تعطيل RLS لتتمكن جميع الأجهزة والطلاب من القراءة والكتابة بدون قيود
ALTER TABLE questions DISABLE ROW LEVEL SECURITY;
ALTER TABLE quizzes DISABLE ROW LEVEL SECURITY;
ALTER TABLE submissions DISABLE ROW LEVEL SECURITY;
ALTER TABLE settings DISABLE ROW LEVEL SECURITY;
`;

export async function testSupabaseConnection(customUrl?: string, customKey?: string): Promise<{
  connected: boolean;
  status: 'connected' | 'missing_tables' | 'rls_blocked' | 'error';
  statusText: string;
  details: string;
}> {
  const targetUrl = customUrl ? customUrl.trim() : getSupabaseConfig().url;
  const targetKey = customKey ? customKey.trim() : getSupabaseConfig().key;

  try {
    const testClient = createClient(targetUrl, targetKey);
    const { error } = await testClient.from('quizzes').select('id').limit(1);

    if (error) {
      const errStr = (error.message || '') + ' ' + (error.details || '');
      if (
        error.code === 'PGRST301' ||
        errStr.toLowerCase().includes('relation') ||
        errStr.toLowerCase().includes('does not exist') ||
        error.code === '42P01'
      ) {
        return {
          connected: true,
          status: 'missing_tables',
          statusText: 'المشروع متصل ولكن الجداول غير منشأة',
          details: 'تم الاتصال بالخادم بنجاح، لكن جداول قاعدة البيانات غير موجودة بعد. يرجى تشغيل كود SQL المرفق في الـ SQL Editor لإنشائها.'
        };
      }
      if (error.code === '42501' || errStr.toLowerCase().includes('row-level security') || errStr.toLowerCase().includes('permission denied')) {
        return {
          connected: true,
          status: 'rls_blocked',
          statusText: 'المشروع متصل ولكن RLS يمنع الوصول',
          details: 'يجب تعطيل RLS للجداول حتى يتمكن الطلاب والأجهزة المختلفة من حفظ وقراءة الاختبارات بحرية.'
        };
      }
      return {
        connected: false,
        status: 'error',
        statusText: 'تعذر الاتصال بـ Supabase',
        details: error.message || 'خطأ غير معروف في الاتصال'
      };
    }

    return {
      connected: true,
      status: 'connected',
      statusText: 'الاتصال السحابي يعمل بكفاءة 100%',
      details: 'قاعدة البيانات السحابية نشطة ومتصلة وجاهزة لمزامنة الاختبارات والطلاب بين جميع الأجهزة في الوقت الفعلي.'
    };
  } catch (e: any) {
    return {
      connected: false,
      status: 'error',
      statusText: 'تعذر الوصول إلى رابط Supabase',
      details: e?.message || 'تأكد من أن مشروع Supabase في وضع النشاط (Active) وليس متوقفاً (Paused) ومن صحة الرابط ومفتاح Anon.'
    };
  }
}
