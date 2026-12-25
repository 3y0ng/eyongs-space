import { BrowserRouter, Route, Routes } from "react-router-dom";
import Essays from "./pages/Essays";
import EssayDetail from "./pages/EssayDetail";
import NotFound from "./pages/NotFound";
import ToPlainPage from "./pages/ToPlainPage";

// The homepage is the town, in index.html and src/town. This app is everything else.
const App = () => (
  <BrowserRouter>
    <Routes>
      <Route path="/essays" element={<Essays />} />
      <Route path="/essays/:id" element={<EssayDetail />} />
      <Route path="/about" element={<ToPlainPage />} />
      <Route path="/projects/*" element={<ToPlainPage />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  </BrowserRouter>
);

export default App;
