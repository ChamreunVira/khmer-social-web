import React, { useState } from "react";
import { Heart, MessageCircle, Sparkles, Users } from "lucide-react";
import BrandLogo, { BrandMark } from "./BrandLogo";
import authIllustration from "../assets/auth-illustration.jpg";

interface AuthLayoutProps {
    children: React.ReactNode;
    headlineKh: string;
    headlineEn: string;
    subtitle: string;
    illustrationUrl?: string;
    illustrationAlt?: string;
}

const DEFAULT_ILLUSTRATION = authIllustration;

const AuthLayout: React.FC<AuthLayoutProps> = ({
    children,
    headlineKh,
    headlineEn,
    subtitle,
    illustrationUrl = DEFAULT_ILLUSTRATION,
    illustrationAlt = "People connecting on khsocial",
}) => {
    const [imgFailed, setImgFailed] = useState(false);

    return (
        <section className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-slate-100 via-indigo-50/50 to-violet-50/60 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950/30 p-4 sm:p-6 lg:p-10">
            <div className="w-full max-w-5xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl shadow-slate-300/40 dark:shadow-black/40 border border-slate-200/80 dark:border-slate-800 overflow-hidden grid grid-cols-1 lg:grid-cols-2">
                {/* Left Side: Illustration Image */}
                <aside className="hidden lg:flex relative overflow-hidden bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 text-white p-10 flex-col justify-between">
                    {/* Ambient glow */}
                    <div
                        className="pointer-events-none absolute -top-20 -left-20 w-72 h-72 rounded-full bg-white/10 blur-3xl"
                        aria-hidden="true"
                    />
                    <div
                        className="pointer-events-none absolute -bottom-24 -right-16 w-80 h-80 rounded-full bg-fuchsia-400/20 blur-3xl"
                        aria-hidden="true"
                    />
                    <div
                        className="pointer-events-none absolute inset-0 opacity-[0.07]"
                        style={{
                            backgroundImage:
                                "radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)",
                            backgroundSize: "24px 24px",
                        }}
                        aria-hidden="true"
                    />

                    {/* Brand Top */}
                    <div className="relative z-10 flex items-center justify-between">
                        <span className="inline-flex items-center gap-2.5 select-none">
                            <BrandMark size={34} className="ring-2 ring-white/25 rounded-[9px]" />
                            <span className="text-xl font-bold tracking-tight text-white leading-none">
                                kh<span className="text-indigo-200">social</span>
                            </span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-medium text-indigo-100 backdrop-blur-sm">
                            <Sparkles size={11} className="text-emerald-300" />
                            Community
                        </span>
                    </div>

                    {/* Center Illustration */}
                    <div className="relative z-10 flex flex-col items-center text-center my-8">
                        <div className="w-full max-w-sm aspect-[4/3] mb-6 rounded-2xl bg-indigo-900/30 border border-white/20 overflow-hidden flex items-center justify-center shadow-2xl shadow-indigo-950/35">
                            {!imgFailed ? (
                                <img
                                    src={illustrationUrl}
                                    alt={illustrationAlt}
                                    onError={() => setImgFailed(true)}
                                    className="w-full h-full object-cover"
                                />
                            ) : (
                                <div className="flex flex-col items-center justify-center gap-3 text-indigo-100">
                                    <div className="flex items-center gap-3">
                                        <span className="p-3.5 rounded-2xl bg-white/15 border border-white/20">
                                            <Users size={26} />
                                        </span>
                                        <span className="p-3.5 rounded-2xl bg-white/20 border border-white/25 -translate-y-1.5">
                                            <MessageCircle size={26} />
                                        </span>
                                        <span className="p-3.5 rounded-2xl bg-white/15 border border-white/20">
                                            <Heart size={26} />
                                        </span>
                                    </div>
                                    <p className="text-xs font-medium text-indigo-100/90">
                                        Connect · Share · Inspire
                                    </p>
                                </div>
                            )}
                        </div>

                        <h2 className="text-xl font-bold tracking-tight leading-snug">
                            {headlineKh}
                        </h2>
                        <p className="text-sm font-semibold text-indigo-100 mt-1">
                            {headlineEn}
                        </p>
                        <p className="text-xs text-indigo-100/80 mt-2.5 leading-relaxed max-w-xs">
                            {subtitle}
                        </p>
                    </div>

                    {/* Footer Pills */}
                    <div className="relative z-10 flex items-center justify-between text-[11px] text-indigo-200/85">
                        <span>© {new Date().getFullYear()} khsocial</span>
                        <span>Share moments together</span>
                    </div>
                </aside>

                {/* Right Side: Form */}
                <main className="flex flex-col justify-center p-6 sm:p-10 lg:p-11">
                    {/* Mobile Brand Header */}
                    <div className="lg:hidden mb-6 flex justify-center">
                        <BrandLogo size="lg" />
                    </div>

                    <div className="w-full max-w-sm mx-auto">{children}</div>
                </main>
            </div>
        </section>
    );
};

export default AuthLayout;
