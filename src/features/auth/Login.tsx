import type React from "react";
import { useContext, useState } from "react";
import type { AuthRequest } from "../../types/auth";
import { authService } from "../../service/authService";
import { toast } from "react-toastify";
import { Link, useNavigate } from "react-router-dom";
import { AppContextProvider } from "../../context/appContext";
import { Mail, Lock, Eye, EyeOff, LogIn, Loader2 } from "lucide-react";
import { removeToken, setToken } from "../../utils/tokenManager";
import AuthLayout from "../../components/AuthLayout";
import { useSeo } from "../../lib/seo";
import { getApiErrorMessage } from "../../lib/apiError";

const Login: React.FC = () => {
    const [data, setData] = useState<AuthRequest>({
        email: "",
        password: "",
    });
    const [showPassword, setShowPassword] = useState<boolean>(false);
    const [loading, setLoading] = useState<boolean>(false);
    const context = useContext(AppContextProvider);
    const navigate = useNavigate();

    useSeo({
        title: "Sign In",
        description: "Sign in to khsocial to catch up with friends, share posts, and explore stories.",
        path: "/login",
        noindex: true,
    });

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setData((prev) => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            const response = await authService.login(data);
            if (response.success) {
                const token = response.data?.token;
                if (token) setToken(token);
                context?.setIsLoggedIn(true);
                context?.setUserProfile(response.data);
                toast.success("Welcome back!");
                navigate("/", { replace: true });
            } else {
                removeToken();
                toast.error(response.message || "Invalid email or password.");
            }
        } catch (err: unknown) {
            removeToken();
            toast.error(getApiErrorMessage(err, "Invalid email or password."));
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthLayout
            headlineKh="ចែករំលែករឿងរ៉ាវ និងភ្ជាប់ទំនាក់ទំនង"
            headlineEn="Welcome back to khsocial"
            subtitle="Catch up with friends, explore trending stories, and share your everyday moments in one vibrant community."
            illustrationAlt="Friends connecting on khsocial"
        >
            <div>
                {/* Form Header */}
                <div className="mb-7">
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                        ចូលគណនី
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                        Sign in to continue to your feed
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {/* Email */}
                    <div>
                        <label
                            htmlFor="login-email"
                            className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                        >
                            អ៊ីម៉ែល (Email)
                        </label>
                        <div className="relative">
                            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input
                                id="login-email"
                                type="email"
                                placeholder="name@example.com"
                                onChange={handleChange}
                                name="email"
                                value={data.email}
                                autoComplete="email"
                                required
                                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 transition-all text-sm"
                            />
                        </div>
                    </div>

                    {/* Password */}
                    <div>
                        <label
                            htmlFor="login-password"
                            className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                        >
                            ពាក្យសម្ងាត់ (Password)
                        </label>
                        <div className="relative">
                            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input
                                id="login-password"
                                type={showPassword ? "text" : "password"}
                                placeholder="••••••••"
                                onChange={handleChange}
                                name="password"
                                value={data.password}
                                autoComplete="current-password"
                                required
                                className="w-full pl-10 pr-11 py-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 transition-all text-sm"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                                aria-label={showPassword ? "Hide password" : "Show password"}
                            >
                                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                            </button>
                        </div>
                    </div>

                    {/* Submit */}
                    <button
                        disabled={loading}
                        type="submit"
                        className="btn w-full rounded-xl py-2.5 mt-3 text-sm font-semibold gap-2"
                    >
                        {loading ? (
                            <>
                                <Loader2 size={16} className="animate-spin" />
                                <span>កំពុងចូល...</span>
                            </>
                        ) : (
                            <>
                                <span>ចូលគណនី (Sign In)</span>
                                <LogIn size={16} />
                            </>
                        )}
                    </button>

                    {/* Register Link */}
                    <div className="text-center pt-5 border-t border-slate-100 dark:border-slate-800 mt-5">
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                            គ្មានគណនី?{" "}
                            <Link
                                to="/register"
                                className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 font-semibold transition-colors"
                            >
                                បង្កើតគណនី
                            </Link>
                        </p>
                    </div>
                </form>
            </div>
        </AuthLayout>
    );
};

export default Login;
