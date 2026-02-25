import { Navigate, Route, Routes } from "react-router-dom";

import Dashboard from "./router/Dashboard";
import Login from "./router/Login";
import ModuleRouter from "./router/ModuleRouter";

export default function App() {
  return (
    <div className="h-full w-full">
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/module/:moduleKey" element={<ModuleRouter />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
