import { notFound } from "next/navigation";
import { PageIntro } from "@/components/sections";
import { forgotPassword } from "@/features/staff/actions";
import { Field, StaffForm } from "@/features/staff/form";
import { config } from "@/server/config";

export default async function ForgotPage({ searchParams }: PageProps<"/staff/forgot">) {
  const { problem } = await searchParams;
  if (!config().staffReady) notFound();
  return (
    <>
      <PageIntro title="Choose a new password"><p>We will email you a link.</p></PageIntro>
      <div className="wrap pb-32"><div className="max-w-xl">
        {problem === "link" && <p role="alert" className="mb-6 text-error-dark">That link has been used or has ended. Ask for a new one here.</p>}
        <StaffForm action={forgotPassword} label="Ask for a link" submit="Email me a link" waiting="Sending"><Field id="email" label="Email" type="email" required autoComplete="username" wide /></StaffForm>
      </div></div>
    </>
  );
}
