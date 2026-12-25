import { createRoot } from "react-dom/client";
import "@fontsource/schibsted-grotesk/latin-400.css";
import "@fontsource/schibsted-grotesk/latin-600.css";
import "@fontsource/schibsted-grotesk/latin-800.css";
import App from "./App.tsx";
import "./reading.css";
import "./pages.css";

createRoot(document.getElementById("root")!).render(<App />);
