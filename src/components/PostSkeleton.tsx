interface PostSkeletonProps {
    count?: number;
}

const PostSkeleton = ({ count = 1 }: PostSkeletonProps) => {
    return (
        <div role="status" aria-label="Loading posts" className="animate-pulse">
            {Array.from({ length: count }).map((_, index) => (
                <div
                    key={index}
                    className="px-4 sm:px-5 py-5 border-b border-slate-200 dark:border-slate-800 flex gap-3"
                    aria-hidden="true"
                >
                    <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-800 shrink-0" />
                    <div className="flex-1 space-y-2.5">
                        <div className="h-3.5 w-36 bg-slate-200 dark:bg-slate-800 rounded-sm" />
                        <div className="h-3 w-full bg-slate-100 dark:bg-slate-800/70 rounded-sm" />
                        <div className="h-3 w-3/4 bg-slate-100 dark:bg-slate-800/70 rounded-sm" />
                        <div className="h-44 w-full bg-slate-100 dark:bg-slate-800/70 rounded-md mt-2" />
                    </div>
                </div>
            ))}
        </div>
    );
};

export default PostSkeleton;
