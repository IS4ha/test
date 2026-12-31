import type { Metadata } from "next";
import Image from "next/image";
import { ButtonLink } from "@/components/button";
import { PageIntro } from "@/components/sections";
import { SubmitButton } from "@/components/submit-button";
import { site } from "@/config/site";
import { fleet } from "@/content/fleet";
import { cancelRequest, payDeposit } from "@/features/booking/actions";
import { CheckAgain } from "@/features/booking/check-again";
import { liveView } from "@/features/booking/live-view";
import { Progress } from "@/features/booking/progress";
import { Rows } from "@/features/booking/summary";
import { categoryName, journeyRows, money } from "@/features/booking/words";
import { config } from "@/server/config";
import { guestBooking } from "@/server/guest";

export const metadata: Metadata = { title: "Your booking", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function BookingPage({ params, searchParams }: PageProps<"/booking/[reference]">) {
  const [{ reference }, query] = await Promise.all([params, searchParams]);
  const b = await guestBooking(reference);
  if (!b) {
    return (
      <>
        <PageIntro title="Open the link in your email"><p>To keep bookings private, this page opens only from the link we emailed to you. Links stop working 30 days after the journey.</p></PageIntro>
        <div className="wrap pb-32"><ButtonLink href="/reserve">Reserve a Vehicle</ButtonLink></div>
      </>
    );
  }
  const view = liveView(b, query.paid === "1");
  const car = fleet.find((v) => v.slug === (b.vehicle_category ?? b.vehicle_choice));
  const canPay = b.can_pay && !view.waiting;
  const rows: [string, string][] = [["Reference", b.reference], ...journeyRows(b), ["Vehicle", b.vehicle_name ?? categoryName(b.vehicle_choice)]];
  if (b.driver_name) rows.push(["Chauffeur", b.driver_name]);
  if (b.registration) rows.push(["Registration", b.registration]);
  if (b.total_pence && b.deposit_pence) {
    rows.push(["Total", money(b.total_pence)], ["Deposit", money(b.deposit_pence)]);
  }

  return (
    <div className="wrap pt-32 pb-24 md:pt-44 md:pb-32">
      {view.waiting && <CheckAgain />}
      <div className="on-ivory bg-ivory text-obsidian">
        {site.preview && <p className="bg-gold px-6 py-2 text-sm font-semibold sm:px-10">Test website. This is not a real booking and no car will come.</p>}
        <div className="grid lg:grid-cols-[1.4fr_1fr]">
          <div className="p-6 sm:p-10">
            <div role="status">
              <h1 className="text-[clamp(2rem,4vw,3.25rem)]">{view.title}</h1>
              <p className="mt-4 max-w-lg text-lg text-ink-soft">{view.text}</p>
            </div>
            {query.problem === "pay" && canPay && <p role="alert" className="mt-4 max-w-lg font-medium text-error-light">We could not open the payment page and you have not been charged. Please try again in a few minutes.</p>}
            {query.problem === "cancel" && <p role="alert" className="mt-4 max-w-lg font-medium text-error-light">This can no longer be cancelled here. Please contact us.</p>}
            {(b.status === "cancelled" ? b.cancel_message : b.staff_message) && <p className="mt-6 max-w-lg border-l-2 border-gold pl-4 whitespace-pre-line [overflow-wrap:anywhere]">{b.status === "cancelled" ? b.cancel_message : b.staff_message}</p>}
            <Progress done={view.done} stopped={view.stopped} label="Progress" />
            {canPay && config().stripe && (
              <form action={payDeposit.bind(null, b.reference)} className="mt-10">
                <SubmitButton waiting="Opening the payment page" className="w-full sm:w-auto">{b.deposit_pence === b.total_pence ? "Pay" : "Pay deposit of"} {money(b.deposit_pence!)}</SubmitButton>
              </form>
            )}
            {canPay && !config().stripe && <p className="mt-10 font-semibold">Online payment is not open yet. We will write to you.</p>}
            {view.note && <p className="mt-4 max-w-lg text-ink-soft">{view.note}</p>}
            {["declined", "expired", "cancelled"].includes(b.status) && <div className="mt-10"><ButtonLink href="/reserve" style="dark">Make a new request</ButtonLink></div>}
            {(b.status === "requested" || canPay) && (
              <details className="mt-8">
                <summary className="inline-flex min-h-11 items-center underline decoration-gold underline-offset-4">Cancel this request</summary>
                <form action={cancelRequest.bind(null, b.reference)} className="mt-3">
                  <p className="mb-4 max-w-lg">{canPay ? "The car will be released straight away." : "We will stop looking for a car."} This cannot be undone.</p>
                  <SubmitButton waiting="Cancelling" style="outline">Yes, cancel it</SubmitButton>
                </form>
              </details>
            )}
          </div>
          <div className="bg-obsidian text-ivory lg:m-3">
            {car && <Image src={car.image} alt="" sizes="(min-width: 1024px) 420px, 100vw" className="aspect-[16/9] w-full object-cover" />}
            {car && <p className="px-6 pt-3 text-sm text-ash">Example picture, not the actual car</p>}
            <Rows rows={rows} className="p-6" />
          </div>
        </div>
      </div>
    </div>
  );
}
