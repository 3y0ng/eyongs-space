import { useEffect } from "react";

// Old links to /about and /projects land on the plain page, which covers both.
const ToPlainPage = () => {
  useEffect(() => window.location.replace("/?plain"), []);
  return null;
};

export default ToPlainPage;
