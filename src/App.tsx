import { Navigate, Route, Routes } from "react-router-dom";
import { KbGapsPage } from "./pages/kb/admin/gaps";

export default function App() {
  return (
    <Routes>
      <Route path="/kb/admin/gaps" element={<KbGapsPage />} />
      <Route path="*" element={<Navigate to="/kb/admin/gaps" replace />} />
    </Routes>
  );
}
