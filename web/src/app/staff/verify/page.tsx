import { redirect } from "next/navigation";
import { PageIntro } from "@/components/sections";
import { TwoStep } from "@/features/staff/two-step";
import { authClient, signedIn } from "@/server/staff";

export default async function VerifyPage({ searchParams }: PageProps<"/staff/verify">) {
  const next = (await searchParams).next === "password";
  const user = await signedIn();
  if (!user) redirect("/staff/sign-in");
  if (user.twoStep) redirect(next ? "/staff/password" : "/staff/home");
  const { data } = await (await authClient()).auth.mfa.listFactors();
  const factor = data?.totp[0]?.id ?? null;
  return (
    <>
      <PageIntro title="One more step"><p>{factor ? "Type the code from your authenticator app." : "Customer details are behind this door, so a password alone is not enough. Set up a code from your phone once, and use it each time you sign in."}</p></PageIntro>
      <div className="wrap pb-32"><div className="max-w-xl"><TwoStep factor={factor} next={next ? "password" : ""} /></div></div>
    </>
  );
}
