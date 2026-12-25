import { Link } from "react-router-dom";
import Page from "@/components/Page";
import { essays } from "@/data/essays";

const Essays = () => (
  <Page title="Essays by E-Yong Lee">
    <h1>Essays</h1>
    <p className="soft">Thoughts on building, creating, and figuring things out.</p>
    <ul className="list">
      {essays.map((essay) => (
        <li key={essay.id}>
          <Link to={`/essays/${essay.id}`}>{essay.title}</Link>
          <p>{essay.excerpt}</p>
          <span className="soft">{essay.date}, {essay.readTime} read</span>
        </li>
      ))}
    </ul>
  </Page>
);

export default Essays;
