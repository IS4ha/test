import { PageIntro } from "./sections";

/** Says truthfully what this website does today, whichever way it is switched. */
export function PrivacyView({ open }: { open: boolean }) {
  return (
    <div className="pb-32">
      <PageIntro title="Privacy">
        <p>[This page will explain how personal information is collected, used, kept and deleted. The text must be written and checked by a professional before launch.]</p>
        {open
          ? <p className="mt-6">When you send a request, we store your journey and contact details so that a person can answer it. Card details go straight to Stripe and never reach us.</p>
          : <p className="mt-6">This preview website sends nothing you type. Journey details stay in your own browser tab until you close it.</p>}
      </PageIntro>
    </div>
  );
}
