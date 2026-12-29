import type React from "react";
import { useEffect, useRef, useState } from "react";
import type { UserRequest } from "../../types/auth";
import { atuhService } from "../../service/authService";
import { toast } from "react-toastify";
import { Link, useNavigate } from "react-router-dom";
import defaultProfile from "../../../src/assets/default-profile.jpg";
import { User, Mail, Lock, Eye, EyeOff, Camera, UserPlus, Loader2 } from "lucide-react";

const Register: React.FC = () => {
    const [data, setData] = useState<UserRequest>({
        username: "",
        email: "",
        password: "",
    });
    const [showPassword, setShowPassword] = useState<boolean>(false);
    const [image, setImage] = useState<string>(defaultProfile);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const uploadImageRef = useRef<HTMLInputElement>(null);
    const [loading, setLoading] = useState<boolean>(false);
    const navigate = useNavigate();

    useEffect(() => {
        return () => {
            if (previewUrl) URL.revokeObjectURL(previewUrl);
        };
    }, [previewUrl]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setData((prev) => ({ ...prev, [name]: value }));
    };

    const handleUploadImage = () => {
        if (uploadImageRef.current?.files?.[0]) {
            const file = uploadImageRef.current.files[0];
            if (previewUrl) URL.revokeObjectURL(previewUrl);
            const cacheURL = URL.createObjectURL(file);
            setPreviewUrl(cacheURL);
            setImage(cacheURL);
        }
    };

    const handleRefToFileUpload = () => {
        uploadImageRef.current?.click();
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        const form = new FormData();
        form.append("username", data.username.trim());
        form.append("email", data.email.trim());
        if (uploadImageRef.current?.files?.[0]) {
            form.append("profile", uploadImageRef.current.files[0]);
        }
        form.append("password", data.password);

        try {
            const response = await atuhService.register(form);
            if (response.success) {
                toast.success("Account created! Please sign in.");
                navigate("/login");
            }
        } catch (err: any) {
            toast.error(
                err?.response?.data?.message || "Registration failed. Please check your information."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <section className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-slate-50 via-indigo-50/40 to-violet-50/50 p-4">
            <div className="w-full max-w-md bg-white border border-slate-200/80 rounded-2xl shadow-xl shadow-slate-200/50 p-8">
                {/* Brand Header */}
                <div className="text-center mb-6">
                    <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                        KH <span className="text-indigo-600">SOCIAL</span>
                    </h1>
                    <p className="text-sm font-medium text-slate-500 mt-1">
                        បង្កើតគណនីថ្មី · Create your account
                    </p>
                </div>

                {/* Profile Image Selector */}
                <div className="mb-6 flex justify-center">
                    <div className="relative group cursor-pointer" onClick={handleRefToFileUpload}>
                        <div className="w-24 h-24 rounded-full overflow-hidden ring-4 ring-indigo-50 border border-slate-200 bg-slate-100">
                            <img
                                src={image}
                                alt="Profile preview"
                                className="w-full h-full object-cover"
                            />
                        </div>
                        <div className="absolute inset-0 bg-slate-900/35 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                            <Camera className="w-6 h-6 text-white" />
                        </div>
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                handleRefToFileUpload();
                            }}
                            className="absolute bottom-0 right-0 p-2 bg-white hover:bg-indigo-50 text-indigo-600 rounded-full border border-slate-200 shadow-sm transition-colors"
                            aria-label="Upload profile photo"
                        >
                            <Camera size={14} />
                        </button>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <input
                        ref={uploadImageRef}
                        onChange={handleUploadImage}
                        type="file"
                        hidden
                        accept="image/*"
                    />

                    {/* Username */}
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1.5">
                            ឈ្មោះអ្នកប្រើ (Username)
                        </label>
                        <div className="relative">
                            <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input
                                type="text"
                                placeholder="johndoe"
                                onChange={handleChange}
                                name="username"
                                value={data.username}
                                required
                                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 transition-all text-sm"
                            />
                        </div>
                    </div>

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
                                <span>កំពុងបង្កើតគណនី...</span>
                            </>
                        ) : (
                            <>
                                <span>បង្កើតគណនីថ្មី (Sign Up)</span>
                                <UserPlus size={16} />
                            </>
                        )}
                    </button>

                    {/* Sign In Link */}
                    <div className="text-center pt-4 border-t border-slate-100 mt-4">
                        <p className="text-sm text-slate-500">
                            មានគណនីហើយ?{" "}
                            <Link
                                to="/login"
                                className="text-indigo-600 hover:text-indigo-700 font-semibold transition-colors"
                            >
                                ចូលគណនី
                            </Link>
                        </p>
                    </div>
                </form>
            </div>
        </section>
    );
};

export default Register;
