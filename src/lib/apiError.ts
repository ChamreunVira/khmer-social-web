import axios from "axios";

interface ApiErrorBody {
    message?: string;
    data?: { message?: string } | string;
}

export const getApiErrorMessage = (error: unknown, fallback: string): string => {
    if (axios.isAxiosError(error)) {
        if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
            return "The upload timed out. Please check your connection and try again.";
        }
        const responseData = error.response?.data;
        if (typeof responseData === "string" && responseData.trim()) return responseData;

        if (responseData && typeof responseData === "object") {
            const body = responseData as ApiErrorBody;
            if (typeof body.message === "string" && body.message.trim()) return body.message;
            if (typeof body.data === "string" && body.data.trim()) return body.data;
            if (body.data && typeof body.data === "object" && typeof body.data.message === "string") {
                return body.data.message;
            }
        }

        if (error.message) return error.message;
    } else if (error instanceof Error && error.message) {
        return error.message;
    }

    return fallback;
};

export const isRequestCanceled = (error: unknown): boolean => {
    if (axios.isCancel(error)) return true;
    if (error instanceof Error) {
        return error.name === "CanceledError" || error.name === "AbortError";
    }
    return false;
};
