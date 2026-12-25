import { useParams, Link } from "react-router-dom";
import Page from "@/components/Page";
import ReadingProgress from "@/components/ReadingProgress";
import { essays } from "@/data/essays";

const EssayDetail = () => {
  const { id } = useParams();
  const essay = essays.find((e) => e.id === id);

  if (!essay) {
    return (
      <Page title="Essay not found">
        <h1>Essay not found.</h1>
        <Link to="/essays">All essays</Link>
      </Page>
    );
  }

  return (
    <Page title={essay.title}>
      <ReadingProgress />
      <article className="essay">
        <h1>{essay.title}</h1>
        <p className="soft">{essay.date}, {essay.readTime} read</p>
        <p className="lead">{essay.excerpt}</p>

        {essay.content.split("\n\n").map((block, i) => {
          const trimmed = block.trim();

          if (trimmed.includes("\n•") || trimmed.startsWith("•")) {
            const items = trimmed.split("\n").filter((line) => line.trim().startsWith("•"));
            return (
              <ul key={i}>
                {items.map((item, j) => <li key={j}>{item.replace(/^•\s*/, "")}</li>)}
              </ul>
            );
          }

          const isSubheading = trimmed.length < 80 && !trimmed.endsWith(".") && !trimmed.endsWith(":") && trimmed.length > 0;
          return isSubheading ? <h2 key={i}>{trimmed}</h2> : <p key={i}>{trimmed}</p>;
        })}
      </article>
      <p><Link to="/essays">All essays</Link></p>
    </Page>
  );
};

export default EssayDetail;
