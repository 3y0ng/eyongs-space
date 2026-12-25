import Page from "@/components/Page";

const NotFound = () => (
  <Page title="Page not found">
    <h1>There's nothing at this address.</h1>
    <p>The town is still there, and so is the <a href="/?plain">plain page</a> with everything on it.</p>
  </Page>
);

export default NotFound;
