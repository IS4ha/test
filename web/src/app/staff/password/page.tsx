import { redirect } from "next/navigation";
import { PageIntro } from "@/components/sections";
import { choosePassword } from "@/features/staff/actions";
import { Field, StaffForm } from "@/features/staff/form";
import { authClient, signedIn } from "@/server/staff";

export default async function PasswordPage() {
  const user = await signedIn();
  if (!user) redirect("/staff/sign-in");
  // Someone with a phone code must give it before changing the password.
  if (!user.twoStep && (await (await authClient()).auth.mfa.listFactors()).data?.totp.length) redirect("/staff/verify?next=password");
  return (
    <>
      <PageIntro title="Your new password"><p>Use at least 12 characters. Three or four unrelated words work well.</p></PageIntro>
      <div className="wrap pb-32"><div className="max-w-xl">
        <StaffForm action={choosePassword} label="New password" submit="Save password" waiting="Saving"><Field id="password" label="New password" type="password" required minLength={12} maxLength={72} autoComplete="new-password" wide /></StaffForm>
      </div></div>
    </>
  );
}
