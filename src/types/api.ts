export interface ApiSuccess<T> {
    success: boolean,
    message: string,
    data: T,
    timestamp: Date
};

export type ApiError = Omit<ApiSuccess<unknown> , "data">;

export type ApiResponse<T> = ApiSuccess<T>;

export interface CursorPageResponse<T> {
    content: T[];
    nextCursor: number | null;
    hasMore: boolean;
    size: number;
}
