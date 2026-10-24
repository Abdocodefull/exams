import React from 'react';
import { QudratLogoEmblem } from './BrandLogo';

interface AppLoaderProps {
  title?: string;
  subtitle?: string;
  fullScreen?: boolean;
}

export const AppLoader: React.FC<AppLoaderProps> = ({
  title = 'جارٍ تحميل الاختبارات والأسئلة...',
  subtitle = 'يرجى الانتظار لحظات بينما نقوم بتجهيز البيانات وتنظيم الأقسام',
  fullScreen = false
}) => {
  return (
    <div
      dir="rtl"
      className={`${
        fullScreen
          ? 'fixed inset-0 z-50 bg-gradient-to-br from-[#fdf3e7] via-white to-[#f0f7ff]'
          : 'w-full min-h-[420px] bg-white/90 rounded-3xl border border-slate-200/80 shadow-sm'
      } flex flex-col items-center justify-center p-8 text-center select-none`}
    >
      {/* Animated Emblem Container */}
      <div className="relative flex items-center justify-center mb-6">
        {/* Outer rotating ring */}
        <div className="w-28 h-28 rounded-full border-4 border-amber-200 border-t-[#f59e0b] border-r-[#1777c5] animate-spin" />
        {/* Inner counter-rotating subtle ring */}
        <div
          className="absolute w-22 h-22 rounded-full border-2 border-dashed border-blue-200 animate-spin"
          style={{ animationDirection: 'reverse', animationDuration: '4s' }}
        />
        {/* Center Logo */}
        <div className="absolute inset-0 flex items-center justify-center">
          <QudratLogoEmblem size={64} />
        </div>
      </div>

      {/* Text Info */}
      <h3 className="text-xl sm:text-2xl font-black text-slate-900 font-['Cairo',sans-serif] mb-2">
        {title}
      </h3>
      <p className="text-xs sm:text-sm text-slate-500 font-medium max-w-md leading-relaxed mb-6">
        {subtitle}
      </p>

      {/* Progress Bar Animation */}
      <div className="w-64 sm:w-80 h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200/60 p-0.5">
        <div className="h-full bg-gradient-to-l from-[#1777c5] via-sky-500 to-amber-400 rounded-full animate-pulse w-4/5 mx-auto" />
      </div>
    </div>
  );
};

export const QuizzesSkeletonGrid: React.FC<{ count?: number }> = ({ count = 4 }) => {
  return (
    <div dir="rtl" className="space-y-5">
      <div className="flex items-center gap-3 bg-blue-50/70 border border-blue-200/80 px-4 py-3 rounded-2xl">
        <div className="w-5 h-5 rounded-full border-2 border-[#1777c5] border-t-transparent animate-spin flex-shrink-0" />
        <span className="text-xs sm:text-sm font-black text-[#1777c5] font-['Cairo',sans-serif]">
          جارٍ تحميل قائمة الاختبارات وإعداداتها...
        </span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={idx}
            className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4 animate-pulse"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2.5 flex-1">
                <div className="h-5 bg-slate-200 rounded-lg w-3/4" />
                <div className="h-3.5 bg-slate-100 rounded-lg w-11/12" />
              </div>
              <div className="h-8 w-20 bg-slate-100 rounded-xl" />
            </div>
            <div className="flex items-center gap-3 pt-2">
              <div className="h-6 w-24 bg-slate-100 rounded-lg" />
              <div className="h-6 w-24 bg-slate-100 rounded-lg" />
              <div className="h-6 w-20 bg-slate-100 rounded-lg" />
            </div>
            <div className="pt-4 border-t border-slate-100 flex items-center gap-2">
              <div className="h-10 flex-1 bg-slate-200 rounded-xl" />
              <div className="h-10 flex-1 bg-slate-100 rounded-xl" />
              <div className="h-10 w-10 bg-slate-100 rounded-xl" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const QuestionsSkeletonList: React.FC<{ count?: number }> = ({ count = 5 }) => {
  return (
    <div dir="rtl" className="space-y-4">
      <div className="flex items-center gap-3 bg-amber-50/80 border border-amber-200 px-4 py-3 rounded-2xl">
        <div className="w-5 h-5 rounded-full border-2 border-amber-600 border-t-transparent animate-spin flex-shrink-0" />
        <span className="text-xs sm:text-sm font-black text-amber-900 font-['Cairo',sans-serif]">
          جارٍ تحميل بنك الأسئلة والقطع الاستيعابية...
        </span>
      </div>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4 animate-pulse"
        >
          <div className="flex items-center justify-between">
            <div className="h-6 w-32 bg-slate-200 rounded-lg" />
            <div className="h-6 w-20 bg-slate-100 rounded-lg" />
          </div>
          <div className="h-5 bg-slate-200 rounded-lg w-2/3" />
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="h-11 bg-slate-100 rounded-xl" />
            <div className="h-11 bg-slate-100 rounded-xl" />
            <div className="h-11 bg-slate-100 rounded-xl" />
            <div className="h-11 bg-slate-100 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
};
