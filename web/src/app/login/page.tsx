import type { Metadata } from "next";
import { ButtonLink } from "@/components/button";
import { PageIntro } from "@/components/sections";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <>
      <PageIntro title="Customer accounts are on their way"><p>Soon you will be able to follow your requests, pay and see past journeys here. You will not need an account to make a request.</p></PageIntro>
      <div className="wrap pb-32"><ButtonLink href="/reserve">Reserve a Vehicle</ButtonLink></div>
    </>
  );
}
