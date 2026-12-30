import React, { useContext, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Calendar, Camera, Loader2, MapPin, Phone, Save, User } from "lucide-react";
import { toast } from "react-toastify";
import { userService } from "../service/userService";
import { AppContextProvider } from "../context/appContext";
import Navbar from "../components/Navbar";
import VerifiedBadge from "../components/VerifiedBadge";
import { useSeo } from "../lib/seo";
import {
    ALLOWED_IMAGE_ACCEPT,
    MAX_IMAGE_SOURCE_SIZE_BYTES,
    MAX_PROFILE_IMAGE_SIZE_BYTES,
    optimizeProfileImage,
    validateImageFile,
} from "../lib/mediaOptimizer";

interface ProfileFormState {
    username: string;
    nickname: string;
    bio: string;
    dob: string;
    phone: string;
    gender: "" | "M" | "F";
    address: string;
}

const emptyForm: ProfileFormState = {
    username: "",
    nickname: "",
    bio: "",
    dob: "",
    phone: "",
    gender: "",
    address: "",
};

const PHONE_REGEX = /^\+?[0-9]{8,15}$/;
const NICKNAME_REGEX = /^@[A-Za-z0-9_]{2,30}$/;

const ProfileForm = () => {
    const navigate = useNavigate();
    const context = useContext(AppContextProvider);
    const currentUser = context?.userProfile ?? null;

    useSeo({
        title: "Edit Profile",
        description: "Update your khsocial profile, personal details, and verification badge.",
        path: "/profile/edit",
        noindex: true,
    });

    const [form, setForm] = useState<ProfileFormState>(emptyForm);
    const [initialForm, setInitialForm] = useState<ProfileFormState>(emptyForm);
    const [loading, setLoading] = useState<boolean>(true);
    const [saving, setSaving] = useState<boolean>(false);
    const [verified, setVerified] = useState<boolean>(false);
    const [verifying, setVerifying] = useState<boolean>(false);
    const [errors, setErrors] = useState<Partial<Record<keyof ProfileFormState, string>>>({});
    const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
    const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
    const [avatarUploading, setAvatarUploading] = useState<boolean>(false);
    const [avatarError, setAvatarError] = useState<string>("");
    const avatarInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        return () => {
            if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
        };
    }, [avatarPreviewUrl]);

    useEffect(() => {
        const fetchCurrentProfile = async () => {
            try {
                setLoading(true);
                const response = await userService.getProfile();
                if (response.success && response.data) {
                    const p = response.data;
                    const loaded: ProfileFormState = {
                        username: p.username || "",
                        nickname: p.nickname
                            ? p.nickname.startsWith("@")
                                ? p.nickname
                                : `@${p.nickname}`
                            : "",
                        bio: p.bio || "",
                        dob: p.dob || "",
                        phone: p.phone || "",
                        gender: (p.gender as "M" | "F") || "",
                        address: p.address || "",
                    };
                    setForm(loaded);
                    setInitialForm(loaded);
                    setVerified(Boolean(p.verified));
                    setAvatarUrl(p.profile || null);
                }
            } catch (err: any) {
                console.error("Failed to load profile:", err.message);
                toast.error("Could not load your profile");
            } finally {
                setLoading(false);
            }
        };
        fetchCurrentProfile();
    }, []);

    const isDirty = JSON.stringify(form) !== JSON.stringify(initialForm);

    const handleChange = (field: keyof ProfileFormState, value: string) => {
        setForm((prev) => ({ ...prev, [field]: value }));
        setErrors((prev) => ({ ...prev, [field]: undefined }));
    };

    const handleNicknameChange = (raw: string) => {
        if (!raw) {
            handleChange("nickname", "");
            return;
        }
        let next = raw.startsWith("@") ? raw : `@${raw.replace(/^@+/, "")}`;
        next = next.replace(/[^@A-Za-z0-9_]/g, "");
        handleChange("nickname", next);
    };

    const validate = (): boolean => {
        const next: Partial<Record<keyof ProfileFormState, string>> = {};

        if (form.username.trim().length < 3 || form.username.trim().length > 50) {
            next.username = "Username must be 3–50 characters";
        }
        if (form.nickname && !NICKNAME_REGEX.test(form.nickname)) {
            next.nickname = "Must start with @ and use letters, numbers, or underscores";
        }
        if (form.bio.length > 500) {
            next.bio = "Bio must be 500 characters or fewer";
        }
        if (form.dob && new Date(form.dob) >= new Date()) {
            next.dob = "Date of birth must be in the past";
        }
        if (form.phone && !PHONE_REGEX.test(form.phone)) {
            next.phone = "Enter 8–15 digits (optional +)";
        }
        if (form.address.length > 255) {
            next.address = "Address must be 255 characters or fewer";
        }

        setErrors(next);
        return Object.keys(next).length === 0;
    };

    const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (avatarInputRef.current) avatarInputRef.current.value = "";
        if (!file) return;

        const validationError = validateImageFile(file, {
            label: "Profile photo",
            maxSourceBytes: MAX_IMAGE_SOURCE_SIZE_BYTES,
        });
        if (validationError) {
            setAvatarError(validationError);
            return;
        }

        setAvatarError("");
        setAvatarUploading(true);
        try {
            const optimized = await optimizeProfileImage(file);
            if (optimized.size > MAX_PROFILE_IMAGE_SIZE_BYTES) {
                setAvatarError("That image is still too large — please pick a smaller one.");
                return;
            }
            setAvatarPreviewUrl(URL.createObjectURL(optimized));
            const response = await userService.updateAvatar(optimized);
            if (response.success && response.data) {
                setAvatarUrl(response.data.profile || null);
                setAvatarPreviewUrl(null);
                await context?.refreshProfile();
                toast.success("Profile photo updated");
            } else {
                setAvatarPreviewUrl(null);
                setAvatarError("Could not update your profile photo. Please try again.");
            }
        } catch (err: any) {
            setAvatarPreviewUrl(null);
            const message =
                err?.response?.data?.message || err?.message || "Failed to update profile photo";
            setAvatarError(message);
            toast.error(message);
        } finally {
            setAvatarUploading(false);
        }
    };

    const handleToggleVerify = async () => {
        try {
            setVerifying(true);
            const next = !verified;
            const res = await userService.setVerified(next);
            if (res.success) {
                setVerified(Boolean(res.data?.verified));
                await context?.refreshProfile();
                toast.success(next ? "Your account is now verified!" : "Verification badge removed.");
            }
        } catch (err: any) {
            toast.error(err?.response?.data?.message || "Failed to update verification status");
        } finally {
            setVerifying(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!validate()) {
            toast.error("Please fix the highlighted fields");
            return;
        }

        try {
            setSaving(true);
            const payload = {
                username: form.username.trim(),
                nickname: form.nickname.trim() || undefined,
                bio: form.bio.trim() || undefined,
                dob: form.dob || undefined,
                phone: form.phone.trim() || undefined,
                gender: form.gender || undefined,
                address: form.address.trim() || undefined,
            };

            const response = await userService.updateProfile(payload);

            if (response.success && response.data) {
                toast.success("Profile saved");
                setInitialForm(form);
                await context?.refreshProfile();
                const nicknameForRoute =
                    response.data.nickname?.replace(/^@/, "") ||
                    form.nickname.replace(/^@/, "");
                navigate(nicknameForRoute ? `/${nicknameForRoute}` : "/");
            }
        } catch (err: any) {
            toast.error(err?.response?.data?.message || err.message || "Failed to update profile");
        } finally {
            setSaving(false);
        }
    };

    const avatarDisplay = avatarPreviewUrl || avatarUrl || currentUser?.profile || null;

    const inputClass = (hasError?: string) =>
        `w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none transition-colors bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:ring-4 focus:ring-indigo-500/10 ${
            hasError
                ? "border-rose-400 focus:border-rose-500"
                : "border-slate-200 dark:border-slate-700 focus:border-indigo-400 dark:focus:border-indigo-500"
        }`;

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
            <Navbar />

            <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 pb-16">
                {/* Page Header */}
                <div className="flex items-center justify-between gap-4 mb-6">
                    <div>
                        <button
                            type="button"
                            onClick={() => navigate(-1)}
                            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors mb-1.5"
                        >
                            <ArrowLeft size={15} />
                            Back
                        </button>
                        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                            Edit profile
                        </h1>
                    </div>

                    {currentUser && (
                        <div className="hidden sm:flex items-center gap-3">
                            <div className="text-right leading-tight">
                                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                                    {form.username || currentUser.username}
                                </p>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                    {form.nickname || currentUser.email}
                                </p>
                            </div>
                            {avatarDisplay ? (
                                <img
                                    src={avatarDisplay}
                                    alt={currentUser.username}
                                    className="w-10 h-10 rounded-full object-cover ring-2 ring-slate-200 dark:ring-slate-700"
                                />
                            ) : (
                                <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center font-semibold text-slate-600 dark:text-slate-300">
                                    {currentUser.username?.[0]?.toUpperCase() || "U"}
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {loading ? (
                    <div className="card p-6 space-y-5 animate-pulse">
                        <div className="h-10 bg-slate-100 dark:bg-slate-800 rounded-xl" />
                        <div className="h-10 bg-slate-100 dark:bg-slate-800 rounded-xl" />
                        <div className="h-24 bg-slate-100 dark:bg-slate-800 rounded-xl" />
                        <div className="grid grid-cols-2 gap-4">
                            <div className="h-10 bg-slate-100 dark:bg-slate-800 rounded-xl" />
                            <div className="h-10 bg-slate-100 dark:bg-slate-800 rounded-xl" />
                        </div>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="space-y-5">
                        {/* Section 1: Public Profile */}
                        <div className="card p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-6">
                            <div className="md:col-span-4 space-y-1">
                                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                                    Public profile
                                </h2>
                                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                                    Shown on your posts, comments, and profile page.
                                </p>
                            </div>

                            <div className="md:col-span-8 space-y-4">
                                <div>
                                    <input
                                        ref={avatarInputRef}
                                        type="file"
                                        accept={ALLOWED_IMAGE_ACCEPT}
                                        className="hidden"
                                        onChange={handleAvatarChange}
                                    />
                                    <div className="flex items-center gap-4">
                                        <button
                                            type="button"
                                            onClick={() => avatarInputRef.current?.click()}
                                            disabled={avatarUploading}
                                            aria-label="Change profile photo"
                                            className="relative group w-20 h-20 rounded-full overflow-hidden ring-2 ring-slate-200 dark:ring-slate-700 bg-slate-100 dark:bg-slate-800 shrink-0 disabled:cursor-wait"
                                        >
                                            {avatarDisplay ? (
                                                <img
                                                    src={avatarDisplay}
                                                    alt="Profile photo"
                                                    className="w-full h-full object-cover"
                                                />
                                            ) : (
                                                <span className="w-full h-full flex items-center justify-center text-2xl font-semibold text-slate-500 dark:text-slate-300">
                                                    {form.username?.[0]?.toUpperCase() || "U"}
                                                </span>
                                            )}
                                            <span className="absolute inset-0 bg-slate-900/45 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity">
                                                {avatarUploading ? (
                                                    <Loader2 className="w-5 h-5 animate-spin" />
                                                ) : (
                                                    <Camera className="w-5 h-5" />
                                                )}
                                            </span>
                                        </button>
                                        <div className="min-w-0">
                                            <p className="text-sm font-semibold text-slate-900 dark:text-white">
                                                Profile photo
                                            </p>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                                JPG, PNG, WebP, GIF or AVIF · max 5 MB
                                            </p>
                                            <button
                                                type="button"
                                                onClick={() => avatarInputRef.current?.click()}
                                                disabled={avatarUploading}
                                                className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors disabled:opacity-60"
                                            >
                                                {avatarUploading ? (
                                                    <>
                                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                        Uploading...
                                                    </>
                                                ) : (
                                                    <>
                                                        <Camera className="w-3.5 h-3.5" />
                                                        Change photo
                                                    </>
                                                )}
                                            </button>
                                        </div>
                                    </div>
                                    {avatarError && (
                                        <p className="text-xs text-rose-500 mt-2">{avatarError}</p>
                                    )}
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5 mb-1.5">
                                            <User className="w-3.5 h-3.5 text-slate-400" />
                                            Username
                                        </label>
                                        <input
                                            type="text"
                                            value={form.username}
                                            onChange={(e) => handleChange("username", e.target.value)}
                                            placeholder="Your name"
                                            className={inputClass(errors.username)}
                                        />
                                        {errors.username && (
                                            <p className="text-xs text-rose-500 mt-1">{errors.username}</p>
                                        )}
                                    </div>

                                    <div>
                                        <label className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5 block">
                                            @ Nickname
                                        </label>
                                        <input
                                            type="text"
                                            value={form.nickname}
                                            onChange={(e) => handleNicknameChange(e.target.value)}
                                            placeholder="@yourname"
                                            className={inputClass(errors.nickname)}
                                        />
                                        {errors.nickname && (
                                            <p className="text-xs text-rose-500 mt-1">{errors.nickname}</p>
                                        )}
                                    </div>
                                </div>

                                <div>
                                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5 block">
                                        Bio
                                    </label>
                                    <textarea
                                        value={form.bio}
                                        onChange={(e) => handleChange("bio", e.target.value)}
                                        placeholder="A short line about yourself"
                                        rows={3}
                                        maxLength={500}
                                        className={`${inputClass(errors.bio)} resize-none`}
                                    />
                                    <div className="flex justify-between mt-1">
                                        {errors.bio ? (
                                            <p className="text-xs text-rose-500">{errors.bio}</p>
                                        ) : (
                                            <span />
                                        )}
                                        <span className="text-[11px] text-slate-400 tabular-nums">
                                            {form.bio.length}/500
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Section 2: Personal Details */}
                        <div className="card p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-6">
                            <div className="md:col-span-4 space-y-1">
                                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                                    Personal details
                                </h2>
                                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                                    Optional information displayed in your About section.
                                </p>
                            </div>

                            <div className="md:col-span-8 space-y-4">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5 mb-1.5">
                                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                            Date of birth
                                        </label>
                                        <input
                                            type="date"
                                            value={form.dob}
                                            onChange={(e) => handleChange("dob", e.target.value)}
                                            max={new Date().toISOString().split("T")[0]}
                                            className={inputClass(errors.dob)}
                                        />
                                        {errors.dob && (
                                            <p className="text-xs text-rose-500 mt-1">{errors.dob}</p>
                                        )}
                                    </div>

                                    <div>
                                        <label className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5 block">
                                            Gender
                                        </label>
                                        <div className="flex gap-2">
                                            {(["M", "F"] as const).map((g) => (
                                                <button
                                                    key={g}
                                                    type="button"
                                                    onClick={() => handleChange("gender", g)}
                                                    className={`flex-1 py-2.5 rounded-xl border text-sm font-medium transition-colors ${
                                                        form.gender === g
                                                            ? "bg-slate-900 dark:bg-indigo-600 border-slate-900 dark:border-indigo-600 text-white"
                                                            : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600"
                                                    }`}
                                                >
                                                    {g === "M" ? "Male" : "Female"}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5 mb-1.5">
                                            <Phone className="w-3.5 h-3.5 text-slate-400" />
                                            Phone
                                        </label>
                                        <input
                                            type="tel"
                                            value={form.phone}
                                            onChange={(e) => handleChange("phone", e.target.value)}
                                            placeholder="+85512345678"
                                            className={inputClass(errors.phone)}
                                        />
                                        {errors.phone && (
                                            <p className="text-xs text-rose-500 mt-1">{errors.phone}</p>
                                        )}
                                    </div>

                                    <div>
                                        <label className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5 mb-1.5">
                                            <MapPin className="w-3.5 h-3.5 text-slate-400" />
                                            Address
                                        </label>
                                        <input
                                            type="text"
                                            value={form.address}
                                            onChange={(e) => handleChange("address", e.target.value)}
                                            placeholder="Phnom Penh, Cambodia"
                                            maxLength={255}
                                            className={inputClass(errors.address)}
                                        />
                                        {errors.address && (
                                            <p className="text-xs text-rose-500 mt-1">{errors.address}</p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Section 3: Account Verification */}
                        <div className="card p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-6 items-center">
                            <div className="md:col-span-4 space-y-1">
                                <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                                    Verification
                                    {verified && <VerifiedBadge size="sm" />}
                                </h2>
                                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                                    Display a blue checkmark badge next to your name across posts, comments, and stories.
                                </p>
                            </div>

                            <div className="md:col-span-8 flex items-center justify-between gap-4 flex-wrap">
                                <div className="flex items-center gap-2.5 text-sm">
                                    {verified ? (
                                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-900 dark:text-white">
                                            <VerifiedBadge size="md" />
                                            Verified account
                                        </span>
                                    ) : (
                                        <span className="text-slate-500 dark:text-slate-400">
                                            Not verified yet
                                        </span>
                                    )}
                                </div>

                                <button
                                    type="button"
                                    disabled={verifying}
                                    onClick={handleToggleVerify}
                                    className={verified ? "btn-secondary text-xs px-4 py-2" : "btn text-xs px-4 py-2 gap-1.5"}
                                >
                                    {verifying && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                    {verified ? "Remove badge" : "Verify account"}
                                </button>
                            </div>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center justify-end gap-2.5 pt-1">
                            <button
                                type="button"
                                onClick={() => navigate(-1)}
                                disabled={saving}
                                className="btn-secondary px-5 py-2.5 text-sm"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={saving || !isDirty}
                                className="btn px-5 py-2.5 text-sm gap-2"
                            >
                                {saving ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        Saving...
                                    </>
                                ) : (
                                    <>
                                        <Save className="w-4 h-4" />
                                        Save changes
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
};

export default ProfileForm;
