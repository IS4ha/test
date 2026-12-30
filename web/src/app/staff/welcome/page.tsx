import { notFound } from "next/navigation";
import { PageIntro } from "@/components/sections";
import { SubmitButton } from "@/components/submit-button";
import { openWelcome } from "@/features/staff/actions";
import { config } from "@/server/config";

export default async function WelcomePage({ searchParams }: PageProps<"/staff/welcome">) {
  const { type, key } = await searchParams;
  if (!config().staffReady || typeof type !== "string" || typeof key !== "string") notFound();
  return (
    <>
      <PageIntro title="Choose your password"><p>Press the button to open your account. This link works once.</p></PageIntro>
      <form action={openWelcome.bind(null, type, key)} className="wrap pb-32"><SubmitButton waiting="Opening" style="main">Continue</SubmitButton></form>
    </>
  );
}
