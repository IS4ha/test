# Opening the site for test bookings

Written for the owner. Nothing here has been done yet, and nothing needs doing until you are ready. Until then the website stays a preview that sends and stores nothing.

**Never paste a key or password into a chat or into GitHub.** Type keys only into the hosting service's settings page, under the names given below.

## What it costs

Checked on 30 December 2026. Look again before you pay.

| Service | To test | For real customers |
| --- | --- | --- |
| Supabase (bookings and staff sign-in) | Free, 2 projects. Pauses after a week without use and has no automatic backups | From $25 a month: never pauses, daily backups |
| Vercel (hosting) | Free Hobby plan. Check its terms: it is meant for personal, non-commercial use | Pro, from $20 a month |
| Stripe (payments) | Free in test mode | No monthly fee listed. 1.5% + 20p for a standard UK card. Fees are not returned when you refund |
| Resend (email) | Free: 3,000 a month, 100 a day | From $20 a month for 50,000 |
| Google Maps (address suggestions) | Not used yet | Prices will be brought to you first |

Sources: [Supabase](https://supabase.com/pricing), [Vercel](https://vercel.com/pricing), [Stripe](https://stripe.com/GB/pricing), [Resend](https://resend.com/pricing).

## Steps

1. **Supabase.** Create a project in London. In the SQL editor, run the files in `supabase/migrations`, oldest first. Under Authentication, turn off new sign-ups and keep authenticator-app two-step on.
2. **Your staff account.** In Supabase, Authentication, Users, add yourself with a long password. Then run this in the SQL editor with your own email:
   ```sql
   insert into public.user_roles (user_id, role) select id, 'admin' from auth.users where email = 'you@your-domain';
   ```
3. **Vercel.** Import the GitHub repository and set the root folder to `web`. Add the settings listed in `web/.env.example`.
4. **Stripe, in test mode.** Add a webhook to `https://your-site/api/stripe/webhook` for `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `refund.created`, `refund.updated` and `refund.failed`. The website refuses real payment keys while it is marked as a preview.
5. **Resend.** Add your web domain and the records it shows you, so emails arrive.
6. **Switch on.** Set `BOOKINGS_OPEN` to `true` and deploy again. Go to `/staff`, set up two-step sign-in, add a car with its licence and insurance dates, publish it and untick "Example only". Add a chauffeur and tick the cars they drive. Invite other people under People.
7. **Try it** with a made-up customer and [Stripe's test card](https://docs.stripe.com/testing).

## Before real customers

- Operator, vehicle and driver licences, and insurance.
- Real company details, vehicles, licensed photographs, prices, deposit and cancellation terms.
- Privacy and terms pages written and checked by a professional.
- The launch checklist in [SECURITY.md](SECURITY.md).
- Set the timer in `web/vercel.json` to every five minutes (`*/5 * * * *`), which needs Vercel Pro. The free plan runs it once a day. Offers still end on time without it, but the "car is no longer held" email and email retries can be late.
