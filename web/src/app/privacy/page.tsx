import type { Metadata } from "next";
import { PageIntro } from "@/components/sections";

export const metadata: Metadata = { title: "Privacy" };

export default function Page() {
  return (
    <div className="pb-32">
      <PageIntro title="Privacy">
        <p>[This page will explain how personal information is collected, used, kept and deleted. The text must be written and checked by a professional before launch.]</p>
        <p className="mt-6">This preview website sends nothing you type. Journey details stay in your own browser tab until you close it.</p>
      </PageIntro>
    </div>
  );
}
