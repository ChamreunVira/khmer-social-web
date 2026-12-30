import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { UserRequest } from "../../types/auth";
import { atuhService } from "../../service/authService";
import { toast } from "react-toastify";
import { Link, useNavigate } from "react-router-dom";
import defaultProfile from "../../../src/assets/default-profile.jpg";
import {
    AlertCircle,
    Camera,
    CheckCircle2,
    Eye,
    EyeOff,
    Loader2,
    Lock,
    Mail,
    Trash2,
    User,
    UserPlus,
} from "lucide-react";
import AuthLayout from "../../components/AuthLayout";
import { useSeo } from "../../lib/seo";
import { optimizeProfileImage } from "../../lib/mediaOptimizer";

interface RegisterFormState extends UserRequest {
    confirmPassword: string;
}

type FieldName = keyof RegisterFormState;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB after optimization
const MAX_RAW_IMAGE_SIZE = 20 * 1024 * 1024; // 20 MB before optimization

const getPasswordStrength = (password: string) => {
    if (!password) return { score: 0, label: "", barClass: "bg-slate-200 dark:bg-slate-700", textClass: "" };
    let score = 0;
    if (password.length >= 6) score += 1;
    if (password.length >= 10) score += 1;
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
    if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 1;

    if (score <= 1) return { score: 1, label: "Weak — try adding more characters", barClass: "bg-rose-400", textClass: "text-rose-500" };
    if (score === 2) return { score: 2, label: "Fair — a number or capital makes it stronger", barClass: "bg-amber-400", textClass: "text-amber-600 dark:text-amber-400" };
    if (score === 3) return { score: 3, label: "Good password", barClass: "bg-indigo-500", textClass: "text-indigo-600 dark:text-indigo-400" };
    return { score: 4, label: "Strong password!", barClass: "bg-emerald-500", textClass: "text-emerald-600 dark:text-emerald-400" };
};

const validateField = (field: FieldName, values: RegisterFormState): string => {
    switch (field) {
        case "username": {
            const v = values.username.trim();
            if (!v) return "Please choose a username so friends can recognize you.";
            if (v.length < 3) return "Almost there — usernames need at least 3 characters.";
            if (v.length > 30) return "Let's keep your username under 30 characters.";
            return "";
        }
        case "email": {
            const v = values.email.trim();
            if (!v) return "We'll need your email address to set up your account.";
            if (!EMAIL_REGEX.test(v)) return "That doesn't look like a valid email yet (e.g. you@example.com).";
            return "";
        }
        case "password": {
            if (!values.password) return "Please create a password to keep your account safe.";
            if (values.password.length < 6) return "Please use at least 6 characters for your password.";
            return "";
        }
        case "confirmPassword": {
            if (!values.confirmPassword) return "Please re-type your password to confirm it.";
            if (values.confirmPassword !== values.password) return "Oops, these passwords don't match yet.";
            return "";
        }
    }
};

const Register: React.FC = () => {
    const [data, setData] = useState<RegisterFormState>({
        username: "",
        email: "",
        password: "",
        confirmPassword: "",
    });
    const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
    const [submitAttempted, setSubmitAttempted] = useState(false);
    const [serverError, setServerError] = useState("");
    const [photoError, setPhotoError] = useState("");
    const [optimizingPhoto, setOptimizingPhoto] = useState(false);

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const uploadImageRef = useRef<HTMLInputElement>(null);
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    useSeo({
        title: "Create Account",
        description: "Join khsocial to share posts, stories, photos, and connect with friends.",
        path: "/register",
        noindex: true,
    });

    useEffect(() => {
        return () => {
            if (previewUrl) URL.revokeObjectURL(previewUrl);
        };
    }, [previewUrl]);

    const errors = useMemo<Record<FieldName, string>>(
        () => ({
            username: validateField("username", data),
            email: validateField("email", data),
            password: validateField("password", data),
            confirmPassword: validateField("confirmPassword", data),
        }),
        [data]
    );

    const passwordStrength = useMemo(() => getPasswordStrength(data.password), [data.password]);

    const shouldShowError = (field: FieldName) =>
        Boolean((touched[field] || submitAttempted) && errors[field]);

    const isFieldValid = (field: FieldName) =>
        Boolean(touched[field] && !errors[field] && data[field].trim().length > 0);

    const getInputClass = (field: FieldName, hasRightAddon = false) => {
        const showErr = shouldShowError(field);
        const valid = isFieldValid(field);
        const rightPad = hasRightAddon ? "pr-11" : valid ? "pr-10" : "pr-4";
        return `w-full pl-10 ${rightPad} py-2.5 bg-slate-50 dark:bg-slate-800/70 border rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-4 transition-all text-sm ${
            showErr
                ? "border-rose-400 dark:border-rose-500 focus:border-rose-500 focus:ring-rose-500/10"
                : valid
                ? "border-emerald-400/80 dark:border-emerald-500/70 focus:border-emerald-500 focus:ring-emerald-500/10"
                : "border-slate-200 dark:border-slate-700 focus:border-indigo-400 focus:ring-indigo-500/10"
        }`;
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setData((prev) => ({ ...prev, [name]: value }));
        if (serverError) setServerError("");
    };

    const handleBlur = (field: FieldName) => {
        setTouched((prev) => ({ ...prev, [field]: true }));
    };

    const handleUploadImage = async () => {
        const file = uploadImageRef.current?.files?.[0];
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            setPhotoError("Please choose an image file (JPG, PNG, or WebP).");
            if (uploadImageRef.current) uploadImageRef.current.value = "";
            return;
        }
        if (file.size > MAX_RAW_IMAGE_SIZE) {
            setPhotoError("That image is a bit large — please pick one under 20 MB.");
            if (uploadImageRef.current) uploadImageRef.current.value = "";
            return;
        }

        setPhotoError("");
        setOptimizingPhoto(true);
        try {
            const optimized = await optimizeProfileImage(file);
            if (optimized.size > MAX_IMAGE_SIZE) {
                setPhotoError("That image is still too large — please pick a smaller one.");
                return;
            }
            if (previewUrl) URL.revokeObjectURL(previewUrl);
            setSelectedFile(optimized);
            setPreviewUrl(URL.createObjectURL(optimized));
        } catch {
            setPhotoError("Could not process that image. Please try another one.");
        } finally {
            setOptimizingPhoto(false);
            if (uploadImageRef.current) uploadImageRef.current.value = "";
        }
    };

    const handleRemovePhoto = () => {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
        setSelectedFile(null);
        setPhotoError("");
        if (uploadImageRef.current) uploadImageRef.current.value = "";
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitAttempted(true);
        setServerError("");

        const firstInvalid = (["username", "email", "password", "confirmPassword"] as FieldName[]).find(
            (field) => errors[field]
        );
        if (firstInvalid) {
            document.getElementById(`register-${firstInvalid}`)?.focus();
            return;
        }
        if (optimizingPhoto) {
            toast.info("Please wait a moment while your photo is optimized.");
            return;
        }

        setLoading(true);
        const form = new FormData();
        form.append("username", data.username.trim());
        form.append("email", data.email.trim());
        form.append("password", data.password);
        if (selectedFile) {
            form.append("profile", selectedFile);
        }

        try {
            const response = await atuhService.register(form);
            if (response.success) {
                toast.success("Account created! Welcome aboard — please sign in.");
                navigate("/login");
            }
        } catch (err: any) {
            const message =
                err?.response?.data?.message ||
                "We couldn't create your account right now. Please double-check your details and try again.";
            setServerError(message);
            toast.error(message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthLayout
            headlineKh="ចូលរួមសហគមន៍ខ្មែរសង្គម"
            headlineEn="Join the khsocial community"
            subtitle="Create your profile in seconds, share photos and stories, and connect with friends across Cambodia and beyond."
            illustrationAlt="Join khsocial illustration"
        >
            <div>
                {/* Header */}
                <div className="mb-5">
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                        បង្កើតគណនីថ្មី
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                        We're excited to have you! Fill in your details below.
                    </p>
                </div>

                {/* Friendly Server Error Banner */}
                {serverError && (
                    <div
                        role="alert"
                        className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 text-xs leading-relaxed"
                    >
                        <AlertCircle size={15} className="shrink-0 mt-0.5" />
                        <span>{serverError}</span>
                    </div>
                )}

                {/* Profile Photo Picker */}
                <div className="mb-4">
                    <div className="flex items-center gap-3.5 p-2.5 rounded-xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70">
                        <div
                            onClick={() => uploadImageRef.current?.click()}
                            className="relative group cursor-pointer shrink-0"
                        >
                            <div className="w-14 h-14 rounded-full overflow-hidden ring-2 ring-indigo-100 dark:ring-indigo-900/70 border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                                <img
                                    src={previewUrl || defaultProfile}
                                    alt="Profile preview"
                                    className="w-full h-full object-cover"
                                />
                            </div>
                            <div className="absolute inset-0 bg-slate-900/40 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                <Camera className="w-4 h-4 text-white" />
                            </div>
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                                Profile photo <span className="font-normal text-slate-400">(optional)</span>
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                JPG, PNG or WebP · max 5 MB
                            </p>
                            <div className="flex items-center gap-3 mt-1">
                                <button
                                    type="button"
                                    onClick={() => uploadImageRef.current?.click()}
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors"
                                >
                                    <Camera size={12} />
                                    {previewUrl ? "Change" : "Upload photo"}
                                </button>
                                {previewUrl && (
                                    <button
                                        type="button"
                                        onClick={handleRemovePhoto}
                                        className="inline-flex items-center gap-1 text-xs font-medium text-rose-500 hover:text-rose-600 transition-colors"
                                    >
                                        <Trash2 size={12} />
                                        Remove
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                    {photoError && (
                        <p className="flex items-center gap-1.5 text-xs text-rose-500 mt-1.5 px-0.5">
                            <AlertCircle size={12} className="shrink-0" />
                            <span>{photoError}</span>
                        </p>
                    )}
                </div>

                <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
                    <input
                        ref={uploadImageRef}
                        onChange={handleUploadImage}
                        type="file"
                        hidden
                        accept="image/*"
                    />

                    {/* Username */}
                    <div>
                        <label
                            htmlFor="register-username"
                            className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                        >
                            ឈ្មោះអ្នកប្រើ (Username)
                        </label>
                        <div className="relative">
                            <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input
                                id="register-username"
                                type="text"
                                name="username"
                                value={data.username}
                                onChange={handleChange}
                                onBlur={() => handleBlur("username")}
                                placeholder="e.g. sokha_dev"
                                autoComplete="username"
                                aria-invalid={shouldShowError("username")}
                                className={getInputClass("username")}
                            />
                            {isFieldValid("username") && (
                                <CheckCircle2
                                    size={16}
                                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-emerald-500"
                                />
                            )}
                        </div>
                        {shouldShowError("username") && (
                            <p className="flex items-center gap-1.5 text-xs text-rose-500 mt-1 px-0.5">
                                <AlertCircle size={12} className="shrink-0" />
                                <span>{errors.username}</span>
                            </p>
                        )}
                    </div>

                    {/* Email */}
                    <div>
                        <label
                            htmlFor="register-email"
                            className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                        >
                            អ៊ីម៉ែល (Email)
                        </label>
                        <div className="relative">
                            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input
                                id="register-email"
                                type="email"
                                name="email"
                                value={data.email}
                                onChange={handleChange}
                                onBlur={() => handleBlur("email")}
                                placeholder="you@example.com"
                                autoComplete="email"
                                aria-invalid={shouldShowError("email")}
                                className={getInputClass("email")}
                            />
                            {isFieldValid("email") && (
                                <CheckCircle2
                                    size={16}
                                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-emerald-500"
                                />
                            )}
                        </div>
                        {shouldShowError("email") && (
                            <p className="flex items-center gap-1.5 text-xs text-rose-500 mt-1 px-0.5">
                                <AlertCircle size={12} className="shrink-0" />
                                <span>{errors.email}</span>
                            </p>
                        )}
                    </div>

                    {/* Password */}
                    <div>
                        <label
                            htmlFor="register-password"
                            className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                        >
                            ពាក្យសម្ងាត់ (Password)
                        </label>
                        <div className="relative">
                            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input
                                id="register-password"
                                type={showPassword ? "text" : "password"}
                                name="password"
                                value={data.password}
                                onChange={handleChange}
                                onBlur={() => handleBlur("password")}
                                placeholder="At least 6 characters"
                                autoComplete="new-password"
                                aria-invalid={shouldShowError("password")}
                                className={getInputClass("password", true)}
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword((prev) => !prev)}
                                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                                aria-label={showPassword ? "Hide password" : "Show password"}
                            >
                                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                        </div>

                        {/* Live Password Strength Meter */}
                        {data.password.length > 0 && (
                            <div className="mt-2 px-0.5">
                                <div className="grid grid-cols-4 gap-1.5">
                                    {[1, 2, 3, 4].map((step) => (
                                        <div
                                            key={step}
                                            className={`h-1 rounded-full transition-colors duration-200 ${
                                                step <= passwordStrength.score
                                                    ? passwordStrength.barClass
                                                    : "bg-slate-200 dark:bg-slate-700"
                                            }`}
                                        />
                                    ))}
                                </div>
                                <p className={`text-[11px] font-medium mt-1 ${passwordStrength.textClass}`}>
                                    {passwordStrength.label}
                                </p>
                            </div>
                        )}

                        {shouldShowError("password") && (
                            <p className="flex items-center gap-1.5 text-xs text-rose-500 mt-1 px-0.5">
                                <AlertCircle size={12} className="shrink-0" />
                                <span>{errors.password}</span>
                            </p>
                        )}
                    </div>

                    {/* Confirm Password */}
                    <div>
                        <label
                            htmlFor="register-confirmPassword"
                            className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                        >
                            បញ្ជាក់ពាក្យសម្ងាត់ (Confirm Password)
                        </label>
                        <div className="relative">
                            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input
                                id="register-confirmPassword"
                                type={showConfirmPassword ? "text" : "password"}
                                name="confirmPassword"
                                value={data.confirmPassword}
                                onChange={handleChange}
                                onBlur={() => handleBlur("confirmPassword")}
                                placeholder="Re-type your password"
                                autoComplete="new-password"
                                aria-invalid={shouldShowError("confirmPassword")}
                                className={getInputClass("confirmPassword", true)}
                            />
                            <button
                                type="button"
                                onClick={() => setShowConfirmPassword((prev) => !prev)}
                                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                                aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                            >
                                {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                        </div>
                        {shouldShowError("confirmPassword") && (
                            <p className="flex items-center gap-1.5 text-xs text-rose-500 mt-1 px-0.5">
                                <AlertCircle size={12} className="shrink-0" />
                                <span>{errors.confirmPassword}</span>
                            </p>
                        )}
                        {isFieldValid("confirmPassword") && (
                            <p className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 mt-1 px-0.5">
                                <CheckCircle2 size={12} className="shrink-0" />
                                <span>Passwords match!</span>
                            </p>
                        )}
                    </div>

                    {/* Submit */}
                    <button
                        disabled={loading || optimizingPhoto}
                        type="submit"
                        className="btn w-full rounded-xl py-2.5 mt-2 text-sm font-semibold gap-2"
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
                    <div className="text-center pt-4 border-t border-slate-100 dark:border-slate-800 mt-4">
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                            មានគណនីហើយ?{" "}
                            <Link
                                to="/login"
                                className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 font-semibold transition-colors"
                            >
                                ចូលគណនី
                            </Link>
                        </p>
                    </div>
                </form>
            </div>
        </AuthLayout>
    );
};

export default Register;
