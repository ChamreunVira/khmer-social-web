import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import { Home } from '../features/posts';
import { Login } from '../features/auth';
import { Register } from '../features/auth';
import { ProfileDetail } from '../features/profile';
import { ProfileForm } from '../features/profile';
import { PostDetail } from '../features/posts';
import { SavedPosts } from '../features/posts';
import { NotificationSettings } from '../features/notifications';
import { Jobs } from '../features/jobs';
import { JobDetail } from '../features/jobs';
import { Marketplace } from '../features/marketplace';
import { MarketplaceDetail } from '../features/marketplace';
import { Chat } from '../features/chat';
import { CallsPage } from '../features/calls';
import { CallPage } from '../features/calls';
import { NotificationProvider } from '../features/notifications';
import { ChatProvider } from '../features/chat';
import { CallProvider } from '../features/calls';
import { useAppContext } from "./appContext";

const AuthLoadingScreen = () => (
    <div className="flex min-h-screen items-center justify-center bg-page text-sm text-muted" role="status">
        Loading…
    </div>
);

const ProtectedRoute = () => {
    const { isLoggedIn, authLoading } = useAppContext();
    if (authLoading) return <AuthLoadingScreen />;
    if (!isLoggedIn) return <Navigate to="/login" replace />;
    return <Outlet />;
};

const PublicOnlyRoute = () => {
    const { isLoggedIn, authLoading } = useAppContext();
    if (authLoading) return <AuthLoadingScreen />;
    if (isLoggedIn) return <Navigate to="/" replace />;
    return <Outlet />;
};

const AppRoute = () => {
    return (
        <ChatProvider>
            <NotificationProvider>
                <CallProvider>
                    <Routes>
                        <Route element={<PublicOnlyRoute />}>
                            <Route path="/login" element={<Login />} />
                            <Route path="/register" element={<Register />} />
                        </Route>

                        <Route element={<ProtectedRoute />}>
                            <Route index element={<Home />} />
                            <Route path="/jobs" element={<Jobs />} />
                            <Route path="/jobs/:id" element={<JobDetail />} />
                            <Route path="/marketplace" element={<Marketplace />} />
                            <Route path="/marketplace/:id" element={<MarketplaceDetail />} />
                            <Route path="/chats" element={<Chat />} />
                            <Route path="/chats/:conversationId" element={<Chat />} />
                            <Route path="/messages" element={<Chat />} />
                            <Route path="/messages/:conversationId" element={<Chat />} />
                            <Route path="/calls" element={<CallsPage />} />
                            <Route path="/calls/:callId" element={<CallPage />} />
                            <Route path="/saved" element={<SavedPosts />} />
                            <Route path="/posts/:id" element={<PostDetail />} />
                            <Route path="/profile/edit" element={<ProfileForm />} />
                            <Route path="/settings/notifications" element={<NotificationSettings />} />
                            <Route path="/:nickname" element={<ProfileDetail />} />
                        </Route>

                        <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                    <ToastContainer position="bottom-right" autoClose={3500} newestOnTop />
                </CallProvider>
            </NotificationProvider>
        </ChatProvider>
    );
};

export default AppRoute;
