import type React from "react";
import { useContext, useState } from "react";
import type { AuthRequest } from "../../types/auth";
import { atuhService } from "../../service/authService";
import { toast } from "react-toastify";
import { Link, useNavigate } from "react-router-dom";
import { AppContextProvider } from "../../context/AppContext";
import { Mail, Lock, Eye, EyeOff, LogIn, Loader2 } from "lucide-react";
import { removeToken, setToken } from "../../utils/tokenManager";

const Login: React.FC = () => {
    const [data, setData] = useState<AuthRequest>({
        email: "",
        password: "",
    });
    const [showPassword, setShowPassword] = useState<boolean>(false);
    const [loading, setLoading] = useState<boolean>(false);
    const context = useContext(AppContextProvider);
    const navigate = useNavigate();

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setData((prev) => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            const response = await atuhService.login(data);
            if (response.success) {
                const token = response.data?.token;
                if (token) setToken(token);
                context?.setIsLoggedIn(true);
                context?.setUserProfile(response.data);
                toast.success("Welcome back!");
                navigate("/");
            }
        } catch (err: any) {
            removeToken();
            toast.error(err?.response?.data?.message || "Invalid email or password.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <section className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-slate-50 via-indigo-50/40 to-violet-50/50 p-4">
            <div className="w-full max-w-md bg-white border border-slate-200/80 rounded-2xl shadow-xl shadow-slate-200/50 p-8">
                {/* Brand Header */}
                <div className="text-center mb-8">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center text-white font-bold text-lg shadow-md shadow-indigo-200 mx-auto mb-4">
                        KH
                    </div>
                    <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                        KH <span className="text-indigo-600">SOCIAL</span>
                    </h1>
                    <p className="text-sm font-medium text-slate-500 mt-1.5">
                        សូមស្វាគមន៍ត្រឡប់មកវិញ · Sign in to your account
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {/* Email */}
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1.5">
                            អ៊ីម៉ែល (Email)
                        </label>
                        <div className="relative">
                            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input
                                type="email"
                                placeholder="name@example.com"
                                onChange={handleChange}
                                name="email"
                                value={data.email}
                                required
                                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 transition-all text-sm"
                            />
                        </div>
                    </div>

                    {/* Password */}
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1.5">
                            ពាក្យសម្ងាត់ (Password)
                        </label>
                        <div className="relative">
                            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input
                                type={showPassword ? "text" : "password"}
                                placeholder="••••••••"
                                onChange={handleChange}
                                name="password"
                                value={data.password}
                                required
                                className="w-full pl-10 pr-11 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 transition-all text-sm"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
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
                        className="btn w-full py-2.5 mt-2 text-sm font-semibold gap-2"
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
                    <div className="text-center pt-5 border-t border-slate-100 mt-5">
                        <p className="text-sm text-slate-500">
                            គ្មានគណនី?{" "}
                            <Link
                                to="/register"
                                className="text-indigo-600 hover:text-indigo-700 font-semibold transition-colors"
                            >
                                បង្កើតគណនី
                            </Link>
                        </p>
                    </div>
                </form>
            </div>
        </section>
    );
};

export default Login;
