import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { askForLink } from "@/features/account/actions";
import { LoginView } from "@/features/account/login-view";
import { config } from "@/server/config";
import { accountEmail } from "@/server/guest";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { problem } = await searchParams;
  if (!config().open) return <LoginView />;
  if (!problem && await accountEmail()) redirect("/account");
  return <LoginView ask={askForLink} problem={problem === "link"} />;
}
