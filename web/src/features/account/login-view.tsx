import Link from "next/link";
import { ButtonLink } from "@/components/button";
import { PageIntro } from "@/components/sections";
import type { FormState } from "@/features/staff/actions";
import { Field, StaffForm } from "@/features/staff/form";

/** Without `ask`, this is the preview: it explains, and nothing can be sent. */
export function LoginView({ ask, problem }: { ask?: (state: FormState, form: FormData) => Promise<FormState>; problem?: boolean }) {
  if (!ask) {
    return (
      <>
        <PageIntro title="Customer accounts are on their way"><p>Soon you will be able to follow your requests, pay and see past journeys here. You will not need an account to make a request.</p></PageIntro>
        <div className="wrap pb-32"><ButtonLink href="/reserve">Reserve a Vehicle</ButtonLink></div>
      </>
    );
  }
  return (
    <>
      <PageIntro title="See your bookings"><p>There is no password to remember. Type the email address you booked with and we will send you a link.</p></PageIntro>
      <div className="wrap pb-32"><div className="max-w-xl">
        {problem && <p role="alert" className="mb-6 text-error-dark">That link has been used or has ended. Ask for a new one here.</p>}
        <StaffForm action={ask} label="See your bookings" submit="Email me a link" waiting="Sending"><Field id="email" label="Email" type="email" required autoComplete="email" wide /></StaffForm>
        <p className="mt-8 text-ash">Do you work with us? <Link href="/staff/home" className="inline-flex min-h-11 items-center text-ivory underline decoration-gold underline-offset-4">Sign in here</Link></p>
      </div></div>
    </>
  );
}
