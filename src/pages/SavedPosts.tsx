import { useContext, useEffect, useState } from "react";
import { Bookmark, ArrowLeft, LoaderCircle } from "lucide-react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import PostCard from "../components/PostCard";
import { AppContextProvider } from "../context/appContext";
import { getCachedFeed, removeCachedPost } from "../lib/postCache";
import { useSeo } from "../lib/seo";
import type { PostResponse } from "../types/post";

const SavedPosts = () => {
    const context = useContext(AppContextProvider);
    const userProfile = context?.userProfile ?? null;
    const savedPostIds = context?.savedPostIds ?? [];

    useSeo({
        title: "Saved Posts",
        description: "Your saved posts on khsocial.",
        path: "/saved",
        noindex: true,
    });

    const [posts, setPosts] = useState<PostResponse[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let active = true;
        getCachedFeed()
            .then((allPosts) => {
                if (active) setPosts(allPosts);
            })
            .catch(() => {
                if (active) setPosts([]);
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, []);

    const savedPosts = posts.filter((post) => savedPostIds.includes(post.id));

    return (
        <main className="min-h-screen w-full bg-slate-50 dark:bg-slate-950">
            <Navbar />

            <section className="max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
                <div className="flex items-center justify-between gap-3">
                    <div>
                        <Link
                            to="/"
                            className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 transition-colors"
                        >
                            <ArrowLeft size={15} /> Back to feed
                        </Link>
                        <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
                            <Bookmark className="w-6 h-6 text-indigo-600 fill-indigo-600/20" />
                            Saved Posts
                            <span className="text-sm font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                                {savedPosts.length}
                            </span>
                        </h1>
                    </div>
                </div>

                {loading ? (
                    <div className="card flex min-h-48 items-center justify-center text-indigo-600">
                        <LoaderCircle className="w-7 h-7 animate-spin" />
                    </div>
                ) : savedPosts.length === 0 ? (
                    <div className="card text-center py-16 px-6">
                        <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950 text-indigo-500 flex items-center justify-center mx-auto mb-3">
                            <Bookmark size={22} />
                        </div>
                        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                            No saved posts yet
                        </h2>
                        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                            Tap the bookmark icon on any post to keep it here for quick access later.
                        </p>
                        <Link to="/" className="btn mt-5 text-sm">
                            Explore feed
                        </Link>
                    </div>
                ) : (
                    <div className="flex flex-col gap-4">
                        {savedPosts.map((post) => (
                            <PostCard
                                key={post.id}
                                {...post}
                                currentUserProfile={userProfile}
                                currentUserId={userProfile?.id}
                                onDeleted={(postId) => {
                                    removeCachedPost(postId);
                                    setPosts((current) => current.filter((p) => p.id !== postId));
                                }}
                                onUpdated={(postId, changes) => {
                                    setPosts((current) =>
                                        current.map((p) => (p.id === postId ? { ...p, ...changes } : p))
                                    );
                                }}
                            />
                        ))}
                    </div>
                )}
            </section>
        </main>
    );
};

export default SavedPosts;
