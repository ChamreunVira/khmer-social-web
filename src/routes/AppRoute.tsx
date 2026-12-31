import { Route, Routes } from "react-router-dom";
import Home from "../pages/Home";
import Login from "../pages/auth/Login";
import { ToastContainer } from "react-toastify";
import Register from "../pages/auth/Register";
import ProfileDetail from "../pages/ProfileDetail";
import ProfileForm from "../pages/ProfileForm";
import PostDetail from "../pages/PostDetail";
import SavedPosts from "../pages/SavedPosts";
import Jobs from "../pages/Jobs";
import JobDetail from "../pages/JobDetail";
import Marketplace from "../pages/Marketplace";
import MarketplaceDetail from "../pages/MarketplaceDetail";
import { NotificationProvider } from "../context/NotificationContext";

const AppRoute = () => {
    return (
        <NotificationProvider>
            <Routes>
                <Route index element={<Home />} />
                <Route path="/jobs" element={<Jobs />} />
                <Route path="/jobs/:id" element={<JobDetail />} />
                <Route path="/marketplace" element={<Marketplace />} />
                <Route path="/marketplace/:id" element={<MarketplaceDetail />} />
                <Route path="/saved" element={<SavedPosts />} />
                <Route path="/posts/:id" element={<PostDetail />} />
                <Route path="/profile/edit" element={<ProfileForm />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/:nickname" element={<ProfileDetail />} />
            </Routes>
            <ToastContainer position="bottom-right" autoClose={3500} newestOnTop />
        </NotificationProvider>
    );
};

export default AppRoute;
