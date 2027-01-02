import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import Home from "../pages/Home";
import Login from "../pages/auth/Login";
import Register from "../pages/auth/Register";
import ProfileDetail from "../pages/ProfileDetail";
import ProfileForm from "../pages/ProfileForm";
import PostDetail from "../pages/PostDetail";
import SavedPosts from "../pages/SavedPosts";
import NotificationSettings from "../pages/NotificationSettings";
import Jobs from "../pages/Jobs";
import JobDetail from "../pages/JobDetail";
import Marketplace from "../pages/Marketplace";
import MarketplaceDetail from "../pages/MarketplaceDetail";
import Chat from "../pages/Chat";
import CallsPage from "../pages/CallsPage";
import CallPage from "../pages/CallPage";
import { NotificationProvider } from "../context/NotificationContext";
import { ChatProvider } from "../context/ChatContext";
import { CallProvider } from "../context/CallContext";
import { useAppContext } from "../context/appContext";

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
