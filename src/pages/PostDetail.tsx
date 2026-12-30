import { ArrowLeft, LoaderCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import PostCard from "../components/PostCard";
import { useAppContext } from "../context/appContext";
import { getApiErrorMessage } from "../lib/apiError";
import { getCachedPost, removeCachedPost } from "../lib/postCache";
import {
    absoluteUrl,
    DEFAULT_DESCRIPTION,
    DEFAULT_IMAGE_PATH,
    stripNicknameAt,
    truncateText,
    useSeo,
} from "../lib/seo";
import type { PostResponse } from "../types/post";

const PostDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { userProfile } = useAppContext();
    const postId = Number(id);
    const isValidPostId = Number.isInteger(postId) && postId > 0;

    const [post, setPost] = useState<PostResponse | null>(null);
    const [loading, setLoading] = useState(isValidPostId);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!isValidPostId) return;

        let active = true;
        getCachedPost(postId)
            .then((nextPost) => active && setPost(nextPost))
            .catch((requestError: unknown) => {
                if (active) setError(getApiErrorMessage(requestError, "Unable to load this post."));
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [isValidPostId, postId]);

    const handlePostUpdated = useCallback((updatedPostId: number, changes: Partial<PostResponse>) => {
        setPost((currentPost) => currentPost && currentPost.id === updatedPostId
            ? { ...currentPost, ...changes }
            : currentPost);
    }, []);

    const handlePostDeleted = useCallback((deletedPostId: number) => {
        removeCachedPost(deletedPostId);
        navigate("/");
    }, [navigate]);

    const displayedError = isValidPostId ? error : "This post link is not valid.";

    const postImage = post?.image || post?.images?.[0] || post?.author?.profile;
    const postAuthor = post?.author;
    const authorName = postAuthor?.nickname
        ? stripNicknameAt(postAuthor.nickname)
        : postAuthor?.username;
    const postTitle = post
        ? post.title?.trim() || `Post by ${postAuthor?.username ?? "a creator"}`
        : "Post";
    const postDescription = post
        ? truncateText(
              post.content ||
                  post.title ||
                  `Read this post by ${postAuthor?.username ?? "a creator"} on khsocial.`,
              160,
          ) || DEFAULT_DESCRIPTION
        : "Read a post on khsocial, the modern social network for sharing and connecting.";
    const postPath = isValidPostId ? `/posts/${postId}` : "/posts";

    useSeo({
        title: postTitle,
        description: postDescription,
        path: postPath,
        image: postImage || DEFAULT_IMAGE_PATH,
        imageAlt: post?.title || `Post by ${postAuthor?.username ?? "khsocial creator"}`,
        type: "article",
        noindex: !isValidPostId || (Boolean(error) && !loading),
        jsonLd:
            post && !loading
                ? {
                      "@context": "https://schema.org",
                      "@type": "SocialMediaPosting",
                      headline: post.title || `Post by ${postAuthor?.username ?? "a creator"}`,
                      articleBody: truncateText(post.content, 5000),
                      url: absoluteUrl(`/posts/${post.id}`),
                      datePublished: post.createdAt,
                      dateModified: post.updatedAt || post.createdAt,
                      ...(postImage ? { image: absoluteUrl(postImage) } : {}),
                      author: {
                          "@type": "Person",
                          name: postAuthor?.username ?? "khsocial user",
                          ...(postAuthor?.nickname
                              ? { alternateName: postAuthor.nickname }
                              : {}),
                          ...(postAuthor?.profile
                              ? { image: absoluteUrl(postAuthor.profile) }
                              : {}),
                          ...(authorName
                              ? { url: absoluteUrl(`/${authorName}`) }
                              : {}),
                      },
                      interactionStatistic: {
                          "@type": "InteractionCounter",
                          interactionType: { "@type": "LikeAction" },
                          userInteractionCount: post.like ?? 0,
                      },
                  }
                : undefined,
    });

    return (
        <main className="min-h-screen bg-slate-50 dark:bg-slate-950">
            <Navbar />
            <section className="max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
                <Link
                    to="/"
                    className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-slate-600 transition-colors hover:text-indigo-600"
                >
                    <ArrowLeft className="h-4 w-4" /> Back to feed
                </Link>

                {loading && (
                    <div className="card flex min-h-64 items-center justify-center text-indigo-600">
                        <LoaderCircle className="h-7 w-7 animate-spin" />
                    </div>
                )}
                {displayedError && !loading && (
                    <div className="card border-rose-200 p-8 text-center text-sm text-rose-600">
                        {displayedError}
                    </div>
                )}
                {post && !loading && isValidPostId && !displayedError && (
                    <PostCard
                        {...post}
                        currentUserProfile={userProfile}
                        currentUserId={userProfile?.id}
                        onUpdated={handlePostUpdated}
                        onDeleted={handlePostDeleted}
                    />
                )}
            </section>
        </main>
    );
};

export default PostDetail;
