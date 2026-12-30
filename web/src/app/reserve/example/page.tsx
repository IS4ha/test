import type { Metadata } from "next";
import { TextLink } from "@/components/button";
import { PageIntro } from "@/components/sections";
import { StatusExamples } from "@/features/booking/status-examples";

export const metadata: Metadata = { title: "After you ask", robots: { index: false, follow: false } };

export default function ExamplePage() {
  return (
    <>
      <PageIntro title="After you ask"><p>These are the screens a customer would see once online requests open. Your own request has not been sent.</p></PageIntro>
      <div className="wrap pb-24 md:pb-32">
        <StatusExamples />
        <div className="mt-10"><TextLink href="/reserve">Back to your request</TextLink></div>
      </div>
    </>
  );
}
