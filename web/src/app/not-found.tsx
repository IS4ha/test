import { ButtonLink } from "@/components/button";
import { PageIntro } from "@/components/sections";

export default function NotFound() {
  return (
    <>
      <PageIntro title="This road ends here"><p>We could not find that page.</p></PageIntro>
      <div className="wrap pb-32"><ButtonLink href="/">Back to the homepage</ButtonLink></div>
    </>
  );
}
