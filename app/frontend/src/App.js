import "./App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import PhishingAnalyzer from "./pages/PhishingAnalyzer";
import PasswordChecker from "./pages/PasswordChecker";
import UrlChecker from "./pages/UrlChecker";
import WifiSafety from "./pages/WifiSafety";
import Education from "./pages/Education";

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/phishing" element={<PhishingAnalyzer />} />
            <Route path="/password" element={<PasswordChecker />} />
            <Route path="/url" element={<UrlChecker />} />
            <Route path="/wifi" element={<WifiSafety />} />
            <Route path="/learn" element={<Education />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
      <Toaster position="top-right" richColors />
    </div>
  );
}

export default App;
