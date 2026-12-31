import Link from "next/link";
import { notFound } from "next/navigation";
import { PageIntro } from "@/components/sections";
import { FieldBox } from "@/features/booking/fields";
import { signIn } from "@/features/staff/actions";
import { StaffForm } from "@/features/staff/form";
import { field } from "@/features/staff/styles";
import { config } from "@/server/config";

export default async function SignInPage({ searchParams }: PageProps<"/staff/sign-in">) {
  const { problem } = await searchParams;
  if (!config().staffReady) notFound();
  return (
    <>
      <PageIntro title="Staff sign in" />
      <div className="wrap pb-32"><div className="max-w-xl">
        {problem === "role" && <p role="alert" className="mb-6 text-error-dark">This account is not set up for staff. Ask an administrator.</p>}
        <StaffForm action={signIn} label="Sign in" submit="Sign in" waiting="Signing in">
          <FieldBox id="email" label="Email" className="sm:col-span-2"><input id="email" name="email" type="email" required autoComplete="username" className={field} /></FieldBox>
          <FieldBox id="password" label="Password" className="sm:col-span-2"><input id="password" name="password" type="password" required autoComplete="current-password" className={field} /></FieldBox>
        </StaffForm>
        <p className="mt-6"><Link href="/staff/forgot" className="inline-flex min-h-11 items-center underline decoration-gold underline-offset-4">Forgotten your password?</Link></p>
      </div></div>
    </>
  );
}
