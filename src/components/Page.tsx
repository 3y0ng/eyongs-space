import { useEffect, type ReactNode } from "react";
import Newsletter from "@/components/Newsletter";

const Page = ({ title, children }: { title: string; children: ReactNode }) => {
  useEffect(() => {
    document.title = title;
    window.scrollTo(0, 0);
  }, [title]);

  return (
    <main className="reading">
      <div className="in">
        <a className="btn" href="/">Back to the town</a>
        {children}
        <Newsletter />
      </div>
    </main>
  );
};

export default Page;
