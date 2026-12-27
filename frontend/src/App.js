import React from "react";
import "./App.css";
import { Routes, Route, BrowserRouter as Router } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import Authentication from "./pages/Authentication";
import { AuthProvider } from "./contexts/AuthContext";
import MeetingRoute from "./components/MeetingRoute";
import HomeComponent from "./pages/Home";
import History from "./pages/History";
import { appTheme } from "./theme/muiTheme";
import PublicLayout from "./components/public/PublicLayout";
import HomePage from "./pages/public/HomePage";
import ProductPage from "./pages/public/ProductPage";
import FeaturesPage from "./pages/public/FeaturesPage";
import AboutPage from "./pages/public/AboutPage";
import ContactPage from "./pages/public/ContactPage";
import NotFoundPage from "./pages/public/NotFoundPage";
import withAuth from "./utils/withAuth";

const ProtectedHistory = withAuth(History);

function App() {
  return (
    <ThemeProvider theme={appTheme}>
      <CssBaseline />
      <Router>
        <AuthProvider>
          <Routes>
            {/* Public marketing site */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/product" element={<ProductPage />} />
              <Route path="/features" element={<FeaturesPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
            </Route>

            {/* Auth + app */}
            <Route path="/auth" element={<Authentication />} />
            <Route path="/home" element={<HomeComponent />} />
            <Route path="/history" element={<ProtectedHistory />} />

            {/* Meeting rooms: backend-validated before the meeting UI mounts */}
            <Route path="/:url" element={<MeetingRoute />} />

            {/* Fallback for unknown multi-segment paths */}
            <Route element={<PublicLayout />}>
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </AuthProvider>
      </Router>
    </ThemeProvider>
  );
}

export default App;
