import React, { useState, useEffect } from 'react';
import { 
  Cloud, 
  CheckCircle, 
  AlertTriangle, 
  RefreshCw, 
  Copy, 
  Check, 
  ExternalLink, 
  Database, 
  UploadCloud, 
  X,
  Server
} from 'lucide-react';
import { 
  getSupabaseConfig, 
  updateSupabaseClient, 
  resetSupabaseConfig, 
  testSupabaseConnection, 
  SUPABASE_SQL_SCHEMA 
} from '../lib/supabase';
import { api } from '../services/api';

interface CloudSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSyncCompleted?: () => void;
}

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  isOpen,
  onClose,
  onSyncCompleted
}) => {
  const [config, setConfig] = useState(getSupabaseConfig());
  const [urlInput, setUrlInput] = useState(config.url);
  const [keyInput, setKeyInput] = useState(config.key);
  
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    connected: boolean;
    status: 'connected' | 'missing_tables' | 'rls_blocked' | 'error';
    statusText: string;
    details: string;
  } | null>(null);

  const [copiedSql, setCopiedSql] = useState(false);
  const [isSyncingData, setIsSyncingData] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      const current = getSupabaseConfig();
      setConfig(current);
      setUrlInput(current.url);
      setKeyInput(current.key);
      handleTest(current.url, current.key);
    }
  }, [isOpen]);

  const handleTest = async (testUrl?: string, testKey?: string) => {
    setIsTesting(true);
    setTestResult(null);
    setSyncMessage(null);
    try {
      const res = await testSupabaseConnection(testUrl || urlInput, testKey || keyInput);
      setTestResult(res);
    } finally {
      setIsTesting(false);
    }
  };

  const handleSaveConfig = async () => {
    updateSupabaseClient(urlInput.trim(), keyInput.trim());
    setConfig(getSupabaseConfig());
    await handleTest(urlInput.trim(), keyInput.trim());
  };

  const handleReset = async () => {
    resetSupabaseConfig();
    const current = getSupabaseConfig();
    setConfig(current);
    setUrlInput(current.url);
    setKeyInput(current.key);
    await handleTest(current.url, current.key);
  };

  const handleCopySql = () => {
    navigator.clipboard.writeText(SUPABASE_SQL_SCHEMA);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 3000);
  };

  const handlePushData = async () => {
    setIsSyncingData(true);
    setSyncMessage(null);
    try {
      const res = await api.pushLocalDataToCloud();
      setSyncMessage(res.message);
      if (res.success && onSyncCompleted) {
        onSyncCompleted();
      }
    } finally {
      setIsSyncingData(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm overflow-y-auto" dir="rtl">
      <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-[#1777c5] to-[#0f548f] text-white p-6 relative">
          <button 
            onClick={onClose}
            className="absolute top-5 left-5 p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          
          <div className="flex items-center gap-3">
            <div className="p-3 bg-white/20 rounded-2xl backdrop-blur-md">
              <Cloud className="w-7 h-7 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-black font-['Cairo',sans-serif]">الربط السحابي والمزامنة الفورية (Supabase)</h2>
              <p className="text-xs text-blue-100 font-medium mt-0.5">
                ربط جميع الأجهزة والطلاب بقاعدة بيانات سحابية موحدة مشتركة
              </p>
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          
          {/* Explanation Box: How it works across 2 devices */}
          <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-4 text-xs text-blue-900 leading-relaxed space-y-2">
            <div className="font-bold text-sm flex items-center gap-1.5 text-blue-950">
              <Database className="w-4 h-4 text-blue-700" />
              <span>كيف يصل مستخدمان من جهازين مختلفين لنفس الاختبارات والنتائج؟</span>
            </div>
            <p>
              1. <strong>المعلم (جهاز 1):</strong> ينشئ الاختبار، فيُرسل فوراً إلى جدول <code>quizzes</code> السحابي في Supabase.
            </p>
            <p>
              2. <strong>الطالب (جهاز 2 / هاتف):</strong> يفتح رابط الاختبار في أي مكان بالعالم، فيقرأ الاختبار مباشرة من السحابة.
            </p>
            <p>
              3. <strong>تسليم الإجابات:</strong> تُرْسَل إجابات الطالب إلى جدول <code>submissions</code> السحابي، فيراها المعلم فوراً في لوحته!
            </p>
          </div>

          {/* Connection Status Banner */}
          <div className="rounded-2xl border p-4 transition-all">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className={`w-3.5 h-3.5 rounded-full ${
                  isTesting ? 'bg-amber-400 animate-ping' :
                  testResult?.status === 'connected' ? 'bg-emerald-500 shadow-sm shadow-emerald-500/50' :
                  testResult?.status === 'missing_tables' ? 'bg-amber-500' :
                  'bg-rose-500'
                }`} />
                <div>
                  <h4 className="text-sm font-black text-slate-900">
                    {isTesting ? 'جاري فحص الاتصال السحابي...' :
                     testResult ? testResult.statusText : 'فحص الاتصال...'}
                  </h4>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {testResult?.details || 'يتم التحقق من إمكانية الوصول إلى خادم Supabase وجداول البيانات.'}
                  </p>
                </div>
              </div>

              <button
                onClick={() => handleTest()}
                disabled={isTesting}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isTesting ? 'animate-spin' : ''}`} />
                <span>إعادة الفحص</span>
              </button>
            </div>
          </div>

          {/* Action Step 1: SQL Schema Setup if tables are missing or not run */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h4 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                  <Server className="w-4 h-4 text-slate-700" />
                  <span>خطوة 1: كود إنشاء الجداول والصلاحيات (SQL Schema)</span>
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  انسخ هذا الكود والصقه داخل <strong>SQL Editor</strong> في لوحة تحكم Supabase ثم اضغط <strong>RUN</strong>.
                </p>
              </div>

              <button
                onClick={handleCopySql}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
              >
                {copiedSql ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>تم النسخ بنجاح!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>نسخ كود SQL الكامل</span>
                  </>
                )}
              </button>
            </div>

            <pre className="bg-slate-900 text-emerald-400 p-3 rounded-xl text-[11px] font-mono overflow-x-auto max-h-36 dir-ltr text-left border border-slate-800">
              {SUPABASE_SQL_SCHEMA}
            </pre>
          </div>

          {/* Action Step 2: Supabase Credentials */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <h4 className="text-xs font-black text-slate-900">
                  بيانات الاتصال ومفاتيح الـ API (المحددة في .env)
                </h4>
                {config.isFromEnv && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-300">
                    ✨ محملة من ملف .env
                  </span>
                )}
              </div>
              <a 
                href="https://supabase.com/dashboard" 
                target="_blank" 
                rel="noreferrer"
                className="text-[11px] text-blue-600 hover:text-blue-800 font-bold flex items-center gap-1"
              >
                <span>فتح لوحة Supabase</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="p-3 bg-blue-50/50 rounded-xl border border-blue-100 text-[11px] text-slate-700 leading-relaxed">
              💡 <strong>للنشر على Vercel أو الخوادم السحابية:</strong> يمكنك إضافة هذه المفاتيح في إعدادات البيئة (Environment Variables):
              <div className="mt-1 font-mono text-[10px] bg-slate-900 text-emerald-300 p-2 rounded-lg dir-ltr text-left overflow-x-auto">
                <div>VITE_SUPABASE_URL="https://lbviiywhshnxjkpqkpur.supabase.co"</div>
                <div>VITE_SUPABASE_ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."</div>
              </div>
            </div>

            <div className="space-y-2">
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">
                  Project URL (VITE_SUPABASE_URL)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={urlInput}
                  onChange={e => setUrlInput(e.target.value)}
                  placeholder="https://xyzcompany.supabase.co"
                  className="w-full text-xs font-mono p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">
                  Anon Public Key (VITE_SUPABASE_ANON_KEY)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={keyInput}
                  onChange={e => setKeyInput(e.target.value)}
                  placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                  className="w-full text-xs font-mono p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={handleReset}
                className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 font-bold cursor-pointer"
              >
                استعادة الافتراضي
              </button>
              <button
                onClick={handleSaveConfig}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-black rounded-xl transition shadow cursor-pointer"
              >
                حفظ واختبار الربط
              </button>
            </div>
          </div>

          {/* Action Step 3: Push Local Questions/Quizzes to Supabase */}
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center justify-between flex-wrap gap-3">
            <div>
              <h4 className="text-xs font-black text-emerald-950 flex items-center gap-1.5">
                <UploadCloud className="w-4 h-4 text-emerald-700" />
                <span>رفع ومزامنة البيانات الحالية إلى السحابة</span>
              </h4>
              <p className="text-[11px] text-emerald-800 mt-0.5">
                إذا أنشأت اختبارات أو أسئلة محلياً، اضغط هنا لرفعها فوراً لقاعدة البيانات السحابية ليراها جميع الطلاب.
              </p>
            </div>

            <button
              onClick={handlePushData}
              disabled={isSyncingData || testResult?.status !== 'connected'}
              className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-black transition shadow cursor-pointer"
            >
              <UploadCloud className={`w-3.5 h-3.5 ${isSyncingData ? 'animate-bounce' : ''}`} />
              <span>{isSyncingData ? 'جاري الرفع...' : 'مزامنة البيانات الآن 🚀'}</span>
            </button>
          </div>

          {syncMessage && (
            <div className="p-3 rounded-xl bg-slate-900 text-white text-xs font-bold text-center">
              {syncMessage}
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="bg-slate-50 border-t border-slate-100 p-4 flex items-center justify-between">
          <span className="text-[11px] text-slate-500 font-medium">
            تضمن المزامنة السحابية عمل الروابط للطلاب على مدار 24/7
          </span>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-black rounded-xl transition cursor-pointer"
          >
            إغلاق
          </button>
        </div>

      </div>
    </div>
  );
};
