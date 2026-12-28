# Device stock waitlist

The platform Device Inventory keeps its existing model catalog table. Its new
summary and Stock Waitlist tab use the Auth stock APIs. Main app and public
onboarding use the same model catalog. The main app serves /stock-offer/:id
outside the tenant login flow; the token in the email link authorizes only
that one request and is sent as X-Application-Token.

The backend owns each physical unit's state. Available stock becomes held for
an exact model and order, then paid only on provider confirmation, and finally
assigned by a platform admin. Do not simulate this with browser storage or
copy the Supabase demo. The checkout amount returned by the server covers the
current batch, not the unsupplied quantities. Existing Device Requests retain
newest-first order; the Stock Waitlist is oldest first.

Public onboarding reviews the locked-in application model separately from
customer-selected substitutes. The review endpoint discloses quantities and
pricing; it neither assigns hardware nor creates a charge. The payment API
rechecks the reviewed model mix and total before it creates a single physical
hold. Same-manufacturer matches come first; drop to other manufacturers only
when there is no eligible same-manufacturer option. Only paid model/quantity
lines are carried into the installation step. The unfilled quantity remains
against the original model in the existing waitlist.

The design app (10 Dec 2026) dropped the payment step from My Device Requests:
devices are covered by the subscription. The tenant tracker therefore shows no
"Review and pay" links; the customer email still opens the stock offer after
sign-in while the backend keeps its payment gate. Admin does not receive the
customer checkout URL. Once a batch is bookable, the request's details dialog
shows "Schedule Your Installation": the tenant picks an available slot at the
pickup point and one vehicle per device. Each batch gets its own Installer Jobs
entry. No appointment is created for a waitlisted remainder.

In the partner portal, a partner approves a waiting device request by ticking
units, by pressing "Assign the rest for me" (or "Assign all N for me"), or both.
The button sends the ticked IMEIs, which may be none, with `fillRest: true`, and
the server picks the rest. A short confirmation first shows the split, because
approval cannot be undone. When stock is short, the button works only if the
customer agreed to wait for the remainder.
