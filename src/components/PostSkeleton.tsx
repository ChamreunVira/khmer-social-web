interface PostSkeletonProps {
    count?: number;
}

const PostSkeleton = ({ count = 1 }: PostSkeletonProps) => {
    return (
        <div role="status" aria-label="Loading posts" className="animate-pulse">
            {Array.from({ length: count }).map((_, index) => (
                <div
                    key={index}
                    className="flex gap-3 border-b border-line px-4 py-5 sm:px-6"
                    aria-hidden="true"
                >
                    <div className="h-11 w-11 shrink-0 rounded-full bg-subtle" />
                    <div className="flex-1 space-y-3">
                        <div className="h-3.5 w-40 rounded-full bg-subtle" />
                        <div className="h-3 w-full rounded-full bg-subtle" />
                        <div className="h-3 w-3/4 rounded-full bg-subtle" />
                        <div className="mt-2 h-52 w-full rounded-2xl bg-subtle" />
                    </div>
                </div>
            ))}
        </div>
    );
};

export default PostSkeleton;
